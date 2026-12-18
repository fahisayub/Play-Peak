# Play Peak security, privacy and legal

**Status: confirmed, 2026-12-15.** Build plan step 0.9. The legal notes are a checklist for a professional, not legal advice.

## 1. Who can do what

The API enforces this on every request. "Own" means filtered by the signed-in user id; anything else returns 404.

| Endpoints | Visitor | Shopper | Manager | Admin | Disabled user |
| --- | --- | --- | --- | --- | --- |
| Catalogue, health | Yes | Yes | Yes | Yes | As a visitor |
| Published reviews | Yes | Yes | Yes | Yes | As a visitor |
| Write, edit, delete a review | 401 | Own, delivered purchases | Own, delivered purchases | Own, delivered purchases | 401 |
| Sign up, log in | Yes | | | | Refused at log in |
| Cart, addresses, checkout | 401 | Own | Own | Own | 401 |
| Orders, payments | 401 | Own | Own | Own | 401 |
| Account | 401 | Own | Own | Own | 401 |
| `/admin/products`, `categories`, `uploads` | 401 | 403 | Yes | Yes | 401 |
| `/admin/orders`, `/admin/reviews` | 401 | 403 | Yes | Yes | 401 |
| `GET /admin/customers` | 401 | 403 | Yes | Yes | 401 |
| `PATCH /admin/customers/:id` (disable) | 401 | 403 | 403 | Yes | 401 |
| `/admin/team` | 401 | 403 | 403 | Yes | 401 |
| Payment webhooks | Valid signature only, whoever calls | | | | |
| Payments list and detail | 401 | 403 | 403 | View | View |
| Refund again, cancel and refund | 401 | 403 | 403 | 403 | Yes |
| Sweep (`/internal/payments/sweep`) | Internal key only, whoever calls | | | | |

Which role may use which `/admin` endpoint is one permission map in `packages/shared`; the table above follows it, and an automated test walks every endpoint as each role. On web pages a person without the permission sees the not-found page, and a visitor is sent to log in.

Disabling ends all sessions, so the next request is 401. An automated test walks every row.

## 2. Threats and defences

| Threat | Defence |
| --- | --- |
| Password guessing | Rate limit by visitor (slows, never locks an account). A limit by email is deferred to before real sales, with two-step admin sign-in (Q49) |
| Faked visitor address to dodge limits | The API is public, so set proxy trust exactly and test both through the web app and directly |
| Reading another person's data | Every owned query includes the user id |
| Making yourself admin | Role, user id and prices are dropped from all input. Roles change only through the team service: not your own, never leaving zero admins, every change recorded. Better Auth's own admin routes are not exposed |
| Tampered price | Server reads prices; client values ignored |
| Database query injection | Shared schemas accept only expected types; an object where text belongs is rejected; search text is escaped |
| Script injection | React escaping; no raw HTML from data; structured data escaped |
| Forged requests from another site | `SameSite=Lax`, JSON only, `Origin` checked |
| Redirect to a hostile site | `next` must be a path on this site, starting with a single `/` |
| Framing the site | `frame-ancestors 'none'` |
| Hostile upload | See §3 |
| Fake payment confirmation | Signature over the raw body; duplicate events ignored |
| Free goods through the fake provider | The API refuses to start with `fake` in `ENABLED_PAYMENT_PROVIDERS` when `NODE_ENV=production`, alone or beside Razorpay (spec 010, PAY-10; before 2026-12-18 it was refused only beside a real provider, so a live shop set to `fake` alone gave free orders); `delayed` is accepted outside production only |
| Real money by mistake | Razorpay live keys (`rzp_live_`) are refused unless `ALLOW_LIVE_PAYMENTS=true`; the go-live steps are in `docs/SETUP.md` |
| A forged "I paid" from the browser | The browser's proof is checked with Razorpay's signature and then Razorpay is asked directly; only its answer makes an order. Amount and currency are checked before capture |
| Webhook secret or key leaked | The webhook needs its own secret; rotate it in Razorpay and Render (`docs/OPERATIONS.md`) |
| Staff abuse of refunds | Only admins move money; each refund, retry and cancel is on the payment's timeline with who and why; refunds are keyed by payment id so a repeat pays once |
| Overselling, double orders | Conditional stock update, unique keys, transaction |
| Fake or paid reviews | Delivered purchases only, one per product, checked by an admin |
| Publishing words the admin never saw | Version check when publishing |
| Personal details or abuse in a review | The form warns; plain text only; nothing shows before an admin publishes it |
| Leaked secrets | Secrets only in host settings; never in Git or browser code; rotate on any exposure |
| Vulnerable packages | Lockfile, dependency audit in CI, updates reviewed |
| Heavy requests | Size and page limits, query time limit, rate limits |
| Using the location lookup to burn the map service's allowance, or to reach another host | Signed in only, 10 a minute per person, one call a second and at most 5 waiting for the whole shop, a fixed host with only numbers sent, answers checked with a schema before use |
| Another site asking for the visitor's location through ours | `Permissions-Policy: geolocation=(self)` on every page |
| Misuse of the internal key | It only relaxes rate limits, grants no access, is compared in constant time and is never sent to browsers |

