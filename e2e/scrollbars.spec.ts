import { expect, test } from "./fixtures";
import { keyboardDrag } from "./helpers/drag";

// Windows, Linux and a Mac with a mouse show scrollbars that take up space, but a Mac with only a trackpad doesn't.
// This styles them so that they take 10 pixels on every computer, so a problem they cause shows up everywhere.
// Playwright hides scrollbars unless this is left out
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test.beforeEach(async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  await page.addStyleTag({
    content:
      "* { scrollbar-width: auto !important; scrollbar-color: auto !important } ::-webkit-scrollbar { width: 10px }",
  });
  // Without this, the tests would pass without testing anything if Chrome stopped applying the style
  const list = page.getByTestId("column-list").first();
  await expect.poll(() => list.evaluate((el: HTMLElement) => el.offsetWidth - el.clientWidth)).toBeGreaterThan(0);
});

test("with visible scrollbars, a keyboard drag still moves a card to the next column", async ({ page }) => {
  const card = page.getByTestId("deal-card").filter({ hasText: "Fleet tracking rollout" });
  await keyboardDrag(page, card, ["ArrowRight"]);
  await expect(page.getByTestId("column-qualified").getByText("Fleet tracking rollout")).toBeVisible();
});

test("with visible scrollbars, the cards stay centered and as wide as the Add deal button", async ({ page }) => {
  const column = page.getByTestId("column-new");
  const box = (await column.boundingBox())!;
  const add = (await column.getByTestId("add-deal").boundingBox())!;
  const card = (await column.getByTestId("deal-card").first().boundingBox())!;
  for (const inner of [add, card]) {
    // The 8 pixels of space, and the scrollbar's 10 on both sides
    expect(Math.round(inner.x - box.x)).toBe(18);
    expect(Math.round(box.x + box.width - (inner.x + inner.width))).toBe(18);
  }
});
