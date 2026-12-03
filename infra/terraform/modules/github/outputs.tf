output "full_name" {
  description = "owner/name of the repository."
  value       = github_repository.this.full_name
}

output "html_url" {
  description = "Repository URL."
  value       = github_repository.this.html_url
}

output "required_checks" {
  description = "Checks branch protection requires on the default branch. Empty without protections."
  value       = toset(flatten([for p in github_branch_protection.default : p.required_status_checks[0].contexts]))
}

output "actions_secret_names" {
  description = "Names of the Actions secrets this module manages."
  value       = sort(keys(github_actions_secret.this))
}

output "infra_environment" {
  description = "Environment name the infra apply job uses, or null without protections."
  value       = one(github_repository_environment.infra[*].environment)
}
