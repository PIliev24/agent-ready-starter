variable "organization" {
  description = "Sentry organization slug."
  type        = string
}

variable "team" {
  description = "Existing Sentry team slug that owns the project. New orgs have one named after the org."
  type        = string
}

variable "name" {
  description = "Project name and slug, usually the app slug."
  type        = string
}
