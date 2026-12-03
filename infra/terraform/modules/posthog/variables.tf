variable "name" {
  description = "PostHog project name."
  type        = string
}

variable "organization_id" {
  description = "PostHog organization id or slug. Null uses the provider default (POSTHOG_ORGANIZATION_ID)."
  type        = string
  default     = null
}

variable "region" {
  description = "PostHog Cloud region, \"eu\" or \"us\". Must match the provider host."
  type        = string
  default     = "eu"
  validation {
    condition     = contains(["eu", "us"], var.region)
    error_message = "region must be eu or us."
  }
}

variable "timezone" {
  description = "Project timezone for reports."
  type        = string
  default     = "UTC"
}
