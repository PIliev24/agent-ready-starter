---
name: verify-deployment
description: Verifies a Vercel Preview or production deployment with the health probe, the read-only smoke suite and the runtime logs, and walks the human through a production deploy by the Deploy workflow. Use when asked to deploy, verify a deploy, smoke-test a Preview or production, or check a deployment for errors.
---

# Verify a deployment

## Rules

- Deploy only merged commits to production, and only through `.github/workflows/deploy.yml`. Never run `vercel deploy --prod` or `vercel promote` yourself; the bash guard blocks both.
- A production deploy needs the human's go in their own words. You give them the command; they run it.
- Never run `vercel env pull`, never copy `.env.local`, never print a key. Never set `ALLOW_PRODUCTION_DB`.
- Vercel applies environment variable changes only to new deployments. After a key changes, redeploy.

## Where deploys come from

- Each PR: the `deploy` job in `ci.yml` creates or reuses the Neon branch `pr-<n>`, migrates it, deploys a Preview with that branch as `DATABASE_URL`, runs `pnpm smoke:remote` against it and comments the URL on the PR. Closing the PR deletes the branch.
- Production: only "Run workflow" on `deploy.yml` from `main`, with the input `deploy production`. It migrates the Neon `main` branch, deploys with `vercel deploy --prod`, then runs the smoke suite against `APP_URL`.
- Vercel's Git integration is off (`vercel.json`), so nothing else deploys.

## Verify a Preview

1. Find the URL in the PR comment or the `deploy` job summary.
2. Call the health probe:

   ```bash
   curl -sS <preview-url>/api/health
   ```

   It must say `"ok": true` and `"environment": "preview"`. `adapters` says which services are live, for example `"billing": "stripe"` or `"billing": "disabled"`. A service that should be live but shows its fallback is missing a key in the Vercel Preview environment.

   If Deployment Protection is on, add `-H "x-vercel-protection-bypass: $VERCEL_AUTOMATION_BYPASS_SECRET"`.

3. Run the read-only smoke suite:

   ```bash
   SMOKE_URL=<preview-url> pnpm smoke:remote
   ```

4. Read the runtime logs for errors: `pnpm dlx vercel@65.2.0 logs <preview-url>`.

## Production

1. Get the human's go.
2. List what is about to ship: `git log --oneline <live sha>..origin/main`. The live sha is the `commit` field of `<APP_URL>/api/health`.
3. List new migrations: `git diff --name-only <live sha> origin/main -- drizzle/`. The workflow applies them before the deploy. `tests/migration-compat.test.ts` keeps them expand-only, so the running version keeps working while they apply. Tell the human what they change.
4. Give the human the command. They run it:

   ```bash
   gh workflow run deploy.yml --ref main -f confirm="deploy production"
   ```

5. Watch it: `gh run watch $(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')`.
6. When it finishes, check `<APP_URL>/api/health`: `ok` is true, `environment` is `production` and `commit` is the merged sha. Read the runtime logs for the first minutes.

## Roll back

A bad deploy: the human runs `vercel rollback` or picks the previous deployment in the Vercel dashboard. Migrations are not rolled back; they were expand-only, so the previous version still runs. Then fix forward through a PR.

## Report

The deployment URL and commit sha, the health probe's `ok`, `environment` and `adapters`, the smoke result line, and any runtime errors.
