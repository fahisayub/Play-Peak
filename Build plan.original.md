# Play Peak build plan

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
| Hosting | Render, two web services, free plan to start |

Use the current Node.js LTS release. Next.js has a [security release](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026) due on 15 December 2026, so upgrade once it is out.

```text
play-peak/
  apps/
    web/                 Next.js
      src/app/(store)/   list, product, cart, checkout, orders, account
      src/app/admin/     products, categories, orders, customers
    api/                 Express
      src/modules/
        products/        routes, controller, service, model
        categories/  cart/  addresses/  orders/  users/  uploads/
      src/auth/          Better Auth setup
      src/middleware/    session, role, validation, errors
      src/config/        env, database, storage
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

- Requests pass route, controller, service, then model. Business rules stay in services.
- Mount Better Auth at `/api/auth/*splat` before `express.json()`.
- One error handler and one response shape for every endpoint.
- Validate params, query and body with the shared Zod schemas.
- Use security headers (helmet), rate limits, request logging (pino), `/api/health` and graceful shutdown.

## Deployment on Render

| Setting | Web | API |
| --- | --- | --- |
| Root directory | Repository root | Repository root |
| Redeploy when these change | `apps/web`, `packages`, lockfile | `apps/api`, `packages`, lockfile |
| Environment | `API_URL` (needed at build time) | `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the web address), `S3_*` |

- Keep the root directory empty so both builds can reach `packages/shared`.
- On the [free plan](https://render.com/docs/free), the web app must call the API's public address, so the API has to protect itself.
- Free services sleep after 15 minutes and share 750 hours a month. Expect a slow first visit while both wake.
- Set Express `trust proxy` and check that rate limits see each visitor's address, not the Next.js server's.
- Upload images straight from the browser with a short-lived signed URL, and add a CORS rule on the bucket.

## Checklist

**1. Foundation**

- [ ] Set up Bun workspaces, linting, formatting and Git
- [ ] Create `web`, `api` and `shared`, run together with one command
- [ ] Connect Atlas, sharing one connection between Mongoose and Better Auth
- [ ] Validate environment settings at startup
- [ ] Write the schemas and unique indexes (email, category name, one cart line per user and product)
- [ ] Sign up, log in, log out, shopper and admin roles through the `/api` forward
- [ ] Seed script: admin, 4 categories, 32 products
- [ ] Deploy both empty apps to Render early

**2. Browse and find**

- [ ] Product list with pagination, loading and empty states
- [ ] Product page with age stage and small-parts warning
- [ ] Search and filters, held in the page address
- [ ] Unit tests for the age and player rules

**3. Buy**

- [ ] Cart add, change, remove and clear
- [ ] Address add, edit and delete
- [ ] Fake payment with a success and a failure option
- [ ] Order placement in one transaction
- [ ] Order history, order detail and cancel

**4. Manage**

- [ ] Admin products: add, edit, delete or archive, image upload
- [ ] Admin categories: add, rename, delete when empty
- [ ] Admin orders: list and move status
- [ ] Admin customers: list, disable, enable
- [ ] Account page: edit profile, change password, close account

**5. Ship**

- [ ] Check every screen on a phone
- [ ] Error page, not-found page and success messages
- [ ] Playwright test: sign up, filter, buy, check stock and history
- [ ] Run every "Done when" test from the product spec
- [ ] Deploy, set environment settings, seed, test the live site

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

- [ ] Preview deployment tested before production
- [ ] Errors are logged and monitored, without passwords or addresses
- [ ] Database backups set up and one restore tried
- [ ] A way to roll back to the last good deployment
