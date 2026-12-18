# 002. Use my location

Status: verified (Q61 to Q64 taken on the recommendations, see `DECISIONS.md` 140 and 141)

## Problem

Typing a city, a state and a 6-digit PIN code on a phone is slow, and a wrong PIN is the commonest reason a delivery goes astray. Browsers can tell a page where the device is, and a map service can turn that spot into a city, state and PIN code. The address form does not use either.

## Goal

A "Use my location" button on the address form fills **City, State and PIN code** from where the device is, after the person agrees in their browser. The person can always edit the three fields, and can ignore the button and type as before. Done when the button works end to end on the addresses page and in checkout, every failure ends with the form still usable and a plain message, and nothing about where the person is gets stored or logged.

## Users

- **Shopper:** the only user. The form exists only for signed-in people (addresses and checkout).
- **Visitor:** never sees the form, so cannot reach the endpoint (401).
- **Admin, manager:** same as shoppers when they shop.

## Scope

**In:**

- The button, in the address form (addresses page and checkout, one component).
- `POST /api/v1/addresses/locate`: takes a spot, answers city, state and PIN code.
- A `Geocoder` port in the API with an OpenStreetMap (Nominatim) adapter and a fake for tests.
- Limits on the lookup, a `Permissions-Policy` header, privacy page and documents updated.

**Out:**

- Filling the street line, name or phone. A device location is not accurate enough for a house, and guessing one would put a wrong address on a parcel.
- Saving, logging or analysing locations. Showing a map. Typing-ahead address search.
- Places outside India. Version 1 delivers in India only (`DEFAULT_COUNTRY`).
- Looking up a place from an IP address when the browser refuses.

## Research

