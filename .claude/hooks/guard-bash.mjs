// PreToolUse hook for Bash. Exit 2 blocks the command and shows the reason to the agent.
// The same rules hold without Claude Code: lefthook blocks pushes to main, and
// scripts/database-guard.ts refuses hosted databases.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Each rule: a test on the command, and why it is refused. */
const rules = [
  {
    test: (cmd, branch) =>
      /\bgit\s+push\b/.test(cmd) &&
      (/(^|[\s:+])(refs\/heads\/)?main(\s|$)/.test(
        cmd.replace(/^.*?\bgit\s+push\b/, " "),
      ) ||
        (branch === "main" && !/\bgit\s+push\b[^;&|]*\s\S+\s+\S+/.test(cmd))),
    reason:
      "Pushing to main is blocked. Push a branch and open a PR; main changes only through merged PRs.",
  },
  {
    test: (cmd) => /\bgit\s+(push|commit)\b[^;&|]*\s--no-verify\b/.test(cmd),
    reason:
      "--no-verify skips the lefthook gates. Fix the failing check instead.",
  },
  {
    test: (cmd) => /\bALLOW_PRODUCTION_DB=1\b/.test(cmd),
    reason:
      "ALLOW_PRODUCTION_DB is for the human only. Use pnpm db:local or the Neon dev branch.",
  },
  {
    test: (cmd) =>
      /\b(terraform|tofu)\b[^;&|]*\s(apply|destroy|import)\b/.test(cmd),
    reason:
      "Agents never apply infra changes. Run terraform plan and hand the plan to the human.",
  },
  {
    test: (cmd) =>
      /\bvercel(@[\w.-]+)?\s+([^;&|]*\s)?(--prod\b|promote\b)/.test(cmd),
    reason:
      "Production deploys go through the Deploy workflow after the human's go. See the verify-deployment skill.",
  },
];

/** Returns the reason to refuse `command`, or null to allow it. */
export function refusal(command, branch) {
  return rules.find((rule) => rule.test(command, branch))?.reason ?? null;
}

function currentBranch() {
  try {
    return execSync("git branch --show-current", { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let command = "";
  try {
    command = JSON.parse(readFileSync(0, "utf8"))?.tool_input?.command ?? "";
  } catch {
    process.exit(0);
  }
  const reason = refusal(command, currentBranch());
  if (reason) {
    process.stderr.write(`${reason}\n`);
    process.exit(2);
  }
}
