mock_provider "openrouter" {
  mock_resource "openrouter_api_key" {
    defaults = {
      key = "sk-or-mock"
    }
  }
}

variables {
  name = "acme-prod"
}

run "key_has_a_monthly_limit" {
  assert {
    condition     = openrouter_api_key.app.limit == 10 && openrouter_api_key.app.limit_reset == "monthly"
    error_message = "Default: 10 USD per month."
  }
  assert {
    condition     = nonsensitive(output.api_key) == "sk-or-mock"
    error_message = "The created key is the output."
  }
}

run "rejects_unbounded_key" {
  command = plan
  variables {
    limit_usd = 0
  }
  expect_failures = [var.limit_usd]
}
