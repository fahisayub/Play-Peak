# Play Peak setup: accounts and tools

**Status: draft for review, 2026-12-15.** Build plan step 0.12. Settings are named in `docs/OPERATIONS.md` §2; the sample file is `.env.example`.

## Ground rules

- **Secrets stay on your machine.** Passwords, keys and connection strings go into `.env` (ignored by Git) or the Render dashboard. Never paste them into chat, an issue, a commit or a screenshot. If one leaks, rotate it (`docs/SECURITY.md` §5).
- **Free plans only for version 1** (Q37). Each service below has a free plan; where a screen may ask for a card, it is said so.
- **Screens change.** The names below are from the vendors' documentation and may differ slightly. The goal of each step is in bold.
- Do the steps in order. Steps 1 to 3 unblock Phase 2; the rest are needed later and can wait until the phase that uses them.

## At a glance

| Step | Service | Needed by | Cost | You get |
| --- | --- | --- | --- | --- |
| 1 | GitHub repository | Now | Free | A public home for the code and documents |
| 2 | Local tools and database | Phase 2 | Free | Node, Bun and a local MongoDB |
| 3 | MongoDB Atlas | Phase 2 | Free | `MONGODB_URI` for production |
| 4 | Cloudflare R2 | Phase 4 | Free allowance | Three buckets and `S3_*` |
| 5 | Render | Phase 5 | Free | Hosting, connected to GitHub |
| 6 | Google Analytics and Clarity | Phase 5 | Free | Two measurement ids |
| 7 | Sentry | Phase 5 | Free | Two `DSN` values |
| 7a | Razorpay (test mode) | Payments (spec 007) | Free in test mode | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| 8 | Secrets you make yourself | Phase 2 | Free | Auth secret, internal key, admin login |
| 9 | Domain, brand, permissions | Before real sales | Varies | Decisions |

## 1. GitHub repository

**Goal: a public repository you can show on calls, with nothing private inside.**

The repository is `https://github.com/fahisayub/Play-Peak`. It is empty and public, on purpose (Q45), so the rules in `docs/RULES.md` §8 apply to every commit.

