# 010. Real Razorpay payments only on the live site

Status: built on `fix/production-payments` (DECISIONS Q135, 176); the owner steps 1, 3 and 4 below are still open (your message of 2026-12-18: "no need for simulate, I need the real Razorpay")

## Problem

At checkout on the live site the shopper sees "Simulate success" and "Simulate failure". That is the test payment provider (`fake`), which takes no money. It is on because Render's `ENABLED_PAYMENT_PROVIDERS` was copied from the local `.env`, where it is `fake`. The API only refuses `fake` in production when `razorpay` is also on (`settings.ts`, docs/SECURITY.md "Free goods through the fake provider"); `fake` **alone** is accepted. So today anyone can place an order on the live shop without paying.

## Goal

On the live site the only way to pay is Razorpay: pressing Pay opens Razorpay's window with the owner's test keys, and an order exists only after Razorpay says the money arrived. Done when: the API refuses to start in production with `fake` enabled in any combination; the live checkout has no simulate buttons; and a test-card payment and a UPI test payment on the live site each end in one order with a paid status in Admin, Payments.

## Users

Shopper, admin (Payments page).

## Scope

**In:** the production guard, the live settings and webhook, the live test run, the documents.

**Out:** live money (still `ALLOW_LIVE_PAYMENTS=false`; the go-live list in SETUP §7a), changes to the payment flow itself (spec 007 stays as built).

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| PAY-10 | In production the API refuses to start if `fake` is in `ENABLED_PAYMENT_PROVIDERS`, alone or with razorpay, and says what to set | A settings test: `NODE_ENV=production` with `fake`, `fake,razorpay` and a missing list each fail with the setting's name; `razorpay` alone passes |
| PAY-11 | The seed, role and backup commands that run with `NODE_ENV=production` read real settings, so the local `.env` used for them must also say `razorpay` | The commands print the same settings message; the runbook says to change `.env` first (OPERATIONS §3a) |
| PAY-12 | With one provider on, the checkout goes straight to that provider (no picker, no test buttons) | Existing component tests for one provider; a new one checks that no "Simulate" text is in the page when only `razorpay` is on |
| PAY-13 | Live settings are set: `ENABLED_PAYMENT_PROVIDERS=razorpay`, the test `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, `ALLOW_LIVE_PAYMENTS=false` | The owner's checklist below |
| PAY-14 | The webhook is registered on the shop's address with the five events, its secret is in Render, and the 15-minute sweep is on | A test payment completes by webhook (Admin, Payments shows the Razorpay event); `SWEEP_URL` and `INTERNAL_API_KEY` are set in GitHub |
| PAY-15 | `.env.example` and the docs say clearly: `fake` is for this computer only | SETUP §7a and OPERATIONS §2 updated |

## Non-functional requirements

- Security and privacy: closes the free-goods hole (docs/SECURITY.md threat table gets the new row). No card, UPI or phone data is stored (unchanged, spec 007).
- Performance, accessibility, SEO: unchanged.
- Maintainability and portability: the guard sits in the existing settings check, one place.

## Edge cases and failures

Keys missing in production: the API refuses to start with the three names (existing check). Local development keeps `fake` and works as before. The end-to-end tests run outside production and are unaffected. A shopper who paid while the webhook was not yet registered is completed by the status check and the sweep (spec 007).

## Data and API changes

None.

## Third-party dependencies

Razorpay (already built, spec 007).

## Tasks

1. **Now, no code (owner, 2 minutes):** in Render set `ENABLED_PAYMENT_PROVIDERS` to `razorpay`, check `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are the test keys, `ALLOW_LIVE_PAYMENTS` is `false`, and `RAZORPAY_WEBHOOK_SECRET` is set (any random string until step 3), then deploy. The simulate buttons disappear.
2. Branch `fix/production-payments`: the guard (PAY-10), tests, docs (PAY-11, PAY-12, PAY-15).
3. Owner: in Razorpay's dashboard (test mode) add the webhook `https://play-peak.onrender.com/api/v1/payments/webhooks/razorpay` with `payment.captured`, `payment.authorized`, `order.paid`, `refund.processed`, `refund.failed` and a secret made with `openssl rand -base64 32`; put the same secret in Render; add the GitHub variable `SWEEP_URL` (`https://play-peak.onrender.com/api/v1/internal/payments/sweep`) and the secret `INTERNAL_API_KEY` (copy from Render).
4. Live test, owner on phone and laptop: a test card (4111 1111 1111 1111, any future date, any CVV), a UPI test id (`success@razorpay`), a failed payment (`failure@razorpay`), closing the window and paying again; each result checked in Admin, Payments.

## Open questions

- None blocking. The code guard in step 2 cannot go live before step 1, because the API would refuse to start with `fake` still set.
