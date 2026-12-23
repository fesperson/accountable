import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { keyboardDrag, mouseDrag } from "./helpers/drag";

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const cards = (page: Page, stage: string) => column(page, stage).getByTestId("deal-card");
const card = (page: Page, name: string) =>
  page.getByTestId("deal-card").filter({ has: page.locator("h3", { hasText: new RegExp(`^${name}$`) }) });
const names = async (page: Page, stage: string) => cards(page, stage).locator("h3").allTextContents();
const count = (page: Page, stage: string) => column(page, stage).getByTestId("column-count");
const dropZone = (page: Page, stage: string) => column(page, stage).getByTestId("column-list");

async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(cards(page, "new").first()).toBeVisible();
}

async function dealByName(page: Page, name: string) {
  const deals = (await (await page.request.get("/api/deals")).json()) as {
    id: number;
    name: string;
    stage: string;
    probability: number;
    main_contact_id: number | null;
  }[];
  return deals.find((d) => d.name === name)!;
}

test.beforeEach(async ({ page }) => openBoard(page));

test("a card shows the deal's details, a late one has the badge, and clicking opens the deal", async ({ page }) => {
  const fleet = card(page, "Fleet tracking rollout");
  await expect(fleet).toContainText("Harbor Lane Freight");
  await expect(fleet).toContainText("$64,000");
  await expect(fleet).toContainText("10%");
  await expect(fleet).not.toContainText("Late");
  const late = card(page, "Site safety tablets");
  await expect(late.getByText("Late", { exact: true })).toBeVisible();
  await expect(late.locator("span", { hasText: /\d{4}$/ }).first()).toHaveCSS("color", "rgb(194, 34, 74)");
  const deal = await dealByName(page, "Fleet tracking rollout");
  await fleet.click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});

test("the headings and the band show the figures", async ({ page }) => {
  await expect(count(page, "new")).toHaveText("7");
  await expect(column(page, "new").getByTestId("column-total")).toHaveText("$247,800");
  await expect(column(page, "new").getByTestId("column-expected")).toHaveText("$29,980");
  await expect(count(page, "won")).toHaveText("35");
  await expect(page.getByTestId("open-pipeline")).toHaveText("$1,059,100");
  await expect(page.getByTestId("expected-revenue")).toHaveText("$450,055");
});

test("a mouse drag to another column changes the stage and the figures at once, and stays after a refresh", async ({
  page,
}) => {
  // Hold the server's reply, to see the figures change before it arrives (P5)
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  await mouseDrag(page, card(page, "Fleet tracking rollout"), dropZone(page, "qualified"));
  await expect(count(page, "new")).toHaveText("6");
  await expect(count(page, "qualified")).toHaveText("7");
  await expect(column(page, "qualified").getByTestId("column-total")).toHaveText("$304,800");
  await expect(card(page, "Fleet tracking rollout")).toContainText("25%");
  await expect(page.getByTestId("expected-revenue")).toHaveText("$459,655");
  release();
  await expect.poll(async () => (await dealByName(page, "Fleet tracking rollout")).stage).toBe("qualified");
  await page.reload();
  await expect(cards(page, "qualified").first()).toBeVisible();
  expect(await names(page, "qualified")).toContain("Fleet tracking rollout");
  expect(await names(page, "new")).not.toContain("Fleet tracking rollout");
});

test("a mouse drag within a column keeps the new order after a refresh", async ({ page }) => {
  const before = await names(page, "proposal");
  const third = cards(page, "proposal").nth(2);
  await mouseDrag(page, third, cards(page, "proposal").first(), { offsetY: 4 });
  const expected = [before[2], before[0], before[1], ...before.slice(3)];
  await expect.poll(() => names(page, "proposal")).toEqual(expected);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(cards(page, "proposal").first()).toBeVisible();
  expect(await names(page, "proposal")).toEqual(expected);
});

test("keyboard drags between columns and within a column, kept after a refresh", async ({ page }) => {
  await keyboardDrag(page, card(page, "Support contract 2027"), ["ArrowRight"]);
  await expect(count(page, "qualified")).toHaveText("7");
  await expect(card(page, "Support contract 2027")).toContainText("25%");
  const before = await names(page, "negotiation");
  await keyboardDrag(page, cards(page, "negotiation").nth(1), ["ArrowDown", "ArrowDown"]);
  const expected = [before[0], before[2], before[3], before[1], before[4]];
  await expect.poll(() => names(page, "negotiation")).toEqual(expected);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(cards(page, "negotiation").first()).toBeVisible();
  expect(await names(page, "negotiation")).toEqual(expected);
  expect(await names(page, "qualified")).toContain("Support contract 2027");
});

test("when saving fails, the card and figures go back and a message says why", async ({ page, expectConsoleError }) => {
  expectConsoleError(/status of 422/);
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({ message: "That card isn't in the column any more.", fields: {} }),
    }),
  );
  await mouseDrag(page, card(page, "Warehouse scanners"), dropZone(page, "proposal"));
  await expect(page.getByTestId("toast")).toContainText(
    "The deal couldn't be moved. That card isn't in the column any more.",
  );
  await expect(count(page, "qualified")).toHaveText("6");
  await expect(count(page, "proposal")).toHaveText("6");
  expect(await names(page, "qualified")).toContain("Warehouse scanners");
  await expect(page.getByTestId("expected-revenue")).toHaveText("$450,055");
});

