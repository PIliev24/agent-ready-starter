terraform {
  # Write-only attributes (value_wo) need 1.11. CI pins the exact version.
  required_version = ">= 1.11"

  # Partial config: bucket and endpoint live in backend.hcl (see backend.hcl.example),
  # credentials in AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (an R2 API token).
  backend "s3" {}

  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.30"
    }
    neon = {
      source  = "neondatabase/neon"
      version = "0.19.0-beta.4"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.29"
    }
    sentry = {
      source  = "jianyuan/sentry"
      version = "~> 0.18.0"
    }
    posthog = {
      source  = "posthog/posthog"
      version = "~> 1.1"
    }
    stripe = {
      source  = "stripe/stripe"
      version = "0.3.1"
    }
    openrouter = {
      source  = "OpenRouterTeam/openrouter"
      version = "~> 0.3.353"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
  }
}
