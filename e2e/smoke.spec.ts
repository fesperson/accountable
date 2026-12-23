import { expect, test } from "./fixtures";

const SCREENS = [
  { path: "/", band: "won in the last 12 months", title: "Dashboard" },
  { path: "/organizations", band: "Organizations", title: "Organizations" },
  { path: "/contacts", band: "Contacts", title: "Contacts" },
  { path: "/deals", band: "Deals", title: "Deals" },
  { path: "/pipeline", band: "Pipeline", title: "Pipeline" },
];

test("the dashboard is the landing page, and every address opens with its band and data", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }),
  ).toHaveAttribute("aria-current", "page");
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(screen.band);
    await expect(page).toHaveTitle(new RegExp(screen.title));
    await expect(page.locator("main")).not.toContainText("Loading");
  }
  for (const path of ["/organizations/1", "/contacts/1", "/deals/1"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).not.toBeEmpty();
    await expect(page.getByRole("button", { name: /^Edit (organization|contact|deal)$/ })).toBeVisible();
  }
});

test("the three fonts load with every request outside this computer blocked", async ({ page }) => {
  const outside: string[] = [];
  await page.route(/^https?:\/\/(?!localhost[:/]|127\.0\.0\.1[:/])/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  await page.goto("/");
  await expect(page.getByTestId("fig-open")).toBeVisible();
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const checks = ['16px "Instrument Sans Variable"', '46px "Instrument Serif"', '16px "JetBrains Mono Variable"'];
    return Promise.all(
      checks.map(
        async (font) => (await document.fonts.load(font, "$1,059")).length > 0 && document.fonts.check(font, "$1,059"),
      ),
    );
  });
  expect(fonts).toEqual([true, true, true]);
  expect(outside).toEqual([]);
});

test("an address that doesn't exist, or a deleted record, shows a not found page with a way back", async ({
  page,
  expectConsoleError,
}) => {
  expectConsoleError(/status of 404/);
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /dashboard/i }).last()).toBeVisible();
  await page.goto("/deals/99999");
  await expect(page.getByText("That deal wasn't found.")).toBeVisible();
  await page.getByRole("link", { name: "Go to deals" }).click();
  await expect(page).toHaveURL(/\/deals$/);
});

test("when the backend can't be reached, each screen says so and offers Try again", async ({
  page,
  expectConsoleError,
}) => {
  expectConsoleError(/Failed to load resource|ERR_FAILED|net::/);
  // Only the API's own requests: the app's source files are under /src/api/ too
  const api = (url: URL) => url.pathname.startsWith("/api/");
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/contacts/1"]) {
    let fail = true;
    await page.route(api, (route) => (fail ? route.abort() : route.continue()));
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 10_000 });
    fail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("button", { name: "Try again" })).toBeHidden();
    await page.unroute(api);
  }
});
