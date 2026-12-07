<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs ESLint, then Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore, or add a cast to make it pass.

Oxlint reports likely mistakes, not style. The ones to keep in mind while
writing:

- Handle every promise: `await` it, return it, or give it a `.catch()`. Use
  `void` only when a failure needs no handling, such as `void navigate(...)`.
- Check a value instead of narrowing its type with `as`.
- Copy an array before changing it: `toSorted()` and `toReversed()`, not
  `sort()` and `reverse()`.
- Keep rendering pure: read the clock and random values in an effect, an event
  handler or a loader, use `useId()` for ids, and read refs only in effects
  and handlers.
- Define each component at module level, not inside another component.
- Give every list item a `key` and every image an `alt`, and put a click
  handler on a `button` or a link.

Oxlint also limits a file to 400 lines. Before a file reaches the limit, move
a component, hook or helper into its own file.

`oxlint.config.ts` turns some rules off for `src/components/ui/` and the
five files `OFF_FOR_FILES` names: add nothing to those lists. Oxlint skips
`drizzle/`, `supabase/functions/` and the files Lovable Cloud and Lovable
Auth rewrite under `src/integrations/`. Both tools skip the
Lovable Emails files (`src/routes/lovable/email/`,
`src/routes/email/unsubscribe.ts`, `src/lib/email-templates/`), the AI Gateway
declaration files (`src/generated/ai-gateway/models.d.ts`, `models.d.cts`),
companion apps (`expo/`, `mobile/`, `desktop/`), `.lovable/` and agent tooling
folders.

The script reports ESLint errors only; formatting is a warning, which
`bunx eslint .` shows and `bunx eslint --fix .` applies. Oxlint runs only
after ESLint passes. Some rules use TypeScript types, so fix type errors
first: a type error can cause a misleading finding. When
Lovable reports a `lint` build error, that is this script failing after your
last edit. The rules belong to this project, so change one only when the user
asks for a different standard.
