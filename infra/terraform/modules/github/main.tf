terraform {
  required_version = ">= 1.11"
  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }
}

# The repo already exists (`gh repo create --template`), so the live root imports it.
resource "github_repository" "this" {
  name                        = var.repository
  description                 = var.description
  visibility                  = var.visibility
  has_issues                  = true
  has_wiki                    = false
  has_projects                = false
  allow_merge_commit          = false
  allow_rebase_merge          = false
  allow_squash_merge          = true
  allow_auto_merge            = true
  delete_branch_on_merge      = true
  squash_merge_commit_title   = "PR_TITLE"
  squash_merge_commit_message = "PR_BODY"
  archive_on_destroy          = true
}

resource "github_repository_vulnerability_alerts" "this" {
  repository = github_repository.this.name
  enabled    = true
}

# No direct push to the default branch: every change lands through a PR with green checks.
resource "github_branch_protection" "default" {
  count                   = var.protections ? 1 : 0
  repository_id           = github_repository.this.node_id
  pattern                 = var.default_branch
  enforce_admins          = true
  allows_force_pushes     = false
  allows_deletions        = false
  required_linear_history = true

  required_status_checks {
    strict   = false
    contexts = var.required_checks
  }

  required_pull_request_reviews {
    required_approving_review_count = 0
  }
}

data "github_user" "reviewer" {
  for_each = toset(var.infra_reviewers)
  username = each.value
}

# The infra workflow's apply job runs in this environment. An empty reviewer list
# leaves required reviewers off.
resource "github_repository_environment" "infra" {
  count       = var.protections ? 1 : 0
  repository  = github_repository.this.name
  environment = var.infra_environment

  dynamic "reviewers" {
    for_each = length(var.infra_reviewers) > 0 ? [1] : []
    content {
      users = [for u in data.github_user.reviewer : tonumber(u.id)]
    }
  }

  deployment_branch_policy {
    protected_branches     = true
    custom_branch_policies = false
  }
}

resource "github_actions_secret" "this" {
  for_each    = nonsensitive(toset(keys(var.actions_secrets)))
  repository  = github_repository.this.name
  secret_name = each.key
  value       = var.actions_secrets[each.key]
}

resource "github_actions_variable" "this" {
  for_each      = var.actions_variables
  repository    = github_repository.this.name
  variable_name = each.key
  value         = each.value
}
