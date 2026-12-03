import { expect, test } from "@playwright/test";
import messages from "../messages/en.json";
import { emailsTo, uniqueEmail } from "./outbox";

test("a visitor joins the waitlist once and gets one confirmation", async ({
  page,
}) => {
  const email = uniqueEmail("waitlist");

  await page.goto("/");
  await page.getByLabel(messages.Waitlist.emailLabel).fill(email);
  await page.getByRole("button", { name: messages.Waitlist.submit }).click();
  await expect(page.getByRole("status")).toHaveText(messages.Waitlist.joined);

  const [confirmation] = await emailsTo(email, "waitlist_confirm");
  expect(confirmation?.subject).toBe(messages.Email.waitlist.subject);

  await page.goto("/");
  await page.getByLabel(messages.Waitlist.emailLabel).fill(email.toUpperCase());
  await page.getByRole("button", { name: messages.Waitlist.submit }).click();
  await expect(page.getByRole("status")).toHaveText(
    messages.Waitlist.alreadyJoined,
  );
  expect(await emailsTo(email, "waitlist_confirm")).toHaveLength(1);
});

test("a malformed email shows a translated error", async ({ page }) => {
  await page.goto("/");
  // The browser's own check accepts a host without a dot; the server does not.
  await page.getByLabel(messages.Waitlist.emailLabel).fill("ada@localhost");
  await page.getByRole("button", { name: messages.Waitlist.submit }).click();
  // Next's route announcer is an empty alert outside <main>.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    messages.Errors.invalidEmail,
  );
});
