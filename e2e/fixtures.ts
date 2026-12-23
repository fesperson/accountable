import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, expect } from "@playwright/test";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const E2E_DATABASE = path.join(root, "data", "e2e.db");
const uv = process.platform === "win32" ? "uv.exe" : "uv";

/** Reset the test database with the same commands people use. */
export function resetData(kind: "seed" | "empty" = "seed", databasePath = E2E_DATABASE): void {
  execFileSync(uv, ["run", "python", "-m", "app.cli", kind], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DATABASE_URL: `sqlite:///${databasePath.split(path.sep).join("/")}` },
    stdio: "ignore",
  });
}

type Fixtures = {
  data: "seed" | "empty";
  /** Runs for every test. `allow` accepts console errors that match the pattern. */
  consoleErrors: { allow: (pattern: RegExp) => void };
  /** Console errors a test causes on purpose, such as Chrome's line for a refused request */
  expectConsoleError: (pattern: RegExp) => void;
};

/** A test that starts from fresh data and fails on any console error or page error. */
export const test = base.extend<Fixtures>({
  data: ["seed", { option: true }],
  consoleErrors: [
    async ({ page, data }, use) => {
      resetData(data);
      const errors: string[] = [];
      const allowed: RegExp[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await use({ allow: (pattern) => allowed.push(pattern) });
      const unexpected = errors.filter((text) => !allowed.some((pattern) => pattern.test(text)));
      expect(unexpected, "The browser console had errors").toEqual([]);
    },
    { auto: true },
  ],
  expectConsoleError: async ({ consoleErrors }, use) => {
    await use(consoleErrors.allow);
  },
});

export { expect };
