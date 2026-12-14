# Play Peak PRD

The single reference for building version 1. Where another tab differs, this one wins.

## 1. Overview

Play Peak is an online toy and board game store where parents shop by a child's age and the number of players. Its tagline is "Every age has a new peak."

**Problem:** parents struggle to tell whether a game suits their child, their family size and their available time.

**Goals for version 1**

- A parent can find a suitable product and place an order.
- An admin can run the whole catalogue without a developer.
- Age, players, play time and small-parts safety are visible before buying.

**Not in version 1:** real payments, password reset by email, email notifications, reviews, wishlists, coupons, returns, courier tracking and recommendations.

## 2. Users and journeys

| Role | Can do | Cannot do |
| --- | --- | --- |
| Visitor | Browse, search, filter, view products, sign up | Use a cart or order |
| Shopper | All visitor actions, plus cart, addresses, orders and own account | See others' data or admin screens |
| Admin | Manage products, categories, order status and customers | Disable their own account |

**Shopper journey:** choose age and players, open a product, add to cart, enter an address, pay (simulated), see the order in history.

**Admin journey:** log in, add a product with an image, set stock, see it on the store, move incoming orders through to Delivered.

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
| CHK-1 | Fake checkout with success or failure | Failure creates no order and keeps the cart |
| CHK-2 | Place order | Stock drops, cart empties, one order even on a repeated click |
| ORD-1 | Order history and detail | Shows own orders only, with prices paid |
| ORD-2 | Cancel an order | Only while Placed; stock is restored once |
| ADM-1 | Add and edit products with image | New product appears on the store and in filters |
| ADM-2 | Delete and restore products | Never-ordered products are removed; ordered ones are archived |
| ADM-3 | Add, rename, delete categories | Delete is refused while any product uses the category |
| ADM-4 | List orders and update status | Only the next status in sequence is allowed |
| ADM-5 | List, disable and enable customers | A disabled customer is signed out and cannot log in |

## 4. Business rules

- **Ages:** minimum age is 3, 5, 8 or 12, shown as Base Camp, Trail, Ridge and Summit.
- **Age filter:** the chosen value is the child's age, so products with a minimum age at or below it match, closest first.
- **Players filter:** a product matches when its player range overlaps the chosen range.
- **Warning:** products with small parts show "Not for children under 3" on the card, product page and cart.
- **Prices:** Indian rupees, stored as whole paise. The server calculates all totals. No tax or shipping charge.
- **Cart changes:** if price or stock has changed, show it and require a review before ordering.
- **Order status:** Placed, Packed, Shipped, Delivered. Cancelled is reachable only from Placed.
- **History:** orders copy product names, prices and address, and are never deleted.

## 5. Screens

| Area | Screens |
| --- | --- |
| Public | Home with age and player pickers, product list, product page, about, sign up, log in |
| Shopper | Cart, checkout, order confirmation, order history, order detail, addresses, account |
| Admin | Products list and form, categories, orders list and detail, customers |

Every data screen has loading, empty and error states, and works at phone width.

## 6. Data model

| Collection | Fields | Rules |
| --- | --- | --- |
| users | name, email, role, disabled | Unique email; managed by Better Auth, which also stores sessions and password hashes |
| categories | name, slug | Unique name |
| products | name, slug, description, categoryId, minAge, minPlayers, maxPlayers, playTimeMin, playTimeMax, pricePaise, stock, imageUrl, hasSmallParts, archived | Unique slug; price above 0; stock 0 or more; minimums never exceed maximums |
| carts | userId, items (productId, quantity, priceSeenPaise) | One cart per user; quantity 1 or more |
| addresses | userId, name, phone, line, city, state, pin | 6-digit PIN |
| orders | orderNumber, userId, items (productId, name, pricePaise, quantity), totalPaise, address, status, paymentResult, idempotencyKey, timestamps | Unique order number; unique idempotency key per user |

## 7. API

