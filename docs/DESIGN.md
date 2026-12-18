# Play Peak design system and tokens

**Status: confirmed, 2026-12-15.** Direction "Cut-paper peak", approved from the preview page. Any later change is made here first, then in code, and recorded in `DECISIONS.md`.

`docs/PRD.md` wins over this file on what the product does. This file wins on how it looks.

## 1. Principles

1. **"This fits my child."** Age, players, play time and small-parts safety are visible before anything else competes for attention.
2. **Same fact, same place.** The fit facts sit in the same order and position on every card and product page.
3. **Playful material, plain information.** Paper and press-down buttons give the character. Text, prices and warnings stay flat and clear.
4. **One main action per screen.** Only one yellow button in a view.
5. **Admin is a tool.** Same tokens, no paper texture, denser layout.

## 2. Tokens

This block is the only place colours, fonts, radii and shadows are written as literal values. It goes in `apps/web/src/app/globals.css`.

```css
:root {
  /* base palette */
  --pp-paper: #F7F5EC;
  --pp-paper-2: #F0EDE0;
  --pp-card: #FCFBF6;
  --pp-ink: #12161C;
  --pp-ink-soft: #565B63;
  --pp-rule: #D7D4C9;
  --pp-yellow: #F7D21A;
  --pp-yellow-deep: #C9A000;
  --pp-yellow-tint: #FAE8A3;
  --pp-blue: #0064BE;
  --pp-sky: #C6DFEF;
  --pp-coral: #FF5E63;
  --pp-pink-tint: #FFD6D1;
  --pp-mint: #70E093;
  --pp-green: #00713E;
  --pp-red: #B32322;
  --pp-disabled: #E3E1DA;

  /* age stages */
  --pp-stage-basecamp: #246E3A;
  --pp-stage-trail: #A24E10;
  --pp-stage-ridge: #125A98;
  --pp-stage-summit: #6B3078;

  /* shadcn/ui semantic mapping */
  --background: var(--pp-paper);
  --foreground: var(--pp-ink);
  --card: var(--pp-card);
  --card-foreground: var(--pp-ink);
  --popover: var(--pp-card);
  --popover-foreground: var(--pp-ink);
  --primary: var(--pp-yellow);
  --primary-foreground: var(--pp-ink);
  --secondary: var(--pp-card);
  --secondary-foreground: var(--pp-ink);
  --muted: var(--pp-paper-2);
  --muted-foreground: var(--pp-ink-soft);
  --accent: var(--pp-paper-2);          /* shadcn "accent" is the hover surface */
  --accent-foreground: var(--pp-ink);
  --destructive: var(--pp-red);
  --border: var(--pp-rule);
  --input: var(--pp-ink-soft);
  --ring: var(--pp-blue);

  /* shape */
  --radius: 14px;                        /* inputs */
  --radius-control: 16px;                /* buttons, small tiles */
  --radius-card: 24px;
  --radius-pill: 999px;

  /* depth: light comes from the top left */
  --shadow-card: 0 1px 2px rgb(18 22 28 / 0.06), 0 12px 28px -14px rgb(18 22 28 / 0.22);
  --shadow-press: 0 5px 0 0 var(--pp-rule);
  --shadow-press-primary: 0 5px 0 0 var(--pp-yellow-deep);
  --drop-tile: drop-shadow(0 8px 10px rgb(18 22 28 / 0.14)); /* home age tiles */
  --pp-scrim: rgb(18 22 28 / 0.45); /* dim layer behind the phone filter sheet */

  /* motion */
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --duration-slow: 320ms;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1); /* primary button only */
}
```

Expose them to Tailwind with `@theme inline` (for example `--color-primary: var(--primary)`), so components use classes such as `bg-primary` and never hex values.

### Which text goes on which colour

| Surface | Allowed text |
| --- | --- |
| paper, paper-2, card | ink, ink-soft, blue (links), red (errors), green (success) |
| yellow, yellow-tint, sky, pink-tint, disabled | ink or ink-soft (use ink on yellow) |
| mint | ink only (ink-soft fails contrast) |
| any age stage colour | card colour only |

Every pair above that carries text meets WCAG AA (4.5 to 1). Never use yellow or coral as text on a light surface.

## 3. Typography

| Role | Font | Weight |
| --- | --- | --- |
| Headings, stage names, prices on product page | Baloo 2 | 600, 700 |
| Everything else | Figtree | 400, 500, 600 |

