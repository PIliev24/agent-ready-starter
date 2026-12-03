# Names match .env.local. `infra/scripts/pull-env.sh` writes `dotenv` into
# .env.local without printing it. DATABASE_URL is not here: it never enters
# state. Get the dev one with `neonctl connection-string dev --pooled`.

output "dotenv" {
  description = "Values for .env.local (local development), keyed by env name."
  sensitive   = true
  value = {
    NEXT_PUBLIC_POSTHOG_KEY  = module.posthog.project_api_key
    NEXT_PUBLIC_POSTHOG_HOST = module.posthog.ingest_host
    NEXT_PUBLIC_SENTRY_DSN   = module.sentry.dsn
    STRIPE_PRICE_ID          = module.stripe.price_ids[var.stripe_price_lookup_key]
    OPENROUTER_API_KEY       = module.openrouter.api_key
    R2_ACCOUNT_ID            = var.cloudflare_account_id
    R2_BUCKET                = local.preview_bucket
    NEON_PROJECT_ID          = module.neon.project_id
    VERCEL_PROJECT_ID        = module.vercel.project_id
    VERCEL_ORG_ID            = module.vercel.team_id
  }
}

output "app_url" {
  description = "Production URL (APP_URL in Vercel production)."
  value       = local.app_url
}

output "vercel_env_names" {
  description = "Variables Terraform sets in Vercel, DATABASE_URL included."
  value       = sort(distinct(concat(module.vercel.env_names, ["DATABASE_URL"])))
}

output "github_secret_names" {
  description = "GitHub Actions secrets Terraform manages."
  value       = module.github.actions_secret_names
}

output "required_checks" {
  description = "Checks main requires before merge."
  value       = module.github.required_checks
}

output "neon_project_id" {
  description = "Neon project id (NEON_PROJECT_ID)."
  value       = module.neon.project_id
}

output "neon_dev_host" {
  description = "Pooled host of the Neon dev branch."
  value       = module.neon.dev_host
}
