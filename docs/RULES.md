# Play Peak development rules

These apply to **every change**, by a person or an AI tool, from day one. An exception needs a written reason in the code and an entry in `DECISIONS.md`. Reasons behind the rules are in `docs/ENGINEERING-REPORT.md`.

## 1. Spec first

1. No feature code without an agreed spec. New work copies `docs/specs/_TEMPLATE.md` to `docs/specs/NNN-name.md`. Version 1 features are covered by `docs/PRD.md` and the Phase 0 documents.
2. Order: specify, clarify, plan, tasks, build, verify against the acceptance criteria.
3. If the build must differ from the spec, change the spec first.
4. A small bug fix needs no spec, but needs a test that failed before the fix.

## 2. Size and simplicity

| Limit | Maximum |
| --- | --- |
| Lines per file (blank lines and comments excluded) | 250 |
| Lines per function | 50 |
| Lines per React component | 120 |
| Branching complexity per function | 10 |
| Nesting depth | 3 |
| Parameters per function (use an object beyond this) | 3 |

Exempt: generated files, shadcn/ui primitives, static data such as seeds. Test files may reach 400 lines.

Split by responsibility, not by cutting a file in half to pass.

## 3. Readability

- One file, one job. The name says what it does.
- No catch-all `utils.ts` or `helpers.ts`; name helpers by subject, such as `money.ts`.
- Comments explain why, not what.
- No dead code, commented-out code or unexplained `any`.
- No unnamed numbers or strings that carry meaning; put them in constants.

## 4. Modules and layers

- Code is grouped by feature, then by layer.
- API layers: route, controller, service, repository, model. Calls go downward only.
- Another module is used only through its `index.ts`.
- No circular imports.
- Web and API share only `packages/shared`.

## 5. Third-party packages

- A vendor SDK is imported **only inside its adapter folder**.
- Port interfaces use our own types. No vendor type, error or field name crosses a port.
- Each port has a contract test that every adapter must pass, and a fake for other tests.
- The adapter is chosen by configuration in one composition file.
- Adding a provider means a new folder and a registration. If it needs edits to business rules, fix the port first.
- Before adding any package, record: why it is needed, whether it is maintained, its licence, and how it would be removed.

## 6. Data and safety

- Every stored amount is a whole number in the smallest unit, with its currency.
- Anything that can be received twice (order, webhook, cancel) is safe to repeat.
- Validate at every boundary with shared schemas, including data from vendors.
- Secrets come only from environment settings, read in one config module.
- Dates are stored as UTC `Date`, sent as ISO 8601, and formatted by one helper with an explicit time zone.
- Every collection has `createdAt` and `updatedAt`.
- Every list has a default and maximum size and a sort that ends with `_id`. Every array and string has a limit.
- Queries select only the fields needed. No query per row. Every new query names its index.
- Store storage keys, not full addresses.
- Cached data must never decide money or stock.

## 7. How the rules are enforced

| Rule | Tool | From |
| --- | --- | --- |
| Size, complexity, depth, parameters | ESLint | Phase 2 |
| Layers, module entry, cycles, vendor imports | dependency-cruiser | Phase 2 |
| Unused files, exports and packages | Knip | Phase 2 |
| Types and tests | TypeScript, Vitest, Playwright in CI | Phase 2 |
| Secrets and personal data in commits | GitHub secret scanning with push protection; a secret-scan step in CI | Phase 2 (GitHub settings: now) |
| Spec exists, rules followed | Review | Now |

A failing check blocks the merge. Until Phase 2 sets up the tools, these rules rest on review.

## 8. The repository is public

The repository is public so it can be shown to others (Q45). Everything committed is visible to anyone and cannot be taken back, so every commit is treated as published.

- **Never commit:** secrets or `.env` files, database exports, real customer or order data, the makers' pictures (they stay in `seed/images/`, which Git ignores) or text copied from other sites. Screenshots of our own pages may be committed under `docs/images/` (the README uses two), but only pages with no product picture in them, and never a signed-in page.
- **No personal details** (emails, phones, addresses) in code, documents, seed data or tests. Use placeholders such as `shopper@example.com`.
- **Commits use GitHub's no-reply address**, not a personal email. Turn on "Keep my email addresses private" and "Block command line pushes that expose my email" in GitHub's email settings.
- **A leaked secret is rotated, not just deleted.** Deleting it from a later commit leaves it in the history.
- **Documents describe how security works, never live values:** no keys, account ids, admin addresses or connection strings.
- **Run a quick check before every push:** `git diff --cached` shows no secrets, no personal details and no pictures.
- **Licence:** with no `LICENSE` file, others may read the code but not reuse it. No licence for now (Q46); add one, such as MIT, only by a recorded decision.
