mock_provider "vercel" {
  mock_resource "vercel_project" {
    defaults = {
      id      = "prj_mock"
      team_id = "team_mock"
    }
  }
}

variables {
  name = "acme"
}

run "nextjs_project_in_fra1" {
  assert {
    condition     = vercel_project.this.framework == "nextjs"
    error_message = "The template is a Next.js app."
  }
  assert {
    condition     = vercel_project.this.resource_config.function_default_regions == toset(["fra1"])
    error_message = "Functions default to fra1."
  }
  assert {
    condition     = length(output.domains) == 0
    error_message = "No domain means no domain resources."
  }
}

run "env_vars_keep_targets_and_default_to_sensitive" {
  variables {
    env = {
      CRON_SECRET             = { value = "s3cret", targets = ["production"] }
      NEXT_PUBLIC_POSTHOG_KEY = { value = "phc_1", targets = ["production", "preview", "development"], sensitive = false }
    }
  }
  assert {
    condition     = output.env_names == tolist(["CRON_SECRET", "NEXT_PUBLIC_POSTHOG_KEY"])
    error_message = "One Vercel variable per entry."
  }
  assert {
    condition     = vercel_project_environment_variable.this["CRON_SECRET"].sensitive && vercel_project_environment_variable.this["CRON_SECRET"].target == toset(["production"])
    error_message = "Secrets default to sensitive and keep their targets."
  }
  assert {
    condition     = !vercel_project_environment_variable.this["NEXT_PUBLIC_POSTHOG_KEY"].sensitive
    error_message = "Public values can opt out of sensitive."
  }
}

run "same_name_different_value_per_target" {
  variables {
    env = {
      BETTER_AUTH_SECRET         = { value = "prod", targets = ["production"] }
      BETTER_AUTH_SECRET_PREVIEW = { key = "BETTER_AUTH_SECRET", value = "prev", targets = ["preview"] }
    }
  }
  assert {
    condition     = vercel_project_environment_variable.this["BETTER_AUTH_SECRET_PREVIEW"].key == "BETTER_AUTH_SECRET"
    error_message = "key overrides the map key as the variable name."
  }
  assert {
    condition     = output.env_names == tolist(["BETTER_AUTH_SECRET"])
    error_message = "Both entries set the same name."
  }
}

run "apex_redirects_to_www" {
  variables {
    domain           = "www.example.com"
    redirect_domains = ["example.com"]
  }
  assert {
    condition     = output.domains == tolist(["www.example.com", "example.com"])
    error_message = "Primary domain first, then redirects."
  }
  assert {
    condition     = vercel_project_domain.redirect["example.com"].redirect == "www.example.com" && vercel_project_domain.redirect["example.com"].redirect_status_code == 308
    error_message = "The apex must 308 to the primary domain."
  }
}

run "rejects_unknown_target" {
  command = plan
  variables {
    env = { X = { value = "1", targets = ["staging"] } }
  }
  expect_failures = [var.env]
}
