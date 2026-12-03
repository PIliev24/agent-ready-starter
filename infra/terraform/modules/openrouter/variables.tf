variable "name" {
  description = "Key name shown in the OpenRouter dashboard."
  type        = string
}

variable "limit_usd" {
  description = "Spend limit in USD per reset period."
  type        = number
  default     = 10
  validation {
    condition     = var.limit_usd > 0
    error_message = "A key without a positive limit can spend without bound."
  }
}

variable "limit_reset" {
  description = "How often the limit resets: daily, weekly or monthly."
  type        = string
  default     = "monthly"
  validation {
    condition     = contains(["daily", "weekly", "monthly"], var.limit_reset)
    error_message = "limit_reset must be daily, weekly or monthly."
  }
}
