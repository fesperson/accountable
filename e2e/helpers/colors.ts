import type { Locator, Page } from "@playwright/test";

/** "#073B4C" as the browser reports it: "rgb(7, 59, 76)". */
export const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};

/** The color the browser gives an element now, for one CSS property. */
export const colorOf = (target: Locator, property: "backgroundColor" | "color" | "fill" = "backgroundColor") =>
  target.evaluate((el, name) => getComputedStyle(el)[name], property);

/** The color behind the whole page. */
export const pageColor = (page: Page) => colorOf(page.locator("html"));
