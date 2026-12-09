import { createFileRoute, redirect } from "@tanstack/react-router";
import { Shell } from "@/components/plms/shell";
import { Settings } from "@/components/plms/settings";
import { getIdentityFn } from "@/lib/plms/server";
export const Route = createFileRoute("/settings")({
  beforeLoad: async () => {
    const user = await getIdentityFn();
    if (!user) throw redirect({ to: "/auth" });
    if (user.role !== "admin") throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Settings — Loan Manager" },
      { name: "description", content: "Settings in Loan Manager." },
      { property: "og:title", content: "Settings — Loan Manager" },
      { property: "og:description", content: "Settings in Loan Manager." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <Shell section="Settings">
      <Settings />
    </Shell>
  );
}
