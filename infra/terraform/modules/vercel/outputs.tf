output "project_id" {
  description = "Vercel project id. CI reads it as VERCEL_PROJECT_ID."
  value       = vercel_project.this.id
}

output "team_id" {
  description = "Vercel team id. CI reads it as VERCEL_ORG_ID."
  value       = vercel_project.this.team_id
}

output "env_names" {
  description = "Names of the environment variables this module manages."
  value       = sort(distinct([for v in vercel_project_environment_variable.this : v.key]))
}

output "domains" {
  description = "Every domain attached to the project, the production domain first."
  value       = tolist(concat([for d in vercel_project_domain.primary : d.domain], [for d in vercel_project_domain.redirect : d.domain]))
}

output "automation_bypass_secret" {
  description = "Deployment Protection bypass secret. CI reads it as VERCEL_AUTOMATION_BYPASS_SECRET."
  value       = vercel_project_protection_bypass.ci.secret
  sensitive   = true
}
