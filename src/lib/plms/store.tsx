import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { demoCustomers, demoLoans, demoRepayments } from './demo';
import { effectiveStatus, terms, validPayment, type Customer, type Loan, type Repayment, type Role } from './model';
interface Records { customers: Customer[]; loans: Loan[]; repayments: Repayment[] }
interface Store extends Records { email: string | null; role: Role | null; demo: boolean; loading: boolean; error: string | null; today: string; addCustomer: (data: Omit<Customer,'id'|'created_at'>, id?: string) => Promise<void>; addLoan: (data: Pick<Loan,'customer_id'|'principal'|'interest_rate'|'months'|'purpose'>) => Promise<void>; transition: (id: string, status: string) => Promise<void>; pay: (id: string, amount: number, date: string, method: string, reference: string) => Promise<void> }
const Context = createContext<Store | null>(null);
export function PlmsProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<{ id: string; email: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState('2026-12-07');
  const [demoRecords, setDemoRecords] = useState<Records>({ customers: demoCustomers, loans: demoLoans, repayments: demoRepayments });
  const queryClient = useQueryClient();
  useEffect(() => { setToday(new Date().toISOString().slice(0,10)); let alive = true; supabase.auth.getUser().then(({data}) => { if (alive) { setIdentity(data.user ? { id:data.user.id, email:data.user.email ?? '' } : null); setReady(true); } }).catch(() => { if (alive) setReady(true); }); return () => { alive=false; }; }, []);
  // Root owns the sole auth subscription and signals identity changes through query invalidation.
  const identityQuery = useQuery({ queryKey:['identity'], queryFn: async () => { const {data,error} = await supabase.auth.getUser(); if (error) return null; return data.user ? {id:data.user.id,email:data.user.email ?? ''} : null; }, enabled:ready });
  const user = identityQuery.data === undefined ? identity : identityQuery.data;
  const query = useQuery({ queryKey:['plms',user?.id], enabled:!!user, queryFn:async () => {
    const [c,l,r,roles] = await Promise.all([supabase.from('customers').select('*').order('created_at',{ascending:false}),supabase.from('loans').select('*').order('created_at',{ascending:false}),supabase.from('repayments').select('*').order('created_at',{ascending:false}),supabase.from('user_roles').select('role').eq('user_id',user?.id ?? '').maybeSingle()]);
    for (const result of [c,l,r,roles]) if (result.error) throw new Error(result.error.message);
    const loans: Loan[] = (l.data ?? []).map(row => { const status = row.status; if (!['Pending','Approved','Active','Completed','Overdue','Rejected','Returned'].includes(status)) throw new Error('Invalid loan status'); return {...row,status: status === 'Pending' ? 'Pending' : status === 'Approved' ? 'Approved' : status === 'Active' ? 'Active' : status === 'Completed' ? 'Completed' : status === 'Overdue' ? 'Overdue' : status === 'Rejected' ? 'Rejected' : 'Returned'}; });
    return {customers:c.data ?? [],loans,repayments:r.data ?? [],role:roles.data?.role ?? null};
  } });
  const demo = !user; const records = demo ? demoRecords : query.data ?? {customers:[],loans:[],repayments:[]};
  async function refresh() { await queryClient.invalidateQueries({queryKey:['plms']}); }
  async function addCustomer(data: Omit<Customer,'id'|'created_at'>,id?:string) { if (demo) { setDemoRecords(prev => ({...prev,customers:id ? prev.customers.map(c => c.id === id ? {...c,...data} : c) : [{...data,id:crypto.randomUUID(),created_at:new Date().toISOString()},...prev.customers]})); return; } const result = id ? await supabase.from('customers').update(data).eq('id',id) : await supabase.from('customers').insert(data); if (result.error) throw new Error(result.error.message); await refresh(); }
  async function addLoan(data: Pick<Loan,'customer_id'|'principal'|'interest_rate'|'months'|'purpose'>) { const calculated=terms(data.principal,data.interest_rate,data.months); if(demo) { const id=crypto.randomUUID();setDemoRecords(prev=>({...prev,loans:[{...data,id,reference:`LN-${id.slice(0,8).toUpperCase()}`,total_due:calculated.total,paid:0,status:'Pending',disbursed_at:null,created_at:new Date().toISOString()},...prev.loans]}));return; } const {error}=await supabase.from('loans').insert(data);if(error)throw new Error(error.message);await refresh(); }
  async function transition(id:string,status:string) { if(demo) { setDemoRecords(prev=>({...prev,loans:prev.loans.map(l=> l.id===id ? {...l,status:status === 'Approved' ? 'Approved' : status === 'Rejected' ? 'Rejected' : status === 'Returned' ? 'Returned' : status === 'Pending' ? 'Pending' : 'Active',disbursed_at:status==='Active' ? today : l.disbursed_at} : l)}));return; } const {error}=await supabase.rpc('transition_loan',{_id:id,_status:status});if(error)throw new Error(error.message);await refresh(); }
  async function pay(id:string,amount:number,date:string,method:string,reference:string) { const loan=records.loans.find(l=>l.id===id);if(!loan || !validPayment(loan,amount))throw new Error('Payment cannot exceed the outstanding balance.');if(date>today || (loan.disbursed_at && date<loan.disbursed_at))throw new Error('Choose a date between disbursement and today.');if(demo) { setDemoRecords(prev=>({...prev,loans:prev.loans.map(l=>l.id===id ? {...l,paid:Math.round((l.paid+amount)*100)/100,status:Math.round((l.paid+amount)*100)===Math.round(l.total_due*100)?'Completed':l.status}:l),repayments:[{id:crypto.randomUUID(),loan_id:id,amount,payment_date:date,method,reference,created_at:new Date().toISOString()},...prev.repayments]}));return; } const {error}=await supabase.rpc('record_repayment',{_loan_id:id,_amount:amount,_date:date,_method:method,_reference:reference});if(error)throw new Error(error.message);await refresh(); }
  return <Context.Provider value={{...records,loans:records.loans.map(l=>({...l,status:effectiveStatus(l,today)})),email:user?.email ?? null,role:demo?'admin':query.data?.role ?? null,demo,loading:!ready || (!!user && query.isPending),error:query.error?.message ?? null,today,addCustomer,addLoan,transition,pay}}>{children}</Context.Provider>;
}
export function usePlms() { const store=useContext(Context);if(!store)throw new Error('PLMS provider missing');return store; }
