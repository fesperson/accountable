// Used by playwright.config.ts. `backend` seeds data/e2e.db and starts the API on the test port;
// `frontend` starts Vite on its test port, pointing at that API.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { commandNames } from "./platform.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// The speed run (npm run test:speed) has its own database with about 500 of each record
const speed = Boolean(process.env.ACCOUNTABLE_SPEED);
export const E2E = {
  apiPort: 8100,
  frontendPort: 5273,
  database: path.join(root, "data", speed ? "speed.db" : "e2e.db"),
};

const names = commandNames();
const env = {
  ...process.env,
  ACCOUNTABLE_DATABASE_URL: `sqlite:///${E2E.database.split(path.sep).join("/")}`,
  ACCOUNTABLE_API_PORT: String(E2E.apiPort),
  ACCOUNTABLE_FRONTEND_PORT: String(E2E.frontendPort),
};
const options = { cwd: root, env, stdio: "inherit", shell: process.platform === "win32" };

const which = process.argv[2];
if (which === "backend") {
  const seeded = spawnSync(
    names.uv,
    ["run", "python", "-m", "app.cli", "seed", ...(speed ? ["--size", "500"] : [])],
    options,
  );
  if (seeded.status !== 0) process.exit(seeded.status ?? 1);
  const child = spawn(
    names.uv,
    [
      "run",
      "uvicorn",
      "app.main:app",
      "--host",
      "127.0.0.1",
      "--port",
      String(E2E.apiPort),
      "--no-access-log",
      "--log-level",
      "warning",
    ],
    options,
  );
  child.on("exit", (code) => process.exit(code ?? 0));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
} else if (which === "frontend") {
  // --bypass-lock: Vite refuses a second dev server for the same folder, and the tests run beside a real copy
  const child = spawn(names.npm, ["run", "dev", "-w", "frontend", "--", "--bypass-lock"], options);
  child.on("exit", (code) => process.exit(code ?? 0));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
}
