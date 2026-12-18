# 001. Roles, team access and private pages

Status: verified on 2026-12-16 (Q53 to Q60 confirmed; the admin sidebar was added the same day).

## Problem

Some parts of the shop are for one kind of person only: the admin pages are for the people who run the shop, and the cart, checkout, orders, addresses and account are for the signed-in owner. If any of them is open to the wrong person, a shopper could read another family's address and orders, or change the catalogue.

The shop will also not be run by one person. The owner will add team members, some who should manage the catalogue and orders but not add or remove other team members. Today there is one staff role, `admin`, with full power, and no way to add anyone except by editing the database.

Most of the checks are already built and tested on the API side. What is missing is: more than one staff role, a team screen to manage them, the same proof on the web side, one rule for what a shopper sees on an admin address, and one list of every private page so a new page cannot be forgotten.

## Goal

- Every user has one role, saved in the database and never taken from a request: `shopper`, `manager` or `admin`.
- What each staff role may do is written once, as a list of permissions, so a new role (for example `support`) is a one-file change.
- An admin can add team members, change their role and remove them, from a Team screen, without a developer.
- Only a person with the right permission can open an admin page or call an admin endpoint, even by typing the address.
- Cart, checkout, orders, addresses and account need a login. A logged-out visitor is sent to the login page and brought back afterwards.
- A shopper cannot see another person's order, payment, address, cart or review, even by changing the id in the address.
- One automated check walks every private page and every admin endpoint as a visitor, a shopper, a manager and an admin, and fails if a new one is not on the list.

Naming (Q53, confirmed): the brief says "user or admin". The project's customer role is `shopper`, and it stays.

## Users

| Who | What this feature means for them |
| --- | --- |
| Visitor (not signed in) | Can browse. Any private address sends them to log in, then back to where they were going |
| Shopper | Can open their own private pages. An admin address shows the not-found page. Another person's order shows the not-found page |
| Manager | Runs the shop day to day: catalogue, orders, reviews, and can see customers. Cannot manage the team or disable a customer. Can also shop like a shopper |
| Admin | Everything a manager can do, plus disabling customers and managing the team. Can also shop like a shopper (Q20) |
| Developer or operator | Can make the first admin, or recover access, with one documented command |

## Scope

**In:**

- The roles, the permission list, and one place that maps one to the other.
- The role on the user record, who may change it, and how it is read on each request.
- Server-side checks on the API: signed in, permission, ownership, disabled account.
- Page-level checks in the web app for every private page and every admin page.
- What each kind of person sees on a page they cannot open (redirect or not-found page).
- A Team screen and API for admins: list staff, add an existing account as staff, change a role, remove a person from staff.
- A record of every role change (who, whom, from, to, when).
- A command to make the first admin or recover access.
- The tests that prove all of the above, and the list they run from.

**Out:**

- Inviting by email, and a new staff member choosing their own password from a link. Version 1 sends no email (`docs/PRD.md` section 1). Added when email arrives (see "Extending later").
- Custom roles made on screen. Roles are fixed in code; the owner picks one for each person.
- Two-step admin sign-in, a sign-in limit by email, password reset (on the "Before real sales" list or out of version 1).
- Sign-up, log-in and account close (AUTH-1, AUTH-2, ACC-1). This spec covers who may reach what.

## Research

