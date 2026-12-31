# Agent guide

A startup web app built to be changed by agents. Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4, shadcn/ui, next-intl, Drizzle on Neon Postgres, Zod, Better Auth, Vitest with PGlite, Playwright.

## Start here

1. Read `knowledge/` (product, audience, brand, glossary) before product or copy work, and `DESIGN.md` before UI work.
2. Read `features.json`. It maps each feature to its folders and routes.
3. For small batches follow `.claude/skills/merge-gate/SKILL.md`. Open at most three `batch/v2/*` PRs against `integration/v2` for human review with targeted checks. Promote via fresh PRs into `dev` then `main`.
4. Outside integration feature work, `pnpm check` (typecheck, lint, format:check, unit tests) must pass before you finish. The Stop hook enforces it.

## Skills

Skills live in `.claude/skills/` (also at `.agents/skills/`). Use the matching one:

| Skill               | Use it to                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `setup`             | Set up a new project from this template, or resume one (`SETUP.md`).                         |
| `infra`             | Change infrastructure through Terraform or the service scripts. You plan; the human applies. |
| `merge-gate`        | Decide whether a PR may merge, answer Greptile, and merge it.                                |
| `verify-deployment` | Verify a Preview or production deploy and hand the human the production deploy command.      |
| `ops-triage`        | Turn production alerts into deduplicated issues and, when the fix is clear, a fix PR.        |

## Layout

```
src/app/              routes only, thin: pages, route handlers, layout
src/features/<name>/  schema.ts (zod + types), service.ts (pure logic),
                      actions.ts ("use server"), queries.ts (server reads),
                      components/, hooks/ (use-*.ts)
src/ports/            interfaces for every external service (Email, Billing, Storage, ...)
src/adapters/         implementations of ports. Vendor SDKs live only here.
src/deps.ts           composition root: picks adapters from env, getDeps(), action(), authedAction()
src/db/               schema.ts barrel, schema/*.ts tables, client.ts (type Db)
src/lib/              pure helpers: result, env, action, log, cn
src/components/ui/    shadcn components. Add with pnpm dlx shadcn@4.22.1 add <name>
messages/             all copy, one <locale>.json per locale
drizzle/              generated migrations. Change src/db/schema, run pnpm db:generate
tests/                architecture, lint-boundary, guard and cron tests, PGlite helper
e2e/                  Playwright specs. smoke.spec.ts is read-only and also runs against deployments
```

## Dependency rule

- service.ts is pure: deps in, data out. It never imports deps.ts, adapters, next, react or a vendor SDK.
- Only deps.ts wires adapters. Only actions.ts and queries.ts call getDeps().
- Vendor SDKs (Stripe, Better Auth, Resend, PostHog, Sentry, Neon, pg, web-push, aws4fetch, Vercel Blob) only in src/adapters/ or src/db/client.ts.
- Routes import a feature's actions, queries, schema, components or hooks. Never its service.
- A feature never imports another feature. Lift shared code to lib/ or ports/.
- components/ and hooks/ never import deps.ts, db/ or lib/env.
- Lint enforces all of this. Do not weaken eslint.config.mjs; tests/boundaries.test.ts pins it.

## Services

Every external service sits behind a port, and src/deps.ts picks its adapter from env. With keys missing the app still runs: email is logged, billing is disabled, storage is in memory, the LLM is fake, analytics and error tracking are off, crons run unmonitored. `GET /api/health` reports which adapter backs each port. `src/lib/env.ts` validates every variable with Zod; `.env.example` documents each one.

To add a service: a port in src/ports, an adapter plus a fallback in src/adapters, the keys in src/lib/env.ts and .env.example, the choice in src/deps.ts, and a unit test for the adapter with a fake `fetch` or SDK. The standards audit checks that `.env.example` covers the schema.

## Add a feature

1. Create `src/features/<name>/` with schema.ts and service.ts.
2. Add an entry to `features.json` (purpose, routes, paths). tests/architecture.test.ts fails until it matches the folders and routes.
3. Wire actions with `action(schema, fn)` or, behind sign-in, `authedAction(schema, fn)` from `@/deps`. Services return `Result`.
4. Scope every query on user data by the user id in its WHERE clause, so another user's id reads as missing.
5. Test service.ts with `createTestDb()` from tests/pglite-db.ts. Add one e2e spec for the main flow.

## Conventions

