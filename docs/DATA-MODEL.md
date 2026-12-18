# Play Peak data model

**Status: confirmed, 2026-12-15.** Build plan step 0.5. `docs/PRD.md` wins on behaviour. Marks such as **(Q25)** point to decisions in `DECISIONS.md`, confirmed on 2026-12-14.

## 1. Problems that are cheap now and expensive later

| Problem | What would happen | How it is handled |
| --- | --- | --- |
| Sending whole documents | Bigger bills, slower pages | Separate list and detail shapes (§6) |
| Lists with no ceiling | One request reads everything | Every list has a default and maximum size (§6) |
| Deep page numbers on growing lists | Each page costs more than the last | Cursor paging for admin orders and customers (Q24) |
| Unstable sort order | Items repeat or vanish between pages | Every sort ends with `_id` |
| Arrays that grow forever | Slow documents, 16 MB limit | Caps on every array (§4) |
| Server runs in UTC, shoppers in India | Wrong dates, page mismatch on load | One date formatter with a fixed time zone (§2) |
| Full image address stored | Changing storage provider means rewriting data | Store the image key only |
| Status kept without history | Order timeline has no times | `statusHistory` on orders |
| Webhook marked seen before it is processed | A crash loses the order for good | Mark processed in the same transaction |
| One counter updated inside checkout | Simultaneous orders collide | Take the number before the transaction; gaps are fine |
| Same checkout key reused after a failure | "Try again" returns the old failure | New key for each new attempt |
| Admin saves a stale product form | A sale is undone | Version check on save (Q22) |
| Free database has no backups | No way back from a mistake | Scheduled export, or a paid tier (Q26) |
| Cached sign-in session | A disabled customer stays signed in | Better Auth cookie cache stays off |
| Rate limits held in memory | Reset on each restart, not shared between servers | Accept with one server; move to a shared store before adding a second |

## 2. Conventions

**Identifiers:** MongoDB `ObjectId`, sent as strings. A malformed id returns 404. Each name below has one job:

| Id | Example | Used for | Changes? |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Every link between records: carts, orders, reviews | Never |
| `slug` | `ticket-to-ride` | The page address | Never |
| `sku` | `BG-001` | Our own stock code, for people | Never reused |
| `gtin` | Barcode digits | Matching the maker's item and search listings | Only to correct a mistake |
| `orderNumber` | `PP-000042` | What a shopper quotes (Q5) | Never |

**Inside a record or in its own collection:** keep data inside when it is small, capped and always read with its owner (cart lines, product images, order lines). Give it a collection when it grows without limit or is read on its own (reviews, orders, addresses).

**Variants:** in version 1 one product is one sellable item with its own `sku`, price and stock. If colours or editions arrive, each stays its own product and a shared `groupId` links them, so carts and orders need no change.

**Dates and time**
- Stored as BSON `Date`, always UTC. Never as text or seconds. BSON dates hold milliseconds in 64 bits, so there is no year 2038 limit.
- Sent as ISO 8601 with `Z`: `2026-12-14T06:00:00.000Z`.
- Shown in `Asia/Kolkata` through one shared helper: `14 Dec 2026, 11:30 am`. Never rely on the server's or browser's default zone.
- A "day" chosen by a person means a day in India, converted to a UTC range before querying.
- The time zone is a setting, so another country can differ.

**Timestamps:** every collection has `createdAt` and `updatedAt`, set by the database layer, never by the client. `updatedAt` is the last-updated time; this name is what Mongoose and Better Auth already use. Records that admins change also carry `updatedBy`.

**Money:** whole numbers in the smallest unit (`...Minor`) with an ISO 4217 `currency`.

**Text:** trimmed and Unicode-normalised (NFC) on input. Emails are lowercased. Every string has a maximum length.

**Phone:** entered as 10 digits, stored with country code: `+919876543210`.

## 3. Relationships

```text
user ──< address
user ──1 cart ──< line >── product >── category
user ──< payment ──0..1 order
webhookEvent ··> payment
product ──< review >── user      (§8)
```

Orders and payments hold **copies** of names, prices and address, so later edits never change history.

## 4. Collections

All have `_id`, `createdAt`, `updatedAt`.

### users (managed by Better Auth)
| Field | Type | Rules |
| --- | --- | --- |
| name | string | 1–80 |
| email | string | Unique, lowercase, up to 254 |
| role | `shopper`, `manager`, `admin` | Never taken from a client. Changed only through the team service (screen or command), which records each change |
| disabled | boolean | Mapped to the ban feature (Q6) |
| closedAt | date | Set when the account is closed |

