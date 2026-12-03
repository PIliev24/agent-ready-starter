import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { refusal as check } from "../.claude/hooks/guard-bash.mjs";

describe("guard-bash hook", () => {
  it.each([
    ["git push origin main", "feature"],
    ["git push origin HEAD:main", "feature"],
    ["git push -u origin refs/heads/main", "feature"],
    ["git push", "main"],
    ["git push --force origin main", "feature"],
    ["git commit -m x --no-verify", "feature"],
    ["ALLOW_PRODUCTION_DB=1 pnpm db:migrate", "feature"],
    ["cd infra/terraform/live && terraform apply", "feature"],
    ["terraform -chdir=infra apply -auto-approve", "feature"],
    ["pnpm dlx vercel@65.2.0 deploy --prod", "feature"],
    ["vercel promote https://x.vercel.app", "feature"],
  ])("blocks %s (on %s)", (command, branch) => {
    expect(check(command, branch)).not.toBeNull();
  });

  it.each([
    ["git push -u origin feat/notes", "feat/notes"],
    ["git push", "feat/notes"],
    ["git push origin feat/maintenance-window", "feat/x"],
    ["git commit -m 'fix main menu'", "feat/x"],
    ["terraform plan", "feat/x"],
    ["pnpm dlx vercel@65.2.0 deploy", "feat/x"],
    ["pnpm check", "main"],
  ])("allows %s (on %s)", (command, branch) => {
    expect(check(command, branch)).toBeNull();
  });

  it("exits 2 with the reason when Claude Code pipes a blocked command", () => {
    const result = spawnSync(
      "node",
      [resolve(".claude/hooks/guard-bash.mjs")],
      {
        input: JSON.stringify({
          tool_input: { command: "git push origin main" },
        }),
        encoding: "utf8",
      },
    );
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Pushing to main is blocked");
  });
});
