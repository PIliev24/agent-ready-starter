# agent-ready-starter

A startup web-app template that coding agents can build on safely: Next.js, TypeScript, Tailwind, shadcn/ui, Drizzle on Neon, Better Auth, Stripe, PostHog, Sentry and more, each behind a port so the app runs locally with no keys at all.

## Start a project

Open a coding agent in an empty folder and say:

> Set up a new project from github.com/PIliev24/agent-ready-starter. Read its SETUP.md and follow it.

The agent interviews you, creates the repo, provisions the services and finishes with a green first PR and a production deploy you trigger. [SETUP.md](SETUP.md) is the full procedure.

## Run it locally

```bash
pnpm install
pnpm db:local        # Docker Postgres on 127.0.0.1:5432, migrated
cp .env.example .env.local
pnpm dev
```

Sign-in links print in the dev server log until Resend is configured.

## Learn the codebase

- [AGENTS.md](AGENTS.md): layout, rules and checks, for agents and people.
- [DESIGN.md](DESIGN.md): design tokens.
- [knowledge/](knowledge): product, audience, brand and glossary.
- [features.json](features.json): what each feature owns.

MIT licensed.