1. **Hide your email (do this before the first push).** Settings, Emails, turn on "Keep my email addresses private" and "Block command line pushes that expose my email". Your GitHub no-reply address is `32778039+fahisayub@users.noreply.github.com`.
2. **Commit history: done (2026-12-15).** The commits had a personal email as author. All 10 now use the no-reply address, with the same content and dates, and new commits use it too (set for this project only). Nothing had been pushed.
3. The local project already points at the repository as `origin`. Nothing has been pushed. I push `main` only when you say so.
4. Settings, Code security: turn on **secret scanning** and **push protection** (free on public repositories). Add Dependabot alerts.
5. After the first push (Phase 2, when checks exist): Settings, Branches, add a rule for `main` that requires a pull request and passing checks.
6. For the daily job (`.github/workflows/daily.yml`): Settings, Secrets and variables, Actions. Add the repository **variable** `HEALTH_URL` (the shop's address plus `/api/health`; the API is reached through the web app) and the **secrets** listed at the end of `.env.example` (`BACKUP_*`). Each step starts working as soon as its value exists; until then it is skipped. Then run the workflow once by hand (Actions, Daily, Run workflow) and try one restore (`docs/OPERATIONS.md` section 5).
7. No `LICENSE` file for now (Q46). Without one, others can read the code but not reuse it. If you later want it open to reuse, MIT is the usual simple choice.

Public repositories get unlimited Actions minutes for standard runners, so the checks and the daily backup job cost nothing.

## 2. Local tools and database

**Goal: the commands the project needs run on your machine.**

| Tool | Now | What to do |
| --- | --- | --- |
| Node.js | 22.20.0 | Install the current LTS from nodejs.org (24 or newer) before Phase 2. Version 22 is fine until then |
| Bun | 1.3.5 | Run `bun upgrade`. The gstack tools also want 1.4.2 or newer |
| Docker | 29.5.2 | Already installed |
| `mongosh` | Installed | Already installed |

**Local database.** Orders use transactions, and MongoDB allows those only on a replica set, so even a local database must be one. With Docker:

```sh
docker run -d --name playpeak-mongo -p 27017:27017 -v playpeak-mongo:/data/db mongo:8 --replSet rs0 --bind_ip_all
docker exec playpeak-mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

The `MONGODB_URI` in `.env.example` already matches it. Start it later with `docker start playpeak-mongo`. Tests use an in-memory replica set and need nothing from you.

## 3. MongoDB Atlas (production database)

**Goal: one free cluster, one app user, one read-only user for backups, and a connection string.**

1. Sign up at mongodb.com/atlas. Create an organisation and a project named **play-peak**.
2. Create a cluster and choose the **Free** plan. Cloud provider AWS, region **Singapore** (the same region you pick in Render, step 5, so the two are close). Name it `playpeak`. A project can hold one free cluster.
3. Database Access, add two users, each with a **long random password made of letters and digits only** (symbols must be escaped in the connection string):
   - `playpeak_app`: role "Read and write to any database", or better a custom role limited to the `playpeak` database.
   - `playpeak_backup`: role **Read any database** (read only).
4. Network Access: add **0.0.0.0/0** ("allow from anywhere"). Render's free plan and the daily backup job run from changing addresses, so a fixed list cannot work. The long passwords are the protection (`docs/OPERATIONS.md` §5).
5. Connect, Drivers: copy the connection string, put `playpeak_app` and its password in, and add the database name:
   `mongodb+srv://playpeak_app:<password>@<cluster>.mongodb.net/playpeak?retryWrites=true&w=majority`
6. Production setting: `MONGODB_URI`, set in Render later. The backup user's string becomes the GitHub secret `BACKUP_MONGODB_URI`. For your own machine, leave `.env` on the local string from step 2.

Free clusters are small, limited in operations per second and capped on data moved in a week, and Atlas may pause an idle one ([limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)). Fine for a demo shop; revisit before real sales.

## 4. Cloudflare R2 (images and backups)

**Goal: three buckets, one scoped key per use, and a browser rule so admin uploads work.**

R2 has a free allowance of 10 GB of storage a month, 1 million writes and 10 million reads, with no charge for data leaving ([pricing](https://developers.cloudflare.com/r2/pricing/)). Cloudflare may ask for a payment method before it lets you switch R2 on. Nothing is charged inside the allowance.

1. Sign up at cloudflare.com, then open R2 Object Storage in the dashboard and enable it.
2. Create three buckets (lower case, location hint Asia-Pacific if asked):

| Bucket | Public? | Used for |
| --- | --- | --- |
| `playpeak-images-dev` | Yes | Your machine |
| `playpeak-images` | Yes | Production product pictures |
| `playpeak-backups` | **No, never** | Encrypted database backups |

3. For both images buckets: Settings, Public access, enable the `r2.dev` address and copy it. This is the `S3_PUBLIC_URL`. Cloudflare presents `r2.dev` addresses as meant for testing and limits them, so before real sales connect a domain of your own to the production bucket.
4. For both images buckets: Settings, CORS policy, add a rule:
   - Allowed origins: `http://localhost:3000` for the dev bucket; your production web address for the other (add it when step 5 gives you one).
   - Allowed methods: `GET`, `HEAD`, `PUT`.
   - Allowed headers: `Content-Type`.
   - Max age: `3600`.
5. R2 overview, "Manage API tokens", Create API token. Make **three separate tokens**, each with "Object Read and Write" and limited to **one** bucket (dev, production, backups). Copy the Access Key ID and Secret Access Key at once; the secret is shown only one time.
6. Your account's S3 address is `https://<account id>.r2.cloudflarestorage.com` (the account id is on the R2 overview page).
7. Settings:

| Setting | Dev (`.env`) | Production (Render) | Backup job (GitHub) |
| --- | --- | --- | --- |
| Endpoint | `S3_ENDPOINT` | `S3_ENDPOINT` | `BACKUP_S3_ENDPOINT` |
| Bucket | `playpeak-images-dev` | `playpeak-images` | `playpeak-backups` |
| Keys | dev token | production token | backups token |
| Public address | `S3_PUBLIC_URL` (dev) | `S3_PUBLIC_URL` (production) | none |

## 5. Render

**Goal: Render can see the repository. No services yet; Phase 5 creates them.**

1. Sign up at render.com with your GitHub account.
2. Install the Render GitHub app and give it access to **only** the Play-Peak repository.
3. Note the region you will use: **Singapore**, matching Atlas. Check that it is offered on the free plan on the day.
4. Stop there. `render.yaml` in the repository creates **one** service that runs the web app and the API together (`node scripts/start.mjs`, spec 008) and lists the settings to fill in the dashboard (every line marked `sync: false`). It has not been tried yet, so expect to adjust it at the first deploy.

Remember the limits in `docs/OPERATIONS.md` §4: sleeping after 15 minutes, a shared 750-hour monthly pool, and no pings to keep it awake.

## 6. Google Analytics and Microsoft Clarity

**Goal: two ids, with the privacy settings the documents promise.**

**Google Analytics**
1. At analytics.google.com, create an account and a **Google Analytics 4** property named Play Peak. Reporting time zone **India**, currency **INR**.
2. Add a **Web** data stream. For the address, use the production web address; if you do not have one yet, use a placeholder and change it later (the id stays).
3. Copy the **Measurement ID**, which starts with `G-`. It is `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
4. Admin, Data collection: leave Google signals and advertising features **off**. Admin, Data retention: choose the longest period offered.

**Microsoft Clarity**
1. At clarity.microsoft.com, create a project named Play Peak with the production web address.
2. Copy the **Project ID** (a short string in the setup code). It is `NEXT_PUBLIC_CLARITY_PROJECT_ID`.
3. In the project's settings, set masking to **Strict**. Describe the site as for parents, not for children (`docs/OPERATIONS.md` §7).

On your own machine leave `NEXT_PUBLIC_ANALYTICS_PROVIDERS` empty. In production set it to `ga4,clarity` and add the two ids. Visitors see neither tool until they press Accept.

## 7. Sentry

**Goal: two projects, two DSN values, and no personal data in reports.**

1. At sentry.io, sign up for the free plan (one user, 5,000 errors a month; errors past that are dropped).
2. Create two projects: **playpeak-api** (platform Node.js or Express) and **playpeak-web** (platform Next.js).
3. Copy each project's **DSN**. The API one is `SENTRY_DSN`; the web one is `NEXT_PUBLIC_SENTRY_DSN`.
4. Organisation settings, Security and privacy: turn on the data scrubber and **do not store IP addresses**. Leave session replay and performance tracing off.
5. Alerts: send new-issue emails to the person named in `docs/OPERATIONS.md` §6. Decide who that is.

Leave both DSNs empty on your machine.

## 7a. Razorpay (test mode first)

**Goal: shoppers can pay in Razorpay's window with test money. No real money moves.**

1. Sign up at razorpay.com. Test mode needs no business papers.
2. Switch the dashboard to **Test mode** (top of the page). Account and settings, **API keys**, **Generate test key**. You get a key id (`rzp_test_…`) and a secret shown once.
3. Paste them into `.env` yourself, never into chat: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Make a webhook secret with `openssl rand -base64 32` and put it in `RAZORPAY_WEBHOOK_SECRET`. Set `ENABLED_PAYMENT_PROVIDERS=fake,razorpay` on your own machine (the order is the order shoppers see; keep `fake` for your own testing). On the live site it must be `razorpay` alone: the API refuses to start in production with `fake` in the list, alone or beside Razorpay. Leave `RAZORPAY_API_URL` empty and `ALLOW_LIVE_PAYMENTS=false`.
4. The webhook needs a public address, so register it after the first deploy, on the shop's address (`docs/OPERATIONS.md` §7d). On your own machine the browser and the status checks finish every payment without it.
5. For the 15-minute sweep, add the repository variable `SWEEP_URL` and the secret `INTERNAL_API_KEY` in GitHub (`docs/OPERATIONS.md` §7d).
6. Test with Razorpay's test cards and UPI ids (listed in their docs, Payments, Test mode). The app refuses `rzp_live_` keys while `ALLOW_LIVE_PAYMENTS` is not `true`.

**Go-live checklist (do not skip any):**
- [ ] Razorpay account activated (business details and bank account verified) and the payment methods you want switched on in the dashboard
- [ ] Live keys in Render's settings (never in `.env` on your machine), a live webhook with its own secret, then `ALLOW_LIVE_PAYMENTS=true`
- [ ] `ENABLED_PAYMENT_PROVIDERS=razorpay` in production (the API refuses to start with `fake` there, so this is checked for you; the live checkout shows no "Simulate" buttons)
- [ ] A Content Security Policy is in place that allows `https://checkout.razorpay.com` and `https://*.razorpay.com` (`docs/SECURITY.md` §9)
- [ ] One real, small UPI payment from an Android phone and one from an iPhone, then refunded from Admin, Payments: UPI app opening (Intent) does not exist in test mode, so this is the only way to check it
- [ ] The privacy page and `docs/CONTENT.md` §5 have been read by a professional (they now name Razorpay)

## 8. Secrets you make yourself

Run each once in a terminal and paste the result into `.env`. Make different values for production and keep those in a password manager.

| Setting | Command or choice |
| --- | --- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `INTERNAL_API_KEY` | `openssl rand -base64 32` (a different value) |
| `BACKUP_ENCRYPTION_KEY` | `openssl rand -base64 48`, and keep a copy offline: a backup cannot be opened without it |
| `GEOCODING_PROVIDERS` | A list in the order tried. On the live site use `locationiq,nominatim`; on your own computer `nominatim` (free, no account) is enough. `fake` is for tests only and is refused in production |
| `LOCATIONIQ_API_KEY` | At locationiq.com make a free account, then **Access Tokens** shows your token (free plan: 5,000 lookups a day). Paste it into `.env` and into Render yourself; never into chat. The API will not start with `locationiq` in the list and no key |
| `AI_PROVIDERS` | Leave as `gemini`. It is a list in the order tried (for example `gemini,otherservice` once another adapter exists). `fake` is for tests only and is refused in production |
| `GEMINI_API_KEY` | At aistudio.google.com, **Get API key**, then create a key (it makes a Google Cloud project for you). Paste it into `.env` yourself and never into chat. Leave it empty and the "Customers say" summary stays off. Free tier: Google may keep and read what is sent (published review text, no names) and sets daily limits; before real sales, turn on billing for that project so the text is not used, and keep a spending alert (spec 005, Q85). Use a different key for production, kept in Render's settings |
| `GEMINI_MODEL` | Leave as `gemini-3.5-flash-lite`. Change it only if Google retires that model |
| `GEMINI_FALLBACK_MODEL` | Optional. A second Gemini model that answers when the first cannot (quota used up, retired, blocked). Leave empty for none |
| `SEED_ADMIN_EMAIL` | An email you own. It becomes the first admin login. Add more team members later from Admin, Team |
| `SEED_ADMIN_PASSWORD` | A strong password, different from every other one |

## 9. Decisions, not accounts

- **Domain.** The live shop is at `https://playpeak.rehours.com` (a custom domain on the Render service). `SITE_URL` and `BETTER_AUTH_URL` must both be exactly that address, and the Razorpay webhook (`https://playpeak.rehours.com/api/v1/payments/webhooks/razorpay`) and the GitHub `SWEEP_URL` (`https://playpeak.rehours.com/api/v1/internal/payments/sweep`) use it too. Keep `SITE_INDEXABLE=false` until real sales. A new domain means: set both settings, add it to the R2 CORS rule and to the Analytics and Clarity streams, and change the webhook and `SWEEP_URL`.
- **Brand.** The wordmark and tagline "Every age has a new peak" are in `docs/DESIGN.md`. Say if you want a different logo; otherwise I draw the wordmark in Phase 1.
- **Makers' pictures.** The seed pictures belong to their makers. Before real sales, get written permission or take your own photos.

## Filling in `.env`

1. In the project folder: `cp .env.example .env`.
2. Fill the empty lines from the steps above. Leave `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` and `NEXT_PUBLIC_ANALYTICS_PROVIDERS` empty on your machine.
3. The backup settings go into the repository's Settings, Secrets and variables, Actions, not into this file.
4. Tell me when it is done. I will only check which names are filled, never read the values: `grep -E '^[A-Z_]+=.+' .env | cut -d= -f1`.