| Question | Finding | What we do |
| --- | --- | --- |
| Where is the real check? | Next.js says a proxy or middleware is for quick, "optimistic" redirects only; the real check belongs next to the data. OWASP's Next.js sheet agrees, and one real flaw (CVE-2025-29927) bypassed checks that lived only in middleware | The API is the real check on every request. Web redirects are convenience (`docs/ARCHITECTURE.md` section 5). No proxy file (Q56) |
| Is a layout enough? | No. A layout does not protect pages under it that can be rendered on their own | Every private and admin `page.tsx` calls its own guard. The admin layout keeps a check too, but not as the only one |
| Roles or permissions? | Common practice for apps with more than one staff level is role-based access control: roles are named bundles, code checks a **permission** ("can manage orders"), never a role name. Adding a role then never touches a route or a page | One `can(role, permission)` function in `packages/shared`. Routes and pages name a permission. Nothing outside it reads `role === 'admin'` |
| Fixed roles or custom roles? | Custom-role editors are a large feature with their own risks. Small shops do well with two or three fixed roles | Fixed roles in code (Q57). Owner chooses a role per person |
| Adding staff without email | Without email, the safe choice is to attach a role to an account the person made themselves. The owner never types or sees another person's password | Add by the email of an existing account (Q58) |
| Audit | Access changes are the events most worth keeping a record of | One small collection of role changes, written with the change (Q59) |
| 403 or 404 for someone else's object? | Sources accept either and agree on consistency. 404 hides that the object exists | Keep 404 for "missing or not yours" (`docs/PRD.md` section 7, `docs/SECURITY.md` section 1) |
| What should a blocked page return? | Next.js 16 can send a real 403 with `forbidden()`, but behind the experimental `authInterrupts` flag. A custom message on a normal page returns 200 | Not-found page (404) for a person without the permission (Q54, confirmed) |
| Can a cached role go stale? | Better Auth's cookie cache lives in the browser and cannot be revoked by the server, so a changed role can stay hidden until it expires | Cookie cache stays off (already set). The role is read from the database on every request, so a change takes effect at once |
| How to prove it? | Test the whole matrix of who calls what; the failure to catch is a 200 with someone else's data | A sweep over every endpoint (exists) and every page (new), now with the four roles as rows |

