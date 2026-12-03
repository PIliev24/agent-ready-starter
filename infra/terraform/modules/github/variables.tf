variable "repository" {
  description = "Repository name without the owner, e.g. \"acme-app\"."
  type        = string
}

variable "description" {
  description = "One-line repository description."
  type        = string
  default     = ""
}

variable "visibility" {
  description = "\"private\" or \"public\"."
  type        = string
  default     = "private"
  validation {
    condition     = contains(["private", "public"], var.visibility)
    error_message = "visibility must be \"private\" or \"public\"."
  }
}

variable "protections" {
  description = "Branch protection and the infra environment. Set false on GitHub Free with a private repo, which supports neither."
  type        = bool
  default     = true
}

variable "default_branch" {
  description = "Branch that branch protection guards."
  type        = string
  default     = "main"
}

variable "required_checks" {
  description = "Status checks a PR needs before merge. They match the job names in ci.yml and deploy.yml."
  type        = list(string)
  default     = ["check", "e2e", "deploy"]
}

variable "infra_environment" {
  description = "GitHub environment the infra apply job runs in."
  type        = string
  default     = "infra"
}

variable "infra_reviewers" {
  description = "GitHub usernames that must approve an infra apply. Empty turns required reviewers off (needed on plans without them)."
  type        = list(string)
  default     = []
}

variable "actions_secrets" {
  description = "Repository Actions secrets, name => value."
  type        = map(string)
  default     = {}
  sensitive   = true
}

variable "actions_variables" {
  description = "Repository Actions variables, name => value. Not secret."
  type        = map(string)
  default     = {}
}
