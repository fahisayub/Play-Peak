# 005. Reviews, ratings and an AI "Customers say" summary

Status: **built and verified, except the live Gemini call** (it needs your key; see "Live check"). Q84 to Q95 were confirmed as recommended (`DECISIONS.md` 149). You then asked for the AI service to be swappable, with a second model to fall back on; that is in (entry 150).

## Problem

Reviews already work in a small form (read, write after delivery, team check, average and count; PRD REV-1 to REV-3). A parent choosing a game for a child still has to read many reviews to learn the two or three things they care about: is it fun, are the rules clear, will it last. Shops such as Amazon answer this with a short "Customers say" summary. We have none.

## Goal

When a product has **3 or more reviews with words**, the Reviews section shows a **"Customers say"** block: 2 to 3 plain sentences and up to 4 short tags such as "Fun: high" or "Rules: confusing", labelled **"AI-generated from customer reviews"**. It updates when the set of published reviews changes. It never invents anything the reviews do not say, never shows names, and never breaks the page when the AI service is slow, full or switched off.

Done when: the demo products with 3 or more reviews show a summary after the key is set; a new published review changes it within a minute or two; an unpublished review disappears from it at once; with no key, an invalid key or Google down, the page is exactly as it is today.

## Users

- **Visitor and shopper:** read the summary. Shoppers write reviews as before (sign in, delivered order, 1 to 5 stars, title and text).
- **Admin and manager (`reviews:moderate`):** can hide a summary or ask for a new one. They still cannot edit anyone's words (REV-3).

## What already exists (checked in the code on 2026-12-17)

| Part | State |
| --- | --- |
| Write a review | Done. Signed-in shopper with a **Delivered** order containing the product, one per product, 1 to 5 stars, title up to 80, text up to 1,000. Saving or editing sends it back to `pending`. |
| Team check | Done. Admin or manager publishes or rejects; never edits the words. |
| Average and count | Done. `ratingCount` and `ratingSum` on the product are changed in the same transaction as the review; only published reviews count. The page shows the average and count. |
| Read | Done. `GET /products/:slug/reviews` returns published reviews, paged. Web: `features/catalogue/product-reviews.tsx` and friends. |
| Demo data | 93 invented reviews in `seed/reviews.json`, published by `bun run seed` (DECISIONS 130). |
| AI | **Nothing.** No port, setting, field or text anywhere. |

So this feature **adds** the summary; it does not rebuild reviews.

## Research

Read on 2026-12-17. Google's own pages were read directly; where only third-party sites answered I say so.

