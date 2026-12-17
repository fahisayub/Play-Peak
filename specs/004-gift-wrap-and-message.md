# 004. Gift wrap and message

Status: **built and verified 2026-12-17.** Q73 to Q83 confirmed by default (the user said "go with the recommendations"). See "Changes made while building" at the end.

## Problem

Toys and board games are mostly bought as gifts. Today a parent who wants a game wrapped, with a note for the child, has no way to ask for it. They can see how the game looks, but not how the wrap will look, so they would not trust an add-on they cannot picture.

## Goal

At checkout a shopper can add **gift wrap for ₹49** and a **message of up to 150 characters**. They can see real example photos of each wrap style before choosing, and a preview of the card with their words on it. The wrap and the message are saved with the order and shown in order history and to the team who packs it. The ₹49 is never a surprise: it is shown on the choice, in the totals and on the Pay button, and nothing is added unless the shopper ticks it.

Done when: a shopper can choose a style from photos, type a message, see the total change, pay exactly that total, and read the same style and message later in their order; an admin sees them on the order.

## Users

- **Shopper:** chooses and pays. **Admin and manager:** read the style and message on the order to pack it. **Visitor:** sees nothing (checkout needs sign-in).

## Scope

**In:** one "Gift options" step in checkout; three wrap styles at one price; a message of up to 150 characters; example photos with captions; a card preview; the price and the choice priced on the server and checked against the total the shopper saw (as in spec 003); a copy on the payment and the order; order screens and admin order screen; one line in the cart saying it is available; privacy page line; tests; documents.

