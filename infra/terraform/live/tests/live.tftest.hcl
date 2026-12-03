# The live root with every provider mocked: proves the wiring between modules,
# not the providers. No network, no credentials.

mock_provider "github" {
  mock_data "github_user" {
    defaults = { id = "4242" }
  }
}
mock_provider "vercel" {
  mock_resource "vercel_project" {
    defaults = { id = "prj_mock", team_id = "team_mock" }
  }
}
mock_provider "neon" {
  mock_resource "neon_project" {
    defaults = {
      id              = "proj-mock"
      branch          = { id = "br-main" }
      primary_compute = { id = "ep-main" }
    }
  }
  mock_resource "neon_branch" {
    defaults = { id = "br-dev" }
  }
}
mock_provider "cloudflare" {
  mock_data "cloudflare_zone" {
    defaults = { zone_id = "zone-mock" }
  }
}
mock_provider "sentry" {
  mock_resource "sentry_key" {
    defaults = { dsn = { public = "https://pub@o1.ingest.sentry.io/2" } }
  }
}
mock_provider "posthog" {
  mock_resource "posthog_project" {
    defaults = { id = 7, api_token = "phc_mock" }
  }
}
mock_provider "stripe" {
  mock_resource "stripe_price" {
    defaults = { id = "price_mock" }
  }
  mock_resource "stripe_webhook_endpoint" {
    defaults = { secret = "whsec_mock" }
  }
}
mock_provider "openrouter" {
  mock_resource "openrouter_api_key" {
    defaults = { key = "sk-or-mock" }
  }
}
mock_provider "random" {}

# Mock providers cannot import. These stand in for the two imported resources.
override_resource {
  target = module.github.github_repository.this
  values = { name = "acme", node_id = "R_mock", full_name = "acme-inc/acme" }
}

override_resource {
  target = module.cloudflare.cloudflare_r2_bucket.state
  values = { name = "acme-tfstate" }
}

variables {
  app_name              = "acme"
  github_owner          = "acme-inc"
  cloudflare_account_id = "acct123"
  sentry_organization   = "acme-inc"
  github_token          = "t-gh"
  vercel_api_token      = "t-vercel"
  neon_api_key          = "t-neon"
  stripe_secret_key     = "sk_test_mock"
}

run "without_a_domain_the_app_lives_on_vercel_app" {
  assert {
    condition     = output.app_url == "https://acme.vercel.app"
    error_message = "No domain means the vercel.app URL."
  }
  assert {
    condition     = length(module.cloudflare.record_hostnames) == 0 && length(module.vercel.domains) == 0
    error_message = "No domain means no DNS records and no Vercel domains."
  }
  assert {
    condition     = module.stripe.webhook_url == "https://acme.vercel.app/api/webhooks/stripe"
    error_message = "The Stripe webhook follows the app URL."
  }
}

run "with_a_domain_www_serves_and_the_apex_redirects" {
  variables {
    domain = "acme.com"
  }
  assert {
    condition     = output.app_url == "https://www.acme.com"
    error_message = "The app serves on www."
  }
  assert {
    condition     = module.vercel.domains == tolist(["www.acme.com", "acme.com"])
    error_message = "www is primary, the apex redirects."
  }
  assert {
    condition     = module.cloudflare.record_hostnames == { vercel_apex = "acme.com", vercel_www = "www.acme.com" }
    error_message = "DNS points apex and www at Vercel."
  }
  assert {
    condition     = module.stripe.webhook_url == "https://www.acme.com/api/webhooks/stripe"
    error_message = "The webhook uses the custom domain."
  }
}

run "vercel_gets_every_app_variable_terraform_owns" {
  assert {
    condition = output.vercel_env_names == tolist([
      "APP_URL", "BETTER_AUTH_SECRET", "CRON_SECRET", "DATABASE_URL",
      "NEXT_PUBLIC_POSTHOG_HOST", "NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_SENTRY_DSN",
      "OPENROUTER_API_KEY", "R2_ACCOUNT_ID", "R2_BUCKET",
      "STRIPE_PRICE_ID", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
    ])
    error_message = "Vercel env names drifted from what src/lib/env.ts reads."
  }
  assert {
    condition     = vercel_project_environment_variable.database_url_production.target == toset(["production"]) && vercel_project_environment_variable.database_url_dev.target == toset(["preview", "development"])
    error_message = "Production reads main; previews and local pulls read dev."
  }
  assert {
    condition     = random_password.auth_secret["production"].length == 48 && length(random_password.auth_secret) == 2
    error_message = "Production and previews each get their own auth secret."
  }
}

run "only_supplied_credentials_become_github_secrets" {
  assert {
    condition     = output.github_secret_names == tolist(["NEON_API_KEY", "STRIPE_SECRET_KEY", "TF_GITHUB_TOKEN", "VERCEL_AUTOMATION_BYPASS_SECRET", "VERCEL_TOKEN"])
    error_message = "Each non-null credential, plus the Vercel bypass secret, becomes a secret under its .env.local name."
  }
  assert {
    condition     = output.required_checks == toset(["check", "e2e", "deploy"])
    error_message = "main requires check, e2e and deploy."
  }
}

run "dotenv_uses_env_names_and_the_preview_bucket" {
  assert {
    condition = nonsensitive(output.dotenv) == {
      NEXT_PUBLIC_POSTHOG_KEY  = "phc_mock"
      NEXT_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com"
      NEXT_PUBLIC_SENTRY_DSN   = "https://pub@o1.ingest.sentry.io/2"
      STRIPE_PRICE_ID          = "price_mock"
      OPENROUTER_API_KEY       = "sk-or-mock"
      R2_ACCOUNT_ID            = "acct123"
      R2_BUCKET                = "acme-uploads-preview"
      NEON_PROJECT_ID          = "proj-mock"
      VERCEL_PROJECT_ID        = "prj_mock"
      VERCEL_ORG_ID            = "team_mock"
    }
    error_message = "dotenv must map env names to the created values; local dev uses the preview bucket."
  }
}

run "state_bucket_is_imported_when_named" {
  command = plan
  variables {
    state_bucket = "acme-tfstate"
  }
  assert {
    condition     = module.cloudflare.state_bucket == "acme-tfstate"
    error_message = "The state bucket is managed once named."
  }
}

# The infra skill plans one service at a time with -target. Each step must plan
# on its own, before later services have credentials.
run "plan_step_cloudflare" {
  command = plan
  plan_options {
    target = [module.cloudflare]
  }
}

run "plan_step_neon" {
  command = plan
  plan_options {
    target = [module.neon]
  }
}

run "plan_step_vercel" {
  command = plan
  plan_options {
    target = [module.vercel, vercel_project_environment_variable.database_url_production, vercel_project_environment_variable.database_url_dev]
  }
}

run "rejects_a_bad_app_name" {
  command = plan
  variables {
    app_name = "Acme_App"
  }
  expect_failures = [var.app_name]
}
