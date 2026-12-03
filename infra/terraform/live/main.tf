locals {
  repository     = coalesce(var.github_repository, var.app_name)
  primary_domain = var.domain == null ? null : "www.${var.domain}"
  app_url        = coalesce(var.app_url, var.domain == null ? "https://${var.app_name}.vercel.app" : "https://www.${var.domain}")
  uploads_bucket = "${var.app_name}-uploads"
  preview_bucket = "${var.app_name}-uploads-preview"

  # Vercel serves the apex and www. The apex 308-redirects to www.
  vercel_dns_records = var.domain == null ? {} : {
    vercel_apex = { name = var.domain, type = "A", content = "76.76.21.21", proxied = false, ttl = 1, priority = null }
    vercel_www  = { name = local.primary_domain, type = "CNAME", content = "cname.vercel-dns.com", proxied = false, ttl = 1, priority = null }
  }

  all_targets = ["production", "preview", "development"]
  deployed    = ["production", "preview"]

  # Every Vercel variable Terraform owns, by id. DATABASE_URL is separate (write-only, below).
  vercel_env = merge(
    {
      NEXT_PUBLIC_POSTHOG_KEY  = { key = null, value = module.posthog.project_api_key, targets = local.all_targets, sensitive = false }
      NEXT_PUBLIC_POSTHOG_HOST = { key = null, value = module.posthog.ingest_host, targets = local.all_targets, sensitive = false }
      NEXT_PUBLIC_SENTRY_DSN   = { key = null, value = module.sentry.dsn, targets = local.all_targets, sensitive = false }
      APP_URL                  = { key = null, value = local.app_url, targets = ["production"], sensitive = false }
      BETTER_AUTH_SECRET       = { key = null, value = random_password.auth_secret["production"].result, targets = ["production"], sensitive = true }
      BETTER_AUTH_SECRET_PRE   = { key = "BETTER_AUTH_SECRET", value = random_password.auth_secret["preview"].result, targets = ["preview"], sensitive = true }
      CRON_SECRET              = { key = null, value = random_password.cron_secret.result, targets = ["production"], sensitive = true }
      STRIPE_WEBHOOK_SECRET    = { key = null, value = module.stripe.webhook_secret, targets = ["production"], sensitive = true }
      STRIPE_PRICE_ID          = { key = null, value = module.stripe.price_ids[var.stripe_price_lookup_key], targets = local.deployed, sensitive = false }
      OPENROUTER_API_KEY       = { key = null, value = module.openrouter.api_key, targets = local.deployed, sensitive = true }
      R2_ACCOUNT_ID            = { key = null, value = var.cloudflare_account_id, targets = local.deployed, sensitive = false }
      R2_BUCKET                = { key = null, value = local.uploads_bucket, targets = ["production"], sensitive = false }
      R2_BUCKET_PRE            = { key = "R2_BUCKET", value = local.preview_bucket, targets = ["preview"], sensitive = false }
    },
    var.stripe_secret_key == null ? {} : {
      STRIPE_SECRET_KEY = { key = null, value = var.stripe_secret_key, targets = local.deployed, sensitive = true }
    },
  )

  # GitHub Actions secrets: the infra workflow's own credentials plus what
  # ci.yml / deploy.yml need. Names match .env.local.
  ci_secrets = merge({
    # Always present, so its key is known at plan time.
    VERCEL_AUTOMATION_BYPASS_SECRET = module.vercel.automation_bypass_secret
    }, { for k, v in {
      TF_GITHUB_TOKEN            = var.github_token
      VERCEL_TOKEN               = var.vercel_api_token
      NEON_API_KEY               = var.neon_api_key
      CLOUDFLARE_API_TOKEN       = var.cloudflare_api_token
      SENTRY_API_TOKEN           = var.sentry_token
      POSTHOG_PERSONAL_API_KEY   = var.posthog_api_key
      STRIPE_SECRET_KEY          = var.stripe_secret_key
      OPENROUTER_MANAGEMENT_KEY  = var.openrouter_management_key
      R2_STATE_ACCESS_KEY_ID     = var.state_access_key_id
      R2_STATE_SECRET_ACCESS_KEY = var.state_secret_access_key
  } : k => v if v != null })
}

