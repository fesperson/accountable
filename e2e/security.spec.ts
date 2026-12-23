import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "./fixtures";
import { apiGet, byName, dialog, type DealRow } from "./helpers/records";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const NASTY = "<img src=x onerror=alert(1)>";

test("a name with markup shows as text everywhere it appears", async ({ page }) => {
  page.on("dialog", (d) => {
    throw new Error(`A script ran: ${d.message()}`);
  });
  const origin = { Origin: "http://localhost:5273" };
  const org = await (
    await page.request.post("/api/organizations", { data: { name: NASTY, notes: NASTY }, headers: origin })
  ).json();
  const contact = await (
    await page.request.post("/api/contacts", {
      data: { name: NASTY, organization_id: org.id, job_title: NASTY },
      headers: origin,
    })
  ).json();
  const { today } = await apiGet<{ today: string }>(page, "/stages");
  const deal = await (
    await page.request.post("/api/deals", {
      data: {
        name: NASTY,
        organization_id: org.id,
        main_contact_id: contact.id,
        stage: "new",
        value_cents: 100000,
        expected_close_date: today,
      },
      headers: origin,
    })
  ).json();
  await page.request.post("/api/activities", {
    data: {
      deal_id: deal.id,
      type: "note",
      description: NASTY,
      occurred_at: new Date().toISOString(),
      follow_up_date: today,
    },
    headers: origin,
  });

  for (const where of [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ]) {
    await page.goto(where);
    await expect(page.getByText(NASTY).first()).toBeVisible();
    expect(await page.locator('img[src="x"]').count(), where).toBe(0);
  }
  expect(byName(await apiGet<DealRow[]>(page, "/deals"), NASTY).name).toBe(NASTY);
});

test("a javascript: website is refused", async ({ page, expectConsoleError }) => {
  expectConsoleError(/status of 422/);
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const form = dialog(page, "Add organization");
  await form.getByLabel(/^Name/).fill("Script Co");
  await form.getByLabel("Website").fill("javascript:alert(1)");
  await form.getByRole("button", { name: "Add organization" }).click();
  await expect(form.getByLabel("Website")).toHaveAttribute("aria-invalid", "true");
  await expect(form).toBeVisible();
  const reply = await page.request.post("/api/organizations", {
    data: { name: "Script Co", website: "javascript:alert(1)" },
    headers: { Origin: "http://localhost:5273" },
  });
  expect(reply.status()).toBe(422);
});

test("Vite won't serve the database or files outside frontend/", async ({ page }) => {
  const database = path.join(root, "data", "e2e.db").split(path.sep).join("/");
  const outside = [
    `/@fs${database.startsWith("/") ? "" : "/"}${database}`,
    `/@fs${root.split(path.sep).join("/")}/pyproject.toml`,
    `/@fs${root.split(path.sep).join("/")}/backend/app/config.py`,
    "/@fs/etc/passwd",
    "/../data/e2e.db",
    "/data/e2e.db",
    "/%2e%2e/pyproject.toml",
    "/frontend/../pyproject.toml",
  ];
  for (const url of outside) {
    const reply = await page.request.get(url, { maxRedirects: 0 });
    const body = await reply.body();
    expect(body.subarray(0, 15).toString(), url).not.toBe("SQLite format 3");
    expect(body.toString(), url).not.toMatch(/\[project\]|ACCOUNTABLE_DATABASE_URL|root:/);
  }
});
