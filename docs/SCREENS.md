# Play Peak screens, journeys and responsive behaviour

**Status: confirmed, 2026-12-15.** Covers Build plan steps 0.3 and 0.4. `docs/PRD.md` wins on behaviour and `docs/DESIGN.md` on looks.

Marks: **(Q…)** and **(A…)** point to decisions and additions in `DECISIONS.md`, confirmed on 2026-12-14 and now in the PRD.

## 1. Route map

| Address | Screen | Who | Phase |
| --- | --- | --- | --- |
| `/` | Home | Anyone | 3 |
| `/products` | Product list | Anyone | 3 |
| `/category/[slug]` | Category list (Q16) | Anyone | 3 |
| `/products/[slug]` | Product page | Anyone | 3 |
| `/about` | About | Anyone | 3 |
| `/privacy`, `/terms`, `/shipping-returns`, `/contact` | Information pages (A11) | Anyone | 3 |
| `/sign-up`, `/log-in` | Sign up, log in | Signed out | 2 |
| `/cart` | Cart | Signed in | 4 |
| `/checkout` | Checkout | Signed in | 4 |
| `/checkout/processing/[paymentId]` | Payment confirming | Owner | 4 |
| `/checkout/confirmation/[orderId]` | Order confirmation | Owner | 4 |
| `/orders`, `/orders/[id]` | History, detail | Owner | 4 |
| `/addresses` | Addresses | Signed in | 4 |
| `/account` | Account | Signed in | 5 |
| `/admin` | Goes to `/admin/orders` | Admin | 5 |
| `/admin/products`, `/admin/products/new`, `/admin/products/[id]` | List, create, edit | Admin | 5 |
| `/admin/categories` | Categories | Admin | 5 |
| `/admin/orders`, `/admin/orders/[id]` | List, detail | Admin | 5 |
| `/admin/payments`, `/admin/payments/[id]` | Payments list, detail | Manager and admin (view); admin (refund) | 5 |
| `/admin/customers` | Customers | Admin | 5 |
| `/admin/reviews` | Reviews waiting and decided | Admin | 5 |

### Access

| Situation | Result |
| --- | --- |
| Visitor opens a signed-in page | `/log-in?next=…`, then back. `next` accepts only addresses on this site |
| Signed-in user opens sign up or log in | Home |
| Signed-in person without the permission opens an admin page (a shopper anywhere in admin, a manager on Team) | Not-found page (404); the API answers 403 |
| Someone else's order or payment | Not-found page |
| Archived or unknown product | Not-found page with a link to the list |
| Session ends while in use | Log in again, then return; typed form data is not promised |
| Account disabled while in use | Signed out on the next action |

An admin may also shop (Q20).

## 2. Query parameters

Used by `/products` and `/category/[slug]`. Every filter is in the address, so it can be shared and the back button works.

| Parameter | Values | Notes |
| --- | --- | --- |
| `q` | text, up to 80 characters | Name search |
| `age` | 3, 5, 8, 12 | Shown as the four stages (Q2) |
| `playersMin`, `playersMax` | 1–1, 2–2, 3–4, or minimum 5 | Picker choices: 1, 2, 3 to 4, 5 or more (Q3) |
| `category` | category slug | Not used on a category page |
| `priceMin`, `priceMax` | whole rupees | Converted to paise for the API (Q4) |
| `page` | 1 upwards | Changing a filter returns to page 1 |

Invalid values are ignored and dropped from the address. A page past the end shows the empty state with a link to page 1. Order is closest minimum age first when an age is chosen, otherwise newest first; there is no sort control (Q9).

## 3. Journeys

**Shopper:** Home → choose age and players → list → product → add to cart → (log in if needed, returning to the product) → cart → checkout → choose or add address → pay → confirmation → order history.

**Admin:** Log in → products → add product and image → check it on the store → orders → move Placed to Packed, Shipped, Delivered.

### Failure paths

| What happens | What the person sees | What the system does |
| --- | --- | --- |
| Payment fails | Message on checkout, "Try again" | No order; cart kept; the next attempt gets a new key |
| Payment confirms later | "Confirming your payment" screen | Checks status; moves to confirmation or back to checkout |
| Person leaves while confirming | Order appears in history once confirmed | Webhook completes it |
| Stock runs out while paying | "That sold out while you were paying. You've been refunded." | Refund; no order |
| Stock short before paying | Cart line says how many are left | Checkout blocked until reduced |
| Price changed | Banner showing old and new price, "Accept new price" | Checkout blocked until accepted |
| Product archived | Line marked "No longer available" | Checkout blocked until removed |
| Pay pressed twice | Button busy after first press | One order |
| Cancel after it was packed | "This order is already being packed" and the new status | Nothing changes |
| Connection lost | Message with "Retry"; input kept | Safe to repeat |
| Image upload fails | Error on the image field; rest of form kept | Product not saved |
| Admin saves a product that changed meanwhile | "This product changed. Reload to see the latest." | Save refused, so a sale is not undone (Q22) |
| Category in use is deleted | "Move its products first", with the count | Refused |
| Review saved | "Thanks. Your review will appear once we've checked it." | Hidden until published |
| Review changed after the admin opened it | "This review changed. Reload to see the latest." | Nothing published |

