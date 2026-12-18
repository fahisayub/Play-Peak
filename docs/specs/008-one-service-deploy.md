# 008. One service for the web app and the API

Status: agreed (DECISIONS Q131, 2026-12-18: "I will be running both front and back in one server, with one command")

## Problem

`render.yaml` creates two free services, one for the API and one for the web app. The free plan shares 750 hours a month between services, so two services cannot both stay awake, each one sleeps and wakes on its own (a slow first visit twice), and the owner has two sets of settings to keep in step.

## Goal

One Render service runs both programs from one start command. The browser talks only to the shop's address; the API is not reachable from outside. Done when: one build command and one start command bring up both programs locally from a production build, a request to `/api/health` through the shop's address reaches the API, a signed webhook body arrives unchanged, and the rate limit sees the real visitor address.

## Users

The owner (deploys and operates). Shoppers and admins notice only one address and one wake-up.

## Scope

**In:**

- A launcher, `scripts/start.mjs`, that starts the API on an internal port, waits until `/api/health` answers, then starts the web app on the host's `PORT`, passes signals on, and stops everything if either program stops (so Render restarts the service).
- A root `start` script and a root `build` order that builds both apps.
- `render.yaml`: one service `playpeak`; the web address, the API address (internal) and every setting in one list.
- Documents: SETUP, OPERATIONS, ARCHITECTURE, SECURITY, README, API (webhook and sweep addresses), Build plan, DECISIONS.

**Out:**

- Merging the two programs into one process, or changing any request, route or screen.
- A second service for the sweep (it stays the GitHub Actions job).
- Any change to payment, auth or storage behaviour.

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| ONE-1 | `node scripts/start.mjs` starts the API first, on the port in `API_URL` (default 4000), and the web app on `PORT` only after the API's health answers | A test with fake programs sees the order; a program that never answers makes the launcher stop with a clear message after 60 seconds |
| ONE-2 | If either program exits, the launcher stops the other and exits with a non-zero code | A test: one fake program exits, the other receives the stop signal |
| ONE-3 | `SIGTERM` and `SIGINT` are passed to both programs; the launcher exits when both have stopped | A test sends the signal and sees both stop |
| ONE-4 | Each program gets only its own `PORT`; no secret is printed | A test reads the environment given to each fake program; the launcher logs names and ports only |
| ONE-5 | Through the shop's address, `/api/health` and the pages work from a production build | Manual run and a browser check |
| ONE-6 | A signed Razorpay webhook sent to the shop's address reaches the API with the same bytes, so the signature still verifies | A real request with a computed signature is accepted through the web app and refused with a wrong signature |
| ONE-7 | The API sees each visitor's own address behind the platform's proxy and the web app's proxy | A request with a made-up forwarded address is rate-limited per that address (the hop count is set to match) |
| ONE-8 | `render.yaml` describes one service; the old two-service text is gone from the documents | Search finds no instruction to create `playpeak-api` or `playpeak-web` |

## Non-functional requirements

- Security and privacy: the API port is bound inside the service and the host publishes only `PORT`, so the API cannot be called except through the web app's `/api/*` forwarding. `INTERNAL_API_KEY` is still required for the internal reads. The launcher never prints settings.
- Performance: one wake-up instead of two. Both programs share the free plan's memory (512 MB); measure it at the first deploy (open question).
- Accessibility and responsiveness: unchanged.
- SEO: unchanged.
- Maintainability and portability: plain Node with no new package, so it also runs on any host that gives one `PORT`. Moving back to two services is a `render.yaml` change only.

## Edge cases and failures

- The API cannot reach the database: its health stays down, the launcher stops after 60 seconds with that message, and the deploy shows as failed instead of serving broken pages.
- The web app crashes later: the API is stopped too and Render restarts both.
- The host sends `SIGTERM` during a deploy: both programs get it and finish their work (the API already shuts down gracefully).
- `API_URL` names an outside address: the launcher refuses to start a local API and says so (the one-service setup needs an address on this machine).
- A request arrives while the API is still starting: the web app is not up yet, so the host's health check waits.

## Data and API changes

None. Two addresses change in the documents because the API is no longer public: the Razorpay webhook is `https://<shop address>/api/v1/payments/webhooks/razorpay` and the sweep's `SWEEP_URL` also uses the shop address.

## Third-party dependencies

None added.

## Tasks

1. Launcher with its logic in a testable file, and tests (ONE-1 to ONE-4).
2. Root scripts, `render.yaml`, settings lists.
3. Local run from a production build, webhook and visitor-address checks (ONE-5 to ONE-7).
4. Documents (ONE-8), Build plan, DECISIONS.

## Open questions

- Memory of both programs on the free 512 MB plan: measure at the first deploy; if it runs out, move to the smallest paid instance (the only change is the plan line in `render.yaml`).
