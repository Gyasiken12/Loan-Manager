import { Resend } from "resend";
import { roleNames, type Role } from "./model";

const DEFAULT_FROM_EMAIL = "onboarding@resend.dev";

export function isResendConfigured() {
  return Boolean(process.env["RESEND_API_KEY"]?.trim());
}

function createResendClient() {
  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  if (!apiKey) throw new Error("Resend is not configured. Set RESEND_API_KEY on the server.");
  return {
    client: new Resend(apiKey),
    from: process.env["RESEND_FROM_EMAIL"]?.trim() || DEFAULT_FROM_EMAIL,
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

export async function sendStaffOnboardingEmail(email: string, role: Role, appBaseUrl: string) {
  const accessLink = new URL("/auth", appBaseUrl).toString();
  const displayRole = roleNames[role];
  const { client, from } = createResendClient();
  const { error } = await client.emails.send({
    from,
    to: email,
    subject: "Your Loan Manager access is ready",
    text: [
      "Your Loan Manager account is ready.",
      `Sign in at: ${accessLink}`,
      `Assigned role: ${displayRole}. Your access is limited to this role.`,
      "Your password is not included in this email. Use the sign-in details provided by your administrator.",
    ].join("\n\n"),
    html: `<p>Your Loan Manager account is ready.</p><p><a href="${escapeHtml(accessLink)}">Sign in to Loan Manager</a></p><p>Assigned role: <strong>${escapeHtml(displayRole)}</strong>. Your access is limited to this role.</p><p>Your password is not included in this email. Use the sign-in details provided by your administrator.</p>`,
  });
  if (error) throw new Error(error.message);
}
