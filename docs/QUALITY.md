# Play Peak accessibility and performance

**Status: agreed 2026-12-14; limits are starting values.** Build plan step 0.8. Every screen must meet this before it is called done.

## 1. Accessibility: WCAG 2.2 AA

### Keyboard and focus
- [ ] Everything works by keyboard, in a sensible order, with no traps
- [ ] "Skip to content" link on every page
- [ ] Visible focus (`docs/DESIGN.md`), never hidden behind a pinned bar or header
- [ ] Dialogs and the filter sheet hold focus, close with Escape and return focus to where they opened
- [ ] After a route change, focus moves to the page heading

### Structure and names
- [ ] One `<h1>`, headings in order, landmarks for header, main and footer
- [ ] Buttons for actions, links for places
- [ ] Age tiles and player pills behave as radio groups
- [ ] Choosing a star rating is a radio group; shown ratings are read as words
- [ ] Icon-only buttons have a spoken name; the cart count is read with its meaning
- [ ] Alt text on images; decorative texture is hidden from screen readers
- [ ] Admin tables have real headers, also when shown as cards

### Seeing
- [ ] Contrast 4.5 to 1 for text, 3 to 1 for large text, control borders and focus
- [ ] Colour is never the only signal: stages, statuses and errors also have words
- [ ] Usable at 200% zoom and 320px width, with larger text spacing
- [ ] Targets at least 44px

### Forms and messages
- [ ] Visible labels; errors in words, tied to their field; focus goes to the first error
- [ ] Password managers and paste are never blocked
- [ ] Checkout can reuse a saved address without retyping
- [ ] Cart updates, result counts and "Confirming your payment" are announced without moving focus
- [ ] Undo after removing a cart line stays until the next action or page change, not just a short toast
- [ ] The contact link is in the same place on every page

### Motion
- [ ] Reduced-motion setting respected; nothing flashes; nothing moves on its own for more than 5 seconds

## 2. Performance budget

Measured on a mid-range phone on a 4G connection, with servers already awake.

| Measure | Target |
| --- | --- |
| Largest content appears | under 2.5s |
| Response to a tap or key | under 200ms |
| Layout shift | under 0.1 |
| JavaScript on a public page, compressed | under 180 KB |
| Fonts | under 120 KB, two families |
| Product card image | under 60 KB |
| Product page image | under 150 KB |
| API list and product requests | 95% under 500ms |
| Database queries for a list page | 3 or fewer |

Analytics scripts load only after the visitor accepts and the page is usable, so the JavaScript figure does not count them. Error reporting is counted.

The first three are Google's Core Web Vitals, judged at the 75th percentile of visits. The size and query limits are starting values; adjust them after the first real measurement.

## 3. How to stay inside it

- **Images:** `next/image` with correct `sizes`, WebP, fixed dimensions, lazy loading below the first screen. The uploaded original is never sent to shoppers. On free hosting, resized copies are lost on restart; if this is slow, resize at upload instead.
- **Fonts:** `next/font`, variable files, preload `latin` and `latin-ext`. The ₹ sign is in `latin-ext`.
- **JavaScript:** Server Components by default; load admin code only on admin pages; check size before adding a package.
- **Caching:** hashed static files for a year; public catalogue data up to 60 seconds; private data never.
- **Sleeping servers:** if a request takes over 3 seconds, say "Waking the shop up". This is outside the targets above.

## 4. How it is checked

| Check | Tool | When |
| --- | --- | --- |
| Automated accessibility | axe in Playwright, on every screen and dialog | Every pull request |
| Speed and size | Lighthouse CI on home, list and product | Every pull request |
| Keyboard only: buy something, add a product | By hand | Each phase |
| Screen reader: VoiceOver on iPhone, NVDA or TalkBack | By hand | Before launch |
| Real phone, slow network | By hand | Each phase |

Automated tools find only some accessibility problems, so the manual checks are required. A failure in either blocks release.
