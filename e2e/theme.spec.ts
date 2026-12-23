import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { colorOf, pageColor, rgb } from "./helpers/colors";
import { dialog, rowCount, toast } from "./helpers/records";

// Light and dark mode (M1 to M3), with the colors in spec section 4
const LIGHT_PAGE = rgb("#E6ECED");
const DARK_PAGE = rgb("#04232E");

const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });
const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });

test.describe("on a computer that prefers dark", () => {
  test.use({ colorScheme: "dark" });
  test("a first visit is light", async ({ page }) => {
    await page.goto("/");
    await expect(toDark(page)).toBeVisible();
    expect(await pageColor(page)).toBe(LIGHT_PAGE);
  });
});

test("dark mode is kept after a reload and on every page, and so is switching back", async ({
  page,
  expectConsoleError,
}) => {
  expectConsoleError(/status of 404/); // the deal that doesn't exist
  await page.goto("/");
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
  expect(await pageColor(page)).toBe(DARK_PAGE);

  await page.reload();
  await expect(toLight(page)).toBeVisible();
  expect(await pageColor(page)).toBe(DARK_PAGE);

  const screens = ["/organizations", "/contacts", "/deals", "/pipeline"];
  const records = ["/organizations/1", "/contacts/1", "/deals/1"];
  for (const path of [...screens, ...records, "/nowhere", "/deals/99999"]) {
    await page.goto(path);
    await expect(toLight(page), path).toBeVisible();
    expect(await pageColor(page), path).toBe(DARK_PAGE);
  }

  await toLight(page).click();
  await expect(toDark(page)).toBeVisible();
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
  await page.reload();
  await expect(toDark(page)).toBeVisible();
  expect(await pageColor(page)).toBe(LIGHT_PAGE);
});

test("after a reload, dark mode is set before the app's own script runs", async ({ page, expectConsoleError }) => {
  expectConsoleError(/ERR_FAILED/); // the script this test blocks
  await page.goto("/");
  await toDark(page).click();
  await page.route("**/src/main.tsx*", (route) => route.abort());
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  // This makes the browser's own blank page dark, while the styles haven't loaded yet
  expect(await html.evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
});

test("switching keeps a search that's been typed", async ({ page }) => {
  await page.goto("/contacts");
  const search = page.getByRole("searchbox", { name: "Search contacts" });
  await search.fill("Leila Fischer");
  await expect(rowCount(page)).toHaveText("1–1 of 1");
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
  await expect(search).toHaveValue("Leila Fischer");
  await expect(rowCount(page)).toHaveText("1–1 of 1");
});

test("in dark mode, a dialog, its list, a message, the funnel and Won's heading have the spec's colors", async ({
  page,
}) => {
  await page.goto("/");
  await toDark(page).click();
  const won = page.getByTestId("funnel").locator("path").last();
  await expect(won).toBeVisible();
  expect(await colorOf(won, "fill")).toBe(rgb("#CDD8DB"));

  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Edit contact" }).click();
  const form = dialog(page, /^Edit/);
  await expect(form).toBeVisible();
  expect(await colorOf(form)).toBe(rgb("#000000"));
  expect(await colorOf(form, "color")).toBe(rgb("#CDD8DB"));

  await form.getByRole("combobox", { name: /^Organization/ }).click();
  // Radix puts the open list in this wrapper, outside the dialog
  const list = page.locator("[data-radix-popper-content-wrapper] > *");
  const active = list.getByRole("option", { selected: true });
  await expect(active).toBeVisible();
  expect(await colorOf(list)).toBe(rgb("#0E3542"));
  expect(await colorOf(active)).toBe(rgb("#174857"));
  await page.keyboard.press("Escape");

  await form.getByLabel(/^Job title/).fill("Director");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toBeVisible();
  expect(await colorOf(toast(page))).toBe(rgb("#CDD8DB"));
  expect(await colorOf(toast(page), "color")).toBe(rgb("#073B4C"));

  await page.goto("/pipeline");
  const heading = page.getByTestId("column-won").getByTestId("column-heading");
  await expect(heading).toBeVisible();
  expect(await colorOf(heading)).toBe(rgb("#CDD8DB"));
  expect(await colorOf(heading, "color")).toBe(rgb("#073B4C"));
});
