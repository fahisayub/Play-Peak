# Play Peak API specification

**Status: confirmed, 2026-12-15.** Build plan step 0.6. Behaviour comes from `docs/PRD.md`, fields and limits from `docs/DATA-MODEL.md`. Exact schemas will live in `packages/shared`.

## 1. Conventions

- Base path `/api/v1`, plus `/api/auth` (Better Auth) and `/api/health`.
- JSON in and out. Request bodies up to 100 KB. Unknown body fields are dropped.
- Success: `{ "data": …, "meta": … }`. Error: `{ "error": { "code", "message", "fields"? } }`.
- Sign-in is a secure, HTTP-only, `SameSite=Lax` cookie. Requests that change data must send `Content-Type: application/json` and an allowed `Origin`. Provider webhooks are exempt and checked by signature.
- Amounts: `priceMinor` with `currency`. Dates: ISO 8601 UTC. Ids: strings; a malformed id is 404.
- Access below: **P** anyone, **S** signed in (any role), **A** staff, each admin endpoint with its own permission (`catalogue:manage`, `orders:manage`, `reviews:moderate`, `customers:view`, `customers:disable`, `team:manage`), **W** payment provider.

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Check the highlighted fields.",
             "fields": { "pin": "Enter a 6-digit PIN." } } }
```

### Error codes

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad input |
| 401 | `UNAUTHENTICATED` | Signed out |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED` | Wrong role, disabled |
| 404 | `NOT_FOUND` | Missing, or not yours |
| 409 | `OUT_OF_STOCK`, `STOCK_RESERVED` (other shoppers are paying for the units), `CART_CHANGED`, `PRODUCT_UNAVAILABLE`, `PAYMENT_FAILED`, `INVALID_STATE`, `DUPLICATE`, `CATEGORY_IN_USE`, `STALE_VERSION`, `STALE_STOCK`, `LIMIT_REACHED`, `REVIEW_NOT_ALLOWED` | Conflicts |
| 429 | `RATE_LIMITED` | With `Retry-After` |
| 500 | `INTERNAL` | No internal detail |
| 503 | `LOOKUP_UNAVAILABLE` | The map service behind "Use my location" cannot answer |
| 503 | `SUMMARY_UNAVAILABLE` | Admin asked for a new "Customers say" summary but no AI service is set up |

### Rate limits

| Endpoint | Limit |
| --- | --- |
| Sign in, sign up, change password, close account | 5 a minute per visitor |
| `POST /orders` | 10 a minute per user |
| Save or delete a review | 5 a minute per user |
| Upload URL | 30 a minute per admin |
| `POST /addresses/locate` | 10 a minute per user (it asks an outside service) |
| Public reads | 120 a minute per visitor |
| Everything else signed in | 120 a minute per user |

The web server renders pages by calling the API from one address. It sends a secret `X-Internal-Key` (`INTERNAL_API_KEY`) so its public reads are not limited as one visitor. The key never reaches the browser. `trust proxy` is set to the exact number of proxies, so visitors cannot fake their address.

## 2. Sign-in (Better Auth)

| Endpoint | Access | Body |
| --- | --- | --- |
| `POST /api/auth/sign-up/email` | P | name, email, password (8 or more). Any role sent is ignored |
| `POST /api/auth/sign-in/email` | P | email, password |
| `POST /api/auth/sign-out` | S | |
| `GET /api/auth/get-session` | P | |
| `POST /api/auth/update-user` | S | name |
| `POST /api/auth/change-password` | S | currentPassword, newPassword, `revokeOtherSessions: true` |

These paths and their response shapes belong to Better Auth; confirm them against the installed version. Only `apps/web/src/features/auth/` may know them, so the library can be replaced.

## 3. Catalogue (P)

### `GET /products`
Query: `q` (up to 80), `age` (3, 5, 8, 12), `playersMin`, `playersMax`, `category` (slug), `priceMin`, `priceMax` (minor units), `page` (1), `pageSize` (12, max 48). Archived products never appear.

