// Run with `npm run test:speed`, which starts the test servers on about 500 of each record.
// Each screen shows its data within 1 second (S1); search, sort and a drop show their result within 100 milliseconds (S2).
import { expect, test, type Page } from "@playwright/test";

const SCREEN_LIMIT = 1000;
const ACTION_LIMIT = 100;

test.describe.configure({ mode: "serial" });

const errors: string[] = [];
test.beforeEach(({ page }) => {
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

/** The time until `ready` is visible, from the start of opening the address. */
async function timeScreen(page: Page, url: string, ready: (page: Page) => ReturnType<Page["locator"]>) {
  const started = Date.now();
  await page.goto(url);
  await expect(ready(page)).toBeVisible();
  return Date.now() - started;
}

/** In the page: run `act`, then time until `changed` returns true, measured at the next frame. */
async function timeInPage(page: Page, act: string, changed: string): Promise<number> {
  return page.evaluate(
    ([actSource, changedSource]) =>
      new Promise<number>((resolve, reject) => {
        const isChanged = new Function(`return (${changedSource})`)() as () => boolean;
        const started = performance.now();
        const check = () => {
          if (isChanged()) requestAnimationFrame(() => resolve(performance.now() - started));
          else if (performance.now() - started > 5000) reject(new Error("No change within 5 seconds"));
          else queueMicrotask(() => setTimeout(check, 0));
        };
        new Function(actSource)();
        check();
      }),
    [act, changed],
  );
}

test("each screen shows its data within 1 second", async ({ page }) => {
  const screens: [string, (p: Page) => ReturnType<Page["locator"]>][] = [
    ["/", (p) => p.getByTestId("recent-activity")],
    ["/organizations", (p) => p.locator("main table tbody tr").first()],
    ["/contacts", (p) => p.locator("main table tbody tr").first()],
    ["/deals", (p) => p.locator("main table tbody tr").first()],
    ["/pipeline", (p) => p.getByTestId("column-won").getByTestId("deal-card").first()],
    ["/deals/1", (p) => p.getByTestId("timeline-entry").first()],
    ["/contacts/1", (p) => p.getByRole("heading", { level: 2, name: "Deals" })],
  ];
  // The first visit of a development server compiles the code; people see the times after that
  for (const [url, ready] of screens) await timeScreen(page, url, ready);
  const times: Record<string, number> = {};
  for (const [url, ready] of screens) times[url] = await timeScreen(page, url, ready);
  console.log("Screens (ms):", JSON.stringify(times));
  const counts = await page.request.get("/api/deals").then((r) => r.json());
  expect(counts.length).toBeGreaterThanOrEqual(500);
  for (const [url, ms] of Object.entries(times)) expect(ms, url).toBeLessThan(SCREEN_LIMIT);
});

for (const section of ["organizations", "contacts", "deals"]) {
  test(`searching and sorting ${section} show their result within 100 milliseconds`, async ({ page }) => {
    await page.goto(`/${section}`);
    await expect(page.locator("main table tbody tr").first()).toBeVisible();
    await expect(page.getByTestId("row-count")).toHaveText(/of \d{3}/);

    const search = await timeInPage(
      page,
      `const input = document.querySelector('input[placeholder^="Search"]');
       Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "ar");
       input.dispatchEvent(new Event("input", { bubbles: true }));
       window.__before = document.querySelector('[data-testid="row-count"]').textContent;`,
      `() => document.querySelector('[data-testid="row-count"]').textContent !== window.__before`,
    );
    const sort = await timeInPage(
      page,
      `window.__before = document.querySelector("main table tbody tr td").textContent;
       document.querySelector("main table thead th button").click();`,
      `() => document.querySelector("main table tbody tr td").textContent !== window.__before`,
    );
    console.log(`${section}: search ${search.toFixed(0)} ms, sort ${sort.toFixed(0)} ms`);
    expect(search).toBeLessThan(ACTION_LIMIT);
    expect(sort).toBeLessThan(ACTION_LIMIT);
  });
}

test("a drop in the Won column, the longest, shows its result within 100 milliseconds", async ({ page }) => {
  await page.goto("/pipeline");
  const won = page.getByTestId("column-won");
  const cards = won.getByTestId("deal-card");
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(100);

  const times: number[] = [];
  for (let i = 0; i < 3; i++) {
    const first = await cards.first().locator("h3").textContent();
    await cards.first().focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(250);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(400);
    // Watch for the card list's new order, then drop
    await page.evaluate((name) => {
      const list = document.querySelector('[data-testid="column-won"] [data-testid="column-list"]')!;
      const w = window as unknown as { __dropped: Promise<number>; __start: number };
      w.__dropped = new Promise((resolve) => {
        const done = () => {
          const top = list.querySelector('[data-testid="deal-card"] h3')?.textContent;
          if (top !== name && !document.querySelector("[data-rfd-drag-handle-draggable-id] [data-dragging=true]")) {
            observer.disconnect();
            requestAnimationFrame(() => resolve(performance.now() - w.__start));
          }
        };
        const observer = new MutationObserver(done);
        observer.observe(list, { childList: true, subtree: true });
      });
      window.addEventListener("keydown", () => (w.__start = performance.now()), { capture: true, once: true });
    }, first);
    await page.keyboard.press("Space");
    times.push(await page.evaluate(() => (window as unknown as { __dropped: Promise<number> }).__dropped));
    await expect(cards.nth(1).locator("h3")).toHaveText(first!);
  }
  console.log("Drops in Won (ms):", times.map((t) => t.toFixed(0)).join(", "));
  expect(Math.max(...times)).toBeLessThan(ACTION_LIMIT);
});
