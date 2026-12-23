import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { keyboardDrag } from "./helpers/drag";
import { alertDialog, apiGet, byName, dialog, toast, type DealRow } from "./helpers/records";

const entries = (page: Page) => page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry");
const entry = (page: Page, text: string) => entries(page).filter({ hasText: text });

async function openDeal(page: Page, name: string) {
  const deal = byName(await apiGet<DealRow[]>(page, "/deals"), name);
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(entries(page).first()).toBeVisible();
  return deal;
}

async function logActivity(page: Page, type: "Note" | "Call" | "Email", description: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity");
  await form.getByText(type, { exact: true }).click();
  await form.getByLabel(/^Description/).fill(description);
  if (followUp) await form.getByLabel(/^Follow-up date/).fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page)).toHaveText(new RegExp(`${type} logged`));
  await expect(form).toBeHidden();
}

const inDays = (today: string, days: number) => {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
};

test("a note with a follow-up logged on a deal comes first, and shows on its main contact's timeline", async ({
  page,
}) => {
  const { today } = await apiGet<{ today: string }>(page, "/stages");
  const deal = await openDeal(page, "Fleet tracking rollout");
  await logActivity(page, "Note", "Asked for the fleet list", inDays(today, 3));
  await expect(entries(page).first()).toContainText("Asked for the fleet list");
  await expect(entries(page).first()).toContainText("Note · Today");
  await expect(entries(page).first()).toContainText("In 3 days");

  await page.getByRole("link", { name: "Leila Fischer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Leila Fischer" })).toBeVisible();
  await expect(entries(page).first()).toContainText("Asked for the fleet list");
  await expect(entries(page).first().getByRole("link", { name: deal.name })).toBeVisible();
});

test("a call logged on a contact comes first, and can be edited and deleted", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Leila Fischer" }).click();
  await expect(entries(page).first()).toBeVisible();
  const before = await entries(page).count();
  await logActivity(page, "Call", "Called about the depot move");
  await expect(entries(page)).toHaveCount(before + 1);
  await expect(entries(page).first()).toContainText("Called about the depot move");
  await expect(entries(page).first()).toContainText("Call · Today");

  await page.getByRole("button", { name: "Edit activity: Called about the depot move" }).click();
  const form = dialog(page, "Edit activity");
  await expect(form.getByLabel(/^Description/)).toHaveValue("Called about the depot move");
  await form.getByLabel(/^Description/).fill("Called about the depot move in March");
  await form.getByText("Email", { exact: true }).click();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toHaveText(/Activity saved/);
  await expect(entries(page).first()).toContainText("Called about the depot move in March");
  await expect(entries(page).first()).toContainText("Email · Today");

  await page.getByRole("button", { name: "Delete activity: Called about the depot move in March" }).click();
  await alertDialog(page, "Delete this activity?").getByRole("button", { name: "Delete activity" }).click();
  await expect(toast(page)).toHaveText(/Activity deleted/);
  await expect(entries(page)).toHaveCount(before);
  await page.reload();
  await expect(entries(page)).toHaveCount(before);
});

test("a follow-up can be marked done and not done again", async ({ page }) => {
  const { today } = await apiGet<{ today: string }>(page, "/stages");
  await openDeal(page, "Fleet tracking rollout");
  await logActivity(page, "Email", "Send the fleet contract", today);
  const sent = entry(page, "Send the fleet contract");
  await expect(sent).toContainText("Follow up");
  await page.getByRole("button", { name: "Mark done: Send the fleet contract" }).click();
  await expect(toast(page)).toHaveText(/Follow-up marked done/);
  await expect(sent).toContainText("Follow-up done");
  await page.reload();
  await expect(sent).toContainText("Follow-up done");
  await page.getByRole("button", { name: "Mark not done: Send the fleet contract" }).click();
  await expect(sent).toContainText("Follow up");
  await expect(sent).toContainText("Today");
});

test("a drag on the pipeline adds a stage change entry, with no edit or delete buttons", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.getByTestId("deal-card").filter({ hasText: "Fleet tracking rollout" });
  await keyboardDrag(page, card, ["ArrowRight"]);
  await expect(page.getByTestId("column-qualified").getByText("Fleet tracking rollout")).toBeVisible();
  await expect
    .poll(async () => byName(await apiGet<DealRow[]>(page, "/deals"), "Fleet tracking rollout").stage)
    .toBe("qualified");

  await card.click();
  const change = entries(page).first();
  await expect(change).toHaveAttribute("data-kind", "stage_change");
  await expect(change).toContainText("Moved from New to Qualified");
  await expect(change.getByRole("button")).toHaveCount(0);
});
