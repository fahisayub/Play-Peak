# Play Peak architecture and code patterns

How the system is built. `docs/RULES.md` sets the standards every change must meet. `docs/PRD.md` wins on what the product does, this file wins on how it is built, and `Build plan.md` says what to do next. To change a rule, edit this file first and record why in `DECISIONS.md`.

Stack, folder layout and Render settings are listed in `Build plan.md` and are not repeated here.

## 1. System

```text
Browser ──> Next.js (apps/web) ── /api/* rewrite ──> Express (apps/api) ──> MongoDB Atlas
   │                                                      │
   └───────── signed upload URL (admin images) ──> R2 <───┘ signs
```

- Express is the only part that reads or writes the database.
- The browser only ever calls its own origin (`/api/...`), so cookies are first-party.
- The API is also reachable publicly, so it protects itself and trusts nothing the web app checked.

## 2. Dependency rules

```text
apps/web ──> packages/shared <── apps/api
apps/web ──/──> apps/api      (no imports between apps)
```

- `packages/shared` holds Zod schemas, inferred types, constants and pure helpers. Its only runtime dependency is Zod. No React, Express or Mongoose.
- `apps/web` never imports Mongoose or any API code.
- Anything both sides must agree on (age stages, order statuses, limits, error codes) is defined once in `shared`.

## 3. API: feature modules, layers and adapters

```text
apps/api/src/
  modules/orders/
    index.ts                 the only thing other modules may import
    order.routes.ts          paths and middleware
    order.controller.ts      request in, response out
    order.service.ts         business rules
    order.repository.ts      interface for reading and writing orders
    order.repository.mongo.ts
    order.model.ts           Mongoose schema and indexes
  platform/                  one folder per outside capability
    payments/
      payment.port.ts        our interface and types
      payment.registry.ts    which providers are enabled
      providers/fake/        the test payment (demo mode)
      providers/razorpay/    Razorpay over plain `fetch`: client, mapping, webhook, operations, provider (spec 007)
      payment.choice.ts      picks the enabled providers and refuses live money unless `ALLOW_LIVE_PAYMENTS=true`
                             later: providers/stripe/
    storage/  auth/  logging/  error-reporting/  database/
  composition.ts             chooses adapters and wires everything
  composition-*.ts           the feature groups it hands to: shop (catalogue and the groups below), buying, reviews (with account), admin
```

Request path: `middleware → route → controller → service → repository → model`.

| Layer | May | Must not |
| --- | --- | --- |
| Routes | Attach session, role, rate limit, validation | Contain logic |
| Controller | Map input and output, set status | Query data, decide rules |
| Service | Enforce rules, call repositories, ports and other services | Touch `req`, `res`, Mongoose or a vendor SDK |
| Repository | Read and write, return plain objects | Hold business rules, return Mongoose documents |
| Model | Define shape, constraints, indexes | Be imported outside its repository |

- Services receive what they need (repositories, ports) as arguments from `composition.ts`, so tests pass fakes.
- A module never imports another module's repository or service, only its `index.ts`. Where two modules would import each other (reviews need a delivered order; categories need product counts; closing an account removes reviews, cart and addresses), the composition passes a function in instead (`deliveredOrderId`, `productCounts`, `removers`).
- Every `/admin` route is registered on the router from `createAdminRouter`, which already checks the person is staff and rate limits, and names its own permission. `platform/auth/admin-access.test.ts` lists the admin endpoints with their permission and runs them as visitor, shopper, manager and admin; add a new one to that list.
- Transactions go through `database.runInTransaction(...)`; repositories accept the transaction handle without exposing its type.
- A Mongo repository with many methods is written as a class (`class MongoXRepository implements XRepository`) with a small `createMongoXRepository(connection)` that returns it. The 50-line limit counts a factory function as one function, and a class does not.
- A repository that reads then writes inside a transaction never relies on catching a duplicate-key error: Mongo aborts the whole transaction on one. Check first, then insert (the webhook event record does this).
- Services receive the signed-in user id and put it in every owned query.

### Ports

