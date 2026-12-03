variable "name" {
  description = "Vercel project name."
  type        = string
}

variable "region" {
  description = "Default function region. fra1 sits next to Neon aws-eu-central-1."
  type        = string
  default     = "fra1"
}

variable "env" {
  description = "Environment variables keyed by NAME, or by any unique id with the name in `key` (the same name with a different value per target). Targets are production, preview and/or development. Ephemeral values (database URLs) go through value_wo in the live root instead."
  type = map(object({
    key       = optional(string)
    value     = string
    targets   = list(string)
    sensitive = optional(bool, true)
  }))
  default   = {}
  sensitive = true

  validation {
    condition = alltrue([
      for v in values(var.env) : length(v.targets) > 0 && alltrue([for t in v.targets : contains(["production", "preview", "development"], t)])
    ])
    error_message = "Each variable needs at least one target out of production, preview, development."
  }
}

variable "domain" {
  description = "Production domain, e.g. \"www.example.com\". Null keeps the project on its vercel.app host."
  type        = string
  default     = null
}

variable "redirect_domains" {
  description = "Domains that 308-redirect to the production domain, e.g. the apex."
  type        = list(string)
  default     = []
}
