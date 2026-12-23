import { expect, test } from "./fixtures";
import {
  alertDialog,
  apiGet,
  byName,
  dialog,
  pick,
  row,
  rowCount,
  rows,
  shownDate,
  toast,
  type DealRow,
} from "./helpers/records";

test.describe("with the sample data", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/deals");
    await expect(rows(page).first()).toBeVisible();
  });

  test("the table has seven columns and search finds organization and contact names", async ({ page }) => {
    const headings = await page.locator("main table thead th").allTextContents();
    expect(headings.slice(0, 7)).toEqual([
      "Name",
      "Organization",
      "Main contact",
      "Stage",
      "Value",
      "Probability",
      "Close date",
    ]);
    await expect(rowCount(page)).toHaveText("1–50 of 70");
    const search = page.getByPlaceholder("Search deals");
    await search.fill("harbor lane");
    await expect(rows(page)).toHaveCount(3);
    await search.fill("leila fischer");
    await expect(row(page, "Fleet tracking rollout")).toBeVisible();
  });

  test("a won deal shows its actual close date, an open one its expected date, and a late one the badge", async ({
    page,
  }) => {
    const deals = await apiGet<DealRow[]>(page, "/deals");
    const won = byName(deals, "Delivery routing");
    const open = byName(deals, "Fleet tracking rollout");
    const late = deals.find((d) => d.is_late)!;
    const search = page.getByPlaceholder("Search deals");

    await search.fill(won.name);
    await expect(row(page, won.name).locator("td").nth(6)).toHaveText(shownDate(won.actual_close_date!));
    await search.fill(open.name);
    await expect(row(page, open.name).locator("td").nth(6)).toHaveText(shownDate(open.expected_close_date));
    await search.fill(late.name);
    await expect(row(page, late.name).locator("td").nth(6)).toHaveText(`Late${shownDate(late.expected_close_date)}`);

    await page.getByRole("link", { name: late.name, exact: true }).click();
    await expect(page.getByTestId("deal-close-date")).toContainText("Late");
  });

  test("the deal's page shows its details, organization, main contact and timeline", async ({ page }) => {
    await page.getByPlaceholder("Search deals").fill("fleet tracking");
    await page.getByRole("link", { name: "Fleet tracking rollout" }).click();
    await expect(page).toHaveURL(/\/deals\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Fleet tracking rollout" })).toBeVisible();
    for (const heading of ["Details", "Organization", "Main contact", "Timeline"]) {
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    }
    await expect(page.getByText("$64,000").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Leila Fischer" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Harbor Lane Freight" }).first()).toBeVisible();
  });

  test("editing the stage fills in the usual probability, and choosing Won asks for the date, cancel keeping the old stage", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Edit Fleet tracking rollout" }).click();
    const form = dialog(page, "Edit Fleet tracking rollout");
    const stage = form.getByLabel(/^Stage/);
    await expect(stage).toHaveValue("new");
    await stage.selectOption("proposal");
    await expect(form.getByLabel(/^Probability/)).toHaveValue("50");

    await stage.selectOption("won");
    const ask = dialog(page, "When was it won?");
    await expect(ask).toBeVisible();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(ask).toBeHidden();
    await expect(form).toBeVisible();
    await expect(stage).toHaveValue("proposal");

    await form.getByRole("button", { name: "Save" }).click();
    await expect(toast(page)).toHaveText(/Deal saved/);
    await expect(row(page, "Fleet tracking rollout")).toContainText("Proposal");
    await expect(row(page, "Fleet tracking rollout")).toContainText("50%");
    await page.reload();
    await expect(row(page, "Fleet tracking rollout")).toContainText("Proposal");
  });

  test("a deal added as Won takes the date in its form, with no second dialog", async ({ page }) => {
    await page.getByRole("button", { name: "Add deal" }).click();
    const form = dialog(page, "Add deal");
    await form.getByLabel(/^Name/).fill("Harbor yard cameras");
    await pick(page, /^Organization/, "harbor", "Harbor Lane Freight");
    await form.getByLabel(/^Value/).fill("12,500");
    await form.getByLabel(/^Stage/).selectOption("won");
    await expect(form.getByLabel(/^Probability/)).toHaveValue("100");
    const today = (await apiGet<{ today: string }>(page, "/stages")).today;
    await form.getByLabel(/^Actual close date/).fill(today);
    await form.getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("dialog", { name: "When was it won?" })).toHaveCount(0);
    await expect(toast(page)).toHaveText(/Deal added/);
    const deal = byName(await apiGet<DealRow[]>(page, "/deals"), "Harbor yard cameras");
    expect(deal).toMatchObject({ stage: "won", probability: 100, actual_close_date: today });
    await page.getByPlaceholder("Search deals").fill("yard cameras");
    await expect(row(page, "Harbor yard cameras")).toContainText("$12,500");
  });

  test("deleting a deal says its activities go with it", async ({ page }) => {
    const deal = byName(await apiGet<DealRow[]>(page, "/deals"), "Fleet tracking rollout");
    await page.getByRole("button", { name: "Delete Fleet tracking rollout" }).click();
    const confirm = alertDialog(page, "Delete Fleet tracking rollout?");
    await expect(confirm).toContainText(
      `Its ${deal.activity_count} activities and its stage history will be deleted too.`,
    );
    await confirm.getByRole("button", { name: "Delete deal" }).click();
    await expect(toast(page)).toHaveText(/Deal deleted/);
    await page.reload();
    await expect(rowCount(page)).toHaveText("1–50 of 69");
  });
});

test.describe("with no data", () => {
  test.use({ data: "empty" });

  test("the deal form says an organization is needed first", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const notice = dialog(page, "Add an organization first");
    await expect(notice).toBeVisible();
    await notice.getByRole("link", { name: "Add an organization" }).click();
    await expect(dialog(page, "Add organization")).toBeVisible();
  });
});
