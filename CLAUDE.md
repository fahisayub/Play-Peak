# Play Peak

Online toy and board game store: parents shop by a child's age and the number of players. Built, and live at **https://playpeak.rehours.com** (one Render service, free plan, so it sleeps after 15 quiet minutes). It is a demo shop: nothing is shipped, and **Razorpay runs in test mode** (`rzp_test_` keys, `ALLOW_LIVE_PAYMENTS=false`, test cards and UPI ids only, no real money). Real money needs the go-live list in `docs/SETUP.md` section 7a. Changes still start from a spec.

The repository root keeps only `README.md`, `CLAUDE.md`, `DECISIONS.md` and `Build plan.md` as documents, plus the `logs/` folder of session transcripts. Every other document, including the specs, is in `docs/`. If you move or rename a document, update every reference to it (search for the old name, code comments and config included) and add a `DECISIONS.md` entry.

## Read before working

Read the files the task touches. `docs/PRD.md` wins over the others on what the product does.

| File | Open it when |
| --- | --- |
| `docs/PRD.md` | What the product does; any scope question |
| `docs/RULES.md` | Before any change: spec first, size limits, layers, vendor adapters, what never gets committed |
| `docs/ARCHITECTURE.md` | Before writing or reviewing code: layers, ports and adapters, modules |
| `docs/DESIGN.md` | Any visual or UI work: tokens, patterns, responsive standard |
| `docs/SCREENS.md` | What each screen shows and says |
| `docs/API.md` | Adding or changing an endpoint |
| `docs/DATA-MODEL.md` | Adding or changing a collection, field or index |
| `docs/SECURITY.md` | Auth, roles, personal data, threats, the privacy page |
| `docs/QUALITY.md` | Accessibility and performance limits every screen must meet |
| `docs/SEO.md`, `docs/CONTENT.md` | Metadata and sitemap; the shop's wording and tone |
| `docs/TEST-PLAN.md` | What must be tested, and at which level |
| `docs/product-spec.md`, `docs/ENGINEERING-REPORT.md` | The 33 seed products; the research behind `docs/RULES.md` |
| `docs/SETUP.md` | Accounts, tools, and where each setting comes from |
| `docs/OPERATIONS.md` | Settings table, deploy, backups, logs, runbooks (location lookup, payments, roles) |
| `docs/specs/` | One spec per feature (`001` to `010`); new ones start from `_TEMPLATE.md` |
| `Build plan.md` | What is done and what to do next |
| `DECISIONS.md` | Why things are the way they are; open questions waiting for the owner |

## Layout

| Path | What is there |
| --- | --- |
| `apps/web` | Next.js 16 and React 19. `src/app` routes, `src/features/<name>` screens and requests, `src/components`, `src/lib` |
| `apps/api` | Express 5, Mongoose, Better Auth. `src/modules/<name>` business code, `src/platform/<port>` vendor ports, `src/composition-*.ts` wiring, `src/config/settings.ts` the settings schema, `src/seed`, `src/backup` |
| `apps/e2e` | Playwright browser tests with their own database and ports |
| `packages/shared` | Zod schemas, money, dates, permissions and constants used by both apps |
| `scripts/` | `start.mjs` and `supervisor.mjs`: the one start command that runs both programs; `export-sessions.mjs`: writes `logs/` |
| `logs/` | Readable, redacted transcripts of the Claude Code sessions, one file per day. Made by `bun run logs:export`; never edited by hand, never holds a secret (`logs/README.md`) |
| `seed/` | The product list. Pictures live in `seed/images/` and are never committed |
| `.github/workflows` | `ci.yml` (every PR and push to `main`), `daily.yml` (checks the live site and backs up the database), `sweep-payments.yml` (every 15 minutes) |

## Commands

| Command | What it does |
| --- | --- |
| `bun run check` | Prettier, ESLint, typecheck, dependency boundaries, unused code and all tests. Run it before every commit |
| `bun run dev` | Web on 3000 and API on 4000 |
| `bun run test` / `bun run e2e` | Unit and integration tests / browser tests (`--project=chrome` runs one engine) |
| `bun run logs:export` | Rewrites `logs/` from the saved Claude Code sessions; stops without writing if its leak scan finds anything |
| `bun run seed` / `bun run role:set -- <email> <admin\|manager\|shopper>` | Fill the database / change a role (the person must have signed up) |
| `bun run build` / `bun run start` | Build both apps / run both together, as the live service does |

