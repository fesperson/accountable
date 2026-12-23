import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Screenshots for comparing by eye with docs/mockups/2-midnight-final-*.png
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "test-results", "screens");

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

const HEADS: Record<string, string> = {
  new: "#06D6A0",
  qualified: "#FFC145",
  proposal: "#F78C6B",
  negotiation: "#0E7090",
  won: "#073B4C",
  lost: "#5B7680",
};

for (const width of [1280, 1440]) {
  test.describe(`at ${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the dashboard has the band and page colors", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByTestId("fig-open")).toHaveText("$1,059,100");
      await expect(page.getByTestId("recent-activity")).toBeVisible();
      expect(await background(page, ".band")).toBe(rgb("#073B4C"));
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(
        rgb("#E6ECED"),
      );
      // The band's figures and both charts are seen without scrolling (spec section 4)
      const charts = page.getByRole("img", { name: /^Deals won in each of the last 12 months/ });
      expect((await charts.boundingBox())!.y + (await charts.boundingBox())!.height).toBeLessThanOrEqual(900);
      await page.screenshot({ path: path.join(SHOTS, `dashboard-${width}.png`), fullPage: true });
    });

    test("the pipeline's columns, cards and headings are the mockup's", async ({ page }) => {
      await page.goto("/pipeline");
      await expect(page.getByTestId("deal-card").first()).toBeVisible();
      expect(await background(page, ".band")).toBe(rgb("#073B4C"));
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(
        rgb("#E6ECED"),
      );

      for (const [stage, color] of Object.entries(HEADS)) {
        const column = page.getByTestId(`column-${stage}`);
        await expect(column).toBeInViewport({ ratio: 1 });
        expect(await column.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
        expect(await column.getByTestId("column-heading").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
          rgb(color),
        );

        const box = (await column.boundingBox())!;
        const card = column.getByTestId("deal-card").first();
        const cardBox = (await card.boundingBox())!;
        expect(await card.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#F0F4F5"));
        const add = (await column.getByTestId("add-deal").boundingBox())!;
        // 8 pixels on each side, plus the scrollbar's width where scrollbars take up space (spec section 9)
        const scrollbar = await column
          .getByTestId("column-list")
          .evaluate((el: HTMLElement) => el.offsetWidth - el.clientWidth);
        for (const inner of [cardBox, add]) {
          expect(Math.round(inner.x - box.x)).toBe(8 + scrollbar);
          expect(Math.round(box.x + box.width - (inner.x + inner.width))).toBe(8 + scrollbar);
        }
      }
      await page.screenshot({ path: path.join(SHOTS, `pipeline-${width}.png`) });
    });
  });
}
