# Play Peak operations

**Status: confirmed, 2026-12-15.** Build plan step 0.10.

## 1. Environments

| | Local | CI | Production |
| --- | --- | --- | --- |
| Database | Local replica set | In memory | Atlas |
| Images | Development bucket | Fake adapter | Public bucket |
| Payment | Fake (or Razorpay test mode) | Fake, or Razorpay test mode | Razorpay only: test mode until go-live, then live. `fake` is refused in production (spec 010) |
| Search engines | Off | Off | Off until real sales |
| Analytics and error monitoring | Off | Off | On |

There is no staging server in version 1.

## 2. Settings

| Name | App | Secret |
| --- | --- | --- |
| `MONGODB_URI` | API | Yes |
| `BETTER_AUTH_SECRET` | API | Yes |
| `BETTER_AUTH_URL` | API | No |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | API | Keys yes |
| `NODE_ENV`, `PORT` | API | No |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Seed only | Yes |
| `INTERNAL_API_KEY` | Both, server only | Yes |
| `API_URL` (needed at build; `http://127.0.0.1:4000` in the one service, never a public address), `SITE_URL`, `SITE_INDEXABLE`, `S3_PUBLIC_URL` (the same value as the API's; the one address Next.js may resize product pictures from, spec 006) | Web | No |
| `ENABLED_PAYMENT_PROVIDERS`, `TIME_ZONE`, `ALLOW_LIVE_PAYMENTS`, `RAZORPAY_API_URL` (empty for the real Razorpay; the test run points it at a stand-in) | API (`TIME_ZONE` both) | No |
| `RAZORPAY_KEY_ID` | API | No (it is public in the page) |
| `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | API | Yes |
| `GEOCODING_PROVIDERS` | API | No |
| `LOCATIONIQ_API_KEY` | API | Yes |
| `AI_PROVIDERS`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | API | No |
| `GEMINI_API_KEY` | API | Yes |
| `SENTRY_DSN` | API | No |
| `NEXT_PUBLIC_SENTRY_DSN` (needed at build) | Web | No |
| `NEXT_PUBLIC_ANALYTICS_PROVIDERS`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_CLARITY_PROJECT_ID` (needed at build) | Web | No |

Each app validates its settings at start and stops with the missing name. `.env.example` lists all: secrets are empty and safe local defaults are filled in. In development the settings live in one `.env` at the repository root (Q44); in production they are set in Render. The backup job's settings (`BACKUP_*`) are GitHub Actions secrets. `docs/SETUP.md` says where each value comes from. Leaving an analytics or Sentry setting empty switches that tool off; web settings take effect at the next build.

## 3. Deploy

1. Changes reach `main` through a pull request with green checks.
2. Render deploys only after checks pass.
3. Run any migration from a trusted machine **before** code that needs it. Migrations only add; removal comes a release later.
4. One service runs both programs (`node scripts/start.mjs`): it starts the API, waits for its health check, then starts the web app, so a release is always both together. The health check path `/api/health` goes through the web app to the API.
5. Smoke test: health, home, a product, log in, and a test order.

The free plan has no shell, so the seed and migrations run from a trusted machine with an explicit production flag.

**Roll back:** redeploy the previous version in Render (the free plan keeps the last two) or revert the commit. Data is not rolled back, which is why migrations only add.

## 3a. First production release (DECISIONS 168, Q122 to Q130)

**What moves.** The production database is filled by the **seed**, not by copying the local one: 4 categories, 33 products, their pictures uploaded to R2, and the admin from `SEED_ADMIN_*`. No shoppers, orders, payments, carts, sessions or demo reviews. The seed is safe to run again (same product, same picture keys, no copies).

**Keep the two kinds of settings apart.**

| File | Holds | Used by |
| --- | --- | --- |
| `.env` | This computer only: local database (`playpeak-mongo`), no `S3_*`, no Sentry, localhost addresses | `bun run dev`, tests |
| `.env.production` (git-ignored by `.env.*`) | The live Atlas address **with `/playpeak` at the end**, R2, Sentry, Razorpay test keys, `NODE_ENV=production` | Only the one-off seed in step 4 |
| Render dashboard | The same live values, typed in by the owner | The one service (spec 008) |

**Steps.** "You" means the owner; Claude never reads `.env` or `.env.production`.

| # | Who | Step | Check |
| --- | --- | --- | --- |
| 1 | You | Test locally (the stack runs on 3300 and 4300 against the local database; Razorpay test keys work, the webhook cannot reach a laptop so payments finish through the status check). | Your own checklist (SETUP §7a) |
| 2 | You | Atlas address: add the database name, `...mongodb.net/playpeak?...`. Create `.env.production`. Cloudflare: bucket public read, and a CORS rule that allows the shop's web address to `PUT` (signed uploads). | Claude checks only names and reachability |
| 3 | Claude | Dry check: load the live settings and list any missing or refused names (names only, nothing printed from values); connect to Atlas read-only and list collection counts; confirm the bucket answers. | No writes |
| 4 | Claude, on your word | Seed production: `NODE_ENV=production npx tsx --env-file=../../.env.production scripts/seed.ts --force --no-reviews` from `apps/api`. | Counts 4 and 33; one picture opens from `S3_PUBLIC_URL`; admin can log in |
| 5 | You | Render: create the one service from `render.yaml` and set the live values (the list is in that file; the values marked `sync: false` are yours). Differences from the local file: `NODE_ENV=production`, `TRUST_PROXY_HOPS=2`, the https addresses for `BETTER_AUTH_URL`, `API_URL` and `SITE_URL`, `ENABLED_PAYMENT_PROVIDERS=razorpay` (not `fake`), `ALLOW_LIVE_PAYMENTS=false`, `SITE_INDEXABLE=false`, `S3_PUBLIC_URL`, `SENTRY_DSN` (the API) and `NEXT_PUBLIC_SENTRY_DSN` (the web app, read at build), all on the one service. The API will not start until `RAZORPAY_WEBHOOK_SECRET` has a value: use a temporary random string, replaced in step 8. | Render shows both services live |
| 6 | Claude, on your word | Push `feature/razorpay` so the checks run (no deploy comes from a branch). | CI green |
| 7 | Claude, when you say merge | Merge to `main`; Render builds and starts the one service. Smoke test (§3): health through the web address, home, a product with its picture, log in, a test-card order, the admin Payments page. | Sentry gets one deliberate test error |
| 8 | You | Razorpay dashboard: register the webhook at `https://<shop address>/api/v1/payments/webhooks/razorpay` with the events in §7d, using a secret you make (§7d), and put that same secret in Render (replaces the temporary one). GitHub: variable `SWEEP_URL` and secret `INTERNAL_API_KEY` (copy the generated value from Render's environment page). Sentry: an e-mail alert for new issues. Change the admin password. | A test payment completes by webhook |

**Later, as separate tasks:** the Content Security Policy (SECURITY launch check), the encrypted backup (`BACKUP_*` secrets and one restore tried), analytics ids, readable Sentry stack traces (source maps), the live Razorpay switch (SETUP §7a), and removing the `fake` payment and geocoding choices from production.

**Rollback of this release.** Seeding only adds, so a bad seed is fixed by dropping the `playpeak` database in Atlas and running it again; the `test` database is never used. A bad deploy is rolled back in Render as above.

## 4. Free plan limits

- Services sleep after 15 minutes without traffic and take about a minute to wake.
- All free services share 750 hours a month, then are suspended. One service for both programs (spec 008) stays awake all month; two would not.
- Both programs share the free plan's 512 MB of memory. Measure it after the first deploy (Render's Metrics); if it runs out, move to the smallest paid instance (one line in `render.yaml`, DECISIONS Q133).
- **Do not add a monitor that pings every few minutes.** It would use up the hours.
- No persistent disk.
- Version 1 runs on the free plans; upgrade if needed (Q37). Render says not to use free instances for production ([Render free plan docs](https://render.com/docs/free)), so look at this again before real sales.
- The uptime check in OPS-1 is one health check a day, run by the backup job.

## 5. Backups

- A daily scheduled GitHub Actions job exports the database, **encrypts** it, and stores it in a **private** bucket, separate from product images.
- Keep 7 daily and 4 weekly copies. A failed run sends an email.
- The job uses a read-only database user. It runs from changing addresses, so Atlas must allow any address; use long random passwords.
- **GitHub switches scheduled workflows off in a public repository after 60 days with no repository activity** ([GitHub docs](https://docs.github.com/en/enterprise-server@3.16/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)), with no warning email. That would stop the backup, the daily health check, the refund retry and the visit that keeps the free Atlas cluster from pausing after 30 days. Once a month, open the Actions tab and run `gh workflow enable` if the job is off. Not confirmed: whether a commit alone resets the 60 days.
- Restore into an empty database before launch, then every three months: `RESTORE_MONGODB_URI=<empty database> bun run --cwd apps/api restore -- latest`. It refuses a database that already has data and says plainly if the key is wrong or the file was changed.
- The workflow is `.github/workflows/daily.yml`. The health check runs when the repository variable `HEALTH_URL` is set (the API's `/api/health` address); the backup runs when the `BACKUP_*` secrets are set. The backup format is our own (gzipped Extended JSON lines, AES-256-GCM), not `mongodump` (`DECISIONS.md` 122).
- Images are not in the export. Keep the originals.

## 6. Logs, errors and alerts

- Structured logs with a request id passed from web to API. No passwords, cookies, addresses, phone numbers or emails.
- Errors go to Sentry's free plan through the `ErrorReporter` port, from web and API (Q36). The free plan is for one user and 5,000 errors a month; errors past that are dropped.
- Send errors only: no session replay or tracing, and no request bodies, cookies, headers, emails or visitor addresses.
- Watch: errors, failed payments, `refund_pending` payments, rate limit hits, database size and failed backups.
- Name the person who receives alerts.
- Name the person who checks reviews, and aim to decide each within 2 days.
- A payment stuck in `refund_pending` is retried by the payment sweep (below), and by an admin from Admin, Payments, **Try the refund again**.

## 7. Analytics (Q35)

**Tools:** Google Analytics for visits and the shopping funnel, Microsoft Clarity for recordings and heatmaps. Both are free. Nothing is stored in our database.

**Events:** `search`, `filter`, `product_view`, `add_to_cart`, `deal_prompt_shown`, `deal_suggestion_added` and `deal_applied_at_checkout` (each carries only the deal's id or a product's address name, spec 003), `checkout_start`, `order_placed`. Feature code calls `track(event, details)` in our own `Analytics` port; each adapter translates to its tool's names.

**Plug and play:** `NEXT_PUBLIC_ANALYTICS_PROVIDERS` lists what is on, for example `ga4,clarity`. To add a tool, write one adapter and register it. To remove one, delete its folder, its registry line and its settings.

**Privacy rules**
- No user id, name, email, phone, address, order number, search text or review words are sent. Clarity's strict masking covers the review form and published reviews.
- The age filter is sent only as an age stage, such as Trail. `age` and `q` are removed from page addresses before Google Analytics gets them.
- Clarity runs only on home, list, category, product, cart and information pages, with strict masking. Never on sign-in, checkout, account, order or admin pages.
- Neither runs on admin pages. Record ids are removed from account and order addresses before Google Analytics gets them.
- **Consent (PRIV-1):** a small banner with Accept and Decline. Neither tool loads before Accept. The choice is kept in the browser, and "Cookie settings" in the footer reopens the banner. Declining after accepting removes the tools' cookies and reloads the page.
- Clarity must not be used on sites aimed at under-18s ([Clarity setup](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-setup)). Play Peak is aimed at parents; keep the wording that way.

**Limits:** visitors who decline or block trackers are not counted, so take order and revenue totals from the database.

## 7a. People and roles

- **First admin:** the seed makes one from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` when that email has no account. It never changes an account that already exists.
- **More team members:** an admin opens Admin, Team, types the email of an account the person made themselves, and picks Manager or Admin. A manager runs the shop but cannot disable customers or manage the team. Each change is recorded under "Recent changes".
- **Recover access** (for example the only admin lost their login, or you need to make yourself admin): from the project folder run `bun run role:set -- <email> admin`. When it runs against the live database it runs with `NODE_ENV=production`, which refuses `ENABLED_PAYMENT_PROVIDERS` containing `fake`: put `ENABLED_PAYMENT_PROVIDERS=razorpay` on the command line for that one run (`ENABLED_PAYMENT_PROVIDERS=razorpay NODE_ENV=production ...`) or in the file you point it at, not in your everyday `.env`. The person must already have an account. The command follows the same rules as the screen (a role is never taken from the last admin) and records the change.
- A role change applies on the person's next request. A demoted manager is refused at once, and the Admin link disappears after a refresh.

## 7c. The review summary ("Customers say")

- Written by the services named in `AI_PROVIDERS`, in order. Today that is `gemini` (Google, Interactions API) with `GEMINI_MODEL` and, if set, `GEMINI_FALLBACK_MODEL`; if one cannot answer, the next does. With no `GEMINI_API_KEY` nothing is written and the shop looks as before.
- **If a model is retired or the key stops working:** shoppers notice nothing (the last good summary stays while its reviews are published). The team sees "Last try failed" in Admin, Reviews, and Sentry gets a report for a wrong key, a retired model or an answer the shop cannot read. Fix by changing `GEMINI_MODEL` (or adding a fallback model) and redeploying.
- **Limits:** one attempt per game per 10 minutes, 100 attempts a day in total (a fixed number in the code). Google's own free limits are per project and shown in AI Studio; a "quota used up" answer is handled like any failure.
- **To add another AI service:** a folder under `apps/api/src/platform/ai/providers/<name>/` that passes `summarizer.contract.ts`, one line in the registry in `summarizer.choice.ts`, and its name in the `AI_PROVIDERS` setting. Reviews code does not change.
- **Before real sales:** turn on billing for the Google project (the free tier lets Google keep and read what is sent), add a spending alert, and use a separate production key. `AI_PROVIDERS=fake` is refused in production.

## 7b. The location lookup ("Use my location")

- It asks the services listed in `GEOCODING_PROVIDERS`, in that order, through the `Geocoder` port. On the live site that is `locationiq,nominatim`: LocationIQ first (free key, 5,000 lookups a day, 2 a second, credit shown under the button), then OpenStreetMap's public Nominatim server if LocationIQ cannot answer. Nominatim's [usage policy](https://operations.osmfoundation.org/policies/nominatim/) allows one call a second for the whole shop, requires a User-Agent that names the app (ours is `PlayPeak/1.0 (+<site address>)`), asks for caching and credit, and may block heavy use; our adapter keeps to that. Answers are remembered for a day per spot.
- **When a lookup fails, the log says why.** Each failure is one line, `Location lookup failed`, with `provider` (`locationiq` or `nominatim`) and `reason` (for example `LocationIQ said 429.`, `LocationIQ said 401.` for a wrong key, `The map service timed out.`). It never holds the position, the key or the address. If the shopper's lookup reached no service at all, both providers appear. Search the Render logs for `Location lookup failed`.
- A busy moment or both services failing shows shoppers "Location lookup isn't available right now" and they type their city and PIN code. Nothing else is affected. A daily-limit stop (`said 429`) clears at midnight UTC or by moving to a paid LocationIQ plan.
- **Adding another service** (for example a Nominatim you host): add `providers/<name>/` that passes `geocoder.contract.ts`, add its name to the list in `config/settings.ts` and a line in `geocoder.choice.ts`, and set its key as a host secret. The credit under the button names LocationIQ, so change it if LocationIQ is removed.
- `GEOCODING_PROVIDERS` containing `fake` invents addresses for development and tests. The API refuses to start with it in production.
- A person's position is never stored or logged. Do not add it to a log line while debugging.

## 7d. Payments (Razorpay, spec 007)
- **Sweep.** `.github/workflows/sweep-payments.yml` runs every 15 minutes and calls `POST /api/v1/internal/payments/sweep` with the internal key. It asks Razorpay about payments nobody told us the result of, closes ones unpaid for 24 hours and retries owed refunds. It does nothing until the repository variable `SWEEP_URL` (the full address of that endpoint on the shop's address, `https://<shop address>/api/v1/internal/payments/sweep`) and the secret `INTERNAL_API_KEY` (the same value as the one in Render) are set in GitHub, Settings, Secrets and variables, Actions. GitHub pauses schedules in a public repository after 60 days without activity: push or run it by hand to wake it. It is a backstop; the webhook and the shopper's own status reads do the main work.
- **Webhook.** In Razorpay, Account and settings, Webhooks: add `https://<shop address>/api/v1/payments/webhooks/razorpay` (the API is not public; the web app forwards `/api/*` to it and passes the signed body on unchanged, checked in spec 008), the events `payment.captured`, `payment.authorized`, `order.paid`, `refund.processed` and `refund.failed` (`payment.failed` is not needed: one failed attempt does not end a Razorpay order, so the shopper may try again in the same window), and a secret you make (`openssl rand -base64 32`) which is also `RAZORPAY_WEBHOOK_SECRET`. Test and live have separate webhooks and secrets. To replay an event, use Razorpay's dashboard (Webhooks, the event, Retry).
- **Watching.** Admin, Payments shows every payment and a count of refunds due. Anything `Waiting` for over 30 minutes, or any `Refund due`, needs a look: open it, use **Check with the provider now**, and for a refund **Try the refund again** (admins).
- **Refund states.** `refund_pending` = money owed and being retried; `refunded` = Razorpay paid it out (5 to 7 working days to reach the shopper). A refund made outside the shop in Razorpay's dashboard is noted on the timeline and reported, never doubled.
- **Rotating keys.** Make new keys in Razorpay, set them in Render, redeploy, then delete the old ones. Payments waiting during the swap are finished by the sweep.

## 8. When something breaks

| Symptom | First step |
| --- | --- |
| Site slow on first visit | Expected while asleep |
| Site suspended | Check free hours used |
| Health reports database down | Atlas status, connection limit, paused cluster |
| Orders missing after payment | Admin, Payments: find the payment, **Check with the provider now**; then webhook delivery in Razorpay's dashboard and the sweep's last run in GitHub Actions; replay |
| Shopper says they were charged and have no order | Search Admin, Payments by their email: a payment `Waiting` or `Refund due` explains it; check it and the sweep or refund finishes it |
| Bad release | Roll back (§3) |
| Leaked secret | Rotate, end sessions, follow `docs/SECURITY.md` §5 |