**Checked against Better Auth 1.7 on the shared Mongoose connection (spike, 2026-12-15).**

- The collections are singular: `user`, `session`, `account`, `verification`. Our own collections are plural.
- A user's `_id` is an ObjectId. Code receives it as a 24-character hex string and compares it as text. `session.userId` and `account.userId` are ObjectIds.
- `role` defaults to `shopper`. Better Auth refuses a `role` in the sign-up body with `FIELD_NOT_ALLOWED`, so our own sign-up route validates the body with the shared schema and drops anything but name, email and password before it reaches Better Auth.
- `disabled` is stored as `banned` (boolean) with `banReason` and `banExpires`. A banned person with the correct password gets 403 `BANNED_USER`; with a wrong password they get the same general error as anyone.
- A transaction on the shared client works, so the shop's orders and Better Auth can use one connection.
- Ending every session of a person is `internalAdapter.deleteUserSessions(userId)`. It is used when an account is disabled, closed or has its password changed.
- Only the identity adapter reads these collections (`docs/ARCHITECTURE.md`, ports and adapters).

### roleChanges (ours, docs/specs/001)
| Field | Type | Rules |
| --- | --- | --- |
| actorId | ObjectId | Who made the change; empty when the command did |
| via | `screen`, `command` | |
| targetId | ObjectId | The person whose role changed |
| from, to | role | |

Index `createdAt` descending. Written in the same transaction as the role change; never edited or deleted by the app; holds ids only, no personal data.

### locks (ours, docs/specs/001)
One document, `_id: "team"`, with a counter. Every team change writes it first, so two changes at once cannot both pass the "at least one admin" check: MongoDB makes one wait and run again.

### categories
| Field | Type | Rules |
| --- | --- | --- |
| name | string | 1–40, unique ignoring case |
| slug | string | Unique |
| description | string | Up to 300 |

### products
| Field | Type | Rules |
| --- | --- | --- |
| name | string | 1–120 |
| nameSearch | string | Lowercased copy used for search |
| slug | string | Unique, never changes after creation |
| description | string | Up to 2000 |
| brand | string | 1–60 |
| sku | string | Unique, 1–40 |
| gtin | string | Optional; 8, 12, 13 or 14 digits with a valid check digit; unique when present |
| countryOfOrigin | string | ISO 3166 code, such as `IN`. May be empty for sample data; required before real sales |
| categoryId | ObjectId | Must exist |
| boxAge | integer | The age printed on the box, 1–12 (Q40) |
| minAge | number | 3, 5, 8 or 12: the first stage at or above `boxAge`, set by the server |
| minPlayers, maxPlayers | integer | 1–99, min ≤ max |
| playTimeMin, playTimeMax | integer minutes | 1–600, min ≤ max |
| priceMinor | integer | Above 0 |
| currency | string | `INR` |
| stock | integer | 0 or more |
| holds | list of `{ paymentId, userId, quantity, until }` | Units reserved for 15 minutes while a shopper pays (spec 007). Free to buy = `stock` less the holds whose `until` is in the future. Empty by default |
| images | array | 1–6 of `{ key, alt, width, height }`; the first is the main image. `key` is in storage, not a full address (Q39) |
| hasSmallParts | boolean | |
| archived | boolean | Default false |
| version | integer | Rises on each admin save |
| updatedBy | ObjectId | Admin |
| ratingCount, ratingSum | integer | Default 0; changed only by reviews (§8), without raising `version` |

### carts
| Field | Type | Rules |
| --- | --- | --- |
| userId | ObjectId | Unique |
| items | array | Up to 50 lines (Q25), one per product |
| items.productId, quantity, priceSeenMinor | | Quantity 1 to 10 and never above stock (Q25) |

### addresses
Up to 10 per user (Q25).

| Field | Type | Rules |
| --- | --- | --- |
| userId | ObjectId | |
| name | string | 1–80 |
| phone | string | `+91` and 10 digits |
| line | string | 1–200 |
| city | string | 1–60 |
| state | string | Chosen from the list of Indian states and territories |
| pin | string | 6 digits, stored as text |
| country | string | `IN` |

"Use my location" (spec 002) stores nothing: it only fills the form, and the person saves as usual. No coordinates are kept on an address.

