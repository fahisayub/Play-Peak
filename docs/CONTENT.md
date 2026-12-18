# Play Peak content

**Status: confirmed, 2026-12-15.** Build plan step 0.2. `docs/PRD.md` wins on behaviour, `docs/DESIGN.md` §9 on voice. Messages for errors and empty screens are in `docs/SCREENS.md`.

Text in `[square brackets]` is missing information that you need to supply.

## 1. Shown on every page

- **Demo line (footer, and above "Pay"):** This is a demo shop. Nothing is charged or shipped.
- **Makers' line (footer):** Product names and pictures belong to their makers.
- **Consent banner:** We'd like to use Google Analytics and Microsoft Clarity to see how the shop is used. The shop works either way. Buttons: **Accept**, **Decline**. Link: Privacy.

## 2. Home

- **Heading:** Who's playing?
- **Line under it:** Pick an age and a number of players. We'll show what fits.
- **Age tiles:** Base Camp, 3+ / Trail, 5+ / Ridge, 8+ / Summit, 12+
- **Players:** 1 / 2 / 3 to 4 / 5 or more
- **Button:** Show games
- **Tagline:** Every age has a new peak.

**How it works**
1. **Pick the age.** We only show things the maker says are right for it, or for younger children.
2. **Pick the players.** Solo, a pair or the whole family.
3. **Check before you buy.** Play time and price are on every card. Small-parts notes are on the product page.

**Newest** (heading above the newest products)

## 3. Categories

| Name | Address | Description |
| --- | --- | --- |
| Board and card games | `/category/board-games` | Games for the table, from first matching games to long family evenings. |
| Puzzles | `/category/puzzles` | Jigsaws and picture puzzles, from a few big pieces to hundreds of small ones. |
| Building and science | `/category/building-science` | Kits to build, test and take apart, with something to show at the end. |
| Art and pretend play | `/category/art-pretend-play` | Things to make, draw and act out. |

**Product list description:** Every toy, puzzle and game in the shop. Narrow it by age, players, category or price.

## 4. About

**About Play Peak**

It is hard to tell from a box whether a game suits your child, your family and the time you have. Play Peak puts those answers first: the age on the box, how many can play, how long it takes and whether there are small parts.

We group things into four stages, like a climb: Base Camp from 3, Trail from 5, Ridge from 8 and Summit from 12. If a maker says 6+, we file it under Ridge. We would rather be careful than early.

This is a demo shop. Nothing is charged or shipped.

## 5. Privacy

*Draft. Have a professional check it before real sales.*

**Who we are:** [business name and address].

**What we keep**

| What | Why | When you close your account |
| --- | --- | --- |
| Name, email, password (stored scrambled) | To sign you in | Removed |
| Addresses and phone numbers | Delivery | Removed |
| Cart | Shopping | Removed |
| Orders and payment records, with the address used | A record of the sale | Kept |
| Reviews you write (stars, words, first name). Published ones are public | To help other parents | Removed |
| Published review text and stars, without your name, sent to Google's Gemini service | To write the "Customers say" summary, which says it is AI-generated | Not kept by us; the summary goes when too few reviews remain |

We never ask for your child's name or birthday, and we never receive card details.

**Paying**
Payments are taken by Razorpay, in a window of theirs. To save you typing, we pass Razorpay the name and phone number from your address, your email, and the amount. Your card, UPI and bank details go to Razorpay and never reach us. We keep only whether the payment worked, how you paid (for example UPI or card), the amount and Razorpay's reference for it, so we can show your order and return your money if an order is cancelled.

**Analytics, only if you accept**
Google Analytics counts visits and shopping steps. Microsoft Clarity records clicks and scrolling on shopping pages, including the filters chosen. Neither gets your name, email, phone or address from us. Clarity is off on sign-in, checkout, account and order pages. To change your choice, use "Cookie settings" at the bottom of any page.

**Error reports**
If something breaks, a report goes to Sentry without your name, email or address.

**Your rights:** ask to see, correct or erase your information at [contact email]. We answer within [number] days.

## 6. Terms

*Draft. Have a professional check it before real sales.*

- This is a demo shop. Orders are not charged, shipped or binding.
- Accounts are for adults aged 18 or over.
- Prices are in Indian rupees. The price at the moment you order is the one recorded.
- You can cancel an order while it is still "Placed".
- You can review something once it has been delivered to you. We check reviews before they appear. We never change your words, and never refuse a review for a low rating. We do refuse abuse, personal details, adverts and reviews about something else.
- Product names, pictures and marks belong to their owners. Play Peak is not affiliated with or approved by them.
- Always follow the age advice and warnings on the box. An adult should check toys before use.

## 7. Shipping and returns

This version of Play Peak ships nothing, so there is nothing to return. Shipping charges, delivery times and returns will be set out here before real sales.

## 8. Contact

**Questions?** Write to [contact email]. We reply within [number] days.

**Complaints:** [name of grievance officer], [email].

## 9. Writing product entries

- **Name:** the maker's name for it, without sales words.
- **Description:** our own words, from the maker's facts. Two or three sentences: what you do, what is in the box, who it suits. No "best", "amazing" or claims we cannot check.
- **Image alt text:** the product name, then what the picture shows, such as "River Race, box and board".
- **Age:** the number on the box. Never lower.

**Image list.** `seed/products.json` lists every picture with its file, alt text, size and source address. Format, size and alt-text rules are in `docs/QUALITY.md` and `docs/DESIGN.md` §8. The pictures belong to their makers (`docs/product-spec.md`); get permission or use our own before real sales.

## 10. Reviews

- **Heading:** Reviews
- **None yet:** No reviews yet.
- **Form:** Your rating / Title (optional) / Your review (optional)
- **Under the form:** Shown with your first name. Please leave out your child's name and any contact details.
- **Button:** Send review
- **After sending:** Thanks. Your review will appear once we've checked it.
- **States:** Waiting to be checked / Published / Not published. You can edit it and send it again.
- **Not delivered yet:** You can review this once it has been delivered to you.
