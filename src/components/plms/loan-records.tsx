import { useState } from "react";
import {
  Plus,
  Search,
  Download,
  ArrowUpRight,
  Check,
  X,
  RotateCcw,
  Send,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlms } from "@/lib/plms/store";
import { can, currency, downloadCsv, terms, type Loan } from "@/lib/plms/model";
import { PageHeading, Person, StatusBadge } from "./shell";
import { LoanForm, PaymentForm } from "./forms";
import { DocumentsPanel } from "./documents";

export function Loans({
  initialSearch = "",
  initialStatus = "All",
}: {
  initialSearch?: string;
  initialStatus?: string;
}) {
  const store = usePlms();
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState(initialStatus);
  const [form, setForm] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const filtered = store.loans.filter(
    (l) =>
      (status === "All" || l.status === status) &&
      `${l.reference} ${store.customers.find((c) => c.id === l.customer_id)?.name}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const detail = store.loans.find((l) => l.id === detailId);
  async function transition(id: string, next: string) {
    setBusy(true);
    try {
      await store.transition(id, next);
      toast.success(next === "Active" ? "Loan disbursed" : `Application ${next.toLowerCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update loan");
    } finally {
      setBusy(false);
    }
  }
  function statement(loan: Loan) {
    downloadCsv(`${loan.reference}-statement`, [
      ["Loan", loan.reference],
      ["Customer", store.customers.find((c) => c.id === loan.customer_id)?.name ?? ""],
      ["Currency", loan.currency_code],
      ["Principal", loan.principal],
      [
        loan.interest_method === "flat" ? "Flat interest (%)" : "Annual reducing-balance rate (%)",
        loan.interest_rate,
      ],
      ["Repayment frequency", loan.repayment_frequency],
      ["Total due", loan.total_due],
      ["Total paid", loan.paid],
      ["Balance", Math.round((loan.total_due - loan.paid) * 100) / 100],
      [],
      ["Payment date", `Amount (${loan.currency_code})`, "Method", "Reference"],
      ...store.repayments
        .filter((r) => r.loan_id === loan.id)
        .map((r) => [r.payment_date, r.amount, r.method, r.reference]),
    ]);
  }
  return (
    <>
      <PageHeading
        title="Loans"
        description="Every application, every approval, every step forward."
      >
        {can(store.role, "loan") && (
          <Button onClick={() => setForm(true)}>
            <Plus />
            New loan
          </Button>
        )}
      </PageHeading>
      <div className="mb-6 flex flex-wrap gap-3">
        {["All", "Pending", "Active", "Overdue", "Completed"].map((s) => (
          <Button
            key={s}
            variant={status === s ? "secondary" : "ghost"}
            onClick={() => setStatus(s)}
            size="sm"
          >
            {s}
            <span className="ml-1 text-[10px] text-muted-foreground">
              {s === "All" ? store.loans.length : store.loans.filter((l) => l.status === s).length}
            </span>
          </Button>
        ))}
      </div>
      <div className="panel">
        <div className="filters">
          <h2 className="text-sm font-semibold">Loan portfolio</h2>
          <div className="flex flex-wrap gap-3">
            <div className="search-box w-60">
              <Search size={15} />
              <input
                aria-label="Search loans"
                placeholder="Search loan or customer…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Loan status"
              className="period-picker"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {[
                "All",
                "Pending",
                "Approved",
                "Active",
                "Overdue",
                "Completed",
                "Rejected",
                "Returned",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer / loan</th>
                <th>Principal</th>
                <th>Rate / term</th>
                <th>Outstanding</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((l, i) => (
                <tr key={l.id}>
                  <td>
                    <Person
                      name={store.customers.find((c) => c.id === l.customer_id)?.name ?? "Customer"}
                      detail={l.reference}
                      index={i}
                    />
                  </td>
                  <td className="font-medium">{currency(l.principal, l.currency_code)}</td>
                  <td>
                    {l.interest_rate}% · {l.months} months
                  </td>
                  <td>{l.disbursed_at ? currency(l.total_due - l.paid, l.currency_code) : "—"}</td>
                  <td>
                    <StatusBadge status={l.status} />
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open ${l.reference}`}
                      onClick={() => setDetailId(l.id)}
                    >
                      <ArrowUpRight />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="empty">
              {store.loading ? "Loading loans…" : "No loans match this view."}
            </p>
          )}
        </div>
        <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
          {filtered.length} loans · Amounts shown in each loan’s currency
        </div>
      </div>
      <LoanForm open={form} onOpenChange={setForm} />
      <Dialog
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogTitle>{detail?.reference}</DialogTitle>
          <DialogDescription>
            {store.customers.find((c) => c.id === detail?.customer_id)?.name} · Loan details
          </DialogDescription>
          {detail && (
            <>
              <div className="flex justify-between">
                <StatusBadge status={detail.status} />
                <span className="text-xs text-muted-foreground">
                  {detail.created_at.slice(0, 10)}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-5 rounded-md bg-secondary p-5 text-xs">
                {[
                  ["Principal", currency(detail.principal, detail.currency_code)],
                  ["Total repayment", currency(detail.total_due, detail.currency_code)],
                  [
                    detail.interest_method === "flat" ? "Flat interest" : "Annual rate",
                    `${detail.interest_rate}%`,
                  ],
                  ["Term", `${detail.months} months`],
                  [
                    `${detail.repayment_frequency} instalment`,
                    currency(
                      terms(
                        detail.principal,
                        detail.interest_rate,
                        detail.months,
                        detail.interest_method,
                        detail.repayment_frequency,
                      ).instalment,
                      detail.currency_code,
                    ),
                  ],
                  [
                    "Outstanding",
                    detail.disbursed_at
                      ? currency(detail.total_due - detail.paid, detail.currency_code)
                      : "Not disbursed",
                  ],
                  ["Purpose", detail.purpose],
                  ["Disbursed", detail.disbursed_at ?? "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                {detail.status === "Pending" &&
                  can(store.role, "approve", {
                    approvalRole: detail.approval_role,
                    releaseRole: detail.release_role,
                  }) && (
                    <>
                      <Button disabled={busy} onClick={() => transition(detail.id, "Approved")}>
                        <Check />
                        Approve
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => transition(detail.id, "Returned")}
                      >
                        <RotateCcw />
                        Return
                      </Button>
                      <Button
                        disabled={busy}
                        variant="destructive"
                        onClick={() => transition(detail.id, "Rejected")}
                      >
                        <X />
                        Reject
                      </Button>
                    </>
                  )}
                {detail.status === "Approved" &&
                  can(store.role, "release", {
                    approvalRole: detail.approval_role,
                    releaseRole: detail.release_role,
                  }) && (
                    <Button disabled={busy} onClick={() => transition(detail.id, "Active")}>
                      <Send />
                      Disburse loan
                    </Button>
                  )}
                {detail.status === "Returned" && can(store.role, "loan") && (
                  <Button disabled={busy} onClick={() => transition(detail.id, "Pending")}>
                    <Send />
                    Resubmit for review
                  </Button>
                )}
                {["Active", "Overdue"].includes(detail.status) && can(store.role, "payment") && (
                  <Button
                    onClick={() => {
                      setPaymentId(detail.id);
                      setDetailId(null);
                    }}
                  >
                    <Wallet />
                    Record repayment
                  </Button>
                )}
                <Button variant="outline" onClick={() => statement(detail)}>
                  <Download />
                  Statement
                </Button>
              </div>
              <DocumentsPanel
                kind="loan"
                recordId={detail.id}
                authenticated={store.authenticated}
              />
              <h3 className="mt-3 text-sm">Repayment history</h3>
              {store.repayments
                .filter((r) => r.loan_id === detail.id)
                .map((r) => (
                  <div
                    className="flex justify-between border-t border-border py-3 text-xs"
                    key={r.id}
                  >
                    <span>
                      {r.payment_date}
                      <span className="mt-1 block text-muted-foreground">
                        {r.method} · {r.reference}
                      </span>
                    </span>
                    <strong>{currency(r.amount, detail.currency_code)}</strong>
                  </div>
                ))}
            </>
          )}
        </DialogContent>
      </Dialog>
      <PaymentForm
        key={paymentId ?? "empty"}
        open={!!paymentId}
        onOpenChange={(open) => {
          if (!open) setPaymentId(null);
        }}
        loanId={paymentId ?? ""}
      />
    </>
  );
}
