import { expect, test } from "./fixtures";
import { keyboardDrag } from "./helpers/drag";
import { apiGet, byName, dialog, toast, type DealRow } from "./helpers/records";

interface Dashboard {
  open_pipeline_cents: number;
  expected_revenue_cents: number;
  won_this_month_cents: number;
  won_last_12_months_cents: number;
  follow_ups_overdue: number;
  open_count: number;
  stages: { name: string; count: number; value_cents: number; expected_cents: number }[];
  funnel: { name: string; value_cents: number }[];
  months: { revenue_cents: number }[];
  follow_ups: { description: string }[];
  recent: { text: string; deal: { id: number } | null; contact: { id: number } | null }[];
}

const money = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");

test("the figures, pipeline visual and funnel are the backend's", async ({ page }) => {
  await page.goto("/");
  const d = await apiGet<Dashboard>(page, "/dashboard");
  await expect(page).toHaveTitle(/Dashboard/);
  await expect(page.getByTestId("opening")).toHaveText(
    `${money(d.won_last_12_months_cents)} won in the last 12 months.`,
  );
  await expect(page.getByTestId("fig-open")).toHaveText(money(d.open_pipeline_cents));
  await expect(page.getByTestId("fig-expected")).toHaveText(money(d.expected_revenue_cents));
  await expect(page.getByTestId("fig-won")).toHaveText(money(d.won_this_month_cents));
  await expect(page.getByTestId("fig-overdue")).toHaveText(String(d.follow_ups_overdue));
  // The sample data is the mockup's
  await expect(page.getByTestId("fig-open")).toHaveText("$1,059,100");
  await expect(page.getByTestId("fig-expected")).toHaveText("$450,055");
  await expect(page.getByTestId("fig-overdue")).toHaveCSS("background-color", "rgb(194, 34, 74)");

  const table = page.getByTestId("pipeline-table");
  for (const stage of d.stages) {
    await expect(table.getByRole("row", { name: new RegExp(`^${stage.name}`) })).toHaveText(
      `${stage.name}${stage.count}${money(stage.value_cents)}${money(stage.expected_cents)}`,
    );
  }
  for (const stage of d.funnel) await expect(page.getByTestId("funnel")).toContainText(money(stage.value_cents));
  await expect(page.getByRole("img", { name: /^Revenue won in each of the last 12 months/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Deals won in each of the last 12 months/ })).toBeVisible();
});

test("winning a deal changes this month's revenue and the line chart when the dashboard is opened again", async ({
  page,
}) => {
  await page.goto("/");
  const before = await apiGet<Dashboard>(page, "/dashboard");
  await expect(page.getByTestId("fig-won")).toHaveText(money(before.won_this_month_cents));
  const deal = byName(await apiGet<DealRow[]>(page, "/deals"), "Online trade orders");
  const value = (await (await page.request.get(`/api/deals/${deal.id}`)).json()).value_cents as number;

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  await keyboardDrag(page, page.getByTestId("deal-card").filter({ hasText: deal.name }), ["ArrowRight"]);
  const ask = dialog(page, "When was it won?");
  await ask.getByRole("button", { name: "Move to Won" }).click();
  await expect.poll(async () => byName(await apiGet<DealRow[]>(page, "/deals"), deal.name).stage).toBe("won");

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("fig-won")).toHaveText(money(before.won_this_month_cents + value));
  const label = await page
    .getByRole("img", { name: /^Revenue won in each of the last 12 months/ })
    .getAttribute("aria-label");
  const last = before.months[before.months.length - 1].revenue_cents;
  expect(label).toContain(money(last + value));
});

test("a new follow-up appears, and Done removes it", async ({ page }) => {
  const { today } = await apiGet<{ today: string }>(page, "/stages");
  const deal = byName(await apiGet<DealRow[]>(page, "/deals"), "Fleet tracking rollout");
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = dialog(page, "Log activity");
  await form.getByLabel(/^Description/).fill("Chase the signed fleet order");
  await form.getByLabel(/^Follow-up date/).fill(today);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page)).toBeVisible();

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  const followUps = page.getByTestId("follow-ups");
  await page.getByRole("button", { name: /^Show \d+ more$/ }).click();
  const item = followUps.getByTestId("follow-up").filter({ hasText: "Chase the signed fleet order" });
  await expect(item).toContainText("Today");
  await item.getByRole("button", { name: "Mark done: Chase the signed fleet order" }).click();
  await expect(toast(page)).toHaveText(/Follow-up marked done/);
  await expect(item).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("recent-activity")).toContainText("Chase the signed fleet order");
  await expect(page.getByTestId("follow-ups").getByText("Chase the signed fleet order")).toHaveCount(0);
});

test("the first 8 follow-ups show, and the button shows the rest", async ({ page }) => {
  await page.goto("/");
  const d = await apiGet<Dashboard>(page, "/dashboard");
  const items = page.getByTestId("follow-up");
  await expect(items).toHaveCount(8);
  await page.getByRole("button", { name: `Show ${d.follow_ups.length - 8} more` }).click();
  await expect(items).toHaveCount(d.follow_ups.length);
  expect(await items.locator("a, p").first().textContent()).toBe(d.follow_ups[0].description);
});

test("clicking a recent activity entry opens its contact or deal", async ({ page }) => {
  await page.goto("/");
  const d = await apiGet<Dashboard>(page, "/dashboard");
  const recent = page.getByTestId("recent-activity").getByRole("link");
  await expect(recent).toHaveCount(10);
  await recent.first().click();
  const first = d.recent[0];
  await expect(page).toHaveURL(first.deal ? `/deals/${first.deal.id}` : `/contacts/${first.contact!.id}`);
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText(first.text);
});
