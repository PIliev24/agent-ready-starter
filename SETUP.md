# Set up a new project

This file tells a coding agent how to turn this template into a new, live project. The founder answers questions and runs a few login commands. The agent does the rest, in the same order every time.

## Start

Open an empty folder named after the project, start a coding agent there, and paste this line:

```text
Set up a new project from github.com/PIliev24/agent-ready-starter. Read its SETUP.md and follow it.
```

If you use a fork, put its owner in place of `PIliev24`. To resume in the project folder later, paste the same line or run `/setup`.

## Rules for every step

- Never put a key, token, or password in the chat, in `setup-state.json`, or in a commit. Keys live only in `.env.local`, which git ignores.
- Never print `.env.local` or a key. Move keys with `node .claude/skills/setup/scripts/env.mjs`. It names keys and never shows values.
- The founder runs every login. Give them the command with a leading `!`, such as `! gh auth login`, so it runs in their shell inside the session. If the agent has no `!` support, ask them to run it in their own terminal.
- To get a key from a dashboard, the founder copies it and runs `! pbpaste | node .claude/skills/setup/scripts/env.mjs set KEY_NAME`. On Linux, use `wl-paste` or `xclip -o -selection clipboard` in place of `pbpaste`. When a CLI prints the key, pipe it into `env.mjs set` yourself.
- Ask before you install a tool or create anything that costs money.
- The founder runs the first `terraform apply` and the production deploy. Agents never apply infra changes and never deploy to production.
- Work on the branch `setup/first-pr`. Never push to `main`.
- Between steps, write one short status line. Ask a few questions at a time, not a wall.

## How each step runs

Each step has a done-check. The helper scripts live in `.claude/skills/setup/scripts`, and `bash .claude/skills/setup/scripts/test.sh` tests them.

1. Run the done-check first. If it passes, mark the step `done` and go to the next step.
2. Otherwise mark the step `in_progress` and do its actions. Every action checks what exists before it creates anything, so a repeat is safe.
3. Run the done-check again. Mark the step `done`, or `failed` with a note that says why.

Mark a step with `node .claude/skills/setup/scripts/state.mjs mark <step> <status> [--note "..."] [name=value ...]`. Store names, numbers, and URLs that later steps need as `name=value` outputs. The script refuses anything shaped like a secret.

## Resume

1. If `setup-state.json` exists, run `node .claude/skills/setup/scripts/state.mjs check`, then `node .claude/skills/setup/scripts/state.mjs next`.
2. Start at the step it prints. Steps marked `done` or `skipped` do not run again.
3. If a done-check fails because an earlier result is gone, such as a deleted `.env.local`, mark that earlier step `pending` and resume there.

The state file is a record. The done-checks are the truth.

Before the `repo` step, the folder has no scripts yet. Write `setup-state.json` by hand in the shape of `setup-state.example.json` from the template, with `version`, `template`, and the steps so far. A missing step counts as `pending`.

## Steps

### 1. `prereqs`: tools are installed and GitHub is logged in

Check `git`, `gh` 2.40 or later, Node 22 or later, `pnpm`, and `rg` (ripgrep). Docker is optional. It runs `pnpm db:local`.

1. Run `git --version`, `gh --version`, `node --version`, `pnpm --version`, and `rg --version`.
2. List what is missing or too old, with the install command for each. On macOS that is `brew install <tool>`. For `pnpm`, it is `corepack enable pnpm`.
3. Install only after the founder says yes.
4. If `gh auth status` fails, ask the founder to run `! gh auth login`.

Done-check: every command prints a version, the Node major version is 22 or higher, and `gh auth status` exits 0.

### 2. `interview`: the founder confirmed the answers

Ask in this order. Offer a default when you can.

