export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_CUSTOMER_PHOTO_BYTES = 2 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png"] as const;

export type DocumentMimeType = (typeof DOCUMENT_MIME_TYPES)[number];
export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

export function isDocumentRecordId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isDocumentMimeType(value: string): value is DocumentMimeType {
  return DOCUMENT_MIME_TYPES.some((type) => type === value);
}

export function isImageMimeType(value: string): value is ImageMimeType {
  return IMAGE_MIME_TYPES.some((type) => type === value);
}

export function hasValidImageSignature(mimeType: ImageMimeType, content: Uint8Array) {
  if (mimeType === "image/png") {
    return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => content[index] === byte);
  }
  return content[0] === 255 && content[1] === 216 && content[2] === 255;
}

export function hasValidDocumentSignature(mimeType: DocumentMimeType, content: Uint8Array) {
  if (mimeType === "application/pdf") {
    return new TextDecoder().decode(content.subarray(0, 5)) === "%PDF-";
  }
  return hasValidImageSignature(mimeType, content);
}
