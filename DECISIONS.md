# Play Peak decision log

A running record of decisions, ideas and file changes. `PRD.md` stays the source of truth for the product, and `Build plan.md` holds the to-do list. This file records why things are the way they are.

**How it is kept**
- Add an entry whenever a decision is made, a new idea comes up or a project file changes.
- Newest entries go at the bottom of the log. Old entries are not rewritten; a later entry replaces them and says so.
- Status: **Done** (carried out), **Proposed** (Claude's recommendation, not yet confirmed by you), **Confirmed** (you agreed), **Dropped**.

## Waiting for your decision

| ID | Question | Recommendation |
| --- | --- | --- |
| Q1 | Where are the 32 products? The PRD points to a "Product spec" tab that is not in this folder | Add it as `product-spec.md` or a CSV before seeding and design mock-ups |
| Q2 | Age picker: stages or an exact age? | Four stages, sent as 3, 5, 8 or 12 |
| Q3 | Players picker options | 1, 2, 3 to 4, 5 or more |
| Q4 | Price filter units | Rupees on screen, paise in the API |
| Q5 | Order number format | `PP-` plus a 6-digit counter |
| Q6 | How "disabled" maps to Better Auth | Use the admin plugin's ban feature, after checking its docs |
| Q7 | What "close account" does | Anonymise the user row and keep it so orders still link |
| Q8 | Out-of-stock products on the list | Show them, labelled, with add to cart disabled |
| Q9 | Product order (no sort control) | With an age chosen, closest minimum age first, then name; otherwise newest first |
| Q10 | Seed images | Upload once to the bucket and keep the URLs in the seed file |
| Q11 | PRD assumed defaults | Keep 12 per page, 8-character passwords, 2 MB images, rupees with no tax or shipping |

## Additions beyond the PRD

I put these in `Build plan.md` although the PRD does not ask for them. Keep or drop each one.

| ID | Addition |
| --- | --- |
| A1 | Home page: featured or newest products and a how-it-works strip |
| A2 | Search and filters on the admin products list, search on customers, status filter on orders (the PRD's API lists no parameters for these) |
| A3 | Sortable columns in admin tables |
| A4 | 10-digit phone validation |
| A5 | Changing a password signs out other sessions |
| A6 | Page titles, meta descriptions, social image and favicon |
| A7 | GitHub Actions CI, Git hooks and a `v1.0.0` release tag |
| A8 | Uptime check and error monitoring |
| A9 | Design targets: WCAG AA contrast and 44 px touch targets |

## Log

### 2026-12-14

1. **Done.** Rewrote `Build plan.md` as a detailed to-do list for version 1. Planning only, nothing built. Why: you asked for a plan that can be checked against the PRD.
2. **Done.** Order of work: decisions, then design, then the PRD's five milestones. Why: you want to start by designing the product.
3. **Done.** Kept the original stack, folder layout, Express standards, deployment notes, risk table and engineering checklist, and added a few risks. Added a PRD coverage table.
4. **Proposed.** Recommended answers for the open points, listed as Q1 to Q11 above.
5. **Done.** You asked for a running log of decisions and ideas. Created this file.
6. **Done.** Removed the product list sort control I had added in entry 1. Why: the PRD has no sort option in its screens or API.
7. **Done.** Copied the pre-rewrite plan to `Build plan.original.md`. Why: the project has no Git, and the temporary backup could be cleared.
8. **Confirmed.** Initialised Git and made the first local commit, with nothing pushed. Why: Git records exact changes and this log records the reasons, so no separate audit log file is needed.
