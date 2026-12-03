output "price_ids" {
  description = "Lookup key => price id."
  value       = { for k, p in stripe_price.this : k => p.id }
}

output "webhook_secret" {
  description = "Signing secret (whsec_...). Goes to STRIPE_WEBHOOK_SECRET."
  value       = stripe_webhook_endpoint.app.secret
  sensitive   = true
}

output "webhook_url" {
  description = "Where Stripe delivers events."
  value       = stripe_webhook_endpoint.app.url
}
