# Play Peak

Online toy and board game store. Planning and design stage: no application code yet.

## Read before working

| File | Decides |
| --- | --- |
| `PRD.md` | What the product does. Wins over the others on this |
| `RULES.md` | Standards every change must meet: spec first, size limits, layers, vendor adapters. Read before any change |
| `ARCHITECTURE.md` | How code is structured. Read before writing or reviewing code |
| `DESIGN.md` | Tokens and design patterns. Read before any visual or UI work |
| `Build plan.md` | What to do next |
| `SETUP.md` | Accounts, tools and where each setting comes from |
| `DECISIONS.md` | Why things are the way they are |

## Rules

- Every change follows `RULES.md`. No feature code without an agreed spec; new features start from `specs/_TEMPLATE.md`.
- Follow `ARCHITECTURE.md` and `DESIGN.md`. If a task needs something they forbid or do not cover, say so and agree the change before building it, then update the document.
- Add an entry to `DECISIONS.md` for every decision, new idea or project file change.
- When reviewing, flag code that does not match these documents.

## Working flow

Work one phase, and one document or feature, at a time.

1. Read the files above that the task touches.
2. Draft. Check facts about vendors and limits against current documentation.
3. Raise open points as numbered questions in `DECISIONS.md`, each with a recommendation.
4. When the user decides, mark it Confirmed and update **every** file it affects.
5. When a phase is done, commit it locally, then start the next phase without asking (standing instruction from the user, 2026-12-15, until they say stop). Never push without being asked.
6. Stop at once when the user says stop. Ask only when blocked, for example by a step that needs the user's own accounts or `.env` values.