### orders
| Field | Type | Rules |
| --- | --- | --- |
| orderNumber | string | Unique |
| userId | ObjectId | |
| items | array | productId, sku, name, priceMinor, quantity, discountMinor (what the bundle deal took off the line; missing on old orders, read as 0) |
| subtotalMinor, discountMinor, deals | | The lines before the deal, what the deal took off, and a copy of each deal used (id, label, percentOff, amountMinor). Missing on orders made before the bundle deal: read as subtotal = total, discount 0, no deals |
| giftWrap | object | Optional copy of the wrap paid for: style, label, priceMinor, message (plain text, at most 150 characters as shown; stored up to 1200 units). Missing when none was chosen and on orders made before gift wrap: read as null. The same field is kept on the payment |
| totalMinor, currency | | What was paid, wrap included; computed on the server |
| address | object | Copy |
| status | `placed`, `packed`, `shipped`, `delivered`, `cancelled` | |
| statusHistory | array | status, at, by |
| paymentId | ObjectId | Unique |
| paymentResult | object | provider, providerRef, outcome, method (how it was paid: `upi`, `card`, `netbanking`, `wallet`, `emi`; missing on older orders) |
| idempotencyKey | string | Unique with userId |

Orders are never deleted.

### payments
| Field | Type | Rules |
| --- | --- | --- |
| userId | ObjectId | |
| provider, providerRef | string | Unique together once a reference exists |
| amountMinor, currency | | `amountMinor` is what is charged: the subtotal less the discount |
| subtotalMinor, discountMinor, deals | | The priced cart as the order will keep it; items carry `discountMinor` too |
| providerPaymentRef | string | The provider's id of the successful charge (staff only) |
| method | string | How it was paid, from the provider: `upi`, `card`, `netbanking`, `wallet`, `emi`. The only part of the payment method we keep |
| checkedAt | date | When the provider was last asked; a status read asks at most every 10 seconds |
| refundRef, refundReason, refundedAt | | The refund's provider id, why (`stock`, `cancelled`, `late_payment`) and when it was paid out |
| history | array | `event`, `at`, `by` (staff id), `note`: started, paid, failed, refund_due, refunded, refund_failed, refunded_outside, checked, refund_retried. Our words only |
| status | `pending`, `completed`, `failed`, `refund_pending`, `refunded` | |
| items, address | | Copies used to create the order |
| idempotencyKey | string | Unique with userId |
| failureReason | string | Our own wording, no vendor payloads or card data |

A shopper has at most one `pending` payment at a time (a partial unique index on `userId` where `status` is `pending`). Card, UPI and bank details, and the email and phone passed to Razorpay for prefilling, are never stored or logged. A refund that fails stays `refund_pending` until retried. A late success for an old `pending` payment is still processed.

### webhookEvents
provider, eventId (unique together), paymentId, processedAt. Removed after 30 days.

### counters
name, value. Used for order numbers.

## 5. Indexes

| Collection | Index | Serves |
| --- | --- | --- |
| users | email (unique) | Sign in |
| categories | slug (unique); name (unique, case-insensitive collation) | Lookups, duplicates |
| products | slug (unique); sku (unique); gtin (unique when present) | Product page, duplicates |
| products | archived, createdAt, _id | Default list |
| products | archived, categoryId, createdAt, _id | Category list and delete check |
| products | archived, minAge, name, _id | Age filter and ordering (closest age first, then name) |
| products | archived, priceMinor | Price filter |
| carts | userId (unique) | Cart |
| addresses | userId | Address list |
| orders | userId, createdAt, _id | History |
| orders | status, createdAt, _id; createdAt, _id | Admin list |
| orders | orderNumber, paymentId, (userId, idempotencyKey) (all unique) | Safety |
| payments | (userId, idempotencyKey), (provider, providerRef) (unique) | Repeats and webhooks |
| webhookEvents | (provider, eventId) unique; expiry on processedAt | Duplicates, cleanup |
| reviews | (productId, userId) unique | One review per shopper per product |
| reviews | productId, status, createdAt, _id | Reviews on a product page |
| reviews | status, createdAt, _id | Admin review queue |
| reviews | userId | Closing an account |
| review_summaries | productId unique | One summary per product |
| ai_usage | day unique | The daily allowance |

Add an index only with the query it serves. Check new queries with `explain` and remove unused ones.

**Search:** the PRD asks for partial matching, which cannot use an index efficiently, so version 1 has no search index and scans the (small) catalogue. It is fine at 33 products. MongoDB recommends Atlas Search for frequent use; the repository lets us switch without touching the service.

## 6. Reading data

- Ask the database only for the fields the screen needs, and return plain objects (`lean`).
- **List shape** (product card): id, slug, name, priceMinor, currency, the main image as a URL, minAge, players, play time, hasSmallParts, in stock, average rating and count. No description.
- **Detail shape** adds all images, description, category, boxAge and stock.
- Order lists return number, date, total, status. Items come with the detail only.
- Admin-only fields never appear in public shapes.
- No query per row: collect ids and fetch once.

