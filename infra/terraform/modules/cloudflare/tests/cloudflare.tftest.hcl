mock_provider "cloudflare" {
  mock_data "cloudflare_zone" {
    defaults = {
      zone_id = "zone-mock"
    }
  }
}

variables {
  account_id = "acct123"
}

run "buckets_only_without_a_zone" {
  variables {
    buckets = ["acme-uploads"]
  }
  assert {
    condition     = output.bucket_names == tolist(["acme-uploads"]) && cloudflare_r2_bucket.this["acme-uploads"].account_id == "acct123"
    error_message = "Each bucket lands in the given account."
  }
  assert {
    condition     = output.zone_id == null && length(cloudflare_dns_record.this) == 0
    error_message = "No zone means no lookups and no records."
  }
  assert {
    condition     = length(cloudflare_r2_bucket.state) == 0
    error_message = "The state bucket stays unmanaged unless named."
  }
  assert {
    condition     = output.s3_endpoint == "https://acct123.r2.cloudflarestorage.com"
    error_message = "Endpoint follows the account id."
  }
}

run "records_go_into_the_looked_up_zone" {
  variables {
    zone_name = "example.com"
    records = {
      apex = { name = "example.com", type = "A", content = "76.76.21.21" }
      www  = { name = "www.example.com", type = "CNAME", content = "cname.vercel-dns.com" }
    }
  }
  assert {
    condition     = cloudflare_dns_record.this["www"].zone_id == "zone-mock" && cloudflare_dns_record.this["apex"].zone_id == "zone-mock"
    error_message = "Records belong to the zone looked up by name."
  }
  assert {
    condition     = !cloudflare_dns_record.this["www"].proxied && cloudflare_dns_record.this["www"].ttl == 1
    error_message = "Records default to DNS-only with automatic TTL (Vercel terminates TLS)."
  }
}

run "manages_the_state_bucket_when_named" {
  variables {
    state_bucket = "acme-tfstate"
  }
  assert {
    condition     = cloudflare_r2_bucket.state[0].name == "acme-tfstate"
    error_message = "The state bucket is managed once named."
  }
}

run "rejects_unknown_location" {
  command = plan
  variables {
    r2_location = "mars"
  }
  expect_failures = [var.r2_location]
}
