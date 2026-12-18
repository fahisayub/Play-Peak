# 007. Razorpay payments (test mode first)

Status: **confirmed, being built** (`DECISIONS.md` entry 159 confirms Q107 to Q121). Branch: `feature/razorpay`, taken from `main` on 2026-12-17.

## Problem

Payment is a stand-in today. The checkout offers "Simulate success" and "Simulate failure" (`features/checkout/providers/fake/`), and the API's only provider is `fake` (`platform/payments/providers/fake/`). The shop cannot take money, and the real-money cases (a shopper pays and closes the tab, a payment is confirmed late, a payment arrives for a checkout we gave up on, a cancelled order that must be paid back) have never been exercised by a real gateway.

The good news is that the design already expects a real gateway: a `PaymentProvider` port, a registry, a webhook route, a `requires_action` answer, a "Confirming your payment" screen, idempotent checkout and a `refund_pending` state (`docs/ARCHITECTURE.md` sections 3 and 6). This spec fits Razorpay into that design and closes the gaps the fake provider hid.

## Goal

A shopper can pay for an order with Razorpay (UPI, cards, net banking, wallets), on a phone or a laptop, and:

- an order exists **if and only if** Razorpay says the money was captured, exactly once, however the shopper's browser behaves;
- money is never kept for an order that was not made: a sold-out game, a cancelled order, a replaced checkout and a late payment all end in a refund;
- two people cannot both pay for the last unit: stock is reserved when someone presses Pay;
- staff can see every payment and every refund in the admin area, and an admin can cancel and refund an order from there;
- Razorpay is one adapter. Adding Cashfree or Stripe later is a new folder, one registry line and three setting names, with no change to checkout, orders or the database shape;
- it runs in **test mode** now (no real money). Going live is a separate, switched step (Q107).

You will know it worked when the test-key checklist at the end passes on your phone and laptop, and the automated tests (which never call Razorpay) cover every row of the edge-case table.

## Users

Shopper (pays, may close the window, may cancel), admin and manager (see how an order was paid and whether a refund went out), you as owner (settings, webhook set-up, refunds that fail).

## Research

Read on 2026-12-17 from Razorpay's own documentation. Items I could not confirm are in the last table.