```json
{ "data": [ { "id": "…", "slug": "river-race", "name": "River Race",
    "priceMinor": 69900, "currency": "INR", "imageUrl": "…", "minAge": 5,
    "minPlayers": 2, "maxPlayers": 4, "playTimeMin": 20, "playTimeMax": 30,
    "hasSmallParts": true, "inStock": true, "ratingAverage": 4.5, "ratingCount": 12,
    "updatedAt": "2026-12-15T09:30:00.000Z" } ],
  "meta": { "total": 14, "page": 1, "pageCount": 2 } }
```

### `GET /products/closest`
For the empty result screen (docs/SCREENS.md, Q43). Same filters as the list, without `page` and `pageSize`. Returns up to 3 of each kind, with the other filters still applied:

```json
{ "data": { "fewerPlayers": [ …list shape… ], "olderChildren": [ …list shape… ] } }
```

- `fewerPlayers`: the chosen age or younger, but with fewer players than wanted (`maxPlayers` below `playersMin`), most players first. Needs `age` and `playersMin`.
- `olderChildren`: a player count that fits, but made for an older stage (`minAge` above `age`), youngest first. Needs `age` and a players choice.
- A heading that does not apply is an empty list. An unknown `category` gives two empty lists.

### `GET /products/:slug`
The list shape plus description, brand, sku, gtin (if set), countryOfOrigin, boxAge, images, stock, category `{ name, slug }`. Archived: 404.

`ratingAverage` has one decimal and is `null` while `ratingCount` is 0.

### `GET /products/:slug/reviews`
Query: `page` (1), `pageSize` (10, max 50). Published only, newest first: `[ { id, authorName, rating, title, body, createdAt } ]` with the usual page `meta`. Archived or unknown product: 404.

### `GET /products/:slug/review-summary`
The stored "Customers say" summary: `{ text, tags: [ { aspect, value, label, tone } ], reviewCount, updatedAt }`, or `null` when there is none, it is hidden, fewer than 3 reviews with words exist, or a review it used was removed or edited. It only reads what is stored and never calls the AI service. `tone` is `good`, `neutral` or `watch`; `label` is our wording ("Rules: confusing"). Unknown product: 404.

### `GET /categories`
`[ { id, name, slug, description } ]`

The home page's newest products use `GET /products?pageSize=4`. The sitemap reads the list page by page.

## 4. Cart (S)

| Endpoint | Body | Returns | Errors |
| --- | --- | --- | --- |
| `GET /cart` | | Cart | |
| `GET /cart/count` | | `{ count }` for the header | |
| `GET /cart/suggestions` | | `{ forName, items }`: up to 3 board games that share the age group or player count of the one board game in the cart, each with `savingMinor` and `match` (`age_and_players`, `age` or `players`). Empty unless the cart holds exactly one board game that counts toward the deal | |
| `PUT /cart/items/:productId` | `{ quantity }` 1–10 | Cart | `OUT_OF_STOCK`, `STOCK_RESERVED`, `PRODUCT_UNAVAILABLE`, `LIMIT_REACHED` |
| `DELETE /cart/items/:productId` | | Cart | |
| `DELETE /cart` | | Empty cart | |

`PUT` sets the quantity, so repeating it is safe, and it records the current price as seen. Reading never records a price. `count` is the total quantity, not the number of lines. A cart holds up to 50 lines; a game that was deleted from the shop is dropped from the cart when it is read.

```json
{ "data": { "items": [ { "productId": "…", "name": "River Race", "slug": "river-race",
      "imageUrl": "…", "quantity": 2, "priceMinor": 69900, "priceSeenMinor": 64900,
      "lineTotalMinor": 139800, "discountMinor": 0, "inDeal": false, "stock": 6,
      "hasSmallParts": true, "problems": ["PRICE_CHANGED"] } ],
    "subtotalMinor": 139800, "discountMinor": 0, "totalMinor": 139800,
    "deals": [ { "id": "bundle-board-games", "label": "Bundle deal", "percentOff": 10,
      "eligibleUnits": 0, "minUnits": 2, "applied": false, "savedMinor": 0 } ],
    "currency": "INR", "canCheckout": false } }
```

