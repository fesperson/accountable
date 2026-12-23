import { expect, test } from "./fixtures";
import {
  alertDialog,
  apiGet,
  byName,
  dialog,
  firstColumn,
  row,
  rowCount,
  rows,
  toast,
  type ContactRow,
  type DealRow,
  type OrgRow,
} from "./helpers/records";

test.beforeEach(async ({ page }) => {
  await page.goto("/organizations");
  await expect(rows(page).first()).toBeVisible();
});

test("an organization can be added, and it's still there after a refresh", async ({ page, expectConsoleError }) => {
  expectConsoleError(/status of 422/); // the blank name is refused by the server
  await expect(rowCount(page)).toHaveText("1–25 of 25");
  await page.getByRole("button", { name: "Add organization" }).click();
  const form = dialog(page, "Add organization");
  await form.getByRole("button", { name: "Add organization" }).click();
  await expect(form.getByText("Enter a name.")).toBeVisible();
  await form.getByLabel(/^Name/).fill("Bayview Kitchens");
  await form.getByLabel("Website").fill("bayview.example");
  await form.getByLabel("Industry").fill("Hospitality");
  await form.getByRole("button", { name: "Add organization" }).click();
  await expect(toast(page)).toHaveText(/Organization added/);
  await expect(form).toBeHidden();
  await expect(row(page, "Bayview Kitchens")).toContainText("bayview.example");
  await expect(rowCount(page)).toHaveText("1–26 of 26");
  await page.reload();
  await expect(row(page, "Bayview Kitchens")).toContainText("Hospitality");
  await expect(row(page, "Bayview Kitchens").getByRole("link", { name: "bayview.example" })).toHaveAttribute(
    "href",
    "https://bayview.example",
  );
});

test("search finds part of a name, website or industry, and sorting by a heading orders the rows", async ({ page }) => {
  const search = page.getByPlaceholder("Search organizations");
  await search.fill("harb");
  await expect(rowCount(page)).toHaveText("1–1 of 1");
  await expect(row(page, "Harbor Lane Freight")).toBeVisible();
  await search.fill("logistics");
  await expect(rowCount(page)).toHaveText("1–3 of 3");
  await search.fill("zzz");
  await expect(page.getByText("No organizations match “zzz”.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(rowCount(page)).toHaveText("1–25 of 25");

  expect((await firstColumn(page))[0]).toBe("Ashgrove Interiors");
  await page.getByRole("button", { name: "Name" }).click();
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
  expect((await firstColumn(page))[0]).toBe("Windrose Travel");
  await page.getByRole("button", { name: "Contacts" }).click();
  await expect(page.getByRole("columnheader", { name: "Contacts" })).toHaveAttribute("aria-sort", "ascending");
  const counts = (await rows(page).locator("td:nth-child(4)").allTextContents()).map(Number);
  expect(counts).toEqual([...counts].sort((a, b) => a - b));
  await page.reload();
  await expect(page.getByRole("columnheader", { name: "Contacts" })).toHaveAttribute("aria-sort", "ascending");
});

test("an organization can be edited", async ({ page }) => {
  await page.getByRole("button", { name: "Edit Harbor Lane Freight" }).click();
  const form = dialog(page, "Edit Harbor Lane Freight");
  await expect(form.getByLabel(/^Name/)).toHaveValue("Harbor Lane Freight");
  await form.getByLabel("Industry").fill("Freight");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(toast(page)).toHaveText(/Organization saved/);
  await expect(row(page, "Harbor Lane Freight")).toContainText("Freight");
  await page.reload();
  await expect(row(page, "Harbor Lane Freight").locator("td").nth(2)).toHaveText("Freight");
});

test("deleting says how many contacts and deals are kept, and they are", async ({ page }) => {
  const org = byName(await apiGet<OrgRow[]>(page, "/organizations"), "Harbor Lane Freight");
  await page.getByRole("button", { name: "Delete Harbor Lane Freight" }).click();
  const confirm = alertDialog(page, "Delete Harbor Lane Freight?");
  await expect(confirm).toContainText(
    `Its ${org.contact_count} contacts and ${org.deal_count} deals will be kept, without an organization.`,
  );
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Harbor Lane Freight")).toBeVisible();

  await page.getByRole("button", { name: "Delete Harbor Lane Freight" }).click();
  await confirm.getByRole("button", { name: "Delete organization" }).click();
  await expect(toast(page)).toHaveText(/Organization deleted/);
  await expect(row(page, "Harbor Lane Freight")).toHaveCount(0);
  await page.reload();
  await expect(rowCount(page)).toHaveText("1–24 of 24");
  const contacts = await apiGet<ContactRow[]>(page, "/contacts");
  expect(byName(contacts, "Leila Fischer").organization_id).toBeNull();
  const deals = await apiGet<DealRow[]>(page, "/deals");
  expect(byName(deals, "Fleet tracking rollout").organization_id).toBeNull();
  expect(contacts).toHaveLength(60);
});

test("clicking a name opens the organization's page with its contacts and deals", async ({ page }) => {
  await page.getByRole("link", { name: "Harbor Lane Freight", exact: true }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Harbor Lane Freight" })).toBeVisible();
  await expect(page).toHaveTitle(/Harbor Lane Freight/);
  const contacts = page.getByRole("region", { name: "Contacts" });
  await expect(contacts.getByRole("link", { name: "Leila Fischer" })).toBeVisible();
  await expect(contacts.getByRole("listitem")).toHaveCount(3);
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(deals.getByRole("link", { name: "Fleet tracking rollout" })).toBeVisible();
  await expect(deals.getByRole("link", { name: "Delivery routing" })).toBeVisible();
  await expect(page.getByText("Family-run haulier with 40 trucks.")).toBeVisible();

  // Its page has edit and delete too
  await page.getByRole("button", { name: "Delete organization" }).click();
  await alertDialog(page, "Delete Harbor Lane Freight?").getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(row(page, "Harbor Lane Freight")).toHaveCount(0);
});
