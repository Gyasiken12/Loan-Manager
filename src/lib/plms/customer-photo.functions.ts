import { createServerFn } from "@tanstack/react-start";
import { currentUser, database } from "./database.server";
import { isDocumentRecordId } from "./document-validation";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const getCustomerPhotoFn = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data["customerId"] !== "string")
      throw new Error("Invalid customer photo request.");
    if (!isDocumentRecordId(data["customerId"])) throw new Error("Invalid customer ID.");
    return { customerId: data["customerId"] };
  })
  .handler(async ({ data }) => {
    if (!(await currentUser())) throw new Error("Unauthorized");
    const sql = database();
    const rows = await sql<{ mime_type: string; base64: string }[]>`
      select mime_type, encode(content,'base64') as base64
      from plms.customer_photos where customer_id=${data.customerId}::uuid
    `;
    await sql.end();
    const photo = rows[0];
    return photo ? { mimeType: photo.mime_type, base64: photo.base64 } : null;
  });
