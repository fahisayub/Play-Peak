# Play Peak data model

**Status: draft for review, 2026-12-14.** Build plan step 0.5. `PRD.md` wins on behaviour. Marks such as **(Q25)** point to decisions in `DECISIONS.md`, confirmed on 2026-12-14.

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

**Identifiers:** MongoDB `ObjectId`, sent as strings. A malformed id returns 404. Orders also have a readable `orderNumber` (Q5).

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
```

Orders and payments hold **copies** of names, prices and address, so later edits never change history.

## 4. Collections

All have `_id`, `createdAt`, `updatedAt`.

### users (managed by Better Auth)
| Field | Type | Rules |
| --- | --- | --- |
| name | string | 1–80 |
| email | string | Unique, lowercase, up to 254 |
| role | `shopper`, `admin` | Never taken from a client |
| disabled | boolean | Mapped to the ban feature (Q6) |
| closedAt | date | Set when the account is closed |

Better Auth also keeps session, account and verification collections. Confirm their exact fields against its documentation before coding.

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
| countryOfOrigin | string | ISO 3166 code, such as `IN` |
| categoryId | ObjectId | Must exist |
| minAge | number | 3, 5, 8 or 12 |
| minPlayers, maxPlayers | integer | 1–99, min ≤ max |
| playTimeMin, playTimeMax | integer minutes | 1–600, min ≤ max |
| priceMinor | integer | Above 0 |
| currency | string | `INR` |
| stock | integer | 0 or more |
| imageKey | string | Key in storage, not a full address |
| hasSmallParts | boolean | |
| archived | boolean | Default false |
| version | integer | Rises on each admin save |
| updatedBy | ObjectId | Admin |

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

### orders
| Field | Type | Rules |
| --- | --- | --- |
| orderNumber | string | Unique |
| userId | ObjectId | |
| items | array | productId, name, priceMinor, quantity |
| totalMinor, currency | | Computed on the server |
| address | object | Copy |
| status | `placed`, `packed`, `shipped`, `delivered`, `cancelled` | |
| statusHistory | array | status, at, by |
| paymentId | ObjectId | Unique |
| paymentResult | object | provider, providerRef, outcome |
| idempotencyKey | string | Unique with userId |

Orders are never deleted.

### payments
| Field | Type | Rules |
| --- | --- | --- |
| userId | ObjectId | |
| provider, providerRef | string | Unique together once a reference exists |
| amountMinor, currency | | |
| status | `pending`, `completed`, `failed`, `refund_pending`, `refunded` | |
| items, address | | Copies used to create the order |
| idempotencyKey | string | Unique with userId |
| failureReason | string | Our own wording, no vendor payloads or card data |

A refund that fails stays `refund_pending` until retried. A late success for an old `pending` payment is still processed.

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
| products | archived, minAge, _id | Age filter and ordering |
| products | archived, priceMinor | Price filter |
| products | archived, nameSearch | Search |
| carts | userId (unique) | Cart |
| addresses | userId | Address list |
| orders | userId, createdAt, _id | History |
| orders | status, createdAt, _id; createdAt, _id | Admin list |
| orders | orderNumber, paymentId, (userId, idempotencyKey) (all unique) | Safety |
| payments | (userId, idempotencyKey), (provider, providerRef) (unique) | Repeats and webhooks |
| webhookEvents | (provider, eventId) unique; expiry on processedAt | Duplicates, cleanup |

Add an index only with the query it serves. Check new queries with `explain` and remove unused ones.

**Search:** the PRD asks for partial matching, which cannot use an index efficiently. It is fine for a small catalogue. MongoDB recommends Atlas Search for frequent use; the repository lets us switch without touching the service.

## 6. Reading data

- Ask the database only for the fields the screen needs, and return plain objects (`lean`).
- **List shape** (product card): id, slug, name, priceMinor, currency, imageKey as a URL, minAge, players, play time, hasSmallParts, in stock. No description.
- **Detail shape** adds description, category and stock.
- Order lists return number, date, total, status. Items come with the detail only.
- Admin-only fields never appear in public shapes.
- No query per row: collect ids and fetch once.

| List | Default | Maximum | Paging |
| --- | --- | --- | --- |
| Products | 12 | 48 | Page number |
| Order history | 12 | 50 | Page number |
| Admin products | 20 | 100 | Page number |
| Admin orders, customers | 20 | 100 | Cursor (Q24) |

- Queries time out after 5 seconds, vendor calls after 10. Request bodies are limited to 100 KB.
- **Caching:** public catalogue pages may be up to 60 seconds old (Q23); checkout checks price and stock again. Cart, order, account and admin data are never cached.

## 7. Growth, deletion and recovery

| Data | Grows with | Kept |
| --- | --- | --- |
| orders, payments | Sales | Always; review archiving after a year of real use |
| webhookEvents | Payments | 30 days |
| sessions | Sign-ins | Until expiry; confirm Better Auth removes them |
| images | Catalogue | Delete replaced images; expire uploads never saved |

- Products that were ordered are archived, others deleted with their image. Categories are deleted only when empty.
- Closing an account anonymises the user and removes cart and addresses. Orders and payments keep their copies; `SECURITY.md` must say for how long.
- Schema changes after launch use numbered scripts in `scripts/migrations/`, recorded in a `migrations` collection.
- The free Atlas tier cannot enable backups, has 512 MB of storage and about 100 operations a second ([limits, mirrored docs](https://github.com/Personabo-Technologies/MongoDB-Atlas-Docs/blob/master/reference_free-shared-limitations.md), [pricing](https://www.mongodb.com/pricing)). Confirm the current figures when creating the cluster.
