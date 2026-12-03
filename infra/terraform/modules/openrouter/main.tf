terraform {
  required_version = ">= 1.11"
  required_providers {
    openrouter = {
      source  = "OpenRouterTeam/openrouter"
      version = "~> 0.3.353"
    }
  }
}

# One key per app with a hard spend limit, so a runaway loop costs at most the limit.
resource "openrouter_api_key" "app" {
  name        = var.name
  limit       = var.limit_usd
  limit_reset = var.limit_reset
}
