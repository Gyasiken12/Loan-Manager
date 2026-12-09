import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/plms/shell";
import { Dashboard } from "@/components/plms/dashboard";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Dashboard — PLMS" }, { name: "description", content: "Loan portfolio overview in cedis." }, { property: "og:title", content: "Dashboard — PLMS" }, { property: "og:description", content: "Loan portfolio overview in cedis." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return <Shell section="Dashboard"><Dashboard /></Shell>;
}