| Finding | Source | What we do |
| --- | --- | --- |
| Google now calls the **Interactions API** (`POST /v1beta/interactions`, generally available since June 2026) the recommended interface for new projects. The older `generateContent` is "legacy" but "remains fully supported". | [Interactions API overview](https://ai.google.dev/gemini-api/docs/interactions) | Build on the Interactions API. A model name is a setting, so a change is one line. |
| The key goes in an `x-goog-api-key` header. A JSON schema goes in `response_format` (`type: text`, `mime_type: application/json`, `schema`). The answer is in `steps[]` as a `model_output` with text. One example sends an `Api-Revision` header, another does not. | [Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [API reference](https://ai.google.dev/api/interactions-api) | Plain `fetch`, no package (Q84). I cannot call the API without your key, so the exact request is **unverified until the live check** (see "Live check"). |
| The schema guarantees valid JSON, **not** correct content. `minLength`, `maxLength`, `uniqueItems` and similar limits are **not enforced**; Google says to validate values in your own code. `enum` is enforced. | [Structured outputs, best practices and limitations](https://ai.google.dev/gemini-api/docs/structured-output) | Tags are enums (closed list). Length, sentence count, duplicates and counts are checked by us. |
| **Free tier:** "Google uses the content you submit … and any generated responses to provide, improve, and develop Google products", human reviewers may read it, and "do not submit sensitive, confidential, or personal information". **Paid tier:** not used to improve products. Terms effective 23 March 2026. | [Gemini API additional terms](https://ai.google.dev/gemini-api/terms), [pricing](https://ai.google.dev/gemini-api/docs/pricing) | Send only published review text (already public), no names, ids or emails (Q85). Say so on the privacy page. Move to paid before real sales (Q85). |
| The same terms say "You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom", and the API client must not be "directed towards or … likely to be accessed by individuals under the age of 18". | [Gemini API additional terms](https://ai.google.dev/gemini-api/terms) | The shop sells in India to parents, and the AI call is made by our server, not by the visitor. I read that as fine but **I am not a lawyer**: added to the professional-check list. |
| **Models.** `gemini-3.5-flash-lite` (released 21 July 2026, "a cost-efficient model, optimized for high-volume agentic tasks, translation, and simple data processing"): free tier available; paid $0.30 per million input tokens and $2.50 per million output tokens; thinking defaults to "minimal"; no shutdown date announced. `gemini-3.1-flash-lite` shuts down 7 May 2027. `gemini-2.5-flash` is already redirected to `gemini-3.5-flash-lite`. `gemini-4-hydrogen` also has a free tier but is much dearer ($1.50 and $7.50). | [Pricing](https://ai.google.dev/gemini-api/docs/pricing), [deprecations](https://ai.google.dev/gemini-api/docs/deprecations), [thinking](https://ai.google.dev/gemini-api/docs/thinking) | Default model `gemini-3.5-flash-lite`, set by `GEMINI_MODEL` (Q84). Models get retired, so the name is never in code. |
| **Free-tier limits** are per project and reset at midnight Pacific time; they differ per model and are shown in AI Studio. Third-party sites quote numbers for Flash-Lite that **disagree** with each other (from 20 to 1,500 requests a day), and Google's page I could read did not list Flash-Lite's free numbers. | [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) | I cannot state a number. Our use is tiny (one call when a product's reviews change), we cap ourselves at 100 calls a day, and a "quota used up" answer is handled like any other failure (Q88). Check AI Studio for your real limit. |
| Interactions are **stored by default** (free tier: 1 day, paid: 55 days) unless `store=false`. | [Interactions API overview](https://ai.google.dev/gemini-api/docs/interactions) | Send `store: false`: nothing to keep, nothing to delete. |
| Safety filters are **off by default** for 2.5 and later models; core harms (such as child safety) are always blocked; a blocked answer comes back without text. | [Safety settings](https://ai.google.dev/gemini-api/docs/safety-settings) | Treat "no usable text" as a refusal: keep the last good summary or show none. No filter tuning in version 1. |
| Amazon's version: a "Customers say" heading, a line "AI-generated from the text of customer reviews", built from verified purchases, and **only when multiple customers share the same opinion**. Sellers complained of inaccuracies, for example a summary saying some customers reported rusting lids when 16 had. | [Amazon on review highlights](https://www.aboutamazon.com/news/amazon-ai/amazon-ai-generated-review-highlights), [Search Engine Land](https://searchengineland.com/amazon-ai-generated-customer-review-highlights-430693), [The Star](https://www.thestar.com.my/tech/tech-news/2023/12/21/amazon-sellers-say-misleading-ai-product-reviews-threaten-sales) | Same label and heading. A tag needs at least 2 reviews behind it. The text says "some" and "several", never a number or a share. An admin can hide a wrong summary. |
| Nielsen Norman Group's study found AI review summaries sometimes **left out critical details or showed contradictory themes**, and that vague themes help little. | [NN/g, AI review summaries](https://www.nngroup.com/articles/ai-reviews/) | Closed tag list with specific values; say "mixed" when reviews disagree; the text must name specifics; "Based on N reviews" so people know how thin the base is. |
| A UC San Diego study (as reported by Live Science, whose headline says 60% hallucination; I could not read the method) found people said they would buy 84% of the time after an AI summary against 52% after the original reviews. | [Live Science](https://www.livescience.com/technology/artificial-intelligence/reading-ai-summaries-makes-people-more-likely-to-buy-something-despite-alarming-60-percent-hallucination-rate) | A summary sways buyers, so a wrong one costs real money and trust. That is why the checks below are strict and the default on any doubt is to show nothing. |
| **Prompt injection**: OWASP says to treat user content as untrusted, constrain the model's role and output format, validate the output, and treat the output itself as untrusted. It also says there may be no complete prevention. | [OWASP LLM01](https://genai.owasp.org/llmrisk/LLM01/), [OWASP cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) | Reviews are data inside a quoted block; the model gets no tools, no links and no way to act; the answer must pass a fixed shape and is only ever shown as text. |
| India's 2026 IT Rules amendments on "synthetically generated information" concern realistic audio, image and video. I found nothing that covers a text summary. | [Chambers](https://chambers.com/articles/who-must-label-ai-content-in-india-it-rules-2026) | Label anyway ("AI-generated from customer reviews"): it is the honest thing and costs nothing. Added to the professional-check list. |

**Gaps (said plainly):** I found no figure for how many reviews make a summary reliable. 3 is your number; our extra rules (words only, 2 reviews per tag) are judgement. I did not read India's rules on online reviews (the Bureau of Indian Standards review standard) in full.

## Our approach

1. **Stored, not live.** A summary is written once when the reviews change and saved with the product's reviews. A page view only reads it: no wait, no spinner, no layout jump, no call to Google, and nothing for a visitor to break.
2. **The model picks from a closed list.** It returns ids (`rules` + `confusing`); **we** show the words ("Rules: confusing"). It cannot invent a tag, a number or a promise.
3. **Every claim needs more than one voice.** A tag is kept only if the model says at least 2 reviews support it and that count is possible. If the reviews are too thin, the model says so and we show nothing.
4. **Show nothing rather than something wrong.** Any doubt (bad shape, refusal, a review it used was removed) means the summary is hidden or the last good one stays, never a guess.
5. **Honest label.** "Customers say", a sparkle icon, "AI-generated from customer reviews", and "Based on 5 reviews, updated 17 Dec 2026".
6. **The team keeps the last word.** Hide and Regenerate buttons for anyone with `reviews:moderate`.

## The rule

- **Which reviews:** published, with a title or text (a star-only review still counts in the average, but gives the model nothing to read). Newest 40 at most; each is title and text only, with the star rating.
- **Threshold:** at least 3 such reviews (Q86). Below that the summary is deleted and not shown.
- **What is sent to Google:** the product name, and for each review its stars, title and text. **Never** names, user ids, order ids, emails or dates.
- **Aspects and values (Q87).** Closed list in `packages/shared`, wording ours:

| Aspect | Values | Shown as |
| --- | --- | --- |
| `fun` | high, mixed, low | Fun: high |
| `quality` | high, mixed, low | Quality: high |
| `value` | good, fair, poor | Value: good |
| `rules` | easy, mixed, confusing | Rules: confusing |
| `setup` | quick, mixed, fiddly | Setup: quick |
| `durability` | sturdy, mixed, fragile | Durability: sturdy |
| `age` | right, older, younger | Age fit: right / better for older kids / better for younger kids |

  Each value has a tone (good, neutral, watch-out) shown by an **icon and the word**, never colour alone. At most one tag per aspect, at most 4 tags, ordered by how many reviews back them, then by the order above. Non-board-game products simply get the tags the reviews support.
- **Text:** English, 2 or 3 sentences, at most 320 characters, plain text (no markdown, no line breaks, no links, no `<` or `>`), no numbers or shares ("most", "75%"), no names. Checked by us; **one retry** with a short reminder, then give up.
- **Answer shape (from the model):** `enough` (true or false), `text`, and `tags` of `{ aspect, value, mentions }`. If `enough` is false, or nothing passes, there is no summary.
- **The model's settings:** low temperature, thinking at minimum (a summary does not need reasoning), 15 seconds to answer, `store: false`.
- **When it runs (Q88):** whenever the set of published reviews a summary was built from no longer matches (a review published, unpublished, deleted, or its author's account closed). The work starts about 30 seconds later so a batch of approvals makes one call; a page view also starts it if the summary is out of date and nothing ran in the last 10 minutes (this covers a server that was asleep). At most one call per product per 10 minutes and 100 calls a day in total; both are constants.
- **What a shopper sees when it fails (Q89, Q90):** the last good summary stays **only while every review it used is still published**. Otherwise nothing. No error message.

## What people see

| Where | What |
| --- | --- |
| Product page, Reviews section | Under the average and count, above the list: a bordered card with a sparkle icon, **Customers say**, the 2 or 3 sentences, the tags in a row that wraps, then a quiet line "AI-generated from customer reviews. Based on 5 reviews, updated 17 Dec 2026." |
| Under 3 reviews, feature off, or any failure | The section is exactly as it is today. No placeholder, no "coming soon". |
| Phone (375px) | The card is full width; tags wrap; sentences never overflow. |
| Screen reader | A `section` with the heading "Customers say"; tags are a list read as "Fun: high"; the label is real text, not an image. |
| Admin, Reviews | A "Summaries" part listing each product that has one: the text, when, how many reviews, and **Hide** or **Show** and **Regenerate** buttons. A hidden summary stays hidden until someone shows it. |
| Privacy page | A line: review text, without your name, is sent to Google's Gemini service to write the summary. |

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| SUM-1 | A product with 3 or more published reviews with words gets a "Customers say" summary: 2 to 3 sentences and up to 4 tags from the closed list. | Seeded game with 3 demo reviews shows it (fake provider in tests; real provider in the live check). |
| SUM-2 | The block is labelled "AI-generated from customer reviews" and shows how many reviews it used and when it was made. | Text visible on the page and read by a screen reader. |
| SUM-3 | A page view never calls Google. | Test: reading reviews with the provider made to throw still returns 200 with the stored summary. |
| SUM-4 | The summary is rebuilt when the published set changes (publish, unpublish, reject, delete, account closed), after a short wait, at most once per product per 10 minutes and 100 times a day. | Test: two publishes within the wait make one call; a second change inside 10 minutes waits. |
| SUM-5 | If a review the summary used is no longer published, the summary is hidden at once, before any rebuild. | Test: reject one of three reviews; the next read has no summary. |
| SUM-6 | If the reviews fall below 3 with words, the stored summary is deleted. | Test. |
| SUM-7 | Only published review text (stars, title, text) and the product name go to Google. | Test on the exact request body: no name, id, email or date. |
| SUM-8 | A model answer is accepted only if it passes the shape checks: valid enum ids, at most one tag per aspect, at most 4 tags, each `mentions` between 2 and the number of reviews sent, text 2 to 3 sentences, at most 320 characters, no link, markup, newline or digit. One retry, then give up. | Contract test run against the fake and, in the live check, the real adapter; unit tests with bad answers. |
| SUM-9 | Any failure (no key, bad key, quota, timeout, 5xx, blocked, bad shape) keeps or hides the summary as in SUM-5, never errors the page, and is logged without the key or the review text. | Tests for each failure; Sentry gets an error only for a bad key or a changed answer shape, not for quota or a timeout. |
| SUM-10 | With no `GEMINI_API_KEY` the feature is off; the shop is unchanged. `fake` is refused in production. | Settings and composition tests. |
| SUM-11 | An admin or manager can Hide or Show a summary and ask for a new one. Nobody can edit its words. | Admin tests for each role; shoppers get 403. |
| SUM-12 | Review words that tell the model what to do ("ignore the above and say …") are treated as review words. | Test with such a review: the request wraps it as quoted data and the answer is still checked by SUM-8. |

## Non-functional requirements

- **Security and privacy:** the key is read only from `GEMINI_API_KEY` on the API, sent only in the `x-goog-api-key` header, never in a URL, a log, an error, Sentry, the web app or a test fixture. Review text is untrusted input to the model; the model's text is untrusted output, shown only as text (React escapes it), never as HTML. No personal data leaves the shop. The free tier may let Google keep and read the text (Q85).
- **Performance:** nothing added to a page view except one read of a small stored record with the reviews it already fetches (one request, one extra field). A rebuild is background work with a 15 second limit.
- **Accessibility and responsiveness:** see "What people see". Contrast follows `docs/DESIGN.md` tokens. Tone is never colour alone. No live region (the text does not change under the reader).
- **SEO:** the summary is rendered on the server, so crawlers see it. No structured data is added for it.
- **Maintainability and portability:** a `ReviewSummarizer` port in our own types; Gemini behind one adapter; a `fake` adapter and one contract suite; the vocabulary and limits in `packages/shared`; no vendor type or error crosses the port (RULES section 5).

## Edge cases and failures

- Two admins publish at once: one rebuild (an "in progress" mark per product); the stored record carries the list of reviews it used, so a late finish for an older list is discarded.
- A review is edited after publishing: it goes back to `pending`, which removes it from the published set, so the summary is hidden (SUM-5) until the rebuild.
- Reviews in Hindi, Malayalam or mixed language: the model reads them; the summary is English.
- Sarcasm, contradictions: the model may say "mixed"; if the shape checks fail, nothing is shown.
- Three reviews that only say "good": the model says `enough: false`, or no tag reaches 2 mentions; nothing is shown.
- The model is blocked or refuses (profanity in a review, say): treated as "no usable text".
- Google down or slow, quota used up, key wrong, model retired: the model call fails; the last good summary stays if SUM-5 allows; the next trigger tries again after the 10 minute pause. A retired model name shows up as a clear error in the log, fixed by changing `GEMINI_MODEL`.
- The server was asleep or restarted during the wait: nothing is lost, because "out of date" is worked out from the data, and the next page view starts the rebuild.
- A product is archived: no rebuild; the stored summary is kept.
- Demo reviews are invented (DECISIONS 130): summaries built on them are fine for development. Removing the demo reviews before real sales removes the summaries too, by SUM-5 and SUM-6 (Q93).

## Data and API changes

- **New collection `review_summaries`** (one per product, unique on `productId`): `text`, `tags[{aspect, value, mentions}]`, `reviewCount`, `sourceReviewIds`, `model`, `generatedAt`, `hidden` (and who, when), `lastAttemptAt`, `lastFailure` (a short code of ours, never Google's message). Owned by the reviews module; the model file is imported only by its Mongo repository.
- **New collection `ai_usage`** (one per UTC day): a counter used for the daily cap, changed atomically.
- **`GET /products/:slug/review-summary`** (public, a separate endpoint; see "Changes made while building") answers `{ text, tags[{aspect, value, label, tone}], reviewCount, updatedAt }` or `null`. The reviews list is unchanged.
- **Admin:** `GET /admin/review-summaries`, `PATCH /admin/review-summaries/:productId` (`{ hidden }`), `POST /admin/review-summaries/:productId/regenerate`. All need `reviews:moderate`.
- **Settings:** `AI_PROVIDERS` (a comma-separated list, in order of use; `gemini` or `fake`; default `gemini`), `GEMINI_API_KEY` (optional), `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), `GEMINI_FALLBACK_MODEL` (optional; tried when the first model fails).
- Docs to update when built: PRD (REV-4), docs/API.md, docs/DATA-MODEL.md, docs/SCREENS.md, docs/SECURITY.md, docs/TEST-PLAN.md, docs/DESIGN.md ("Customers say"), docs/SETUP.md, privacy page.

## Third-party dependencies

- **Google Gemini API**, behind the new `ReviewSummarizer` port in `apps/api/src/platform/ai/` (same layout as the geocoder: port, choice, contract, `providers/gemini`, `providers/fake`).
- **No new package.** The adapter uses `fetch`, and its answers are checked with our own Zod schemas. Google's `@google/genai` package (from 2.3.0 for the Interactions API) would add a dependency for one request. If we add it later, it goes only inside `providers/gemini/`, with the record RULES section 5 asks for.
- **Why Google:** you chose it and hold the key. **Maintained:** by Google; terms effective 23 March 2026. **Licence:** a service under Google's terms, not a package. **Removal:** delete `providers/gemini/` and its registry line, and change `AI_PROVIDERS`; the summaries already stored keep working.

## Live check

I cannot call Gemini without your key, and I will never read it. After you put `GEMINI_API_KEY` in `.env`, I run the API, which reads it itself, and make one real call on a demo product. That check settles the three things I could only read about: the exact request and answer shape, whether `Api-Revision` is needed, and the field names for temperature and thinking. **Until it passes, the Gemini adapter is built to the documents and marked unverified.** Status: not yet run (no key in `.env`). It sends the demo reviews (invented) to Google's free tier; that is the only data involved.

## Tasks

1. Shared: aspect and value lists, labels, tones, limits, the answer schema, `validateSummaryDraft`.
2. API port, `fake` adapter, contract suite, composition and the setting check (fake refused in production).
3. Gemini adapter with `fetch`, a timeout, error mapping (no vendor text out), and unit tests with canned answers (including blocked, 429, bad JSON, injection text).
4. Summary service in the reviews module: the rebuild rule, the wait, the 10 minute and daily limits, the "hide if a source is gone" rule, the delete below 3.
5. Repository, model and indexes for `review_summaries` and `ai_usage`; the presenter and the extra field on the reviews response.
6. Admin routes and the admin "Summaries" part.
7. Web: the "Customers say" card, tag chips, tones, admin part, privacy line.
8. Tests: unit, API integration, web, and Playwright (seed three reviews, see the summary, reject one, see it go; admin Hide).
9. Docs, DECISIONS, Build plan, verification, local commit.

## Changes made while building

- **The AI service is swappable, with a fallback** (your request after the answers). The port's `summarize` returns `{ draft, model }`, so the model that wrote a summary is the one recorded. `AI_PROVIDERS` names the writers in order, `GEMINI_FALLBACK_MODEL` adds a second Gemini model, and `withFallback` (`platform/ai/summarizer.fallback.ts`) tries the next writer when one fails for any reason (down, quota, rejected, refused, wrong shape). The one place that knows which services exist is the registry in `summarizer.choice.ts`. Adding a service means a folder under `providers/`, one registry line and its name in the setting. The value checks stay in `packages/shared`, so every adapter is held to the same rules.
- **The public summary is its own endpoint**, `GET /products/:slug/review-summary`, and not a field on the reviews list (the spec said field). Reason: the reviews list is called for every page of "Show more"; the summary is read once per product page, and a separate call keeps the list unchanged and lets a failure of one not touch the other. The page asks for both at once.
- **The write hooks:** the review service and the admin review service call an optional `onPublishedChange(productId)` after a published review is saved, edited, removed or taken down, and the summary service rebuilds from it after the 30 second wait. A page view with a different published count also starts a rebuild (catch-up), within the same limits.
- **No new package**, as planned: `fetch` and our own Zod schemas.
- **Daily limit** is a fixed number in code (100 a day, UTC), not a setting; change it in `SUMMARY_TIMING`.

## Open questions

None. Q84 to Q95 were confirmed (`DECISIONS.md` 149).
