import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/plms/shell";
import { Settings } from "@/components/plms/reports";
export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — PLMS" }, { name: "description", content: "Settings in the Private Loan Management System." }, { property: "og:title", content: "Settings — PLMS" }, { property: "og:description", content: "Settings in the Private Loan Management System." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return <Shell section="Settings"><Settings /></Shell>;
}