`problems`: `PRICE_CHANGED`, `NOT_ENOUGH_STOCK`, `RESERVED` (there is stock, but other shoppers are paying for it), `UNAVAILABLE`. A line's `stock` is the units free to this shopper now.

**Bundle deal (spec 003).** `lineTotalMinor` is price times quantity before any deal; `discountMinor` on a line is its share of the deal; `inDeal` says the line counts toward it (a board game that can be bought). `subtotalMinor` is what the buyable lines cost, `discountMinor` what the deal takes off and `totalMinor` what will be paid. Any 2 board games (units, so two copies count) get 10% off every board game unit, worked out once in whole paise on the server (round half up) and shared back to the lines so they add up exactly. Unit prices never change. `deals` is a list so a second deal can be added later.

## 5. Addresses (S)

| Endpoint | Body | Errors |
| --- | --- | --- |
| `GET /addresses` | | |
| `POST /addresses` | name, phone, line, city, state, pin, country | `LIMIT_REACHED` |
| `POST /addresses/locate` | `{ lat, lng }` numbers (rounded to 4 decimals) | `{ city, state, pin }`, each text or `null`, at least one text; saves nothing. `VALIDATION_ERROR` (not numbers, outside India, or the map puts it in another country), `NOT_FOUND` (no address there), `LOOKUP_UNAVAILABLE` (503, map service cannot answer). A POST so the position never sits in a web address |
| `PATCH /addresses/:id` | any of the above | `NOT_FOUND` |
| `DELETE /addresses/:id` | | `NOT_FOUND`; answers `{ "outcome": "deleted" }` |

## 6. Checkout, payments and orders

### `GET /payment-providers` (S)
`[ { "id": "fake", "label": "Test payment", "mode": "demo" } ]`, the providers that support this country and currency. `mode` is `demo` (moves no money), `test` or `live`. The web app shows the matching panel.

### `POST /orders` (S)

```json
{ "addressId": "…", "expectedTotalMinor": 166720, "idempotencyKey": "uuid",
  "payment": { "provider": "fake", "simulate": "success" },
  "gift": { "style": "peak", "message": "Happy birthday, Aarav!" } }
```

`simulate` is `success` or `failure`; `delayed` is accepted outside production for tests. Prices are never read from the request. `expectedTotalMinor` is the total the shopper was shown; if the server's total is different the order is refused with `CART_CHANGED` and "Your total changed. Please review your cart.", and nothing is charged (spec 003, BUN-12).

**Gift wrap (spec 004).** `gift` is optional; absent means no wrap. `style` is `kraft`, `party` or `peak`; `message` is optional, at most 150 characters as people see them (an emoji counts as one), trimmed, line breaks and control characters turned into spaces or removed; more than 150, or more than 1000 raw characters, is a 400 `VALIDATION_ERROR`. The ₹49 (4,900 paise) is added by the server once per order and is never read from the request; `expectedTotalMinor` must include it. The order view gains `giftWrap: { style, label, priceMinor, message } | null`, and `totalMinor` includes the wrap (`subtotalMinor` is still the lines before any deal).

| Result | Status | Body |
| --- | --- | --- |
| Paid at once | 201 | `{ "status": "completed", "order": … }` |
| Needs another step | 202 | `{ "status": "requires_action", "paymentId", "provider", "clientData" }` |
| Same key, first payment still waiting | 202 | `requires_action` again with the same window data when the provider can reopen it (and the hold is renewed); the order itself (200) if it turns out to have been paid; otherwise `{ "status": "processing", "paymentId" }`, and the web app shows the confirming screen |
| Payment failed | 409 | `PAYMENT_FAILED`; cart kept |
| Blocked | 409 | `CART_CHANGED`, `OUT_OF_STOCK`, `STOCK_RESERVED`, `PRODUCT_UNAVAILABLE` |
| Empty cart | 400 | `VALIDATION_ERROR` |