1. Project name, a lowercase slug, and the GitHub account or org that owns the repo.
2. Product: what it does, the problem it solves, and the one action that matters most.
3. Audience: who it is for, what they use today, and why they would switch.
4. Brand: voice, and the default locale for copy.
5. Design tokens: primary, accent, background, and foreground colors, a display font, a body font, and a corner radius. If the founder has none, propose two palettes.
6. Glossary: three to eight words the product uses, each with a one-line meaning.
7. First issues: three to five things to build first.

Read all answers back as one summary. When the founder confirms, save them in `setup-state.json` under `project` and `answers`. Set `template` to the `owner/name` of the repo you read this file from.

Done-check: the founder confirmed the summary, and `setup-state.json` holds `project` and `answers`. After the `repo` step, `node .claude/skills/setup/scripts/state.mjs check` validates them.

### 3. `repo`: a private repo from the template, checked out here

`OWNER/SLUG` is `project.repo`. `TEMPLATE` is `template`.

1. If this folder is a clone of the template itself, make `../SLUG`, move `setup-state.json` there, and continue in that folder.
2. Run `gh repo view OWNER/SLUG`. If it fails, run `gh repo create OWNER/SLUG --private --template TEMPLATE`.
3. If the folder has no `.git`, run `git init -b main` and `git remote add origin https://github.com/OWNER/SLUG.git`.
4. Run `git fetch origin`. GitHub copies the template in the background, so retry for up to a minute until `origin/main` exists.
5. Run `git checkout -t origin/main`. This works next to `setup-state.json` because the template ignores it.
6. Run `pnpm install`. It also installs the git hooks.

Done-check: `gh repo view OWNER/SLUG --json visibility --jq .visibility` prints `PRIVATE`, `git rev-parse origin/main` succeeds, `git check-ignore setup-state.json` prints the file name, and `node .claude/skills/setup/scripts/state.mjs check` prints `ok`.

### 4. `knowledge`: the knowledge pack and design tokens hold the answers

1. Run `git switch setup/first-pr`, or `git switch -c setup/first-pr` if the branch does not exist.
2. Fill `knowledge/product.md`, `knowledge/audience.md`, `knowledge/brand.md`, and `knowledge/glossary.md` from `answers`. Keep each file's headings.
3. Write the tokens into `DESIGN.md` and into the CSS file that `DESIGN.md` names as the token source.
4. Run `pnpm check` and fix what fails.
5. Commit with the message `docs(knowledge): add product, audience, brand and design tokens`.

Done-check: `rg -n 'TODO' knowledge DESIGN.md` prints nothing, `pnpm check` passes, and `git log origin/main..setup/first-pr --oneline` shows the commit.

### 5. `infra_path`: the founder chose CLI or Terraform

Explain the two paths in a few lines, then ask.

- **CLI.** The agent creates each service with its CLI or walks the founder through its dashboard. It is the fastest path. Nothing records the infra as code.
- **Terraform.** The agent assembles the tested modules in `infra/terraform/modules` into `infra/terraform/live` with the founder, one service at a time. After the founder's first `apply`, CI plans every PR and applies only by manual dispatch. State lives in an R2 bucket. Pick it when more than one person will change the infra.

Save the choice as `infraPath`. For Terraform, check that `terraform version` prints 1.11 or later, and ask before you install it.

Done-check: `infraPath` is `cli` or `terraform`, and for `terraform` the version check passes.

### 6. `logins`: every CLI the path needs is logged in

For `terraform`, only `gh` needs a login. The `infra` skill lists the provider tokens, which go into `.env.local`.

For `cli`, ask the founder to run each login that fails its check:

| Service    | Founder runs                | You check                                     |
| ---------- | --------------------------- | --------------------------------------------- |
| GitHub     | `! gh auth login`           | `gh auth status`                              |
| Vercel     | `! pnpm dlx vercel login`   | `pnpm dlx vercel whoami`                      |
| Neon       | `! pnpm dlx neonctl auth`   | `pnpm dlx neonctl me`                         |
| Cloudflare | `! pnpm dlx wrangler login` | `pnpm dlx wrangler whoami`                    |
| Stripe     | `! stripe login`            | `stripe customers list --limit 1 > /dev/null` |

