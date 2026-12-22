// `npm run dev`: checks what's needed, installs what's missing, then starts the backend and the frontend.
// Uses only Node's own modules, so it runs before anything is installed.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { commandNames, firstTakenPort, nodeIsRecentEnough } from "./platform.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = commandNames();
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const frontendPort = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173);
const spawnOptions = { cwd: root, shell: process.platform === "win32" };

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function newerThan(a, b) {
  try {
    return fs.statSync(a).mtimeMs >= fs.statSync(b).mtimeMs;
  } catch {
    return false;
  }
}

function run(command, args) {
  const result = spawnSync(command, args, { ...spawnOptions, stdio: "inherit" });
  if (result.error || result.status !== 0) stop(`"${command} ${args.join(" ")}" failed. See the messages above.`);
}

// 1. What's needed first
if (!nodeIsRecentEnough(process.version)) {
  stop(`Accountable needs Node.js 24 or later, and this is ${process.version}. Install the current LTS from https://nodejs.org.`);
}
const uvCheck = spawnSync(names.uv, ["--version"], { ...spawnOptions, stdio: "ignore" });
if (uvCheck.error || uvCheck.status !== 0) {
  stop("Accountable needs uv, which runs its Python backend. Install it from https://docs.astral.sh/uv/getting-started/installation/ and run npm run dev again.");
}

// 2. Ports
const taken = await firstTakenPort([apiPort, frontendPort]);
if (taken !== null) {
  stop(`Port ${taken} is already in use, so Accountable can't start. It may already be running in another window. Close it, or stop whatever uses port ${taken}, then run npm run dev again.`);
}

// 3. Installs
const lock = path.join(root, "package-lock.json");
const installed = path.join(root, "node_modules", ".package-lock.json");
if (!newerThan(installed, lock)) {
  console.log("Installing the frontend's libraries...");
  run(names.npm, ["install"]);
}
const venv = path.join(root, ".venv");
if (!fs.existsSync(venv) || !newerThan(venv, path.join(root, "uv.lock"))) {
  console.log("Installing the backend's libraries...");
  run(names.uv, ["sync"]);
  fs.utimesSync(venv, new Date(), new Date());
}

// 4. Start both
const children = [];
const env = {
  ...process.env,
  ACCOUNTABLE_API_PORT: String(apiPort),
  ACCOUNTABLE_FRONTEND_PORT: String(frontendPort),
};

function start(command, args, label) {
  // On Mac and Linux each server gets its own process group, so stopping it also stops what it started
  const child = spawn(command, args, {
    ...spawnOptions,
    env,
    stdio: ["ignore", "inherit", "inherit"],
    detached: process.platform !== "win32",
  });
  child.on("exit", (code) => {
    if (!shuttingDown) {
      shutdown();
      stop(`The ${label} stopped unexpectedly${code === null ? "" : ` (code ${code})`}. See the messages above.`);
    }
  });
  children.push(child);
  return child;
}

let shuttingDown = false;
function shutdown() {
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
      else {
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {
          child.kill("SIGTERM");
        }
      }
    }
  }
}
process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});

start(names.uv, ["run", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(apiPort), "--no-access-log"], "backend");

async function waitForHealth() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const reply = await fetch(`http://127.0.0.1:${apiPort}/api/health`, { headers: { Host: "127.0.0.1" } });
      if (reply.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  shutdown();
  stop("The backend didn't start within a minute. See the messages above.");
}
await waitForHealth();

// --bypass-lock: the port check above already stops a second copy on the same ports, and Vite's own
// lock would stop the tests, which run their own copy on other ports beside this one
start(names.npm, ["run", "dev", "-w", "frontend", "--", "--clearScreen", "false", "--bypass-lock"], "frontend");

// Wait for Vite, then print the address
const deadline = Date.now() + 60_000;
while (Date.now() < deadline) {
  try {
    const reply = await fetch(`http://127.0.0.1:${frontendPort}/`);
    if (reply.ok) break;
  } catch {
    // not up yet
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
}
console.log(`\n  Accountable is running at http://localhost:${frontendPort}\n  Press Ctrl+C to stop it.\n`);