## 4. Shared parts and states

**Store header:** wordmark, search, "Shop", "About", cart with item count, account menu (or "Log in").
**Store footer:** an ink band with a torn-paper top edge, light text and yellow focus rings. Brand column (logo, "Every age has a new peak", one line on what the shop is), then three link columns: Shop by age (the four stages, each with a yellow peak that grows from Base Camp to Summit), Shop by kind (the four categories) and Help and information (About, Shipping and returns, Contact, Privacy, Terms, Cookie settings). A bottom line holds the demo line and the makers' line. Links are at least 44px tall. Tablet: the brand column on its own row, then three columns. Phone: two columns, with Help and information below in two columns (A11).

**Consent banner (PRIV-1):** small, at the bottom of public pages until answered, with Accept and Decline equally prominent. It never blocks shopping or covers the page's main action. "Cookie settings" in the footer opens it again.
**Admin shell:** a yellow band under the header on every admin page says "Admin", "You are managing the shop. Shoppers can't see these pages." and links to "View store", so it never looks like the store. Below it, a sidebar on the left lists the pages this person may open, each with an icon: Products, Categories, Orders, Reviews, Customers, and Team for admins only. The current page is marked (yellow tint, `aria-current`). The sidebar stays in view while the page scrolls. Below 1024px the sidebar becomes an "Admin menu" button that opens the same links in a panel from the left, with the current section named beside the button. Anyone signed in without the permission for a page sees the not-found page, and a visitor is sent to log in and back. `/admin` opens Orders, or the first page the person may open.

Dates and times are shown in India time, such as `14 Dec 2026, 11:30 am`.

Limits: 10 of one product, 50 cart lines, 10 addresses (Q25). The control is disabled at the limit and says why.

Unless a screen says otherwise:

| State | Behaviour |
| --- | --- |
| Loading | Skeleton in the shape of the content, outlined so it shows on paper, fading between full and half opacity (still under reduced motion). Product and category pages confirm the page exists first (`docs/SEO.md`) |
| Empty | One sentence and one action |
| Error | Short message and "Retry" |
| Success | Toast, or the next screen |
| Submitting | Button busy and disabled |

## 5. Public screens

### Home `/`
- **Purpose:** get from "my child" to matching products.
- **Content:** question "Who's playing?"; four age tiles; player pills; "Show games"; how it works in three short steps and newest products (A1); category links.
- **Actions:** either picker is optional. "Show games" opens `/products` with the choices.
- **States:** if newest products fail to load, the pickers still work.

### Product list `/products` and `/category/[slug]`
- **Purpose:** compare what fits.
- **Content:** heading (category name and description on category pages); result count; active filter chips with "Clear all"; filters; grid of 12; pagination.
- **Card:** image, name, price, stage badge, players, play time, "Out of stock" when relevant (Q8), and a rating row: stars with the average and count, or empty stars with "No reviews yet" (Q42, `DECISIONS.md` 129). No small-parts note on the card.
- **Actions:** filter, search, open a product. Adding to the cart happens on the product page, where the quantity, the stock and the small-parts warning are all in view.
- **Empty:** "We don't have a game for exactly this yet." and "Clear filters", then up to three games under each heading that applies: "For this age, with fewer players" (the chosen age or younger, most players first) and "For this many players, made for older children" (older stage, youngest first; each card still shows its stage and warning). Other filters stay applied. A shopper is never left with a blank page after choosing an age and players (Q43).

