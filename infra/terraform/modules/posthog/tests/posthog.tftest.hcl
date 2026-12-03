mock_provider "posthog" {
  mock_resource "posthog_project" {
    defaults = {
      id        = 12345
      api_token = "phc_mock"
    }
  }
}

variables {
  name = "acme"
}

run "eu_by_default" {
  assert {
    condition     = output.ingest_host == "https://eu.i.posthog.com"
    error_message = "EU Cloud is the default."
  }
  assert {
    condition     = output.project_api_key == "phc_mock"
    error_message = "The project key is exposed for NEXT_PUBLIC_POSTHOG_KEY."
  }
}

run "us_region" {
  variables {
    region = "us"
  }
  assert {
    condition     = output.ingest_host == "https://us.i.posthog.com"
    error_message = "US region uses the US ingest host."
  }
}

run "rejects_unknown_region" {
  command = plan
  variables {
    region = "apac"
  }
  expect_failures = [var.region]
}
