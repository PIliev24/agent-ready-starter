terraform {
  required_version = ">= 1.11"
  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.30"
    }
  }
}

# CI deploys with the Vercel CLI, so the project has no Git connection.
# Build and install commands come from vercel.json in the repo.
resource "vercel_project" "this" {
  name      = var.name
  framework = "nextjs"

  resource_config = {
    function_default_regions = [var.region]
  }
}

# Lets CI smoke-test protected Preview deployments. CI sends the secret as the
# x-vercel-protection-bypass header (VERCEL_AUTOMATION_BYPASS_SECRET).
resource "vercel_project_protection_bypass" "ci" {
  project_id = vercel_project.this.id
  is_env_var = true
  note       = "CI smoke test"
}

resource "vercel_project_environment_variable" "this" {
  for_each   = nonsensitive(toset(keys(var.env)))
  project_id = vercel_project.this.id
  # Only the value is secret. Names and targets stay readable in plans.
  key       = nonsensitive(coalesce(var.env[each.key].key, each.key))
  value     = var.env[each.key].value
  target    = nonsensitive(var.env[each.key].targets)
  sensitive = nonsensitive(var.env[each.key].sensitive)
}

resource "vercel_project_domain" "primary" {
  count      = var.domain == null ? 0 : 1
  project_id = vercel_project.this.id
  domain     = var.domain
}

resource "vercel_project_domain" "redirect" {
  for_each             = var.domain == null ? toset([]) : toset(var.redirect_domains)
  project_id           = vercel_project.this.id
  domain               = each.value
  redirect             = vercel_project_domain.primary[0].domain
  redirect_status_code = 308
}
