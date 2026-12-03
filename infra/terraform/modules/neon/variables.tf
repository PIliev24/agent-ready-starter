variable "name" {
  description = "Neon project name, usually the app slug."
  type        = string
}

variable "org_id" {
  description = "Neon organization id (org-...). Null uses the API key's default organization."
  type        = string
  default     = null
}

variable "region" {
  description = "Neon region id. Keep it next to the Vercel function region (fra1 pairs with aws-eu-central-1)."
  type        = string
  default     = "aws-eu-central-1"
}

variable "pg_version" {
  description = "Postgres major version."
  type        = number
  default     = 17
}

variable "database_name" {
  description = "Database the app uses on every branch."
  type        = string
  default     = "app"
}

variable "owner_role" {
  description = "Role that owns the database. Migrations and the app connect as this role."
  type        = string
  default     = "app_owner"
}

variable "extra_roles" {
  description = "Additional roles to create on main (and inherit on dev), e.g. a read-only analytics role."
  type        = list(string)
  default     = []
}