Done-check: every check in the table exits 0.

### 7. `infra`: every service exists

For `terraform`, read `.claude/skills/infra/SKILL.md` and follow it. Return here when its done-check passes.

For `cli`, create each service in this order. Use one region near the users for Neon, Vercel functions, and R2. Store each name or id as an output.

1. GitHub. On a paid plan, require the `check`, `e2e`, and `deploy` checks on `main` with `gh api -X PUT repos/OWNER/SLUG/branches/main/protection --input -` and a JSON body that names those checks. On GitHub Free, a private repo cannot require checks. The git hooks still block a push to `main`.
2. Neon. Run `pnpm dlx neonctl projects create --name SLUG --region-id <region> --output json`. Then create a `dev` branch with `pnpm dlx neonctl branches create --project-id <id> --name dev`. Pipe `pnpm dlx neonctl connection-string dev --project-id <id>` into `env.mjs set DATABASE_URL`.
3. Vercel. Run `pnpm dlx vercel link --yes --project SLUG`. It creates the project and writes `.vercel/project.json`.
4. Cloudflare R2. Run `pnpm dlx wrangler r2 bucket create SLUG-uploads`. The founder creates an R2 API token in the dashboard.
5. Sentry, PostHog, Stripe in test mode, and OpenRouter. The founder creates each project or key in its dashboard. Give them the link and the key names from `.env.example`.

Done-check for `cli`: `neonctl branches list --project-id <id>` lists `main` and `dev`, `vercel project ls` lists SLUG, `wrangler r2 bucket list` lists the bucket, and `node .claude/skills/setup/scripts/env.mjs missing` no longer lists the keys of these services.

### 8. `services`: Linear, Slack, Resend, Greptile, and Healthchecks are set up

Each service has a script in `infra/scripts/`. Run `ls infra/scripts` to see them. For each service:

1. Get the key it needs into `.env.local`.
2. Run the script with `--dry-run` and show the founder what it will create.
3. Run it again without `--dry-run`.

The Slack script makes `#SLUG-alerts`. The Linear script makes the project. If the founder skips a service, add its keys to `skippedKeys`.

Done-check: each script that was not skipped reports nothing left to create when it runs with `--dry-run`.

### 9. `keys`: every key is in `.env.local` and where the deploys read it

1. Run `node .claude/skills/setup/scripts/env.mjs missing`. Each key it prints must be filled in or listed in `skippedKeys`. The comment above each key in `.env.example` says where to get it.
2. For `terraform`, Terraform already pushed the keys. Skip to the done-check.
3. For `cli`, find the GitHub secrets and variables that the workflows read. Run `rg -o 'secrets\.[A-Z0-9_]+' .github/workflows` and `rg -o 'vars\.[A-Z0-9_]+' .github/workflows`, then skip `GITHUB_TOKEN`.
4. Push them with `node .claude/skills/setup/scripts/env.mjs push gh-secret KEY ...` and `node .claude/skills/setup/scripts/env.mjs push gh-var KEY ...`. Read `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` from `.vercel/project.json`, for example `node -p 'require("./.vercel/project.json").orgId' | gh variable set VERCEL_ORG_ID`. Set the two variables that are not in `.env.local` directly: `gh variable set NEON_PROJECT_ID --body <id from the neon step>` and `gh variable set APP_URL --body https://<production domain>`.
5. Push the app's runtime keys from `.env.example` with `node .claude/skills/setup/scripts/env.mjs push vercel:production KEY ...` and `vercel:preview`. CI-only tokens, such as `VERCEL_TOKEN`, stay in GitHub. Skip `APP_URL` here: `.env.local` holds the local origin. Set production to the real origin with `printf https://<production domain> | pnpm dlx vercel env add APP_URL production --force`.
6. Production uses the Neon `main` branch, not `dev`. Pipe `pnpm dlx neonctl connection-string main --project-id <id>` into `pnpm dlx vercel env add DATABASE_URL production --force`.

