import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currency, type CurrencyCode, type Loan, type Repayment } from "@/lib/plms/model";

export function DashboardPerformance({
  loans,
  repayments,
  today,
  defaultCurrency,
}: {
  loans: Loan[];
  repayments: Repayment[];
  today: string;
  defaultCurrency: CurrencyCode;
}) {
  const [period, setPeriod] = useState(6);
  const [selectedCurrency, setSelectedCurrency] = useState(defaultCurrency);
  const currencyCodes = [
    ...new Set([defaultCurrency, ...loans.map((loan) => loan.currency_code)]),
  ].toSorted();

  useEffect(() => {
    setSelectedCurrency(defaultCurrency);
  }, [defaultCurrency]);

  const selectedLoans = loans.filter((loan) => loan.currency_code === selectedCurrency);
  const selectedRepayments = repayments.filter((repayment) =>
    selectedLoans.some((loan) => loan.id === repayment.loan_id),
  );
  const chart = Array.from({ length: period }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - period + 1 + index);
    const month = date.toISOString().slice(0, 7);
    return {
      name: date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
      disbursed: selectedLoans
        .filter((loan) => loan.disbursed_at?.startsWith(month))
        .reduce((sum, loan) => sum + loan.principal, 0),
      repaid: selectedRepayments
        .filter((repayment) => repayment.payment_date.startsWith(month))
        .reduce((sum, repayment) => sum + repayment.amount, 0),
    };
  });

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Loan performance</h2>
          <p>Disbursements and recorded repayments over time</p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Chart currency"
            className="period-picker"
            value={selectedCurrency}
            onChange={(event) => {
              const currencyCode = currencyCodes.find((code) => code === event.target.value);
              if (currencyCode) setSelectedCurrency(currencyCode);
            }}
          >
            {currencyCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          <select
            aria-label="Chart period"
            className="period-picker"
            value={period}
            onChange={(event) => setPeriod(Number(event.target.value))}
          >
            <option value={6}>Last 6 months</option>
            <option value={12}>Last 12 months</option>
          </select>
        </div>
      </div>
      <div className="flex gap-5 px-[22px] pt-5">
        <span className="legend">
          <span className="legend-dot" />
          Loans disbursed
        </span>
        <span className="legend">
          <span className="legend-dot secondary" />
          Repayments received
        </span>
        <span className="ml-auto text-[10px] text-muted-foreground">{selectedCurrency}</span>
      </div>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chart} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
            <defs>
              <linearGradient id="disbursement-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.16} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              tickFormatter={(value) => `${Number(value) / 1000}k`}
              width={47}
            />
            <Tooltip formatter={(value: number) => currency(value, selectedCurrency)} />
            <Area
              type="monotone"
              dataKey="disbursed"
              name="Disbursed"
              stroke="var(--primary)"
              strokeWidth={2.5}
              fill="url(#disbursement-fill)"
            />
            <Area
              type="monotone"
              dataKey="repaid"
              name="Repayments"
              stroke="var(--chart-2)"
              strokeWidth={2}
              fill="transparent"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
