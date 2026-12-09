import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlms } from "@/lib/plms/store";
import type { Customer } from "@/lib/plms/model";
import { isImageMimeType, MAX_CUSTOMER_PHOTO_BYTES } from "@/lib/plms/document-validation";
import { formField } from "./form-utils";

interface Props {
  open: boolean;
  onOpenChange: (value: boolean) => void;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      "error",
      () => reject(new Error("Could not read the passport photo.")),
      { once: true },
    );
    reader.addEventListener(
      "load",
      () => {
        if (typeof reader.result !== "string") {
          reject(new Error("Could not read the passport photo."));
          return;
        }
        const separator = reader.result.indexOf(",");
        if (separator < 0) {
          reject(new Error("Could not encode the passport photo."));
          return;
        }
        resolve(reader.result.slice(separator + 1));
      },
      { once: true },
    );
    reader.readAsDataURL(file);
  });
}

export function CustomerForm({
  open,
  onOpenChange,
  customer,
}: {
  customer?: Customer;
} & Props) {
  const store = usePlms();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const photoFile = data.get("profilePhoto");
      let photo: { base64: string; mimeType: string } | undefined;
      if (photoFile instanceof File && photoFile.size > 0) {
        if (photoFile.size > MAX_CUSTOMER_PHOTO_BYTES)
          throw new Error("Passport photo must be 2 MB or smaller.");
        if (!isImageMimeType(photoFile.type))
          throw new Error("Choose a JPEG or PNG passport photo.");
        photo = { base64: await readAsBase64(photoFile), mimeType: photoFile.type };
      }
      await store.addCustomer(
        {
          name: formField(data, "name").trim(),
          email: formField(data, "email"),
          phone: formField(data, "phone"),
          identification: formField(data, "identification"),
          address: formField(data, "address"),
        },
        customer?.id,
        photo,
      );
      toast.success(customer ? "Customer updated" : "Customer registered");
      onOpenChange(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save customer");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>{customer ? "Edit customer" : "Register customer"}</DialogTitle>
        <DialogDescription>Customer details</DialogDescription>
        <form onSubmit={submit} className="space-y-5">
          <div className="form-grid">
            <label className="field">
              Full name
              <input name="name" required minLength={2} defaultValue={customer?.name} />
            </label>
            <label className="field">
              Phone number
              <input name="phone" type="tel" required defaultValue={customer?.phone} />
            </label>
            <label className="field">
              Email address
              <input name="email" type="email" defaultValue={customer?.email} />
            </label>
            <label className="field">
              Identification number
              <input name="identification" required defaultValue={customer?.identification} />
            </label>
            <label className="field sm:col-span-2">
              Address
              <textarea name="address" defaultValue={customer?.address} />
            </label>
            <label className="field sm:col-span-2">
              Passport photo
              <input
                name="profilePhoto"
                type="file"
                accept="image/jpeg,image/png"
                className="mt-1 w-full text-sm"
              />
              <span className="text-xs text-muted-foreground">
                Optional · JPEG or PNG · up to 2 MB
              </span>
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              <Check />
              {busy ? "Saving…" : "Save customer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
