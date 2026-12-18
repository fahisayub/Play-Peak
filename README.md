# Play Peak

An online toy and board game store. Parents shop by their child's age and the number of players. *Every age has a new peak.*

This is a demo shop: nothing is charged or shipped. The repository is public, so it never holds secrets or personal details (`docs/RULES.md` section 8).

## Where to read

| File | What it decides |
| --- | --- |
| `docs/PRD.md` | What the product does |
| `docs/RULES.md` | Standards every change must meet |
| `docs/ARCHITECTURE.md` | How the code is structured |
| `docs/DESIGN.md`, `docs/SCREENS.md` | Tokens, patterns and every screen |
| `Build plan.md` | What is done and what is next |
| `docs/SETUP.md` | Accounts, tools and where each setting comes from |
| `DECISIONS.md` | Why things are the way they are |

## Run it on your machine

You need Bun 1.3 or newer, Node 22 or newer, and Docker (for a local MongoDB replica set). `docs/SETUP.md` explains each step.

```bash
bun install
cp .env.example .env        # then fill in the values; development secrets can be any long random text
docker run -d --name playpeak-mongo -p 27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec playpeak-mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
bun run role:set -- <email> <admin|manager|shopper>   # make or remove a team member (the person signs up first)
bun run seed                # admin, a demo shopper, 4 categories, 33 products, their pictures and 93 demo reviews (--no-reviews to skip)
bun run dev                 # web on http://localhost:3000, API on http://localhost:4000
```

With the `S3_*` settings left empty, product pictures are kept on local disk in development (`apps/api/.data/images`). In production they must be set.

## Free hosting sleeps

On Render's free plan the shop goes to sleep after 15 minutes without a visitor and takes about a minute to wake. The first page after a quiet spell is slow; signed-in pages say so after a few seconds. This is a limit of the free plan, not a fault (`docs/OPERATIONS.md` section 4). `render.yaml` describes the one service.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Runs the web app and the API together |
| `bun run check` | Lint, types, boundaries, unused code and tests in one go |
| `bun run format:check` / `bun run format` | Prettier |
| `bun run lint` | ESLint, including the size and complexity limits |
| `bun run deps` | dependency-cruiser: layers, module entries, cycles, vendor imports |
| `bun run unused` | Knip: unused files, exports and packages |
| `bun run typecheck` | TypeScript, strict |
| `bun run test` | Vitest in every workspace (the API tests start an in-memory MongoDB replica set) |
| `bun run build` | Builds the API bundle and the Next.js app |
| `bun run start` | Starts the API and the web app together from a build (what the live service runs; spec 008) |
| `bun run seed` | Fills the database; safe to run again. `--force` is needed against production |
| `bun run e2e` | Browser tests (Playwright, your installed Chrome) against their own database `playpeak_e2e` and their own ports; needs the local MongoDB container and the seed pictures |
| `bun run --cwd apps/api backup` / `restore -- latest` | Encrypted database backup to the private bucket, and restore into an **empty** database (`docs/OPERATIONS.md` section 5) |

## Layout

```
apps/web         Next.js 16, React 19, Tailwind 4
apps/api         Express 5, Mongoose, Better Auth
apps/e2e         Playwright browser tests
packages/shared  Zod schemas, constants, money and date helpers (used by both apps)
packages/config  Shared TypeScript settings
seed/            The product list (images are not committed)
docs/            The design and planning documents (PRD, RULES, ARCHITECTURE, DESIGN, SETUP and the rest)
docs/specs/      One spec per feature, started from _TEMPLATE.md
```

In the repository root only four documents stay: this README, `CLAUDE.md` (instructions for Claude Code), `DECISIONS.md` (why things are the way they are) and `Build plan.md` (what to do next). Everything else that describes the product, the rules or the design is in `docs/`.

## Working rules

- Branches are short-lived. Changes reach `main` through a pull request that passes CI.
- No feature code without an agreed spec (`docs/specs/_TEMPLATE.md`).
- A git hook runs a secret scan, Prettier and ESLint before each commit. It is installed by `bun install`.
- Commits use the GitHub no-reply address. Never commit `.env`.
