import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  downloadDocumentFn,
  listDocumentsFn,
  uploadDocumentFn,
} from "@/lib/plms/documents.functions";

type DocumentKind = "customer" | "loan";

interface DocumentRecord {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("error", () => reject(new Error("Could not read the selected file.")), {
      once: true,
    });
    reader.addEventListener(
      "load",
      () => {
        if (typeof reader.result !== "string") {
          reject(new Error("Could not read the selected file."));
          return;
        }
        const separator = reader.result.indexOf(",");
        if (separator < 0) {
          reject(new Error("Could not encode the selected file."));
          return;
        }
        resolve(reader.result.slice(separator + 1));
      },
      { once: true },
    );
    reader.readAsDataURL(file);
  });
}

export function DocumentsPanel({
  kind,
  recordId,
  authenticated,
}: {
  kind: DocumentKind;
  recordId: string;
  authenticated: boolean;
}) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!authenticated) return;
    try {
      setDocuments(await listDocumentsFn({ data: { kind, id: recordId } }));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load documents.");
    }
  }, [authenticated, kind, recordId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setError("Choose a document no larger than 5 MB.");
      return;
    }
    if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      setError("Upload a PDF, JPEG or PNG document.");
      return;
    }
    setBusy(true);
    try {
      const base64 = await readAsBase64(file);
      await uploadDocumentFn({
        data: { kind, id: recordId, fileName: file.name, mimeType: file.type, base64 },
      });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not upload document.");
    } finally {
      setBusy(false);
    }
  }

  async function download(document: DocumentRecord) {
    setError("");
    try {
      const result = await downloadDocumentFn({ data: { id: document.id } });
      const bytes = Uint8Array.from(atob(result.content), (character) => character.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: result.mime_type }));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = result.file_name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not download document.");
    }
  }

  return (
    <section className="space-y-3 border-t border-border pt-4">
      <div>
        <h3 className="text-sm font-medium">Scanned documents</h3>
        <p className="text-xs text-muted-foreground">PDF, JPEG or PNG · up to 5 MB each</p>
      </div>
      {authenticated ? (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
          <Upload size={15} />
          {busy ? "Uploading…" : "Upload document"}
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            disabled={busy}
            onChange={(event) => {
              void upload(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sign in to upload or view saved documents.{" "}
          <Link to="/auth" className="text-primary underline">
            Staff sign in
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {authenticated && documents.length > 0 ? (
        <ul className="divide-y divide-border rounded-md border">
          {documents.map((document) => (
            <li key={document.id} className="flex items-center justify-between gap-3 p-3 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <FileText size={15} className="shrink-0 text-muted-foreground" />
                <span className="truncate">{document.file_name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {Math.ceil(document.file_size / 1024)} KB
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Download ${document.file_name}`}
                onClick={() => {
                  void download(document);
                }}
              >
                <Download />
              </Button>
            </li>
          ))}
        </ul>
      ) : authenticated ? (
        <p className="text-xs text-muted-foreground">No documents uploaded yet.</p>
      ) : null}
    </section>
  );
}
