terraform {
  required_version = ">= 1.11"
  required_providers {
    posthog = {
      source  = "posthog/posthog"
      version = "~> 1.1"
    }
  }
}

resource "posthog_project" "this" {
  name            = var.name
  organization_id = var.organization_id
  timezone        = var.timezone
}

locals {
  ingest_hosts = {
    eu = "https://eu.i.posthog.com"
    us = "https://us.i.posthog.com"
  }
}
