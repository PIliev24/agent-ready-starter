import { expect, test, type Page } from "@playwright/test";
import messages from "../messages/en.json";
import { emailsTo, linkIn, uniqueEmail } from "./outbox";

const t = messages.Notes;

async function signIn(page: Page, email: string) {
  await page.goto("/notes");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel(messages.SignIn.emailLabel).fill(email);
  await page.getByRole("button", { name: messages.SignIn.sendLink }).click();
  await expect(page.getByRole("status")).toHaveText(messages.SignIn.checkEmail);
  const [link] = await emailsTo(email, "magic_link");
  await page.goto(linkIn(link!));
  await expect(page).toHaveURL(/\/notes$/);
}

test("a user signs in by magic link and creates, edits and deletes a note", async ({
  page,
}) => {
  await signIn(page, uniqueEmail("notes"));

  await page.getByLabel(t.titleLabel).fill("First note");
  await page.getByLabel(t.bodyLabel).fill("Some details");
  await page.getByRole("button", { name: t.add }).click();
  const note = page.getByTestId("note");
  await expect(note).toHaveCount(1);
  await expect(note.getByRole("heading")).toHaveText("First note");

  await note.getByRole("button", { name: t.edit }).click();
  await note.getByLabel(t.titleLabel).fill("Renamed note");
  await note.getByRole("button", { name: t.save }).click();
  await expect(note.getByRole("heading")).toHaveText("Renamed note");

  await page.reload();
  await expect(page.getByTestId("note").getByRole("heading")).toHaveText(
    "Renamed note",
  );

  await page.getByRole("button", { name: t.delete }).click();
  await expect(page.getByTestId("note")).toHaveCount(0);
  await expect(page.getByText(t.empty)).toBeVisible();
});

test("one user never sees another user's notes", async ({ browser }) => {
  const ada = await browser.newPage();
  await signIn(ada, uniqueEmail("ada"));
  await ada.getByLabel(t.titleLabel).fill("Ada's secret");
  await ada.getByRole("button", { name: t.add }).click();
  await expect(ada.getByTestId("note")).toHaveCount(1);

  const bob = await browser.newPage();
  await signIn(bob, uniqueEmail("bob"));
  await expect(bob.getByText(t.empty)).toBeVisible();
  await expect(bob.getByText("Ada's secret")).toHaveCount(0);
});

test("the account page shows the user and says billing is off without keys", async ({
  page,
}) => {
  const email = uniqueEmail("account");
  await signIn(page, email);
  await page.getByRole("link", { name: messages.Nav.account }).click();
  await expect(page.getByTestId("email")).toHaveText(email);
  await expect(page.getByText(messages.Billing.disabled)).toBeVisible();

  await page.getByRole("button", { name: messages.Nav.signOut }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("link", { name: messages.Nav.signIn }),
  ).toBeVisible();
});
