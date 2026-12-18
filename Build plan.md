# Play Peak build plan

How to use this: work top to bottom. Every task is a checkbox. Each phase ends with a **Done when** line that comes from the PRD. Requirement IDs (AUTH-1, CAT-3 and so on) point to PRD section 3, so any task can be traced back to the PRD and any PRD requirement can be traced forward to a task (see the table at the end).

Work one phase at a time. A phase starts only when the one before it is done and you have approved it.

| Phase | What happens | You get |
| --- | --- | --- |
| 0 | Define and document everything | Specs: screens, data, API, SEO, quality, security, operations |
| 1 | Design | Every screen at phone, tablet and desktop width |
| 2 | Foundation (PRD milestone 1) | Sign-in working on Render |
| 3 | Browse and find (milestone 2) | Store with search, filters and product pages |
| 4 | Buy (milestone 3) | Cart to order |
| 5 | Manage (milestone 4) | Admin and account |
| 6 | Ship (milestone 5) | Checked live site |

**Follow these while doing any task:** `docs/RULES.md` (development standards), `docs/ARCHITECTURE.md` (how code is structured) and `docs/DESIGN.md` (tokens and design patterns). `docs/PRD.md` wins where they differ on what the product does.

---

## Stack

A monorepo with two apps: a Next.js frontend and an Express API. The browser talks to Next.js, which forwards `/api` requests to Express. Express is the only part that reads the database.

