import { createServerFn } from "@tanstack/react-start";
import { currentUser, database } from "./database.server";
import {
  type ApprovalRole,
  type CurrencyCode,
  type EditableWorkspaceSettings,
  type InterestMethod,
  type RepaymentFrequency,
  type ReleaseRole,
} from "./model";
import { readWorkspaceSettings } from "./settings.server";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return value === "GHS" || value === "USD" || value === "GBP";
}

function isInterestMethod(value: unknown): value is InterestMethod {
  return value === "flat" || value === "reducing_balance";
}

function isRepaymentFrequency(value: unknown): value is RepaymentFrequency {
  return value === "monthly" || value === "biweekly" || value === "weekly";
}

function isApprovalRole(value: unknown): value is ApprovalRole {
  return value === "loan_manager" || value === "management";
}

function isReleaseRole(value: unknown): value is ReleaseRole {
  return value === "accounts_officer" || value === "management";
}

function validateSettings(data: unknown): EditableWorkspaceSettings {
  if (
    !isObject(data) ||
    typeof data["appBaseUrl"] !== "string" ||
    !isCurrencyCode(data["currencyCode"]) ||
    !isInterestMethod(data["interestMethod"]) ||
    !isRepaymentFrequency(data["repaymentFrequency"]) ||
    typeof data["minTermMonths"] !== "number" ||
    !Number.isInteger(data["minTermMonths"]) ||
    typeof data["maxTermMonths"] !== "number" ||
    !Number.isInteger(data["maxTermMonths"]) ||
    !isApprovalRole(data["approvalRole"]) ||
    !isReleaseRole(data["releaseRole"]) ||
    typeof data["smsEnabled"] !== "boolean" ||
    typeof data["smsWebhookUrl"] !== "string" ||
    typeof data["smsSenderName"] !== "string"
  )
    throw new Error("Invalid workspace settings.");

  if (
    data["minTermMonths"] < 1 ||
    data["maxTermMonths"] > 120 ||
    data["minTermMonths"] > data["maxTermMonths"]
  )
    throw new Error("Loan terms must be between 1 and 120 months.");

  let appBaseUrl: URL;
  try {
    appBaseUrl = new URL(data["appBaseUrl"].trim());
  } catch {
    throw new Error("Enter a valid website URL for staff invitations.");
  }
  if (
    !["http:", "https:"].includes(appBaseUrl.protocol) ||
    appBaseUrl.username ||
    appBaseUrl.password ||
    appBaseUrl.search ||
    appBaseUrl.hash
  )
    throw new Error("Staff website URL must be a valid HTTP or HTTPS base URL.");

  const smsWebhookUrl = data["smsWebhookUrl"].trim();
  const smsSenderName = data["smsSenderName"].trim();
  if (smsWebhookUrl.length > 2048 || smsSenderName.length > 32)
    throw new Error("SMS settings are too long.");
  if (smsWebhookUrl) {
    let url: URL;
    try {
      url = new URL(smsWebhookUrl);
    } catch {
      throw new Error("Enter a valid SMS webhook URL.");
    }
    if (!["http:", "https:"].includes(url.protocol))
      throw new Error("SMS webhook URL must use HTTP or HTTPS.");
  }
  if (data["smsEnabled"] && (!smsWebhookUrl || !smsSenderName))
    throw new Error("Enter the SMS webhook URL and sender name before enabling SMS.");

  return {
    appBaseUrl: appBaseUrl.origin,
    currencyCode: data["currencyCode"],
    interestMethod: data["interestMethod"],
    repaymentFrequency: data["repaymentFrequency"],
    minTermMonths: data["minTermMonths"],
    maxTermMonths: data["maxTermMonths"],
    approvalRole: data["approvalRole"],
    releaseRole: data["releaseRole"],
    smsEnabled: data["smsEnabled"],
    smsWebhookUrl,
    smsSenderName,
  };
}

export const getWorkspaceSettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const user = await currentUser();
  if (!user) throw new Error("Unauthorized");
  const settings = await readWorkspaceSettings();
  if (user.role === "admin") return settings;
  return {
    ...settings,
    emailConfigured: false,
    smsEnabled: false,
    smsWebhookUrl: "",
    smsSenderName: "",
    smsApiKeyConfigured: false,
  };
});

export const saveWorkspaceSettingsFn = createServerFn({ method: "POST" })
  .validator(validateSettings)
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user || user.role !== "admin") throw new Error("Administrator access required.");
    if (data.smsEnabled && !process.env["SMS_API_KEY"])
      throw new Error("Configure SMS_API_KEY on the server before enabling SMS.");

    const sql = database();
    try {
      const updated = await sql`
        update plms.workspace_settings
        set app_base_url=${data.appBaseUrl},
            currency_code=${data.currencyCode},
            interest_method=${data.interestMethod},
            repayment_frequency=${data.repaymentFrequency},
            min_term_months=${data.minTermMonths},
            max_term_months=${data.maxTermMonths},
            approval_role=${data.approvalRole},
            release_role=${data.releaseRole},
            sms_enabled=${data.smsEnabled},
            sms_webhook_url=${data.smsWebhookUrl},
            sms_sender_name=${data.smsSenderName},
            updated_at=now()
        where singleton=true
        returning singleton
      `;
      if (updated.length !== 1) throw new Error("Workspace settings are missing.");
    } finally {
      await sql.end();
    }

    return readWorkspaceSettings();
  });
