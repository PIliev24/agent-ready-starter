---
name: merge-gate
description: Gates and merges a PR on its GitHub checks (check, e2e, deploy) and its Greptile review, with pnpm ci:local as the fallback when Actions cannot run. Use when merging a PR, when asked whether a PR is ready to merge, or when gh pr checks shows jobs that failed or never started.
---

# Merge gate

Full CI runs on PRs except those targeting `integration/v2`. Its three required checks are the merge gate. `pnpm ci:local` is the fallback when Actions cannot run.

## Small-batch review

Create `dev` from `main` if absent, then `integration/v2` from updated `dev`. Branch each `batch/v2/<topic>` from the fetched integration tip. Keep at most three review PRs open. Open each against `integration/v2`, include test results and get human approval before merging. Keep formatting, lint, typecheck and related tests at commit. Run targeted tests for changes outside their coverage. Only matching single feature pushes can omit the duplicate full check.

For this exact base only, skip the CI gate and release steps below. No automatic app preview runs. Preserve existing review requirements. Never retarget a reviewed PR to promote it. Open a new `integration/v2` → `dev` PR at the milestone, then a separate `dev` → `main` PR after acceptance. Keep the starter’s squash-only policy. Use temporary promotion branches cut from each source tip to preserve shared branches. After promotion, reconcile shared branches before new work. Require all three checks on each promotion head. Production stays manual.

## Gate

1. Read the checks on the PR head:

   ```bash
   gh pr checks <n>
   gh pr view <n> --json headRefOid,reviewDecision
   ```

   Pass means `check`, `e2e` and `deploy` all pass on the current head. A new commit needs new checks.

2. On a failure, read the log with `gh run view <run id> --log-failed`, fix the cause on the branch and push. Playwright traces upload as the `playwright-traces` and `preview-smoke-traces` artifacts.

3. A docs-only PR (`docs/`, `knowledge/`, `.claude/`, `*.md`) passes `e2e` without building. That counts as a pass.

4. Before the repo is linked to Vercel (no `VERCEL_PROJECT_ID` variable), `deploy` passes with "previews are off" in its summary. After setup it must really deploy.

## Greptile

Greptile reviews every PR in advisory mode. It never blocks the merge, but you answer every comment before you merge:

```bash
gh api repos/{owner}/{repo}/pulls/<n>/comments --jq '.[] | select(.user.login | test("greptile"; "i")) | {id, path, line, body}'
```

- Judge each comment on its merits. If it is right, fix it and reply with the commit. If it is wrong, reply with one sentence saying why.
- Reply in the thread: `gh api repos/{owner}/{repo}/pulls/<n>/comments/<id>/replies -f body='<reply>'`.
- A comment with no reply blocks the merge the same way a red check does.

## Fallback: ci:local

Use this only when Actions cannot run, for example jobs that never start or fail in seconds with no steps (billing, outage).

1. Make a clean worktree at the PR head. It must have no `.env.local`. `ci:local` refuses to run if it finds one.

   ```bash
   git fetch origin
   git worktree add <path> origin/<branch>
   ```

2. From the worktree, with ports no other run uses:

   ```bash
   PG_PORT=55441 E2E_PORT=3141 pnpm ci:local
   ```

   It runs `pnpm check`, the standards audit, one `pnpm build` and the e2e suite against a throwaway Docker Postgres.

3. Pass means the last line is `ci-local: all passed at <sha>`, and `<sha>` is the PR head. Comment that line on the PR. For `deploy`, deploy the commit as a Preview by hand and run the smoke test (`verify-deployment` skill).

## Push

The lefthook pre-push hook and the Claude Code bash guard refuse pushes to `main`, and pre-push normally runs `pnpm check`. Push branches. Never use `--no-verify`.

## Merge

```bash
gh pr merge <n> --squash --delete-branch
```

Closing a preview PR deletes its Neon branch (the `cleanup` job). A merge to main deploys nothing. Production needs the human's go: use the `verify-deployment` skill.
