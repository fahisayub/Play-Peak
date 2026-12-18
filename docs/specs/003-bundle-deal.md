# 003. Bundle deal

Status: **verified** (built 2026-12-17). Q65 to Q71 taken on my recommendations and Q72 (the title) decided with you; see `DECISIONS.md` 143.

**Changes made while building, from the draft below:** (1) the suggestion block is titled **"Plays well with *game*"**, with each tile saying what it shares ("Same age group and player count", "Same age group" or "Same player count"), because the shop has no purchase history and must not say "frequently bought together" (Q72); a suggestion must share the age group or the player count, never neither. (2) A line's `lineTotalMinor` stays price times quantity **before** the deal everywhere (cart, checkout, orders) with `discountMinor` beside it, so the same words and layout show in every place; the draft said orders would show the amount paid per line. (3) `GET /cart/suggestions` answers `{ forName, items }` with a `match` on each item. (4) Cart lines gained `inDeal` so the product page can name the game already in the cart. (5) The after-add message reads "Added to your cart. Add one more board game to save 10%." when it applies.

## Problem

A family choosing a board game often wants a second one: a game for each child, a gift, a different mood. Today nothing in the shop helps them see that two games cost less than two single purchases, and nothing helps them find the second game. The shop wants more two-game baskets, and parents want to feel they were treated fairly.

## Goal

Any 2 board games in the cart get 10% off automatically. The offer is **found early** (product page, category page), **understood at a glance** (what, how much, how close), **made easy to complete** (the cart offers well-matched second games with one tap), and **shown identically everywhere money appears** (cart, checkout, payment, confirmation, order history, admin). Done when a shopper can go from one board game to a discounted pair in the cart without leaving it, and the amount charged equals the amount shown, to the paisa.

How we will know it works: events (no personal data) count how often the prompt is shown, a suggested game is added, and the deal ends up applied at checkout (BUN-17).

## Users

- **Shopper:** sees and uses the deal.
- **Visitor:** sees the offer line on public pages (product, category), cannot use a cart.
- **Admin and manager:** see the discount on orders. Neither can edit the deal in version 1 (Q71).

## Scope

**In:**

- The deal rule, priced on the server only.
- Product page and board-games category page notes; cart prompt, progress and suggestions; cart, checkout and order totals with a Subtotal, Bundle deal and Total.
- Suggestions of second games that **match by age and players**.
- The deal copied onto the payment and the order, so history never changes.
- A safety check that the total the shopper saw is the total charged.

**Out:**

- Other deals (buy 3 get 1, coupon codes, tiers, other categories). The code is shaped so a second deal is one more entry (BUN-14), but only this one is built.
- An admin screen to edit or switch the deal (Q71). Changing it is a code change.
- Partial returns, which do not exist yet. If they are added, the deal must be recomputed for what stays.
- Purchase-history recommendations ("customers also bought"): the shop has no purchase data and must not pretend to.
- Countdown timers, scarcity claims, popups, pre-added items.

## Research

What other shops do, what the evidence says, and what we take from it. Evidence on this exact tactic is thin, and I say so where it is.