Done-check: `node .claude/skills/setup/scripts/env.mjs missing` prints only keys in `skippedKeys`. For `cli`, `gh secret list` and `gh variable list` show every name from step 3, and `pnpm dlx vercel env ls production` shows every runtime key.

### 10. `first_pr`: the first PR is green and merged

1. Push `setup/first-pr` and open a PR with `gh pr create --title "docs(knowledge): set up <name>" --fill`.
2. Wait with `gh pr checks <number> --watch`.
3. If a check fails, read `gh run view <run-id> --log-failed`, fix the cause on the branch, and push.
4. Answer every Greptile comment, with a fix or a reason.
5. Merge with the `merge-gate` skill.

Done-check: `gh pr view <number> --json state --jq .state` prints `MERGED`, and `check`, `e2e`, and `deploy` passed on the PR head. Store `pr=<number>`.

### 11. `prod_deploy`: production is live

1. Read the deploy workflow's inputs with `gh workflow view deploy.yml --yaml`. If it says a step must run before a deploy, such as a migration, tell the founder first.
2. Give the founder the exact command, such as `! gh workflow run deploy.yml --ref main -f <input>=<value>`. The founder runs it. You never do.
3. Watch the run with `gh run watch <run-id> --exit-status`. The workflow runs a smoke test after the deploy.
4. Save the production URL as `project.prodUrl`.

Done-check: `gh run list --workflow deploy.yml --event workflow_dispatch --branch main --limit 1 --json conclusion --jq '.[0].conclusion'` prints `success`, and `curl -fsS -o /dev/null -w '%{http_code}' <prodUrl>` prints `200`.

### 12. `linear`: the Linear project has the first issues

1. List the issues in the project the Linear script made. Use the Linear connector if the session has one. Otherwise use the `linear` script in `infra/scripts/`.
2. For each title in `answers.firstIssues` that has no issue yet, create one. Give it two or three sentences of context from `knowledge/product.md`.

Done-check: the project lists an issue for every title in `answers.firstIssues`.

### 13. `live_post`: "live" is posted in `#SLUG-alerts`

Post this message: `<name> is live at <prodUrl>. First PR #<pr> is merged.` Use the Slack connector if the session has one. Otherwise send it to the channel webhook. Find the key name with `rg -o '^SLACK_[A-Z_]*WEBHOOK[A-Z_]*' .env.example`, then run:

```sh
node .claude/skills/setup/scripts/env.mjs exec <KEY> -- sh -c 'curl -fsS -H "content-type: application/json" -d @- "$<KEY>"' <<< '{"text":"<message>"}'
```

Done-check: the webhook replies `ok`, or the connector shows the message in the channel.

### 14. `summary`: the founder has the summary

1. Run `node .claude/skills/setup/scripts/check-costs.mjs docs/costs.md`. Exit 1 means some prices are older than 90 days. Exit 2 means the file has no dated rows.
2. Send the founder a summary with these parts:
   - Links: repo, production URL, Linear project, Slack channel, and each service dashboard.
   - What is off: each key in `skippedKeys`, and how to turn it on.
   - Costs: the rows in `docs/costs.md` for the services in use, with the free-tier limit and the first paid step. For each row that `check-costs.mjs` flags, say the price was last checked on that date and may have changed.
   - Next steps: open the first Linear issue. For a mobile app, read `docs/mobile.md`. For a Slack and Linear bot, read `docs/bots/grok.md`.
3. Mark `summary` done.

Done-check: `check-costs.mjs` exited 0 or 1, the founder has the summary, and `node .claude/skills/setup/scripts/state.mjs next` prints `all done`.
