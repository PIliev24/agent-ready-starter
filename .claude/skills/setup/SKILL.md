---
name: setup
description: Sets up a new project from the agent-ready-starter template, or resumes a setup in progress. Interviews the founder, creates the private repo, provisions services by CLI or Terraform, and finishes with a green first PR, a production deploy the founder dispatches, Linear issues, a "live" post in Slack, and a cost summary. Use when the user says "set up a new project", "/setup", points at SETUP.md, or the folder has a setup-state.json.
---

# Setup

`SETUP.md` at the repo root is the procedure. This skill is the entry point. It tells you where to start and which scripts to use. Follow `SETUP.md` step by step and do not skip its done-checks.

## Start or resume

1. Look for `setup-state.json` in the current folder.
2. If it exists and the folder has `.claude/skills/setup/scripts`, run these from the repo root:
   ```sh
   node .claude/skills/setup/scripts/state.mjs check
   node .claude/skills/setup/scripts/state.mjs next
   ```
   Resume at the step that `next` prints. If it prints `all done`, tell the user setup is finished and show the summary again.
3. If it exists but the scripts are missing, the `repo` step has not run. Resume at the first step in the file that is not `done`.
4. If it does not exist, start at step 1, `prereqs`.
5. If this folder is a clone of the template itself, the `repo` step makes the project folder next to it.

Read `SETUP.md` from this repo. Without a clone, read it from the template repo that the user named.

## Scripts

All three scripts run with Node and no dependencies. Run them from the repo root.

| Script                                                    | Use it to                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `state.mjs next`, `list`, `mark <step> <status>`, `check` | Read and update `setup-state.json`. `mark` refuses values shaped like secrets. Step order comes from `setup-state.schema.json`. |
| `env.mjs missing`                                         | List keys that `.env.example` names and `.env.local` leaves empty.                                                              |
| `<cmd> \| env.mjs set KEY`                                | Write a key into `.env.local` from stdin, without printing it.                                                                  |
| `env.mjs push gh-secret\|gh-var\|vercel:<env> KEY ...`    | Copy keys from `.env.local` to GitHub or Vercel on stdin.                                                                       |
| `env.mjs exec KEY ... -- cmd`                             | Run one command with those keys in its environment.                                                                             |
| `check-costs.mjs docs/costs.md`                           | Flag cost rows whose "last checked" date is older than 90 days.                                                                 |

`bash .claude/skills/setup/scripts/test.sh` tests all three.

## Hard rules

- No key, token, or password ever goes into the chat, `setup-state.json`, or a commit. Never print `.env.local`.
- The founder runs every login as a `!` command. The founder runs the first `terraform apply` and the production deploy. You never apply infra and never deploy to production.
- Ask before you install a tool or create anything that costs money.
- Run each step's done-check before its actions. A passing check means the step is done, whatever the state file says.

## Other skills

- Terraform path: the `infra` skill owns step 7.
- Merging the first PR: the `merge-gate` skill.
- A private overlay skill may add the owner's own defaults on top of `SETUP.md`. When one is loaded, apply its rules where they differ.
