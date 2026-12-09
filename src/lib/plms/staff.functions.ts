import { createServerFn } from "@tanstack/react-start";
import { currentUser, database, hashPassword, isRole } from "./database.server";
import { isResendConfigured, sendStaffOnboardingEmail } from "./email.server";
import { readWorkspaceSettings } from "./settings.server";
import type { Role } from "./model";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function setInvitationSentAt(staffId: string) {
  const sql = database();
  try {
    const rows = await sql`
      update plms.users
      set onboarding_email_sent_at=now()
      where id=${staffId}::uuid
      returning id
    `;
    if (rows.length !== 1) throw new Error("Could not save invitation status.");
  } finally {
    await sql.end();
  }
}

export const listStaffFn = createServerFn({ method: "GET" }).handler(async () => {
  const user = await currentUser();
  if (!user || user.role !== "admin") throw new Error("Administrator access required");
  const sql = database();
  try {
    return await sql<
      {
        id: string;
        email: string;
        role: Role;
        created_at: string;
        onboarding_email_sent_at: string | null;
      }[]
    >`
      select id::text,email,role,created_at::text,onboarding_email_sent_at::text
      from plms.users
      order by created_at desc
    `;
  } finally {
    await sql.end();
  }
});

export const createStaffFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["email"] !== "string" ||
      typeof data["password"] !== "string" ||
      typeof data["role"] !== "string"
    )
      throw new Error("Invalid staff account");
    if (data["password"].length < 12) throw new Error("Password must be at least 12 characters");
    if (!isRole(data["role"])) throw new Error("Invalid staff role");
    const email = data["email"].trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid staff email.");
    return { email, password: data["password"], role: data["role"] };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || user.role !== "admin") throw new Error("Administrator access required");
    if (!isResendConfigured())
      throw new Error("Set RESEND_API_KEY on the server before adding staff.");
    const settings = await readWorkspaceSettings();

    const sql = database();
    let rows: { id: string }[];
    try {
      rows = await sql<{ id: string }[]>`
        insert into plms.users (email,password_hash,role)
        values (${data.email},${hashPassword(data.password)},${data.role})
        returning id::text as id
      `;
    } finally {
      await sql.end();
    }
    const staff = rows[0];
    if (!staff) throw new Error("Could not create staff account.");

    try {
      await sendStaffOnboardingEmail(data.email, data.role, settings.appBaseUrl);
    } catch (reason) {
      return {
        emailSent: false,
        message:
          reason instanceof Error ? reason.message : "The account was created, but email failed.",
      };
    }

    try {
      await setInvitationSentAt(staff.id);
      return { emailSent: true, message: "" };
    } catch (reason) {
      return {
        emailSent: true,
        message:
          reason instanceof Error
            ? `Email was sent, but its status could not be saved: ${reason.message}`
            : "Email was sent, but its status could not be saved.",
      };
    }
  });

export const resendStaffInviteFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data["id"] !== "string") throw new Error("Invalid staff account");
    return { id: data["id"] };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || user.role !== "admin") throw new Error("Administrator access required");
    const sql = database();
    let rows: { id: string; email: string; role: string }[];
    try {
      rows = await sql<{ id: string; email: string; role: string }[]>`
        select id::text,email,role
        from plms.users
        where id=${data.id}::uuid
      `;
    } finally {
      await sql.end();
    }
    const staff = rows[0];
    if (!staff) throw new Error("Staff account not found.");
    if (!isRole(staff.role)) throw new Error("Staff account has an invalid role.");

    const settings = await readWorkspaceSettings();
    await sendStaffOnboardingEmail(staff.email, staff.role, settings.appBaseUrl);
    try {
      await setInvitationSentAt(staff.id);
      return { emailSent: true, message: "" };
    } catch (reason) {
      return {
        emailSent: true,
        message:
          reason instanceof Error
            ? `Email was sent, but its status could not be saved: ${reason.message}`
            : "Email was sent, but its status could not be saved.",
      };
    }
  });

export const updateStaffFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["id"] !== "string" ||
      typeof data["role"] !== "string" ||
      !isRole(data["role"])
    )
      throw new Error("Invalid staff role");
    return { id: data["id"], role: data["role"] };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || user.role !== "admin") throw new Error("Administrator access required");
    const sql = database();
    try {
      const rows = await sql`
        update plms.users
        set role=${data.role}
        where id=${data.id}::uuid
        returning id
      `;
      if (rows.length !== 1) throw new Error("Staff account not found.");
    } finally {
      await sql.end();
    }
  });

export const removeStaffFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data["id"] !== "string") throw new Error("Invalid staff account");
    return { id: data["id"] };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || user.role !== "admin") throw new Error("Administrator access required");
    if (user.id === data.id) throw new Error("You cannot remove your own account");
    const sql = database();
    try {
      const rows = await sql`
        delete from plms.users
        where id=${data.id}::uuid
        returning id
      `;
      if (rows.length !== 1) throw new Error("Staff account not found.");
    } finally {
      await sql.end();
    }
  });
