mock_provider "github" {
  mock_data "github_user" {
    defaults = {
      id = "4242"
    }
  }
}

variables {
  repository = "acme-app"
}

run "protects_main_with_the_three_ci_checks" {
  assert {
    condition     = toset(output.required_checks) == toset(["check", "e2e", "deploy"])
    error_message = "main must require check, e2e and deploy."
  }
  assert {
    condition     = github_branch_protection.default[0].pattern == "main"
    error_message = "Protection must guard main."
  }
  assert {
    condition     = github_branch_protection.default[0].enforce_admins && !github_branch_protection.default[0].allows_force_pushes
    error_message = "Admins must not bypass protection and force pushes must stay off."
  }
  assert {
    condition     = github_repository.this.visibility == "private"
    error_message = "Repos default to private."
  }
}

run "reviewers_off_by_default" {
  assert {
    condition     = length(github_repository_environment.infra[0].reviewers) == 0
    error_message = "No reviewers block without reviewers."
  }
}

run "infra_reviewers_become_user_ids" {
  variables {
    infra_reviewers = ["octocat"]
  }
  assert {
    condition     = github_repository_environment.infra[0].reviewers[0].users == toset([4242])
    error_message = "Reviewer usernames must resolve to numeric user ids."
  }
}

run "writes_each_secret_and_variable" {
  variables {
    actions_secrets   = { VERCEL_TOKEN = "t1", NEON_API_KEY = "t2" }
    actions_variables = { VERCEL_PROJECT_ID = "prj_1" }
  }
  assert {
    condition     = output.actions_secret_names == tolist(["NEON_API_KEY", "VERCEL_TOKEN"])
    error_message = "One secret per entry."
  }
  assert {
    condition     = github_actions_variable.this["VERCEL_PROJECT_ID"].value == "prj_1"
    error_message = "Variables keep their values."
  }
}

run "github_free_private_repo_skips_protections" {
  variables {
    protections = false
  }
  assert {
    condition     = length(output.required_checks) == 0 && output.infra_environment == null
    error_message = "Without protections there is no branch protection and no environment."
  }
}

run "rejects_unknown_visibility" {
  command = plan
  variables {
    visibility = "internal-ish"
  }
  expect_failures = [var.visibility]
}
