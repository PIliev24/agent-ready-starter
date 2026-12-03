terraform {
  required_version = ">= 1.11"
  required_providers {
    neon = {
      source  = "neondatabase/neon"
      version = "0.19.0-beta.4"
    }
  }
}

# Role passwords never reach state: the live root reads connection strings
# through the ephemeral neon_connection_uri resource.
resource "neon_project" "this" {
  name          = var.name
  org_id        = var.org_id
  region_id     = var.region
  pg_version    = var.pg_version
  database_name = var.database_name
  database_user = var.owner_role

  branch = {
    name = "main"
  }
}

# Extra roles are created on main before dev branches off, so dev inherits them.
# Grants are SQL, kept in migrations.
resource "neon_role" "extra" {
  for_each   = toset(var.extra_roles)
  project_id = neon_project.this.id
  branch_id  = neon_project.this.branch.id
  name       = each.value
}

resource "neon_branch" "dev" {
  project_id = neon_project.this.id
  parent_id  = neon_project.this.branch.id
  name       = "dev"

  depends_on = [neon_role.extra]
}

resource "neon_endpoint" "dev" {
  project_id = neon_project.this.id
  branch_id  = neon_branch.dev.id
  type       = "read_write"
}
