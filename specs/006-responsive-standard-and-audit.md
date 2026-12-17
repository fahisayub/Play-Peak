# 006. Responsive standard and a full audit of every screen

Status: **built, 2026-12-17** (`DECISIONS.md` 154). Open: Firefox was not run, real-phone checks are yours, audit item 8 needs your decision.

## Problem

Most of our shoppers will be on a phone. [StatCounter](https://gs.statcounter.com/platform-market-share/desktop-mobile-tablet/india) puts India at **83.81% mobile, 15.58% desktop and 0.62% tablet** (November 2026). `SCREENS.md` section 8 already promises widths from 320px, 44px touch targets and 200% zoom, but three things are missing:

1. **No single written standard** for how the layout behaves at every width, how far it may stretch on a big screen, and what happens when someone zooms. The rules are spread over `DESIGN.md` section 4, `SCREENS.md` section 8 and individual components.
2. **Only one automated check**, `apps/e2e/tests/layout.spec.ts`: no sideways scroll at 375, 768 and 1440. It does not look at zoom, tall or short screens, landscape, very wide screens, touch-target size, clipped content or text size.
3. **No record that every screen was looked at** at every size. Passing one check at three widths is not the same as "good on every device".

## Goal

**Every browser, not only every size.** The same standard holds in the three engines that make up the web: **Chromium** (Chrome, Edge, Samsung Internet, Opera), **Gecko** (Firefox) and **WebKit** (Safari on Mac, and every browser on an iPhone). A screen that is perfect in Chrome and broken in Safari has failed.

One short **Responsive standard** that every screen follows, an automated test that holds it for every route at the sizes that matter, and a screen-by-screen audit in which every failure is fixed or recorded. You will know it worked when:

- every page works from 320px wide by 256px tall (a 1280px window zoomed to 400%) up to 2560px, with no lost content or function;
- zooming a desktop browser moves the site into its tablet and then phone layout by itself, the way GitHub does;
- a very large screen shows a centred, capped page, never a stretched one;
- the standard is in `DESIGN.md` and `SCREENS.md`, and a test fails when a later change breaks it.

## Users

Every visitor, shopper and staff member, on a phone, a tablet, a laptop, a large monitor, or any of those zoomed or with larger text. People with low vision who zoom to 400% are in scope, not an edge case.

## Research

Read on 2026-12-17. The W3C and GitHub Primer pages were read in full; where only a second-hand page answered I say so.

| Finding | Source | What we do |
| --- | --- | --- |
| **Zoom is not a feature, it is a smaller window.** Browsers zoom by shrinking the layout width in CSS pixels. WCAG says "320 CSS pixels is equivalent to a starting viewport width of 1280 CSS pixels wide at 400% zoom" (and 256 high is 1024 at 400%). | [W3C, Understanding 1.4.10 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) | Layouts react to **width only** (media queries in CSS pixels). No script that detects zoom or the device. Zooming a 1440px window to 200% gives a 720px layout, which is our tablet layout. |
| **Reflow rule (AA):** vertical-scrolling content must work at a width of 320 CSS px without scrolling in two directions, except content that needs two dimensions (maps, data tables, video). The exception covers the table, not the text around it or inside each cell. | same | Minimum supported size is **320 x 256**. Admin tables may scroll sideways inside their own frame; everything else reflows. |
| **Resize text (AA):** text can reach 200% "without loss of content or functionality", at every step between 100% and 200%, and the rule applies to each media-query variation of the page. Zoom is the browser's job; authors must not clip or block it. A test rule checks that the viewport meta tag allows zoom. | [W3C, Understanding 1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text) | Never set `maximum-scale` or `user-scalable=no` (ours has neither). No fixed-height boxes around text. |
| **GitHub's approach (Primer).** Minimum viewport 320 x 256 "enable people with low vision to use GitHub with a browser zoom enabled, up to 400% on a 1280px wide screen". Three viewport ranges: **narrow** under 768 (1 column), **regular** 768 and up (up to 2), **wide** 1400 and up (up to 3). Page content is capped at **1280px including padding** (so 1232px visible), padding 16px, 24px from 1280. Sign-in style pages max 320px. Respect the browser's default font size (sizes in `rem`). | [Primer, Responsive](https://primer.style/foundations/responsive) and [Layout](https://primer.style/foundations/layout) | This is the model we copy: **ranges of width, not device names; a capped centred page; zoom comes free**. We keep our own numbers (below). |
| Primer says the `pointer: coarse` and `hover` media queries are **unreliable** for deciding layout (phones can have mice, laptops touchscreens); show hover-only information another way. | [Primer, Responsive](https://primer.style/foundations/responsive) | Layout never switches on pointer type. Nothing important is hover-only (already in `SCREENS.md`). |
| **Target size.** WCAG 2.2 AA (2.5.8): at least **24 x 24 CSS px**, or enough space around a smaller target; inline text links are exempt; zooming does not count as meeting it. AAA (2.5.5) is 44 x 44. Primer: aim for 44px on mobile. Apple and Google platform guides give 44pt and 48dp (second-hand sources). | [W3C, Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html); [Google accessibility help](https://support.google.com/accessibility/android/answer/7101858) | Keep our rule: **44px for every tap target on phone and tablet; 24px is the hard floor everywhere**. |
| **Line length:** 50 to 75 characters is the usual best range for body text ([Baymard](https://baymard.com/research-articles/line-length-readability)); WCAG's AAA limit is 80 and has been criticised, and the `ch` unit varies with the font. | [W3C, 1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation) (second-hand summary) | Prose is capped with `max-w-[62ch]` to `70ch` (already so). This, not the page cap, is what stops text stretching on a big screen. |
| **Tailwind 4 breakpoints are in `rem`** (40, 48, 64, 80, 96rem = 640, 768, 1024, 1280, 1536px at the default font size), and its `hover:` variant only applies where the device can hover. | `tailwindcss@4.3.5` `theme.css`; [upgrade guide](https://tailwindcss.com/docs/upgrade-guide) | Breakpoints already follow the user's text size. A person who sets a larger browser font gets the tablet layout sooner, which is correct. Keep them. |
| **Viewport units.** `100vh` is wrong on phones whose address bar moves; `svh` (bar shown, always fits), `lvh` and `dvh` (follows the bar) exist. Second-hand sources say all engines have supported them since late 2022. | [web.dev](https://web.dev/blog/viewport-units) | No `vh`. We use `dvh` only (two dialogs). Full-height first screens use `svh`. |
| **Keyboard and pinned bars.** Chrome on Android lets the page choose how the on-screen keyboard resizes it (`interactive-widget` in the viewport tag); Safari on iPhone has no equivalent and the keyboard simply overlays the page. | [Chrome for Developers](https://developer.chrome.com/blog/viewport-resize-behavior); [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Viewport_meta_element) | Keep bars that must stay above the keyboard out of forms. Checked on a real phone, not in a script. |
| **iPhone form zoom.** Safari zooms the page when a field with text under 16px gets focus. Only forum posts and blogs say so; I found no Apple page. | [Apple Developer Forums](https://developer.apple.com/forums/thread/800125) and others | Keep every field at 16px or more (ours are; the audit below confirms). Never turn zoom off to hide it. |
| **Container queries** are Baseline widely available (August 2025). | [web.dev](https://web.dev/blog/baseline-digest-aug-2025) | Allowed where one component appears in two different widths on the same screen; not a reason to rewrite the layout. |
| **Images.** Next.js: without `sizes` the browser assumes the image is the full screen wide and may download an oversized file; `width` and `height` reserve the space and stop layout jumps. | [Next.js, Image](https://nextjs.org/docs/pages/api-reference/components/image) | See the image finding in the audit and Q103. |
| **Browser floors of our own tools.** Tailwind CSS 4 is built for Chrome 111, Safari 16.4 and Firefox 128 and "will not work in older browsers" (it relies on `@property` and `color-mix()`; v4.1 added fallbacks). Next.js 16 compiles for Chrome 111, Edge 111, Firefox 111 and Safari 16.4. | [Tailwind compatibility](https://tailwindcss.com/docs/compatibility); [Tailwind v4.1 notes](https://tailwindcss.com/blog/tailwindcss-v4-1); [Next.js supported browsers](https://nextjs.org/docs/architecture/supported-browsers) | Our floor is the stricter of the two: **Chrome and Edge 111, Safari and iOS 16.4, Firefox 128**. `SCREENS.md` already says iOS 16.4. Older browsers get a usable but possibly plainer page; we do not test them. |
| **Every iPhone browser is WebKit.** Apple's guideline 2.5.6 makes iPhone browsers use Apple's WebKit; Chrome, Firefox and Edge on an iPhone are Safari underneath. The EU (since March 2024) and Japan allow other engines, but a November 2026 report says none has launched. | [MacRumors](https://www.macrumors.com/2022/02/25/should-apple-ban-rival-browser-engines/); [Apple, EU engines](https://developer.apple.com/it/support/alternative-browser-engines/) (second-hand report on the uptake) | **Safari support is iPhone support**: it is the engine for every iPhone shopper, so WebKit gets the same weight as Chrome in the tests. |
| **Who uses which browser in India** (mobile, November 2026): Chrome 90.71%, Opera 4.22%, Safari 2.9%, UC Browser 1.1%, Samsung Internet 0.65%, Firefox 0.24%. Phones: Android 94.75%, iOS 5.2%. | [StatCounter browsers](https://gs.statcounter.com/browser-market-share/mobile/india); [StatCounter OS](https://gs.statcounter.com/os-market-share/mobile/india) | Chromium is the bulk, but WebKit and Gecko are both required by you. StatCounter does not say whether "Opera" is Opera Mini, which renders pages on a server and can break scripts; see the gap below. |
| **Safari blocks cookies between different sites** (ITP). Better Auth's own docs warn that when the API is on a different domain from the page, "Safari may block authentication cookies entirely": sign-in appears to work, then the visitor is logged out. | [Better Auth, cookies](https://better-auth.com/docs/concepts/cookies) | We are already safe **by design**: the browser only calls its own site and `/api/*` is forwarded by Next.js, so the cookie is first-party (`ARCHITECTURE.md`). A WebKit sign-in test holds that. A real iPhone on the live Render address confirms it, because a test on localhost cannot show cross-site behaviour. |
| **Newer CSS we use.** `text-wrap: balance` (headings) needs Chrome 114, Firefox 121, Safari 17.5; older ones simply wrap normally. We also use `:has()`, `dvh`, `overflow-x: clip`, `accent-color`. | [Chrome for Developers](https://developer.chrome.com/docs/css-ui/css-text-wrap-balance); [Can I use](https://caniuse.com/text-wrap-balance) | All are inside our floor except `text-wrap: balance`, which degrades harmlessly. The test checks the result, not the feature. |
| **Playwright runs all three engines**, one project each, and has phone profiles (Pixel, iPhone) that set touch, size and pixel density. Its engines must be downloaded once (`npx playwright install firefox webkit`). Our run uses the installed Chrome today so that nothing is downloaded. | [Playwright projects](https://playwright.dev/docs/test-projects); [Browsers](https://playwright.dev/docs/browsers) | Add Firefox and WebKit projects (a one-off download of two browsers, recorded as a change to that earlier choice). |
| **Testing limits.** Playwright has no built-in browser zoom; the equivalent is a viewport of the zoomed width. Its WebKit is not the Safari on iPhones, so emulation misses some iPhone-only behaviour (second-hand sources). | [Playwright emulation](https://playwright.dev/docs/emulation); [BrowserStack](https://www.browserstack.com/guide/playwright-safari) | Automated width tests for layout; a short real-phone checklist for keyboard, address bar and notch. |
| **Who is on which phone.** Common screen sizes in India, June 2026 (screen pixels, not CSS pixels): 360 x 800 is 18.49% of mobile, then 393 x 873 (8.26%), 360 x 804, 393 x 876, 432 x 960, 385 x 854. | [StatCounter](https://gs.statcounter.com/screen-resolution-stats/mobile/india) | The test sizes below are chosen from these and from Playwright's device list. |

**Gaps (said plainly):** I could not tell whether StatCounter's 4.22% "Opera" is Opera Mini; its server-side "extreme" mode runs little script and we do not support it. I found no source for UC Browser's current engine behaviour; I treat it as Chromium, untested. I found no Baymard finding that settles a two-column against a one-column phone grid or a sticky "Add to cart"; those stay design judgement. I could not confirm WebKit's behaviour for the 16px rule from Apple. I have not tested on a physical phone. I did not read Apple's or Material's own pages (only summaries of them).

## What I measured today (the starting point)

A throw-away script (deleted; nothing in the app changed) loaded **28 routes at 16 sizes, 448 pages in all**, and measured each one. Sizes (CSS pixels): 320x800; **320x256** (a 1280 window at 400% zoom); 360x800 (the commonest Android); 375x812; 390x844; 412x915; 430x932; 600x900; 768x1024; **844x390** (a phone on its side); 820x1180; 1024x768; 1280x800; 1440x900; 1920x1080; 2560x1440. Routes: 14 public (home, list, filtered list, category, two product pages, about, contact, privacy, terms, shipping and returns, sign up, log in, not found), 7 shopper (cart with an item, checkout, account, addresses, orders, one order, the confirmation) and 7 admin (orders, products, new product, categories, customers, reviews, team). I also read screenshots at 320, 768, 1920 and 2560.

**Already good**

- **Nothing runs off the edge**, anywhere. I checked every element's position, not the page's scroll width (see finding 4), and found no element past the left or right edge outside a scrolling frame, on all 448 loads.
- **Every form field is 16px or more**, so iPhone Safari should not zoom on focus (the rule comes from forum posts, see Research).
- **Zoom works the GitHub way already.** No script anywhere chooses a layout (I searched for `matchMedia`, `innerWidth`, `ResizeObserver`, `userAgent`); the layout is all CSS widths. Zoom is not blocked (the viewport tag has no `maximum-scale` or `user-scalable`).
- **The page is capped and centred.** At 1920 and 2560 the content stays 1200px wide in the middle; the header line and the dark footer run edge to edge. The product list at 2560 is the sidebar plus 3 columns inside that 1200px.
- **Almost every page already has 44px targets.** On phone sizes only 5 of 28 routes have any control under 44px: checkout (4), admin products (9), new product (3), admin orders (1), admin team (1). The public pages, cart, account, addresses and orders have none.

**Findings (each is fixed or recorded by this spec)**

| # | Finding | Evidence | Weight |
| --- | --- | --- | --- |
| 1 | **The cookie banner is a fixed bar that can swallow a small screen.** At 320x256 (400% zoom) it takes **68% of the screen height**; at 320x800 about 22%. On the cart it sits over the "Add one more board game" prompt. | Probe, screenshot of the cart at 320 | High: WCAG's own 320x256 case, and shown to every first-time visitor |
| 2 | **Pictures are not sized for the screen.** `ProductImage` draws a plain `<img>` of the full 1200 x 1200 file with no `srcset` or `sizes`. The 117 demo pictures are 336 KB at the median and up to 1.2 MB. The first page of the list (12 games) sends **about 3.6 MB of pictures to cards that are about 170px wide on a phone.** | `product-image.tsx`; file sizes in `seed/images`; `pageSize` 12 | High for phones on slow data, and Next.js's guidance for its own Image component is to tell the browser the size, for the same reason |
| 3 | **Text sizes are in pixels.** Body is `16px` (`17px` from 768), headings `30/24/19px` and `40/28/20px`. Pixels ignore the font size a person set in their browser, while the breakpoints (in `rem`) follow it, so the two disagree. Page zoom still works. | `globals.css` | Medium: Primer says to respect the browser's font size; WCAG zoom is already met |
| 4 | **The one existing layout test cannot see content that spills off the edge.** `html` and `body` use `overflow-x: clip` (a sound choice), and I confirmed that with it a 2000px-wide element in a 1280px window still reports a scroll width of 1280. The test reads that number, at 3 widths only. Nothing is hidden today (the probe says so), but a future mistake could be. | `layout.spec.ts`; my check in a headless browser | Medium: the guard is weaker than it looks |
| 5 | **A few controls are under the 24px floor.** The checkboxes in checkout (gift wrap) and on the admin product form are 20x20. In the admin lists the order number and product-name links are about 19px tall. Whether the label row around a checkbox counts as its tap area is not measured yet. | Probe (all sizes) | Medium on phone and tablet, low on desktop |
| 6 | **A script is not a pair of eyes.** I have read only 6 screenshots so far (320, 1920 and 2560). Phones on their side, 600 to 700px, 820 to 1024 (where the layout switches) and most routes at 1920 and above have not been looked at by hand. The probe says nothing overflows, not that it looks right. | n/a | The audit (task 3) closes this |

**Not measured yet (the audit covers them):** admin order detail and edit product, the checkout "processing" page, loading and error screens, every open menu, dialog and filter sheet, empty states, long product names and addresses, a browser set to larger text, a real phone.

## What people see: zoom, in plain words

Zoom makes the window narrower in CSS pixels (400% of 1280 is 320), and our layout is chosen by width, so zoom picks a smaller layout on its own. Ranges: **phone** under 768, **tablet** 768 to 1023, **desktop** 1024 and up, and from 1280 the product grid gets its 4th column.

| Window | 100% | 150% | 200% | 300% | 400% |
| --- | --- | --- | --- | --- | --- |
| 1280 wide | 1280: desktop, 4 columns | 853: tablet | 640: phone | 427: phone | **320: phone, the smallest we support** |
| 1440 wide | 1440: desktop, 4 columns | 960: tablet | 720: phone | 480: phone | 360: phone |
| 1920 wide | 1920: desktop, page capped at 1200 | 1280: desktop | 960: tablet | 640: phone | 480: phone |

Larger browser text works the same way, because our breakpoints are in `rem`: a person who sets 20px text gets the tablet layout from 960px instead of 768px.

## The standard (what every screen follows)

1. **Width decides the layout.** Media queries in CSS pixels, mobile first. No script reads the window size or the device to choose a layout (today none does). Not `pointer: coarse`, not `hover`, for layout.
2. **Three ranges and one extra.** Phone under 768 (one column), tablet 768 to 1023, desktop 1024 and up, and `xl` (1280) only for the fourth grid column. Tailwind's `rem` breakpoints stay. No new breakpoint unless a screen cannot work without one.
3. **Smallest size: 320 x 256.** Everything works there in one column with no loss of content or function. Only data tables may scroll sideways, inside their own frame with a visible edge, and each cell still wraps.
4. **Largest size: the page stops growing at 1200px** and sits in the middle; backgrounds and the footer run edge to edge. Text blocks are capped at 62 to 70 characters. Nothing stretches at 1920 or 2560, and the largest size we test is 2560.
5. **Text in `rem`** and no fixed height on any box that holds text (use `min-height`), so a larger browser font and 200% zoom never clip. Body 16px at the default setting; every field 16px or more.
6. **Tap targets: 44 x 44 on phone and tablet; 24 x 24 is the floor everywhere** (inline text links are exempt). Neighbouring targets have at least 8px between them. The whole row of a checkbox or radio is the target.
7. **Nothing important is hover-only**, and the layout never depends on the kind of pointer.
8. **Pinned things stay small.** A bar fixed to the screen may take at most 25% of the screen height; where the screen is shorter than 600px (a phone on its side, 400% zoom) it sits in the page instead of floating over it. No `vh`: `svh` or `dvh` only.
9. **Pictures are sized for the screen**: `sizes` or `srcset` on every product picture, `width` and `height` always set so nothing jumps, and a picture budget for the list page (Q101).
10. **Zoom and text size are never blocked.** No `maximum-scale`, no `user-scalable=no`, no `text-size-adjust` other than `100%`.
11. **A phone on its side (about 844 x 390) is a supported size**, with the same rules.
12. **Container queries** only where one component appears at two different widths on the same screen. No rewrite for their own sake.
13. **Three engines, one standard.** Every rule above holds in Chromium, Gecko and WebKit, on desktop and on a phone. Where they differ (Safari's form zoom, its address bar, its cookie rules, Firefox's form controls) the code follows the stricter behaviour; no browser is named in a style or a script (no user-agent checks). A feature outside our floor is not used without a fallback.

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| RSP-1 | The standard above is written into `DESIGN.md` section 4 and `SCREENS.md` section 8, replacing the scattered rules | Both files say it once, with the zoom table; `SCREENS.md` no longer repeats it differently |
| RSP-2 | Every route works at every test size, 320x256 up to 2560x1440 | The responsive test passes for all routes and sizes |
| RSP-3 | The layout follows zoom (RSP-2 at the zoomed widths) | Widths 640, 427, 360, 320 (and the 150% widths 853 and 960) are in the test matrix and pass |
| RSP-4 | Content is capped at 1200 and centred above 1280; prose is capped in characters | At 1440, 1920 and 2560 the content box is 1200 wide and centred; no paragraph is wider than 70 characters |
| RSP-5 | Text sizes are in `rem`; no fixed-height text boxes | No `px` font size in `globals.css` or a component; a run with the browser font at 20px shows no clipped or overlapping text on the 28 routes |
| RSP-6 | Tap targets meet 44 (phone, tablet) and 24 (always) | The test finds none under the floor on any route and size, apart from named exceptions with a reason |
| RSP-7 | Pinned elements never cover more than 25% of the screen | The test finds none, including the cookie banner at 320x256 and 844x390 |
| RSP-8 | Overflow is measured by element position, not scroll width | A deliberate 2000px element in a test page fails the check (a test of the test) |
| RSP-9 | Pictures are sized for the screen | The list page at 390 wide loads no more than the agreed picture budget; no layout jump |
| RSP-10 | A written audit of every route at the sizes that matter | The "Audit results" section lists each route, each size reviewed, and every finding fixed or recorded |
| RSP-11 | A short real-phone checklist | You have it, and the results are recorded |
| RSP-12 | Every route and every main flow works in Chromium, Firefox and WebKit, on desktop and phone profiles | The whole end-to-end suite passes in all three engines; the responsive quick set passes in all three, with a Pixel and an iPhone profile as well |
| RSP-13 | Sign-in and checkout work in Safari | A WebKit test signs up, logs in, buys and is still signed in after a reload; your iPhone confirms it on the live address |

## Non-functional requirements

- **Security and privacy:** none changed. The test signs up its own throw-away users in the end-to-end database, as the others do.
- **Performance:** RSP-9 is a performance requirement (pictures); Core Web Vitals are measured after the first deploy, not here.
- **Accessibility and responsiveness:** this spec *is* that requirement for the whole app (WCAG 2.2 AA: 1.4.4 resize text, 1.4.10 reflow, 2.5.8 target size).
- **SEO:** the viewport tag stays as it is; no change to what search engines read.
- **Maintainability and portability:** one standard in two documents; one measuring function in `apps/e2e/support/`, used by the test; no new package (Q102).

## Edge cases and failures

- **Long unbroken text** (a product name, an email, an address line) must wrap, not widen the page (`overflow-wrap`). The audit feeds long strings into names and addresses.
- **A very short window** (a laptop with the browser's toolbars open, 1280 x 500): pinned things unpin by the 600px rule.
- **Zoom and the sticky "Add to cart" on a phone:** at 400% the bar and the cookie banner could cover everything; RSP-7 forbids it.
- **Browser larger-text setting and fixed heights:** the 52px fields become `min-height`.
- **A new page added later:** it must appear in the route list the test reads, or the test fails (the list is checked against the app's folders).
- **Slow test runs:** the 16-size probe took 5.4 minutes here, so the full set (below) will take about 10 and the quick set about 3.

## Data and API changes

None, unless Q101 chooses pre-made picture sizes, which would add upload-time work. Settings: none for Q101 option A beyond the storage host already in `.env`.

## Third-party dependencies

None new for the test (own measuring function, Playwright already in use; its Firefox and WebKit builds are downloaded by the tool, not added to `package.json`). Q101 option A uses `next/image` (already part of Next.js, which uses `sharp` that Next installs itself); option B would add `sharp` directly and needs a package record (`RULES.md` section 5). Not decided.

## The test (RSP-2 to RSP-8)

Replaces `layout.spec.ts`. One shared measuring function in `apps/e2e/support/responsive.ts` (the one I used today, cleaned up) reads, per route and size: elements past either edge (outside a scrolling frame), controls under 24 and under 44 (excluding inline links and hidden ones), fields under 16px, pinned elements' share of the height, content width at 1280 and up, and the widest paragraph in characters.

- **Quick set, runs with every `bun run e2e`:** all routes at 320x800, 320x256, 390x844, 768x1024, 844x390, 1440x900, 1920x1080 (about 200 loads, 3 minutes).
- **Full set, `bun run e2e:responsive`:** all 16 sizes above, plus the zoom widths (427, 640, 720, 853, 960), plus each side of the three breakpoints (767 and 768, 1023 and 1024, 1279 and 1280), plus the browser font at 20px; it writes screenshots of the key routes to a folder that git ignores, for me to read in the audit.
- **Three engines.** The Playwright config gets projects: `chrome` (the installed Chrome, as now), `firefox`, `webkit`, plus `pixel` (Chromium, a Pixel 7 profile) and `iphone` (WebKit, an iPhone 13 profile). The whole suite runs in the three desktop engines; the responsive quick set and the buy flow also run in the two phone profiles. Firefox and WebKit are a one-off download (`npx playwright install firefox webkit`). CI does not run end-to-end tests today (it has no browsers), and I leave that as it is.
- **A test of the test:** a deliberate wide element must fail the overflow check.
- **Route list kept honest:** the list of routes is compared with the app's `page.tsx` files, so a new page cannot be forgotten.

## Audit results

Run on 2026-12-17. **Method:** the measuring function (`apps/e2e/support/responsive.ts`) on all 32 screens (the 29 folders plus the empty search, a filtered list and the not-found page) at 29 sizes in Chrome (the quick set of 7 on every run); then every screen read by eye as screenshots at 320 x 568, 390 x 844, 768 x 1024, 1024 x 768, 1440 x 900 and 2560 x 1440 (180 screenshots, in contact sheets). Open states (menu, filter sheet, dialogs, loading, error) were **not** captured by the test: they are on the real-phone checklist and noted as a remaining gap below.

**Found by the measuring function, and fixed**

| # | Finding | Where | Fix |
| --- | --- | --- | --- |
| 1 | Product pictures were the full 1200px file on every card (116px shown) | List, home, cart, admin, product page | `ProductImage` uses Next.js `<Image>` with `sizes`; Next may fetch only from the API's folder and `S3_PUBLIC_URL`; if its service fails, the original shows |
| 2 | Cookie banner and the phone "Add to cart" bar together covered 43% of a 320 x 800 screen; the banner alone was 31% of a 320 x 568 screen and floated over a phone on its side | Every screen; the product page | One pinned thing at a time (the bar steps aside while the banner is open); both sit in the page on a screen under 600px tall; banner padding tightened. The line moved from 500 to 600px, because a 320-wide banner needs 175px (see DECISIONS 154) |
| 3 | Standalone links under 44px (24px on desktop): order numbers, product names in tables, cart and order lists, "All orders", "Write a review", "View on store", suggestion names | Cart, orders, admin | `TAP_LINK` (`lib/tap-target.ts`), used on all of them. A link inside a sentence is exempt and left alone |
| 4 | Text sizes in `px` (97 places and `globals.css`) ignored the browser's text-size setting | Everywhere | Converted to `rem`. Fields, buttons, the age tiles and the filter field use `min-height`, so larger text cannot clip them |
| 5 | Information pages set lines of about 85 characters | About, privacy, terms, shipping | Paragraphs and list items capped at 32rem (about 65 characters) |

**Found by reading the screenshots**

| # | Finding | Status |
| --- | --- | --- |
| 6 | My first prose cap squeezed the privacy table so its last column clipped at tablet width (a regression I made) | Fixed: the cap is on paragraphs and list items only; the table has a visible frame, since it may scroll sideways on a phone |
| 7 | `SCREENS.md` said admin table rows become cards on a phone; the code scrolls the table sideways inside a bordered frame, which the standard allows | Documentation corrected to the code |
| 8 | `SCREENS.md` said the cart total and button are pinned to the bottom on a phone; they are not (they follow the lines). Pinning them would add a second pinned bar beside the "Add to cart" bar and the banner | **Not changed, needs your decision**: keep as built (recommended; the button is one scroll away and the standard limits pinned bars), or pin it. `SCREENS.md` still says pinned until you decide |
| 9 | The yellow admin banner takes about 110px at the top of every admin screen on a phone | Recorded, not changed (a design call, no failure of the standard) |
| 10 | "Status" and "Show" labels sit above their selects on admin phone screens and look slightly detached from the heading | Recorded, minor |

**Checked and fine:** nothing past the edge at any of the 29 sizes; no field text under 16px; zoom (the 960, 853, 731, 640 and 427 wide windows) moves the layout through tablet to phone; content stops at 1200px and sits in the middle at 1440, 1920 and 2560; at 125% text nothing overlaps or is cut off at 390, 768 and 1440 wide.

**Not covered, said plainly:** open states (menu, filter sheet, dialogs, loading, error) were not captured; the real iPhone and Android checks (keyboard, address bar, Safari cookies on the live address); Firefox (see the browser results below); the picture service on Render's free instance (memory not yet measured: first deploy).

**Browser results (full default run, 2026-12-17)**

| Browser | Result |
| --- | --- |
| Chrome (installed) | 46 of 46 end-to-end tests, and all 29 sizes of the full responsive set |
| WebKit (Safari's engine) | 46 of 46, 3 of them only on a retry (first attempt stalls; cause not found) |
| Pixel 7 profile (Chromium) | passes (buy flow and the screens at the phone's own size) |
| iPhone 13 profile (WebKit) | passes (same) |
| Firefox | **not run**: Playwright's Firefox cannot start on this Mac. SKIPPED in every run |

**Safari differences found and handled:** Tab skips links and buttons (the focus test now Tabs until it reaches the field); a hidden radio is not clicked by Safari (the star rating test taps the visible star, as a person does); a late navigation after the network is quiet (the accessibility read retries once).

## Real-phone checklist (RSP-11, RSP-13)

For you, on **your iPhone (Safari)** and **your Android phone (Chrome)**. About 15 minutes each. Playwright's WebKit is not iOS Safari, so these are the checks no test can do. Use the live address once there is one; until then, open the dev server on your computer's address on the same Wi-Fi.

For each phone, note the model, the browser and its version, then:

1. **Home:** the four age tiles and the player pills fit with no sideways scroll; tap an age and "Show games".
2. **List:** two columns; open the filters sheet, change one, "Show N results"; scroll to the end; the pictures load quickly.
3. **Product page:** the "Add to cart" bar stays at the bottom and does not cover the text; open the gallery; read the reviews and "Customers say".
4. **Zoom:** pinch-zoom works on every page (it must never be blocked).
5. **Keyboard:** tap a field on sign-up and checkout: the page must **not** jump zoomed in (iPhone), the right keyboard shows (email, number for PIN), and the field you are typing in is not hidden behind the keyboard.
6. **Address bar:** scroll up and down; the bottom bar and the cookie banner do not jump or leave a gap.
7. **Sign up, log in, buy** (payment simulation or test mode): you are still signed in after closing the tab and opening the site again. *(iPhone: this is the Safari cookie check, RSP-13.)*
8. **Use my location** on the address form: the phone asks once; allow, and the city, state and PIN fill; refuse, and the form still works.
9. **Sideways:** turn the phone on its side on the home, list, product, cart and checkout screens; nothing is cut off, and no bar covers half the screen.
10. **Text size:** in the phone's settings, set the largest text size, then look at the home, product and checkout screens; nothing overlaps.

Write down anything that looks or feels wrong, with a screenshot, and tell me. Firefox: if you also have it on your computer (or phone), open the home, list, product and checkout screens once; Playwright's Firefox cannot start on this Mac (`DECISIONS.md` 154), so that is the only Firefox check we have.

## Tasks

0. Add the Firefox, WebKit and phone-profile projects; run the existing suite in them and fix what breaks first (RSP-12, RSP-13).
1. Write the standard into `DESIGN.md` and `SCREENS.md` (RSP-1).
2. Build the measuring function and the quick and full tests, with the test of the test and the route-list check; delete `layout.spec.ts` (RSP-2 to RSP-8).
3. Run the full set; read the screenshots of every route at the six sizes and every open state; write the audit table (RSP-10). Fix or record each finding.
4. Fix, in this order: cookie banner and other pinned things (finding 1); text to `rem` and fixed heights to `min-height` (3); targets (5); pictures (2, by Q101); then whatever the audit adds. Anything that changes more than size and spacing is shown to you as before and after first (Q104).
5. Update the documents, DECISIONS and Build plan; full verification; commit locally.
6. Write the real-phone checklist (RSP-11) for your iPhone and Android phone, covering sign-in and checkout on the live address once there is one, and hand it to you.

## Open questions

None. Q96 to Q106 were confirmed (`DECISIONS.md` 153).
