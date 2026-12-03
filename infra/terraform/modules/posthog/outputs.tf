output "project_id" {
  description = "PostHog project id."
  value       = posthog_project.this.id
}

output "project_api_key" {
  description = "Project key (phc_...). Goes to NEXT_PUBLIC_POSTHOG_KEY; public by design."
  value       = nonsensitive(posthog_project.this.api_token)
}

output "ingest_host" {
  description = "Ingestion host. Goes to NEXT_PUBLIC_POSTHOG_HOST."
  value       = local.ingest_hosts[var.region]
}
