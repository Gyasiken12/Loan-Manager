export type Role = "admin" | "loan_officer" | "loan_manager" | "accounts_officer" | "management";
export type Status =
  "Pending" | "Approved" | "Active" | "Completed" | "Overdue" | "Rejected" | "Returned";
export type CurrencyCode = "GHS" | "USD" | "GBP";
export type InterestMethod = "flat" | "reducing_balance";
export type RepaymentFrequency = "monthly" | "biweekly" | "weekly";
export type ApprovalRole = "loan_manager" | "management";
export type ReleaseRole = "accounts_officer" | "management";

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  identification: string;
  address: string;
  created_at: string;
}

export interface Loan {
  id: string;
  reference: string;
  customer_id: string;
  principal: number;
  interest_rate: number;
  interest_method: InterestMethod;
  repayment_frequency: RepaymentFrequency;
  currency_code: CurrencyCode;
  approval_role: ApprovalRole;
  release_role: ReleaseRole;
  months: number;
  total_due: number;
  paid: number;
  status: Status;
  purpose: string;
  disbursed_at: string | null;
  created_at: string;
}

export interface Repayment {
  id: string;
  loan_id: string;
  amount: number;
  payment_date: string;
  method: string;
  reference: string;
  created_at: string;
}

export interface WorkspaceSettings {
  appBaseUrl: string;
  currencyCode: CurrencyCode;
  interestMethod: InterestMethod;
  repaymentFrequency: RepaymentFrequency;
  minTermMonths: number;
  maxTermMonths: number;
  approvalRole: ApprovalRole;
  releaseRole: ReleaseRole;
  smsEnabled: boolean;
  smsWebhookUrl: string;
  smsSenderName: string;
  smsApiKeyConfigured: boolean;
  emailConfigured: boolean;
}

export type EditableWorkspaceSettings = Omit<
  WorkspaceSettings,
  "smsApiKeyConfigured" | "emailConfigured"
>;

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  appBaseUrl: "http://127.0.0.1:5173",
  currencyCode: "GHS",
  interestMethod: "flat",
  repaymentFrequency: "monthly",
  minTermMonths: 1,
  maxTermMonths: 120,
  approvalRole: "loan_manager",
  releaseRole: "accounts_officer",
  smsEnabled: false,
  smsWebhookUrl: "",
  smsSenderName: "",
  smsApiKeyConfigured: false,
  emailConfigured: false,
};

export const roleNames: Record<Role, string> = {
  admin: "Administrator",
  loan_officer: "Loan officer",
  loan_manager: "Loan manager",
  accounts_officer: "Accounts officer",
  management: "Management",
};

export const money = (value: number) =>
  new Intl.NumberFormat("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    value,
  );

export const currency = (value: number, currencyCode: CurrencyCode = "GHS") =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export function currencyTotals(
  entries: { amount: number; currencyCode: CurrencyCode }[],
  fallbackCurrency: CurrencyCode = "GHS",
) {
  const totals = new Map<CurrencyCode, number>();
  for (const entry of entries)
    totals.set(entry.currencyCode, (totals.get(entry.currencyCode) ?? 0) + entry.amount);
  return (
    [...totals].map(([code, amount]) => currency(amount, code)).join(" · ") ||
    currency(0, fallbackCurrency)
  );
}

export function periodsInTerm(months: number, frequency: RepaymentFrequency) {
  if (frequency === "weekly") return Math.ceil((months * 52) / 12);
  if (frequency === "biweekly") return Math.ceil((months * 26) / 12);
  return months;
}

export function terms(
  principal: number,
  rate: number,
  months: number,
  method: InterestMethod = "flat",
  frequency: RepaymentFrequency = "monthly",
) {
  if (
    !Number.isFinite(principal) ||
    principal <= 0 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100 ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > 120 ||
    !["flat", "reducing_balance"].includes(method) ||
    !["monthly", "biweekly", "weekly"].includes(frequency)
  )
    throw new Error("Enter valid loan terms.");

  const count = periodsInTerm(months, frequency);
  if (method === "flat") {
    const total = Math.round(principal * (1 + rate / 100) * 100) / 100;
    return {
      total,
      interest: Math.round((total - principal) * 100) / 100,
      instalment: Math.round((total / count) * 100) / 100,
      periodCount: count,
    };
  }

  const periodsPerYear = frequency === "weekly" ? 52 : frequency === "biweekly" ? 26 : 12;
  const periodicRate = rate / 100 / periodsPerYear;
  const rawInstalment =
    periodicRate === 0
      ? principal / count
      : (principal * periodicRate) / (1 - (1 + periodicRate) ** -count);
  const instalment = Math.round(rawInstalment * 100) / 100;
  const total = Math.round(instalment * count * 100) / 100;
  return {
    total,
    interest: Math.round((total - principal) * 100) / 100,
    instalment,
    periodCount: count,
  };
}

export function can(
  role: Role | null,
  action: "customer" | "loan" | "approve" | "release" | "payment" | "users",
  workflow?: Pick<WorkspaceSettings, "approvalRole" | "releaseRole">,
) {
  if (role === "admin") return true;
  if (action === "customer" || action === "loan") return role === "loan_officer";
  if (action === "approve") return role === (workflow?.approvalRole ?? "loan_manager");
  if (action === "release") return role === (workflow?.releaseRole ?? "accounts_officer");
  if (action === "payment") return role === "accounts_officer";
  return false;
}

export function validPayment(loan: Loan, amount: number) {
  return (
    ["Active", "Overdue"].includes(loan.status) &&
    Number.isFinite(amount) &&
    amount > 0 &&
    Math.round(amount * 100) <= Math.round((loan.total_due - loan.paid) * 100)
  );
}

export function effectiveStatus(loan: Loan, today: string): Status {
  if (loan.status !== "Active" || !loan.disbursed_at) return loan.status;
  const start = new Date(`${loan.disbursed_at}T00:00:00Z`);
  let elapsedPeriods = 0;
  if (loan.repayment_frequency === "monthly") {
    elapsedPeriods = Math.max(
      0,
      (Number(today.slice(0, 4)) - start.getUTCFullYear()) * 12 +
        Number(today.slice(5, 7)) -
        start.getUTCMonth() -
        1 -
        (Number(today.slice(8, 10)) < start.getUTCDate() ? 1 : 0),
    );
  } else {
    const todayDate = new Date(`${today}T00:00:00Z`);
    const elapsedDays = Math.floor((todayDate.getTime() - start.getTime()) / 86_400_000);
    const daysPerPeriod = loan.repayment_frequency === "weekly" ? 7 : 14;
    elapsedPeriods = Math.max(0, Math.floor(elapsedDays / daysPerPeriod));
  }
  const periods = periodsInTerm(loan.months, loan.repayment_frequency);
  const due =
    Math.round(((loan.total_due * Math.min(elapsedPeriods, periods)) / periods) * 100) / 100;
  return loan.paid + 0.005 < due ? "Overdue" : loan.status;
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell);
          const safe = /^[=+@\-\t\r]/.test(value) ? `'${value}` : value;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