| Finding | Source | What we do |
| --- | --- | --- |
| **Flow.** Create an order on the server (Orders API), open Checkout with that `order_id`, the browser gets `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature`, and the server checks `HMAC-SHA256(order_id + "\|" + payment_id)` keyed with the key secret. Payments made without an order cannot be captured and are refunded. | [Standard Checkout steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) | One Razorpay order per payment record. Check the signature with the order id **we stored**, never the one the browser sends. |
| **Never fulfil from the browser.** "The browser callback can be lost, blocked or forged, and it never fires if the customer closes the browser tab. Treat it as a hint ... fulfil only from the webhook or a fetch." Webhooks are the source of truth, fetch APIs the safety net. | [Recover payment status](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery) | The browser's proof is a hint that triggers a direct check. An order is made only from a signed webhook or our own fetch, through the one `completeCheckout` we already have (RZP-5 to RZP-7). |
| **One order, many attempts, one success.** A failed attempt can be retried on the same order; an order can only reach paid once. `payment.failed` is about one attempt, not the order. | [Create an order](https://razorpay.com/docs/api/orders/create/) | A failed attempt never fails our payment record. The shopper retries inside the Razorpay window. We close a payment only ourselves (RZP-7, RZP-8). |
| **Order limits.** `amount` in paise (an integer), `receipt` at most 40 characters and unique, `notes` at most 15 pairs of 256 characters. Order status is `created`, `attempted` or `paid`. | [Create an order](https://razorpay.com/docs/api/orders/create/) | Receipt is our payment id (24 characters). Notes hold only our payment id. Amounts are already whole paise. |
| **Webhooks.** Signature is `HMAC-SHA256` of the **raw body** with the webhook secret (a different secret from the API key), header `x-razorpay-signature`. `x-razorpay-event-id` is unique per event and the same on retries and replays. Any non-2xx is a failure; Razorpay retries with exponential back-off for **24 hours** and then **disables the webhook** if it keeps failing. Reply 2xx within **5 seconds**. Order of events is not guaranteed. Missed events can be replayed from the Dashboard for 7 days (5 replays per 24 hours). | [Webhooks](https://razorpay.com/docs/webhooks), [best practices](https://razorpay.com/docs/webhooks/best-practices), [validate](https://razorpay.com/docs/us/webhooks/validate-test), [replay](https://razorpay.com/docs/webhooks/replay-events) | Raw body, signature first, event id stored in the same transaction as its work (already our rule). An event for an order we do not know answers 200 once it is old enough (RZP-6), so unrelated traffic can never get our webhook switched off. |
| **Events to use.** `payment.captured` or `order.paid` to fulfil; `payment.authorized` when capture is manual; `payment.failed` marks one attempt; `refund.processed` and `refund.failed` track refunds. | [Recover payment status](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery) | Table in RZP-6. |
| **Capture.** By default a payment is captured at once. It can stay `authorized` after a **late authorisation** (Razorpay polls the bank for 3 days) or by account setting. An authorised payment not captured within **3 days is refunded automatically**. A payment can go `failed` then `authorized` later. | [Capture settings](https://razorpay.com/docs/payments/payments/capture-settings/) | We capture an `authorized` payment only while our payment is still pending. If our payment is already closed we do nothing and Razorpay refunds it itself (RZP-8). |
| **Recovery rules.** Forward-only state, never move an order back from paid; one code path for webhook and fetch; do not poll in a tight loop; fetch with growing gaps then leave it to a reconciler. Fetch calls: `GET /v1/orders/:id/payments`, `GET /v1/payments/:id`, `GET /v1/orders/:id`, `GET /v1/payments/:id/refunds`. A late payment on an order you already closed is refunded. | [Recover payment status](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery) | `check()` on the port, called by confirm, by status reads (throttled) and by the sweeper (RZP-7). |
| **Refunds.** Normal speed takes 5 to 7 working days. Status is `pending`, `processed` or `failed`. The header `X-Refund-Idempotency` is documented for **normal and instant** refunds: at least 10 characters (letters, numbers, hyphens, underscores), same key and same body returns the same refund, a request still running answers 409. | [Normal refund, idempotent request](https://razorpay.com/docs/api/refunds/create-normal#how-to-make-an-idempotent-request) | Every refund sends the header, with our payment id as the key. Normal speed. |
| **Retrying a timed-out call.** Create order: send `unique_receipt: true` and retry with the same `receipt`, and the same order comes back instead of a duplicate. Create refund: retry with the same header. Create payment: fetch the order's payments first. 429 means back off with jitter. | [Error handling](https://razorpay.com/docs/api/error-handling), [Recover payment status](https://razorpay.com/docs/payments/payment-gateway/payment-status-recovery) | `unique_receipt: true` on every order create. Adapter timeouts of 10 seconds; GET calls retried twice with back-off; refunds retried with their key. |
| **Test mode.** Test keys start `rzp_test_`. A mock bank page has Success and Failure buttons. UPI: `success@razorpay` succeeds, `failure@razorpay` fails. Cards work with any CVV and future expiry, for example Visa `4100 2800 0000 1007`, and error cards (declined, insufficient funds, timed out). OTP: 4 to 10 random digits succeeds, fewer than 4 fails. | [Test cards](https://razorpay.com/docs/payments/payments/test-card-details/), [test UPI](https://razorpay.com/docs/payments/payments/test-upi-details/) | The test checklist below. |
| **Handler or callback.** For standard web, use the handler function in the browser plus webhooks on the server; `callback_url` is for WebView and redirect flows and "bypasses the handler". | [Standard Checkout steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) | Pop-up with the handler (Q108). |
| **Window options.** `prefill` fills in contact details, `modal.ondismiss` fires when the shopper closes the window, `payment.failed` fires on a failed attempt, `retry` is on by default, and `timeout` closes the window after N seconds (Razorpay warns a browser may pause that timer in a background tab). | [Standard Checkout steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) | `timeout` is set a little shorter than the stock reservation. Because the timer can be paused, the server checks stock again at completion. |
| **Webhook payloads.** The payment is at `payload.payment.entity` with `id`, `order_id`, `amount`, `currency`, `status`, `method`. `order.paid` carries both the payment and the order. Refund events carry `payload.refund.entity` with `payment_id`, plus the payment. Payloads include the shopper's email, phone and UPI id. | [Payment events](https://razorpay.com/docs/webhooks/payloads/payments), [order events](https://razorpay.com/docs/webhooks/payloads/orders), [refund events](https://razorpay.com/docs/webhooks/payloads/refunds) | We find our payment by `order_id` and check `amount` and `currency`. Test fixtures are copied from these samples. Payloads are never stored or logged, since they hold personal data. |
| **Capture call.** `POST /v1/payments/:id/capture` with `amount` (equal to the order amount) and `currency`. Only an `authorized` payment can be captured. | [Capture a payment](https://razorpay.com/docs/api/payments/capture) | Used by `check()`, with the amount from our database. |
| **UPI app switching cannot be tested with test keys.** Razorpay lists "UPI Intent + App Switch" as not supported in Test Mode: "You can use Test Mode to test UPI payments, and Live Mode for UPI Intent and QR payments." | [Test integration](https://razorpay.com/docs/payments/international-payments/accept-international-payments-from-indian-customers/standard-integration/test-integration) (a Razorpay India page; it is where the table is published) | Test UPI with `success@razorpay` and `failure@razorpay`. One real small UPI payment on each phone goes on the go-live checklist. |
| **Content Security Policy.** Razorpay's integration guidance is to allow the `razorpay.com` domain; their example policy uses `https://*.razorpay.com`. | [Integration guidelines](https://razorpay.com/docs/payments/payment-gateway/cordova-integration#guidelines) | The adapter's entry in our CSP is `https://*.razorpay.com` for scripts, frames, connections and images, then checked in a real browser with the test keys. |
| **Certificates and IPs.** Razorpay discourages pinning its TLS certificate. Its security checklist separately recommends allowlisting Razorpay's webhook IPs, and optionally asking Razorpay to allowlist your server's IPs for API calls. | [Security checklist](https://razorpay.com/docs/security/checklist), [IPs and certificates](https://razorpay.com/docs/security/whitelists) | No pinning. The signature is the main check. Both IP allowlists go on the go-live checklist, once the host's addresses are known. |
| **Going live** needs KYC and a website address; test mode is available as soon as you sign up. The page about whether policy pages are still required at onboarding conflicts between two Razorpay pages. | [Activation checklist](https://razorpay.com/blog/razorpay-merchant-activation-checklist/), [FAQs](https://razorpay.com/docs/payments/faqs?preferred-country=IN) | Out of scope now (Q107). A go-live checklist is in the spec. |
| **Package.** The official `razorpay` package on npm (2.9.6, TypeScript types included). I could not confirm its last release date. | [npm](https://npmjs.com/package/razorpay) | Not used (Q109). |

**What the documentation cannot settle**, so it is tested instead:

| Item | When it is tested |
| --- | --- |
| UPI app switching on an iPhone and an Android phone | Only with live keys (see above), so on the go-live checklist |
| That the window opens and finishes under our Content Security Policy | During the build, in a real browser with your test keys |
| That Razorpay's webhooks reach our API and verify | At the first deploy, because they cannot reach a laptop. Before that, signed copies of the documented payloads in tests |

## What exists today

| Piece | Where | State |
| --- | --- | --- |
| Port with `createPayment`, `parseWebhook`, `refund` | `apps/api/src/platform/payments/payment.port.ts` | Done; fake adapter only |
| Registry from `ENABLED_PAYMENT_PROVIDERS` | `payment.registry.ts`, `composition-buying.ts` | Done |
| `POST /orders`: idempotent, server-priced, writes a pending payment, calls the provider, `completeCheckout` | `modules/orders/place-order.ts`, `complete-checkout.ts` | Done |
| Webhook route, event id stored with its work | `modules/orders/payment-events.ts` | Done |
| `GET /payments/:id` and the "Confirming your payment" screen | `payment-events.ts`, `features/checkout/payment-confirming.tsx` | Done |
| Stock gone after payment gives `refund_pending` then `refunded`, daily retry | `complete-checkout.ts`, `scripts/retry-refunds.ts` | Done |
| Payment panel registry in the web app | `features/checkout/payment-panels.ts` | Done; fake panel only |
| **Gaps** | | A re-click while a payment is pending returns `processing`, never reopens a payment window. Refund takes the order reference, but Razorpay refunds by payment id. A failed webhook event fails the whole payment. Cancelling an order puts the stock back but **keeps the money**. No sweeper for stuck pending payments. Nothing stops two open payments for one shopper. **Stock is not reserved:** I ran it with one unit and two shoppers, and both were allowed to pay; one got the order and the other was charged and refunded. **No admin view of payments or refunds**, and staff cannot cancel or refund an order. |

## The design

### One idea: two ways in, one way out

Razorpay can tell us a payment is paid in four ways: the shopper's browser, a webhook, a direct fetch on a status read, and the sweeper. **All four end in the same function we already have, `completeCheckout`**, which claims the payment with a filter (`status: 'pending'`) inside the stock transaction. Whichever arrives first makes the order; the others find it done. No path trusts the browser: the browser's proof only causes us to ask Razorpay directly.

### What happens, step by step

1. **Pay.** `POST /orders` as today. The server prices the cart, writes a `pending` payment and **reserves the units for 15 minutes** in the same transaction (if they are not free, it stops here and nobody is charged). Then the Razorpay adapter creates a Razorpay order (amount from our record, `INR`, receipt = our payment id, notes = our payment id) and we store its id as `providerRef`. The answer is `202 requires_action` with public data for the window (key id, order id, amount, currency, shop name, prefill, colour). The key **secret** never leaves the API.
2. **Window.** The web panel loads Razorpay's `checkout.js` only now (not on other pages) and opens the window. The shopper pays with UPI, a card, net banking or a wallet; a failed attempt can be retried inside the window.
3. **Paid.** The window hands the browser three values. The web app sends them to `POST /payments/:id/confirm`. The API checks the signature with the order id it stored, asks Razorpay for that payment once, checks order id, amount and currency, captures it if it is only authorised, then calls `completeCheckout`. The shopper lands on the confirmation page.
4. **Closed without paying.** The window reports it was closed. The shopper stays on checkout with "Nothing was charged." and the same idempotency key. Pressing Pay again returns the **same** Razorpay order and reopens the window (`resume`), instead of `processing` for ever.
5. **Browser gone** (tab killed, phone call, UPI app switch, lost signal). The shopper's payment may still succeed. The webhook, the status read and the sweeper finish it. When they come back, a notice on checkout ("We are still confirming a payment you started") leads to the confirming screen.
6. **Webhook.** Razorpay calls `POST /api/v1/payments/webhooks/razorpay`. Signature on the raw body, event id recorded in the transaction, then the same function.
7. **Sweeper.** A scheduled call asks Razorpay about every payment still pending after 15 minutes, finishes the paid ones, and closes ones that stayed unpaid for 24 hours.
8. **Refunds.** Out of stock, cancelled order, replaced or late payment: mark `refund_pending`, ask Razorpay (key = our payment id), mark `refunded`. A failure stays `refund_pending` and is retried.

### Stock while people are paying

One game, one unit left, two shoppers.

| Moment | Today | With this plan |
| --- | --- | --- |
| A presses Pay | A's payment window opens | The unit is reserved for A for 15 minutes; A's window opens |
| B presses Pay a minute later | B's window opens too | B is told before any payment: "Someone else is paying for the last one. If they don't finish, it will be available again within 15 minutes." |
| A pays | A gets the order | A gets the order; the reservation becomes a sale |
| A gives up | Nothing to undo | After 15 minutes the unit is free again, with no job needing to run |
| B had paid as well | B is charged, then refunded, and waits 5 to 7 working days | Cannot happen inside the 15 minutes |

How it is stored: each product keeps a short list of **holds** (`paymentId`, `userId`, `quantity`, `until`; the shopper's id is what lets us leave their own hold out of the count, and keeps them to one hold per game). Units free to buy are `stock` minus the holds whose `until` is in the future. Taking a hold is one conditional update on the product, inside the checkout transaction, so two requests arriving in the same millisecond cannot both get the last unit. An expired hold simply stops counting. `stock` itself changes only on a completed sale, a cancellation or an admin edit.

A reservation reduces the problem to a narrow one; it does not replace the final check. If someone's bank confirms after their 15 minutes and the unit has gone, or an admin lowered the stock meanwhile, `completeCheckout` still refuses and the payment is refunded.

### What staff see

A new **Payments** page in the admin area, beside Orders.

| Screen | Shows | Actions |
| --- | --- | --- |
| Payments list | Date, shopper, amount, method, status in plain words (Waiting, Paid, Not completed, Refund due, Refunded), order number. Filter by status; search by order number, shopper email or Razorpay payment id. A count of refunds that are due at the top | Open a payment |
| One payment | The items and amount, the shopper, the order if there is one, Razorpay's order, payment and refund ids, and a timeline: started, paid, refund asked for, refunded or failed, each with its time, reason and who did it | **Check with Razorpay now** (while waiting), **Try the refund again** (while a refund is due) |
| One order | A payment block: method, paid on, refund state, link to the payment | **Cancel and refund** while the order is Placed or Packed, with a reason and a confirmation that names the amount |

Managers can see all of it. Only admins can move money (Q120, Q121).

### What the port gains (all other adapters follow the same shape)

| Member | Today | Becomes |
| --- | --- | --- |
| `id`, `label`, `supports` | Yes | Same, plus `mode`: `test`, `live` or `demo` (the fake one) |
| `createPayment(request)` | `paymentId`, amount, currency, `simulate` | Adds `customer` (name, phone, email) and `description`. Answers as today; `clientData` is public and browser-safe |
| `resume(payment)` | No | **New.** Public data to reopen a still-pending payment. The fake adapter returns its own |
| `verifyReturn(payment, proof)` | No | **New.** Checks what the browser brought back; throws if it does not match; otherwise same answer as `check` |
| `check(payment)` | No | **New.** Asks the gateway: `paid` (with the gateway's payment id, method and amount), `open` or `closed`. Captures an authorised payment inside |
| `parseWebhook` | `completed` or `failed` | `kind`: `paid`, `failed` (final) or `recheck` (something changed, ask me), with amount, currency and time. An attempt-level failure is not an event for us |
| `refund` | `(providerRef, amountMinor)` | `({ providerRef, providerPaymentRef, amountMinor, idempotencyKey })`, answers `refunded` or `refund_pending`, plus the refund reference |

The shared contract test (`payment.contract.ts`) grows to cover the new members and runs against the fake adapter and against the Razorpay adapter talking to a local stub.

### Payment states (forward only)

| From | To | When |
| --- | --- | --- |
| `pending` | `completed` | Paid and stock taken (one transaction) |
| `pending` | `failed` | Closed by us: unpaid for 24 hours, replaced by a newer checkout, or the gateway could not create an order |
| `pending` | `refund_pending` | Paid but stock is gone (as today) |
| `completed` | `refund_pending` | The order was cancelled, by the shopper or by an admin (new) |
| `failed` | `refund_pending` | Money arrived for a payment we had closed (new, "late payment") |
| `refund_pending` | `refunded` | The gateway accepted the refund |

Nothing moves backwards. A repeated or reordered event changes nothing.

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| RZP-1 | **One adapter.** Razorpay code lives only in `platform/payments/providers/razorpay/` (API) and `features/checkout/providers/razorpay/` (web). The port and the registry gain the members above; checkout, orders and the database never name Razorpay. | A search for "razorpay" outside those folders, settings, docs and tests finds nothing; the dependency check passes; the contract test passes for both adapters |
| RZP-2 | **Settings and modes.** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, optional `RAZORPAY_API_URL` (for the test stub) and `ALLOW_LIVE_PAYMENTS`. All three are required when `razorpay` is enabled. Mode comes from the key prefix. A `rzp_live_` key is refused unless `ALLOW_LIVE_PAYMENTS=true`. When `razorpay` is enabled in production, `fake` is refused. | Start-up stops with a plain message for each wrong combination; `.env.example` lists exactly the names (the existing settings test) |
| RZP-3 | **Start a payment.** Razorpay order created from our record's amount, receipt = payment id, notes = payment id only, with a 10 second limit. An amount under ₹1 is refused. Any gateway failure marks our payment `failed` and answers `PAYMENT_FAILED` with our own wording; the cart is kept. | Success returns `requires_action` with the public data and no secret; a gateway outage, timeout, rejected key or bad amount each leave a `failed` payment and no stock change |
| RZP-4 | **The window (web).** Panel text in the checkout list; the launcher loads `checkout.js` on Pay only; success calls confirm; closing keeps the key and shows "Nothing was charged"; a blocked or failed script load shows a message and the next Pay reopens; the Pay button is disabled while the window is open. | Component tests with a mocked `window.Razorpay`; Playwright with `checkout.js` intercepted: pay, close and reopen, fail and retry |
| RZP-5 | **Confirm.** `POST /payments/:id/confirm` (owner). Signature checked with our stored order id, then one fetch; order id, amount, currency and `captured` (or `authorized`, then capture) required. A bad signature or a mismatch is refused and logged, and completes nothing. | Tests: good proof; tampered signature; another shopper's payment; proof for a different order; amount mismatch; payment still `created` (answers pending) |
| RZP-6 | **Webhook.** Signature on the raw body before anything else; event id recorded with its work. `payment.captured` and `order.paid` complete; `payment.authorized` rechecks (captures while pending); `payment.failed` is ignored (one attempt); `refund.processed` is logged; `refund.failed` is reported to the error tool for you; everything else is acknowledged and ignored. An unknown order answers **500 if the event is under 15 minutes old** (our record may be a moment behind) and **200 after that** (not ours; logged). Amount and currency are checked against our record. | Table tests: duplicates, replays, out of order, wrong signature, no signature, unknown young and old order, mismatched amount, each event kind |
| RZP-7 | **Finish a pending payment without the browser.** `GET /payments/:id` runs `check()` at most once every 10 seconds per payment while it is pending. A sweeper (`POST /internal/payments/sweep`, internal key) checks every payment pending for over 15 minutes, completes paid ones, closes ones unpaid for 24 hours as `failed` ("The payment was not completed"), closes ones with no gateway order after 15 minutes, and retries `refund_pending`. | Tests with a stub: paid while the tab was closed; still open; gateway down (left for next run); throttle; sweeper is safe to run twice at once |
| RZP-8 | **One open payment per shopper; late money is refunded.** At most one `pending` payment per shopper (database rule). Starting a new checkout first settles the old one: if it turns out to be paid, that order is made and returned; if unpaid it is closed as `failed` ("Replaced by a newer checkout"). Money arriving for a `failed` payment moves it to `refund_pending` and is refunded. An `authorized` payment on a closed payment is not captured (Razorpay returns it within 3 days). | Tests: two tabs; replace then pay the old one; pay after the 24 hour close; authorised then closed |
| RZP-9 | **Refunds.** Out of stock (as today, now real), **cancel** (new: cancelling a Placed order returns the whole amount), and late or replaced payments. The key is the payment id; the Razorpay payment id is used. A failure stays `refund_pending` and the daily and sweeper runs retry. "Already refunded" counts as done. The order and confirming screens say it can take 5 to 7 working days. | Tests: refund succeeds; times out then retries with the same key; already refunded; cancel twice; cancel while refund pending; cancel of an unpaid fake order |
| RZP-10 | **Data.** New optional payment fields and indexes (below). Existing fake payments need no change. | Old records still read; a unique-index test for the one-open-payment rule |
| RZP-11 | **Show how it was paid.** Shopper's order: "Paid by UPI" (method label). Admin order detail: provider, method, the Razorpay payment id (to find it in their dashboard) and the refund state. | Presenter tests; screen tests |
| RZP-12 | **Security and privacy.** Key secret and webhook secret only in settings, never in a response, a log line, an error report or the browser. HMAC compared in constant time. No vendor payload and no card data stored. The privacy page names Razorpay and what it gets. `checkout.js` loads only on the checkout page. The CSP list for the adapter is recorded. | Log-scrub test; response-shape test; privacy page test; `docs/SECURITY.md` rows |
| RZP-13 | **Notice for a payment in progress.** `GET /payments/open` returns the shopper's pending payment (or none). Checkout shows the notice with a link to the confirming screen. | API and component tests |
| RZP-14 | **Tests that never call Razorpay**, and a written manual test with real test keys. | See "Tests" below |
| RZP-15 | **Set-up and operations written down:** where to get the keys, how to register the webhook and which events, how to replay missed events, what each refund state means, key rotation, and the GitHub schedule for the sweeper. | `docs/SETUP.md`, `docs/OPERATIONS.md`, `.env.example`, `render.yaml` updated |
| RZP-16 | **Stock is reserved while paying** (Q119). Pay takes a 15 minute hold on every line, all or none, before the gateway is called. Holds end when the payment completes (turned into the sale), when it is closed, or at their time. The product page, cart and checkout count held units as unavailable to others, and never count a shopper's own hold against them. The final stock check at completion stays. | Tests: two shoppers, one unit, one window opens; the same in parallel, 20 times over; multi-line cart where one line is short takes no holds; expiry without any job; own retry is not blocked by own hold; paid after expiry with stock gone is refunded |
| RZP-17 | **Admin payments page** (Q120). List, filters, search and detail as in "What staff see". New permission `payments:view` for manager and admin. | API tests per role; screen tests; a shopper gets 403 from the API and not-found on the page; works at 320px by the responsive test |
| RZP-18 | **Admin refunds** (Q121). "Cancel and refund" on a Placed or Packed order and "Try the refund again" on a due refund, with permission `payments:refund` for admins only. Who did it and why is on the timeline. Stock returns with a cancellation. | Tests: admin succeeds; manager refused; shipped order refused; two admins at once make one refund; shopper cancel and admin cancel at once make one refund; gateway down leaves "Refund due" |

## Non-functional requirements

- **Security and privacy:** as RZP-12. The Razorpay window shows card and UPI details inside Razorpay's own frame; they never reach our servers, so our PCI burden is the lightest kind (SAQ A). Order details sent to Razorpay: amount, our payment id, and (Q114) name, phone and email for prefill. Razorpay's own consent and cookie rules apply inside its window; it is a payment processor needed to complete the purchase, so it does not go behind the analytics consent banner, but the privacy page must say it is used.
- **Performance:** creating an order is one call (10 second limit). The webhook answers in well under 5 seconds (one transaction). Status reads call Razorpay at most once per 10 seconds per payment. The sweeper handles a batch of 50 per run.
- **Accessibility and responsiveness:** the panel follows `docs/DESIGN.md` section 4 (44px targets, no hover-only, works at 320px, in WebKit and Gecko as well as Chromium). The window is Razorpay's; messages around it are announced (`role="status"`). On a phone, the payment window and UPI app switch are tested on a real iPhone and Android phone.
- **SEO:** none. Checkout is private.
- **Maintainability and portability:** vendor code in two folders; provider-neutral field names (`providerRef`, `providerPaymentRef`, `method`); no new package; every Razorpay behaviour is reachable by a test through the stub.

## Edge cases and failures

| # | What can go wrong | What happens |
| --- | --- | --- |
| 1 | Shopper double-clicks Pay | Same idempotency key: one payment, one Razorpay order (existing rule) |
| 2 | Window closed, shopper presses Pay again | Same key, still pending: `resume` returns the same Razorpay order and reopens the window |
| 3 | A card is declined, then a UPI payment works, all in one window | Same Razorpay order, several attempts, one success. `payment.failed` is ignored; our payment stays pending until paid |
| 4 | Shopper pays, then closes the tab before the browser reports | Webhook, status read or sweeper completes it. A notice on next visit |
| 5 | Webhook arrives before the browser's confirm, or after | `completeCheckout` claims the payment with a filter; the second caller gets the existing order |
| 6 | Same webhook delivered twice, or replayed from the Dashboard | Event id is unique per event; recorded with its work; the repeat is acknowledged and changes nothing |
| 7 | Events arrive out of order (`order.paid` before `payment.captured`) | Either completes; the other finds it done |
| 8 | Wrong or missing webhook signature | 400, nothing read, logged without the body |
| 9 | Webhook for an order we do not know | Younger than 15 minutes: 500 so Razorpay retries (our record may be behind). Older: 200 and a log line. This keeps unrelated traffic from disabling our webhook (Razorpay disables a webhook after 24 hours of failures) |
| 10 | Browser sends a forged or mixed-up proof | Signature checked with our stored order id; amount, currency, order id and status checked against Razorpay itself; refused and logged |
| 11 | Amount or currency in an event or fetch differs from our record | Not completed; reported to the error tool |
| 12 | Payment is `authorized` but not captured (late authorisation or account setting) | While ours is pending we capture it, then complete. If we had closed ours, we leave it; Razorpay refunds it within 3 days |
| 13 | A payment we closed (24 hour expiry or replaced) is paid afterwards | `failed` becomes `refund_pending`; refund; the shopper sees it on the confirming screen if they are still there |
| 14 | Two tabs, both start a checkout | One open payment per shopper: the older unpaid one is closed first. If the older turns out to be paid, its order is made and shown instead |
| 15 | Stock ran out while paying | Transaction aborts, `refund_pending`, refund through Razorpay, "Your payment will be refunded" |
| 16 | Shopper cancels a Placed order | Stock returns and the whole amount is refunded in the same request path (recorded first, refund retried if the gateway is down) |
| 17 | Cancel clicked twice, or while the refund is pending | Second call is refused ("Only an order that is still Placed can be cancelled"); no second refund (key = payment id) |
| 18 | Refund call times out, or Razorpay says it is already refunded | Retry with the same key; "already refunded" reads `GET /v1/payments/:id/refunds` and counts as done |
| 19 | `refund.failed` event | Reported to you; left for you in the Razorpay Dashboard |
| 20 | Razorpay is down when creating an order | `PAYMENT_FAILED`, "We could not reach the payment service. Please try again.", cart kept, new key next time |
| 21 | Razorpay is down during check or refund | Left pending; the next status read or sweeper run tries again |
| 22 | Keys wrong, revoked or the wrong mode | A 401 from Razorpay is reported to the error tool and shown to the shopper as the same "payment service" message; start-up refuses missing names and a live key without the switch |
| 23 | Rate limit (429) | GET calls retry twice with back-off and jitter; creates are not blindly repeated |
| 24 | Free Render instance asleep when the webhook arrives | The call may miss 5 seconds; Razorpay retries for 24 hours; the shopper's own status read wakes it anyway |
| 25 | Session expires while the window is open | Confirm answers 401; the shopper signs in; the confirming screen finishes it (the webhook and sweeper do not need a session) |
| 26 | Our save of the Razorpay order id fails after it was created | The payment has no `providerRef` for 15 minutes, then the sweeper closes it. An unpaid Razorpay order costs nothing |
| 27 | Ad blocker or strict browser stops `checkout.js` | Message with what to try; payment stays pending; Pay reopens |
| 28 | iPhone or Android: UPI app switch, low-memory tab reload, back button, in-app browsers | The window follows Razorpay's mobile flow; if our page reloads, items 4 and 5 apply |
| 29 | Price, stock or address changes after the Razorpay order exists | Amount is fixed on our payment record at creation; items are copies; stock is checked at completion (item 15) |
| 30 | Cart total moves between the page and Pay | `CART_CHANGED` before any Razorpay call (existing rule) |
| 31 | Amount over a method's limit (for example UPI) | Razorpay's own window offers other methods; we add no limit |
| 32 | Test key in production, live key outside production | Start-up refuses a live key without `ALLOW_LIVE_PAYMENTS`; the checkout shows a "Test payment, no money is taken" line whenever mode is `test` |
| 33 | Webhook secret changed in the Dashboard | Replays are signed with the current secret; rotate the setting and the Dashboard together (runbook) |
| 34 | Disputes, chargebacks, settlements | Not built. Logged if the event arrives; handled in the Razorpay Dashboard (runbook) |
| 35 | Shopper's account is closed or disabled during a payment | The payment record holds copies, so the order completes or is refunded as normal |
| 36 | Two shoppers press Pay for the last unit in the same instant | One conditional update wins the hold. The other gets "Someone else is paying for the last one" and is not charged |
| 37 | A cart has three games and only one of them is short | No holds are taken at all; the message names the game |
| 38 | A shopper reserves the last unit and walks away | It frees itself after 15 minutes. One open payment per shopper means one account can hold one cart's worth, no more |
| 39 | A shopper closes the window and presses Pay again | Their own hold is renewed, not counted against them |
| 40 | The bank confirms after the 15 minutes | If the units are still free, the order is made. If not, refund |
| 41 | An admin lowers the stock below what is currently held | Allowed. Whoever completes after the units run out is refunded; the admin form shows how many are being paid for |
| 42 | An admin edits a product while it is selling | Fixed already (`DECISIONS.md` 157): an untouched stock is not written, and a changed one is refused if a sale moved it |
| 43 | An admin clicks "Cancel and refund" as the shopper clicks Cancel | Only one call moves the order out of Placed; one refund |
| 44 | Someone refunds by hand in the Razorpay Dashboard | `refund.processed` for a payment we did not refund is shown on the payment's timeline as "Refunded in Razorpay" and reported, so staff can deal with the order |

## Data and API changes

**`payments` collection** (all new fields optional; existing records stay valid):

| Field | Type | Meaning |
| --- | --- | --- |
| `providerRef` | string | Already exists. For Razorpay: the Razorpay **order** id |
| `providerPaymentRef` | string | **New.** The gateway's id of the successful charge (the one a refund needs). Set on completion |
| `method` | `card`, `upi`, `netbanking`, `wallet`, `emi`, `other` | **New.** Our own words, never card numbers |
| `checkedAt` | date | **New.** When we last asked the gateway (the 10 second throttle) |
| `refundRef` | string | **New.** The gateway's refund id |
| `refundReason` | `stock`, `cancelled`, `late_payment` | **New** |
| `refundedAt` | date | **New** |
| `history` | list of `{ event, at, by, reason }` | **New.** The timeline staff see. `by` is a staff user id, or empty when the system or the shopper did it. Short and append-only |

Indexes: `(provider, providerPaymentRef)` unique where set; `userId` unique where `status` is `pending` (the one-open-payment rule); `(status, createdAt)` for the sweeper. Refunds stay on the payment for now (Q113); a `refunds` collection comes with returns.

**`products` collection:** one new field, `holds`: a list of `{ paymentId, userId, quantity, until }`, empty by default. Existing products need no change.

**Orders:** `paymentResult` gains `method`. The shopper's order view gains `paymentMethod` and, after a cancel, `refund: { status: 'pending' | 'refunded' } | null`. The Razorpay payment id appears in the admin view only.

**API** (`docs/API.md` section 6 on confirmation):

| Endpoint | Change |
| --- | --- |
| `GET /payment-providers` | Each provider adds `mode` |
| `POST /orders` | Unchanged request. `requires_action.clientData` for Razorpay: `keyId`, `orderId`, `amountMinor`, `currency`, `name`, `description`, `prefillName`, `prefillContact`, `prefillEmail`, `themeColor` (strings). A repeated key with a pending payment now answers `requires_action` again when the provider can `resume`, otherwise `processing` as today |
| `POST /payments/:id/confirm` (S, owner) | **New.** Body `{ proof }` (at most 5 short strings). Answers like `GET /payments/:id` |
| `GET /payments/:id` | May run a throttled `check()` while pending |
| `GET /payments/open` (S) | **New.** `{ paymentId, createdAt }` or `null` |
| `POST /payments/webhooks/razorpay` (W) | Same route pattern, new adapter |
| `POST /internal/payments/sweep` (internal key) | **New.** `{ checked, completed, closed, refunded }` |
| `POST /orders/:id/cancel` | Also refunds |
| `GET /admin/payments` (`payments:view`) | **New.** `status`, `q`, `cursor`, `limit`; rows plus the count of refunds due |
| `GET /admin/payments/:id` (`payments:view`) | **New.** The payment with its ids and timeline |
| `POST /admin/payments/:id/check` (`payments:view`) | **New.** Asks the gateway now and applies the answer through the same code as a webhook |
| `POST /admin/payments/:id/refund-retry` (`payments:refund`) | **New.** Only while `refund_pending` |
| `POST /admin/orders/:id/cancel` (`payments:refund`) | **New.** `{ reason }`. Placed or Packed only; returns stock and refunds |

**Settings** (names only here; values go in your `.env`, never in chat): `RAZORPAY_KEY_ID` (public, it is shown in the browser), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_API_URL` (optional), `ALLOW_LIVE_PAYMENTS` (default off). `ENABLED_PAYMENT_PROVIDERS=fake,razorpay` during development.

**Web:** `/admin/payments` and `/admin/payments/[id]`, the payment block on the admin order, the reservation message at checkout; `features/checkout/providers/razorpay/` (panel and launcher); `PAYMENT_LAUNCHERS` beside `PAYMENT_PANELS`; the confirming screen's refund wording; the order detail's payment line; the in-progress notice; the privacy page row.

**Words the shopper sees** (to go in `docs/CONTENT.md`): "Pay with UPI, cards or net banking. You pay in a secure window from Razorpay." · test mode: "Test payment. No money is taken." · closed: "You closed the payment window. Nothing was charged. Press Pay when you are ready." · script blocked: "We could not open the payment window. Check your connection or try another browser." · service down: "We could not reach the payment service. Please try again." · in progress: "We are still confirming a payment you started." · last unit taken: "Someone else is paying for the last one. If they don't finish, it will be available again within 15 minutes." · refund: "Your payment is being returned. It can take 5 to 7 working days to reach your account."

## Third-party dependencies

- **Razorpay** (payment processor) behind `PaymentProvider`. Replace by writing another adapter folder; checkout and orders do not change.
- **No new npm package.** The adapter uses `fetch` and `node:crypto` (Q109): four Razorpay calls (create order, fetch payment, capture, refund) plus the order-payments and refunds lists.
- `checkout.js` from Razorpay, loaded in the browser on the checkout page only. It cannot be self-hosted or integrity-pinned; that is Razorpay's documented way and the reason the CSP and privacy page change.
- **GitHub Actions** calls the sweeper every 15 minutes (best effort; GitHub may delay runs, and switches schedules off in a public repository after 60 days without activity, already noted in `docs/OPERATIONS.md`). It is a backstop; the webhook and status reads do the main work.

## Tests

- **API (no network):** a small local stub of Razorpay's HTTP API (`apps/api/test/razorpay-stub.ts`) answers orders, payments, capture and refunds, can be told to time out, return 5xx, 401 or 429, and signs webhooks. The shared contract test runs against the fake adapter and the Razorpay adapter. Table tests for webhooks (RZP-6), confirm (RZP-5), the sweeper and the throttle (RZP-7), the state table, refunds (RZP-9), settings (RZP-2), and a log and response scrub for secrets.
- **Stock:** reservation tests against a real MongoDB replica set, including parallel buyers for the last unit repeated 20 times, since a race that passes once proves nothing.
- **Web:** panel and launcher with a mocked `window.Razorpay` (success, close, fail, script blocked); the notice; the confirming wording.
- **End to end (Playwright, Chrome and WebKit, plus the Pixel and iPhone profiles):** the end-to-end API runs with `RAZORPAY_API_URL` pointing at the stub; the test intercepts `checkout.js` with a small stand-in that calls the handler. Paths: pay, close and reopen, decline then pay, pay with the tab closed (the sweeper finishes it), cancel and refund, two shoppers for the last unit, an admin finding the payment and cancelling with a refund.
- **Manual, with your test keys** (the only place real Razorpay is called). The checklist is below. Webhooks cannot reach your laptop, so they are covered by signed sample payloads in tests and confirmed once on the deployed address.

## Your part

1. **Put the test keys in `.env` yourself** as `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` (I will not read `.env` and you should not paste the secret into chat). Test keys come from the Dashboard in Test Mode, Account and Settings, API Keys. The webhook secret is a string you choose when you add the webhook. In the Dashboard, leave payment capture on **automatic**, which is the default.
2. **Manual test checklist** (after I build it; on your laptop first, then iPhone Safari and Android Chrome): pay with `success@razorpay`; pay with `failure@razorpay` and then with a card; Visa `4100 2800 0000 1007` with any CVV and future date, then the mock bank's Success button; a declined test card; close the window and press Pay again; pay and close the tab at once, then reopen the site and watch the order appear; cancel a paid order and check the refund in the Dashboard (Test Mode, Refunds); two browsers going for the last unit; then in the admin area find each of those payments and refunds, and cancel and refund one order.
3. **After the first deploy:** add the webhook in the Dashboard (the API address plus `/api/v1/payments/webhooks/razorpay`; events `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`) and send one test payment.
4. **Going live** is not part of this spec. When you want it: activate the account (KYC and the website address), review the policy pages with a professional (they are drafts), change the "demo shop" wording, set live keys and `ALLOW_LIVE_PAYMENTS=true`, allowlist Razorpay's webhook IPs, and make one small real UPI payment on your iPhone and one on your Android phone (app switching cannot be tested before this).

## Tasks

Each step ends with its tests passing and a local commit on `feature/razorpay`.

0. Confirm the questions (you).
1. **Stock reservation** (RZP-16), with the fake provider. It is useful on its own and needs no Razorpay account.
2. **Port v2** and the fake adapter (resume, check, verifyReturn, new webhook kinds, refund shape); extend the contract test.
3. **Payment data and states:** new fields and indexes, timeline, one open payment per shopper, the new transitions.
4. **Checkout service:** resume on a repeated key, confirm, throttled check on read, open-payment endpoint, replace-and-settle, refund on cancel, webhook kinds and the unknown-order rule.
5. **Sweeper:** service, internal endpoint, GitHub workflow, retry of refunds.
6. **Razorpay adapter** and local stub, settings and mode rules, registry line, `.env.example`, `render.yaml`.
7. **Shopper screens:** launcher, Razorpay panel, reservation message, in-progress notice, order detail, privacy page.
8. **Admin screens:** payments list and detail, payment block on the order, cancel and refund, permissions.
9. **End-to-end tests** in all browser projects, then a run against your test keys, including the CSP.
10. **Documents:** `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DATA-MODEL.md`, `docs/SECURITY.md`, `docs/OPERATIONS.md`, `docs/SETUP.md`, `docs/SCREENS.md`, `docs/CONTENT.md`, `docs/TEST-PLAN.md`, `Build plan.md`, `DECISIONS.md`.
11. Full verification, then you run the manual checklist. Merge to `main` only when you say so.

## Open questions

None. Q107 to Q121 are confirmed (`DECISIONS.md` entry 159).