Sending the same key again returns the first result (200 for a completed order). A new attempt after a failure needs a new key.

**One open payment per shopper (spec 007, RZP-8).** Starting a new checkout first asks the provider about the shopper's older waiting payment: if it was paid, that order is returned (200) and nothing new starts; otherwise it is closed ("Replaced by a newer checkout."). If the provider cannot be asked, `PAYMENT_FAILED` and nothing new starts.

### `GET /payments/:id` (S, owner)
`{ "status": "pending | completed | failed | refund_pending | refunded", "orderId"? }`. While the payment is waiting, the provider is asked directly at most once every 10 seconds, so a payment finishes even if the browser and the webhook both failed to tell us.

### `POST /payments/:id/confirm` (S, owner)
`{ "proof": { "razorpay_payment_id": "…", … } }`: up to 5 short text values the provider's window handed to the browser. The browser is never believed: the provider checks the proof and is asked directly, and only its answer makes an order. Answers like `GET /payments/:id`. A proof that does not belong to the payment is a 400 `VALIDATION_ERROR` and is reported. If the provider cannot be reached the payment stays `pending` and finishes later. For a payment we had already closed, paid money is refunded (`refunded`).

### `GET /payments/open` (S)
`{ "paymentId", "createdAt" }` for the shopper's payment that is still waiting, or `null`. Checkout uses it for "We are still confirming a payment you started."

### `POST /internal/payments/sweep` (internal key)
Not for browsers: it carries the shop's `X-Internal-Key` and is outside the origin check, like the webhooks (path `/api/v1/internal/payments/sweep`). Asks the provider about every payment waiting over 15 minutes (oldest 50), finishes paid ones, closes ones unpaid for 24 hours, and retries owed refunds. `{ "checked", "completed", "closed", "refunded" }`. Wrong or missing key is 401. Safe to run twice at once. Called every 15 minutes by `.github/workflows/sweep-payments.yml`.

### Webhook events
A provider's events are put into four kinds: **paid** (makes the order, or refunds money for a closed payment), **failed** (closes the payment; a provider whose failures are per attempt never sends it), **recheck** (something changed: ask the provider, then act as for paid) and **refund** (a refund we asked for finished, or one made outside the shop is noted on the payment's timeline and reported). An event for an unknown payment answers 500 while it is under 15 minutes old and 200 after, so unrelated traffic can never get a webhook switched off. A charge for a different amount or currency never becomes an order.

### `POST /payments/webhooks/:provider` (W)
Raw body. 200 when handled or already handled; 400 for a bad signature; 404 for an unknown or disabled provider; 500 so the provider retries (also when the payment is not known yet, because the event may arrive before our own record is written).

### Orders (S, owner)

