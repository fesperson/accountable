// npm run test:speed: seeds about 500 of each record into data/speed.db, then runs the timed checks
// in e2e/speed.spec.ts against it (spec S1 and S2).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(npx, ["playwright", "test", "e2e/speed.spec.ts"], {
  cwd: root,
  env: { ...process.env, ACCOUNTABLE_SPEED: "1" },
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
