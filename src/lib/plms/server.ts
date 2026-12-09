import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { randomBytes } from "node:crypto";
import type { Customer, Loan, Repayment } from "./model";
import {
  hasValidImageSignature,
  isImageMimeType,
  MAX_CUSTOMER_PHOTO_BYTES,
} from "./document-validation";
import { sendText } from "./sms.server";
import {
  currentUser,
  database,
  hashPassword,
  hashToken,
  readSessionToken,
  verifyPassword,
  isRole,
} from "./database.server";

const COOKIE = "plms_session";
const MAX_AGE = 60 * 60 * 24;

function setSessionCookie(token: string) {
  const secure = process.env["NODE_ENV"] === "production" ? "; Secure" : "";
  setResponseHeader(
    "Set-Cookie",
    `${COOKIE}=${token}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}`,
  );
}

function clearSessionCookie() {
  setResponseHeader("Set-Cookie", `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const getIdentityFn = createServerFn({ method: "GET" }).handler(async () => {
  return currentUser();
});

export const signupAdminFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data.email !== "string" || typeof data.password !== "string")
      throw new Error("Invalid account");
    if (data.password.length < 12) throw new Error("Password must be at least 12 characters");
    return { email: data.email.trim().toLowerCase(), password: data.password };
  })
  .handler(async ({ data }) => {
    const sql = database();
    const token = randomBytes(32).toString("hex");
    try {
      await sql.begin(async (transaction) => {
        await transaction`select pg_advisory_xact_lock(1907283645)`;
        const users = await transaction<
          { count: number }[]
        >`select count(*)::int as count from plms.users`;
        if ((users[0]?.count ?? 0) > 0) {
          throw new Error("An account already exists. Ask an administrator to create staff.");
        }
        const created = await transaction<{ id: string }[]>`
          insert into plms.users (email,password_hash,role)
          values (${data.email},${hashPassword(data.password)},'admin')
          returning id::text as id
        `;
        const user = created[0];
        if (!user) throw new Error("Could not create administrator account.");
        await transaction`
          insert into plms.sessions (token_hash,user_id,expires_at)
          values (${hashToken(token)},${user.id}::uuid,now() + interval '1 day')
        `;
      });
    } finally {
      await sql.end();
    }
    setSessionCookie(token);
    return { ok: true };
  });

export const loginFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data.email !== "string" || typeof data.password !== "string")
      throw new Error("Invalid login");
    return { email: data.email.trim().toLowerCase(), password: data.password };
  })
  .handler(async ({ data }) => {
    const sql = database();
    const adminEmail = process.env["ADMIN_EMAIL"]?.trim().toLowerCase();
    const adminPassword = process.env["ADMIN_PASSWORD"];
    if (adminEmail && adminPassword) {
      await sql`
        insert into plms.users (email, password_hash, role)
        values (${adminEmail}, ${hashPassword(adminPassword)}, 'admin')
        on conflict (email) do nothing
      `;
    }
    const rows = await sql<{ id: string; email: string; password_hash: string; role: string }[]>`
      select id, email, password_hash, role from plms.users where email = ${data.email}
    `;
    const user = rows[0];
    if (!user || !verifyPassword(data.password, user.password_hash)) {
      await sql.end();
      throw new Error("Invalid email or password");
    }
    await sql`delete from plms.sessions where user_id = ${user.id} or expires_at <= now()`;
    const token = randomBytes(32).toString("hex");
    await sql`
      insert into plms.sessions (token_hash, user_id, expires_at)
      values (${hashToken(token)}, ${user.id}, now() + interval '1 day')
    `;
    await sql.end();
    setSessionCookie(token);
    return { ok: true };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const token = readSessionToken();
  if (token) {
    const sql = database();
    await sql`delete from plms.sessions where token_hash = ${hashToken(token)}`;
    await sql.end();
  }
  clearSessionCookie();
  return { ok: true };
});

export const getRecordsFn = createServerFn({ method: "GET" }).handler(async () => {
  const user = await currentUser();
  if (!user) throw new Error("Unauthorized");
  if (!isRole(user.role)) throw new Error("Invalid staff role");
  const sql = database();
  const [customers, loans, repayments] = await Promise.all([
    sql<
      {
        id: string;
        name: string;
        email: string;
        phone: string;
        identification: string;
        address: string;
        created_at: string;
      }[]
    >`
      select id::text, name, email, phone, identification, address, created_at::text from plms.customers order by created_at desc
    `,
    sql<
      {
        id: string;
        reference: string;
        customer_id: string;
        principal: number;
        interest_rate: number;
        interest_method: Loan["interest_method"];
        repayment_frequency: Loan["repayment_frequency"];
        currency_code: Loan["currency_code"];
        approval_role: Loan["approval_role"];
        release_role: Loan["release_role"];
        months: number;
        total_due: number;
        paid: number;
        status: Loan["status"];
        purpose: string;
        disbursed_at: string | null;
        created_at: string;
      }[]
    >`
      select id::text, reference, customer_id::text, principal::float8, interest_rate::float8,
             interest_method, repayment_frequency, currency_code, approval_role, release_role,
             months, total_due::float8, paid::float8, status, purpose, disbursed_at::text,
             created_at::text
      from plms.loans
      order by created_at desc
    `,
    sql<
      {
        id: string;
        loan_id: string;
        amount: number;
        payment_date: string;
        method: string;
        reference: string;
        created_at: string;
      }[]
    >`
      select id::text, loan_id::text, amount::float8, payment_date::text, method, reference, created_at::text from plms.repayments order by created_at desc
    `,
  ]);
  await sql.end();
  const resultCustomers: Customer[] = customers.map((row) => ({ ...row }));
  const resultLoans: Loan[] = loans.map((row) => ({
    ...row,
    disbursed_at: row.disbursed_at || null,
  }));
  const resultRepayments: Repayment[] = repayments.map((row) => ({ ...row }));
  return {
    customers: resultCustomers,
    loans: resultLoans,
    repayments: resultRepayments,
    role: user.role,
  };
});

export const addCustomerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["name"] !== "string" ||
      typeof data["email"] !== "string" ||
      typeof data["phone"] !== "string" ||
      typeof data["identification"] !== "string" ||
      typeof data["address"] !== "string"
    )
      throw new Error("Invalid customer");

    const photoBase64 = data["profilePhotoBase64"];
    const photoMimeType = data["profilePhotoMimeType"];
    let validatedPhotoBase64: string | null = null;
    let validatedPhotoMimeType: "image/jpeg" | "image/png" | null = null;
    if (photoBase64 !== undefined || photoMimeType !== undefined) {
      if (typeof photoBase64 !== "string" || typeof photoMimeType !== "string")
        throw new Error("Invalid passport photo.");
      if (!isImageMimeType(photoMimeType)) throw new Error("Upload a JPEG or PNG passport photo.");
      if (photoBase64.length > Math.ceil((MAX_CUSTOMER_PHOTO_BYTES * 4) / 3) + 8)
        throw new Error("Passport photo must be 2 MB or smaller.");
      validatedPhotoBase64 = photoBase64;
      validatedPhotoMimeType = photoMimeType;
    }

    return {
      name: data["name"],
      email: data["email"],
      phone: data["phone"],
      identification: data["identification"],
      address: data["address"],
      id: typeof data["id"] === "string" ? data["id"] : undefined,
      profilePhotoBase64: validatedPhotoBase64,
      profilePhotoMimeType: validatedPhotoMimeType,
    };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || !["admin", "loan_officer"].includes(user.role))
      throw new Error("Customer access required");

    let photoContent: Buffer | null = null;
    if (data.profilePhotoBase64 !== null && data.profilePhotoMimeType !== null) {
      photoContent = Buffer.from(data.profilePhotoBase64, "base64");
      if (
        photoContent.length === 0 ||
        photoContent.length > MAX_CUSTOMER_PHOTO_BYTES ||
        photoContent.toString("base64") !== data.profilePhotoBase64 ||
        !hasValidImageSignature(data.profilePhotoMimeType, photoContent)
      )
        throw new Error("The passport photo is invalid or larger than 2 MB.");
    }

    const sql = database();
    try {
      await sql.begin(async (transaction) => {
        let customerId = data.id;
        if (customerId) {
          const updated = await transaction<{ id: string }[]>`
            update plms.customers
            set name=${data.name}, email=${data.email}, phone=${data.phone},
                identification=${data.identification}, address=${data.address}
            where id=${customerId}::uuid
            returning id::text as id
          `;
          const customer = updated[0];
          if (!customer) throw new Error("Customer not found.");
          customerId = customer.id;
        } else {
          const created = await transaction<{ id: string }[]>`
            insert into plms.customers (name,email,phone,identification,address)
            values (${data.name},${data.email},${data.phone},${data.identification},${data.address})
            returning id::text as id
          `;
          const customer = created[0];
          if (!customer) throw new Error("Could not register customer.");
          customerId = customer.id;
        }

        if (photoContent && data.profilePhotoMimeType) {
          await transaction`
            insert into plms.customer_photos (customer_id,mime_type,content,uploaded_by)
            values (
              ${customerId}::uuid,
              ${data.profilePhotoMimeType},
              decode(${photoContent.toString("base64")},'base64'),
              ${user.id}::uuid
            )
            on conflict (customer_id) do update
            set mime_type=excluded.mime_type,
                content=excluded.content,
                uploaded_by=excluded.uploaded_by,
                updated_at=now()
          `;
        }
      });
    } finally {
      await sql.end();
    }

    if (!data.id)
      await sendText(
        data.phone,
        `Welcome to Loan Manager, ${data.name}. Your customer account has been registered.`,
      );
    return { ok: true };
  });
