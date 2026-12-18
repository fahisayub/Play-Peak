# Play Peak PRD

The single reference for building version 1. Where another document differs, this one wins.

## 1. Overview

Play Peak is an online toy and board game store where parents shop by a child's age and the number of players. Its tagline is "Every age has a new peak."

**Problem:** parents struggle to tell whether a game suits their child, their family size and their available time.

**Goals for version 1**

- A parent can find a suitable product and place an order.
- An admin can run the whole catalogue without a developer.
- Age, players, play time and small-parts safety are visible before buying.

**Not in version 1:** live (real-money) payments until the go-live checklist in `docs/SETUP.md` is done (Razorpay test mode is built, spec 007), password reset by email, email notifications, wishlists, coupons, returns, courier tracking and recommendations.

## 2. Users and journeys

| Role | Can do | Cannot do |
| --- | --- | --- |
| Visitor | Browse, search, filter, view products, sign up | Use a cart or order |
| Shopper | All visitor actions, plus cart, addresses, orders, own account and reviews of delivered products | See others' data or admin screens |
| Manager | Everything a shopper does, plus manage products, categories, orders and reviews, and see customers | Disable customers, manage the team |
| Admin | Everything a manager does, plus disable customers and manage the team | Disable or change their own account's role, or leave the shop with no admin |

A role is one of `shopper`, `manager`, `admin`, saved on the user and never taken from a request. What each staff role may do is one list of permissions in `packages/shared` (`docs/specs/001`).

**Shopper journey:** choose age and players, open a product, add to cart, enter an address, pay (simulated), see the order in history, and review the product once delivered.

**Admin journey:** log in, add a product with an image, set stock, see it on the store, move incoming orders through to Delivered, approve new reviews.

## 3. Functional requirements

Every requirement is needed for version 1. All changes are saved in the database and survive a refresh.

