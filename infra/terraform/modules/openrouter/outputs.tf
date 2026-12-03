output "api_key" {
  description = "Runtime key. Goes to OPENROUTER_API_KEY."
  value       = openrouter_api_key.app.key
  sensitive   = true
}

output "limit_usd" {
  description = "Spend limit in USD."
  value       = openrouter_api_key.app.limit
}
