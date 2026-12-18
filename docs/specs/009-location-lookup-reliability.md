# 009. Use my location: make it work on the live site

Status: built (Q134 confirmed 2026-12-18: LocationIQ; waiting for the owner's key and a live try)

## Problem

On the live site (play-peak.onrender.com) the "Use my location" button in the address form does not fill the address. Spec 002 built it as: browser position, then our API, then the free public OpenStreetMap geocoder (Nominatim), which answers with city, state and PIN code. The code and the live site's `Permissions-Policy: geolocation=(self)` header are correct, and the public service answers well from a laptop (8 of 8 Indian test spots returned a 6-digit PIN, 2026-12-18). So the failure is between our server on Render and that service, and **today it cannot be seen**: when the service fails, `address-location.ts` turns every reason into one calm message and logs only the request line, never why (a 403, a 429 or a timeout all look the same).

## Goal

The button fills City, State and PIN code on the live site, reliably, and when it does not, the reason (provider name and status, never a position) is in the logs. Done when: on the owner's phone and laptop the button fills a real address in India on the live site; an outage of one provider falls through to the next; and the log says which provider failed and with what status.

## Users

Shopper (address form on the addresses page and at checkout). The owner reads the logs.

## Scope

**In:** the reason in the log; a keyed provider adapter; a list of providers tried in order; attribution; the documents.

**Out:** typing-ahead address search, maps, saving locations, places outside India (all as in spec 002); filling the street line.

## Research (2026-12-18)

| Finding | Source |
| --- | --- |
| The public Nominatim server allows at most 1 request a second for the whole application, needs a custom User-Agent or Referer that names the app, expects caching, may block abusers and may withdraw access ("heavy use" can change). It offers no uptime promise and the policy points heavy users to a commercial provider or their own server. I found no rule that blocks cloud hosts as a class, so a block on Render's shared addresses is possible but unproven | [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) |
| LocationIQ: free plan 5,000 requests a day, 2 a second, 60 a minute; "limited commercial use"; needs a key; its answers use the Nominatim format, so our existing parser can be reused. Attribution wording to confirm on their terms page | [LocationIQ pricing](https://web.locationiq.com/pricing), [reverse geocoding](https://locationiq.com/reverse-geocoding) |
| Geoapify: free plan 3,000 requests a day (about 90,000 a month), allowed in production if the limits and a "Powered by Geoapify" link are kept; a different answer format, so a new parser | [Geoapify pricing](https://geoapify.com/pricing), [reverse geocoding](https://geoapify.com/reverse-geocoding-api) |
| BigDataCloud's free reverse geocoder returns a postcode but may be called **only from the browser** with the device's own position; calling it from a server can get the address banned. Our design has the browser call only our own address, so it does not fit. Its server-side API has 50,000 free queries a month with a key | [BigDataCloud fair use](https://www.bigdatacloud.com/support/fair-use-policy-for-free-client-side-reverse-geocoding-api) |
| India PIN lookup by number (`api.postalpincode.in`) is an unofficial free service with no published terms or uptime; the others found are keyed or forbid commercial use on the free plan. Not safe to depend on | search results, 2026-12-18 |
| Where the answer is wrong: street-level answers can name the nearest locality, not the city (a Patna spot answered "Danapur", a Kochi spot "Kalamassery"). State and PIN were right in all 8 spots | live calls, 2026-12-18 |

## Options

| Option | Effort | Reliability | Cost | Verdict |
| --- | --- | --- | --- | --- |
| A. Keep public Nominatim, only add the log line | Small | Unknown until the log shows why it fails | Free | Do this part in every case |
| B. Add LocationIQ (keyed, free), tried first; Nominatim second | Small: a new adapter folder, parser reused | Good: a limit that is ours alone, a dashboard, and a fallback | Free to 5,000 a day | **Recommended** |
| C. Geoapify instead of LocationIQ | Medium: new parser | Good | Free to 3,000 a day | Choose only if LocationIQ's terms do not suit |
| D. Google Geocoding | Small | Best India PIN coverage | Needs a billing card | Later, only if B misses too many PINs |
| E. Type the PIN, fill city and state from an India Post dataset | Medium | Excellent, no outside call | Free | A good extra later; it does not replace the button |

## Functional requirements

| ID | Requirement | Accepted when |
| --- | --- | --- |
| LOC-10 | When a lookup fails, the log gets one line with the provider's name and the reason (status code or "timeout"), and no position, key or address | A test fails a fake provider with status 403 and reads the log line; a second test checks that coordinates and the key are not in it |
| LOC-11 | A `locationiq` provider exists beside `nominatim`, uses the same parser, and reads its key from `LOCATIONIQ_API_KEY` | The shared geocoder contract suite passes for both |
| LOC-12 | `GEOCODING_PROVIDERS` lists the providers in the order they are tried (default `nominatim`, so nothing changes until the key is set); a provider that cannot answer hands over to the next | A test with the first failing and the second answering returns the second's answer; with both failing the shopper sees the existing calm message |
| LOC-13 | The key is a secret: never logged, never in an error, never sent to the browser | A test reads the log and the error text |
| LOC-14 | The note under the button credits the map data and the lookup service as their terms ask | The page shows both links; the Privacy page names the provider |
| LOC-15 | The settings list in `.env.example`, OPERATIONS and SETUP match the new names | `settings.test.ts` passes (it checks that `.env.example` lists exactly the settings) |
| LOC-16 | The city is the town or city, not a suburb, where the answer has one | Decided after the owner tries it (open question) |

## Non-functional requirements

- Security and privacy: positions are still not saved or logged (spec 002). The new provider receives the same two numbers and nothing else. The Privacy page lists it.
- Performance: the 5 second limit per provider stays; the whole lookup is under 12 seconds with one fallback.
- Accessibility and responsiveness, SEO: unchanged.
- Maintainability and portability: one adapter folder per provider, as before; no new package (plain `fetch`).

## Edge cases and failures

Key missing or wrong: that provider answers 401, the log says so, the next provider is tried. Daily limit reached (429): same. Both down: the shopper sees "Location lookup isn't available right now" and types the address. Two shoppers press at once: the one-a-second spacing for the public server stays.

## Data and API changes

None to the API shape. Two new settings: `GEOCODING_PROVIDERS`, `LOCATIONIQ_API_KEY`. `GEOCODING_PROVIDER` (singular) is replaced, not kept: it was never set on the live site, and an old line left in someone's file is simply ignored.

## Third-party dependencies

LocationIQ (service, keyed, free plan). No package. To replace it: add a folder next to it and put its name in `GEOCODING_PROVIDERS`.

## Tasks

1. Log the reason (LOC-10). Branch `fix/location-lookup`.
2. Provider list and fallback (LOC-12), then the LocationIQ adapter (LOC-11, LOC-13).
3. Attribution, Privacy page, documents (LOC-14, LOC-15).
4. Owner: make a free LocationIQ key, add `LOCATIONIQ_API_KEY` and `GEOCODING_PROVIDERS=locationiq,nominatim` in Render, deploy, press the button on phone and laptop.

## Open questions

- ~~LocationIQ or Geoapify (Q134)?~~ LocationIQ, confirmed.
- Should the city be the nearest town rather than the nearest locality (LOC-16)? Decide after you try it.