| ID | Requirement | Accepted when |
| --- | --- | --- |
| AUTH-1 | Sign up with name, email and password | Duplicate email is refused; new users are always shoppers |
| AUTH-2 | Log in and log out | Wrong details give one general error; logged-out users lose access |
| ACC-1 | Edit name, change password, close account | Closing removes personal details from the account; orders are kept |
| CAT-1 | Product list with pagination | 12 per page; out of stock is labelled; archived items are hidden |
| CAT-2 | Search by name | Case-insensitive partial match; empty result shows a message |
| CAT-3 | Filter by age, players, category and price | Filters combine, stay in the page address and can be cleared |
| CAT-4 | Product page | Shows image, price, stage and age, players, play time, stock and warning |
| CART-1 | Add, view, change, remove, clear | Cart persists across devices; quantity cannot exceed stock |
| ADDR-1 | Add, list, edit, delete addresses | Only the owner can see or change them |
| ADDR-2 | "Use my location" fills city, state and PIN code in the address form | After the person agrees in the browser, the three fields are filled from where the device is, in India only; they stay editable; the location is never saved or logged (`docs/specs/002-use-my-location.md`) |
| GIFT-1 | Gift wrap and message: at checkout the shopper can add gift wrap for ₹49 (once per order, unticked by default) in one of three styles chosen from example photos, and a message of up to 150 characters | The server prices the wrap; the total shown includes it and is checked like any total; the style and message are copied onto the payment and the order and shown on the confirmation, the order page and, boxed, on the admin order; every photo is labelled "Example photo"; nothing is pre-ticked (`docs/specs/004-gift-wrap-and-message.md`) |
| DEAL-1 | Bundle deal: any 2 board games in the cart get 10% off, applied automatically and shown in the cart | The server prices it; the cart, checkout and every order show Subtotal, Bundle deal and Total; the total charged equals the total shown, or the payment is refused and the shopper reviews the cart; unit prices are never struck through; no timers, scarcity or pre-added items (`docs/specs/003-bundle-deal.md`) |
| CHK-1 | Pay with the test payment (success or failure) or with Razorpay (spec 007: UPI, cards and net banking in Razorpay's window, test mode only until go-live) | Failure creates no order and keeps the cart; a payment is finished by the browser, the webhook, a status read or the 15-minute sweep, whichever comes first, and makes one order; money that arrives for a closed payment is refunded |
| CHK-2 | Place order | Stock drops, cart empties, one order even on a repeated click or repeated payment confirmation; if stock ran out while paying, the payment is refunded and no order is made |
| ORD-1 | Order history and detail | Shows own orders only, with prices paid |
| ORD-2 | Cancel an order | Only while Placed; stock is restored once |
| ADM-1 | Add and edit products with image | New product appears on the store and in filters |
| ADM-2 | Delete and restore products | Never-ordered products are removed; ordered ones are archived |
| ADM-3 | Add, rename, delete categories | Delete is refused while any product uses the category |
| ADM-4 | List orders and update status | Only the next status in sequence is allowed |
| ADM-5 | List, disable and enable customers | A disabled customer is signed out and cannot log in. Only an admin may disable or enable |
| ADM-7 | Manage the team | An admin lists team members, adds an existing account as manager or admin by email, changes a role and removes a person from the team. Changes are recorded. Nobody changes their own role and the shop always keeps one admin |
| ADM-8 | Admin area has a sidebar | The pages a person may open are listed in a sidebar on a desktop and in a menu on a phone or tablet; a page they may not open is not listed and shows the not-found page |

### Added requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| HOME-1 | Home shows newest products and how it works | Both appear below the age and player pickers |
| CAT-5 | Each category has its own address | `/category/:slug` lists that category with the same filters |
| CAT-6 | Low stock notice | Product page says "Only N left" at 5 or fewer |
| SEO-1 | Public pages can be found by search engines | Titles, descriptions, social image, product structured data, sitemap; private pages are not indexed |
| INFO-1 | Privacy, terms, shipping and returns, contact | Each is reachable from the footer |
| ADM-6 | Find admin records | Search and filters on products, search on customers, status filter on orders |
| ACC-2 | Password change protects the account | Other sessions are signed out |
| OPS-1 | Delivery and monitoring | CI and Git hooks, release tag, uptime check, error monitoring, analytics events without personal data, page performance budget |
| PRIV-1 | Consent for analytics | A small banner offers Accept and Decline; no analytics loads until Accept; the shop works fully either way; the choice can be changed from the footer |
| REV-1 | Read reviews | A product page shows the average rating, the number of reviews and the published reviews, or "No reviews yet"; cards show the rating once there is one |
| REV-2 | Write a review | Only a shopper with a delivered order for the product can give 1 to 5 stars with optional words, then change or delete it; one per product |
| REV-3 | Check reviews | A review shows only after an admin publishes it; an admin can reject or take one down but never change its words |
| REV-4 | Customers say | A product with 3 or more published reviews with words shows 2 to 3 sentences and up to 4 tags ("Fun: high", "Rules: confusing") written by AI from those reviews, labelled "AI-generated from customer reviews" with how many reviews and when. It is written in the background and stored, so a page view never waits for AI; it hides at once if a review it used is removed or edited; it updates when the published reviews change; without an AI key the shop shows none. Admin and manager can hide it or ask for a new one, never edit its words (spec 005) |

Addresses take a 10-digit phone number. Design targets are WCAG AA contrast and 44px touch targets.

## 4. Business rules

- **Ages:** minimum age is 3, 5, 8 or 12, shown as Base Camp, Trail, Ridge and Summit.
- **Age filter:** the chosen value is the child's age, so products with a minimum age at or below it match, closest first.
- **Players filter:** a product matches when its player range overlaps the chosen range.
- **Warning:** products with small parts show a quiet note, "Small parts. Not for children under 3.", on the product page and in the cart. It is not on the list cards (`DECISIONS.md` 129).
- **Prices:** stored as whole numbers in the currency's smallest unit, always with a currency code. Version 1 sells in Indian rupees only (paise). The server calculates all totals. No tax or shipping charge.
- **Who can shop:** shoppers and admins.
- **Pickers:** age is one of the four stages; players are 1, 2, 3 to 4, or 5 or more.
- **Order of products:** closest minimum age first when an age is chosen, otherwise newest. No sort control.
- **Out of stock:** shown with a label; cannot be added to the cart.
- **Limits:** 10 of one product, 50 cart lines, 10 addresses.
- **Order number:** `PP-` and six digits; gaps are allowed.
- **Close account:** personal details are removed from the account; the account record stays so orders remain linked. The last admin cannot close their account.
- **Rate limits:** sign-in, checkout, uploads and public reads are limited; the numbers are in `docs/API.md`.
- **Disabled customer:** told the account is disabled only after a correct password.
- **Admin edits:** saving a product that changed meanwhile is refused.
- **Freshness:** public catalogue pages may be up to 60 seconds old.
- **Region:** English, India, rupees.
- **Sign-in:** lasts 7 days, renewed with use. Admins need two-step sign-in before real sales.
- **Search engines:** the site is not indexed until it sells for real.
- **Backups:** a scheduled export now; a paid database tier before real sales.
- **Dates:** stored in UTC and shown in India time. Every record keeps when it was created and last updated.
- **Payment:** a payment is recorded first, and the order is created only once payment succeeds, whether that is immediate or confirmed later by the provider.
- **Cart changes:** if price or stock has changed, show it and require a review before ordering.
- **Reviews:** shown with the writer's first name. Never rejected for a low rating, and never made up or copied, including in sample data.
- **Order status:** Placed, Packed, Shipped, Delivered. Cancelled is reachable only from Placed.
- **History:** orders copy product names, prices and address, and are never deleted.

## 5. Screens

| Area | Screens |
| --- | --- |
| Public | Home with age and player pickers, product list, category pages, product page, about, privacy, terms, shipping and returns, contact, sign up, log in |
| Shopper | Cart, checkout, payment confirming, order confirmation, order history, order detail, addresses, account |
| Admin | Products list and form, categories, orders list and detail, customers, reviews |

Every data screen has loading, empty and error states, and works at phone width.

## 6. Data model

| Collection | Fields | Rules |
| --- | --- | --- |
| users | name, email, role, disabled | Unique email; managed by Better Auth, which also stores sessions and password hashes |
| categories | name, slug | Unique name |
| products | name, slug, brand, sku, gtin (optional), countryOfOrigin, description, categoryId, boxAge, minAge, minPlayers, maxPlayers, playTimeMin, playTimeMax, priceMinor, currency, stock, images (up to 6), hasSmallParts, ratingCount, ratingSum, archived, version, updatedBy | Unique slug and sku; price above 0; stock 0 or more; minimums never exceed maximums |
| carts | userId, items (productId, quantity, priceSeenMinor) | One cart per user; quantity 1 or more |
| addresses | userId, name, phone, line, city, state, pin, country | 6-digit PIN |
| orders | orderNumber, userId, items (productId, sku, name, priceMinor, quantity), totalMinor, currency, address, status, statusHistory, paymentId, paymentResult, idempotencyKey, timestamps | Unique order number; unique idempotency key per user; one order per payment |
| payments | userId, provider, providerRef, providerPaymentRef, method, amountMinor, currency, status (pending, completed, failed, refund_pending, refunded), refund fields, history, items, address, idempotencyKey, timestamps | Unique idempotency key per user |
| reviews | productId, userId, orderId, rating, title, body, authorName, status, version, moderatedBy, moderatedAt | One per user per product; only for a delivered order |
| webhookEvents | provider, eventId, paymentId, processedAt | Unique provider and eventId |

Every collection also has createdAt and updatedAt. Field types, limits and indexes are in `docs/DATA-MODEL.md`.

## 7. API

REST under `/api/v1`. `POST /orders` returns either the completed order or the next payment step, or `processing` when the same checkout is repeated while its payment is still pending. Sign-in and account endpoints come from Better Auth under `/api/auth`. Success returns `{ data, meta? }`; errors return `{ error: { code, message, fields? } }`.

| Access | Endpoint | Purpose |
| --- | --- | --- |
| Public | `GET /products`, `GET /products/:slug`, `GET /categories` | Browse; query: q, age, playersMin, playersMax, category, priceMin, priceMax, page |
| Public | `GET /products/:slug/reviews` | Published reviews |
| Shopper | `GET`, `PUT`, `DELETE /reviews/mine/:productId` | Own review of a product |
| Shopper | `GET /cart`, `DELETE /cart` | View or clear |
| Shopper | `GET /cart/count` | Item count for the header |
| Shopper | `GET /payment-providers` | Payment options available |
| Shopper | `POST /account/close` | Close the account |
| Shopper | `PUT /cart/items/:productId`, `DELETE /cart/items/:productId` | Set quantity or remove |
| Shopper | `GET`, `POST /addresses`; `PATCH`, `DELETE /addresses/:id` | Manage addresses |
| Shopper | `GET`, `POST /orders`; `GET /orders/:id` | History and checkout |
| Shopper | `POST /orders/:id/cancel` | Cancel |
| Shopper | `GET /payments/:id` | Check a payment that is still confirming |
| Payment provider | `POST /payments/webhooks/:provider` | Signed payment confirmation; no sign-in, verified by signature |
| Shopper | `POST /payments/:id/confirm`, `GET /payments/open` | Hand over the provider's proof; find a payment still being confirmed |
| Team (`payments:view`; money moves need `payments:refund`, admins) | `GET /admin/payments`, `GET /admin/payments/:id`, `POST /admin/payments/:id/check`, `POST /admin/payments/:id/refund-retry`, `POST /admin/orders/:id/cancel` | See every payment; ask the provider now; try a refund again; cancel a Placed or Packed order and refund it in full |
| Admin | `GET`, `POST /admin/products`; `GET`, `PATCH`, `DELETE /admin/products/:id` | Manage products |
| Admin | `POST /admin/products/:id/restore` | Unarchive |
| Admin | `GET`, `POST /admin/categories`; `PATCH`, `DELETE /admin/categories/:id` | Manage categories |
| Admin | `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status` | Manage orders |
| Admin | `GET /admin/customers`, `PATCH /admin/customers/:id` | List, disable, enable |
| Admin | `GET /admin/reviews`, `PATCH /admin/reviews/:id` | Publish or reject reviews |
| Shopper | `POST /addresses/locate` | City, state and PIN code for a device position; saves nothing |
| Admin | `GET`, `POST /admin/team`; `PATCH`, `DELETE /admin/team/:id`; `GET /admin/team/changes` | Manage the team (admin only) |
| Admin | `POST /admin/uploads` | Short-lived image upload URL |

Full requests, responses and limits are in `docs/API.md`. `GET /api/health` reports service status. Errors use 400 for bad input, 401 signed out, 403 wrong role, 404 missing or not yours, and 409 stock or state conflicts.

## 8. Quality and security

| Area | Requirement |
| --- | --- |
| Access | Every API request checks sign-in, role and ownership on the server |
| Input | Shared Zod schemas validate every request |
| Passwords and sessions | At least 8 characters; secure, HTTP-only cookies |
| Abuse | Rate limits on sign-in and checkout |
| Uploads | JPG, PNG or WebP up to 2 MB, limited by the signed upload and checked by the server afterwards |
| Consistency | Checkout and cancellation each run in one transaction |
| Speed | List and product requests under 500 ms for most calls, excluding free-plan wake-up |
| Accessibility | Keyboard use, labelled fields, readable contrast, image alt text |
| Logging | Structured logs without passwords, cookies or addresses |

## 9. Architecture and deployment

The browser calls Next.js, which forwards `/api` to Express. Express alone reads MongoDB. Admin images upload to S3-compatible storage through a signed URL.

| Part | Choice |
| --- | --- |
| Repository | Bun workspaces: `apps/web`, `apps/api`, `packages/shared`, `packages/config` |
| Web | Next.js 16, TypeScript, Tailwind CSS, shadcn/ui |
| API | Express 5 in feature modules (routes, controller, service, repository, model), run on Node.js |
| Outside services | Payment, storage, sign-in, database and logging sit behind our own interfaces, so a provider can be added or replaced |
| Data and sign-in | MongoDB Atlas, Mongoose, Better Auth with the admin plugin |
| Images | Cloudflare R2 (suggested) |
| Tests | Vitest, Supertest, Playwright |
| Hosting | Render, one web service running the web app and the API together, free plan (spec 008) |

The folder layout, environment settings and Render settings are in `Build plan.md`. Development standards are in `docs/RULES.md`, and the code structure is in `docs/ARCHITECTURE.md`.

## 10. Milestones

| Milestone | Covers | Done when |
| --- | --- | --- |
| 1. Foundation | Monorepo, database, AUTH, seed, first deploy, CI and hooks (OPS-1) | Login works through `/api` on Render |
| 2. Browse and find | CAT-1 to CAT-6, HOME-1, SEO-1, INFO-1 | Filters give correct results on seed data |
| 3. Buy | CART, ADDR, CHK, ORD | An order reduces stock and appears in history |
| 4. Manage | ADM-1 to ADM-6, ACC-1, ACC-2, REV-1 to REV-3 | Every admin and account action works |
| 5. Ship | PRIV-1, OPS-1, quality, tests, deployment | All checks below pass on the live site |

The seed data is the 33 products in `docs/product-spec.md`, four categories and one admin.

## 11. Definition of done

- [ ] Every requirement in section 3 passes its acceptance check.
- [ ] Filtering to age 8+ and 2 to 4 players shows only matching products.
- [ ] A choice of age and players with no match never leaves a blank page: the closest games are shown under clear headings (Q43).
- [ ] Small-parts products show the note on the product page and in the cart.
- [ ] Two buyers for the last item produce exactly one order.
- [ ] A shopper is refused on every admin endpoint.
- [ ] A new admin product appears on the store.
- [ ] Automated tests pass and the engineering checklist in Build plan is complete.

## 12. Risks and assumptions

| Item | Effect | Response |
| --- | --- | --- |
| Free Render services sleep | Slow first visit | Accept for the demo; upgrade before real customers |
| No email service | Users cannot reset a forgotten password | Add email and reset in version 2 |
| Fake payment | Store cannot take real money | Keep payment behind a provider interface so gateways can be added side by side |
| Two shoppers want the last unit at once | Someone could be charged for a game that is gone | Stock is held for 15 minutes from the moment a shopper presses Pay (spec 007, Q119). A payment confirmed after the hold ran out is refunded if the game has gone |
| Toy safety rules | Real sales may need certification, such as BIS in India | Check before selling physical stock |

**Confirmed defaults:** 12 products per page, 8-character passwords, 2 MB images, rupee prices with no tax or shipping.