Both include the ₹ sign and tabular numbers. Load with `next/font` so they are self-hosted. No third font.

| Token | Desktop | Phone | Line height | Use |
| --- | --- | --- | --- | --- |
| display | 56px | 38px | 1.05 | Home question |
| h1 | 40px | 30px | 1.1 | Page title |
| h2 | 28px | 24px | 1.2 | Section |
| h3 | 20px | 19px | 1.3 | Card title |
| body | 17px | 16px | 1.5 | Text |
| small | 15px | 14px | 1.45 | Labels, captions |

Rules: sentence case everywhere. No tracked capitals. No italic word inside a heading. Prices and quantities use `tabular-nums`.

## 4. Spacing and layout

The **responsive standard** (spec 006). Every screen follows it, in Chrome-based browsers, Firefox and Safari alike. `docs/SCREENS.md` section 8 says what each screen does; this section says the rules.

**Spacing**

- Base unit 4px. Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Side padding 16px on phone, 24px on tablet, 32px on desktop. Product grid gap 16px on phone, 24px above.

**Width and zoom**

1. **Width decides the layout.** Media queries in CSS pixels, mobile first. No script reads the window size or the device to choose a layout, and no style uses `pointer: coarse` or `hover` for layout.
2. **Three ranges:** phone under 768 (one column), tablet 768 to 1023, desktop 1024 and up. `xl` (1280) is used only for the fourth product column. Tailwind's `rem` breakpoints stay (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). No new breakpoint unless a screen cannot work without one.
3. **Zoom is a narrower window.** Browsers zoom by shrinking the layout width, so a laptop at 1280 wide moves into the tablet layout at about 150% and the phone layout at about 200% by itself:

| Browser zoom at 1280 wide | Layout width | Layout |
| --- | --- | --- |
| 100% | 1280 | Desktop, 4 columns |
| 150% | 853 | Tablet |
| 200% | 640 | Phone |
| 300% | 427 | Phone |
| 400% | 320 (256 tall) | Phone, the smallest size |

4. **Smallest size: 320 x 256.** Everything works there in one column with no loss of content or function. Only data tables may scroll sideways, inside their own frame with a visible edge.
5. **Largest size: the page stops growing at 1200px** and sits in the middle. Backgrounds, the header and the footer run edge to edge. Text blocks are capped at 62 to 70 characters. The largest size tested is 2560 wide.
6. **A phone on its side** (about 844 x 390) is a supported size under the same rules.

**Text and touch**

7. **Text in `rem`**, so a larger browser font size is honoured. Body 16px at the default setting. No fixed height on any box that holds text (use `min-height`). Every field is 16px or more, so iPhone Safari does not zoom the page on focus.
8. **Tap targets:** at least 44 x 44 on phone and tablet; 24 x 24 is the floor everywhere (inline text links are exempt). At least 8px between neighbouring targets. The whole row of a checkbox or radio is the target. Primary buttons and inputs are 52px tall (as `min-height`).
9. **Nothing important is hover-only.**
10. **Zoom and text size are never blocked:** no `maximum-scale`, no `user-scalable=no`, no `text-size-adjust` other than `100%`.

**Pinned things and pictures**

11. **Pinned things stay small.** A bar fixed to the screen takes at most 25% of the screen height. Where the screen is under 600px tall it sits in the page instead of floating over it. No `vh`: use `svh` or `dvh`.
12. **Pictures are sized for the screen:** `sizes` on every product picture, `width` and `height` always set so nothing jumps, and a budget for the list page.

**Browsers**

13. **Three engines, one standard.** Every rule holds in Chromium (Chrome, Edge, Samsung Internet, Opera), Gecko (Firefox) and WebKit (Safari, and every browser on an iPhone). Supported: Chrome and Edge 111, Safari and iOS 16.4, Firefox 128 and newer, which is the stricter of Tailwind 4's and Next.js 16's floors. No style or script names a browser (no user-agent checks). A feature newer than that floor is not used without a fallback (`text-wrap: balance` is the one case: older browsers wrap headings normally).
14. **Container queries** only where one component appears at two widths on the same screen.

**Grid and controls**

- Product grid: 2 columns on phone, 3 from `md`, 4 from `xl`. Filters: sidebar from `lg`, bottom sheet below.

## 5. Components

Build on shadcn/ui and restyle with tokens. Do not create a second button, input or dialog.

