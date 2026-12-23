import type { Locator, Page } from "@playwright/test";

/** Drags with the mouse in small steps, past the library's threshold, and drops on `target`. */
export async function mouseDrag(
  page: Page,
  card: Locator,
  target: Locator,
  { offsetY = 12 }: { offsetY?: number } = {},
) {
  await card.scrollIntoViewIfNeeded();
  const from = await card.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("Nothing to drag, or nowhere to drop");
  const startX = from.x + from.width / 2;
  const startY = from.y + Math.min(20, from.height / 2);
  const endX = to.x + to.width / 2;
  const endY = to.y + offsetY;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX, startY + 8, { steps: 4 });
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(startX + ((endX - startX) * i) / steps, startY + 8 + ((endY - startY - 8) * i) / steps);
  }
  await page.waitForTimeout(150);
  await page.mouse.up();
}

/** Drags with the keyboard: space to lift, arrows to move, space to drop. */
export async function keyboardDrag(
  page: Page,
  card: Locator,
  moves: ("ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight")[],
) {
  await card.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(120);
  for (const key of moves) {
    await page.keyboard.press(key);
    await page.waitForTimeout(220);
  }
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
}