| List | Default | Maximum | Paging |
| --- | --- | --- | --- |
| Products | 12 | 48 | Page number |
| Order history | 12 | 50 | Page number |
| Admin products | 20 | 100 | Page number |
| Admin orders, customers | 20 | 100 | Cursor (Q24) |
| Reviews on a product | 10 | 50 | Page number |
| Admin reviews | 20 | 100 | Cursor |

- Queries time out after 5 seconds, vendor calls after 10. Request bodies are limited to 100 KB.
- **Caching:** public catalogue pages may be up to 60 seconds old (Q23); checkout checks price and stock again. Cart, order, account and admin data are never cached.

## 7. Growth, deletion and recovery

| Data | Grows with | Kept |
| --- | --- | --- |
| orders, payments | Sales | Always; consider archiving after a year of real use |
| reviews | Delivered orders | Until the writer deletes it or closes the account |
| webhookEvents | Payments | 30 days |
| sessions | Sign-ins | Until expiry; confirm Better Auth removes them |
| images | Catalogue | Delete replaced images; expire uploads never saved |

- Products that were ordered are archived, others deleted with their image. Categories are deleted only when empty.
- Closing an account anonymises the user and removes cart, addresses and reviews. Orders and payments keep their copies; `docs/SECURITY.md` must say for how long.
- Schema changes after launch use numbered scripts in `scripts/migrations/`, recorded in a `migrations` collection.
- The free Atlas tier cannot enable backups, has 512 MB of storage and about 100 operations a second ([free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/), checked 2026-12-15: backups are only a private preview, 100 operations a second, and a cluster with no connections for 30 days is paused; the daily backup job keeps it active). Confirm the current figures when creating the cluster.

## 8. Reviews

Part of version 1: REV-1 to REV-3 (Q41).

**`reviews` collection**

| Field | Type | Rules |
| --- | --- | --- |
| productId, userId | ObjectId | Unique together: one review per shopper per product |
| orderId | ObjectId | A delivered order of this user that contains the product. Found by the server, never sent by the browser |
| rating | integer | 1–5 |
| title | string | Optional, up to 80 |
| body | string | Optional, up to 1000, plain text |
| authorName | string | First word of the account name, copied when written |
| status | `pending`, `published`, `rejected` | Shown to others only when `published` |
| version | integer | Rises each time the writer saves |
| moderatedBy, moderatedAt | | Admin who last decided |

**`review_summaries` collection** (spec 005): one per product, made by the reviews module.

| Field | Type | Rules |
| --- | --- | --- |
| productId | ObjectId | Unique |
| text, tags[{aspect, value, mentions}] | string, list | The written summary. `aspect` and `value` come from the closed list in `packages/shared/src/review-summary.ts`; absent until one is written |
| reviewCount | integer | How many reviews it was written from (newest 40 at most) |
| ratingCount | integer | The product's published count when written; a different count means it may be out of date |
| sources | list of `reviewId:version` | The reviews it used. If one is no longer published, or was edited and approved again, the summary is not shown |
| model, generatedAt | | Which model wrote it, and when |
| hidden, hiddenBy, hiddenAt | | Set by the team; survives a rewrite |
| lastAttemptAt, lastFailure | | The pause between attempts is measured from `lastAttemptAt`; `lastFailure` is a short code of ours, never Google's words |

**`ai_usage` collection:** one record per UTC day with a `calls` counter that stops at 100, so a loop or a flood of approvals cannot run up a bill. Both collections hold no personal data and no review text beyond the summary itself.

- **Why a separate collection:** reviews grow without limit, and a record inside MongoDB cannot pass 16 MB.
- **Average rating:** `ratingSum / ratingCount`, both on the product and counting published reviews only, so lists never count reviews one product at a time.
- **Totals change with the status**, in one transaction: publishing adds; editing, rejecting, deleting or closing the account takes away, but only if the review was published. Publishing twice counts once.
- **Editing** a review sends it back to `pending`. A rejected one can be edited and sent again.
- **Publishing** names the `version` the admin read. If the writer changed it meanwhile, it is refused.
- **Archived product:** its reviews are kept and hidden with it. A product that was never ordered has none.
- **Disabled customer:** their reviews stay until an admin rejects them.
- Nothing is asked about the child.
- Never add invented or copied reviews, including in sample data. Search engine rating markup appears only when real reviews exist.
