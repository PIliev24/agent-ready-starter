output "project_id" {
  description = "Neon project id. CI reads it as NEON_PROJECT_ID to create a branch per PR."
  value       = neon_project.this.id
}

output "main_branch_id" {
  description = "Production branch id."
  value       = neon_project.this.branch.id
}

output "main_endpoint_id" {
  description = "Read-write compute on main."
  value       = neon_project.this.primary_compute.id
}

output "dev_branch_id" {
  description = "Shared development branch id. Previews and local dev use it."
  value       = neon_branch.dev.id
}

output "dev_endpoint_id" {
  description = "Read-write compute on dev."
  value       = neon_endpoint.dev.id
}

output "dev_host" {
  description = "Pooled host of the dev branch. Local commands accept it as DEV_DATABASE_HOST."
  value       = neon_endpoint.dev.host_pooler
}

output "database_name" {
  description = "Database name on every branch."
  value       = neon_project.this.database_name
}

output "owner_role" {
  description = "Role that owns the database."
  value       = neon_project.this.database_user
}