| Component | Rules |
| --- | --- |
| Button | `primary` (yellow, one per view), `secondary` (card), `ghost`, `destructive`. Primary and secondary have a 5px bottom edge that grows on hover and compresses when pressed |
| Stage badge | Filled with the stage colour, always name plus age: "Base Camp 3+", "Trail 5+", "Ridge 8+", "Summit 12+" |
| Product card | Square image shown whole (`object-contain`), name, price, a rating row (yellow stars with the average and count, or five empty stars and "No reviews yet"), then the fit block. The whole card links to the product |
| Fit block | Stage badge, then labelled Players and Play time columns. Labels are visible words, not icons alone and not dot-separated strings |
| Small-parts note | Exact text "Not for children under 3", after the label "Small parts.". Paper-2 surface, ink text, small info icon, no border and no red. Same component on the product page and in the cart, never on a card |
| Age picker | Four tiles rising in height, left to right, like a peak |
| Players picker | Pill group; the chosen pill is ink with paper text |
| Order status | Word plus tint and a thin `--pp-rule` border: Placed (paper-2), Packed (sky), Shipped (yellow-tint), Delivered (mint), Cancelled (pink-tint) |
| Out of stock | "Out of stock" label on a disabled surface; add to cart disabled |
| Forms | Visible label above each field, error text below in red, never placeholder as label |
| Feedback | Toast for success, inline message for errors that need action, confirm dialog for destructive actions |
| Rating | Five stars in ink, filled, half or outline (rounded to the nearest half), always with the number and count in words, such as "4.5 out of 5, 12 reviews" (short form on cards: "4.5 (12)") |
| Review | Stars, title, text, then first name and date. Plain rows with a divider; no avatars, no cards inside cards |
| Consent banner | Small bar at the bottom, not a dialog; Accept and Decline share one button style and size |

### Bundle deal

Quiet, factual and the same everywhere (spec 003). **Two peaks** (58 by 30, `aria-hidden`): filled yellow with an ink outline while the shopper is on the way, filled `--pp-green` once the deal applies, a dashed `ink-soft` outline when empty; the fill is a plain colour change, nothing moves. **Prompt** (one board game in the cart): `--pp-yellow-tint` card with the peaks, a heading, "You have 1 of 2", then "Plays well with *game*" and up to three tiles (picture, two-line name, stage badge, ages and players, what it shares, price, secondary button "Add, save ₹…" 52px). **Applied strip:** card colour, 1px `--pp-green` border, green heading, "You save ₹…". **Deal rows:** Subtotal, then the deal row in green with a minus sign (screen readers hear "minus"), then Total; "Bundle deal −₹…" in green under a line's total. Green text is used for the deal because `--pp-green` reaches 4.5:1 on the card colour. The prompt sits under the cart lines on desktop, aligned with them in the same card style, and directly above the total on a phone; tiles are three across from 640px and stacked rows below. Never a timer, scarcity text, pop-up, promo-code box, struck-out price or pre-added item.

### Gift options

Plain and honest (spec 004). **Checkbox row:** a card-colour row, 1.5px `--pp-rule` border (ink when ticked), the price in its label, one grey line under it; never pre-ticked. **Style cards:** three in a row from 640px (photo on top), stacked rows below (104px photo at the left); photo shown whole on `--pp-paper-2` (`object-contain`, 3 by 2), the words "Example photo" (14px, `ink-soft`) directly under every photo, then radio, name, one line; the chosen card has a 2px ink border; "See examples" is a small ghost button at the foot of each card. **Examples dialog:** 640px at most, `max-height` 90dvh and scrolls; one photo at a time with a card-colour "Example photo" badge on it, a caption, Previous and Next (44px), "1 of 4" announced politely, "Good to know" bullets, Close and "Choose *style*"; no motion. **Message:** a textarea (4 rows) with "n of 150 characters" under it (the limit is spoken only from 130), and the card preview beside it from 640px: a `--pp-yellow-tint` card with a dashed `ink-soft` border and the words in the heading face, long words wrapping anywhere. **On orders:** a yellow-tint note with an ink border, "Gift wrap: *style*" and the message; for the team the heading says to pack the order with it and the box leads the page. **Rows:** "Gift wrap +₹49" after the deal row, before Total. The photos are stock examples, not our parcels; their credits are in `public/gift-wrap/CREDITS.md`.

### Customers say

