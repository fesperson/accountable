import { expect, test } from "./fixtures";

test.use({ data: "empty" });

test("the dashboard keeps its layout with zeros and shows how to add the first record", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("opening")).toHaveText("$0 won in the last 12 months.");
  await expect(page.getByTestId("fig-open")).toHaveText("$0");
  await expect(page.getByTestId("fig-expected")).toHaveText("$0");
  await expect(page.getByTestId("fig-won")).toHaveText("$0");
  await expect(page.getByTestId("fig-overdue")).toHaveText("0");
  await expect(page.getByRole("img", { name: /^Revenue won in each of the last 12 months/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Deals won in each of the last 12 months/ })).toBeVisible();
  for (const heading of ["Open pipeline", "Sales funnel", "Follow-ups", "Recent activity"]) {
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  await expect(page.getByText("Start with your first organization.")).toBeVisible();
  await page.getByRole("link", { name: "Add your first organization" }).click();
  await expect(page.getByRole("dialog", { name: "Add organization" })).toBeVisible();
});

for (const [path, title, add] of [
  ["/organizations", "Your organizations go here.", "Add your first organization"],
  ["/contacts", "Your contacts go here.", "Add your first contact"],
  ["/deals", "Your deals go here.", "Add your first deal"],
] as const) {
  test(`${path} keeps its band and says how to add the first record`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByRole("button", { name: add })).toBeVisible();
    await expect(page.getByPlaceholder(/^Search/)).toHaveCount(0);
    await page.getByRole("button", { name: add }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
}

test("the pipeline keeps its six columns with zero counts and Add deal buttons", async ({ page }) => {
  await page.goto("/pipeline");
  for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
    const column = page.getByTestId(`column-${stage}`);
    await expect(column).toBeVisible();
    await expect(column.getByTestId("column-count")).toHaveText("0");
    await expect(column.getByTestId("add-deal")).toBeVisible();
  }
  await expect(page.getByTestId("open-pipeline")).toHaveText("$0");
});
