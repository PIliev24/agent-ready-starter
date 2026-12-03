output "zone_id" {
  description = "Zone id, or null without a zone."
  value       = one(data.cloudflare_zone.this[*].zone_id)
}

output "record_hostnames" {
  description = "Record id => hostname."
  value       = { for k, r in cloudflare_dns_record.this : k => r.name }
}

output "bucket_names" {
  description = "App bucket names."
  value       = sort([for b in cloudflare_r2_bucket.this : b.name])
}

output "s3_endpoint" {
  description = "S3 API endpoint for R2 in this account. Used by the app and the state backend."
  value       = "https://${var.account_id}.r2.cloudflarestorage.com"
}

output "state_bucket" {
  description = "Managed state bucket name, or null."
  value       = one(cloudflare_r2_bucket.state[*].name)
}
