# Every credential is a variable so Terraform can also store it as a GitHub
# Actions secret for the infra workflow. infra/scripts/tf.sh fills them from
# .env.local; CI fills them from repository secrets. A null value falls back to
# the provider's own environment variable.

provider "github" {
  owner = var.github_owner
  token = var.github_token
}

provider "vercel" {
  api_token = var.vercel_api_token
  team      = var.vercel_team
}

provider "neon" {
  api_key = var.neon_api_key
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

provider "sentry" {
  token = var.sentry_token
}

provider "posthog" {
  api_key         = var.posthog_api_key
  host            = var.posthog_region == "eu" ? "https://eu.posthog.com" : "https://us.posthog.com"
  organization_id = var.posthog_organization_id
}

provider "stripe" {
  api_key = var.stripe_secret_key
}

provider "openrouter" {
  api_key = var.openrouter_management_key
}
