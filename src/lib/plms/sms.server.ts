import { database } from "./database.server";
import { readWorkspaceSettings } from "./settings.server";

export async function sendText(phone: string, message: string, customerId?: string) {
  const apiKey = process.env["SMS_API_KEY"];
  const settings = await readWorkspaceSettings();
  if (!settings.smsEnabled || !phone) return;
  if (!settings.smsWebhookUrl || !apiKey || !settings.smsSenderName)
    throw new Error("SMS is enabled but its server configuration is incomplete.");

  const sql = database();
  const response = await fetch(settings.smsWebhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ sender: settings.smsSenderName, to: phone, message }),
  });
  const detail = await response.text();
  await sql`
    insert into plms.sms_log (customer_id,phone,message,status,detail)
    values (${customerId ?? null}::uuid,${phone},${message},${response.ok ? "Sent" : "Failed"},${detail.slice(0, 2000)})
  `;
  await sql.end();
  if (!response.ok) throw new Error("SMS provider rejected the message.");
}
