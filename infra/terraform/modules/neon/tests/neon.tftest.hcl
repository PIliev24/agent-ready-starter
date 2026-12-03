mock_provider "neon" {
  mock_resource "neon_project" {
    defaults = {
      id     = "proj-mock"
      branch = { id = "br-main" }
    }
  }
  mock_resource "neon_branch" {
    defaults = {
      id = "br-dev"
    }
  }
}

variables {
  name = "acme"
}

run "creates_main_and_a_dev_branch_off_it" {
  assert {
    condition     = neon_project.this.branch.name == "main"
    error_message = "The default branch must be called main."
  }
  assert {
    condition     = neon_branch.dev.name == "dev" && neon_branch.dev.parent_id == "br-main"
    error_message = "dev must branch from main."
  }
  assert {
    condition     = neon_endpoint.dev.branch_id == "br-dev" && neon_endpoint.dev.type == "read_write"
    error_message = "dev needs its own read-write compute."
  }
}

run "owner_role_and_database_defaults" {
  assert {
    condition     = output.owner_role == "app_owner" && output.database_name == "app"
    error_message = "Owner role and database name must default to app_owner/app."
  }
  assert {
    condition     = neon_project.this.region_id == "aws-eu-central-1"
    error_message = "Default region pairs with Vercel fra1."
  }
}

run "extra_roles_live_on_main" {
  variables {
    extra_roles = ["analytics_ro"]
  }
  assert {
    condition     = neon_role.extra["analytics_ro"].branch_id == "br-main"
    error_message = "Extra roles are created on main so dev inherits them."
  }
}
