import { createFileRoute, redirect } from "@tanstack/react-router";
import { PageHeading, Shell } from "@/components/plms/shell";
import { roleNames, type Role } from "@/lib/plms/model";
import { usePlms } from "@/lib/plms/store";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  listStaffFn,
  createStaffFn,
  resendStaffInviteFn,
  updateStaffFn,
  removeStaffFn,
} from "@/lib/plms/staff.functions";
import { getIdentityFn } from "@/lib/plms/server";

export const Route = createFileRoute("/staff")({
  beforeLoad: async () => {
    const user = await getIdentityFn();
    if (!user) throw redirect({ to: "/auth" });
    if (user.role !== "admin") throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Staff & access — Loan Manager" },
      { name: "description", content: "Staff roles and permissions in Loan Manager." },
      { property: "og:title", content: "Staff & access — Loan Manager" },
      { property: "og:description", content: "Staff roles and permissions in Loan Manager." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const duties: Record<Role, string> = {
  admin: "Full access, including staff accounts.",
  loan_officer: "Registers customers and submits loan applications.",
  loan_manager: "Reviews loan applications; approval and release roles are configurable.",
  accounts_officer: "Records repayments and may release approved loans.",
  management: "Views dashboards and reports; may be assigned approval or release access.",
};

function Page() {
  const { email, role, settings } = usePlms();
  const [staff, setStaff] = useState<
    {
      id: string;
      email: string;
      role: Role;
      created_at: string;
      onboarding_email_sent_at: string | null;
    }[]
  >([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendingInviteId, setSendingInviteId] = useState<string | null>(null);
  const roles: Role[] = ["admin", "loan_officer", "loan_manager", "accounts_officer", "management"];
  function isRole(value: string): value is Role {
    return roles.some((item) => item === value);
  }
  const refresh = useCallback(async () => {
    if (role !== "admin") return;
    try {
      setStaff(await listStaffFn());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load staff");
    }
  }, [role]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function addStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const staffEmail = form.get("email");
    const password = form.get("password");
    const staffRole = form.get("role");
    if (
      typeof staffEmail !== "string" ||
      typeof password !== "string" ||
      typeof staffRole !== "string"
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await createStaffFn({
        data: { email: staffEmail, password, role: staffRole },
      });
      formElement.reset();
      await refresh();
      if (result.emailSent) {
        toast.success("Staff added; onboarding email sent.");
        if (result.message) toast.warning(result.message);
      } else {
        toast.error(`Staff was added, but the onboarding email failed: ${result.message}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create staff");
    } finally {
      setBusy(false);
    }
  }
  async function resendInvite(id: string) {
    setError("");
    setSendingInviteId(id);
    try {
      const result = await resendStaffInviteFn({ data: { id } });
      await refresh();
      toast.success("Onboarding email sent.");
      if (result.message) toast.warning(result.message);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not send onboarding email.";
      setError(message);
      toast.error(message);
    } finally {
      setSendingInviteId(null);
    }
  }
  async function changeRole(id: string, nextRole: Role) {
    setError("");
    try {
      await updateStaffFn({ data: { id, role: nextRole } });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change role");
    }
  }
  async function remove(id: string) {
    setError("");
    try {
      await removeStaffFn({ data: { id } });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove staff");
    }
  }
  return (
    <Shell section="Staff & access">
      <PageHeading
        title="Staff & access"
        description={
          email
            ? `Signed in as ${email} — ${role ? roleNames[role] : "no role assigned"}`
            : "Staff access and permissions"
        }
      />
      <ul className="grid gap-3 sm:grid-cols-2">
        {roles.map((item) => (
          <li key={item} className="rounded-lg border bg-card p-4">
            <p className="font-medium">{roleNames[item]}</p>
            <p className="text-sm text-muted-foreground">{duties[item]}</p>
          </li>
        ))}
      </ul>
      {role === "admin" && (
        <section className="mt-8 space-y-5">
          <div className="rounded-lg border bg-card p-5">
            <h2 className="font-semibold">Add staff</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Email delivery:{" "}
              {settings.emailConfigured ? "Resend configured" : "Resend not configured"}
            </p>
            <form
              onSubmit={(event) => {
                void addStaff(event);
              }}
              className="mt-4 grid gap-3 sm:grid-cols-4"
            >
              <input
                name="email"
                type="email"
                required
                placeholder="Staff email"
                className="rounded-md border bg-background px-3 py-2"
              />
              <input
                name="password"
                type="password"
                minLength={12}
                required
                placeholder="Temporary password"
                className="rounded-md border bg-background px-3 py-2"
              />
              <select
                name="role"
                className="rounded-md border bg-background px-3 py-2"
                defaultValue="loan_officer"
              >
                {roles.map((item) => (
                  <option key={item} value={item}>
                    {roleNames[item]}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={busy || !settings.emailConfigured}>
                {busy ? "Adding…" : "Add staff"}
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted-foreground">
              The onboarding email contains the sign-in link and assigned role, never the temporary
              password. Share the password separately.
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Invitation</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="p-3">{item.email}</td>
                    <td className="p-3">
                      <select
                        aria-label={`Role for ${item.email}`}
                        value={item.role}
                        onChange={(event) => {
                          const nextRole = event.target.value;
                          if (isRole(nextRole)) void changeRole(item.id, nextRole);
                        }}
                        className="rounded-md border bg-background px-2 py-1"
                      >
                        {roles.map((itemRole) => (
                          <option key={itemRole} value={itemRole}>
                            {roleNames[itemRole]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      {item.onboarding_email_sent_at
                        ? `Sent ${item.onboarding_email_sent_at.slice(0, 10)}`
                        : "Not sent"}
                    </td>
                    <td className="p-3">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!settings.emailConfigured || sendingInviteId === item.id}
                        onClick={() => {
                          void resendInvite(item.id);
                        }}
                      >
                        {sendingInviteId === item.id ? "Sending…" : "Resend invite"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-2"
                        onClick={() => {
                          void remove(item.id);
                        }}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </Shell>
  );
}