**Out:** per-game wrap (one wrap covers the whole order, Q73); choosing a different recipient address for a gift (the address step already lets the shopper enter the recipient's name and address); hiding prices on a packing slip (there is no packing slip in version 1); editing the wrap or message after the order is placed; paid upgrades such as ribbons or cards; wrapping fees tax (see SECURITY §6); an admin screen to change the price or styles (a constant in code, as the bundle deal).

## Research

| Finding | Source | What we do |
| --- | --- | --- |
| Gifting options are hard to find or missing on most shops: Baymard counts 80% showing no gift options on the product page and 46% allowing no gift orders at all (their sample, from their free article) | [Baymard, gifting flow](https://baymard.com/research-articles/gifting-flow) | Say wrap is available early: one line in the cart, the full choice in checkout. A product-page line is left for later (Q78) |
| In Baymard's testing 53% of people sending a gift also wrote a personal message (as summarised by an agency; the paid pages I could not read) | [Domaine summary of Baymard](https://domaineworldwide.com/insights/commerce-insights/7-ways-to-effectively-implement-gifting-features/) | Make the message easy and part of the same choice; keep it short |
| People "want to see what they are getting" and what the recipient will see; sellers who show the wrapped result sell more add-ons (vendor claim, unverified) | [ConversionXL, guidelines 245 to 247](https://conversionxl.com/ecommerce-best-practices/guidelines-245-247/) | Photos of each style, a card preview |
| Merchants tier wrap so shoppers pick a level of presentation; one app ties the message length to the option chosen | [Shopify, gift wrapping](https://www.shopify.com/enterprise/blog/gift-wrapping-ecommerce) | Three styles at one price (simple, no tier arithmetic); one fixed limit of 150 |
| One message per order is enough and the quick choice; per-item messages suit mixed carts but cost more to build | [GroPulse on gift messages](https://gropulse.com/how-to-offer-personalized-gift-messages-on-shopify/) | One wrap and one message per order |
| Buyers' worst regret is the gift arriving with a normal receipt or to the wrong place; say whether the message is inside or outside the parcel | [Baymard](https://baymard.com/research-articles/gifting-flow), [Domaine](https://domaineworldwide.com/insights/commerce-insights/7-ways-to-effectively-implement-gifting-features/) | Say "the card goes inside the wrap"; remind that the address step is where the recipient goes |
| In India a **pre-ticked paid add-on** is a named dark pattern (basket sneaking). The CCPA has fined shops for pre-selected small charges (₹10 and ₹1 donations) and for fees added at checkout. A fee such as gift wrap is allowed when it is disclosed at the point of purchase. I read the draft text; the notified wording is unconfirmed | [Draft guidelines (CCPA)](https://consumeraffairs.nic.in/sites/default/files/file-uploads/latestnews/Draft%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%202023.pdf), [Bar & Bench](https://www.barandbench.com/law-firms/view-point/from-nudge-to-notice-what-indias-dark-pattern-orders-mean-for-digital-business), [Business Standard](https://www.business-standard.com/industry/news/ccpa-fines-indigo-zepto-bookmyshow-dark-patterns-quick-commerce-penalty-126080600580_1.html) | **Unticked by default**; the price on the choice itself; the same ₹49 in the totals and on the Pay button; the choice never carried over from an earlier order |
| Photos: Unsplash photos are free for commercial use under the Unsplash licence (checked per photo; some are paid "Unsplash+"); Pixabay says its photos are free; Shopify's Burst photos use a different licence | [Unsplash gift search](https://unsplash.com/s/photos/gifts), [Pixabay wrap search](https://pixabay.com/photos/search/wrap/) | Use only photos whose own page says the free licence; keep a credits file; mark every one "Example photo" (below) |

**Gaps:** I found no study of how many characters a gift note should have or whether a live card preview raises conversion. 150 is your number; the preview is judgement.

## Our approach

1. **Show it, honestly.** Each style is a card with a photograph. A shopper can open "See examples" and look at three photos of that style (the wrapped gift, a close-up of the ribbon and tag, the note card), each captioned. **Every photo is labelled "Example photo"**, because stock photographs are not our own parcels, and a caption says what is true for the real thing: wrapped in this style, with a card inside. When you have your own photos they replace these one for one.
2. **Say what it is not.** A short "Good to know" under the photos: the wrap covers the game's own box, not the shipping carton; the card goes inside the wrap; colours and patterns may vary slightly; wrapping does not change delivery. This is the "how it looks and how it does not look" part.
3. **A real preview.** As they type, a card mock-up shows their words (and the count, "37 of 150") so they see how the note will read before paying.
4. **Plain money.** One unticked checkbox "Add gift wrap, ₹49" (price in its label, not behind it). Ticking it adds the styles and the message box and shows "Gift wrap +₹49" in the totals; the Pay button shows the new amount.
5. **Never a surprise.** The server prices the wrap and refuses a payment whose total the shopper did not see (the check from spec 003).

## The rule

- **Price:** ₹49 (4,900 paise) once per order, however many games. Not discounted by the bundle deal; the deal still applies only to board games.
- **Styles (placeholder names, Q74):** Classic Kraft, Party Pop, Mountain Peak. Same price. One must be chosen when wrap is on.
- **Message:** optional, up to 150 characters (letters, digits, punctuation, emoji and spaces, counted as characters people see). Plain text, no line breaks, trimmed. Only with wrap, because the card goes in the wrap (Q75). Shown as text everywhere, never as markup.
- **Total** = subtotal, minus the bundle deal, plus the wrap. The payment amount, the order total and any refund all use it.
- **Fixed at checkout.** After the order is placed the wrap and message cannot be changed. Any refund the shop makes through the payment (for example when a game sold out while paying) uses the amount paid, which includes the wrap. Cancelling an order works as it did before this spec: this version does not refund on cancel.
- **One constant** `GIFT_WRAP` in `packages/shared` (price, label, styles, message limit).

## What the shopper sees

| Where | What |
| --- | --- |
| Cart | One line under the summary: "Gift wrap and a message are available at checkout, ₹49." No tick box here |
| Checkout, new step "Gift options" between the address and payment | Unticked checkbox "Add gift wrap, ₹49". Ticked: three style cards (photo, name, "Example photo", a "See examples" button), a radio for the style, the message box with the counter and the "Good to know" lines, and the card preview. Unticked: nothing else shows and nothing is sent |
| Checkout summary and Pay button | "Gift wrap +₹49" row only when ticked; "Pay ₹…" with the new total |
| Confirmation, order page | "Gift wrap: Mountain Peak, ₹49" and "Your message: …" |
| Order list | Unchanged (it shows the total paid) |
| Admin order | A clearly marked "Gift wrap" box: style and the message in full, so whoever packs the order sees it |

**Layout.** The three style cards sit in a row at 640px and wider and stack on a phone, picture left and text right at about 88px. "See examples" opens a dialog (the shop's existing dialog) with the three photos one after another, captions, and the "Good to know" list; arrow keys and visible Previous and Next buttons; it closes with Escape and returns focus. Pictures are shown whole, never cropped through the subject, on the card colour. Alt text describes what is in the photo. The counter is announced politely at 130 characters and when the limit is reached; the box stops at 150.

**The photos (11).** Three styles times three examples (the wrapped gift, the ribbon and tag close-up, the note card) is nine, plus one general photo of the wrapped game beside its card for the section, plus one "inside the parcel" photo showing wrap inside the shipping carton, which is the "what is not included" picture. I will choose them from free-licence sources, check each licence on its own page, show you a contact sheet before anything is committed, and keep a credits file. Stored as files in the web app, not the database.

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| GIFT-1 | Gift wrap is an unticked option costing ₹49 per order | Nothing is added unless ticked; the choice is not remembered between orders |
| GIFT-2 | One of three styles must be chosen when wrap is on | Paying without a style is refused |
| GIFT-3 | A message of up to 150 characters can be added when wrap is on | 151 is refused by the server and cannot be typed in the form; empty is allowed; line breaks and markup are not kept |
| GIFT-4 | The server prices the wrap | The payment amount is subtotal minus deal plus ₹49 |
| GIFT-5 | The total the shopper saw is checked | A different total gives `CART_CHANGED`, nothing charged |
| GIFT-6 | The choice is copied onto the payment and the order | An order reads the same after the price or styles change; old orders read as no wrap |
| GIFT-7 | Example photos with captions are shown for each style | Each of the three styles opens three captioned photos, all labelled "Example photo"; every image has alt text |
| GIFT-8 | A live preview of the card with a character counter | The words appear as typed; the counter is correct for emoji |
| GIFT-9 | Order history shows the wrap and message | On the confirmation, order page and admin order; the message is escaped |
| GIFT-10 | The wrap shows in the totals everywhere money is listed | Cart note, checkout rows and Pay button, confirmation, order, admin |
| GIFT-11 | Refunds use the amount paid | A refund made through the payment equals the total including the wrap |
| GIFT-12 | Works by keyboard and screen reader and on phone, tablet and desktop | No sideways scroll at 375, 768, 1440; dialog focus handled; 44px targets |

## Non-functional requirements

- **Privacy:** the message is personal text. It is stored only on the payment and order, never logged, never sent to analytics, and named on the privacy page. It stays as long as the order does.
- **Security:** validated at the boundary with one shared schema; stored as text; rendered as text (no HTML). Length checked on server and in Mongoose.
- **Performance:** photos sized to about 800px wide, JPEG or WebP, under 120 KB each, lazy-loaded except the first of each style; the dialog loads its photos when opened.
- **Maintainability:** styles and price in one shared constant; copy in one file; no new package; no outside service.

## Edge cases

- **Ticked then unticked:** the style and message are kept in the form while the page is open but not sent.
- **Total moves while on the page** (price change, stock): the payment is refused with the existing "Your total changed" message; the wrap choice stays.
- **Payment confirms later through the webhook:** the wrap lives on the payment record, so the order is made the same.
- **Old orders:** read as no wrap; no backfill.
- **Very long or odd text:** 150 characters, emoji counted as one each (grapheme count); leading and trailing spaces trimmed; control characters removed.
- **Cart empty or blocked:** checkout already returns to the cart.
- **Style removed later from the code:** an order keeps its own copy of the style name and price.

## Data and API changes

- **`POST /orders`:** adds optional `gift: { style: 'kraft' | 'party' | 'peak', message?: string }`. Absent means no wrap. `expectedTotalMinor` already covers the new total.
- **Cart view:** unchanged (wrap is chosen at checkout). The checkout page adds ₹49 on screen from the shared constant; the server decides.
- **`payments`, `orders`:** add `giftWrap?: { style, label, priceMinor, message? }` (a copy) and `giftWrapMinor` (0 when none); `totalMinor` and `amountMinor` include it. Order views add `giftWrap`.
- **`packages/shared`:** `GIFT_WRAP`, `giftOptionSchema`, `countCharacters`, `cleanMessage`.
- **No new collection, error code or setting.**

## Third-party dependencies

None. Photos are files with credits.

## Tasks

- [x] **T1 Photos.** Shortlist and license-check 11 photos, contact sheet for your approval, resize, credits file, alt text and captions.
- [x] **T2 Shared.** `GIFT_WRAP`, schema, message cleaning and counting, tests.
- [x] **T3 Pricing and checkout.** Server pricing, `gift` on `POST /orders`, total check, copy on payment and order, models with defaults, tests including old orders and refund.
- [x] **T4 Order views.** Presenter, order screens, admin order box, tests.
- [x] **T5 Checkout UI.** Gift options step, style cards, examples dialog, message box, counter, preview, totals rows, Pay amount, cart line; tests.
- [x] **T6 End to end.** Pick wrap, write a message, see the total, pay, read it on the order and as admin; phone layout; dialog by keyboard.
- [x] **T7 Documents.** PRD, SCREENS, API, DATA-MODEL, DESIGN, SECURITY (privacy and professional checks), TEST-PLAN, privacy page, Build plan, DECISIONS.
- [x] **T8 Verify.** Prettier, ESLint, TypeScript, dependency-cruiser, Knip, all unit tests, full E2E, `bun audit`.

## Open questions

| ID | Question | Recommendation |
| --- | --- | --- |
| Q73 | Wrap once per order or per game? | Once per order, ₹49 flat. One card, one message, simplest to explain |
| Q74 | How many styles, at what price? | Three styles at the same ₹49 so the choice is about looks, not price. Names are placeholders: Classic Kraft, Party Pop, Mountain Peak |
| Q75 | Can the message be sent without wrap? | No. The card goes inside the wrap, so the message is part of the wrap choice |
| Q76 | Pre-ticked or unticked? | Unticked, price in the checkbox label. A pre-ticked paid add-on is a named dark pattern in India |
| Q77 | Where is it offered? | The checkout step; a one-line note in the cart. Not on every product page in version 1 |
| Q78 | Product-page line for gifts? | Later. It helps discovery but needs cart-wide design, so not in this spec |
| Q79 | The 11 photos | Free-licence stock photos, each licence checked and credited, each labelled "Example photo", for you to approve before commit; replace with your own when you have them |
| Q80 | Message rules | 150 characters as people see them, plain text on one line, shown as text everywhere, empty allowed |
| Q81 | After the order | Fixed. Refunds made through the payment use the amount paid, wrap included. Edits after payment are out of scope |
| Q82 | Who sees it? | The shopper on the confirmation and order page; the team on the admin order in a marked box |
| Q83 | Tax on the wrap | Not handled in version 1. Added to the check-with-a-professional list (is ₹49 inclusive of GST, and how is it shown on an invoice) |

## Changes made while building

- **Photos (T1):** Unsplash, Pexels and Pixabay block automated access, so the photos were found through the Openverse index with a CC0 and public-domain filter, shown on a contact sheet and chosen by eye. All eleven are CC0 (credits and source pages in `apps/web/public/gift-wrap/CREDITS.md`), resized to 900px wide and 29 to 113 KB each. Three styles with three photos each, plus a note-card photo and a wrapping-by-hand photo. The wrapping-by-hand photo is the fourth slide of every style's dialog; the note-card photo is not used on screen yet. Two photos have a Christmas feel (a snowflake pattern and tag) because free gift photos are mostly seasonal: swap them for your own when you have them.
- **Style choice:** no style is pre-chosen when the box is ticked, and Pay stays off with "Choose a gift wrap style, or untick gift wrap." until one is picked (GIFT-2). The style can also be chosen from the examples dialog.
- **Message:** the box cuts a paste to 150 characters (emoji whole), turns line breaks into spaces and ignores Enter; the server does the same cleaning and refuses more than 150 or more than 1000 raw characters. Markup is not stripped (so "<3" survives); it is shown as text everywhere.
- **Refunds:** cancel did not refund before this spec and still does not; refunds through the payment use the amount paid, which includes the wrap (the spec's first draft said cancel refunds, which was wrong).
- **Shared:** `GIFT_WRAP`, `priceGiftWrap`, `countCharacters` (grapheme count through `Intl.Segmenter`), `limitCharacters`, `cleanMessage`, `giftOptionSchema`, `GiftWrapCopy`.
- **Bug found by the tests:** a 150-character message with no spaces pushed the phone layout 979px wide; the grid column is now `minmax(0, 1fr)` and long words wrap anywhere.
- **Not done, on purpose:** no analytics event for gift wrap (the message must never reach analytics, and a bare count was not asked for).

