import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { colorOf, pageColor, rgb } from "./helpers/colors";

// Screenshots in both modes. The light ones are for comparing by eye with docs/mockups/2-midnight-final-*.png
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "test-results", "screens");

// The headings that are the same in both modes. Won's is in COLORS.
const HEADS: Record<string, string> = {
  new: "#06D6A0",
  qualified: "#FFC145",
  proposal: "#F78C6B",
  negotiation: "#0E7090",
  lost: "#5B7680",
};

// Spec section 4
const COLORS = {
  light: { page: "#E6ECED", panel: "#FFFFFF", card: "#F0F4F5", won: "#073B4C" },
  dark: { page: "#04232E", panel: "#000000", card: "#0E3542", won: "#CDD8DB" },
};

/** Opens a screen in the mode, chosen with the button as a person would. The app starts in light mode. */
async function openIn(page: Page, mode: "light" | "dark", address: string) {
  await page.goto(address);
  if (mode === "dark") await page.getByRole("button", { name: "Switch to dark mode" }).click();
  const other = mode === "dark" ? "light" : "dark";
  await expect(page.getByRole("button", { name: `Switch to ${other} mode` })).toBeVisible();
  // So the button isn't drawn in its hover color in the screenshots
  await page.mouse.move(0, 0);
}

for (const [width, mode] of [
  [1280, "light"],
  [1280, "dark"],
  [1440, "light"],
  [1440, "dark"],
] as const) {
  test.describe(`at ${width} wide in ${mode} mode`, () => {
    test.use({ viewport: { width, height: 900 } });
    const colors = COLORS[mode];

    test("the dashboard has the band and page colors", async ({ page }) => {
      await openIn(page, mode, "/");
      await expect(page.getByTestId("fig-open")).toHaveText("$1,059,100");
      await expect(page.getByTestId("recent-activity")).toBeVisible();
      expect(await colorOf(page.locator(".band"))).toBe(rgb("#073B4C"));
      expect(await pageColor(page)).toBe(rgb(colors.page));
      // The band's figures and both charts are seen without scrolling (spec section 4)
      const charts = page.getByRole("img", { name: /^Deals won in each of the last 12 months/ });
      expect((await charts.boundingBox())!.y + (await charts.boundingBox())!.height).toBeLessThanOrEqual(900);
      await page.screenshot({ path: path.join(SHOTS, `dashboard-${mode}-${width}.png`), fullPage: true });
    });

    test("the pipeline's columns, cards and headings are the mockup's", async ({ page }) => {
      await openIn(page, mode, "/pipeline");
      await expect(page.getByTestId("deal-card").first()).toBeVisible();
      expect(await colorOf(page.locator(".band"))).toBe(rgb("#073B4C"));
      expect(await pageColor(page)).toBe(rgb(colors.page));

      for (const [stage, color] of Object.entries({ ...HEADS, won: colors.won })) {
        const column = page.getByTestId(`column-${stage}`);
        await expect(column).toBeInViewport({ ratio: 1 });
        expect(await colorOf(column)).toBe(rgb(colors.panel));
        expect(await colorOf(column.getByTestId("column-heading"))).toBe(rgb(color));

        const box = (await column.boundingBox())!;
        const card = column.getByTestId("deal-card").first();
        const cardBox = (await card.boundingBox())!;
        expect(await colorOf(card)).toBe(rgb(colors.card));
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
      await page.screenshot({ path: path.join(SHOTS, `pipeline-${mode}-${width}.png`) });
    });
  });
}
