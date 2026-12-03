# ---- Project ----------------------------------------------------------------

variable "app_name" {
  description = "App slug: lowercase letters, digits and dashes. Names the Vercel, Neon, Sentry and PostHog projects and the R2 buckets."
  type        = string
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,38}[a-z0-9]$", var.app_name))
    error_message = "app_name must be 3-40 chars of a-z, 0-9 and dashes, starting with a letter."
  }
}

variable "domain" {
  description = "Apex domain on Cloudflare, e.g. \"example.com\". The app serves on www.<domain> and the apex redirects. Null keeps the app on <app_name>.vercel.app and skips DNS."
  type        = string
  default     = null
}

variable "app_url" {
  description = "Override for the production URL. Defaults to https://www.<domain>, or https://<app_name>.vercel.app without a domain."
  type        = string
  default     = null
}

# ---- GitHub -----------------------------------------------------------------

variable "github_owner" {
  description = "GitHub user or organization that owns the repo."
  type        = string
}

variable "github_repository" {
  description = "Repository name. Defaults to app_name. The repo already exists (made from the template) and is imported."
  type        = string
  default     = null
}

variable "github_protections" {
  description = "Protect main (check, e2e, deploy) and create the infra environment. false on GitHub Free with a private repo, which supports neither."
  type        = bool
  default     = true
}

variable "infra_reviewers" {
  description = "GitHub usernames that must approve the infra apply job. Leave empty on plans without required reviewers for private repos."
  type        = list(string)
  default     = []
}

# ---- Vercel -----------------------------------------------------------------

variable "vercel_team" {
  description = "Vercel team slug or id. Null uses the token's personal account."
  type        = string
  default     = null
}

# ---- Neon -------------------------------------------------------------------

variable "neon_org_id" {
  description = "Neon organization id (org-...). Null uses the API key's default organization."
  type        = string
  default     = null
}

variable "neon_region" {
  description = "Neon region id. aws-eu-central-1 pairs with Vercel fra1."
  type        = string
  default     = "aws-eu-central-1"
}

variable "database_url_version" {
  description = "Bump to push DATABASE_URL to Vercel again (it is write-only, so Terraform cannot see drift), e.g. after a password reset."
  type        = number
  default     = 1
}

# ---- Cloudflare -------------------------------------------------------------

variable "cloudflare_account_id" {
  description = "Cloudflare account id. Also R2_ACCOUNT_ID for the app."
  type        = string
}

variable "r2_location" {
  description = "R2 location hint for new buckets."
  type        = string
  default     = "weur"
}

variable "state_bucket" {
  description = "R2 bucket that holds this state (same name as in backend.hcl). It is created by hand before the first init and imported here. Null leaves it unmanaged."
  type        = string
  default     = null
}

variable "extra_dns_records" {
  description = "More DNS records, e.g. the ones infra/scripts/resend.sh prints. Keyed by a stable id."
  type = map(object({
    name     = string
    type     = string
    content  = string
    proxied  = optional(bool, false)
    ttl      = optional(number, 1)
    priority = optional(number)
  }))
  default = {}
}

# ---- Sentry -----------------------------------------------------------------

variable "sentry_organization" {
  description = "Sentry organization slug."
  type        = string
}

variable "sentry_team" {
  description = "Existing Sentry team slug. Defaults to the organization slug, the team every new org starts with."
  type        = string
  default     = null
}

# ---- PostHog ----------------------------------------------------------------

variable "posthog_region" {
  description = "PostHog Cloud region, eu or us."
  type        = string
  default     = "eu"
}

variable "posthog_organization_id" {
  description = "PostHog organization id. Null uses POSTHOG_ORGANIZATION_ID or the key's only organization."
  type        = string
  default     = null
}

# ---- Stripe -----------------------------------------------------------------

variable "stripe_plans" {
  description = "Subscription plans keyed by price lookup key. unit_amount is in cents."
  type = map(object({
    name        = string
    unit_amount = number
    currency    = optional(string, "eur")
    interval    = optional(string, "month")
  }))
  default = {
    pro_monthly = { name = "Pro", unit_amount = 900 }
  }
}

variable "stripe_price_lookup_key" {
  description = "Plan whose price id becomes STRIPE_PRICE_ID."
  type        = string
  default     = "pro_monthly"
}

variable "stripe_webhook_path" {
  description = "Path of the app's Stripe webhook route."
  type        = string
  default     = "/api/webhooks/stripe"
}

# ---- OpenRouter -------------------------------------------------------------

variable "openrouter_limit_usd" {
  description = "Monthly spend limit in USD for the app's OpenRouter key."
  type        = number
  default     = 10
}

# ---- Credentials (never in tfvars) -------------------------------------------
# infra/scripts/tf.sh maps .env.local names to these TF_VAR_ names. The comment
# on each gives the .env.local / GitHub secret name.

variable "github_token" {
  description = "TF_GITHUB_TOKEN: fine-grained token with Administration, Secrets, Variables and Environments write on the repo."
  type        = string
  default     = null
  sensitive   = true
}

variable "vercel_api_token" {
  description = "VERCEL_TOKEN: Vercel access token scoped to the team. CI deploys with it too."
  type        = string
  default     = null
  sensitive   = true
}

variable "neon_api_key" {
  description = "NEON_API_KEY: Neon API key. CI creates PR branches with it too."
  type        = string
  default     = null
  sensitive   = true
}

variable "cloudflare_api_token" {
  description = "CLOUDFLARE_API_TOKEN: API token with Zone DNS edit and Account R2 edit."
  type        = string
  default     = null
  sensitive   = true
}

variable "sentry_token" {
  description = "SENTRY_API_TOKEN: Sentry user or internal-integration token with project:admin and org:read."
  type        = string
  default     = null
  sensitive   = true
}

variable "posthog_api_key" {
  description = "POSTHOG_PERSONAL_API_KEY: PostHog personal API key with project write."
  type        = string
  default     = null
  sensitive   = true
}

variable "stripe_secret_key" {
  description = "STRIPE_SECRET_KEY: Stripe secret key. Its mode (test or live) is the mode of everything Terraform creates. The app uses the same key."
  type        = string
  default     = null
  sensitive   = true
}

variable "openrouter_management_key" {
  description = "OPENROUTER_MANAGEMENT_KEY: OpenRouter management key. It creates the app key; the app never sees it."
  type        = string
  default     = null
  sensitive   = true
}

variable "state_access_key_id" {
  description = "R2_STATE_ACCESS_KEY_ID: R2 access key for the state bucket. Stored as a GitHub secret for the infra workflow."
  type        = string
  default     = null
  sensitive   = true
}

variable "state_secret_access_key" {
  description = "R2_STATE_SECRET_ACCESS_KEY: R2 secret key for the state bucket."
  type        = string
  default     = null
  sensitive   = true
}