| Layer | Choice |
| --- | --- |
| Monorepo | Bun workspaces |
| Runtime | Bun installs and runs scripts; Node.js runs the apps in production |
| Frontend | Next.js 16, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Express 5, TypeScript, ES modules, feature modules |
| Database | MongoDB Atlas with Mongoose |
| Sign-in | [Better Auth in Express](https://better-auth.com/docs/integrations/express), with the admin plugin |
| API contract | Shared Zod schemas, REST under `/api/v1` |
| Images | S3-compatible storage (Cloudflare R2 suggested) |
| Tests | Vitest and Supertest for the API, Playwright for the buying flow |
| Hosting | Render, one web service running the web app and the API together (spec 008), free plan to start |

Use the current Node.js LTS release. Next.js has a [security release](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026) due on 15 December 2026, so upgrade once it is out.

```text
play-peak/
  apps/
    web/                 Next.js
      src/app/(store)/   list, product, cart, checkout, orders, account
      src/app/admin/     products, categories, orders, customers, reviews
    api/                 Express; the folders inside src/ (modules, platform, composition) are in docs/ARCHITECTURE.md section 3
      src/app.ts         builds the app
      src/server.ts      starts it
      scripts/seed.ts
      tests/
  packages/
    shared/              Zod schemas, types, constants
    config/              TypeScript and lint settings
  package.json           workspaces
  render.yaml
  bun.lock
```

## Express standards

- Requests pass route, controller, service, repository, then model (`docs/ARCHITECTURE.md` section 3). Business rules stay in services.
- Mount Better Auth at `/api/auth/*splat` before `express.json()`.
- One error handler and one response shape for every endpoint: `{ data, meta? }` or `{ error: { code, message, fields? } }`.
- Status codes: 400 bad input, 401 signed out, 403 wrong role, 404 missing or not yours, 409 stock or state conflict.
- Validate params, query and body with the shared Zod schemas.
- Use security headers (helmet), rate limits, request logging (pino), `/api/health` and graceful shutdown.

## Deployment on Render

| Setting | One service (web app and API together) |
| --- | --- |
| Root directory | Repository root (both builds reach `packages/shared`) |
| Build | Install, then build the API and the web app |
| Start | `node scripts/start.mjs`: the API on the internal port in `API_URL`, then the web app on Render's `PORT` |
| Health check | `/api/health`, through the web app to the API |
| Redeploy when these change | `apps/web`, `apps/api`, `packages`, `scripts`, lockfile |
| Environment | The full list is in `docs/OPERATIONS.md` section 2 and `render.yaml`. `API_URL` is a fixed internal address read at build time; `BETTER_AUTH_URL` and `SITE_URL` are the shop's public address |

- Keep the root directory empty so both builds can reach `packages/shared`.
- One service runs both programs (`node scripts/start.mjs`, spec 008). The browser reaches the API only through the web app's `/api/*` forwarding, so the API is not public, but it still protects itself (rate limits, origin check, signatures).
- Free services sleep after 15 minutes and share 750 hours a month. Expect a slow first visit while both wake.
- Set Express `trust proxy` and check that rate limits see each visitor's address, not the Next.js server's.
- Upload images straight from the browser with a short-lived signed URL, and add a CORS rule on the bucket.

---

## Phase 0. Define and document everything

Nothing is built until this phase is signed off. Its output is a set of documents that answer how the product works, looks, ranks, performs and stays safe. Work through 0.1 to 0.12 in order. Items marked **(beyond PRD)** are additions to keep or drop; keeping one means updating `docs/PRD.md` too.

### 0.1 Product decisions

Ticked items were confirmed on 2026-12-14: the recommendation in each applies.

- [x] **Product list.** `docs/product-spec.md` and `seed/products.json` hold 33 real products with their makers' pictures (2026-12-14, one added 2026-12-15). Stock is sample data; fields marked estimated need checking against the packaging.
- [x] Decide the **age picker** wording. The PRD says the filter value is the child's age and products at or below it match, closest first. Recommended: the picker offers the four stages (Base Camp 3+, Trail 5+, Ridge 8+, Summit 12+) and sends 3, 5, 8 or 12 as the age. Confirm this is what you want, or whether parents type an exact age.
- [x] Decide the **players picker** options. Recommended: 1, 2, 3 to 4, 5 or more, each mapped to a `playersMin` and `playersMax` range.
- [x] Decide **price filter units**. Recommended: the UI uses rupees, the API takes paise, and the conversion happens in one shared helper.
- [x] Decide the **order number format**. Recommended: `PP-` plus a 6-digit counter (a `counters` collection, incremented atomically just before the order transaction, so simultaneous orders do not collide; gaps are allowed), for example `PP-000042`.
- [x] Decide **how a disabled customer maps onto Better Auth**. Recommended: use the admin plugin's ban feature as the "disabled" flag so Better Auth blocks login and revokes sessions for you, and show it as Disabled in the UI. Check the plugin docs for the exact field names before writing the users schema.
- [x] Decide **what "close account" does**. Recommended: replace name with "Closed account", replace email with a unique placeholder, delete password and sessions, set disabled, keep the user row so old orders still link. Orders keep their copied address and items (PRD section 4).
- [x] Decide **what happens to an out-of-stock product on the list**. Recommended: still shown with an "Out of stock" label and the add-to-cart button disabled (CAT-1).
- [x] Decide **default product sort**. Recommended: when an age is chosen, closest minimum age first, then name. With no age, newest first.
- [x] Decide **how the seed handles images**. Recommended: upload the product images to the bucket once, and store their storage keys (not full addresses, Q39) in the seed file.
- [x] Confirm the **assumed defaults** from PRD section 12: 12 products per page, 8-character minimum password, 2 MB images, rupee prices with no tax or shipping.
- [x] Decide whether products need **more fields** than PRD section 6: brand, SKU, manufacturer, country of origin, more than one image. Some may be required before real sales, and they improve search listings. **(beyond PRD)**
- [x] Decide whether each category gets **its own address** (`/category/<slug>`) using the product list screen. Recommended: yes, it can rank in search. **(beyond PRD)**
- [x] Decide language and region. Recommended: English only, India only, rupees, for version 1.

### 0.2 Content and product data (`docs/product-spec.md`, `docs/CONTENT.md`)

- [x] The 33 products with every field, and the 4 categories with a short description each
- [x] Writing rules for product names, descriptions and image alt text
- [x] Copy for home, about, empty states, errors, confirmations and form messages
- [x] Image list with size, ratio, format and source or licence for each

### 0.3 Screens and journeys (`docs/SCREENS.md`)

- [x] Route map: every address, who can open it, and what happens otherwise
- [x] Shopper and admin journeys, including failure paths (payment fails, stock runs out, price changes, session expires, account disabled)
- [x] For each screen: purpose, content in order, actions, loading, empty, error and success states
- [x] Query parameters for search, filters and pages

### 0.4 Responsive behaviour (section in `docs/SCREENS.md`)

- [x] Supported widths (from 320px), browsers and devices
- [x] For each screen, what changes on phone, tablet and desktop: navigation, filters, product grid, cart, checkout, admin tables and forms
- [x] Touch targets, on-screen keyboard types, landscape, zoom to 200%, slow network

### 0.5 Data model (`docs/DATA-MODEL.md`)

- [x] Every collection and field with type, required, default, limits and validation, including Better Auth's collections and `counters`
- [x] Relationships diagram
- [x] Indexes, each tied to the query that needs it
- [x] Rules for delete, archive, close account and what orders copy
- [x] Seed data plan and how the schema changes after launch

### 0.6 API specification (`docs/API.md`)

- [x] Every endpoint in PRD section 7, plus `/api/health` and the sign-in endpoints used
- [x] For each: access, parameters, request and response examples, validation, status and error codes
- [x] Pagination, sorting order, rate limit numbers and idempotency
- [x] Every PRD requirement maps to an endpoint, and every endpoint to a screen

### 0.7 SEO (`docs/SEO.md`) **(beyond PRD)**

- [x] Address structure and slug rules, including what happens when a product is renamed or archived
- [x] For each public page type (home, list, category, product, about): title, meta description, heading structure, canonical address, social preview
- [x] Product page: structured data for product, price in INR and availability, plus breadcrumbs. Rating only once a product has a published review
- [x] Filtered and searched list addresses: which are indexed and which point to the main list
- [x] `noindex` for cart, checkout, account, orders, sign-in and admin
- [x] Sitemap, `robots.txt`, 404 and redirect behaviour
- [x] Server-rendered content, internal links, image alt text and file names
- [x] Note that free hosting sleeping can hurt crawling

### 0.8 Accessibility and performance (`docs/QUALITY.md`)

- [x] WCAG 2.2 AA checklist: keyboard, focus, labels, contrast, screen reader messages, reduced motion
- [x] Performance budget: largest content under 2.5s, response to input under 200ms, layout shift under 0.1, page weight and font limits **(beyond PRD)**
- [x] API list and product requests under 500ms for most calls (PRD section 8)
- [x] Image sizing and caching rules

### 0.9 Security, privacy and legal (`docs/SECURITY.md`)

- [x] Access table: every endpoint against visitor, shopper, admin and disabled user
- [x] Threats and their defences, starting from "Things to take care of" below
- [x] Personal data: what is stored, why, how long, who sees it, what closing an account removes. Collect nothing about the child
- [x] Pages for privacy policy, terms, shipping and returns, and contact **(beyond PRD)**
- [x] Before real sales, check with a professional: toy safety certification such as BIS, data protection law, and e-commerce disclosure rules in India

### 0.10 Analytics, testing and operations (`docs/TEST-PLAN.md`, `docs/OPERATIONS.md`)

- [x] Events to measure: search, filter, product view, add to cart, checkout, order. No personal data in them **(beyond PRD)**
- [x] Choose the tools: Google Analytics, Microsoft Clarity and Sentry on free plans, each swappable; Render free plan (Q35 to Q37)
- [x] A test case for every PRD requirement and every item in the definition of done
- [x] Environments, environment variables, secrets, deploy, rollback, backups, logging, monitoring and who is told when something breaks

### 0.11 Design and architecture

- [x] Approve or change the **look** in `docs/DESIGN.md` ("Cut-paper peak", approved from the preview page on 2026-12-15).
- [x] Accept or change the **technical choices** in `docs/ARCHITECTURE.md` that the PRD does not cover: payment and image-storage adapters, Server Components by default, no global state library, React Hook Form, in-memory replica set for tests, extra error codes, light mode only, Lucide icons.
- [x] Keep or drop the **additions beyond the PRD** (A1 to A9 in `DECISIONS.md`).

### 0.12 Accounts and tools

Steps for each item are in `docs/SETUP.md`; the settings are listed in `.env.example`.

- [ ] GitHub repository created at `fahisayub/Play-Peak` (linked as `origin` on 2026-12-15, nothing pushed); public, so it can be shown on calls (Q45); follow `docs/RULES.md` §8
- [ ] MongoDB: Atlas for production; a local or in-memory replica set for development and tests, so they do not share the free tier's limits
- [ ] Cloudflare R2 bucket (or any S3-compatible bucket) with an access key, public read for product images, and a CORS rule for the web address
- [ ] Render account connected to the repository
- [ ] Google Analytics property, Microsoft Clarity project and Sentry account (free plans)
- [ ] Node.js LTS and Bun installed locally
- [x] Domain name decided: the live shop is at `https://playpeak.rehours.com` (DECISIONS 178)
- [ ] Brand assets: logo or wordmark, and the tagline "Every age has a new peak"
- [ ] Before real sales: permission for the makers' pictures, or our own photos

### Sign-off

- [x] Agree `docs/RULES.md` and `docs/ENGINEERING-REPORT.md` (agreed 2026-12-15)
- [x] Payment design in `docs/DATA-MODEL.md` and `docs/API.md`: `payments` and `webhookEvents` collections, currency on amounts, webhook route, `requires_action` response
- [x] Check every document against `docs/PRD.md`, and update the PRD for each addition you keep
- [x] Run `/plan-eng-review` on the documents and settle what it raised (done 2026-12-15, Q47 to Q50). `/plan-design-review` skipped on your decision (Q51): the look was already confirmed from the preview page
- [x] You approve Phase 0 (approved 2026-12-15; 0.12 account steps stay open, they are only needed from Phase 2)

**Done when:** every box above is ticked or marked dropped, no open question remains, and you have approved the documents. Account setup that only later phases need may stay open.

---

## Phase 1. Design

Goal: every screen in PRD section 5 is designed at phone and desktop width, with all states, before build starts. Use `/design-consultation` to produce the design system and `/design-shotgun` or `/design-html` for screen exploration if helpful.

**1.1 Brand and design system**

- [x] Brand direction: personality (playful, trustworthy, parent-friendly), what the "peak / mountain" idea looks like, logo or wordmark
- [x] Colour palette: primary, neutral, success, warning, error, and one colour per age stage (Base Camp, Trail, Ridge, Summit). Check contrast meets WCAG AA
- [x] Typography: heading and body fonts, size scale, line heights
- [x] Spacing, radius, shadow and breakpoint scale (phone, tablet, desktop)
- [x] Icon set and the illustration or photo style for product images (same crop and ratio for every image)
- [x] Write it all into `docs/DESIGN.md` (done). Turning it into Tailwind theme tokens and shadcn/ui variables is task 2.8
- [x] Voice and microcopy rules: friendly and short, never alarming, plain words for errors

**1.2 Reusable components** (design each in default, hover, focus, disabled, loading and error states)

- [x] Header with search, cart count and account menu; mobile menu; footer
- [x] Age stage badge (Base Camp, Trail, Ridge, Summit) and the age picker
- [x] Players picker
- [x] Product card: image, name, price, rating row, stage badge, players, play time, out-of-stock label (the small-parts note moved to the product page and cart, `DECISIONS.md` 129)
- [x] Star rating (shown and chosen) and review row
- [x] Small-parts warning: one wording, "Not for children under 3", one visual treatment reused on card, product page and cart
- [x] Filter panel (sidebar on desktop, sheet on phone) with active filter chips and "Clear all"
- [x] Pagination
- [x] Quantity stepper (respects stock limit)
- [x] Buttons, inputs, selects, form field with label and error text, toast, dialog, confirm dialog
- [x] Order status badge and a status timeline (Placed, Packed, Shipped, Delivered, Cancelled)
- [x] Data table for admin (row actions, mobile collapse)
- [x] Skeleton loaders, empty states, inline error with retry, full-page error, 404

**1.3 Public screens**

- [x] Home: tagline, age and players pickers as the main action, featured or newest products, how-it-works strip
- [x] Product list: results count, filters, grid, pagination, empty result message
- [x] Product page: image, name, price, stage and age, players, play time, stock, small-parts warning, add to cart, login prompt for visitors, reviews
- [x] About page
- [x] Sign up and log in (one general error for wrong details, duplicate email message on sign up)

**1.4 Shopper screens**

- [x] Cart: lines, quantity change, remove, clear, totals, small-parts warning, "price or stock changed" review banner, unavailable (archived or out of stock) lines
- [x] Checkout: choose or add address, order summary, fake payment panel with a clear "simulate success / simulate failure" control, pay button with loading state
- [x] Payment failure state (cart kept, message, retry)
- [x] Order confirmation
- [x] Order history list and order detail (prices paid, copied address, status timeline, cancel button only while Placed)
- [x] Addresses: list, add and edit form (name, phone, line, city, state, 6-digit PIN), delete confirm
- [x] Account: edit name, change password, close account with a strong confirm
- [x] Write, edit and delete a review, with its waiting, published and not published states

**1.5 Admin screens**

- [x] Admin shell: sidebar or top nav, clear "admin" marker so it never looks like the store
- [x] Products list: search, filter, archived toggle, row actions (edit, delete or archive, restore)
- [x] Product form: all fields, image upload with preview, validation messages, small-parts toggle
- [x] Categories: list with inline add, rename, delete (and the "in use" refusal message)
- [x] Orders list (filter by status) and order detail with a single "move to next status" action
- [x] Customers list with disable or enable and a confirm dialog
- [x] Reviews queue with publish and reject

**1.6 Design review and hand-off**

- [x] Walk the shopper journey and the admin journey (PRD section 2) on the designs end to end
- [x] Check every PRD section 3 requirement has a screen, and every screen has loading, empty and error states
- [x] Accessibility pass on the designs: contrast, focus order, labels, alt text plan, touch targets of at least 44 px
- [x] `/plan-design-review` skipped on your decision (Q51); the designs were checked in the browser instead and are locked with the preview approvals (entries 54, 66 to 71)
- [x] The previews contain pictures that belong to their makers, so they stay outside the public repository, in `~/.gstack/projects/playpeak/designs/` (`preview-20261215`, `phase1-public-20261215`, `phase1-shopper-admin-20261215`). The repository's record of the design is `docs/DESIGN.md` and `docs/SCREENS.md`; the README (task 2.1) points to them

**Result (2026-12-15):** the three preview pages are checked at 375, 768 and 1280 wide. An automated pass over every screen found no touch target under 44px, no unlabelled field and no picture without alt text.

**Done when:** all screens in PRD section 5 exist at phone and desktop width, with all states, and the design system is written down and agreed.

---

## Phase 2. Foundation (PRD milestone 1)

Requirements: AUTH-1, AUTH-2, plus the base for everything else.

**2.1 Repository and tooling**

- [x] Create the repo with Bun workspaces: `apps/web`, `apps/api`, `packages/shared`, `packages/config`
- [x] Shared TypeScript config (strict mode), ESLint, Prettier, `.editorconfig`, `.gitignore`, and the root `.env.example` (one `.env` at the repository root in development, Q44)
- [x] One command at the root runs web and API together (for example `bun run dev`)
- [x] Root scripts for `lint`, `typecheck`, `test`, `build`
- [x] Enforce `docs/RULES.md`: ESLint size and complexity limits, dependency-cruiser for layers, module entries, cycles and vendor imports, Knip for unused code (the colour and font rule is a Vitest scan in `apps/web`, see 2.8)
- [x] Git hooks (lint-staged or similar) and a branching rule (short-lived branches, pull requests into `main`) Branching rule: short-lived branches and pull requests into `main`, written in the README.
- [x] GitHub Actions CI: install, lint, type check, test, build and a secret scan on every pull request (written; it has not run on GitHub yet because nothing is pushed)
- [x] README with setup, env, seed and test commands (update it as you go)

**2.2 Shared package**

- [x] Constants: age stages and their minimum ages, order statuses and the allowed next-status map, page size, limits, upload limits
- [x] Zod schemas for every request in PRD section 7 (start with auth, products query, then add as each phase needs)
- [x] Money helper: paise to rupee display (Indian grouping, for example ₹1,299), rupees to paise
- [x] Shared types inferred from the schemas

**2.3 API skeleton**

- [x] Env validation at startup with Zod (fail fast with a clear message); in development each app's config module reads the root `.env` (Next.js through `loadEnvConfig` from `@next/env`), in production the host settings
- [x] Mongoose connection; share the one connection with Better Auth
- [x] `app.ts` and `server.ts` split so tests can build the app without listening
- [x] Middleware: request id, pino logging (redacting passwords, cookies, addresses), helmet, CORS limited to the web address, `trust proxy`, JSON body size limit
- [x] Validation middleware using the shared Zod schemas
- [x] One error handler and the `{ data, meta }` / `{ error }` response helpers
- [x] 404 handler for unknown routes
- [x] `GET /api/health` (service and database status)
- [x] Graceful shutdown (close server and database)
- [x] A test that fails when a name in `.env.example` is missing from the settings schema, or the reverse

**2.4 Database**

- [ ] A repository (interface and Mongo version) per module, and `runInTransaction` built on the driver's retrying transaction helper with a time limit (a write conflict between two buyers is retried, so everything inside is safe to run again) (only `categories` and `products` now, for the seed; each feature phase adds its own repository. `runInTransaction` is done and tested.)
- [x] Ports, fakes, contract tests and `composition.ts` for payments, storage, sign-in, logging and error reporting
- [x] Mongoose models for `payments`, `webhookEvents`,
  categories, products, carts, addresses, orders, reviews and a `counters` collection, matching PRD section 6
- [x] Mongoose validation mirrors Zod: price above 0, stock 0 or more, boxAge 1 to 12 with minAge derived as 3/5/8/12, 1 to 6 images, min not above max for players and play time, 6-digit PIN
- [x] Indexes: unique user email; unique category name; unique product slug; product filter indexes (category, minAge, players, price, archived; no search index in version 1, `docs/DATA-MODEL.md` section 5); unique one cart per user; unique order number; unique `(userId, idempotencyKey)`; orders by `userId` and `createdAt`; the four review indexes in `docs/DATA-MODEL.md` §5
- [x] Order number counter helper
- [x] Timestamp plugin, shared date formatter with time zone, migration runner

**2.5 Auth**

- [x] **Spike first (eng review A8):** with Better Auth on the shared Mongoose connection, sign up a user and record the type of its id (ObjectId or text); ban and unban and record the field names; run a transaction on the shared client; check the exact auth routes in `docs/API.md` §2. Fix `docs/DATA-MODEL.md` before building on the result
- [x] Better Auth set up in Express with the admin plugin and the Mongo adapter, mounted at `/api/auth/*splat` before `express.json()`
- [x] `IdentityProvider` adapter with all 10 operations, a fake, and one contract suite both pass (Q47) (it has 11 with `createUser`, added for the seed)
- [x] Sign up with name, email, password (8 characters minimum). Role is always shopper and a role in the request is ignored (AUTH-1)
- [x] Duplicate email refused with a clear message
- [x] Log in and log out; wrong email or password returns one general error (AUTH-2)
- [x] Secure, HTTP-only, same-site cookies; sign-in lasts 7 days and renews with use; confirm they work through the Next.js `/api` forward (checked in a real browser through the `/api` forward)
- [x] Rate limit on sign-in
- [x] Middleware: `requireSession`, `requireRole('admin')`; a disabled user is refused everywhere, and is told the account is disabled only after a correct password
- [x] Next.js rewrite of `/api/*` to `API_URL`
- [x] Web: sign up page, log in page, log out, session-aware header, redirect rules for shopper-only and admin-only pages (the `requireUser` and `requireAdmin` helpers are written; the first shopper-only and admin-only pages arrive in Phases 4 and 5, so those two redirects are not yet used by a page)

**2.6 Seed**

- [x] `scripts/seed.ts`: one admin (credentials from env, never hard-coded), 4 categories, the 33 products from `seed/products.json`, uploading the files in `seed/images/`; no reviews (the admin and demo shopper credentials come from env or are generated)
- [x] Seed is safe to re-run (upserts, no duplicates) and refuses to run against production unless forced
- [ ] Add a small set of test users and orders for local use only (users done; orders wait for the order model's repository in Phase 5)

**2.7 First deploy** (not started: it needs your Render and Atlas accounts, docs/SETUP.md step 0.12. Everything above is built so that deploying is configuration only.) **Plan written 2026-12-18:** the step-by-step first release (seed production instead of copying the local database, R2, Sentry, webhook and sweep) is `docs/OPERATIONS.md` section 3a, with the choices as Q122 to Q130 in `DECISIONS.md` (entry 168); waiting for your answers.

- [x] `render.yaml` with one service for the web app and the API and the settings from the deployment section above (spec 008, entry 170; not yet tried on Render)
- [ ] Set environment variables on Render; keep secrets out of Git
- [ ] Deploy both apps early, even if nearly empty
- [ ] Confirm `/api/health` works through the web address
- [ ] Check that sign-in rate limits see the real visitor address, through the web address and directly to the API; set `trust proxy` to the exact number of proxies (eng review A5)
- [ ] Measure the first request through the `/api` rewrite when the service is asleep; Next.js reports a 30-second limit on external rewrites and Render takes about a minute to wake. Set the proxy timeout and the web server's API call timeout from the result, and record the numbers in `docs/OPERATIONS.md` §4 (eng review A7)

**2.8 Web foundation (design tokens and shared layout)**

- [x] Next.js 16 app in `apps/web` with TypeScript strict, Tailwind v4 and shadcn/ui; Baloo 2 and Figtree through `next/font`
- [x] `docs/DESIGN.md` tokens become the Tailwind theme and the shadcn/ui variables, in one place; a lint rule refuses literal colours and fonts outside it (done as a Vitest scan that fails on a literal colour or font and checks the token block against `docs/DESIGN.md`, rather than an ESLint rule)
- [x] Shared layout: header (search, cart count, account menu, mobile menu), footer as in `docs/SCREENS.md`, consent banner with "Cookie settings", View Transitions and the reduced-motion fallback. Page changes use a `template.tsx` rise animation (14px, 320ms) instead of View Transitions, decided in the design review.
- [ ] Base components from the Phase 1 previews: button (press-down, one yellow primary per view), input, select, textarea, form field, dialog, toast, skeleton, empty state, inline error with retry (done: button, input, label, form field, password field, dialog, toast, skeleton, empty state, inline error. Select and textarea wait for the phase whose form first needs them; the inline error's retry is used by the product list from Phase 3.)
- [x] Full-page error and 404 pages as in `docs/SCREENS.md`

**Done when (PRD):** login works through `/api` on Render, CI is green, seed runs, and a signed-up user is always a shopper.

---

## Phase 3. Browse and find (PRD milestone 2)

Requirements: CAT-1 to CAT-6, HOME-1, SEO-1, INFO-1 (and PRIV-1 for the footer link).

**Design check:** re-open the Phase 1 screens for home, list and product page; build the shared components (card, badges, pickers, pagination, skeletons) from the design system first.

**API**

- [x] `GET /categories`
- [x] `GET /products` with `q`, `age`, `playersMin`, `playersMax`, `category`, `priceMin`, `priceMax`, `page`; 12 per page, maximum page size enforced; archived products hidden (CAT-1)
- [x] Age rule: `minAge <= age`, ordered by closest minimum age first (PRD section 4)
- [x] Players rule: ranges overlap, meaning `product.minPlayers <= playersMax` and `product.maxPlayers >= playersMin`
- [x] Search: case-insensitive partial match on name; escape special characters and limit length (CAT-2)
- [x] Filters combine (AND) with each other and with search (CAT-3)
- [x] `meta` returns total, page and page count
- [x] `GET /products/:slug` returns the full product including stock and small-parts flag; archived returns 404 for the public (CAT-4)
- [x] Unit tests for age, players, price and search rules; integration tests for combined filters on seed data

**Web**

- [x] Home page with age and players pickers that go to the product list with the right query, then newest products and the how-it-works strip below them (HOME-1)
- [x] Product list page: grid, results count, loading skeleton, empty message, error with retry (CAT-1, CAT-2)
- [x] Out-of-stock label on cards (CAT-1)
- [x] Small-parts warning on cards and product page
- [x] Search box in the header, debounced, query held in the address
- [x] Filter panel for age, players, category and price; every filter held in the page address, shareable, back button works, "Clear all" (CAT-3)
- [x] Pagination keeps the filters
- [x] Product page with every field from CAT-4; add to cart button (visitor sees a login prompt); "Only N left" at 5 or fewer in stock (CAT-6) ("Add to cart" sends a visitor to log in and back. For a signed-in shopper it says the cart opens in the next update, because the cart is Phase 4; "already in cart" also waits for Phase 4. Reviews show "No reviews yet." until Phase 5.)
- [x] Category pages at `/category/:slug` with the same filters, from the `category` query (CAT-5)
- [x] Empty result after choosing an age and players: "We don't have a game for exactly this yet" and the closest games under two headings, never a blank page (`docs/SCREENS.md`, Q43)
- [x] Privacy, terms, shipping and returns, and contact pages from `docs/CONTENT.md`, linked from the footer together with "Cookie settings" (INFO-1, PRIV-1) (the business name, contact email, reply days and grievance officer are still the square-bracket blanks from `docs/CONTENT.md`; the pages mark them in yellow. They need your details before real sales.)
- [x] Everything in `docs/SEO.md` for home, list, category and product pages: metadata, canonical, structured data, sitemap, `robots.txt`, `noindex` on private pages (done: titles, descriptions, canonical, social tags with a 1200x630 brand picture, Product, BreadcrumbList, Organization and WebSite data, sitemap, robots.txt, noindex on sign up and log in. The Rich Results Test, Search Console and the redirect from other hosts are launch checks in Phase 6.)
- [x] About page

**Done when (PRD):** filters give correct results on seed data; age 8+ with 2 to 4 players shows only matching products; small-parts products show the warning.

---

## Phase 4. Buy (PRD milestone 3)

Requirements: CART-1, ADDR-1, CHK-1, CHK-2, ORD-1, ORD-2.

**Design check:** re-open cart, checkout, confirmation and order screens.

**Cart**

- [x] `GET /cart/count` returns the item count for the header
- [x] `GET /cart` returns lines with current price, stock, availability and a `problems` list (`PRICE_CHANGED`, `NOT_ENOUGH_STOCK`, `UNAVAILABLE`) when price or stock differs from `priceSeenMinor`
- [x] `PUT /cart/items/:productId` sets quantity (add and change); quantity 1 or more and never above stock; refuse archived products (409)
- [x] `DELETE /cart/items/:productId` and `DELETE /cart` (remove and clear)
- [x] Cart is stored in the database per user so it persists across devices (CART-1)
- [x] Web: add to cart from the product page (the list card only opens the product, see `DECISIONS.md` 100), cart page, quantity stepper, remove, clear with confirm, cart count in header
- [x] Cart review banner: changed price or stock is shown and must be accepted before checkout is enabled; unavailable lines block checkout
- [x] Small-parts warning on cart lines
- [x] Tests: quantity limit, archived product, price changed, cart belongs to its owner

**Addresses**

- [x] `GET`, `POST /addresses`; `PATCH`, `DELETE /addresses/:id`, all filtered by the signed-in user; another user's address returns 404 (ADDR-1)
- [x] Validation: name, 10-digit phone, line, city, state, 6-digit PIN
- [x] Web: address list, add and edit form, delete confirm; also usable inline in checkout
- [x] Tests: ownership, validation

**Checkout and orders**

- [x] `PaymentProvider` port, registry and fake provider that can answer `completed`, `requires_action` or `failed`, so the delayed path is tested before any real gateway
- [x] `GET /payment-providers` lists the providers that support the country and currency; `GET /payments/:id` (owner only) reports a payment that is still confirming
- [x] Webhook route with raw body, signature check and duplicate-event protection
- [x] Payment panel registry in the web app, and the "payment confirming" screen that follows a pending payment until it completes or fails
- [x] A refund that fails is left as `refund_pending` and retried by `bun run refunds:retry` (`apps/api/scripts/retry-refunds.ts`); wiring it to the daily job is Phase 6
- [x] `POST /orders` accepts the address id, the idempotency key and the fake payment choice; ignores any price sent by the browser
- [x] Failure path: payment failure creates no order, no stock change, cart kept (CHK-1)
- [x] `completeCheckout` in one transaction, safe to run twice: reduce stock only where `stock >= quantity`, copy product names, prices and address into the order, compute the total on the server, remove bought items from the cart, refund and return 409 if stock ran out (CHK-2)
- [x] Repeated click or retry with the same idempotency key returns the same order instead of making a new one; while the first payment is still pending it returns `202 processing` with the payment id and the web app opens the confirming screen (Q48); Pay is disabled while submitting
- [x] Rate limit on checkout
- [x] `GET /orders` (own orders, newest first, paginated) and `GET /orders/:id` (own only, 404 otherwise) (ORD-1)
- [x] `POST /orders/:id/cancel`: only while Placed; change status and restore stock in one transaction; second call changes nothing (ORD-2)
- [x] Web: checkout page with address choice, summary and payment panel; button disabled while submitting; stock conflict message that sends the shopper back to the cart
- [x] Web: confirmation page, order history, order detail with status timeline and cancel confirm
- [x] Tests: success, payment failure, stock conflict, double submit, cancel twice, cancel when not Placed, another user's order
- [x] **Concurrency test:** two buyers, one item in stock, exactly one order succeeds

**Done when (PRD):** an order reduces stock and appears in history; two buyers for the last item produce exactly one order.

---

## Phase 5. Manage (PRD milestone 4)

Requirements: ADM-1 to ADM-6, ACC-1, ACC-2, REV-1 to REV-3.

**Design check:** re-open every admin screen and the account page.

**Admin foundation**

- [x] Admin routes mounted under `/admin` with `requireSession` and `requireRole('admin')` on the whole router
- [x] Web admin layout that redirects non-admins, with the API check as the real protection
- [x] Reusable admin table, form and confirm components

**Products (ADM-1, ADM-2) and uploads**

- [x] `POST /admin/uploads` returns a short-lived signed URL; accept JPG, PNG or WebP only and up to 2 MB; R2 cannot enforce size on a signed upload, so the server checks the stored size and the first bytes when the product is saved and deletes a bad file (`docs/API.md` section 9); return the storage key
- [x] `GET`, `POST /admin/products`; `GET`, `PATCH /admin/products/:id`; slug generated from the name and kept unique
- [x] Web product form with direct image upload, preview, client and server validation, and alt text from the product name
- [x] New product appears on the store and in filters straight away (ADM-1)
- [x] `DELETE /admin/products/:id`: remove if it was never ordered, otherwise archive; the response says which happened (ADM-2)
- [x] `POST /admin/products/:id/restore` unarchives (ADM-2)
- [x] Archived products show in admin with an Archived label and a restore action
- [x] Admin products list: search by name or SKU, filters for category and archived (ADM-6)
- [x] Tests: create appears in list, filter works with the new product, delete vs archive, restore

**Categories (ADM-3)**

- [x] `GET`, `POST /admin/categories`; `PATCH`, `DELETE /admin/categories/:id`
- [x] Unique name and slug; delete returns 409 with a clear message while any product (including archived) uses it
- [x] Web categories screen
- [x] Tests: duplicate, rename updates the public list, delete refused when used

**Orders (ADM-4)**

- [x] `GET /admin/orders` (filter by status, "Load more" with a cursor, Q24), `GET /admin/orders/:id`
- [x] `PATCH /admin/orders/:id/status`: only the next status (Placed → Packed → Shipped → Delivered); Cancelled and Delivered are final; anything else returns 409
- [x] Web orders list and detail with one "move to next" button showing the next status name
- [x] Tests: each valid step, skipping a step, going backwards, moving a cancelled order

**Customers (ADM-5)**

- [x] `GET /admin/customers` (search by name or email, "Load more" with a cursor, through `IdentityProvider.listUsers`), `PATCH /admin/customers/:id` to disable or enable
- [x] Disabling signs the customer out everywhere (revoke sessions) and blocks login; an admin cannot disable themselves
- [x] Web customers screen with confirm dialogs
- [x] Tests: disabled user cannot log in or use an existing session, self-disable refused

**Reviews (REV-1 to REV-3)**

- [x] `reviews` module: model, repository and service; delivered-purchase check through `orders`
- [x] `GET /products/:slug/reviews`; `GET`, `PUT`, `DELETE /reviews/mine/:productId`, rate limited
- [x] `GET /admin/reviews`, `PATCH /admin/reviews/:id` with the version check
- [x] Rating totals on the product changed in the same transaction as the review's status
- [x] Web: reviews and your-review form on the product page, rating on cards, "Write a review" on delivered orders, admin queue
- [x] Rating structured data only when there is a published review (`docs/SEO.md`)
- [x] Tests: not delivered refused, one per product, edit and delete update totals, publish twice counts once, edited version refused

**Account (ACC-1)**

- [x] Edit name; change password (current password required, 8 characters minimum, other sessions signed out)
- [x] `POST /account/close`: confirm with password, apply the decision from Phase 0; in this order, one transaction removes reviews, cart and addresses and updates ratings, then `IdentityProvider.anonymise`, then sign out, so running it again finishes an interrupted close; orders are kept; the last admin is refused
- [x] Web account page with the three actions
- [x] Tests: closed account cannot log in, its orders still load for the admin

**Access control sweep**

- [x] A test that walks every `/admin` endpoint and confirms a signed-out user gets 401 and a shopper gets 403
- [x] A test that confirms a shopper cannot read or change another shopper's cart, addresses, orders or reviews

**Done when (PRD):** every admin and account action works; a new admin product appears on the store; a shopper is refused on every admin endpoint; only approved reviews of delivered purchases appear.

---

## Phase 6. Ship (PRD milestone 5)

**Quality**

- [ ] Check every screen on a phone and at tablet and desktop widths (open: an automated test checks 24 screens at 375, 768 and 1440 px for sideways scroll and passes (it found and fixed one bug); looking at each screen by eye at tablet width is not done)
- [ ] Every data screen has loading, empty and error states (PRD section 5) (open: loading skeletons added for the signed-in pages with a slow-start message; empty and error states exist on lists, cart, orders and admin lists; a screen-by-screen check is not done)
- [x] Error page, not-found page and success messages (toasts) in place (error page, global error page, not-found page and toasts exist; the error pages now report to Sentry)
- [ ] Accessibility pass: keyboard through the whole buying flow and admin forms, labelled fields, visible focus, contrast, image alt text, screen reader check on cart and checkout (open: an automated test checks titles, one h1, alt text, names on buttons, links and fields on 22 screens, and visible focus; walking the buying flow by keyboard and a screen reader on cart and checkout is still to do)
- [ ] Images are resized and lazy loaded; product list and product API requests are under 500 ms on warm services (open: needs the live site)
- [ ] Check the live site against `docs/SEO.md` (metadata, structured data, sitemap) and `docs/QUALITY.md` (performance budget, accessibility); favicon and social image

**Security and operations**

- [x] Review the "Things to take care of" table below line by line against the code (done in `DECISIONS.md` 126; the Render address check is live-only)
- [x] Dependency audit clean, or each exception noted (`bun audit`: no vulnerabilities)
- [x] Confirm no secrets in Git or in browser code; rotate any secret that was ever committed (no key patterns in tracked files or history, `.env` never committed, browser code has only public ids)
- [ ] Confirm cookies are secure and HTTP-only, and rate limits see real visitor addresses behind Render (open: set in code (HTTP-only, SameSite Lax, Secure in production); Secure and the real visitor address behind Render can only be seen on the live site)
- [x] Logs checked for leaked passwords, cookies and addresses (checked after a real e2e run; none found)
- [ ] Backups: a scheduled database export (the free Atlas tier has none) or a paid tier, and one restore tried (built and tested against a second local database; the real bucket and a restore on Atlas are done at the first deploy, so this stays open)
- [x] Sentry connected to web and API; one daily health check, no frequent uptime pings (`docs/OPERATIONS.md` §4, §6) (adapters built and tested; they start when the two addresses are set, which needs your Sentry account. The daily health check is in `.github/workflows/daily.yml` and starts when the repository variable `HEALTH_URL` is set)
- [x] Google Analytics and Clarity adapters, Accept or Decline banner (PRIV-1), private pages excluded, `age` and `q` removed, Clarity support asked to mask them (`docs/OPERATIONS.md` §7) (built and browser-tested; asking Clarity support to mask `age` and `q` is yours)
- [ ] Install the latest patched Next.js 16 release (a security release was due on 15 December 2026) and re-check before launch (16.5.2 installed; confirm it carries the 15 December fix at launch)
- [ ] Before real sales: two-step sign-in for admins, a paid database tier, written permission for the makers' pictures (PRD section 4, `docs/SECURITY.md`)
- [ ] Before real sales: remove the demo reviews in `seed/reviews.json` from the live database and the seed (they are invented; `DECISIONS.md` 130) (the "Customers say" summaries built on them go with them, spec 005)
- [ ] Before real sales: turn on billing for the Google project behind `GEMINI_API_KEY` (the free tier lets Google keep and read what is sent), add a spending alert, use a separate production key, and add the Gemini summary and the "AI-generated" label to the professional-check list (spec 005, Q85)
- [x] Before real sales: replace the public OpenStreetMap geocoder behind "Use my location" with a keyed or self-hosted one (its policy is for light use; `docs/OPERATIONS.md` §7b, Q62) (built: LocationIQ first, the public server second, spec 009; stays open until the owner adds `LOCATIONIQ_API_KEY` on Render and tries the button)
- [ ] Before real sales: a sign-in rate limit by email as well as by visitor (Q49, deferred from the eng review)
- [ ] Before the first real payment provider: a sweeper that asks the provider about payments left `pending` for over 15 minutes. A crash between a failed stock check and saving `refund_pending` would otherwise leave a charged shopper with no order and no record (eng review, Failure modes; Q50)
- [x] Note the free-plan sleep behaviour in the README and in a small first-load message if the site takes long to wake

**Tests**

- [x] Playwright test: sign up, filter by age and players, add to cart, add an address, pay, check stock dropped and the order is in history
- [x] Playwright test: admin adds a product with an image and it appears on the store
- [x] Playwright test: payment failure keeps the cart
- [x] Playwright test: order delivered, shopper reviews, admin publishes, the review and rating appear
- [ ] Run every Definition of done check from the PRD (section 11) against the live site, ticking each one:
  - [ ] Every requirement in PRD section 3 passes its acceptance check
  - [ ] Age 8+ and 2 to 4 players shows only matching products
  - [ ] A choice of age and players with no match shows the closest games, not a blank page
  - [ ] Small-parts products show the warning (card, product page, cart)
  - [ ] Two buyers for the last item produce exactly one order
  - [ ] A shopper is refused on every admin endpoint
  - [ ] A new admin product appears on the store
  - [ ] Automated tests pass and the engineering checklist below is complete

**Release**

- [ ] Production environment variables set on Render, production Atlas database, production bucket
- [ ] Run the seed against production once, then change the admin password
- [ ] Deploy only after checks pass, then smoke test (`docs/OPERATIONS.md` §3)
- [ ] Smoke test the live site: sign up, buy, admin ships the order
- [ ] Write down the rollback steps and test one rollback
- [ ] Tag the release (`v1.0.0`)

**Done when (PRD):** every Definition of done item passes on the live site.

---

## Follow-up specs (after the first build)

Written from `docs/specs/_TEMPLATE.md`, built only after the spec is agreed.

- [x] `docs/specs/001-roles-and-private-pages.md` (roles, team access and private pages): a `manager` role next to `admin`, one permission map, every admin page and route guarded by its own permission, a Team screen for admins, a record of role changes, a command for the first admin, and tests that walk every page and endpoint as visitor, shopper, manager and admin. Status: verified.
- [x] `docs/specs/002-use-my-location.md` (use my location): a button on the address form that fills city, state and PIN code from the browser's location, through a `Geocoder` port in the API with an OpenStreetMap adapter, limits, a privacy line and a `Permissions-Policy` header. Status: built, verified.
- [x] `docs/specs/003-bundle-deal.md` (bundle deal): any 2 board games get 10% off automatically, shown in the cart. Cart prompt with progress and suggestions matched by age and players, offer line on the product and category pages, a Subtotal, Bundle deal and Total at checkout and on orders, the deal copied onto the payment and the order, and a check that the total charged equals the total shown. Status: built and verified 2026-12-17.
- [x] `docs/specs/004-gift-wrap-and-message.md` (gift wrap ₹49 and a message of up to 150 characters at checkout): unticked checkbox, three styles chosen from eleven free-licence example photos with a "See examples" dialog, live card preview, priced and checked on the server, copied onto the payment and order and shown on the order, confirmation and (boxed) the admin order. Status: built and verified.
- [x] `docs/specs/005-ai-review-summary.md` (reviews, ratings and an AI "Customers say" summary): reviews, ratings, average and count already exist, so this adds a summary for products with 3 or more reviews with words: 2 to 3 sentences and up to 4 tags from a closed list ("Fun: high", "Rules: confusing"), labelled "AI-generated from customer reviews". Gemini behind a new `ReviewSummarizer` port (adapter, fake, contract suite), written in the background and stored, so a page view never calls Google; shown only while every review it used is still published; Hide and Regenerate for the team. The AI service is swappable: `AI_PROVIDERS` lists writers in order (today `gemini`, with an optional `GEMINI_FALLBACK_MODEL`), a failed one hands over to the next, and a new service is one folder and one registry line. Status: **built and verified** (every check, 425 API, 213 web and 83 shared tests, 35 browser tests). **Still open: the live check.** Put `GEMINI_API_KEY` in `.env` yourself, then I make one real call to confirm the request and answer shape, which the Gemini adapter has only been built to the documents for.
- [x] `docs/specs/006-responsive-standard-and-audit.md` (responsive standard and a full audit): one written standard (layout by width only, phone under 768, tablet 768 to 1023, desktop 1024 and up, smallest 320 x 256, page capped at 1200 and centred, text in `rem`, 44px targets with a 24px floor, pinned things at most 25% of the screen, pictures sized for the screen), a test of every route at 7 sizes on every run and 16 sizes plus zoom widths on demand, a screen-by-screen audit read by eye, and fixes for what it finds (first: the cookie banner at 400% zoom, pictures about 3.6 MB on the first phone list page, `px` text sizes, a few small checkboxes and links). Status: **built and committed locally (DECISIONS 154).** Chrome, WebKit (3 tests need a retry), Pixel and iPhone profiles pass; Firefox could not start on this Mac and was not tested. Still to do by you: the real-phone checklist (iPhone and Android, in the spec), your Firefox check. To measure on the first deploy: free Render memory for the picture service.
- [ ] `docs/specs/007-razorpay-payments.md` (Razorpay payments, test mode first, branch `feature/razorpay`): Razorpay as one adapter behind the payment port; pop-up window, with the order made only from a signed webhook or our own check of Razorpay (never the browser alone), through the existing `completeCheckout`; the port gains `resume`, `check` and `verifyReturn`; refunds by Razorpay payment id for sold-out, cancelled and late payments; one open payment per shopper; stock reserved for 15 minutes while someone is paying; an admin Payments page with refunds and cancel-and-refund; a sweeper (also the item under Phase 6 payments) and a throttled check on status reads; new payment fields `providerPaymentRef`, `method` and refund fields; no new package; live keys refused until you switch them on. Status: **draft, confirmed (DECISIONS 159), being built on `feature/razorpay`.** Steps are in the spec. **Status 2026-12-18:** steps 1 to 10 built and committed on `feature/razorpay` (not pushed, not merged); unit, API, component and browser tests pass (Firefox not run here). Still open and the user's: the manual run with their test keys, the Content Security Policy decision, webhook and sweep set-up after the first deploy, then the merge.
- [ ] `docs/specs/008-one-service-deploy.md` (one Render service for the web app and the API, branch `feature/one-server`): `scripts/start.mjs` starts the API on an internal port, waits for its health, then starts the web app on Render's port, and stops both if either stops; `render.yaml` becomes one service; the Razorpay webhook and the sweep use the shop's address; `TRUST_PROXY_HOPS=2`. Status: **built and tested locally (DECISIONS 170, 171)**; the first deploy proves it on Render. Open: memory of both programs on the free 512 MB (Q133).
- [ ] `docs/specs/009-location-lookup-reliability.md` ("Use my location" on the live site, branch `fix/location-lookup`): log why a lookup fails (no position, no key), a keyed provider (LocationIQ) tried first and the public OpenStreetMap service second, credits. Status: **built and tested on `fix/location-lookup` (DECISIONS 174, Q134 confirmed)**; waiting for your free key in Render, then the button tried on phone and laptop.
- [ ] `docs/specs/010-real-payments-only-in-production.md` (real Razorpay only on the live site, branch `fix/production-payments`): the API refuses `fake` in production, live settings, webhook and sweep, live test-card and UPI test run. Status: **code built (DECISIONS 176, Q135 confirmed)**: the guard, its tests, the no-Simulate checkout test and the documents. Still the owner's: set `ENABLED_PAYMENT_PROVIDERS=razorpay` in Render (the new code will not start with `fake`), register the webhook, add `SWEEP_URL` and `INTERNAL_API_KEY` in GitHub, run the live test.

## Things to take care of

| Risk | What to do |
| --- | --- |
| Two people buy the last item | Reduce stock only if `stock >= quantity`, inside the order transaction; abort if nothing changed |
| Double click creates two orders | Disable the button and give each checkout a unique key with a unique index |
| Price tampering | Read prices from the database on the server; ignore prices sent by the browser |
| Shopper reaches admin actions | Check the role inside every Express admin route, not only in the web pages |
| Reading someone else's data | Filter cart, address and order queries by the signed-in user |
| Self-made admin | Never accept a role from a sign-up or profile form |
| Cancel clicked twice | Change status only if it is still Placed, and restore stock in the same transaction |
| Archived product in a cart | Mark it unavailable and block checkout |
| Money rounding | Store prices as whole paise, not decimals |
| Search input breaking queries | Escape it before using it in a pattern, and limit its length |
| Unsafe uploads | Allow images only, with a size limit |
| Password guessing | Turn on rate limiting for sign-in |
| Admin disables themselves | Refuse it in the API |
| Disabled user keeps a live session | Revoke sessions on disable and check the flag on every request |
| Rate limit sees the wrong address | Set `trust proxy` and test through Render |
| Transactions fail on a standalone database | Use Atlas or a local replica set, including in tests |

## Engineering checklist

Use this on every pull request and again before release.

**Code**

- [ ] TypeScript strict mode on, with no unexplained `any`
- [ ] Business rules live in API services, not in routes or components
- [ ] Lint, type check, tests and build run in CI and must pass
- [ ] A README explains setup, seeding and test commands

**Data**

- [ ] Required fields and limits enforced in both Zod and Mongoose
- [ ] Indexes for product filters, user orders and unique keys
- [ ] Lists are paginated, with a maximum page size
- [ ] Order and stock changes use one transaction
- [ ] Separate databases for development, testing and production

**Server and security**

- [ ] Every action checks sign-in, role and ownership, then validates input
- [ ] Errors give a clear message and never expose internals
- [ ] No secrets in Git or in browser code
- [ ] Secure cookies, HTTPS and security headers in production
- [ ] Dependency audit clean, or each exception noted

**Testing**

- [ ] Unit tests for age, player, price and stock rules
- [ ] Integration tests for checkout, cancel and safe delete
- [ ] A test with two buyers for one item: only one succeeds
- [ ] A test that a shopper is refused on every admin action

**Frontend**

- [ ] Works at phone width
- [ ] Forms have labels, keyboard access and visible errors
- [ ] Images have alt text and are resized
- [ ] Every data screen has loading, empty and error states

**Release and operations**

- [ ] Checks pass before deploy; smoke test after
- [ ] Errors are logged and monitored, without passwords or addresses
- [ ] Database backups set up and one restore tried
- [ ] A way to roll back to the last good deployment

---

## PRD coverage

Every PRD requirement and where it is planned. Use this to check nothing was missed.

| PRD ID | Where in this plan |
| --- | --- |
| AUTH-1, AUTH-2 | Phase 2.5 |
| ACC-1 | Phase 5, Account |
| CAT-1 to CAT-6 | Phase 3 (CAT-5 category pages, CAT-6 "Only N left") |
| HOME-1, SEO-1, INFO-1 | Phase 3 |
| CART-1 | Phase 4, Cart |
| ADDR-1 | Phase 4, Addresses |
| CHK-1, CHK-2 | Phase 4, Checkout and orders |
| ORD-1, ORD-2 | Phase 4, Checkout and orders |
| ADM-1, ADM-2 | Phase 5, Products and uploads |
| ADM-3 | Phase 5, Categories |
| ADM-4 | Phase 5, Orders |
| ADM-5 | Phase 5, Customers |
| ADM-6 | Phase 5, Products (and the filters on Orders and Customers) |
| ACC-2 | Phase 5, Account |
| REV-1 to REV-3 | Phase 5, Reviews |
| PRIV-1 | Phase 3 (footer link), Phase 6, Security and operations |
| OPS-1 | Phase 2.1 (CI, hooks), Phase 6 (release tag, health check, Sentry, analytics, performance budget) |
| Section 5 screens | Phase 1 (design), then built in Phases 3 to 5 |
| Section 6 data model | Phase 2.4 |
| Section 7 API | Phases 2 to 5, one block per area |
| Section 8 quality and security | Phase 2.3, Phase 6, Things to take care of |
| Section 10 milestones | Phases 2 to 6 |
| Section 11 definition of done | Phase 6, Tests |
| Section 12 risks | Phase 0 and Phase 6 |

## Out of scope for version 1

Real payments, password reset by email, email notifications, wishlists, coupons, returns, courier tracking and recommendations (PRD section 1). If a task above starts to need one of these, stop and add it to a version 2 list instead.

