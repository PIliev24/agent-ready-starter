variable "account_id" {
  description = "Cloudflare account id (dashboard sidebar). Also the R2_ACCOUNT_ID the app uses."
  type        = string
}

variable "zone_name" {
  description = "DNS zone, e.g. \"example.com\". Null skips DNS (no custom domain yet)."
  type        = string
  default     = null
}

variable "records" {
  description = "DNS records keyed by a stable id. ttl 1 means automatic."
  type = map(object({
    name     = string
    type     = string
    content  = string
    proxied  = optional(bool, false)
    ttl      = optional(number, 1)
    priority = optional(number)
  }))
  default = {}
}

variable "buckets" {
  description = "R2 buckets for the app, e.g. [\"acme-uploads\"]."
  type        = list(string)
  default     = []
}

variable "state_bucket" {
  description = "R2 bucket that holds Terraform state. Null leaves it unmanaged."
  type        = string
  default     = null
}

variable "r2_location" {
  description = "R2 location hint: apac, eeur, enam, weur, wnam or oc. Only honored when a bucket is created."
  type        = string
  default     = "weur"
  validation {
    condition     = contains(["apac", "eeur", "enam", "weur", "wnam", "oc"], var.r2_location)
    error_message = "r2_location must be one of apac, eeur, enam, weur, wnam, oc."
  }
}