Sources: [Next.js authentication guide](https://nextjs.org/docs/pages/guides/authentication), [Next.js data security guide](https://www.nextjs.org/docs/app/guides/data-security), [OWASP Next.js Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Nextjs_Security_Cheat_Sheet.html), [OWASP API1:2023 Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/), [Next.js `forbidden()`](https://nextjs.org/docs/app/api-reference/functions/forbidden), [Better Auth session management](https://www.better-auth.com/docs/concepts/session-management) and [Better Auth admin plugin](https://better-auth.com/docs/plugins/admin).

## What exists today

Checked against the code on 2026-12-16.

| Part | State | Where |
| --- | --- | --- |
| Role field, default `shopper`, never from the client | Built, tested. Two values: `shopper`, `admin` | `docs/DATA-MODEL.md`; sign-up drops unknown fields |
| `requireSession`, `requireRole`; disabled account refused | Built, tested. Checks one named role | `auth-middleware.ts` |
| One admin router, role check first, 300 requests a minute | Built, tested. One check for everything | `admin-router.ts` |
| Sweep: all 18 admin endpoints give 401 to a visitor and 403 to a shopper | Built, tested | `admin-access.test.ts` |
| Sweep: one shopper cannot read another's cart, addresses, orders, reviews | Built, tested | `admin-access.test.ts` |
| Owned queries take the user id; not yours gives 404 | Built, tested | each `*.repository.ts` |
| Cookie cache off, so disabling or a role change is live at once | Built | `better-auth.config.ts` |
| Admin cannot disable themselves; sessions end on disable; last admin cannot close their account | Built, tested | `customer.service.ts`, `account.service.ts` |
| Private pages call `requireUser` and return to `next` | Built, **no web test** | `cart`, `checkout` (3 pages), `orders` (2), `account`, `addresses` |
| `next` accepts only addresses on this site | Built, tested | `safe-next.ts` |
| Admin menu link only for admins | Built. Needs to include managers | `account-links.ts` |
| Admin pages guarded | **Layout only** (all 8 admin pages); a shopper sees a message with status 200 | `app/admin/layout.tsx` |
| `requireAdmin` helper | Written, **unused** | `server-session.ts` |
| Docs agree on what a shopper sees on an admin address | **No.** `docs/SCREENS.md` says not-found at line 32 and a message at line 176 | `docs/SCREENS.md` |
| More than one staff role | **None** | |
| A way to add, change or remove staff | **None.** The seed only creates a new admin; promoting an existing account needed a hand edit in the database | `seed-people.ts` |
| A record of role changes | **None** | |
| One list of private pages that a test walks | **None** | |

## Roles and permissions

Decided in one file, `packages/shared/src/permissions.ts` (Q57):

| Permission | Lets a person | Admin | Manager | Shopper |
| --- | --- | --- | --- | --- |
| `catalogue:manage` | Add, edit, archive and restore products, manage categories, upload pictures | Yes | Yes | No |
| `orders:manage` | See all orders, move an order to its next status | Yes | Yes | No |
| `reviews:moderate` | Publish or reject reviews | Yes | Yes | No |
| `customers:view` | See the customer list | Yes | Yes | No |
| `customers:disable` | Disable or enable a customer or team member | Yes | No | No |
| `team:manage` | See, add, change and remove team members | Yes | No | No |

Everyone signed in, whatever the role, may use the shopper features on their own account (cart, addresses, orders, reviews). Staff roles add permissions; they do not replace shopper ones. A person who has any permission is "staff" and gets the admin area.

Endpoint to permission map (the sweep reads this):

| Endpoints | Permission |
| --- | --- |
| `/admin/products`, `/admin/categories`, `/admin/uploads` (11 endpoints) | `catalogue:manage` |
| `/admin/orders` (3) | `orders:manage` |
| `/admin/reviews` (2) | `reviews:moderate` |
| `GET /admin/customers` | `customers:view` |
| `PATCH /admin/customers/:id` | `customers:disable` |
| `/admin/team` (4, new) | `team:manage` |

## Functional requirements

`[built]` rows already pass; they are listed so the spec is complete and a later change cannot quietly break them.

| ID | Requirement | Accepted when | State |
| --- | --- | --- | --- |
| ROLE-1 | A user has exactly one role from the shared `USER_ROLES` list (`shopper`, `manager`, `admin`), saved on the user record | A new account has `shopper`. The shared type is the only list of roles | extend |
| ROLE-2 | The role is never read from a request body, query, header or cookie value. It is read from the database on each request | Sign-up with `role: "admin"` creates a shopper. A role change shows on the very next request | built |
| ROLE-3 | Permissions live in one shared map. API routes and web pages ask `can(role, permission)`; nothing else compares a role name | A search of `apps` finds no `role === 'admin'` outside tests and the map's own file; a lint rule or test holds it | **gap** |
| ROLE-4 | Every `/admin/*` endpoint answers 401 to a visitor and 403 to anyone without its permission, for every method and path, including paths that do not exist | The sweep has a row per endpoint and a column per role (visitor, shopper, manager, admin), takes the expected answer from the permission map, and fails when an endpoint is missing from its list | extend |
| ROLE-5 | The admin router requires a staff role first, and each admin sub-router adds its own permission, so a route cannot be mounted without one | A route added without a permission fails a test | extend |
| ROLE-6 | A disabled account is refused everywhere and its sessions end | Next request is 401; covered by the customer tests | built |
| ROLE-7 | Cart, checkout, orders, addresses, account and payments need a session on the API | Visitor gets 401 on each | built |
| ROLE-8 | Every private web page checks the session itself and sends a visitor to `/log-in?next=<this address>` | A visitor opening each page in the list lands on log-in with the right `next` and returns to it after logging in | built, needs web test |
| ROLE-9 | Every admin web page checks the permission itself, in the page and not only in the layout | A visitor goes to log in; someone without the permission sees the not-found page with status 404; someone with it sees the page. Removing the check from one page makes a test fail | **gap** |
| ROLE-10 | Owned data is found by user id and id together. Someone else's order, payment, address, cart line or review answers 404, the same as an id that does not exist. Staff read other people's orders only through `/admin/orders/:id` | The privacy sweep stays green; the web order and confirmation pages show the not-found page for another person's order, for staff too | built, web side needs test |
| ROLE-11 | The admin menu and the tab row show only what the person may open. This is a hint, not protection | A manager sees Products, Categories, Orders, Reviews and Customers, no Team. A shopper sees no Admin link | extend |
| ROLE-12 | An admin can list team members (everyone with a staff role), add a person as staff by the email of their existing account and a role, change a role, and remove a person from staff (they become a shopper). `GET`, `POST /admin/team`, `PATCH`, `DELETE /admin/team/:id` | Each works from the Team screen; a manager and a shopper get 403 on all four | **gap** |
| ROLE-13 | Team changes have rules: an admin cannot change or remove their own role; the last admin cannot be removed or demoted; a disabled or closed account cannot be added; an email with no account says "No account with that email. Ask them to sign up first." (a message only admins can see) | Tests cover each rule, including two admins removing each other at once leaving at least one admin | **gap** |
| ROLE-14 | A role change takes effect without a log-out. Granting shows the new menu after a refresh; removing makes the next staff request 403 | Test: grant, call at once, remove, call again | **gap** |
| ROLE-15 | Every role change is recorded: who made it (or the command), whom, from, to, when. The Team screen lists the latest 20. Entries are never edited or deleted by the app | A change adds one record in the same transaction as the role change; a failed change adds none | **gap** |
| ROLE-16 | One command makes the first admin or recovers access: `bun run role:set -- <email> <role>` in `apps/api`. It follows the same rules as ROLE-13 (except "own role"), records the change, logs the user id and never the email, and does nothing if the role is already that value | Tests cover grant, remove, last admin, unknown email, repeat. Running it needs no hand edit in the database | **gap** |
| ROLE-17 | One list names every private web page and every admin web page, and tests walk it for each role | A new page under `app/admin` or a private folder that is not on the list fails a test | **gap** |
| ROLE-19 | The admin area has a sidebar, not tabs. From 1024px wide, a sticky left column lists the pages the person may open, with icons and the current page marked. Below that it is an "Admin menu" button that opens the same list in a drawer from the left. Only permitted pages are listed | A manager sees five links and no Team; an admin sees six; on a 375px phone the sidebar is hidden, the button opens the drawer, choosing a link goes there and closes it; no page scrolls sideways at 375, 768 and 1440 | built |
| ROLE-18 | The docs agree: `docs/SCREENS.md` has one rule for a person on an admin address they cannot open | `docs/SCREENS.md` lines 32 and 176 say the same thing as the page does | **gap** |

## Design

### The rule in one table

| Situation | API | Web page |
| --- | --- | --- |
| Visitor, private or admin address | 401 | Redirect to `/log-in?next=…` |
| Signed in but without the permission (shopper on any admin address, manager on Team or on disabling) | 403 | Not-found page (404) |
| Someone else's order or payment | 404 | Not-found page (404) |
| Disabled account | 401 `ACCOUNT_DISABLED` | Redirect to log in (the session is gone) |
| Person with the permission | 200 | The page |

### Layers (where each check lives, per `docs/ARCHITECTURE.md`)

- **Shared package:** `permissions.ts` holds `USER_ROLES`, `STAFF_ROLES`, `PERMISSIONS`, the map and `can(role, permission)`. API and web import it, so they cannot drift. It has a unit test of the table above.
- **Route (API):** `requireSession` attaches the person. `requirePermission(permission)` replaces `requireRole`. `createAdminRouter` demands a staff role, and each sub-router (catalogue, orders, reviews, customers, team) is created with its permission, so a route cannot be added without one.
- **Service and repository (API):** owned queries take `userId` and `id` together. This stops changing the id in the address; the permission check alone would not. A new `team` module (route, controller, service) owns the team rules in ROLE-13 and writes the record in ROLE-15.
- **Web:** `features/auth/server-session.ts` holds `requireUser(returnTo)` and `requirePermission(permission, returnTo)`. Pages call them. Components that hide a tab call `can`. Nothing else decides access.
- **Vendor boundary:** only the identity adapter knows how Better Auth stores a role. New port operations: `setRole(userId, role)` and a role filter on `listUsers`. `requireRole` leaves the port; the middleware uses `currentSession` plus `can`. Both adapters pass the same contract tests.

### Page guard shape

```ts
// features/auth/server-session.ts
export const getServerSession = cache(async () => { ... });   // one API call per request, however many guards run
export async function requireUser(returnTo: string): Promise<Identity>;                        // visitor -> log in
export async function requirePermission(p: Permission, returnTo: string): Promise<Identity>;   // visitor -> log in, no permission -> notFound()
```

The admin layout shows the sidebar to staff, the not-found page to a signed-in person who is not staff, and passes a visitor straight through, so the page can send them to log in and back to its own address (a layout cannot know it). Each `page.tsx` starts with `requirePermission('orders:manage', '/admin/orders')` and so on.

### The Team screen

`/admin/team` (permission `team:manage`), in the same admin shell, with its own link in the sidebar.

- A list of staff: name, email, role, added on. Each row has a role drop-down and a Remove button (a confirm dialog says what they will lose). Your own row shows your role as text and no controls.
- "Add a team member": email and role. Help text: "They need an account first. Ask them to sign up, then add them here."
- "Recent changes": the last 20 role changes in plain words ("Asha made Ravi a manager, 12 Dec 2026, 10:20 am").
- Empty, loading, error and confirm states as in `docs/DESIGN.md`; fields labelled; drop-downs use the shared `Select`.

### The list that tests walk (ROLE-17)

A small file in `packages/shared/src/` named for what it holds, `private-pages.ts` (shared so the web unit test and the end-to-end test read one list), exports the private page paths (with a sample id where a page has one) and the admin page paths, each with its permission. Two tests read it:

1. A unit test (`apps/web/src/lib/private-pages.test.ts`) lists `app/**/page.tsx` on disk and fails if a page under `admin/`, `cart`, `checkout`, `orders`, `account` or `addresses` is not on the list, or if a listed page does not call the guard its access names.
2. An end-to-end test (`apps/e2e/tests/access.spec.ts`) opens each path as a visitor, a shopper, a manager and an admin, and checks the result against the table above.

### Extending later

- **A new role** (for example `support`): add it to `USER_ROLES` and `STAFF_ROLES`, add its column to the permission map, add a drop-down option text. No route, page or repository changes, because they ask for permissions and ownership uses the user id.
- **A new permission:** add it to the map, name it on the new route and page, add a row to the sweep.
- **Invites by email** (when email exists): replace "add by existing account" with an invite record and a link; the role rules, the record of changes and the permission checks stay as they are.
- **Several roles per person:** the port stores one role string; moving to a list is an adapter change and a `can` change.

## Non-functional requirements

- **Security and privacy:** the API is authoritative; page checks are convenience. The not-found answer for other people's data is identical for "missing" and "not yours" in status and body. Logs carry user ids, never emails or addresses (`docs/RULES.md`, `docs/SECURITY.md`). Team endpoints are rate limited with the rest of the admin router. The record of changes holds user ids, not emails. No password is ever entered, shown or stored by an admin for another person.
- **Performance:** one session call per page request (React `cache`), no check at the edge, no extra database trip beyond the one the API already makes. The team list is small (tens of people) and paged like the others.
- **Accessibility and responsiveness:** the not-found page already has a heading, a way home and a search box. The Team screen is keyboard-operable, labels every control, announces add, change and remove results, and works at phone width (table scrolls inside its box like the other admin tables). 44px targets.
- **SEO:** every private and admin page keeps `noindex` through `privatePageMetadata`, and stays out of the sitemap.
- **Maintainability and portability:** one permission map, one guard pair for pages, one router builder for admin endpoints, one list for tests. The vendor stays behind `IdentityProvider`.

## Edge cases and failures

| Case | Behaviour |
| --- | --- |
| Session ends while the person is on a private page | The next request is 401; the web app sends them to log in with `next` |
| Admin demotes a manager while they are working | The manager's next admin request is 403 (role read live); a form they had open fails with a clear message and the Admin link goes after a refresh |
| An admin demotes or removes themselves | Refused: "Ask another admin to change your role." The Team screen shows no controls on your row |
| The only admin is demoted, removed, disabled or closes their account | Refused with a message to make another admin first (already true for close; extended to demote and remove) |
| Two admins remove each other at once | The last-admin check runs inside the same transaction as the change, so at least one admin always remains; the loser gets a "changed since you opened it" message |
| An email that has no account | "No account with that email. Ask them to sign up first." No account is created |
| The account is disabled or closed | Refused: "That account can't be added." |
| Add a person who is already staff | Treated as a role change; same result as picking the role in the list |
| A disabled admin or manager | Sessions end; next request 401. They keep their role until an admin removes it |
| `next` points to an admin address and the person who logs in lacks the permission | They see the not-found page, not a loop |
| A shopper opens an admin address that does not exist, or one that does | Same not-found page and status, so the shopper learns nothing about admin routes |
| Someone edits an order id to another valid id | 404 from the API, the not-found page on the web, no data in the response |
| Malformed id (not 24 hex characters) | 400 from validation, which reveals nothing about any order |
| API is down when a guard runs | `getServerSession` returns no session, so a visitor is sent to log in; a signed-in person sees the existing "could not load" screen on data pages. Nobody is shown private data |
| The audit record cannot be written | The role change is rolled back; nothing changes without a record |
| Prefetch of a private link by a visitor | Redirect only; no private data is in the page |
| Payment webhook calls | Not covered here: signature, not session (`docs/SECURITY.md` section 1) |

## Data and API changes

**Data**

- `user.role` allowed values become `shopper`, `manager`, `admin` (`docs/DATA-MODEL.md`; the default stays `shopper`). The Better Auth admin plugin is configured with the same three role names, so its own admin functions accept them. Existing `admin` and `shopper` users need no migration.
- New collection `roleChanges` (plural, ours): `actorId` (user id, or empty when made by the command), `via` (`screen` or `command`), `targetId`, `from`, `to`, `createdAt`. Index on `createdAt` descending. Kept even after an account is closed (ids only, no personal data).

**API** (new section in `docs/API.md`, all `A` access with `team:manage`)

| Endpoint | Request | Answer |
| --- | --- | --- |
| `GET /admin/team` | `cursor`, `limit` | Staff with id, name, email, role, createdAt; `meta.nextCursor` |
| `POST /admin/team` | `{ email, role }`, role is `manager` or `admin` | The team member; 404 `NOT_FOUND` (no account), 409 `INVALID_STATE` (disabled or closed) |
| `PATCH /admin/team/:id` | `{ role }` | The team member; 409 `INVALID_STATE` for your own account or the last admin |
| `DELETE /admin/team/:id` | | `{ role: "shopper" }`; same refusals as above |
| `GET /admin/team/changes` | `limit` (20 by default) | Latest role changes with the names of both people |

Existing admin endpoints change only in which permission they need (map above). Their requests and answers do not change.

**Shared package:** `USER_ROLES` gains `manager`; new `permissions.ts`; shared Zod schemas for the team requests.

**Identity port:** adds `setRole(userId, role)` and a `role` filter on `listUsers`; loses `requireRole`. `docs/ARCHITECTURE.md` section 4 updates the operation list.

## Third-party dependencies

None new. Better Auth stays behind `IdentityProvider`; its admin plugin is already installed and is configured with the extra role name. `React.cache` and `notFound` are part of React and Next.js. Replacing the sign-in vendor changes one adapter, one contract file and the command's wiring, nothing else.

## Tasks

Each is small enough for one commit and keeps the `docs/RULES.md` limits. Order: T1, T2, T3 (the shared base), then T4 to T6 (API), T7 to T8 (web), T9 (tests), T10 (docs), T11 (verify).

- [x] **T1 Shared permissions.** `USER_ROLES` gains `manager`; `permissions.ts` with `PERMISSIONS`, the map, `can`, `STAFF_ROLES`; unit test of the table in "Roles and permissions".
- [x] **T2 Identity port.** `setRole`, a role filter on `listUsers`, drop `requireRole`; both adapters; contract tests; Better Auth admin plugin configured with the three roles.
- [x] **T3 API middleware and router.** `requirePermission`; `createAdminRouter` demands a staff role; each admin sub-router takes its permission; the sweep list carries the permission per endpoint.
- [x] **T4 Team module (API).** Routes, controller, service with the rules in ROLE-13, the `roleChanges` repository, written in one transaction with the change; shared request schemas; tests for every rule, including the two-admins race.
- [x] **T5 Role command.** `scripts/role.ts`, `role:set` script, root shortcut; uses the team service; tests.
- [x] **T6 API sweep.** `admin-access.test.ts` becomes endpoints by roles (visitor, shopper, manager, admin) from the permission map, including `/admin/team`; role change is live on the next request; a manager cannot disable a customer.
- [x] **T7 Web guards and sidebar.** `getServerSession` wrapped in `cache`; `requireUser`, `requireStaff`, `requirePermission`; use in all admin pages; the tab row replaced by the sidebar and phone drawer, filtered by `can` (ROLE-19); `private-pages.ts` and its unit test.
- [x] **T8 Team screen.** `/admin/team` with list, add, change, remove, recent changes; client tests for each state.
- [x] **T9 Access end-to-end test.** `apps/e2e/tests/access.spec.ts` over the list, for the four roles; another person's order and confirmation page; log in returns to `next`; the Team screen end to end (add, change, remove).
- [x] **T10 Docs.** `docs/PRD.md` (role table, ADM requirement for team), `docs/SCREENS.md` (one rule at lines 32 and 176; the Team screen), `docs/DATA-MODEL.md`, `docs/ARCHITECTURE.md` sections 4 and 5, `docs/SECURITY.md` section 1 (a column for manager), `docs/API.md` section 9, `docs/DESIGN.md` if a new pattern appears, `README.md` and `docs/OPERATIONS.md` (first admin, recover access), `docs/SETUP.md`, `docs/TEST-PLAN.md`, `Build plan.md`, `DECISIONS.md`.
- [x] **T11 Verify.** Prettier, ESLint, dependency-cruiser, Knip, TypeScript, all tests, the full end-to-end suite, `bun audit`. Then set Status to `verified`.

## Open questions

Q53 to Q56 were confirmed by you on 2026-12-16 as recommended, with Q55 widened (a Team screen as well as the command). Q57 to Q60 were confirmed the same day.

| ID | Question | Recommendation | State |
| --- | --- | --- | --- |
| Q53 | Keep `shopper` or rename it `user` | Keep `shopper` | Confirmed |
| Q54 | A person without the permission sees the not-found page (404) | Yes | Confirmed |
| Q55 | How does someone become staff | A Team screen for admins, plus the command for the first admin and for recovery | Confirmed, widened |
| Q56 | Add a Next.js proxy file | No | Confirmed |
| Q57 | Which staff roles in version 1 | Two: `admin` (everything, including the team) and `manager` (catalogue, orders, reviews, see customers). Fixed in code, with the permission map above, so a third role is one file | Confirmed |
| Q58 | How are team members added without email | The person signs up as normal; an admin adds them by that email and picks a role. Invites by email later | Confirmed |
| Q59 | Keep a record of role changes | Yes: a small `roleChanges` collection, shown as the latest 20 on the Team screen | Confirmed |
| Q60 | May a manager disable customers | No, view only. Disabling and the team stay with admins | Confirmed |