- Keep rendering and simple JSX lists in components. Put related interaction state, derived view data and handlers in a feature hook under `hooks/use-*.ts`. Keep business calculations in pure functions and call them from the hook. Extract a row component when each item has its own controls or conditional layout. Simple local UI state can stay in the component.
- No copy in src/. Put it in messages/<locale>.json and read it with useTranslations or getTranslations. Lint bans JSX string literals.
- Errors carry an `ErrorKey` (the Errors namespace), not text. Schemas use `"key" satisfies ErrorKey`; the UI translates.
- Build UI from src/components/ui and the tokens in src/app/globals.css (`bg-primary`, `text-title`, `min-h-tap`). Never raw colours or pixel sizes. DESIGN.md says what each token means.
- A migration keeps the running code working: add a column nullable or with a DEFAULT, never `SET NOT NULL`. tests/migration-compat.test.ts enforces this.
- Comments only for a non-obvious why.
- Logs carry ids, never emails, tokens or keys. `logError` strips Drizzle params.

## Security

- An email a visitor can trigger (magic link, waitlist confirmation) goes through `deps.allowEmail` first: 5 per address and 20 per client IP per hour (`src/lib/rate-limit.ts`). Over the limit the action answers as usual, sends nothing and logs a warning. A new email a visitor can trigger calls it too.
- Better Auth's `/sign-in/magic-link` route is disabled, because its server API skips the limit above. Request links only through `signInWithEmailAction`.
- The client IP comes from `x-real-ip`, then the first `x-forwarded-for` entry. Vercel sets both. Self-hosted, the reverse proxy must set `x-real-ip` to the client address and overwrite any `x-real-ip` and `x-forwarded-for` the client sent. Without that, every visitor shares the proxy's IP budget, or a client picks its own IP.

## Analytics

Events and their props live in `src/lib/analytics-events.ts` as strict Zod schemas. Add an event there first. Server: `deps.analytics.capture(userId, event, props)`. Client: `useAnalytics().track(event, props)`. The distinct id is a user or row id, never an email. The browser client is cookieless (memory persistence), so it needs no consent banner; turning persistence on needs a consent flow first.

## Git and review

- main changes only through PRs. Protect main on GitHub: require a PR and the `check`, `e2e` and `deploy` checks. The `infra` skill's GitHub module sets this; the lefthook pre-push hook and the Claude Code bash guard also refuse pushes to main.
- Never use `--no-verify`. Fix the failing hook instead.
- Greptile reviews every PR in advisory mode. Answer every Greptile comment before merging: fix it, or reply in the thread with why not. See the `merge-gate` skill.
- Outside `integration/v2`, merge only after `gh pr checks` shows `check`, `e2e` and `deploy` passing on the PR head.

## Databases

- Local commands (`pnpm dev`, `db:*`) refuse any database off this machine unless `DEV_DATABASE_HOST` names it. Use `pnpm db:local` for Docker Postgres.
- `ALLOW_PRODUCTION_DB=1` bypasses the guard. Only the human sets it. Agents never do; the bash guard blocks it.
- A script that opens a database gets its URL from `loadGuardedDatabaseUrl()` or checks it with `assertDatabaseAllowed()` in scripts/database-guard.ts. tests/database-guard.test.ts fails on one that does neither.
- Each preview PR gets its own Neon branch `pr-<n>`, migrated by CI and deleted when the PR closes. Production is the Neon `main` branch, migrated only by the Deploy workflow.

## Deploys and infrastructure

- CI deploys a Vercel Preview for every PR except those into `integration/v2`. Production deploys only when the human runs the Deploy workflow on main. See the `verify-deployment` skill.
- Agents never apply infrastructure changes. Run `terraform plan` and hand the plan to the human; the bash guard blocks `terraform apply`. See the `infra` skill.
- Never print, copy or commit keys. Keys live in `.env.local` (gitignored), GitHub secrets and Vercel env. `scripts/audit-standards.sh` scans for committed secrets in CI.

## Checks

| Command                | What it runs                                                                  |
| ---------------------- | ----------------------------------------------------------------------------- |
| `pnpm check`           | typecheck, lint, format:check, unit tests                                     |
| `pnpm audit:standards` | the repo standards this file describes (skills, hooks, env docs, secrets, CI) |
| `pnpm e2e`             | builds and runs Playwright against `DATABASE_URL` (local Docker Postgres)     |
| `pnpm ci:local`        | the CI check and e2e jobs on this machine, when GitHub Actions cannot run     |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