**Headers:** HTTPS with HSTS, `X-Content-Type-Options: nosniff`, a strict referrer policy, `Permissions-Policy: geolocation=(self)`, and a Content Security Policy allowing only our own site, the image storage and the addresses of the analytics and error tools that are switched on. Each adapter lists its own addresses, so removing a tool removes them. Version 1 allows inline scripts, because per-request nonces force every page to render on demand ([Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy)).

**Sessions and passwords:** 7 days, renewed with use; ended on password change, disable and account closure. Passwords 8 to 128 characters, hashed by Better Auth.

**Admin:** created by the seed from environment settings; change that password at first sign-in. Two-step sign-in is required before real sales. Admin changes are recorded (`updatedBy`, `statusHistory`, and a log line for delete and disable).

## 3. Uploads

- The server chooses the storage key (`products/<random id>.<ext>`) and accepts on save only keys it issued.
- JPG, PNG or WebP, up to 2 MB. No SVG.
- After upload the server checks the stored size **and reads the first bytes to confirm the real format**. The stored content type is only what the uploader claimed. Failures are deleted.
- Images are public and served with `nosniff`.

## 4. Personal data

| Data | Why | Seen by | On account closure |
| --- | --- | --- | --- |
| Name, email | Account | Owner, admins | Removed |
| Password hash, sessions | Sign-in | Nobody reads them | Removed |
| Addresses (name, phone, address) | Delivery | Owner | Removed |
| Device position, only when "Use my location" is pressed | Fill in city, state and PIN code | Our server for that one request, then LocationIQ and, if it cannot answer, OpenStreetMap's Nominatim service (the position rounded to about 11 metres, from our server, with no name or account; the LocationIQ key is a server secret and never reaches the browser) | Never stored, so nothing to remove |
| Cart | Shopping | Owner | Removed |
| Gift message (up to 150 characters, only when gift wrap is chosen) | Written on the card in the parcel | Owner, admins on the order | **Kept** with the order |
| Orders and payments, with a copy of the address | Record of sale | Owner, admins | **Kept** |
| Reviews (stars, words, first name) | Help other parents choose | Everyone once published; writer and admins before | Removed |
| Published review stars, title and text, **without the name**, sent to Google's Gemini service (spec 005) | To write the "Customers say" summary | Google (on the free tier it may keep and read them and use them to improve its products; on the paid tier it does not) | Not stored by us beyond the summary; the summary goes when too few reviews remain |
| Logs (request id, user id, address of the visitor) | Running the service | Operators | Expire with the host |
| Page visits, clicks and recordings (Google Analytics, Microsoft Clarity) | Improving the shop | Operators, Google, Microsoft | Not linked to accounts; kept by the tool |
| Error reports (Sentry) | Fixing faults | Operators, Sentry | Expire with the tool's plan |