### Product page `/products/[slug]`
- **Content, in order:** breadcrumbs; main image with thumbnails; name; price; for board games one line under the price: "Bundle deal: any 2 board games, 10% off. Applied automatically in your cart.", which for a signed-in shopper with one other board game in the cart becomes "…buy this with *game* and save ₹… on both." and "applied in your cart." once it applies (spec 003); stage and age; players; play time; stock; small-parts warning; quantity; "Add to cart"; description; category link; reviews.
- **Actions:** add to cart. A visitor is sent to log in and returns here.
- **States:** out of stock disables the button; "Only N left" when 5 or fewer (A14); already in cart shows the quantity and a link to the cart.
- **Reviews:** average rating and count, then published reviews (stars, first name, date, title, text), newest first, 10 at a time with "Show more". None: "No reviews yet." If they fail to load, the rest of the page still works. Between the average and the list, when a summary exists: a **Customers say** card (sparkle icon, 2 to 3 sentences, up to 4 tag chips with an icon and words, then "AI-generated from customer reviews. Based on N reviews, updated date."). Not shown when there is none; never a placeholder or an error (spec 005).
- **Your review:** shown to a signed-in shopper whose order with this product was delivered: 1 to 5 stars, optional title and text, and "Send review". Afterwards it shows the review with its state (waiting, published or not published), "Edit" and "Delete" after a confirm. Editing hides it until it is checked again. Others see one line: "You can review this once it has been delivered to you."

### Sign up and log in
- **Sign up:** name, email, password (8 or more, with show/hide). Duplicate email: "An account with this email already exists."
- **Log in:** email, password. Wrong details: "That email or password isn't right."
- **Forgotten password:** no reset in version 1; a line links to contact (A11).
- **Disabled account:** after a correct password, "This account is disabled." (Q21)

### About and information pages
Heading and text. Wording lives in `docs/CONTENT.md`.

### Not found and error
Plain message, search box and a link home. The error page offers "Try again".

## 6. Shopper screens

### Cart `/cart`
- **Content:** review banner if anything changed; lines (image, name, unit price, quantity stepper, line total, "Bundle deal −₹…" when the deal took something off, warning, remove); the bundle deal block under the lines (below); Subtotal, Bundle deal and Total (only the total when there is no discount); "No shipping charge"; "Check out"; "Clear cart".
- **Bundle deal block (spec 003):** with no board game, nothing. With **one** board game: a yellow-tint prompt with two small peaks (first filled), "Add one more board game, save 10%", "You have 1 of 2. The 10% comes off both games automatically.", then "Plays well with *game*" and up to three tiles (picture, name, stage badge, "Ages 8+, 2 to 4 players", what it shares, price, button "Add, save ₹…") and a "See all board games" link; if the suggestions cannot load the words and link still show. With **two or more**: a green-outlined strip, "Bundle deal applied: 10% off your 2 board games." ("all 3" for three or more) and "You save ₹…". When a removal ends the deal: "The bundle deal no longer applies. Add one more board game to get it back." A game is added only by tapping its button. Desktop: in the left column under the lines; phone: directly above the total. Changes are announced in a polite status line.
- **Unavailable lines:** a game that is out of stock or archived stays in the list, dimmed, with "Out of stock" and "This game is not available now. Remove it to check out." It is not counted in the total and "Check out" stays off until it is removed.
- **Actions:** change quantity (saved at once), remove with undo, clear after confirm.
- **Empty:** "Your cart is empty." and "Browse games".