test("dropping on Won asks for the date, and cancel puts the card back", async ({ page }) => {
  await mouseDrag(page, card(page, "Dockside office move"), dropZone(page, "won"));
  const dialog = page.getByRole("dialog", { name: "When was it won?" });
  await expect(dialog).toBeVisible();
  await expect(count(page, "won")).toHaveText("36");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(count(page, "won")).toHaveText("35");
  await expect(count(page, "negotiation")).toHaveText("5");
  expect((await names(page, "negotiation"))[0]).toBe("Dockside office move");
  expect((await dealByName(page, "Dockside office move")).stage).toBe("negotiation");
});

test("a refresh while the date dialog is open leaves the card where it was dropped", async ({ page }) => {
  await mouseDrag(page, card(page, "Dockside office move"), dropZone(page, "won"));
  const dialog = page.getByRole("dialog", { name: "When was it won?" });
  await expect(dialog).toBeVisible();
  await expect(count(page, "won")).toHaveText("36");
  // Past the deals list's 5 seconds of freshness, then back to the window, as after looking up the date elsewhere
  await page.waitForTimeout(5_500);
  const refetched = page.waitForResponse((r) => r.url().endsWith("/api/deals") && r.request().method() === "GET");
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await refetched;
  await expect(count(page, "won")).toHaveText("36");
  await expect(count(page, "negotiation")).toHaveText("4");
  await dialog.getByRole("button", { name: "Move to Won" }).click();
  await expect.poll(async () => (await dealByName(page, "Dockside office move")).stage).toBe("won");
  await expect(count(page, "won")).toHaveText("36");
});

test("dropping on Lost and giving the date moves it, and winning makes the main contact a customer", async ({
  page,
}) => {
  await mouseDrag(page, card(page, "Records migration"), dropZone(page, "lost"));
  let dialog = page.getByRole("dialog", { name: "When was it lost?" });
  await dialog.getByRole("button", { name: "Move to Lost" }).click();
  await expect.poll(async () => (await dealByName(page, "Records migration")).stage).toBe("lost");

  // An open deal in Negotiation whose main contact isn't a customer yet
  const contacts = (await (await page.request.get("/api/contacts")).json()) as { id: number; status: string }[];
  const deals = (await (await page.request.get("/api/deals")).json()) as {
    name: string;
    stage: string;
    main_contact_id: number | null;
  }[];
  const deal = deals.find(
    (d) => d.stage === "negotiation" && contacts.find((c) => c.id === d.main_contact_id && c.status !== "customer"),
  )!;
  expect(deal).toBeTruthy();
  await keyboardDrag(page, card(page, deal.name), ["ArrowRight"]);
  dialog = page.getByRole("dialog", { name: "When was it won?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Move to Won" }).click();
  await expect.poll(async () => (await dealByName(page, deal.name)).stage).toBe("won");
  await expect(card(page, deal.name)).toContainText("100%");
  const contactAfter = await (await page.request.get(`/api/contacts/${deal.main_contact_id}`)).json();
  expect(contactAfter.status).toBe("customer");
});

test("scrolling one column moves no other, and all six fit at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const won = dropZone(page, "won");
  await won.evaluate((el) => el.scrollBy(0, 400));
  const scrolls = await page.getByTestId("column-list").evaluateAll((lists) => lists.map((l) => l.scrollTop));
  expect(scrolls[4]).toBeGreaterThan(0);
  expect(scrolls.filter((_, i) => i !== 4).every((s) => s === 0)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  for (const stage of ["new", "qualified", "proposal", "negotiation", "won", "lost"]) {
    const box = await column(page, stage).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  }
});

test("a deal added from a column starts at that stage, at the top", async ({ page }) => {
  await column(page, "proposal").getByRole("button", { name: "Add deal to Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await dialog.getByLabel("Name").fill("Freezer alarms");
  await dialog.getByRole("combobox", { name: /Organization/ }).click();
  await page.getByPlaceholder("Type to find an organization").fill("copper");
  await page.getByRole("option", { name: /Copperfield Foods/ }).click();
  await dialog.getByLabel("Value (USD)").fill("12,500");
  await dialog.getByLabel("Expected close date").fill("2027-03-15");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Deal added");
  await expect(cards(page, "proposal").first().locator("h3")).toHaveText("Freezer alarms");
  await expect(cards(page, "proposal").first()).toContainText("50%");
  await expect(count(page, "proposal")).toHaveText("7");
});

test("a deal whose stage is changed on its page goes to the top of its new column", async ({ page }) => {
  await card(page, "Fleet tracking rollout").click();
  await expect(page.getByRole("heading", { level: 1, name: "Fleet tracking rollout" })).toBeVisible();
  await page.getByRole("button", { name: "Edit deal" }).click();
  const form = page.getByRole("dialog", { name: "Edit Fleet tracking rollout" });
  await form.getByLabel(/^Stage/).selectOption("negotiation");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline" }).click();
  await expect.poll(async () => (await names(page, "negotiation"))[0]).toBe("Fleet tracking rollout");
  await expect(count(page, "negotiation")).toHaveText("6");
});
