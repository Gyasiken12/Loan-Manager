import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Shell } from "@/components/plms/shell";
import { Loans } from "@/components/plms/records";
export const Route = createFileRoute("/loans")({
  validateSearch: z.object({ q: z.string().optional(), status: z.string().optional() }),
  head: () => ({ meta: [{ title: "Loans — PLMS" }, { name: "description", content: "Loans in the Private Loan Management System." }, { property: "og:title", content: "Loans — PLMS" }, { property: "og:description", content: "Loans in the Private Loan Management System." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const { q, status } = Route.useSearch();
  return <Shell section="Loans"><Loans initialSearch={q ?? ""} initialStatus={status ?? "All"} /></Shell>;
}
