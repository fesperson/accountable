// Reads the colors in index.css and checks them, in both modes, against spec section 4 (C1, C2, C12 to C14).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

type Colors = Record<string, string>;

const css = fs.readFileSync(path.join(__dirname, "index.css"), "utf8");

/** The color tokens written between a selector's braces, exactly as they're written. */
function tokensIn(selector: string): Colors {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`index.css has no ${selector}`);
  // Neither block has braces inside it, so the first closing one ends it
  const block = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
}

// Each mode is read separately. Dark mode only lists what changes, and gets everything else from light mode.
const written = { light: tokensIn("@theme"), dark: { ...tokensIn("@theme"), ...tokensIn(':root[data-theme="dark"]') } };

/** A token as a hex color. It works out `var()`, and the mixes with white or black behind badges and errors. */
function hex(colors: Colors, value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  if (value === "white") return "#ffffff";
  if (value === "black") return "#000000";
  const token = /^var\(--color-([a-z-]+)\)$/.exec(value);
  if (token) return hex(colors, colors[token[1]]);
  const mix = /^color-mix\(in srgb, (.+) (\d+)%, (white|black)\)$/.exec(value);
  if (!mix) throw new Error(`Not a color this test can read: ${value}`);
  const [color, base] = [hex(colors, mix[1]), hex(colors, mix[3])];
  const share = Number(mix[2]) / 100;
  const channels = [1, 3, 5].map((i) =>
    Math.round(parseInt(color.slice(i, i + 2), 16) * share + parseInt(base.slice(i, i + 2), 16) * (1 - share)),
  );
  return `#${channels.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MODES = ["light", "dark"] as const;
const color = (mode: (typeof MODES)[number], name: string) => {
  const value = written[mode][name];
  if (!value) throw new Error(`index.css has no --color-${name}`);
  return hex(written[mode], value);
};

/** Every light value, so that a change for dark mode can't alter light mode by accident. */
const LIGHT: Colors = {
  white: "#ffffff",
  transparent: "transparent",
  current: "currentColor",
  midnight: "#073b4c",
  mist: "#cdd8db",
  green: "#06d6a0",
  marigold: "#ffc145",
  coral: "#f78c6b",
  cerulean: "#118ab2",
  raspberry: "#ef476f",
  grid: "#1f4f5f",
  "chart-axis": "#47656f",
  "chart-hover-line": "rgba(205, 216, 219, 0.35)",
  "chart-hover-bar": "rgba(205, 216, 219, 0.08)",
  page: "#e6eced",
  panel: "#ffffff",
  light: "#f0f4f5",
  add: "#e1e9eb",
  list: "#ffffff",
  "list-active": "#f0f4f5",
  selected: "#ffffff",
  "row-hover": "#f7f9fa",
  drop: "#f7f9fa",
  line: "#cdd8db",
  scrollbar: "#b9c8cd",
  ink: "#073b4c",
  soft: "#47656f",
  outline: "#5b7680",
  "green-text": "#067a5c",
  "cerulean-dark": "#0e7090",
  "cerulean-text": "#0e7090",
  "raspberry-dark": "#c2224a",
  "raspberry-text": "#c2224a",
  "marigold-text": "#8a5a00",
  "coral-text": "#a8452a",
  "status-lead": "#f0f4f5",
  "status-qualified": "color-mix(in srgb, var(--color-marigold) 22%, white)",
  "status-customer": "color-mix(in srgb, var(--color-green) 18%, white)",
  "error-box": "color-mix(in srgb, var(--color-raspberry) 10%, white)",
  "delete-hover": "color-mix(in srgb, var(--color-raspberry) 12%, white)",
  message: "#073b4c",
  "message-text": "#ffffff",
  "message-tick": "#06d6a0",
  "stage-icon": "#073b4c",
  "stage-icon-text": "#ffffff",
  "stage-new": "#06d6a0",
  "stage-qualified": "#ffc145",
  "stage-proposal": "#f78c6b",
  "stage-negotiation": "#118ab2",
  "stage-negotiation-head": "#0e7090",
  "stage-won": "#073b4c",
  "stage-won-text": "#ffffff",
  "stage-lost": "#5b7680",
  "shade-near": "rgba(7, 59, 76, 0.08)",
  "shade-far": "rgba(7, 59, 76, 0.07)",
  "shade-dialog": "rgba(7, 59, 76, 0.25)",
  "shade-selected": "rgba(7, 59, 76, 0.12)",
  "drag-ring": "color-mix(in oklab, #073b4c 10%, transparent)",
};

describe("light mode", () => {
  test("every color is what it was before dark mode", () => {
    expect(written.light).toEqual(LIGHT);
  });
});

describe("dark mode", () => {
  test("the surfaces and text are the ones in section 4", () => {
    const expected: Colors = {
      page: "#04232e",
      panel: "#000000",
      light: "#0e3542",
      add: "#174857",
      list: "#0e3542",
      "list-active": "#174857",
      ink: "#cdd8db",
      soft: "#9db2b9",
      outline: "#5b7680",
      "green-text": "#5fe6c0",
      "cerulean-dark": "#0e7090",
      "cerulean-text": "#5cc0e0",
      "raspberry-dark": "#c2224a",
      "raspberry-text": "#ff8fa8",
      "marigold-text": "#ffd27a",
      "coral-text": "#faa88f",
      message: "#cdd8db",
      "message-text": "#073b4c",
    };
    expect(Object.fromEntries(Object.keys(expected).map((name) => [name, color("dark", name)]))).toEqual(expected);
  });
  test("it only changes colors that light mode has too", () => {
    expect(Object.keys(written.dark).sort()).toEqual(Object.keys(LIGHT).sort());
  });
  test("the brand's own colors, and the charts in the band, stay the same", () => {
    const same = ["white", "midnight", "mist", "green", "marigold", "coral", "cerulean", "raspberry"];
    const charts = Object.keys(LIGHT).filter((name) => name === "grid" || name.startsWith("chart-"));
    for (const name of [...same, ...charts]) expect(written.dark[name], name).toBe(LIGHT[name]);
  });
});

describe("stage colors", () => {
  test("only Won changes in dark mode, to Sea Mist with Midnight text (C14)", () => {
    const stages = Object.keys(LIGHT).filter((name) => /^stage-(?!icon)/.test(name));
    const changed = stages.filter((name) => written.dark[name] !== written.light[name]);
    expect(changed).toEqual(["stage-won", "stage-won-text"]);
    expect(color("light", "stage-won")).toBe(color("light", "midnight"));
    expect(color("dark", "stage-won")).toBe(color("dark", "mist"));
    expect(color("dark", "stage-won-text")).toBe(color("dark", "midnight"));
  });
  test.each(MODES)("no stage uses Raspberry in %s mode", (mode) => {
    const stages = Object.keys(LIGHT).filter((name) => name.startsWith("stage-"));
    const used = stages.map((name) => color(mode, name));
    expect(used).not.toContain(color(mode, "raspberry"));
    expect(used).not.toContain(color(mode, "raspberry-dark"));
  });
});

/** Every text token, with the backgrounds it's used on. */
const TEXT_ON: [text: string, backgrounds: string[]][] = [
  ["ink", ["panel", "light", "page", "add", "list", "list-active", "selected", "row-hover", "drop"]],
  ["soft", ["panel", "light", "page", "list", "list-active", "row-hover", "status-lead"]],
  ["green-text", ["panel", "light", "list", "list-active", "row-hover", "status-customer"]],
  ["cerulean-text", ["panel", "light"]],
  ["raspberry-text", ["panel", "light", "row-hover", "error-box", "delete-hover"]],
  ["marigold-text", ["panel", "light", "status-qualified"]],
  ["coral-text", ["panel", "light"]],
  ["message-text", ["message"]],
  ["white", ["midnight", "cerulean-dark", "raspberry-dark", "stage-negotiation-head", "stage-lost"]],
  ["midnight", ["green", "stage-new", "stage-qualified", "stage-proposal"]],
  ["stage-won-text", ["stage-won"]],
  ["stage-icon-text", ["stage-icon"]],
  ["mist", ["midnight"]],
  ["green", ["midnight"]],
];

describe.each(MODES)("contrast in %s mode", (mode) => {
  const pairs = TEXT_ON.flatMap(([text, backgrounds]) => backgrounds.map((background) => [text, background]));
  test.each(pairs)("%s on %s is at least 4.5:1", (text, background) => {
    expect(contrast(color(mode, text), color(mode, background))).toBeGreaterThanOrEqual(4.5);
  });
  test("text box outlines, and a message's tick, are at least 3:1", () => {
    expect(contrast(color(mode, "outline"), color(mode, "panel"))).toBeGreaterThanOrEqual(3);
    expect(contrast(color(mode, "message-tick"), color(mode, "message"))).toBeGreaterThanOrEqual(3);
  });
  test("the band's own figures from the spec", () => {
    expect(contrast(color(mode, "mist"), color(mode, "midnight"))).toBeCloseTo(8.3, 0);
    expect(contrast(color(mode, "green"), color(mode, "midnight"))).toBeCloseTo(6.4, 0);
  });
});

/**
 * Surfaces seen side by side, which must not blend into each other. The ones left out have something else that
 * sets them apart in light mode, such as a shadow. When a badge or panel appears somewhere new, add the pair here.
 */
const SIDE_BY_SIDE: [surface: string, around: string[]][] = [
  ["panel", ["page", "midnight"]],
  ["drop", ["page"]],
  ["light", ["panel"]],
  ["add", ["panel"]],
  ["selected", ["light"]],
  ["list-active", ["list"]],
  ["status-lead", ["panel", "midnight"]],
  ["status-qualified", ["panel", "midnight"]],
  ["status-customer", ["panel", "midnight"]],
  ["message", ["panel", "page"]],
  ["stage-icon", ["panel"]],
];

describe.each(MODES)("surfaces in %s mode", (mode) => {
  const pairs = SIDE_BY_SIDE.flatMap(([surface, around]) => around.map((other) => [surface, other]));
  // 1.1:1 is about as faint as the design goes: light mode's cards on their white column are 1.11:1
  test.each(pairs)("%s stands out from %s", (surface, other) => {
    expect(contrast(color(mode, surface), color(mode, other))).toBeGreaterThanOrEqual(1.1);
  });
});

test("in dark mode, every text color is readable on the page, panels, cards and Add deal buttons (section 4)", () => {
  const texts = ["ink", "soft", "green-text", "cerulean-text", "raspberry-text", "marigold-text", "coral-text"];
  for (const text of texts) {
    for (const background of ["page", "panel", "light", "add"]) {
      const ratio = contrast(color("dark", text), color("dark", background));
      expect(ratio, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("components never write a color themselves, so colors stay in index.css", () => {
  const files = fs
    .readdirSync(__dirname, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
  expect(files.length).toBeGreaterThan(40);
  // A color code, `rgba(` or `rgb(`, or a mix with white or black
  const colorCode = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b|\brgba?\(|,\s*(?:white|black)\s*\)/i;
  const found = files.filter((file) => colorCode.test(fs.readFileSync(path.join(__dirname, file), "utf8")));
  expect(found).toEqual([]);
});
