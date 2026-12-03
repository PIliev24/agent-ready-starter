mock_provider "stripe" {
  mock_resource "stripe_price" {
    defaults = {
      id = "price_mock"
    }
  }
  mock_resource "stripe_webhook_endpoint" {
    defaults = {
      secret = "whsec_mock"
    }
  }
}

variables {
  plans = {
    pro_monthly = { name = "Pro", unit_amount = 900 }
  }
  webhook_url = "https://www.example.com/api/webhooks/stripe"
}

run "one_product_and_recurring_price_per_plan" {
  assert {
    condition     = stripe_product.this["pro_monthly"].name == "Pro"
    error_message = "Each plan gets a product."
  }
  assert {
    condition = (
      stripe_price.this["pro_monthly"].lookup_key == "pro_monthly" &&
      stripe_price.this["pro_monthly"].unit_amount == 900 &&
      stripe_price.this["pro_monthly"].currency == "eur" &&
      stripe_price.this["pro_monthly"].recurring[0].interval == "month"
    )
    error_message = "The price carries the plan key as lookup key, amount, EUR and a monthly interval."
  }
  assert {
    condition     = output.price_ids == { pro_monthly = "price_mock" }
    error_message = "price_ids maps lookup key to price id."
  }
}

run "webhook_listens_for_subscription_sync" {
  assert {
    condition     = stripe_webhook_endpoint.app.url == "https://www.example.com/api/webhooks/stripe"
    error_message = "The webhook points at the app route."
  }
  assert {
    condition     = contains(stripe_webhook_endpoint.app.enabled_events, "customer.subscription.updated")
    error_message = "Subscription updates must reach the app."
  }
  assert {
    condition     = nonsensitive(output.webhook_secret) == "whsec_mock"
    error_message = "The signing secret is the output."
  }
}

run "rejects_http_webhook" {
  command = plan
  variables {
    webhook_url = "http://localhost:3000/api/webhooks/stripe"
  }
  expect_failures = [var.webhook_url]
}
