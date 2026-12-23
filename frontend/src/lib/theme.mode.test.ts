// Light and dark mode: starting, switching and remembering (M1 to M3).
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { currentMode, MODE_KEY, switchMode } from "./theme";

const root = document.documentElement;
const html = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
const headScript = /<script>([\s\S]*?)<\/script>/.exec(html)![1];

/** Runs the script in index.html's head, as the browser does when the page loads. */
const loadPage = () => new Function(headScript)();

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  root.style.colorScheme = "";
});
afterEach(() => vi.restoreAllMocks());

describe("when the page loads", () => {
  test("it's light when nothing is stored", () => {
    loadPage();
    expect(currentMode()).toBe("light");
    expect(root.style.colorScheme).toBe("");
  });
  test("a stored dark mode is set, with the browser's own colors", () => {
    localStorage.setItem(MODE_KEY, "dark");
    loadPage();
    expect(currentMode()).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
  });
  test("an unknown stored value is ignored", () => {
    localStorage.setItem(MODE_KEY, "purple");
    loadPage();
    expect(currentMode()).toBe("light");
    expect(root.dataset.theme).toBeUndefined();
  });
  test("it's light when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    expect(loadPage).not.toThrow();
    expect(currentMode()).toBe("light");
  });
});

describe("switching", () => {
  test("goes to dark and back, and stores each choice for the next load", () => {
    expect(switchMode()).toBe("dark");
    expect(currentMode()).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(localStorage.getItem(MODE_KEY)).toBe("dark");

    expect(switchMode()).toBe("light");
    expect(currentMode()).toBe("light");
    expect(root.style.colorScheme).toBe("light");
    expect(localStorage.getItem(MODE_KEY)).toBe("light");
  });
  test("still works when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    expect(switchMode()).toBe("dark");
    expect(currentMode()).toBe("dark");
    expect(switchMode()).toBe("light");
  });
});
