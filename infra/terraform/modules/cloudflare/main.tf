terraform {
  required_version = ">= 1.11"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.29"
    }
  }
}

# The zone itself is added once in the dashboard (it needs a nameserver change
# at the registrar), so the module only looks it up.
data "cloudflare_zone" "this" {
  count = var.zone_name == null ? 0 : 1
  filter = {
    name = var.zone_name
  }
}

resource "cloudflare_dns_record" "this" {
  for_each = var.zone_name == null ? {} : var.records
  zone_id  = data.cloudflare_zone.this[0].zone_id
  name     = each.value.name
  type     = each.value.type
  content  = each.value.content
  proxied  = each.value.proxied
  ttl      = each.value.ttl
  priority = each.value.priority
  comment  = "managed by terraform"
}

resource "cloudflare_r2_bucket" "this" {
  for_each   = toset(var.buckets)
  account_id = var.account_id
  name       = each.value
  location   = var.r2_location
}

# The Terraform state bucket. It must exist before `terraform init`, so it is
# created once by hand (wrangler) and imported here to keep it under management.
resource "cloudflare_r2_bucket" "state" {
  count      = var.state_bucket == null ? 0 : 1
  account_id = var.account_id
  name       = var.state_bucket
  location   = var.r2_location

  lifecycle {
    prevent_destroy = true
  }
}
