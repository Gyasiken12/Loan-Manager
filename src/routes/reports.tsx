import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/plms/shell";
import { Reports } from "@/components/plms/reports";
export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Reports — PLMS" }, { name: "description", content: "Reports in the Private Loan Management System." }, { property: "og:title", content: "Reports — PLMS" }, { property: "og:description", content: "Reports in the Private Loan Management System." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return <Shell section="Reports"><Reports /></Shell>;
}