## How the code is built

- **Layers in the API:** route, controller, service, repository, model. A module is used only through its `index.ts`. ESLint and dependency-cruiser enforce this, plus 250 lines per file, 50 per function, complexity 10, depth 3 and at most 3 parameters.
- **Vendors sit behind ports** in `apps/api/src/platform/<port>/providers/<name>/`: payments (Razorpay, and a test `fake`), images (S3 or R2), geocoding (LocationIQ, then OpenStreetMap Nominatim, with fallback), AI summaries (Gemini), errors (Sentry) and logging. Each port has one contract test suite. A new vendor is a new folder, one line in the port's `*.choice.ts` and a setting.
- **One service in production:** `scripts/start.mjs` runs the API (on the internal port from `API_URL`, never public) and the web app. The web app forwards `/api/*` to the API, so the browser only ever talks to one address. The API trusts exactly one origin, `BETTER_AUTH_URL`, which must equal the shop's address.
- **Settings** are validated at start by `apps/api/src/config/settings.ts`. `.env.example` must list exactly the API settings (a test checks it), and `docs/OPERATIONS.md` section 2 and `docs/SETUP.md` must match. List settings (`ENABLED_PAYMENT_PROVIDERS`, `GEOCODING_PROVIDERS`, `AI_PROVIDERS`) are tried in order.
- **Payments:** the API refuses to start in production if `fake` is in `ENABLED_PAYMENT_PROVIDERS`, alone or beside Razorpay. The webhook and the 15-minute sweep use the shop's address (`/api/v1/payments/webhooks/razorpay`, `/api/v1/internal/payments/sweep`).
- **Deploy:** Render builds from `main` (blueprint `render.yaml`) once the GitHub checks pass, so merging to `main` deploys. Health check: `/api/health`.

## Rules

- Every change follows `docs/RULES.md`. No feature code without an agreed spec; new features start from `docs/specs/_TEMPLATE.md`.
- Follow `docs/ARCHITECTURE.md` and `docs/DESIGN.md`. If a task needs something they forbid or do not cover, say so and agree the change before building it, then update the document.
- Add an entry to `DECISIONS.md` for every decision, new idea or project file change.
- When reviewing, flag code that does not match these documents.
- Update what a change affects in the same change: this file for layout, commands or architecture; `docs/ARCHITECTURE.md`, `docs/OPERATIONS.md`, `docs/SETUP.md`, `.env.example` and `render.yaml` for settings and deploy.

## Never

- Never read, print or paste `.env`. Check setting names only (for example `grep -E '^[A-Z][A-Z0-9_]*=.+' .env | cut -d= -f1`). The local `.env` can hold the live database, bucket, Sentry and Razorpay test keys, so for local runs override them on the command line (local MongoDB, empty `S3_*` and Sentry values, your own ports). Secrets never go into chat, commits, logs or docs.
- Never log or store a device position, a Razorpay payload, or card, UPI or phone data, and never put them in an error message.
- Never commit secrets, personal details (including the owner's email), database exports, `.env`, or the makers' pictures. Screenshots of our own pages are fine in `docs/images/` if no product picture is in them.
- Never push or merge without being asked. Commit locally.
- Never run a command against the live database without being asked. Commands that run with `NODE_ENV=production` (seed, `role:set`, backup) need `ENABLED_PAYMENT_PROVIDERS=razorpay` on the command line, because the local file says `fake`.
- Never stop a program you did not start.

## Working flow

Work one phase, and one document or feature, at a time.

1. Read the files above that the task touches.
2. Draft. Check facts about vendors and limits against current documentation.
3. Raise open points as numbered questions in `DECISIONS.md`, each with a recommendation.
4. When the user decides, mark it Confirmed and update **every** file it affects.
5. When a phase is done, commit it locally, then start the next phase without asking (standing instruction from the user, until they say stop). Each fix or feature gets its own branch from the latest `main`.
6. Stop at once when the user says stop. Ask only when blocked, for example by a step that needs the user's own accounts or `.env` values.
