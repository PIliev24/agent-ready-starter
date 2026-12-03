import { expect, test } from "@playwright/test";
import messages from "../messages/en.json";

// Read-only: pnpm smoke:remote runs this file against Previews and production.

test("the health probe reports a reachable database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    ok: boolean;
    adapters: Record<string, string>;
  };
  expect(body.ok).toBe(true);
  expect(Object.keys(body.adapters)).toEqual(
    expect.arrayContaining(["email", "auth", "billing", "storage"]),
  );
  expect(JSON.stringify(body)).not.toMatch(/sk_|re_|whsec_|postgres/);
});

test("the home page renders its copy from messages", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: messages.Home.headline }),
  ).toBeVisible();
  await expect(page.getByLabel(messages.Waitlist.emailLabel)).toBeVisible();
});

test("pages behind sign-in send visitors to sign in", async ({ page }) => {
  await page.goto("/notes");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fnotes$/);
});

test("cron routes refuse callers without the cron secret", async ({
  request,
}) => {
  expect((await request.get("/api/cron/cleanup")).status()).toBe(401);
});