# ---- GitHub: repo settings, branch protection, CI secrets and variables -----

import {
  to = module.github.github_repository.this
  id = local.repository
}

module "github" {
  source          = "../modules/github"
  repository      = local.repository
  protections     = var.github_protections
  infra_reviewers = var.infra_reviewers
  actions_secrets = local.ci_secrets
  actions_variables = {
    VERCEL_ORG_ID     = module.vercel.team_id
    VERCEL_PROJECT_ID = module.vercel.project_id
    NEON_PROJECT_ID   = module.neon.project_id
    APP_URL           = local.app_url
  }
}

# ---- Vercel: project, env vars, domains ---------------------------------------

module "vercel" {
  source           = "../modules/vercel"
  name             = var.app_name
  env              = local.vercel_env
  domain           = local.primary_domain
  redirect_domains = var.domain == null ? [] : [var.domain]
}

resource "random_password" "auth_secret" {
  for_each = toset(["production", "preview"])
  length   = 48
  special  = false
}

resource "random_password" "cron_secret" {
  length  = 40
  special = false
}

# ---- Neon: project, main + dev branch, roles -----------------------------------

module "neon" {
  source = "../modules/neon"
  name   = var.app_name
  org_id = var.neon_org_id
  region = var.neon_region
}

# Connection strings are read at plan/apply time and written to Vercel as
# write-only values, so no database password is ever stored in state.
ephemeral "neon_connection_uri" "main" {
  project_id  = module.neon.project_id
  branch_id   = module.neon.main_branch_id
  endpoint_id = module.neon.main_endpoint_id
  database    = module.neon.database_name
  role        = module.neon.owner_role
}

ephemeral "neon_connection_uri" "dev" {
  project_id  = module.neon.project_id
  branch_id   = module.neon.dev_branch_id
  endpoint_id = module.neon.dev_endpoint_id
  database    = module.neon.database_name
  role        = module.neon.owner_role
}

# Production uses main. Previews and `vercel env pull` use dev. CI swaps in a
# per-PR branch at deploy time.
resource "vercel_project_environment_variable" "database_url_production" {
  project_id       = module.vercel.project_id
  key              = "DATABASE_URL"
  value_wo         = ephemeral.neon_connection_uri.main.uri_pooler
  value_wo_version = var.database_url_version
  target           = ["production"]
  sensitive        = true
}

resource "vercel_project_environment_variable" "database_url_dev" {
  project_id       = module.vercel.project_id
  key              = "DATABASE_URL"
  value_wo         = ephemeral.neon_connection_uri.dev.uri_pooler
  value_wo_version = var.database_url_version
  target           = ["preview", "development"]
  sensitive        = true
}

# ---- Cloudflare: DNS records, R2 buckets, state bucket ---------------------------

import {
  for_each = var.state_bucket == null ? toset([]) : toset([var.state_bucket])
  to       = module.cloudflare.cloudflare_r2_bucket.state[0]
  id       = "${var.cloudflare_account_id}/${each.value}/default"
}

module "cloudflare" {
  source       = "../modules/cloudflare"
  account_id   = var.cloudflare_account_id
  zone_name    = var.domain
  records      = merge(local.vercel_dns_records, var.extra_dns_records)
  buckets      = [local.uploads_bucket, local.preview_bucket]
  state_bucket = var.state_bucket
  r2_location  = var.r2_location
}

# ---- Sentry, PostHog, Stripe, OpenRouter ------------------------------------------

module "sentry" {
  source       = "../modules/sentry"
  organization = var.sentry_organization
  team         = coalesce(var.sentry_team, var.sentry_organization)
  name         = var.app_name
}

module "posthog" {
  source          = "../modules/posthog"
  name            = var.app_name
  organization_id = var.posthog_organization_id
  region          = var.posthog_region
}

module "stripe" {
  source      = "../modules/stripe"
  plans       = var.stripe_plans
  webhook_url = "${local.app_url}${var.stripe_webhook_path}"
}

module "openrouter" {
  source    = "../modules/openrouter"
  name      = "${var.app_name}-app"
  limit_usd = var.openrouter_limit_usd
}
