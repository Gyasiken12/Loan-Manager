import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getIdentityFn, getRecordsFn, addCustomerFn } from "./server";
import { addLoanFn, payLoanFn, transitionLoanFn } from "./loans.functions";
import { getWorkspaceSettingsFn, saveWorkspaceSettingsFn } from "./settings.functions";
import {
  DEFAULT_WORKSPACE_SETTINGS,
  effectiveStatus,
  validPayment,
  type EditableWorkspaceSettings,
  type Customer,
  type Loan,
  type Repayment,
  type Role,
  type WorkspaceSettings,
} from "./model";
interface Records {
  customers: Customer[];
  loans: Loan[];
  repayments: Repayment[];
}
interface Store extends Records {
  email: string | null;
  role: Role | null;
  authenticated: boolean;
  loading: boolean;
  error: string | null;
  today: string;
  settings: WorkspaceSettings;
  updateSettings: (settings: EditableWorkspaceSettings) => Promise<void>;
  addCustomer: (
    data: Omit<Customer, "id" | "created_at">,
    id?: string,
    photo?: { base64: string; mimeType: string },
  ) => Promise<void>;
  addLoan: (
    data: Pick<Loan, "customer_id" | "principal" | "interest_rate" | "months" | "purpose">,
  ) => Promise<void>;
  transition: (id: string, status: string) => Promise<void>;
  pay: (
    id: string,
    amount: number,
    date: string,
    method: string,
    reference: string,
  ) => Promise<void>;
}
const Context = createContext<Store | null>(null);
const EMPTY_RECORDS: Records = { customers: [], loans: [], repayments: [] };

export function PlmsProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<{ id: string; email: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("");
  const queryClient = useQueryClient();
  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
    let alive = true;
    getIdentityFn()
      .then((user) => {
        if (alive) {
          setIdentity(user ? { id: user.id, email: user.email } : null);
          setReady(true);
        }
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  // Root owns the sole auth subscription and signals identity changes through query invalidation.
  const identityQuery = useQuery({
    queryKey: ["identity"],
    queryFn: async () => {
      const user = await getIdentityFn();
      return user ? { id: user.id, email: user.email } : null;
    },
    enabled: ready,
  });
  const user = identityQuery.data === undefined ? identity : identityQuery.data;
  const settingsQuery = useQuery({
    queryKey: ["workspace-settings", user?.id],
    queryFn: () => getWorkspaceSettingsFn(),
    enabled: !!user,
  });
  const query = useQuery({
    queryKey: ["plms", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const data = await getRecordsFn();
      const loans: Loan[] = data.loans.map((row) => {
        const status = row.status;
        if (
          ![
            "Pending",
            "Approved",
            "Active",
            "Completed",
            "Overdue",
            "Rejected",
            "Returned",
          ].includes(status)
        )
          throw new Error("Invalid loan status");
        return { ...row, status };
      });
      return { customers: data.customers, loans, repayments: data.repayments, role: data.role };
    },
  });
  const records = query.data ?? EMPTY_RECORDS;
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["plms"] });
  }
  async function addCustomer(
    data: Omit<Customer, "id" | "created_at">,
    id?: string,
    photo?: { base64: string; mimeType: string },
  ) {
    await addCustomerFn({
      data: {
        ...data,
        id,
        ...(photo
          ? { profilePhotoBase64: photo.base64, profilePhotoMimeType: photo.mimeType }
          : {}),
      },
    });
    await refresh();
  }
  async function addLoan(
    data: Pick<Loan, "customer_id" | "principal" | "interest_rate" | "months" | "purpose">,
  ) {
    await addLoanFn({ data });
    await refresh();
  }
  async function transition(id: string, status: string) {
    await transitionLoanFn({ data: { id, status } });
    await refresh();
  }
  async function pay(id: string, amount: number, date: string, method: string, reference: string) {
    const loan = records.loans.find((l) => l.id === id);
    if (!loan || !validPayment(loan, amount))
      throw new Error("Payment cannot exceed the outstanding balance.");
    if (date > today || (loan.disbursed_at && date < loan.disbursed_at))
      throw new Error("Choose a date between disbursement and today.");
    await payLoanFn({ data: { loan_id: id, amount, date, method, reference } });
    await refresh();
  }
  async function updateSettings(settings: EditableWorkspaceSettings) {
    const updated = await saveWorkspaceSettingsFn({ data: settings });
    queryClient.setQueryData(["workspace-settings", user?.id], updated);
  }
  return (
    <Context.Provider
      value={{
        ...records,
        loans: records.loans.map((l) => ({ ...l, status: effectiveStatus(l, today) })),
        email: user?.email ?? null,
        role: query.data?.role ?? null,
        authenticated: !!user,
        loading: !ready || (!!user && (query.isPending || settingsQuery.isPending)),
        error: query.error?.message ?? settingsQuery.error?.message ?? null,
        today,
        settings: settingsQuery.data ?? DEFAULT_WORKSPACE_SETTINGS,
        updateSettings,
        addCustomer,
        addLoan,
        transition,
        pay,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function usePlms() {
  const store = useContext(Context);
  if (!store) throw new Error("PLMS provider missing");
  return store;
}
