terraform {
  required_version = ">= 1.11"
  required_providers {
    sentry = {
      source  = "jianyuan/sentry"
      version = "~> 0.18.0"
    }
  }
}

resource "sentry_project" "this" {
  organization = var.organization
  teams        = [var.team]
  name         = var.name
  slug         = var.name
  platform     = "javascript-nextjs"
  default_key  = false
}

resource "sentry_key" "app" {
  organization = var.organization
  project      = sentry_project.this.slug
  name         = "app"
}
