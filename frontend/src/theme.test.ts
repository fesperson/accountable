// Reads the colors in index.css and checks them against spec section 4 (C1, C2).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const css = fs.readFileSync(path.join(__dirname, "index.css"), "utf8");
const colors: Record<string, string> = Object.fromEntries(
  [...css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, hex]) => [name, hex.toLowerCase()]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("stage colors", () => {
  test("each stage has the color in section 4", () => {
    expect(colors["stage-new"]).toBe("#06d6a0");
    expect(colors["stage-qualified"]).toBe("#ffc145");
    expect(colors["stage-proposal"]).toBe("#f78c6b");
    expect(colors["stage-negotiation"]).toBe("#118ab2");
    expect(colors["stage-negotiation-head"]).toBe("#0e7090");
    expect(colors["stage-won"]).toBe("#073b4c");
    expect(colors["stage-lost"]).toBe("#5b7680");
  });
  test("Won is Midnight, Lost is gray, and no stage uses Raspberry", () => {
    expect(colors["stage-won"]).toBe(colors.midnight);
    const stageColors = Object.entries(colors)
      .filter(([name]) => name.startsWith("stage-"))
      .map(([, hex]) => hex);
    expect(stageColors).not.toContain(colors.raspberry);
    expect(stageColors).not.toContain(colors["raspberry-dark"]);
  });
  test("the page below the band is pale Sea Mist (C12)", () => {
    expect(colors.page).toBe("#e6eced");
    expect(colors.light).toBe("#f0f4f5");
  });
});

describe("contrast of at least 4.5:1", () => {
  const white = "#ffffff";
  const pairs: [string, string, string][] = [
    ["Midnight text on white", colors.ink, white],
    ["Midnight text on light", colors.ink, colors.light],
    ["Midnight text on the page", colors.ink, colors.page],
    ["Midnight text on Add deal buttons", colors.ink, colors.add],
    ["gray text on white", colors.soft, white],
    ["gray text on light", colors.soft, colors.light],
    ["gray text on the page", colors.soft, colors.page],
    ["dark green links on white", colors["green-text"], white],
    ["dark green links on light", colors["green-text"], colors.light],
    ["dark Cerulean on white", colors["cerulean-dark"], white],
    ["dark Cerulean on light", colors["cerulean-dark"], colors.light],
    ["white on dark Cerulean", white, colors["cerulean-dark"]],
    ["dark Raspberry on white", colors["raspberry-dark"], white],
    ["dark Raspberry on light", colors["raspberry-dark"], colors.light],
    ["white on dark Raspberry", white, colors["raspberry-dark"]],
    ["Marigold text on white", colors["marigold-text"], white],
    ["Marigold text on light", colors["marigold-text"], colors.light],
    ["Coral text on white", colors["coral-text"], white],
    ["Coral text on light", colors["coral-text"], colors.light],
    ["Midnight on Sea Green buttons", colors.ink, colors.green],
    ["Sea Mist on Midnight in the band", colors.mist, colors.midnight],
    ["Sea Green on Midnight in the band", colors.green, colors.midnight],
    ["white on Midnight", white, colors.midnight],
    ["Midnight on the New heading", colors.ink, colors["stage-new"]],
    ["Midnight on the Qualified heading", colors.ink, colors["stage-qualified"]],
    ["Midnight on the Proposal heading", colors.ink, colors["stage-proposal"]],
    ["white on the Negotiation heading", white, colors["stage-negotiation-head"]],
    ["white on the Won heading", white, colors["stage-won"]],
    ["white on the Lost heading", white, colors["stage-lost"]],
  ];
  test.each(pairs)("%s", (_label, text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
  test("the band's own figures from the spec", () => {
    expect(contrast(colors.mist, colors.midnight)).toBeCloseTo(8.3, 0);
    expect(contrast(colors.green, colors.midnight)).toBeCloseTo(6.4, 0);
  });
  test("text box outlines stand out from white (3:1 for outlines)", () => {
    expect(contrast(colors.outline, white)).toBeGreaterThanOrEqual(3);
  });
});