| Endpoint | Returns | Errors |
| --- | --- | --- |
| `GET /orders?page&pageSize` (12, max 50) | id, orderNumber, createdAt, totalMinor, currency, status | |
| (order views) | Every order view also carries `paymentMethod` (`upi`, `card`, `netbanking`, `wallet`, `emi` or null, shown as "Paid by UPI"; never the provider's id) and, after a cancel, `refund: { status: "pending" \| "refunded" }` | |
| `GET /orders/:id` | items (each with `lineTotalMinor` before any deal and `discountMinor`), `subtotalMinor`, `discountMinor`, `deals` `{ id, label, percentOff, amountMinor }` (a copy, so later changes to the deal never alter it), `totalMinor` (what was paid), address, status, statusHistory `{ status, at }`. Orders made before the bundle deal read as no discount | `NOT_FOUND` |
| `POST /orders/:id/cancel` | Order. The stock goes back and the whole amount is refunded (a failed refund stays owed and is retried) | `INVALID_STATE` unless Placed |

## 7. Reviews (S, own)

| Endpoint | Body | Returns | Errors |
| --- | --- | --- | --- |
| `GET /reviews/mine/:productId` | | `{ canReview, review }`; `review` is null or `{ rating, title, body, status }` | `NOT_FOUND` |
| `PUT /reviews/mine/:productId` | `{ rating, title?, body? }` | The review, now `pending` | `REVIEW_NOT_ALLOWED` without a delivered order, `PRODUCT_UNAVAILABLE` |
| `DELETE /reviews/mine/:productId` | | `{ "outcome": "deleted" }` | `NOT_FOUND` |

`PUT` creates or replaces, so repeating it is safe. The server finds the delivered order and takes `authorName` from the account; neither is read from the request. Own-review data is never cached.

## 8. Account (S)

### `POST /account/close`
`{ "password": "…" }`. Anonymises the account, removes cart, addresses and reviews, ends all sessions. Orders stay. The last admin account cannot be closed (`INVALID_STATE`).

## 9. Admin (A)

| Endpoint | Input | Returns and errors |
| --- | --- | --- |
| `GET /admin/products` | `q` (name or SKU), `category` (the slug), `archived` (`true`, `false`, or left out for both), `page`, `pageSize` (20, max 100) | Product plus `archived`, `hasOrders`, `heldUnits` (units shoppers are paying for right now), `version` |
| `POST /admin/products` | All product fields, with `images` as a list of uploaded keys; `minAge` is set from `boxAge` | 201; `DUPLICATE` |
| `GET /admin/products/:id` | | Full product |
| `PATCH /admin/products/:id` | Changed fields and `version`; with `stock`, also `stockWas` (the stock that was read). An unchanged stock is not written | `STALE_VERSION`, `STALE_STOCK` (the stock moved since it was read), `DUPLICATE` |
| `DELETE /admin/products/:id` | | `{ "outcome": "deleted" | "archived" }` |
| `POST /admin/products/:id/restore` | | Product |
| `GET /admin/categories` | | With `productCount` |
| `POST /admin/categories`, `PATCH /admin/categories/:id` | name, description | `DUPLICATE` |
| `DELETE /admin/categories/:id` | | `CATEGORY_IN_USE` |
| `GET /admin/orders` | `status`, `cursor`, `limit` (20, max 100) | Rows with customer name; `meta.nextCursor` |
| `GET /admin/orders/:id` | | Order with `payment` (provider, `method`, outcome, `paymentId`, `providerPaymentRef`, `status`, `refundedAt`) and history |
| `PATCH /admin/orders/:id/status` | `{ "status": "packed" }` | `INVALID_STATE` unless it is the next status |
| `POST /admin/orders/:id/cancel` | `{ "reason" }` (3 to 200 characters) | Admin order. Cancels a **Placed or Packed** order: the stock goes back and the whole amount is refunded; who and why go on the payment's timeline. `INVALID_STATE` for any other status. `payments:refund` (admins) |
| `GET /admin/payments` | `status`, `q` (order number, shopper email, or a payment or provider id), `cursor`, `limit` (20, max 100) | Rows: `id`, `createdAt`, `customerName`, `amountMinor`, `currency`, `method`, `status`, `order`; `meta: { nextCursor, refundsDue }`. `payments:view` |
| `GET /admin/payments/:id` | | Payment with `provider`, `providerRef`, `providerPaymentRef`, `refundRef`, `refundedAt`, `failureReason`, `customer`, `items`, `order`, `timeline` (`event`, `at`, `by`, `note`), `canCheck`, `canRetryRefund`. `payments:view` |
| `POST /admin/payments/:id/check` | | The payment after the provider was asked and the answer acted on, as a webhook would; a `checked` line with the staff name is added. Only while waiting. `payments:view` |
| `POST /admin/payments/:id/refund-retry` | | The payment after the refund was tried again (same key, so never twice). `INVALID_STATE` unless a refund is due. `payments:refund` (admins) |
| `GET /admin/customers` | `q`, `cursor`, `limit` | id, name, email, createdAt, disabled |
| `PATCH /admin/customers/:id` | `{ "disabled": true }` | `INVALID_STATE` for your own account. `customers:disable` (admins only) |
| `GET /admin/reviews` | `status` (`pending` by default), `cursor`, `limit` (20, max 100) | Review with product name and `version`; `meta.nextCursor`. Waiting reviews come oldest first |
| `PATCH /admin/reviews/:id` | `{ "status": "published" | "rejected", "version" }` | Review; `STALE_VERSION`. Words and rating cannot be changed |
| `GET /admin/review-summaries` | | `{ enabled, items }`; `enabled` is false when no AI service is set up. Each item: `productId`, `productName`, `summary`, `model`, `hidden`, `stillValid`, `lastAttemptAt`, `lastFailure` (our code: `quota`, `down`, `rejected`, `refused`, `shape`, `daily_limit`). `reviews:moderate` |
| `PATCH /admin/review-summaries/:productId` | `{ "hidden": true }` | The item. A hidden summary stays hidden until shown. `reviews:moderate` |
| `POST /admin/review-summaries/:productId/regenerate` | | `{ outcome, item }` (`ready`, `none`, `failed`, `waiting`); ignores the 10 minute pause but not the daily limit; `SUMMARY_UNAVAILABLE` when no AI service is set up. `reviews:moderate` |
| `POST /admin/uploads` | `{ contentType, size }` | `{ uploadUrl, key, headers, expiresAt }` |
| `GET /admin/team` | `cursor`, `limit` | Staff: id, name, email, role, createdAt; `meta.nextCursor`. `team:manage` |
| `POST /admin/team` | `{ email, role }`, role `manager` or `admin` | 201 team member; 404 when no account has that email; `INVALID_STATE` for a disabled or closed account. `team:manage` |
| `PATCH /admin/team/:id` | `{ role }` | Team member; `INVALID_STATE` for your own account or when it would leave no admin. `team:manage` |
| `DELETE /admin/team/:id` | | `{ role: "shopper" }`; same refusals. `team:manage` |
| `GET /admin/team/changes` | `limit` (20, max 50) | Latest role changes with both names, newest first. `team:manage` |


### Image upload
1. Ask for a URL. Only JPG, PNG or WebP up to 2 MB; valid for 5 minutes.
2. `PUT` the file straight to storage with the returned headers.
3. Save the product with `key`. The server accepts only keys it issued, **checks the stored size and reads the first bytes to confirm the format**, and deletes the file and returns 400 if either is wrong.

Cloudflare R2 does not support form-`POST` uploads, the usual way to have storage enforce a size range ([R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)), so the server check is what counts.

## 10. Health
`GET /api/health` (P): `{ "status": "ok", "database": "ok" }`; 503 when the database cannot be reached. No versions or internal detail.

## 11. Coverage

| Requirement | Endpoints | Screen |
| --- | --- | --- |
| AUTH-1, AUTH-2 | §2 | Sign up, log in, header |
| ACC-1, ACC-2 | update-user, change-password, `/account/close` | Account |
| CAT-1 to CAT-3 | `GET /products`, `/categories` | Lists, search |
| CAT-4 to CAT-6 | `GET /products/:slug`, `/categories` | Product, category |
| HOME-1 | `GET /products?pageSize=4` | Home |
| CAT-1, Q43 | `GET /products/closest` | Empty result screen |
| CART-1 | §4 | Cart, header |
| ADDR-1 | §5 | Addresses, checkout |
| CHK-1, CHK-2 | §6 | Checkout, confirming, confirmation |
| ORD-1, ORD-2 | Orders | History, detail |
| REV-1, REV-2 | `GET /products/:slug/reviews`, §7 | Product page, order detail |
| REV-3 | Admin reviews | Admin reviews |
| REV-4 | `GET /products/:slug/review-summary`, admin review summaries | Product page, admin reviews |
| ADM-1, ADM-2, ADM-6 | Admin products, uploads | Admin products |
| ADM-3 | Admin categories | Categories |
| ADM-4 | Admin orders | Admin orders |
| ADM-5 | Admin customers | Customers |

SEO-1, INFO-1 and OPS-1 need no API endpoint beyond the above.
