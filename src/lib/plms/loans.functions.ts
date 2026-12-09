import { createServerFn } from "@tanstack/react-start";
import { currentUser, database } from "./database.server";
import { terms, type CurrencyCode, type Status } from "./model";
import { readWorkspaceSettings } from "./settings.server";
import { sendText } from "./sms.server";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

type TransitionStatus = "Approved" | "Rejected" | "Returned" | "Active" | "Pending";

function isTransitionStatus(value: string): value is TransitionStatus {
  return ["Approved", "Rejected", "Returned", "Active", "Pending"].includes(value);
}

export const addLoanFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["customer_id"] !== "string" ||
      typeof data["principal"] !== "number" ||
      typeof data["interest_rate"] !== "number" ||
      typeof data["months"] !== "number" ||
      typeof data["purpose"] !== "string"
    )
      throw new Error("Invalid loan");
    return {
      customer_id: data["customer_id"],
      principal: data["principal"],
      interest_rate: data["interest_rate"],
      months: data["months"],
      purpose: data["purpose"],
    };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || !["admin", "loan_officer"].includes(user.role))
      throw new Error("Loan officer access required");
    const settings = await readWorkspaceSettings();
    if (data.months < settings.minTermMonths || data.months > settings.maxTermMonths)
      throw new Error(
        `Loan term must be between ${settings.minTermMonths} and ${settings.maxTermMonths} months.`,
      );
    const calculated = terms(
      data.principal,
      data.interest_rate,
      data.months,
      settings.interestMethod,
      settings.repaymentFrequency,
    );
    const sql = database();
    try {
      await sql`
        insert into plms.loans (
          customer_id, principal, interest_rate, interest_method, repayment_frequency,
          currency_code, approval_role, release_role, months, total_due, purpose, status, paid
        )
        values (
          ${data.customer_id}::uuid, ${data.principal}, ${data.interest_rate},
          ${settings.interestMethod}, ${settings.repaymentFrequency}, ${settings.currencyCode},
          ${settings.approvalRole}, ${settings.releaseRole}, ${data.months}, ${calculated.total},
          ${data.purpose}, 'Pending', 0
        )
      `;
    } finally {
      await sql.end();
    }
  });

export const transitionLoanFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["id"] !== "string" ||
      typeof data["status"] !== "string" ||
      !isTransitionStatus(data["status"])
    )
      throw new Error("Invalid loan transition");
    return { id: data["id"], status: data["status"] };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user) throw new Error("Unauthorized");
    const sql = database();
    try {
      const rows = await sql<
        {
          status: Status;
          approval_role: "loan_manager" | "management";
          release_role: "accounts_officer" | "management";
        }[]
      >`
        select status, approval_role, release_role
        from plms.loans
        where id=${data.id}::uuid
      `;
      const loan = rows[0];
      if (!loan) throw new Error("Loan not found");

      const approvalTransition = ["Approved", "Rejected", "Returned"].includes(data.status);
      const allowed =
        (approvalTransition &&
          loan.status === "Pending" &&
          (user.role === "admin" || user.role === loan.approval_role)) ||
        (data.status === "Active" &&
          loan.status === "Approved" &&
          (user.role === "admin" || user.role === loan.release_role)) ||
        (data.status === "Pending" &&
          loan.status === "Returned" &&
          ["admin", "loan_officer"].includes(user.role));
      if (!allowed) throw new Error("Access required for this loan transition");

      await sql`
        update plms.loans
        set status=${data.status},
            disbursed_at=case when ${data.status}='Active' then current_date else disbursed_at end
        where id=${data.id}::uuid
      `;
    } finally {
      await sql.end();
    }
  });

export const payLoanFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      typeof data["loan_id"] !== "string" ||
      typeof data["amount"] !== "number" ||
      typeof data["date"] !== "string" ||
      typeof data["method"] !== "string" ||
      typeof data["reference"] !== "string"
    )
      throw new Error("Invalid repayment");
    return {
      loan_id: data["loan_id"],
      amount: data["amount"],
      date: data["date"],
      method: data["method"],
      reference: data["reference"],
    };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || !["admin", "accounts_officer"].includes(user.role))
      throw new Error("Accounts access required");
    const sql = database();
    let notification: {
      phone: string;
      customer_name: string;
      currency_code: CurrencyCode;
    } | null = null;
    try {
      const rows = await sql<
        {
          status: Status;
          total_due: number;
          paid: number;
          phone: string;
          customer_name: string;
          currency_code: CurrencyCode;
        }[]
      >`
        select l.status, l.total_due::float8, l.paid::float8, l.currency_code, c.phone,
               c.name as customer_name
        from plms.loans l join plms.customers c on c.id=l.customer_id
        where l.id=${data.loan_id}::uuid
      `;
      const loan = rows[0];
      if (!loan || !["Active", "Overdue"].includes(loan.status))
        throw new Error("Loan must be disbursed");
      if (
        !Number.isFinite(data.amount) ||
        data.amount <= 0 ||
        data.amount > loan.total_due - loan.paid
      )
        throw new Error("Payment exceeds the outstanding balance");

      await sql.begin(async (transaction) => {
        await transaction`
          insert into plms.repayments (loan_id,amount,payment_date,method,reference)
          values (${data.loan_id}::uuid,${data.amount},${data.date}::date,${data.method},${data.reference})
        `;
        await transaction`
          update plms.loans
          set paid=paid+${data.amount},
              status=case when paid+${data.amount}=total_due then 'Completed' else status end
          where id=${data.loan_id}::uuid
        `;
      });
      notification = {
        phone: loan.phone,
        customer_name: loan.customer_name,
        currency_code: loan.currency_code,
      };
    } finally {
      await sql.end();
    }

    if (!notification) throw new Error("Repayment notification details are missing.");
    await sendText(
      notification.phone,
      `Loan Manager payment received: ${new Intl.NumberFormat("en-GH", {
        style: "currency",
        currency: notification.currency_code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(data.amount)} for ${notification.customer_name}. Thank you.`,
    );
  });
