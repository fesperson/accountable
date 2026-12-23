import { expect, test } from "./fixtures";
import {
  alertDialog,
  apiGet,
  byName,
  dialog,
  firstColumn,
  pick,
  row,
  rowCount,
  rows,
  toast,
  type ContactRow,
  type DealRow,
} from "./helpers/records";

test.describe("with the sample data", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/contacts");
    await expect(rows(page).first()).toBeVisible();
  });

  test("a contact can be added, choosing the organization by typing part of its name", async ({ page }) => {
    await expect(rowCount(page)).toHaveText("1–50 of 60");
    await page.getByRole("button", { name: "Add contact" }).click();
    const form = dialog(page, "Add contact");
    await form.getByLabel(/^Name/).fill("Priya Natarajan");
    await pick(page, /^Organization/, "lane fr", "Harbor Lane Freight");
    await expect(form.getByRole("combobox", { name: /^Organization/ })).toHaveText("Harbor Lane Freight");
    await form.getByLabel("Job title").fill("Fleet manager");
    await form.getByLabel("Email").fill("priya@harborlane.example");
    await form.getByLabel(/^Status/).selectOption("qualified");
    await form.getByRole("button", { name: "Add contact" }).click();
    await expect(toast(page)).toHaveText(/Contact added/);
    await page.getByPlaceholder("Search contacts").fill("priya");
    await expect(row(page, "Priya Natarajan")).toContainText("Harbor Lane Freight");
    await expect(row(page, "Priya Natarajan")).toContainText("Qualified");
    await page.reload();
    await expect(row(page, "Priya Natarajan")).toContainText("Fleet manager");
    await expect(page.getByPlaceholder("Search contacts")).toHaveValue("priya");
  });

  test("a bad email is refused with a message by the field", async ({ page, expectConsoleError }) => {
    expectConsoleError(/status of 422/);
    await page.getByRole("button", { name: "Edit Leila Fischer" }).click();
    const form = dialog(page, "Edit Leila Fischer");
    await form.getByLabel("Email").fill("leila at harborlane");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expect(form).toContainText(/email/i);
  });

  test("the status filter shows its counts and works with search", async ({ page }) => {
    const contacts = await apiGet<ContactRow[]>(page, "/contacts");
    const count = (status: string, match = "") =>
      contacts.filter(
        (c) => c.status === status && (c.name + (c.organization_name ?? "")).toLowerCase().includes(match),
      ).length;
    const filter = page.getByRole("group", { name: "Status" });
    await expect(filter.getByRole("button", { name: /^All/ })).toHaveText("All60");
    await expect(filter.getByRole("button", { name: /^Customers/ })).toHaveText(`Customers${count("customer")}`);
    await filter.getByRole("button", { name: /^Customers/ }).click();
    await expect(rowCount(page)).toHaveText(new RegExp(` of ${count("customer")}$`));
    expect(await rows(page).locator("td:nth-child(6)").allTextContents()).toEqual(
      Array(Math.min(50, count("customer"))).fill("Customer"),
    );

    await page.getByPlaceholder("Search contacts").fill("harbor");
    await expect(filter.getByRole("button", { name: /^Customers/ })).toHaveText(
      `Customers${count("customer", "harbor")}`,
    );
    await expect(filter.getByRole("button", { name: /^Leads/ })).toHaveText(`Leads${count("lead", "harbor")}`);
    await expect(rows(page)).toHaveCount(count("customer", "harbor"));
    await filter.getByRole("button", { name: /^Leads/ }).click();
    await expect(row(page, "Leila Fischer")).toBeVisible();
    await expect(rows(page)).toHaveCount(count("lead", "harbor"));
  });

  test("going back from a contact restores the table's search, filter, sort and page", async ({ page }) => {
    await page.getByRole("button", { name: "Organization" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(rowCount(page)).toHaveText("51–60 of 60");
    const pageTwo = await firstColumn(page);
    await page.getByRole("link", { name: pageTwo[0], exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: pageTwo[0] })).toBeVisible();
    await page.goBack();
    await expect(rowCount(page)).toHaveText("51–60 of 60");
    expect(await firstColumn(page)).toEqual(pageTwo);
    await expect(page.getByRole("columnheader", { name: "Organization" })).toHaveAttribute("aria-sort", "ascending");

    await page.getByPlaceholder("Search contacts").fill("har");
    await page
      .getByRole("group", { name: "Status" })
      .getByRole("button", { name: /^Leads/ })
      .click();
    await page.getByRole("link", { name: "Leila Fischer" }).click();
    await page.goBack();
    await expect(page.getByPlaceholder("Search contacts")).toHaveValue("har");
    await expect(page.getByRole("group", { name: "Status" }).getByRole("button", { name: /^Leads/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(row(page, "Leila Fischer")).toBeVisible();
  });

  test("the contact's page shows their organization, deals and timeline", async ({ page }) => {
    await page.getByRole("link", { name: "Leila Fischer" }).click();
    await expect(page).toHaveURL(/\/contacts\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Leila Fischer" })).toBeVisible();
    await expect(page.getByText("Operations director").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Harbor Lane Freight" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Fleet tracking rollout" }).first()).toBeVisible();
    await expect(page.getByRole("list", { name: "Timeline" }).getByTestId("timeline-entry").first()).toBeVisible();
  });

  test("a contact can be edited, and deleting says what happens to their activities and deals", async ({ page }) => {
    await page.getByRole("button", { name: "Edit Leila Fischer" }).click();
    const form = dialog(page, "Edit Leila Fischer");
    await form.getByLabel("Job title").fill("Head of operations");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(toast(page)).toHaveText(/Contact saved/);
    await expect(row(page, "Leila Fischer")).toContainText("Head of operations");

    const leila = byName(await apiGet<ContactRow[]>(page, "/contacts"), "Leila Fischer");
    await page.getByRole("button", { name: "Delete Leila Fischer" }).click();
    const confirm = alertDialog(page, "Delete Leila Fischer?");
    await expect(confirm).toContainText(`Their ${leila.activity_count} activities will be deleted too.`);
    await expect(confirm).toContainText(
      `Their ${leila.deal_count} deal${leila.deal_count === 1 ? "" : "s"} will be kept, without a main contact.`,
    );
    await confirm.getByRole("button", { name: "Delete contact" }).click();
    await expect(toast(page)).toHaveText(/Contact deleted/);
    await page.reload();
    await expect(row(page, "Leila Fischer")).toHaveCount(0);
    expect(byName(await apiGet<DealRow[]>(page, "/deals"), "Fleet tracking rollout").main_contact_id).toBeNull();
  });
});

test.describe("with no data", () => {
  test.use({ data: "empty" });

  test("the contact form says an organization is needed first and links to adding one", async ({ page }) => {
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Add contact" }).first().click();
    const notice = dialog(page, "Add an organization first");
    await expect(notice).toContainText("Every contact belongs to an organization.");
    await notice.getByRole("link", { name: "Add an organization" }).click();
    await expect(page).toHaveURL(/\/organizations$/);
    await expect(dialog(page, "Add organization")).toBeVisible();
  });
});