### Checkout `/checkout`
- **Content:** saved addresses with "Add new" opening inline; **Gift options** (spec 004): one unticked checkbox "Add gift wrap, ₹49"; ticked, it shows three style cards (photo, "Example photo", name, one line, a "See examples" button and a radio), the message box with "n of 150 characters" and the card preview; order summary (with Subtotal, Bundle deal, Gift wrap and Total when they apply); **Pay** (spec 007): a way to pay is chosen only when more than one is switched on (radio list); the test payment shows "Simulate success" or "Simulate failure", Razorpay shows "UPI, cards and net banking" with a line that Razorpay's window opens and that no card details reach us; "Pay ₹…". When a payment is still being confirmed, a notice above says "We are still confirming a payment you started" with a link to check on it, and a second Pay is not allowed meanwhile.
- **Rules:** needs an address; an empty or blocked cart returns to `/cart`; with wrap ticked a style must be chosen ("Choose a gift wrap style, or untick gift wrap."), and Pay shows the total with the ₹49. Nothing is remembered for the next order.
- **Examples dialog:** four photos one at a time (three of the style and one of wrapping by hand), each with a caption and the label "Example photo", Previous and Next buttons, arrow keys, a "Good to know" list, Close and "Choose *style*"; Escape closes it and focus returns to "See examples".
- **States:** paying (button busy, page stays; Razorpay's window opens on top and its script loads only when Pay is pressed); closing the window says "You closed the payment window. You were not charged" and the same payment reopens on the next Pay; failure message above the button.

### Payment confirming `/checkout/processing/[paymentId]`
"Confirming your payment." Checks every few seconds (the server asks the provider at most every 10 seconds). It says what is happening in plain words, never a vendor message. If the shopper's money arrives after the payment was closed or the game ran out, the order page says the refund is on its way (5 to 7 working days). After one minute: "This is taking longer than usual. Your order will appear in your history once confirmed."

### Confirmation `/checkout/confirmation/[orderId]`
Order number, items (with the deal's saving on each line), Subtotal, Bundle deal, Gift wrap and Total, a yellow-tint note "Gift wrap: *style*" with the message when one was chosen, address, links to the order and to the store. Reloading does not order again.

### Order history `/orders`
Newest first, 12 per page: number, date, total, status. Empty: "No orders yet." and "Browse games".

### Order detail `/orders/[id]`
Progress as beads on one line (Placed, Packed, Shipped, Delivered), ticked as each is reached, the line filling up to the latest, with the date under each reached step and nothing under the steps still to come (a cancelled order shows Placed then Cancelled); items at the prices paid; Subtotal, Bundle deal, Gift wrap and Total; the gift wrap note and message when there is one; address. "Cancel order" only while Placed, after a confirm. Items link to products that still exist. Once Delivered, each of those has "Write a review".

### Addresses `/addresses`
List with edit and delete. Fields: name, phone (10 digits, A4), address line, city, state, PIN (6 digits). Past orders keep their own copy. Empty: "Add your first address".

**Use my location** (ADDR-2, `docs/specs/002-use-my-location.md`; the same form on this page and in checkout): a secondary "Use my location" button with a pin icon sits between Address and City, with one hint line under it ("Fills in the city, state and PIN code from where you are. Your location is not saved. Search by LocationIQ.com; map data from OpenStreetMap contributors.", both credits links). The browser asks the person only after the press. While it works the button shows a spinner and "Finding your location" and is off. Then one polite status line under the hint says what was filled ("Filled in Bengaluru, Karnataka 560001. Please check them before saving.") or names what is missing ("We could not find the PIN code. Please type it."), and City, State and PIN fill and stay editable; name, phone and the address line are never touched. Failures use the same line in red text with a way forward: blocked ("Location is blocked for this site. You can allow it in your browser's site settings and try again. You can type your city and PIN code instead."), cannot be found, too slow, nothing at that spot, outside India, lookup unavailable. The button is not shown where the browser has no location feature or the page is not secure.

### Account `/account`
Edit name; email shown, not editable; change password (current and new); close account, which needs the password and explains that orders are kept and reviews are removed.

## 7. Admin screens

**Admin shell:** a yellow band under the header on every admin page says "Admin", "You are managing the shop. Shoppers can't see these pages." and links to "View store", so it never looks like the store. Tabs below the heading: Products, Categories, Orders, Customers, Reviews. A shopper who opens an admin address sees "You can't open this page"; a visitor is sent to log in.

### Team `/admin/team`
Admins only. Heading, one line ("Admins and managers can open the admin pages. Everyone else is a shopper."), then "Add a team member": their email (help: "They need an account first. Ask them to sign up, then add them here.") and a role (Manager or Admin, with a one-line help for each) and "Add to team". Below, a table: name, email, role, joined, and Remove. Each other person's role is a drop-down that saves when changed; your own row says "(you)", shows your role as text and has no controls. Remove asks first and says they keep their account but lose the admin pages. "Recent changes" lists the latest 20 in words ("Asha made Ravi a manager.") with the time. Empty: "No team members yet." and "No changes yet."

### Products `/admin/products`
Table: image, name, category, price, stock, state. Search, category and archived filters (A2). Row actions: edit, delete or archive, restore. The delete confirm says which of the two will happen. Empty: "Add your first product".

### Product form `/admin/products/new`, `/[id]`
Fields: name, brand, SKU, barcode (optional), country of origin, description, category, age on the box (the stage is shown from it), players min and max, play time min and max, price in rupees, stock, small parts, one to six images with the main one first. Errors sit under fields. Leaving with unsaved changes asks first. After saving, "View on store".

### Categories `/admin/categories`
List with product counts; add, rename in place, delete. Duplicate names refused.

### Orders `/admin/orders`, `/[id]`
Table: number, date, customer, total, status; filter by status (A2); "Load more" (Q24). Detail shows items, address, payment result and one button naming the next status. An order with gift wrap leads with a boxed "Gift wrap: pack this order with the style and card below" showing the style and the words to write on the card. Delivered and Cancelled have none.

### Payments `/admin/payments`, `/[id]` (managers view; admins move money)
List: date, shopper, amount, how (UPI, Card, Net banking), status in words (Waiting, Paid, Not completed, Refund due, Refunded) and order number; filter by status, a search box (order number, shopper email, or a payment id), "Load more". A banner above says "N refunds are due" when any are. Detail: shopper, order link, how it was paid, the provider's order id, payment id and refund id (staff only), the games, and a timeline of what happened with who did it and why. Buttons: **Check with the provider now** (any staff, only while Waiting) and **Try the refund again** (admins, only while a refund is due; managers read "Only an admin can send the refund again."). On an order, a Payment block shows how it was paid with a link to the payment, and admins see **Cancel and refund** on Placed and Packed orders: a dialog names the amount, asks why (3 to 200 characters) and needs that before the red button works. Phone: the list scrolls sideways inside its own box; buttons are full width and 44px tall.

### Customers `/admin/customers`
Table: name, email, joined, state; search (A2); "Load more" (Q24). Disable and enable with confirm. An admin's own row has no disable action.

### Reviews `/admin/reviews`
Below the list, a **Customers say** part (spec 005): each game with a summary shows its text, tags, how many reviews, the model and the time, whether shoppers see it ("Shown", "Hidden by the team", or "Not shown: a review it used was removed or changed") and the last failure in plain words; **Hide** or **Show** and **Regenerate** buttons (Regenerate is off when no AI service is set up, with a line saying so). Words cannot be edited.
Table: product, stars, title and text, first name, date, state. Opens on waiting reviews, oldest first; filter by state; "Load more". Actions: "Publish" and "Reject", and "Reject" again takes a published one down. The words cannot be edited. A line says: do not reject for a low rating. Empty: "Nothing waiting."

## 8. Responsive behaviour

**Supported:** the rules are in `docs/DESIGN.md` section 4 (the responsive standard): widths from 320 by 256 up to 2560, phone under 768, tablet 768 to 1023, desktop 1024 and up, in Chrome-based browsers, Firefox and Safari (Chrome and Edge 111, Safari and iOS 16.4, Firefox 128 and newer). What each screen does at each range:

| Screen | Phone | Tablet | Desktop |
| --- | --- | --- | --- |
| Header | Wordmark, cart, menu; search on its own row | Search inline, menu | All links shown |
| Home | Age tiles 2 by 2; pills wrap | Tiles in one row | Peak shape, pickers and button above the fold |
| Product list | 2 columns; filters in a bottom sheet with "Show N results" | 3 columns; sheet | Sidebar filters; 3 columns, 4 from 1280px |
| Product page | Stacked; "Add to cart" stays at the bottom | Two columns | Two columns, details beside image |
| Cart | Stacked lines, then the total and button (not pinned) | Same | Lines left, summary right and it stays in view while scrolling |
| Checkout | One column: address, summary, payment | Same | Form left, summary stays in view |
| Orders | Cards | Table | Table |
| Admin tables | Table scrolls sideways inside its own bordered frame | Same | Full table |
| Admin forms | One column; save button at the end of the form (not pinned) | One column | Two columns |

**Everywhere** (details and numbers in `docs/DESIGN.md` section 4)
- No sideways scrolling from 320px wide; only data tables scroll sideways, inside their own frame.
- Zooming the browser moves the layout from desktop to tablet to phone by itself.
- Touch targets at least 44px on phone and tablet (24px the floor), with space between them.
- Nothing depends on hover.
- Keyboards match the field: email, telephone, numeric for PIN and price, search.
- Autocomplete names on sign-in and address fields.
- Pinned bars (the cookie banner and the phone "Add to cart" bar, never both at once) take at most a quarter of the screen and sit in the page on a screen under 600px tall, such as a phone on its side.
- Slow networks: text and layout first, pictures sized for the screen and lazy loaded with fixed dimensions so nothing jumps.
- Safari: Tab skips links and buttons unless the person turns that on, so nothing may rely on Tab order alone; the page never sets a field under 16px.

## 9. PRD coverage

| Requirement | Screen |
| --- | --- |
| AUTH-1, AUTH-2 | Sign up, log in, header |
| ACC-1 | Account |
| CAT-1 to CAT-3 | Product list, header search |
| CAT-4 | Product page |
| CART-1 | Cart, card, product page |
| ADDR-1, ADDR-2 | Addresses, checkout |
| CHK-1, CHK-2 | Checkout, confirming, confirmation |
| ORD-1, ORD-2 | History, detail |
| ADM-1, ADM-2 | Admin products and form |
| ADM-3 | Categories |
| ADM-4 | Admin orders |
| ADM-5 | Customers |
| REV-1, REV-2 | Product page, card, order detail |
| REV-3 | Admin reviews |
| PRIV-1 | Consent banner and footer link |
