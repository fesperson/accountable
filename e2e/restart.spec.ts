import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { resetData } from "./fixtures";

// Its own backend and database, started and stopped like a real one
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8110;
const DATABASE = path.join(root, "data", "e2e-restart.db");
const BASE = `http://localhost:${PORT}/api`;
const ORIGIN = { Origin: "http://localhost:5273" };
const windows = process.platform === "win32";

function start(): ChildProcess {
  return spawn(
    windows ? "uv.exe" : "uv",
    ["run", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(PORT), "--log-level", "warning"],
    {
      cwd: root,
      env: {
        ...process.env,
        ACCOUNTABLE_DATABASE_URL: `sqlite:///${DATABASE.split(path.sep).join("/")}`,
        ACCOUNTABLE_FRONTEND_PORT: "5273",
      },
      stdio: "ignore",
      detached: !windows,
    },
  );
}

async function stop(child: ChildProcess) {
  const exited = new Promise((resolve) => child.once("exit", resolve));
  if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else process.kill(-child.pid!, "SIGTERM");
  await exited;
}

test.afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) rmSync(DATABASE + suffix, { force: true });
});

test("a change is still there after a stop and start, and emptied data stays empty", async ({ request }) => {
  test.setTimeout(90_000);
  for (const suffix of ["", "-wal", "-shm"]) rmSync(DATABASE + suffix, { force: true });
  const healthy = async () =>
    expect
      .poll(async () => (await request.get(`${BASE}/health`).catch(() => null))?.status(), { timeout: 30_000 })
      .toBe(200);
  const names = async () =>
    ((await (await request.get(`${BASE}/organizations`)).json()) as { name: string }[]).map((o) => o.name);

  // The first start adds the sample data
  let server = start();
  await healthy();
  expect(await names()).toHaveLength(25);
  const added = await request.post(`${BASE}/organizations`, { data: { name: "Restart Check Ltd" }, headers: ORIGIN });
  expect(added.status()).toBe(201);
  await stop(server);

  server = start();
  await healthy();
  expect(await names()).toContain("Restart Check Ltd");
  await stop(server);

  // Emptied, then started again: the sample data isn't added back
  resetData("empty", DATABASE);
  server = start();
  await healthy();
  expect(await names()).toEqual([]);
  expect((await (await request.get(`${BASE}/dashboard`)).json()).record_count).toBe(0);
  await stop(server);
});
