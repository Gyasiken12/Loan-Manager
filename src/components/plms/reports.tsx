import { useState } from "react";
import { ArrowUpRight, CalendarDays, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlms } from "@/lib/plms/store";
import { currencyTotals, downloadCsv } from "@/lib/plms/model";
import { PageHeading } from "./shell";

export function Reports() {
  const store = usePlms();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(store.today);
  const inRange = (date: string) =>
    (!from || date.slice(0, 10) >= from) && (!to || date.slice(0, 10) <= to);
  const loans = store.loans.filter((loan) => inRange(loan.created_at));
  const disbursed = store.loans.filter((loan) => loan.disbursed_at && inRange(loan.disbursed_at));
  const repayments = store.repayments.filter((repayment) => inRange(repayment.payment_date));

  const loanRows = (items: typeof loans) => [
    [
      "Loan",
      "Customer",
      "Date",
      "Currency",
      "Principal",
      "Interest method",
      "Interest rate (%)",
      "Term (months)",
      "Repayment frequency",
      "Total due",
      "Paid",
      "Outstanding",
      "Status",
    ],
    ...items.map((loan) => [
      loan.reference,
      store.customers.find((customer) => customer.id === loan.customer_id)?.name ?? "",
      loan.created_at.slice(0, 10),
      loan.currency_code,
      loan.principal,
      loan.interest_method,
      loan.interest_rate,
      loan.months,
      loan.repayment_frequency,
      loan.total_due,
      loan.paid,
      loan.total_due - loan.paid,
      loan.status,
    ]),
  ];

  const reports = [
    {
      name: "Customer register",
      description: "Customer contact and identification records",
      count: store.customers.filter((customer) => inRange(customer.created_at)).length,
      rows: () => [
        ["Name", "Email", "Phone", "Identification", "Address", "Registered"],
        ...store.customers
          .filter((customer) => inRange(customer.created_at))
          .map((customer) => [
            customer.name,
            customer.email,
            customer.phone,
            customer.identification,
            customer.address,
            customer.created_at.slice(0, 10),
          ]),
      ],
    },
    {
      name: "Loan applications",
      description: "Applications, terms and approval status",
      count: loans.length,
      rows: () => loanRows(loans),
    },
    {
      name: "Disbursement report",
      description: "Approved funds released to customers",
      count: disbursed.length,
      rows: () => [
        ["Loan", "Customer", "Disbursed date", "Currency", "Amount"],
        ...disbursed.map((loan) => [
          loan.reference,
          store.customers.find((customer) => customer.id === loan.customer_id)?.name ?? "",
          loan.disbursed_at ?? "",
          loan.currency_code,
          loan.principal,
        ]),
      ],
    },
    {
      name: "Repayment report",
      description: "Collections, payment methods and references",
      count: repayments.length,
      rows: () => [
        ["Loan", "Payment date", "Currency", "Amount", "Method", "Reference"],
        ...repayments.map((repayment) => {
          const loan = store.loans.find((item) => item.id === repayment.loan_id);
          return [
            loan?.reference ?? "",
            repayment.payment_date,
            loan?.currency_code ?? "",
            repayment.amount,
            repayment.method,
            repayment.reference,
          ];
        }),
      ],
    },
    {
      name: "Outstanding balances",
      description: "Current unpaid balances on disbursed loans",
      count: disbursed.filter((loan) => loan.total_due > loan.paid).length,
      rows: () => loanRows(disbursed.filter((loan) => loan.total_due > loan.paid)),
    },
    {
      name: "Overdue loans",
      description: "Current loans with unpaid due instalments",
      count: disbursed.filter((loan) => loan.status === "Overdue").length,
      rows: () => loanRows(disbursed.filter((loan) => loan.status === "Overdue")),
    },
  ];

  const metricTotals = [
    {
      label: "Disbursed in period",
      entries: disbursed.map((loan) => ({
        amount: loan.principal,
        currencyCode: loan.currency_code,
      })),
    },
    {
      label: "Recorded repayments",
      entries: repayments.map((repayment) => ({
        amount: repayment.amount,
        currencyCode:
          store.loans.find((loan) => loan.id === repayment.loan_id)?.currency_code ??
          store.settings.currencyCode,
      })),
    },
    {
      label: "Current outstanding",
      entries: disbursed.map((loan) => ({
        amount: loan.total_due - loan.paid,
        currencyCode: loan.currency_code,
      })),
    },
  ];

  return (
    <>
      <PageHeading
        title="Reports"
        description="Reliable records for informed decisions and accountability."
      />
      <div className="mb-7 flex flex-wrap items-end gap-4 border-b border-border pb-6">
        <span className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarDays size={15} />
          Reporting period
        </span>
        <label className="field">
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="field">
          To
          <input
            type="date"
            value={to}
            min={from}
            max={store.today}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <Button
          variant="ghost"
          className="mb-0.5"
          onClick={() => {
            setFrom("");
            setTo(store.today);
          }}
        >
          All time
        </Button>
      </div>
      <div className="mb-7 grid gap-5 sm:grid-cols-3">
        {metricTotals.map((metric) => (
          <div className="border-l-2 border-primary pl-4" key={metric.label}>
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="mt-2 text-2xl font-semibold">
              {currencyTotals(metric.entries, store.settings.currencyCode)}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {reports.map((report, index) => (
          <article key={report.name} className="panel p-6">
            <div className="mb-5 flex justify-between">
              <span
                className={`metric-icon ${
                  index % 2 ? "bg-info-soft text-info" : "bg-accent text-primary"
                }`}
              >
                <FileSpreadsheet size={18} />
              </span>
              <ArrowUpRight size={17} className="text-muted-foreground" />
            </div>
            <h2 className="text-sm">{report.name}</h2>
            <p className="mt-2 text-xs text-muted-foreground">{report.description}</p>
            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">{report.count} records</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    `plms-${report.name.toLowerCase().replaceAll(" ", "-")}`,
                    report.rows(),
                  )
                }
              >
                <Download />
                Export CSV
              </Button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