- **Nothing about the child is stored.** The age filter is in the page address only. Analytics must not record it against a person.
- No card details ever reach our servers.
- Analytics and error tools receive no name, email, phone, address, user id, order number or search text. The full rules are in `docs/OPERATIONS.md` §6 and §7.
- Analytics loads only after the visitor accepts the banner (PRIV-1).
- Logs never contain passwords, cookies, delivery addresses, phone numbers or emails.
- **Device position** (spec 002): asked only after a press; sent in a POST body, never a web address, so access logs and the analytics page address cannot hold it; rounded to 4 decimals on the server; used for one lookup and dropped; never in a log line, error report, analytics event or database; the adapter's errors never quote it. The in-memory answer cache holds a rounded spot with its city, state and PIN, not a person. Only a signed-in person can ask, 10 times a minute.
- **AI review summary** (spec 005): the key is read only from `GEMINI_API_KEY` on the API and sent only in the `x-goog-api-key` header; it is never in a URL, a log, an error, Sentry, the web app or a test. Only stars, title and text of published reviews and the product name leave the shop, never a name, id, email, order or date. Review text is untrusted input: it goes to the model as quoted data with an instruction to ignore orders inside it, the model has no tools or links, and its answer must fit a fixed shape and pass our checks (closed tag list, 2 to 3 sentences, no link, markup, line break or digit, tag counts possible) before it is stored; it is shown only as text. A summary is hidden at once when a review it used is removed or edited, and the team can hide one. OWASP says injection cannot be fully prevented, so these checks and the Hide button are the safety net. Failures are logged as short codes, never with review text or Google's words.
- **Gift message** (spec 004): plain text only, stored on the payment and the order, shown as text everywhere (never as markup, in the shopper's pages, the admin order and the preview), never written to a log line, never sent to analytics or error tools; it can hold what the shopper chooses to write, so it is named on the privacy page.
- How long orders are kept is for a professional to set; until then they are kept.
- People can ask to see, correct or erase their data through the contact page; answer within a stated time.

## 5. Incidents

1. Contain: rotate secrets, end sessions, switch off the affected part.
2. Find what was reached, using logs.
3. Notify the people affected and the authorities within the legal deadlines.
4. Fix, add a test, write down what happened.

Name one responsible person before launch.

## 6. Before real sales: check with a professional

Version 1 takes no real money. These come from secondary sources or general knowledge and must be confirmed.

- [ ] **Toy safety:** the Toys (Quality Control) Order requires BIS certification and the ISI mark for covered toys, and sources say it applies to online sellers ([India Briefing](https://www.india-briefing.com/news/bis-toy-certification-india-manufacturers-importers-guide-44957.html/)). Stock only certified toys.
- [ ] **Price and discount display (bundle deal):** [India's 2023 dark-patterns guidelines](https://pib.gov.in/PressReleasePage.aspx?PRID=1983994) name false urgency, basket sneaking and drip pricing; the shop has no timers, scarcity text, pre-added items or hidden conditions, and the total charged must equal the total shown (`CART_CHANGED`). Reports describe an e-commerce rule from 1 January 2027 that requires a "prior price" (the lowest of the last 30 days) next to an advertised price cut, with sources disagreeing on the notification date; I have not read the notice. The shop never strikes out a price, but ask whether a percentage-off offer needs it.
- [ ] **AI review summary** (spec 005): the Gemini terms (effective 23 March 2026) say the free tier lets Google use what is sent and that people may read it, require the paid tier when the service is made available to users in the EEA, Switzerland or the UK, and say the API client must not be directed at or likely used by under-18s. I read the shop (parents, India, a server-side call) as fine but this is not legal advice. Also check whether the label "AI-generated from customer reviews" and a summary of reviews fit India's rules on reviews and on AI content, which I could not confirm for text. Turn on billing before real sales (Build plan).
- [ ] **Online reviews:** [IS 19000:2022](https://pib.gov.in/PressReleasePage.aspx?PRID=1882828) covers how reviews are collected, checked and published. It began as voluntary; a [2026 BIS scheme document](https://www.bis.gov.in/wp-content/uploads/2026/02/scheme-online-review-Feb-26.pdf) reads as if publishers must follow it. Not confirmed either way, and I have not read the standard itself.
- [ ] **Data protection:** the DPDP Rules 2025 take full effect around May 2027 ([summary](https://www.sansalegal.com/post/how-to-comply-with-the-dpdp-act-2023-before-the-may-2027-enforcement-deadline)): notice and consent, breach notification, data requests. Under-18s need verifiable parental consent, so limit accounts to adults and collect nothing from children.
- [ ] **E-commerce rules** (not verified here): seller details, grievance officer, country of origin, return and refund terms.
- [ ] **Packaged goods labelling** (not verified here): maximum retail price, maker or importer.
- [ ] **CERT-In incident reporting** (not verified here): I understand the deadline is as short as 6 hours.
- [ ] **Gift wrap fee (spec 004):** India's dark-pattern rules name basket sneaking (a pre-ticked paid add-on); the shop never pre-ticks the wrap, shows ₹49 in the checkbox label, the summary and the Pay button, and checks the total (read from the draft guidelines and press reports, not the final notified text). Confirm that a gift wrap fee disclosed this way is allowed.
- [ ] GST and invoicing, including whether the ₹49 wrap is inclusive of GST and how it is shown on an invoice.

## 7. Pages required

| Page | Must say |
| --- | --- |
| Privacy | The table in §4, purposes, retention, rights, contact; name Google, Microsoft, Sentry and OpenStreetMap (the location lookup) and say how to decline |
| Terms | Accounts for adults (18+), prices, orders, cancellation, review rules |
| Shipping and returns | What is offered; say plainly that version 1 ships nothing |
| Contact | Email or form, grievance contact, response time |

## 8. Accepted risks for version 1

- No email, so addresses are not verified and passwords cannot be reset.
- Sign up reveals that an email is already registered, as the PRD requires; rate limits slow misuse.
- Inline scripts are allowed by the security policy.
- Seed products use their makers' names and pictures without written permission. The demo is not indexed; get permission or use our own photos before real sales.
- Clarity recordings can show the age filter a visitor chose, tied to an anonymous browser id. Clarity hides address parameters only on request to its support ([Clarity FAQ](https://learn.microsoft.com/en-us/clarity/faq)); ask for `age` and `q`.
- Rate limit counters reset when the server restarts.

## 9. Checks before launch

- [ ] Access test passes for every row in §1
- [ ] No secrets or personal details in Git history, since the repository is public (`docs/RULES.md` §8); audit clean or exceptions noted
- [ ] Headers and cookies checked on the live site
- [ ] Logs inspected for personal data
- [ ] One Clarity recording, one analytics report and one Sentry error inspected for personal data
- [ ] One backup restored
- [ ] Payments (spec 007): test-mode run done with the manual checklist; webhook registered and one event delivered; a payment made then refunded by an admin; **a Content Security Policy is added that allows `https://checkout.razorpay.com` for scripts and `https://*.razorpay.com` for frames, connections and images** (the shop sets none today, DECISIONS 164); live keys only after the go-live list in `docs/SETUP.md`
