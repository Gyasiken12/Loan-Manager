import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Staff sign in — PLMS" }, { name: "description", content: "Sign in to the Private Loan Management System." }, { property: "og:title", content: "Staff sign in — PLMS" }, { property: "og:description", content: "Sign in to the Private Loan Management System." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = data.get("email");
    const password = data.get("password");
    if (typeof email !== "string" || typeof password !== "string") return;
    setBusy(true);
    setError("");
    const result = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    await queryClient.invalidateQueries({ queryKey: ["identity"] });
    void navigate({ to: "/" });
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted p-4">
      <form onSubmit={(e) => { void submit(e); }} className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Staff sign in</h1>
        <label className="block text-sm">Email<input name="email" type="email" required className="mt-1 w-full rounded-md border bg-background px-3 py-2" /></label>
        <label className="block text-sm">Password<input name="password" type="password" required className="mt-1 w-full rounded-md border bg-background px-3 py-2" /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
    </main>
  );
}
