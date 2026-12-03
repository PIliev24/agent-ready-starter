output "dsn" {
  description = "Public DSN. Goes to NEXT_PUBLIC_SENTRY_DSN; safe in the browser by design."
  value       = nonsensitive(sentry_key.app.dsn["public"])
}

output "project_slug" {
  description = "Sentry project slug (SENTRY_PROJECT for source map uploads)."
  value       = sentry_project.this.slug
}
