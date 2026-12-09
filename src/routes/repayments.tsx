import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/plms/shell";
import { Repayments } from "@/components/plms/records";
export const Route = createFileRoute("/repayments")({
  head: () => ({ meta: [{ title: "Repayments — PLMS" }, { name: "description", content: "Repayments in the Private Loan Management System." }, { property: "og:title", content: "Repayments — PLMS" }, { property: "og:description", content: "Repayments in the Private Loan Management System." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return <Shell section="Repayments"><Repayments /></Shell>;
}
