variable "plans" {
  description = "Subscription plans keyed by price lookup key. unit_amount is in the smallest currency unit (cents)."
  type = map(object({
    name        = string
    unit_amount = number
    currency    = optional(string, "eur")
    interval    = optional(string, "month")
  }))
  validation {
    condition     = alltrue([for p in values(var.plans) : contains(["day", "week", "month", "year"], p.interval) && p.unit_amount >= 0])
    error_message = "interval must be day, week, month or year, and unit_amount must not be negative."
  }
}

variable "webhook_url" {
  description = "Public URL of the app's Stripe webhook route, e.g. https://www.example.com/api/webhooks/stripe."
  type        = string
  validation {
    condition     = startswith(var.webhook_url, "https://")
    error_message = "Stripe only delivers webhooks to https URLs."
  }
}

variable "webhook_events" {
  description = "Events the app's webhook handler syncs."
  type        = list(string)
  default = [
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.payment_failed",
  ]
}