| Finding | Source |
| --- | --- |
| A browser gives only latitude and longitude, never an address, so a second service must turn them into city and PIN code | [MDN, Geolocation API](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API) |
| The API works only on HTTPS (or `localhost`), asks the person each time unless they chose to remember, and fails with code 1 denied, 2 unavailable, 3 timeout | [MDN, GeolocationPositionError](https://developer.mozilla.org/en-US/docs/Web/API/GeolocationPositionError) |
| A `Permissions-Policy: geolocation=(self)` header keeps other sites embedded in ours from asking, and a blocked call fails as "denied" | [MDN, Permissions-Policy geolocation](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Permissions-Policy/geolocation) |
| The public OpenStreetMap geocoder (Nominatim) is free and needs no key, but allows at most 1 request a second for the whole application, requires a User-Agent that names the application, expects results to be cached, and may block abusers. It suits a small shop, not a busy one | [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) |
| Results carry the licence "Data © OpenStreetMap contributors, ODbL", which needs a credit | live answer, 2026-12-16; [OSM copyright](https://www.openstreetmap.org/copyright) |
| A call for a spot in Bengaluru and one in Delhi each returned `city` (or `town`, `village`), `state`, a 6-digit `postcode` and `country_code: "in"`. A spot in the sea returned `{"error":"Unable to geocode"}`. `postcode` can be missing | live calls, 2026-12-16 |
| A free keyed service (LocationIQ, 5,000 a day, credit required) speaks almost the same protocol, so it is the likely next adapter | [LocationIQ pricing](https://locationiq.com/pricing), figures from secondary sites, to confirm |
| A free no-key service (BigDataCloud) exists but is allowed from the browser only, which our design forbids (the browser calls only its own address) | [BigDataCloud fair use](https://www.bigdatacloud.com/support/fair-use-policy-for-free-client-side-reverse-geocoding-api) |

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| LOC-1 | The address form has a "Use my location" button when the browser can give a location | In a browser without the location feature the button is not shown; the form is as before |
| LOC-2 | Pressing it asks the browser for the position once, and the button shows it is working | Nothing is asked before the press. The button is disabled and says "Finding your location" while it works |
| LOC-3 | A found address fills City, State and PIN code, and the person is told what was filled and to check it | The three fields hold the answer, are validated as typed values, can be edited, and a message says "Filled in Bengaluru, Karnataka 560001. Please check them before saving." Other fields are untouched |
| LOC-4 | Anything missing from the answer is left as it was and named | If no PIN is found, City and State fill and the message says "We could not find the PIN code. Please type it." |
| LOC-5 | A state is filled only when it is one of our 36 states and territories, whatever spelling the map uses | "NCT of Delhi" gives Delhi, "Orissa" gives Odisha, "Jammu & Kashmir" gives Jammu and Kashmir; an unknown name leaves State alone |
| LOC-6 | A PIN is filled only when it is exactly 6 digits | "560 001" gives 560001; "560001;560002" or "ABC" gives nothing |
| LOC-7 | Refusal, no position and a slow position each give their own plain message and leave the form usable | Denied: how to allow it or type instead. Unavailable and timeout (15 seconds, long enough for a phone's GPS): try again or type |
| LOC-8 | A spot outside India is refused without asking the map service | "Use my location works only in India." The service is not called (tested) |
| LOC-9 | A spot the map has no address for gives a message, not a blank fill | "We could not find an address for this spot. Please type your city and PIN code." (404) |
| LOC-10 | When the map service is down, slow, blocked or sends something unexpected, the shopper sees a calm message and the shop keeps working | 503 `LOOKUP_UNAVAILABLE`, "Location lookup is not available right now. Please type your city and PIN code." Nothing else in the shop is affected |
| LOC-11 | Only a signed-in person can ask, and one person cannot flood the service | 401 for a visitor; 10 lookups a minute for each person (429 after); the adapter keeps to one call a second for the whole shop and refuses to queue more than 5 |
| LOC-12 | The location is personal data and is handled as such | Sent only after the press, in a POST body (never a web address), rounded to 4 decimals (about 11 metres) on the server, never stored, never in a log, error report or analytics event, and never added to the saved address as coordinates |
| LOC-13 | The privacy page says what happens, and the credit is shown | Privacy names the lookup, who receives the rounded spot and that nothing is kept. The form's hint credits OpenStreetMap contributors |
| LOC-14 | Only our own pages may ask the browser for the location | Every page carries `Permissions-Policy: geolocation=(self)` |
| LOC-15 | The map service can be replaced without touching business rules | A second adapter is a new folder and one line in the choice; both pass one contract suite; the fake serves all other tests |
| LOC-16 | Usable with a keyboard and a screen reader, and on a phone | The button is reachable in order and 44px tall; the result and errors are announced (`role="status"`, polite); no colour alone carries the meaning |

## Non-functional requirements

- **Security and privacy:** see LOC-11 to LOC-14. The server calls one fixed host with numbers only, so a caller cannot steer it elsewhere. The answer from the map service is checked with a schema before use (`docs/RULES.md` §6) and only three small text fields leave the adapter. The fake provider is refused in production, like the fake payment.
- **Performance:** one extra request only on a press. The map service gets 5 seconds, then we give up. Repeated spots within the same 11 metres are answered from a small in-memory cache for 24 hours (the Nominatim policy asks for caching); it holds no person, only rounded spot to city, state and PIN.
- **Accessibility and responsiveness:** LOC-16. The message sits under the button inside the form column, wraps on a phone.
- **SEO:** none; private pages.
- **Maintainability and portability:** a port in `platform/geocoding/` shaped like payments and storage; no vendor name or field crosses it; the browser feature is wrapped in one small file so tests replace it.

## Edge cases and failures

- **Pressed twice quickly:** the button is disabled while working, so there is one request.
- **Permission refused for good:** the browser answers "denied" at once; the message says it can be allowed in the browser's site settings, or the form can be typed.
- **Phone with location switched off, or indoors with no signal:** "unavailable" or "timeout", same recovery.
- **Page left or form closed while waiting:** the answer is dropped (no state set after the form is gone).
- **Edited form:** pressing the button replaces City, State and PIN with the new answer. This is what the press asks for, and the message says so.
- **A place with no PIN, or with a PIN the map has wrong:** the person is told to check; the form still validates the PIN by shape only. We cannot verify it, and say so.
- **Several shoppers at once:** the adapter spaces calls one second apart; more than 5 waiting get "not available right now".
- **Map service blocks us, changes its answer or is down:** 503 with the calm message; the error is reported without the spot; typing still works.
- **Fake coordinates sent to our API directly:** the shape is checked (numbers in range), the spot must be inside India's rough box, and rate limits apply. The answer is only text that goes into a form the person must still save.
- **Lost connection:** the web request fails with the usual "could not reach the shop" message.

## Data and API changes

No stored data changes. Nothing is added to `addresses`, and no collection is added.

- `POST /api/v1/addresses/locate`, signed in (S), body `{ lat, lng }` numbers. 200 `{ data: { city, state, pin } }` where each is text or `null` (at least one is text). Errors: 400 `VALIDATION_ERROR` (not numbers, out of range, outside India); 401; 404 `NOT_FOUND` (no address there); 429 `RATE_LIMITED`; 503 `LOOKUP_UNAVAILABLE`.
- A new error code `LOOKUP_UNAVAILABLE` (503) in `packages/shared` and `docs/API.md` §1.
- A new setting `GEOCODING_PROVIDER` (`nominatim`, or `fake` outside production), default `nominatim`, in `.env.example`.
- `packages/shared`: `locateAddressBody`, `LocatedAddress`, `INDIA_BOUNDS`, and `matchIndianState(name)`.

## Third-party dependencies

- **No new package.** The adapter uses Node's built-in `fetch`; the browser feature is the standard Geolocation API.
- **Service:** OpenStreetMap Nominatim public server, behind the `Geocoder` port (`platform/geocoding/`). Replace by adding `providers/<name>/` that passes `geocoder.contract.ts`, and naming it in `geocoder.choice.ts`. Free, no account. Its policy limits it to light use: **before real sales** move to a keyed service or a self-hosted Nominatim (Build plan, "Before real sales").

## Tasks

- [x] **T1 Shared.** `locateAddressBody`, `INDIA_BOUNDS`, `LocatedAddress`, `matchIndianState` with tests; `LOOKUP_UNAVAILABLE`.
- [x] **T2 Port and adapters.** `Geocoder` port, contract suite, memory fake, Nominatim adapter (schema check, spacing, timeout, cache), choice by setting, `.env.example`, settings test.
- [x] **T3 API.** `locate` in the addresses service, controller and route with its limiter; wired in `composition-buying.ts`; tests (success, partial, none, outside India without a call, vendor down, visitor, limit, nothing logged).
- [x] **T4 Web.** Browser location wrapper, request, the button component with messages, wired into the form; unit tests.
- [x] **T5 Header.** `Permissions-Policy` in `next.config.ts` with a test.
- [x] **T6 End to end.** Granted, denied, outside India, partial; in the addresses page and in checkout; accessibility sweep still clean.
- [x] **T7 Documents.** PRD (ADDR-2), SCREENS, API, ARCHITECTURE, SECURITY, DATA-MODEL note, OPERATIONS, SETUP, TEST-PLAN, privacy page, Build plan, `DECISIONS.md`.
- [x] **T8 Verify.** Prettier, ESLint, TypeScript, dependency-cruiser, Knip, all unit tests, the whole end-to-end suite, `bun audit`.

## Open questions

| ID | Question | Taken |
| --- | --- | --- |
| Q61 | Who turns the spot into an address: our API behind a port, or the browser calling a map service directly | Our API behind a port. It keeps the browser talking only to its own address, lets us limit, cache and validate, and makes the service replaceable (`docs/RULES.md` §5) |
| Q62 | Which service for version 1 | OpenStreetMap Nominatim public server: free, no account, fine for a demo shop. Move to a keyed or self-hosted service before real sales |
| Q63 | Fill State as well as City and PIN, and refuse places outside India | Yes to both. A city with a blank State would not save, and the shop delivers in India only |
| Q64 | How the location is treated | Sent only after the press, in a POST body, rounded to about 11 metres, never stored or logged, stated on the privacy page |
