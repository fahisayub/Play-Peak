# Play Peak test plan

**Status: confirmed, 2026-12-15.** Build plan step 0.10. A requirement is done when its cases pass.

## 1. Levels and tools

| Level | Tool | Covers | Runs |
| --- | --- | --- | --- |
| Unit | Vitest | Rules and helpers, with fake ports | Every pull request |
| Contract | Vitest | One suite every adapter of a port must pass | Every pull request |
| Integration | Vitest, Supertest, in-memory replica set | Endpoints, repositories, transactions | Every pull request |
| End to end | Playwright, with axe | Journeys and accessibility, in Chromium (the installed Chrome), Firefox and WebKit (Safari's engine), plus a Pixel and an iPhone phone profile | Every pull request |
| Responsive | Playwright, our own measuring function | Every route at the quick set of sizes in every browser; `bun run e2e:responsive` runs all sizes, zoom widths, breakpoint edges and larger text | Quick set with every run; full set before a release |
| Speed | Lighthouse CI | Home, list, product | Every pull request |
| Manual | A real iPhone and a real Android phone, keyboard, screen reader | `docs/QUALITY.md` §4 and the real-phone checklist in spec 006 | Each phase |

**Browsers (spec 006).** Every browser family has to work: Chromium (Chrome, Edge, Samsung Internet, Opera), Firefox and Safari. All three engines run the end-to-end suite (`bun run e2e` runs one project after another, each with a fresh database; `--project=webkit` runs one). Every browser on an iPhone is WebKit underneath, so WebKit stands for iPhone browsers too. Playwright's WebKit is not iOS Safari: keyboard, address bar and real touch need a real iPhone, so those are on the manual list. A browser that cannot start on the machine is reported as SKIPPED, loudly, and is never counted as a pass. Firefox and WebKit are a one-off download (`npx playwright install firefox webkit`). The supported floor is Chrome and Edge 111, Safari and iOS 16.4, Firefox 128 (`docs/DESIGN.md` section 4).

Tests never use production data or a real payment provider. Each test creates what it needs. The clock is controllable.

## 2. Cases by requirement

"E2E" also means an integration test covers the rules.

| ID | Cases | Level |
| --- | --- | --- |
| AUTH-1 | Sign up works; duplicate email refused; short password refused; a sent role is ignored | E2E |
| AUTH-2 | Log in and out; wrong email and wrong password give the same message; signed-out requests get 401 | E2E |
| ACC-1 | Edit name; change password; close account removes details and reviews, updates ratings and keeps orders; last admin refused | Integration |
| ACC-2 | Other sessions end after a password change | Integration |
| CAT-1 | 12 a page; no repeats or gaps across pages; archived hidden; out of stock labelled | Integration |
| CAT-2 | Partial and mixed-case search; special characters; empty result message | Integration |
| CAT-3 | Each filter and combinations; age 8 with 2 to 4 players; address restores filters; clear all; a choice with no match shows the closest games, never a blank page; every age and players pair in the seed data has a match except Base Camp 3 with 5 or more players, the known gap (checked by a script over the seed) | E2E and unit |
| CAT-4 | Every field and the small-parts warning shown | E2E |
| CAT-5 | Category address lists only that category; unknown returns 404 | Integration |
| CAT-6 | "Only N left" at 5, not at 6 | Unit |
| HOME-1 | Pickers lead to the right list; newest products shown | E2E |
| CART-1 | Add, change, remove, clear; limits 10 and 50; never above stock; persists on a second device | E2E |
| ADDR-1 | Add, edit, delete; limit 10; another user's address returns 404 | Integration |
| ADDR-2 | Use my location: fills city, state and PIN and nothing else; partial answers; state spellings matched; PIN only when exactly 6 digits; refusal, timeout, nothing found, outside India (no call made) and service down each give their own message; visitor 401; 10 a minute per person; position only in the body; saves nothing; header `Permissions-Policy: geolocation=(self)`; adapter contract for the fake, Nominatim and LocationIQ (stubbed), spacing, timeout, cache; fallback to the next service with the failure logged (provider and reason, no position or key); the credit links; settings refuse `locationiq` without a key (spec 009) | Unit, Integration, E2E |
| DEAL-1 | One board game: no discount; two (or two copies) 10% off to the paisa, shared to the lines exactly, same in any order; mixes and unavailable lines; suggestions ranked by age, players, rating, price, with honest `match` and none unless exactly one board game; payment charges the discounted total and keeps the deal on payment and order; a total that moved is refused with `CART_CHANGED` and creates nothing; old orders read as no discount; the deal's category found by address and a miss not remembered; cart states (prompt, add by tap only, applied, ended, no nagging), product-page and category lines, checkout and order rows; no sideways scroll at 375, 768 and 1440 | Unit, Integration, E2E |
| GIFT-1 | Wrap priced by the server (₹49 once, with and without a deal, repeated key); style and message copied onto payment and order; unticked sends nothing; a moved or wrongly added total is refused with `CART_CHANGED` and creates nothing; unknown style, 151 characters (emoji as one), huge or non-text message refused; old orders read as no wrap; the admin sees it; message shown as text never markup; unticked by default, style required, counter and preview, paste cut to 150, Enter adds no line; examples dialog (four labelled photos, arrow keys, Escape, choose); no sideways scroll at 375, 768, 1440 | Unit, integration, E2E |
| CHK-1 | Failure creates no order and keeps the cart; retry with a new key succeeds | E2E |
| CHK-2 | Stock drops, cart empties; same key twice gives one order; price change blocks | E2E |
| ORD-1 | Own orders only; prices stay as paid after a product edit; history times shown | E2E |
| ORD-2 | Cancel while Placed restores stock once; twice and after Packed refused | Integration |
| ADM-1 | Create with images; appears on store within 60 seconds; stale save refused; box ages 4, 6 and 10 give stages 5, 8 and 12 | Unit, E2E |
| ADM-2 | Never-ordered deleted with its image; ordered archived; restore | Integration |
| ADM-3 | Duplicate name refused; delete refused while used, including by archived products | Integration |
| ADM-4 | Each next step works; skips and reversals refused | Integration |
| ADM-5 | Disable ends sessions and blocks login; own account refused | Integration |
| ADM-6 | Search, filters and "Load more" with no repeats | Integration |
| ADM-7 | Team: add by email, change, remove, own role refused, last admin kept (also when two admins remove each other at once), every change recorded, a record-less change impossible, command path | Integration, E2E |
| ADM-8 | Sidebar lists only permitted pages; menu on a phone; a page without the permission shows not-found with status 404 | E2E |
| ROLE-1 | Every admin endpoint as visitor (401), shopper (403), manager and admin per the permission map; unknown admin path never 404 to a shopper | Integration |
| ROLE-2 | Every private page redirects a visitor to log in and back; each page has its own guard; the list of private pages matches the folders | Unit, E2E |
| SEO-1 | Metadata, canonical, structured data, sitemap, `noindex` switch, filter rules, real 404 | E2E |
| INFO-1 | Four pages reachable from the footer | E2E |
| PRIV-1 | No analytics request before Accept or after Decline; shop works either way; choice remembered and changeable | E2E |
| OPS-1 | CI blocks a failing change; events, page addresses and error reports carry no personal data; no analytics before accept; Clarity absent from private pages; each tool switches off by setting | CI, Integration, E2E |
| REV-1 | Only published reviews show; average and count match them; none shows "No reviews yet" and no rating markup | Integration, E2E |
| REV-2 | Refused before delivery and for another person's order; one per product; edit returns it to waiting and lowers the totals; delete; script text shown as plain text | Integration, E2E |
| REV-4 | Summary from 3 reviews with words; never from a page view; rewritten after a change, at most once per 10 minutes and 100 a day; hidden at once when a used review is rejected or edited; tags only from the closed list and with 2 reviews; bad answers retried once then dropped; every failure quiet; only stars and words sent; injected review text stays data; the next writer answers when the first fails; admin hide, show and regenerate by role; the card on desktop and phone | Unit, integration, E2E |
| RSP-1 to 13 | Every route (listed, and checked against the app's folders) at every size: nothing past the edge, no target under 44 (24 on desktop), no field text under 16px, pinned things at most a quarter of the height and none on a screen under 600px tall, no cut-off text, pictures with sizes and not far larger than shown, content at most 1200 wide, no line over 75 characters; zoom widths, both sides of each breakpoint and larger text in the full set; a page that breaks each rule is caught; sign-in, checkout and a purchase in WebKit and on the phone profiles | E2E |
| REV-3 | Publish, reject and take down; a shopper is refused; publishing an edited version is refused | Integration |

## 3. Cases that cut across

| Area | Cases |
| --- | --- |
| Concurrency | Two buyers, one item: one order, the other refused or refunded. Webhook and request completing together: one order. Publishing one review twice counts it once |
| Double click | Same key while the first payment is pending returns `processing` and ends on the one order (API); in the browser Pay is disabled while submitting and two clicks send one request (Playwright) |
| Interrupted account close | Stop after the reviews are removed, run close again: the account ends anonymised, ratings correct, sessions ended |
| Identity port | One contract suite for all 10 operations, run against the fake and the Better Auth adapter |
| Refund retry | The daily job retries `refund_pending`: it ends `refunded`, or stays pending when the refund fails again, and never refunds twice |
| Settings | CI fails when a name in `.env.example` is missing from the settings schema, or the reverse |
| Hosting (manual, Phase 2.7) | Through the web address (the API is not public), the rate limit sees the real visitor address; the first request after the service sleeps either completes or shows the waking message (timeouts set from the measurement) |
| Razorpay (spec 007) | `RZP-1` to `RZP-16` in the spec, in four layers: the adapter against a stand-in Razorpay (`apps/api/test/razorpay-stub.ts`: signatures, duplicate receipt, timeouts, wrong amount, refund idempotency), the whole shop against it (`razorpay-wiring.test.ts`), component tests for the window, panel and admin screens, and Playwright with a stand-in for Razorpay's window (`razorpay-buy`, `razorpay-orders`: pay, close and pay again, paid with the tab shut, shopper cancel, admin cancel and refund, second shopper blocked while the first pays), in Chrome, Firefox, WebKit and the phone profiles. Manual with real test keys: the checklist in `docs/SETUP.md` §7a, the Content Security Policy, a real phone |
| Delayed payment | Success later; duplicate event; events out of order; bad signature; crash before commit then retry; stock gone gives a refund; refund failure stays `refund_pending` |
| Access | Every row of `docs/SECURITY.md` §1; direct calls to the API with forged headers |
| Dates | Orders just before and after midnight in India; server in another zone shows the same text |
| Money | Totals in whole paise; `₹1,29,900` grouping |
| Uploads | Too big, wrong type, renamed file, key not issued by the server |
| Vendors down | Database, storage or payment unavailable gives a clear error and no partial data |
| Limits | Oversized body, page size above the maximum, rate limit with `Retry-After` |

## 4. Definition of done (PRD §11)

Run all seven checks on the live site and record the date and result of each. A release needs: all automated checks green, manual checks done, and no open defect that loses money, data or access.
