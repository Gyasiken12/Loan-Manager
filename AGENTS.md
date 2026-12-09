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
`drizzle/` and companion apps (`expo/`, `mobile/`,
`desktop/`) are outside normal application linting. Agent tooling folders are
also skipped.

The script reports ESLint errors only; formatting is a warning, which
`bunx eslint .` shows and `bunx eslint --fix .` applies. Oxlint runs only
after ESLint passes. Some rules use TypeScript types, so fix type errors
first: a type error can cause a misleading finding. When
If `lint` reports an error, fix it rather than disabling the rule. The rules
belong to this project, so change one only when the user asks for a different
standard.
