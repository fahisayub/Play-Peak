# Engineering approach: research and recommendation

Date: 2026-12-14. The binding rules that come out of this are in `docs/RULES.md`.

## What you asked for

Spec-driven development, maintainability (small files, code people can follow), extensibility (a second payment provider running alongside the first), replaceable third-party packages, clear layers and modules, from the first day.

## Recommendation in short

1. **Write a spec before code.** Borrow the Spec Kit workflow, without installing the tool.
2. **Put every vendor behind our own interface** (ports and adapters), with one folder per vendor.
3. **Add a repository layer** so business rules never touch Mongoose.
4. **Design checkout for delayed payment confirmation now**, although version 1 only fakes payment.
5. **Let tools enforce the rules** in CI, because written rules alone drift.

## 1. Spec-driven development

GitHub's Spec Kit describes a flow of constitution, specify, clarify, plan, tasks, analyse, implement, each leaving a markdown file ([DEV Community](https://dev.to/petersaktor/github-spec-kit-from-vibe-coding-to-spec-driven-development-1pgd), [DeepWiki](https://deepwiki.com/github/spec-kit/5-spec-driven-development-workflow)). Commentators advise against the full flow for small bugs.

We already have most of it:

| Spec Kit stage | Our file |
| --- | --- |
| Constitution (standing principles) | `docs/RULES.md`, `CLAUDE.md` |
| Specify and clarify | `docs/PRD.md`, Phase 0 documents, `docs/specs/` |
| Plan | `docs/ARCHITECTURE.md`, `docs/DESIGN.md` |
| Tasks | `Build plan.md` |

Installing the tool would add a second set of the same files. New work gets one spec from `docs/specs/_TEMPLATE.md`.

## 2. Replaceable vendors

A **port** is an interface we own, written in our words. An **adapter** is the one folder that translates it to a vendor. Business code sees only the port, so changing vendor means writing one adapter.

| Capability | Today | Possible later | Behind a port |
| --- | --- | --- | --- |
| Payment | Fake | Razorpay, Stripe | Yes, several at once |
| Image storage | Cloudflare R2 | S3, others | Yes |
| Database access | Mongoose | Another store | Yes, repositories |
| Sign-in | Better Auth | Another library or service | Yes |
| Logging, error tracking, analytics | pino, Sentry, Google Analytics, Clarity | Others | Yes |
| Email, SMS | Not in version 1 | Any | When added |
| Next.js, Express, React, Zod | | | **No** |

Frameworks are not wrapped. Hiding them costs a great deal and still would not make them swappable.

**Limits, so you aren't surprised**
- A repository layer keeps a database change to one layer. It does not make it free: repositories are rewritten and data is migrated.
- Changing sign-in library also means moving stored users and password hashes.
- Some writers argue repositories over an ORM are needless for simple apps ([You might not need the repository pattern](https://dev.to/jayfreestone/you-might-not-need-the-repository-pattern-46b)), and that ports and adapters have a real setup cost ([trade-offs](https://dev.to/elpic/hexagonal-architecture-in-the-real-world-trade-offs-pitfalls-and-when-not-to-use-it-4a2p)). I recommend them anyway because you want portability and testable rules.

## 3. Payments

**Findings**
- Razorpay signs webhooks with HMAC-SHA256 over the raw body, delivers events at least once, identifies them with `x-razorpay-event-id`, and does not guarantee order ([Razorpay docs](https://razorpay.com/docs/webhooks/validate-test.md), [best practices](https://razorpay.com/docs/webhooks/best-practices.md)).
- Several sources say Stripe accepts new Indian businesses by invitation only ([summary](https://www.lilachbullock.com/stripe-in-india/), [guide](https://incandout.com/from/india/stripe/)). These are third-party pages: confirm with Stripe before planning on it. A client outside India would use an account in their own country.

**What it means for the design**
- Checkout creates a **payment record** first. One function, `completeCheckout`, creates the order, whether success arrives immediately or by webhook.
- That function is safe to run twice. If stock ran out while the shopper was paying, it refunds instead of creating an order.
- Each provider has an adapter in the API and a small payment panel in the web app. Adding one does not edit the others or the order rules.
- Every stored amount carries its currency.

**What a second country needs beyond payment:** prices per currency, tax, address formats (version 1 expects a 6-digit PIN) and legal pages. A new payment adapter does not cover these.

## 4. Maintainability

Size limits, one job per file, modules that expose one public entry, no circular imports, and an explicit check before adding any package. ESLint covers size and complexity. [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) or [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries) covers who may import what. The numbers in `docs/RULES.md` are my proposal, not an industry standard.

## Cost

More files per feature, and a checkout with one more record and a webhook route. I expect this to pay off at the second provider. I have not measured it.