| Finding | Source | What we do with it |
| --- | --- | --- |
| Baymard's testing says offers should sit **next to the price** on the product page, and about 14% of sites put them far away, which makes it hard to tell which offer applies. It also recommends applying qualifying offers **automatically and showing them clearly in the cart**, and calls a visible promo-code box a distraction | [Baymard, product page price discounts](https://baymard.com/research-articles/product-page-price-discounts), [Baymard, grocery benchmark](https://baymard.com/research-articles/grocery-ecommerce-benchmark) (their guideline pages #816 and #732 would not load, so I could not read them) | The offer line sits directly under the price. No code box, ever. Auto-applied, with the discount as its own visible line in the cart |
| Merchants say bundles work best **at the point of purchase** (a widget on the product page, and a second one in the cart before checkout) rather than on a separate bundle page | [Shopify community](https://community.shopify.com/t/do-you-use-product-bundles/569024), [Shopify, bundling for retail](https://www.shopify.com/retail/bundling-for-retail) | Product page and cart, plus a quiet strip on the category page. No bundle landing page |
| A cart progress message ("you are X away") that updates as the cart grows and turns into a confirmation when reached raised average order value 9.2% in one A/B test, with the conversion change not significant. That test was for free shipping, and vendor claims of 10 to 25% have no source | [CleanCommit A/B test](https://cleancommit.io/ab-tests/visual-free-shipping-progress-indicator/) | Use a progress message that changes state. Treat the lift as unproven for our shop and measure it (BUN-17) |
| People work harder when they are shown they have **already made progress** (a loyalty card with two stamps given free was finished faster, 34% against 19% redeemed in a car-wash study). This is from physical loyalty cards, not carts | [Kivetz, Urminsky and Zheng 2006, summarised by Columbia Business School](https://business.columbia.edu/insights/chazen-global-insights/goal-gradient-hypothesis-resurrected-purchase-acceleration) | The first board game really does count, so the prompt says "1 of 2" and shows the first step already filled. That is true, not a trick |
| Under 100, a percentage feels bigger; over 100, an amount in money feels bigger. This is a popular rule of thumb, not a firm finding, and the original papers find it is conditional | [Jonah Berger, "Fuzzy math"](https://jonahberger.com/fuzzy-math-what-makes-something-seem-like-a-good-deal/) | Our games cost ₹499 to ₹3,499, so we lead with **rupees saved** ("save ₹120") and give the percentage as the rule ("10% off") |
| Consumers respond to a bigger bundle discount and to how it is framed; offering the bundle **and** the single items (mixed bundling) is what a normal shop does | [Emerald, bundling decisions and purchase intention](https://www.emerald.com/insight/content/doi/10.1108/09684909710171873/full/html) (abstract only) | Games stay buyable one at a time. The deal is a reward for the second, never a gate |
| Board-game sellers already run quantity offers: Zatu is reported to give 3% off three and 5% off five (a blog comment, unverified), BoardGameGeek Store runs "buy five, the cheapest is free" in sales, and GameStop's pre-owned offer goes 10% off two or three, up to 30% off six or more | [Stonemaier comment](https://stonemaiergames.com/?p=16766), [BGG Store](https://boardgamegeekstore.com/pages/bfcm-2025), [Slickdeals](https://daily.slickdeals.net/shopping/gamestop-preowned-games-deal/) | A flat 10% for two is more generous and simpler than most of these, which makes it easy to explain. Tiers can be added later (BUN-14) |
| India's dark-patterns guidelines (30 Nov 2023) name **false urgency** (invented scarcity or deadlines), **basket sneaking** (adding items without consent) and **drip pricing** (price parts revealed late) | [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=1983994) | No timer, no "only 2 left" on the offer, nothing added without a tap, the conditions in the first sentence, the full amount before payment |
| From 1 January 2027, a changed e-commerce rule requires an advertised price cut to show the **lowest price of the last 30 days** (the "prior price"), to stop inflated "was" prices. I have not read the official notice, and sources differ on the notification date | [Chambers](https://chambers.com/articles/india-s-new-e-commerce-rules-what-the-consumer-protection-e-commerce-amendment-rules-2026), [Bar & Bench](https://www.barandbench.com/columns/counting-backwards-the-prior-price-rule-and-the-regulation-of-discount-claims-in-indian-e-commerce) | We never show a struck-out "was" price. The unit price stays the real price, and the deal is a separate, conditional line. Added to the "check with a professional" list in `docs/SECURITY.md` §6 |

**Gaps:** no study found on "add one more" nudges for multi-buy baskets, and none on bundle design for toys specifically. What follows is judgement built on the sources above and on our own filters, so we measure it.

## Our approach

Five ideas, each tied to something the shop already has.

1. **Pair by age and players.** Other shops say "frequently bought together", which needs purchase history we do not have and must not invent. We suggest second games that **share the age stage and overlap in player count with the game already in the cart**, and say exactly that ("Also ages 8+, 3 to 4 players"). It is true, it is the way our shoppers already choose, and it answers the real question: "what else would work for the same kids?"
2. **Two peaks.** The brand is peaks. The deal's progress is two small peak shapes: the first is filled when one board game is in the cart, the second fills when the pair is complete. The words carry the meaning ("1 of 2"); the shapes are decoration.
3. **Rupees first, one line, the same everywhere.** "Save ₹120" is the headline, "10% off both games" the rule. The discount is its own line (Subtotal, Bundle deal, Total) and is worded and placed identically in the cart, at checkout, on the confirmation and on the order.
4. **Quiet before the cart, active in the cart.** Product and category pages carry one calm line each. The cart, where a decision is being made, holds the prompt and the suggestions. Nothing pops up.
5. **No pressure, only facts.** No timers or scarcity, nothing pre-added, no loss warnings. If a game is removed, the cart says plainly that the deal no longer applies and how to get it back.

## The rule

- **Deal id** `bundle-board-games`. **Eligible:** products whose category is `board-games` ("Board and card games"). A line that is unavailable (archived or out of stock) does not count, the same as it is left out of the total today.
- **Applies** when the eligible lines hold **2 or more units** (Q66, Q67). It then takes **10% off every eligible unit**.
- **Money, in whole paise.** `eligibleSubtotal` is the sum of unit price × quantity of eligible lines. `discount = floor((eligibleSubtotal × 10 + 50) / 100)`: one rounding, half up, on the whole. The discount is shared back to the lines in proportion to their subtotals, remainders going to the largest remainders (ties by product id), so the shares add up to the discount exactly.
- **Unit prices never change.** The discount lowers what is paid, not the price of any game. Reviews, ratings and the catalogue are unaffected.
- **Only the server prices.** The API computes it for the cart, the payment and the order. The web app shows what it is sent. A small shared function can estimate "if you add this game you save about ₹X" for the product-page hint, and the cart's own figure is the one that counts.
- **The definition is one constant** in `packages/shared` (id, label, category slug, minimum units, percent off). Switching it off or changing it is one edit and a deploy.

## What the shopper sees

Wording is final text unless the questions change it. "Games" means board games here.

| Where | State | What it says and shows |
| --- | --- | --- |
| Product page (board games only), directly under the price | No board game in the cart | A peak mark and: "**Bundle deal:** any 2 board games, 10% off. Applied automatically in your cart." |
| | One other board game in the cart | "Buy this with *River Race* and save ₹X on both." (the amount from the shared estimate) |
| | Deal already applied | "Bundle deal applied in your cart." |
| | Any other product | Nothing |
| After "Add to cart" (the existing message) | The cart now has exactly one board game | "Added to your cart. Add one more board game to save 10%." |
| Board-games category page, under the heading | Always | One line: "Any 2 board games, 10% off. Applied automatically in your cart." |
| Cart, below the lines | No board game | Nothing. The cart does not nag |
| | **One board game: the prompt** | Two peaks, the first filled. Heading "Add one more board game, save 10%". Under it: "You have 1 of 2. The 10% comes off both games automatically." Then "Pairs by age and players" and up to three suggestion tiles. A link "See all board games" |
| | **Two or more: applied** | Both peaks filled. "Bundle deal applied: 10% off your 2 board games. You save ₹X." With three or more: "10% off all 3 board games." Each eligible line shows "Bundle deal −₹Y" under its line total |
| | A game removed so the deal ends | A polite status line: "The bundle deal no longer applies. Add one more board game to get it back." and the prompt returns |
| Cart summary (and checkout summary) | Deal applied | Three rows: **Subtotal**, **Bundle deal (10% off 2 board games) −₹X** in green, **Total**. "No shipping charge." stays |
| | No deal | Total only, as today |
| Checkout | | Same rows. The pay button shows the final amount, "Pay ₹…" |
| Confirmation, order page, order list | Order has a deal | Items show the price paid per line, then Subtotal, Bundle deal, Total. The list shows the total paid |
| Admin order | | The same rows, with the deal's name |

**A suggestion tile** (one board game, not in the cart, in stock): picture, name (two lines at most), the stage badge, "Ages 8+ · 3 to 4 players", price, and one button **"Add, save ₹X"** where X is what the pair would save. It adds one unit through the existing cart call, on the shopper's tap only. The button is 44px high.

**Which games are suggested** (Q69): board games in stock and not in the cart, scored by (1) the same age stage as the game in the cart, (2) player counts that overlap, (3) the higher average rating where reviews exist, (4) the price nearest to the game in the cart, then product id. At most three; none when there is nothing to offer, in which case the prompt shows only the link.

**Layout and alignment.**
- *Desktop (1024px and up):* the prompt or applied strip sits **in the left column under the lines**, left-aligned with the lines and the same card style (border, radius, padding); the sticky summary stays on the right. Suggestions are three tiles in a row.
- *Tablet:* same, tiles in a row of up to three, narrower.
- *Phone:* single column: lines, then the prompt **directly above the summary**, so it is the last thing read before the total. Suggestions are stacked rows (picture left, text right, button full width under the text).
- Money columns are right-aligned and use tabular figures, so Subtotal, Bundle deal and Total line up with the line totals.
- The prompt has a pale yellow tint and the applied strip a green text and tick on the card colour (the green token has the contrast for text on a card). Neither colour alone says anything: the words do.
- Motion: the second peak fills with an opacity change; no movement; none under reduced motion.

**Accessibility.** The progress is text first ("1 of 2") and the peaks are `aria-hidden`. Changes in the cart's deal state are announced in a polite `role="status"`. Every button is reachable in order and 44px high. Focus is not moved by the page when a suggestion is added; the added game appears in the lines and the status says "Added *Game*. The bundle deal now applies. You save ₹X."

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| BUN-1 | Two or more eligible units in the cart get 10% off those units, computed on the server | Cart totals match the rule for 1, 2, 3 units, the same game twice, and a mix with non-board games, to the paisa |
| BUN-2 | The discount is rounded once and shared back to the lines exactly | For odd prices, the line shares add up to the discount; a test covers prices that do not divide by ten paise |
| BUN-3 | Unavailable lines never count toward the deal | An archived or out-of-stock line is left out of both the count and the discount |
| BUN-4 | Unit prices are never changed or struck through | No "was" price appears anywhere; the line's unit price is the product's price |
| BUN-5 | The cart shows Subtotal, Bundle deal and Total, and a per-line saving | As in the table above, with the same figures as the API |
| BUN-6 | With one eligible game, the cart shows the prompt, the progress and suggestions | The prompt reads "1 of 2"; the suggestions follow the ranking above |
| BUN-7 | A suggestion is added only by a tap, one unit, and the cart then shows the deal | No game is ever added by the page itself; adding goes through the cart call and its limits |
| BUN-8 | Removing a game that ends the deal says so | The status line appears and the prompt returns |
| BUN-9 | The product page shows the deal next to the price for board games, and a personalised line when relevant | The three states above; nothing on other products |
| BUN-10 | The category page for board games carries the one-line offer | Present on `/category/board-games` and nowhere else |
| BUN-11 | Checkout charges exactly the total shown | The payment amount equals the cart total; the pay button shows it |
| BUN-12 | The total the shopper saw is checked at payment | `POST /orders` carries `expectedTotalMinor`; a difference is refused with 409 `CART_CHANGED` and "Your total changed. Please review your cart." and nothing is charged |
| BUN-13 | The deal is copied onto the payment and the order, so later changes never alter history | An order made with the deal reads the same after the deal constant is changed; orders made before this feature read as having no discount |
| BUN-14 | A deal is data, not scattered conditions | The rule lives in one constant, and the pricing function takes a list of deals, so a second is an addition (not built) |
| BUN-15 | Cancel and refund use the amount paid | Cancelling a Placed order refunds `amountMinor` (the discounted total) and restores stock as before |
| BUN-16 | The conditions are never hidden, and nothing creates pressure | No timer, scarcity text, pre-added item, popup, promo-code box or loss warning; the first sentence of every deal message states the condition |
| BUN-17 | The nudge can be measured, without personal data | Events: `deal_prompt_shown`, `deal_suggestion_added`, `deal_applied_at_checkout`, each with the deal id and no user, product name or amount |
| BUN-18 | Works with keyboard and screen reader, on phone, tablet and desktop | The accessibility sweep stays clean; no sideways scroll at 375, 768, 1440; status announced; 44px targets |

## Non-functional requirements

- **Security and privacy:** the client never sends a price or a discount, only the total it saw (BUN-12), which can only cause a refusal. Suggestions come from the shopper's own cart and public product data. Events carry no personal data. The deal is public information, so the offer lines on public pages need no sign-in.
- **Performance:** pricing is a pure loop over at most 50 lines. The cart view needs one more indexed read (the category by slug). Suggestions: one query for at most 50 candidates in the category, ranked in memory; fetched by the cart page only when it shows the prompt.
- **Accessibility and responsiveness:** BUN-18 and the layout above.
- **SEO:** the offer lines on public pages are plain text and add no structured-data price claim; `Offer` data stays the single real price.
- **Maintainability and portability:** no new package. Pricing lives in `packages/shared/src/bundle-deal.ts`, pure and tested, used by the API as the authority and by the web only for the product-page estimate. Cart code asks for a priced cart from one function.

## Edge cases and failures

- **Same game twice:** counts as two units (Q66) and qualifies.
- **Three or more:** every eligible unit gets 10% (Q67). The message says "all 3".
- **A mix:** puzzles and other categories are priced normally and shown without a discount line.
- **Price changes while the cart is open:** the existing review banner appears, and the discount is recomputed from the new price.
- **Stock shrinks below the quantity:** the line is blocked as today; the discount shown follows what can be bought.
- **A suggestion sells out between view and tap:** the cart call refuses with the existing message and the tile is removed.
- **Admin moves a product out of, or into, board games, or archives it:** the next cart read re-prices. Orders already made are unchanged.
- **Two tabs:** a game removed in one tab changes the total, so the other tab's payment is refused by BUN-12 and asks the shopper to review.
- **Pay pressed twice, or the payment confirms later through the webhook:** the payment record holds the priced snapshot, so every replay and the webhook produce the same order and amount (CHK-2 stays true).
- **Order cancelled:** whole-order only, so the paid amount is refunded and the deal needs no recomputing.
- **The suggestions call fails:** the prompt still shows its text and the "See all board games" link.
- **Very small or odd amounts:** the rounding rule and its test cover them; a discount can never exceed the eligible subtotal or make the total less than 1 paisa (orders already require a positive total).
- **Admin edits the deal constant after orders exist:** history is a copy (BUN-13); only new carts change.

## Data and API changes

- **Cart view (`GET /cart`, and every cart change):** adds `subtotalMinor`, `discountMinor`, `deals` (a list of `{ id, label, percentOff, eligibleUnits, applied, savedMinor }`) and a `discountMinor` on each line. `totalMinor` keeps meaning "what will be paid".
- **`GET /cart/suggestions`** (signed in): up to 3 `{ id, slug, name, imageUrl, priceMinor, stage, playersMin, playersMax, savingMinor }`; an empty list when the cart does not hold exactly one eligible unit. Normal signed-in rate limit.
- **`POST /orders`:** adds `expectedTotalMinor` (positive whole number, required). 409 `CART_CHANGED` when it differs.
- **`payments` and `orders`:** add `subtotalMinor`, `discountMinor`, `deals` (a copy: id, label, percentOff, amountMinor) and a `discountMinor` on each item. `totalMinor` and `amountMinor` are the amounts paid. Old documents read as zero discount through defaults; no backfill.
- **Order views:** line `lineTotalMinor` becomes price × quantity minus the line's discount; the order view adds `subtotalMinor`, `discountMinor`, `deals`.
- **`packages/shared`:** `BUNDLE_DEAL`, `priceBundleDeal(lines)`, `savingIfAdded(...)`, schema changes, `DealView` type.
- **No new collection, error code or setting.**

## Third-party dependencies

None. No package, no outside service. The peak shapes are two small inline SVGs, the way the stage badges are.

## Tasks

- [x] **T1 Shared.** `BUNDLE_DEAL`, `priceBundleDeal` (rounding, sharing, eligibility), `savingIfAdded`, schemas and types, with tests including odd paise.
- [x] **T2 Cart pricing.** Cart view carries subtotal, discount, deals and per-line discount; eligibility from the category slug; tests.
- [x] **T3 Suggestions.** Ranking by stage, players, rating and price; `GET /cart/suggestions`; tests for exclusions, ranking, empty cases.
- [x] **T4 Checkout.** Price at `POST /orders`, `expectedTotalMinor`, snapshot on payment and order, replay and webhook paths, cancel and refund; model defaults for old orders; tests.
- [x] **T5 Order views.** Presenter, admin order, DATA-MODEL; tests with an old-shaped order.
- [x] **T6 Cart UI.** Prompt, applied strip, peaks, tiles, status line, summary rows, per-line saving; tests for every state.
- [x] **T7 Checkout and order UI.** Summary rows, pay amount, confirmation, order page, list.
- [x] **T8 Product and category pages.** Buy-box lines, the after-add message, category strip; tests.
- [x] **T9 Events.** The three events through the analytics adapter, with no personal data; test.
- [x] **T10 End to end.** One game then a prompt; add a suggested game; applied; pay; confirmation shows the deal; remove a game; phone layout; accessibility and layout sweeps.
- [x] **T11 Documents.** PRD, SCREENS, API, DATA-MODEL, DESIGN, SECURITY §6, TEST-PLAN, OPERATIONS, Build plan, `DECISIONS.md`.
- [x] **T12 Verify.** Prettier, ESLint, TypeScript, dependency-cruiser, Knip, all unit tests, the whole end-to-end suite, `bun audit`.

## Open questions

| ID | Question | Recommendation |
| --- | --- | --- |
| Q65 | Which products are eligible? | Everything in the "Board and card games" category (slug `board-games`), so card games count too. The copy says "board games" for short; say if you want card games left out and I will add a per-product switch instead |
| Q66 | What is "2"? | Two **units**, so two copies of one game qualify. It suits gifts for two children and removes a confusing "why not?" |
| Q67 | What about three or more? | All eligible units get 10%. It is the simplest to explain and never punishes buying a third game |
| Q68 | Where is the offer shown? | Product page (board games), the board-games category page, the cart, checkout and every order record. **Not** on product cards and not on the home page, to keep those calm. Add a card tag later if the numbers say people miss it |
| Q69 | What does the cart suggest? | Up to three board games that match the age stage and player count of the game in the cart, with a one-tap "Add, save ₹X". No "frequently bought together" wording, because the shop has no purchase data |
| Q70 | Protect the shopper from a changed total? | Yes: `POST /orders` carries the total the shopper saw, and a difference is refused with "Your total changed. Please review your cart." It is the check that makes "charged exactly what was shown" a guarantee |
| Q71 | Who can change the deal? | In version 1 it is one constant in the code (a deploy to change or switch off). An admin screen for deals is a separate spec, once you know which deals you want |
