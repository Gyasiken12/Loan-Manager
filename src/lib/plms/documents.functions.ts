import { createServerFn } from "@tanstack/react-start";
import { currentUser, database } from "./database.server";
import {
  MAX_DOCUMENT_BYTES,
  hasValidDocumentSignature,
  isDocumentMimeType,
  isDocumentRecordId,
} from "./document-validation";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const listDocumentsFn = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      (data.kind !== "customer" && data.kind !== "loan") ||
      typeof data.id !== "string"
    )
      throw new Error("Invalid document record");
    if (!isDocumentRecordId(data.id)) throw new Error("Invalid record ID");
    return { kind: data.kind, id: data.id };
  })
  .handler(async ({ data }) => {
    if (!(await currentUser())) throw new Error("Unauthorized");
    const sql = database();
    const rows =
      data.kind === "customer"
        ? await sql<
            {
              id: string;
              file_name: string;
              mime_type: string;
              file_size: number;
              created_at: string;
            }[]
          >`
          select id::text,file_name,mime_type,file_size,created_at::text from plms.documents where customer_id=${data.id}::uuid order by created_at desc
        `
        : await sql<
            {
              id: string;
              file_name: string;
              mime_type: string;
              file_size: number;
              created_at: string;
            }[]
          >`
          select id::text,file_name,mime_type,file_size,created_at::text from plms.documents where loan_id=${data.id}::uuid order by created_at desc
        `;
    await sql.end();
    return rows;
  });

export const uploadDocumentFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (
      !isObject(data) ||
      (data.kind !== "customer" && data.kind !== "loan") ||
      typeof data.id !== "string" ||
      typeof data.fileName !== "string" ||
      typeof data.mimeType !== "string" ||
      typeof data.base64 !== "string"
    ) {
      throw new Error("Invalid document upload");
    }
    if (!isDocumentMimeType(data.mimeType)) throw new Error("Upload a PDF, JPEG or PNG document.");
    if (data.base64.length > Math.ceil((MAX_DOCUMENT_BYTES * 4) / 3) + 8)
      throw new Error("Document must be 5 MB or smaller.");
    return {
      kind: data.kind,
      id: data.id,
      fileName: data.fileName,
      mimeType: data.mimeType,
      base64: data.base64,
    };
  })
  .handler(async ({ data }) => {
    const user = await currentUser();
    if (!user) throw new Error("Unauthorized");
    if (!isDocumentRecordId(data.id)) throw new Error("Invalid record ID");
    const content = Buffer.from(data.base64, "base64");
    if (content.length === 0 || content.length > MAX_DOCUMENT_BYTES)
      throw new Error("Document must be between 1 byte and 5 MB.");
    if (!hasValidDocumentSignature(data.mimeType, content))
      throw new Error("The file contents do not match the selected document type.");
    const fileName = Array.from(data.fileName, (character) => {
      const code = character.charCodeAt(0);
      return character === "/" || character === "\\" || code < 32 || code === 127 ? "_" : character;
    })
      .join("")
      .slice(0, 180);
    if (!fileName) throw new Error("Document filename is required.");
    const sql = database();
    if (data.kind === "customer") {
      await sql`
        insert into plms.documents (customer_id,file_name,mime_type,file_size,content,uploaded_by)
        values (${data.id}::uuid,${fileName},${data.mimeType},${content.length},decode(${content.toString("base64")} ,'base64'),${user.id}::uuid)
      `;
    } else {
      await sql`
        insert into plms.documents (loan_id,file_name,mime_type,file_size,content,uploaded_by)
        values (${data.id}::uuid,${fileName},${data.mimeType},${content.length},decode(${content.toString("base64")} ,'base64'),${user.id}::uuid)
      `;
    }
    await sql.end();
    return { ok: true };
  });

export const downloadDocumentFn = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    if (!isObject(data) || typeof data.id !== "string") throw new Error("Invalid document");
    if (!isDocumentRecordId(data.id)) throw new Error("Invalid document");
    return { id: data.id };
  })
  .handler(async ({ data }) => {
    if (!(await currentUser())) throw new Error("Unauthorized");
    const sql = database();
    const rows = await sql<{ file_name: string; mime_type: string; content: string }[]>`
      select file_name,mime_type,encode(content,'base64') as content from plms.documents where id=${data.id}::uuid
    `;
    await sql.end();
    const document = rows[0];
    if (!document) throw new Error("Document not found");
    return document;
  });