REST under `/api/v1`. Sign-in and account endpoints come from Better Auth under `/api/auth`. Success returns `{ data, meta? }`; errors return `{ error: { code, message, fields? } }`.

| Access | Endpoint | Purpose |
| --- | --- | --- |
| Public | `GET /products`, `GET /products/:slug`, `GET /categories` | Browse; query: q, age, playersMin, playersMax, category, priceMin, priceMax, page |
| Shopper | `GET /cart`, `DELETE /cart` | View or clear |
| Shopper | `PUT /cart/items/:productId`, `DELETE /cart/items/:productId` | Set quantity or remove |
| Shopper | `GET`, `POST /addresses`; `PATCH`, `DELETE /addresses/:id` | Manage addresses |
| Shopper | `GET`, `POST /orders`; `GET /orders/:id` | History and checkout |
| Shopper | `POST /orders/:id/cancel` | Cancel |
| Admin | `GET`, `POST /admin/products`; `GET`, `PATCH`, `DELETE /admin/products/:id` | Manage products |
| Admin | `POST /admin/products/:id/restore` | Unarchive |
| Admin | `GET`, `POST /admin/categories`; `PATCH`, `DELETE /admin/categories/:id` | Manage categories |
| Admin | `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status` | Manage orders |
| Admin | `GET /admin/customers`, `PATCH /admin/customers/:id` | List, disable, enable |
| Admin | `POST /admin/uploads` | Short-lived image upload URL |

`GET /api/health` reports service status. Errors use 400 for bad input, 401 signed out, 403 wrong role, 404 missing or not yours, and 409 stock or state conflicts.

## 8. Quality and security

| Area | Requirement |
| --- | --- |
| Access | Every API request checks sign-in, role and ownership on the server |
| Input | Shared Zod schemas validate every request |
| Passwords and sessions | At least 8 characters; secure, HTTP-only cookies |
| Abuse | Rate limits on sign-in and checkout |
| Uploads | JPG, PNG or WebP up to 2 MB, enforced by the upload rules |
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
| API | Express 5 in feature modules (routes, controller, service, model), run on Node.js |
| Data and sign-in | MongoDB Atlas, Mongoose, Better Auth with the admin plugin |
| Images | Cloudflare R2 (suggested) |
| Tests | Vitest, Supertest, Playwright |
| Hosting | Render, two web services, free plan |

The folder layout, environment settings and Render settings are in the Build plan tab.

## 10. Milestones

| Milestone | Covers | Done when |
| --- | --- | --- |
| 1. Foundation | Monorepo, database, AUTH, seed, first deploy | Login works through `/api` on Render |
| 2. Browse and find | CAT-1 to CAT-4 | Filters give correct results on seed data |
| 3. Buy | CART, ADDR, CHK, ORD | An order reduces stock and appears in history |
| 4. Manage | ADM-1 to ADM-5, ACC-1 | Every admin and account action works |
| 5. Ship | Quality, tests, deployment | All checks below pass on the live site |

The seed data is the 32 products in the Product spec tab, four categories and one admin.

## 11. Definition of done

- [ ] Every requirement in section 3 passes its acceptance check.
- [ ] Filtering to age 8+ and 2 to 4 players shows only matching products.
- [ ] Small-parts products show the warning.
- [ ] Two buyers for the last item produce exactly one order.
- [ ] A shopper is refused on every admin endpoint.
- [ ] A new admin product appears on the store.
- [ ] Automated tests pass and the engineering checklist in Build plan is complete.

## 12. Risks and assumptions

| Item | Effect | Response |
| --- | --- | --- |
| Free Render services sleep | Slow first visit | Accept for the demo; upgrade before real customers |
| No email service | Users cannot reset a forgotten password | Add email and reset in version 2 |
| Fake payment | Store cannot take real money | Keep payment behind one service so a gateway can replace it |
| Toy safety rules | Real sales may need certification, such as BIS in India | Check before selling physical stock |

**Assumed defaults to confirm:** 12 products per page, 8-character passwords, 2 MB images, rupee prices with no tax or shipping.
