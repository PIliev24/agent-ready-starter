---
name: infra
description: Builds the project's infrastructure with Terraform, together with the founder, one service at a time. Use for setup step 7 on the Terraform path, or when the user wants to add, change or plan infra in infra/terraform.
---

# Infra

The modules in `infra/terraform/modules` are tested. `infra/terraform/live` wires them together. You fill in `terraform.tfvars`, collect keys, and plan. You never apply.

## Hard rules

- Never run `apply`, `destroy`, `import` or `state`. `infra/scripts/tf.sh` refuses them in an agent session. The founder runs the first apply in their own terminal. After that, CI applies.
- Keys live only in `.env.local`. Never ask for one in chat, never print `.env.local`, never run `terraform output` on `dotenv`. The founder stores a key with `! pbpaste | node .claude/skills/setup/scripts/env.mjs set KEY`.
- Logins run as `!` commands that the founder types.
- Always run Terraform through `infra/scripts/tf.sh`. It maps `.env.local` names to `TF_VAR_*`.

## Bootstrap the state bucket (once)

1. `! pnpm dlx wrangler login`, then `! pnpm dlx wrangler r2 bucket create SLUG-tfstate --location weur`.
2. The founder creates an R2 API token with Object Read & Write on that bucket and stores `R2_STATE_ACCESS_KEY_ID` and `R2_STATE_SECRET_ACCESS_KEY`.
3. Copy `backend.hcl.example` to `backend.hcl` and `terraform.tfvars.example` to `terraform.tfvars` in `infra/terraform/live`. Fill them in and set `state_bucket`. Neither file holds a secret, so commit both.
4. `infra/scripts/tf.sh init -backend-config=backend.hcl`.

## One service at a time

For each row: say what it creates, get the key stored, fill its tfvars, then run `infra/scripts/tf.sh plan <target>`. Tell the founder what the plan adds before the next row. A later row needs the earlier keys.

| # | Service | Key in `.env.local` | Plan target |
|---|---|---|---|
| 1 | Cloudflare DNS + R2 | `CLOUDFLARE_API_TOKEN` (Zone DNS edit, Account R2 edit) | `-target=module.cloudflare` |
| 2 | Neon | `NEON_API_KEY` | `-target=module.neon` |
| 3 | Sentry | `SENTRY_API_TOKEN` (project:admin, org:read) | `-target=module.sentry` |
| 4 | PostHog | `POSTHOG_PERSONAL_API_KEY` | `-target=module.posthog` |
| 5 | Stripe, test mode | `STRIPE_SECRET_KEY` (`sk_test_`) | `-target=module.stripe` |
| 6 | OpenRouter | `OPENROUTER_MANAGEMENT_KEY` | `-target=module.openrouter` |
| 7 | Vercel | `VERCEL_TOKEN` | `-target=module.vercel -target=vercel_project_environment_variable.database_url_production -target=vercel_project_environment_variable.database_url_dev` |
| 8 | GitHub | `TF_GITHUB_TOKEN` (fine-grained: Administration, Secrets, Variables, Environments) | none: a full plan |

On GitHub Free with a private repo, set `github_protections = false`. To skip a service, delete its `module` block and the lines that reference it in `main.tf` and `outputs.tf`, then run `bash infra/test.sh`.

## First apply (the founder)

1. In their own terminal, the founder runs `infra/scripts/tf.sh apply`.
2. You run `infra/scripts/pull-env.sh`. It writes the `dotenv` output into `.env.local` without printing it.
3. Pipe `pnpm dlx neonctl connection-string dev --pooled --project-id "$(infra/scripts/tf.sh output -raw neon_project_id)"` into `env.mjs set DATABASE_URL`. Database passwords never enter state.
4. Terraform does not own these keys: `RESEND_API_KEY`, `HEALTHCHECKS_PING_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. Push them with `env.mjs push vercel:production KEY ...`, then again with `vercel:preview`.

Done-check: `infra/scripts/tf.sh plan -detailed-exitcode` exits 0.

## After the first apply

Infra changes go through a PR. `.github/workflows/infra.yml` runs `infra/test.sh`, then posts the plan as a PR comment. After the merge, the founder runs `! gh workflow run infra.yml --ref main -f confirm="apply infra"`, and a reviewer approves the `infra` environment. You never dispatch it.

## Scripted services

Linear, Slack, Resend, Greptile and Healthchecks have no usable Terraform provider. Each one has a script in `infra/scripts/` with `--help` and `--dry-run`. Copy the DNS records that `resend.sh` prints into `extra_dns_records`.

## Later: AWS hosting

Not built yet. The AWS profile will replace only the Vercel module. To move state to S3, change `backend.hcl` and run `init -migrate-state`. See `docs/graduate-to-aws.md` once it exists.

## Checks

`bash infra/test.sh` runs fmt, validate, the mocked `terraform test` for each module and the live root, and the script tests. It works offline apart from provider downloads.
