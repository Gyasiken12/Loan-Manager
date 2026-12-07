import type { Customer, Loan, Repayment } from './model';
const names = ['Kwame Mensah', 'Akosua Owusu', 'Daniel Asante', 'Ama Boateng', 'Kofi Adu', 'Abena Osei', 'Emmanuel Agyeman', 'Efua Appiah'];
export const demoCustomers: Customer[] = names.map((name, i) => ({ id: `c${i}`, name, email: `${name.toLowerCase().replace(' ', '.')}@example.com`, phone: `024 000 00${String(i).padStart(2, '0')}`, identification: `DEMO-${1000+i}`, address: i % 2 ? 'Kumasi, Ghana' : 'Accra, Ghana', created_at: '2026-10-01T10:00:00Z' }));
export const demoLoans: Loan[] = [
  { id:'l1', reference:'LN-2026-0248', customer_id:'c0', principal:25000, interest_rate:12, months:6, total_due:28000, paid:14000, status:'Active', purpose:'Business expansion', disbursed_at:'2026-09-01', created_at:'2026-08-28T10:00:00Z' },
  { id:'l2', reference:'LN-2026-0247', customer_id:'c1', principal:15000, interest_rate:10, months:6, total_due:16500, paid:0, status:'Pending', purpose:'Working capital', disbursed_at:null, created_at:'2026-12-07T09:30:00Z' },
  { id:'l3', reference:'LN-2026-0246', customer_id:'c2', principal:40000, interest_rate:15, months:12, total_due:46000, paid:12000, status:'Overdue', purpose:'Equipment purchase', disbursed_at:'2026-06-01', created_at:'2026-05-28T10:00:00Z' },
  { id:'l4', reference:'LN-2026-0245', customer_id:'c3', principal:10000, interest_rate:10, months:3, total_due:11000, paid:11000, status:'Completed', purpose:'Personal loan', disbursed_at:'2026-08-01', created_at:'2026-07-28T10:00:00Z' },
  { id:'l5', reference:'LN-2026-0244', customer_id:'c4', principal:30000, interest_rate:12, months:6, total_due:33600, paid:16800, status:'Active', purpose:'Inventory financing', disbursed_at:'2026-09-01', created_at:'2026-08-28T10:00:00Z' },
  { id:'l6', reference:'LN-2026-0243', customer_id:'c5', principal:18000, interest_rate:10, months:6, total_due:19800, paid:0, status:'Pending', purpose:'Business expansion', disbursed_at:null, created_at:'2026-12-06T11:00:00Z' },
  { id:'l7', reference:'LN-2026-0242', customer_id:'c6', principal:50000, interest_rate:12, months:12, total_due:56000, paid:14000, status:'Active', purpose:'Vehicle purchase', disbursed_at:'2026-09-01', created_at:'2026-08-28T10:00:00Z' },
  { id:'l8', reference:'LN-2026-0241', customer_id:'c7', principal:12000, interest_rate:10, months:6, total_due:13200, paid:0, status:'Approved', purpose:'Working capital', disbursed_at:null, created_at:'2026-12-05T11:00:00Z' },
];
export const demoRepayments: Repayment[] = [
  {id:'r1',loan_id:'l1',amount:4666.67,payment_date:'2026-12-07',method:'Mobile money',reference:'MOMO-0001',created_at:'2026-12-07T09:45:00Z'},
  {id:'r2',loan_id:'l5',amount:5600,payment_date:'2026-12-06',method:'Bank transfer',reference:'TRF-0002',created_at:'2026-12-06T14:00:00Z'},
  {id:'r3',loan_id:'l7',amount:4666.67,payment_date:'2026-12-05',method:'Cash',reference:'CASH-0003',created_at:'2026-12-05T12:00:00Z'},
];