- `PaymentProvider`: `id`, `mode` (`demo`, `test`, `live`), `supports({ country, currency })`, `createPayment`, `resume` (reopen a waiting payment), `check(payment, { capture })` (ask the provider what happened), `verifyReturn(payment, proof, { capture })` (check the browser's proof, never believe it), `parseWebhook(rawBody, headers)` (answers `paid`, `failed`, `recheck` or `refund`) and `refund` (keyed by our payment id, so a repeat never pays twice). `createPayment` answers `completed`, `requires_action` or `failed`. Every way of learning a payment's result (browser confirm, webhook, status read, sweep, staff check) ends in the one `completeCheckout`. The admin payments service lives in `modules/orders/` because orders may import payments and not the reverse.
- `ImageStorage`: `createUploadUrl({ contentType, size })`, `publicUrl(key)`, `stat(key)`, `readStart(key, bytes)`, `delete(key)`.
- `IdentityProvider`: current session, `setRole`, revoke sessions, disable user, `getUser`, `getUsersByIds` (one call for lists, no query per row), `listUsers({ q, roles, cursor, limit })`, `verifyPassword`, `anonymise`, `countAdmins`. Everything account, admin, order and review code needs about people goes through it, so only the adapter knows Better Auth's tables (Q47). Better Auth's route mounting stays inside its adapter.
- `BlobStore` (backup job only): `put`, `get`, `list(prefix)`, `delete`; S3 (R2) and memory adapters share one contract suite. The backup export, encryption, retention and restore live in `src/backup/` and know nothing about R2.
- `Geocoder`: `reverse({ lat, lng })` answers `{ countryCode, city, state, pin }` (each text or `null`) or `null` when nothing is there, and throws `GeocoderUnavailableError` when the service cannot answer. Adapters: `locationiq` (a keyed service whose answers use the OpenStreetMap format, so it shares the parser `osm-address.ts` with `nominatim`; 5 second limit; the key never appears in a log or error) and `nominatim` (OpenStreetMap's public server; checks the answer with a schema, keeps to one call a second for the whole shop, refuses to queue more than five, gives up after five seconds, names the app in its User-Agent) and `fake` (invented answers; refused in production). `withFallback` tries the listed services in order and logs each failure (provider and reason, never the position); `withCache` wraps the result. Chosen by `GEOCODING_PROVIDERS` in `platform/geocoding/geocoder.choice.ts`; one contract suite. The position is personal data: an adapter never logs it or puts it in an error (Q61 to Q64).
- **Deals are data, priced in one place.** `packages/shared/src/bundle-deal.ts` holds the one deal (`BUNDLE_DEAL`) and the pure `priceBundleDeal` (whole paise, one rounding, shared back to lines by largest remainder). The API's `carts/cart.pricing.ts` is the only caller that decides eligibility (by the category's address, `createBundleCategoryId`), and both the cart view and `placeOrder` call it, so the cart and the payment cannot disagree. The web app shows what the API sends; it uses the shared function only for the product-page hint. The payment and order keep a copy of the deal (spec 003).
- `ReviewSummarizer`: `summarize({ productName, reviews, reminder? })` answers `{ draft, model }` or throws `SummarizerError` with a kind (`down`, `quota`, `rejected`, `refused`, `shape`). The value checks (`checkSummaryDraft` in `packages/shared`) belong to the caller, so every adapter is held to the same rules. Writers are named in order by `AI_PROVIDERS`, and `withFallback` tries the next one when one fails; the one place that knows which services exist is the registry in `platform/ai/summarizer.choice.ts`. Adapters: `gemini` (Google's Interactions API through plain `fetch`, one writer per model in `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL`) and `fake`, which passes `summarizer.contract.ts` and is refused in production. To add a service: a folder under `providers/`, one registry line and its name in the setting; nothing in `modules/reviews` changes.
- `Logger`: our levels and fields.
- `ErrorReporter`: `report(error, context)`. The context carries the request id and no personal data.

The web app follows the same idea: one payment panel per provider in `features/checkout/providers/<id>/`, picked from a registry by the id the API returns.

Analytics and browser error reporting are web adapters in `src/lib/analytics/providers/<id>/` (chosen in `registry.ts`; the events come from the page address in `route-events.ts`) and `src/lib/error-reporting/`. Feature code calls only `track(event, details)` and our error reporter, never a vendor's script or SDK. Several analytics providers can run at once; settings choose them.

## 4. API conventions

- REST under `/api/v1`; Better Auth under `/api/auth/*splat`, mounted before `express.json()`.
- Success: `{ data, meta? }`. Error: `{ error: { code, message, fields? } }`.
- Lists: `?page=`, `meta: { total, page, pageCount }`. Admin orders and customers use `?cursor=`, `meta: { nextCursor }`. Sizes and limits are in `docs/DATA-MODEL.md`.
- List and detail responses have separate shapes; send only what the screen shows.
- Amounts are integers in the smallest unit, in fields ending `Minor`, and travel with a `currency` code. Dates are ISO 8601 in UTC.
- Responses are built from explicit fields. Never send a database document as it is.

### Validation and errors

- A validation middleware parses `params`, `query` and `body` with shared schemas. Unknown body fields are dropped, so `role`, `userId` and prices from the client never reach a service.
- Services throw `AppError(code, status, message, fields?)`. One error handler turns every error into the response shape and hides internals.

The status codes and error codes are listed once, in `docs/API.md` §1. In code they are one constant in `packages/shared`.

## 5. Sign-in and access

- Better Auth owns users, sessions and password hashes.
- `requireSession` runs on every signed-in route. The `/admin` router starts with `requireStaff` (any staff role), and every admin route then names its permission with `requirePermission('orders:manage')` and so on. Permissions and roles are one map in `packages/shared/src/permissions.ts` (`can(role, permission)`); nothing else compares a role name, so a new role changes that file only.
- In the web app, every private page and every admin page calls its own guard (`requireUser`, `requireStaff`, `requirePermission` in `features/auth/server-session.ts`); a layout does not protect the pages under it. `packages/shared/src/private-pages.ts` lists them and a test fails if a page is missing or lacks its guard. A person without the permission sees the not-found page.
- Role changes go through the `team` module only (screen or `bun run role:set`): one transaction takes the team lock, checks the rules (not your own role, at least one admin, active accounts only), changes the role and records it.
- A disabled user is refused on every request and their sessions are revoked. The session cookie cache stays off so this takes effect at once.
- Requests that change data must be JSON from an allowed `Origin`.
- In the web app only `features/auth/` knows Better Auth.
- Page redirects in Next.js are for convenience only. They are not the protection.

## 6. Consistency patterns

**Checkout (`POST /orders`)**

1. If `(userId, idempotencyKey)` was seen, return that result. If its payment is still `pending` (a second click while the first runs), return `202 { status: 'processing', paymentId }`; the web app opens the confirming screen (Q48).
2. Load the cart. Reject if empty, if a product is unavailable or out of stock, or if a price differs (`CART_CHANGED`).
3. Write a `payments` record: pending, with provider, amount, currency and a copy of the lines and address. A new attempt after a failure uses a new idempotency key.
4. Call the provider. `requires_action` returns what the web panel needs; `failed` marks the record and keeps the cart; `completed` goes to step 5.
5. `completeCheckout(paymentId)`: take the next order number (before the transaction; gaps are allowed). Then in one transaction: claim the payment with a filter `status: 'pending'` (if already completed, return the order); reduce stock with `stock >= quantity` and `archived: false`; create the order with its first `statusHistory` entry; remove the bought items from the cart. If stock is short, abort, then mark `refund_pending`, refund, and return `OUT_OF_STOCK`.

**Webhooks (`POST /api/v1/payments/webhooks/:provider`)** read the raw body, so the route is mounted before the JSON parser. The adapter verifies the signature, then success calls the same `completeCheckout`. The event id is recorded under a unique index **in the same transaction** as the work it caused, never before, so a crash leaves the event free to be retried. Events may repeat or arrive out of order.

`GET /api/v1/payments/:id` (owner only) lets the web app follow a payment that is still confirming.

The response of `POST /orders` is `{ status: 'completed', order }`, `{ status: 'requires_action', paymentId, provider, clientData }` or, for a repeated key whose payment is still pending, `{ status: 'processing', paymentId }`.

`database.runInTransaction` uses the driver's retrying transaction helper with a time limit, because two buyers for one item make MongoDB abort one transaction with a write conflict. Everything inside a transaction must therefore be safe to run again.

**Close account:** one transaction removes the person's reviews, cart and addresses and corrects the rating totals; then `IdentityProvider.anonymise` runs; then sessions end. Running it again finishes an interrupted close, because Better Auth's data cannot join our transaction.

Stock is reserved while a shopper pays (spec 007, RZP-16). The pending payment and a 15 minute hold on each of its products are written in one transaction before the provider is called. Units free to buy are `stock` minus other shoppers' unexpired holds; an expired hold stops counting without any job running. Completion turns the hold into the sale, and a payment whose hold ran out takes stock only if the units are still free, otherwise it is refunded.

**Cancel:** in one transaction, change status with a filter `status: 'Placed'`. Restore stock only if that update matched.

**Reviews:** the `reviews` module asks `orders` whether a delivered order exists and asks `products` to change the rating totals, both through their `index.ts`. Change the review's status with a filter on its current status and version, and change the totals in the same transaction only if that matched.

**Order status:** the allowed next status comes from one map in `shared`.

**Cart review:** accepting a changed price sends `PUT /cart/items/:productId` again, which records the new price. Reading the cart never does.

## 7. Web patterns

- **Real 404s:** product and category pages check existence before anything streams; no parent `loading.tsx` wraps them. Their skeletons sit inside the page, after the check.
- **Server Components by default.** Add `'use client'` only for interaction, and keep it on the smallest component.
- **Reading:** Server Components call the API through one helper in `src/lib/api/`, forwarding the session cookie, with `cache: 'no-store'` for cart, order, account and admin data. Public catalogue reads may be cached for up to 60 seconds, because checkout checks price and stock again.
- **Dates:** format only through the shared helper with an explicit time zone, so server and browser render the same text.
- **Writing:** Client Components call `/api/v1/...` through the same helper, then refresh the route.
- **State:** filters, search and page live in the address. No global state library. Adding a data-fetching or state library needs a decision in `DECISIONS.md`.
- **Forms:** shadcn/ui form with React Hook Form and the shared Zod schema. Server field errors map back onto fields.
- **Components:** `components/ui/` holds shadcn primitives, `components/` holds shared product components, and route folders hold what only that route uses.
- **Styling:** tokens from `docs/DESIGN.md` only. Text sizes in `rem`, text boxes with `min-height`, standalone links with `TAP_LINK` (`lib/tap-target.ts`), and the responsive rules of `docs/DESIGN.md` section 4.
- **Pictures:** `ProductImage` is the one place a product picture is drawn. It uses Next.js `<Image>`, which makes copies sized for the screen (WebP, kept for a year, since a picture's file name never changes), so every caller passes `sizes`. Next.js may fetch only from the API's own folder in development and from `S3_PUBLIC_URL`; if its service cannot serve a picture, the original is shown. Pictures stay in storage behind the `ImageStorage` port; the resizing is Next.js's, not a storage feature.

Server-side calls reach the API from the web server's address, not the visitor's. Sign-in and checkout are called from the browser, so their rate limits can see the visitor; confirm this on Render with `trust proxy` (two hops in the one-service setup: Render's proxy, then the web app's forwarding; checked locally in spec 008).

## 8. Naming

| Thing | Style | Example |
| --- | --- | --- |
| Files | kebab-case, with a role suffix in the API | `product-card.tsx`, `order.service.ts` |
| React components and types | PascalCase | `ProductCard` |
| Functions and variables | camelCase | `placeOrder` |
| Constants | UPPER_SNAKE_CASE | `PAGE_SIZE` |
| Collections | plural | `products` |
| Routes | plural nouns | `/api/v1/orders/:id` |

TypeScript strict mode, ES modules, no unexplained `any`.

## 9. Testing

| Level | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | Age, player, price, stock and status rules |
| Integration | Vitest and Supertest against an in-memory replica set | Each endpoint: success, validation, access, conflicts |
| End to end | Playwright (`apps/e2e`, run with `bun run e2e`) | Shopper buying flow, admin adds a product, payment failure, review, consent, layout at three widths, accessibility basics |

Every bug fix adds a test that failed before the fix.

## 10. Before merging

- [ ] `docs/RULES.md` holds, including the layer rules in section 3
- [ ] New input has a shared schema
- [ ] Owned data is filtered by user id; admin routes check the role
- [ ] Stock or order changes are inside a transaction
- [ ] Screens have loading, empty and error states, and work at phone width
- [ ] No literal colours or fonts
- [ ] Lint, type check, tests and build pass
