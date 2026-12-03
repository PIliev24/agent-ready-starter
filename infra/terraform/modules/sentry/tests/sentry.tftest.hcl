mock_provider "sentry" {
  mock_resource "sentry_key" {
    defaults = {
      dsn = { public = "https://abc@o1.ingest.sentry.io/2", secret = "https://abc:def@o1.ingest.sentry.io/2" }
    }
  }
}

variables {
  organization = "acme-org"
  team         = "acme-org"
  name         = "acme"
}

run "nextjs_project_with_its_own_key" {
  assert {
    condition     = sentry_project.this.platform == "javascript-nextjs" && sentry_project.this.teams == toset(["acme-org"])
    error_message = "A Next.js project owned by the given team."
  }
  assert {
    condition     = sentry_project.this.default_key == false && sentry_key.app.project == "acme"
    error_message = "The module owns the key instead of Sentry's default one."
  }
  assert {
    condition     = output.dsn == "https://abc@o1.ingest.sentry.io/2"
    error_message = "dsn is the public DSN of the app key."
  }
}
