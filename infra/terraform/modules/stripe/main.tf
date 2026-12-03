terraform {
  required_version = ">= 1.11"
  required_providers {
    stripe = {
      source  = "stripe/stripe"
      version = "0.3.1"
    }
  }
}

# The API key decides the mode. The template starts in test mode (sk_test_...).
resource "stripe_product" "this" {
  for_each = var.plans
  name     = each.value.name
}

resource "stripe_price" "this" {
  for_each    = var.plans
  product     = stripe_product.this[each.key].id
  currency    = each.value.currency
  unit_amount = each.value.unit_amount
  lookup_key  = each.key

  recurring {
    interval = each.value.interval
  }
}

resource "stripe_webhook_endpoint" "app" {
  url            = var.webhook_url
  enabled_events = var.webhook_events
  description    = "App subscription sync"
}
