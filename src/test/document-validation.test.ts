import { describe, expect, it } from "vitest";
import {
  hasValidImageSignature,
  hasValidDocumentSignature,
  isDocumentMimeType,
  isDocumentRecordId,
  isImageMimeType,
} from "@/lib/plms/document-validation";

describe("scanned document validation", () => {
  it("accepts only configured PDF and image MIME types", () => {
    expect(isDocumentMimeType("application/pdf")).toBe(true);
    expect(isDocumentMimeType("image/jpeg")).toBe(true);
    expect(isDocumentMimeType("image/png")).toBe(true);
    expect(isDocumentMimeType("text/html")).toBe(false);
  });

  it("checks actual file signatures rather than trusting MIME metadata", () => {
    expect(hasValidDocumentSignature("application/pdf", new TextEncoder().encode("%PDF-1.7"))).toBe(
      true,
    );
    expect(
      hasValidDocumentSignature("image/png", new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])),
    ).toBe(true);
    expect(hasValidDocumentSignature("image/jpeg", new Uint8Array([255, 216, 255]))).toBe(true);
    expect(hasValidDocumentSignature("application/pdf", new TextEncoder().encode("not pdf"))).toBe(
      false,
    );
  });

  it("accepts passport photos only as JPEG or PNG with matching signatures", () => {
    expect(isImageMimeType("image/jpeg")).toBe(true);
    expect(isImageMimeType("image/png")).toBe(true);
    expect(isImageMimeType("application/pdf")).toBe(false);
    expect(
      hasValidImageSignature("image/png", new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])),
    ).toBe(true);
    expect(hasValidImageSignature("image/jpeg", new Uint8Array([255, 216, 255]))).toBe(true);
    expect(hasValidImageSignature("image/jpeg", new Uint8Array([0, 0, 0]))).toBe(false);
  });

  it("validates record IDs before querying PostgreSQL", () => {
    expect(isDocumentRecordId("ba9e060a-74fa-4e31-b80b-9524f0e2e8b3")).toBe(true);
    expect(isDocumentRecordId("not-a-uuid")).toBe(false);
  });
});
