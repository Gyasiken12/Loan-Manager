import { useEffect, useState } from "react";
import { Plus, CircleDollarSign } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlms } from "@/lib/plms/store";
import { currency, roleNames, terms } from "@/lib/plms/model";
import { formField } from "./form-utils";
interface Props {
  open: boolean;
  onOpenChange: (value: boolean) => void;
}
export function LoanForm({ open, onOpenChange }: Props) {
  const store = usePlms();
  const [principal, setPrincipal] = useState(10000);
  const [rate, setRate] = useState(10);
  const [months, setMonths] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setMonths((current) =>
      Math.max(store.settings.minTermMonths, Math.min(current, store.settings.maxTermMonths)),
    );
  }, [store.settings.maxTermMonths, store.settings.minTermMonths]);
  let calculated = null;
  try {
    calculated = terms(
      principal,
      rate,
      months,
      store.settings.interestMethod,
      store.settings.repaymentFrequency,
    );
  } catch {
    calculated = null;
  }
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      await store.addLoan({
        customer_id: formField(data, "customer"),
        principal,
        interest_rate: rate,
        months,
        purpose: formField(data, "purpose"),
      });
      toast.success("Loan application submitted");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit loan");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogTitle>New loan application</DialogTitle>
        <DialogDescription>
          Application will be submitted for {roleNames[store.settings.approvalRole]} approval.
        </DialogDescription>
        <form className="space-y-5" onSubmit={submit}>
          <label className="field">
            Customer
            <select name="customer" required defaultValue="">
              <option value="" disabled>
                Select a customer
              </option>
              {store.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              Loan amount ({store.settings.currencyCode})
              <input
                aria-label={`Loan amount (${store.settings.currencyCode})`}
                type="number"
                min="0.01"
                max="999999999999"
                step="0.01"
                required
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
              />
            </label>
            <label className="field">
              {store.settings.interestMethod === "flat"
                ? "Flat interest (%)"
                : "Annual interest rate (%)"}
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                required
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
              />
            </label>
            <label className="field">
              Duration (months)
              <input
                type="number"
                min={store.settings.minTermMonths}
                max={store.settings.maxTermMonths}
                required
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
              />
            </label>
            <label className="field">
              Purpose
              <input name="purpose" required placeholder="e.g. Working capital" />
            </label>
          </div>
          {calculated && (
            <div className="space-y-2 rounded-md bg-accent p-4 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Total interest</span>
                <span>{currency(calculated.interest, store.settings.currencyCode)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Total repayment</span>
                <span>{currency(calculated.total, store.settings.currencyCode)}</span>
              </div>
              <div className="flex justify-between border-t border-primary/15 pt-2 font-semibold text-primary">
                <span>
                  {store.settings.repaymentFrequency === "monthly"
                    ? "Monthly"
                    : store.settings.repaymentFrequency === "biweekly"
                      ? "Biweekly"
                      : "Weekly"}{" "}
                  instalment
                </span>
                <span>{currency(calculated.instalment, store.settings.currencyCode)}</span>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !calculated || !store.customers.length}>
              <Plus />
              {busy ? "Submitting…" : "Submit application"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function PaymentForm({ open, onOpenChange, loanId = "" }: Props & { loanId?: string }) {
  const store = usePlms();
  const [selected, setSelected] = useState(loanId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = store.loans.find((l) => l.id === (selected || loanId));
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      await store.pay(
        selected || loanId,
        Number(data.get("amount")),
        formField(data, "date"),
        formField(data, "method"),
        formField(data, "reference"),
      );
      toast.success("Repayment recorded");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record payment");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Record repayment</DialogTitle>
        <DialogDescription>Payment will update the outstanding balance</DialogDescription>
        <form className="space-y-5" onSubmit={submit}>
          <label className="field">
            Loan
            <select
              required
              value={selected || loanId}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="" disabled>
                Select an active loan
              </option>
              {store.loans
                .filter((l) => ["Active", "Overdue"].includes(l.status))
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.reference} · {store.customers.find((c) => c.id === l.customer_id)?.name}
                  </option>
                ))}
            </select>
          </label>
          {current && (
            <div className="flex justify-between rounded-md bg-accent p-4 text-xs text-primary">
              <span>Outstanding balance</span>
              <strong>{currency(current.total_due - current.paid, current.currency_code)}</strong>
            </div>
          )}
          <div className="form-grid">
            <label className="field">
              Amount ({current?.currency_code ?? store.settings.currencyCode})
              <input
                name="amount"
                type="number"
                min="0.01"
                max={
                  current ? Math.round((current.total_due - current.paid) * 100) / 100 : undefined
                }
                step="0.01"
                required
              />
            </label>
            <label className="field">
              Payment date
              <input
                name="date"
                type="date"
                required
                defaultValue={store.today}
                min={current?.disbursed_at ?? undefined}
                max={store.today}
              />
            </label>
            <label className="field">
              Payment method
              <select name="method">
                <option>Bank transfer</option>
                <option>Mobile money</option>
                <option>Cash</option>
              </select>
            </label>
            <label className="field">
              Payment reference
              <input name="reference" />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !current}>
              <CircleDollarSign />
              {busy ? "Recording…" : "Record payment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
