import { createFileRoute } from "@tanstack/react-router";
import { PageHeading, Shell } from "@/components/plms/shell";
import { roleNames, type Role } from "@/lib/plms/model";
import { usePlms } from "@/lib/plms/store";

export const Route = createFileRoute("/staff")({
  head: () => ({ meta: [{ title: "Staff & access — PLMS" }, { name: "description", content: "Staff roles and permissions in PLMS." }, { property: "og:title", content: "Staff & access — PLMS" }, { property: "og:description", content: "Staff roles and permissions in PLMS." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

const duties: Record<Role, string> = {
  admin: "Full access, including staff accounts.",
  loan_officer: "Registers customers and submits loan applications.",
  loan_manager: "Approves, rejects, returns and disburses loans.",
  accounts_officer: "Records repayments.",
  management: "Views dashboards and reports.",
};

function Page() {
  const { email, role } = usePlms();
  const roles: Role[] = ["admin", "loan_officer", "loan_manager", "accounts_officer", "management"];
  return (
    <Shell section="Staff & access">
      <PageHeading title="Staff & access" description={email ? `Signed in as ${email} — ${role ? roleNames[role] : "no role assigned"}` : "Demo mode"} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {roles.map((item) => (
          <li key={item} className="rounded-lg border bg-card p-4">
            <p className="font-medium">{roleNames[item]}</p>
            <p className="text-sm text-muted-foreground">{duties[item]}</p>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