A quiet block between the review average and the list (spec 005): `--pp-paper-2` card, 1px `--pp-rule` border, `rounded-card`, 16px padding (20px from 640px), at most 70ch wide. A sparkle icon in `--pp-blue` (20px, `aria-hidden`) beside the heading "Customers say" (xl). The sentences in body text. **Tags** are pill chips (`--pp-card`, 1px rule, 15px semibold) with a 16px icon and the words, never colour alone: a green check for good, a grey minus for neutral, a red alert circle for a watch-out. The last line is 14px `ink-soft`: "AI-generated from customer reviews. Based on N reviews, updated date." Nothing animates, nothing appears after the page loads, and when there is no summary nothing takes its place. The admin version shows the same text and chips, then the state, the model and Hide or Show and Regenerate buttons.

### Admin sidebar

A column of links on the left at 1024px and wider, 220px, sticky: icon (20px) and name, 44px rows, current page in `--pp-yellow-tint` with `aria-current="page"`, others `ink-soft` with a `paper-2` hover. Below 1024px it is an "Admin menu" button that opens the same list in a drawer from the left (`Dialog position="drawer"`, 300px at most, slides in, no motion under reduced motion), and the current section's name sits beside the button. Only links the person may open are shown.

### States

Every control has: default, hover, focus-visible, pressed, disabled, loading. Every data screen has: loading (skeleton in the final shape), empty (one sentence and one action), error (message and retry).

Focus: 3px `--ring` outline with 2px offset, appearing instantly. Text fields, selects and text areas are the exception: no blue ring, the border turns ink instead (red stays red on an error). Checkboxes, radios, buttons and links keep the ring.

Drop-downs: the closed box looks like a text field; the open list is a card (ink border, soft shadow, 44px rows, yellow-tint highlight, a tick on the chosen one), never the browser's plain list. One `Select` component does this everywhere.

## 6. Texture

Paper grain and torn edges are allowed on page backgrounds, the home picker and large bands only, at most two bands per page. Never on product images, warnings, form fields, tables or admin screens.

## 7. Motion

- Animate `transform` and `opacity` only. Never `transition: all`.
- Button press is still the main motion. Everything else is short (120 to 320 ms), eases out, and says what changed.
- A table of what moves:

| Moment | Motion |
| --- | --- |
| Going to another page | Old page fades out in 120 ms, new page rises 14 px and fades in over 320 ms. The header stays still. Browsers without View Transitions skip the fade-out. |
| Changing a filter on the same page | Only the cards move: each rises and fades in, 40 ms apart, up to 12 |
| Card hover (pointer devices only) | Card lifts 4 px; picture grows 5% |
| Age tile or player pill chosen | A small springy settle |
| Add to cart | Button pops, cart count bumps, a message slides up from the bottom and leaves after 2.2 s |
| Quantity changed | The number bumps |
| Product picture changed | The picture fades out and back in over 280 ms |
| Phone filter sheet | Slides up from the bottom over a dim layer; closes with the layer, the Escape key or the button |
| Cookie banner | Rises in after 0.6 s; slides down and fades when answered |

- Nothing moves on its own after it has arrived: no loops, no parallax, no scroll-driven effects.
- With `prefers-reduced-motion`, show the end state with no movement and no page fade.
- Content must be visible before JavaScript runs.

## 8. Images and icons

- Product images are square, on the card colour, never cropped through the box art. On a phone the product page frame is 4:3, so price and stage stay above the pinned button; the picture is still shown whole.
- Lifestyle photos: daylight, child's height, no faces looking at the camera. Stand-ins must be replaced before real sales.
- Icons: Lucide (ships with shadcn/ui), 2px stroke. No emoji as icons.
- Every image has alt text; product images use the product name.
- Every product picture has `sizes` and its `width` and `height`, so a phone downloads a small copy and nothing jumps as it loads (section 4, rule 12).

## 9. Voice

Written to the grown-up, short and calm. Say what happened and what to do next.

| Instead of | Write |
| --- | --- |
| "Error 409: stock conflict" | "Someone just bought the last one. Your cart is updated." |
| "No results found" | "We don't have a game for exactly this yet." then the closest games |
| "Invalid credentials" | "That email or password isn't right." |

Prices: `₹1,299`, Indian digit grouping, paise shown only when not zero.

## 10. Never

- Invented ratings, reviews, sales counts or "Bestseller" tags
- Purple-to-blue gradients, glows, gradient text
- A card inside a card
- Small tracked capitals above headings
- Literal colours or font names outside the token block

Version 1 is light mode only.
