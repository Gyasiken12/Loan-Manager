export type Role = 'admin' | 'loan_officer' | 'loan_manager' | 'accounts_officer' | 'management';
export type Status = 'Pending' | 'Approved' | 'Active' | 'Completed' | 'Overdue' | 'Rejected' | 'Returned';
export interface Customer { id: string; name: string; email: string; phone: string; identification: string; address: string; created_at: string }
export interface Loan { id: string; reference: string; customer_id: string; principal: number; interest_rate: number; months: number; total_due: number; paid: number; status: Status; purpose: string; disbursed_at: string | null; created_at: string }
export interface Repayment { id: string; loan_id: string; amount: number; payment_date: string; method: string; reference: string; created_at: string }
export const roleNames: Record<Role, string> = { admin: 'Administrator', loan_officer: 'Loan officer', loan_manager: 'Loan manager', accounts_officer: 'Accounts officer', management: 'Management' };
export const money = (value: number) => new Intl.NumberFormat('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
export const currency = (value: number) => `GH₵ ${money(value)}`;
export function terms(principal: number, rate: number, months: number) {
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(rate) || rate < 0 || rate > 100 || !Number.isInteger(months) || months < 1 || months > 120) throw new Error('Enter valid loan terms.');
  const total = Math.round(principal * (1 + rate / 100) * 100) / 100;
  return { total, interest: Math.round((total - principal) * 100) / 100, instalment: Math.round(total / months * 100) / 100 };
}
export function can(role: Role | null, action: 'customer' | 'loan' | 'approve' | 'payment' | 'users') {
  if (role === 'admin') return true;
  return (action === 'customer' || action === 'loan') ? role === 'loan_officer' : action === 'approve' ? role === 'loan_manager' : action === 'payment' ? role === 'accounts_officer' : false;
}
export function validPayment(loan: Loan, amount: number) { return ['Active', 'Overdue'].includes(loan.status) && Number.isFinite(amount) && amount > 0 && Math.round(amount * 100) <= Math.round((loan.total_due - loan.paid) * 100); }
export function effectiveStatus(loan: Loan, today: string): Status {
  if (loan.status !== 'Active' || !loan.disbursed_at) return loan.status;
  const start = new Date(`${loan.disbursed_at}T00:00:00Z`);
  const elapsed = Math.max(0, (Number(today.slice(0, 4)) - start.getUTCFullYear()) * 12 + Number(today.slice(5, 7)) - start.getUTCMonth() - 1 - (Number(today.slice(8, 10)) < start.getUTCDate() ? 1 : 0));
  return loan.paid + 0.005 < Math.round(loan.total_due * Math.min(elapsed, loan.months) / loan.months * 100) / 100 ? 'Overdue' : loan.status;
}
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map(row => row.map(cell => { const value = String(cell); const safe = /^[=+@\-\t\r]/.test(value) ? `'${value}` : value; return `"${safe.replaceAll('"', '""')}"`; }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a'); link.href = url; link.download = `${name}.csv`; link.click(); URL.revokeObjectURL(url);
}
