// Tests of `npm run dev` (R1, R4, C6), with Node's own test runner.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { commandNames, firstTakenPort, isPortFree, nodeIsRecentEnough, waitForReply } from "./platform.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dev = path.join(root, "scripts", "dev.mjs");

function runDev(env, { until, timeout = 90_000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [dev], { cwd: root, env: { ...process.env, ...env } });
    let output = "";
    const finish = (code) => {
      clearTimeout(timer);
      resolve({ code, output, child });
    };
    const onData = (chunk) => {
      output += chunk;
      if (until && until.test(output)) {
        child.stdout.off("data", onData);
        child.stderr.off("data", onData);
        finish(null);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => finish(code));
    const timer = setTimeout(() => {
      child.kill("SIGINT");
      finish("timeout");
    }, timeout);
  });
}

function listen(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen({ port, host: "127.0.0.1" }, () => resolve(server));
  });
}

test("command names suit each platform", () => {
  assert.deepEqual(commandNames("win32"), { npm: "npm.cmd", uv: "uv.exe" });
  assert.deepEqual(commandNames("darwin"), { npm: "npm", uv: "uv" });
  assert.deepEqual(commandNames("linux"), { npm: "npm", uv: "uv" });
});

test("the Node version check", () => {
  assert.equal(nodeIsRecentEnough("v24.0.0"), true);
  assert.equal(nodeIsRecentEnough("v26.15.1"), true);
  assert.equal(nodeIsRecentEnough("v22.11.0"), false);
});

test("the port check finds a taken port", async () => {
  const server = await listen(8391);
  try {
    assert.equal(await isPortFree(8391), false);
    assert.equal(await firstTakenPort([8392, 8391]), 8391);
    assert.equal(await firstTakenPort([8392]), null);
  } finally {
    server.close();
  }
});

test("waiting for a server: true once it answers, false if it never does", async () => {
  // A port the system gives out, so it can't clash with anything already running
  const server = http.createServer((_req, res) => res.end("ok"));
  await new Promise((resolve) => server.listen({ port: 0, host: "127.0.0.1" }, resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    assert.equal(await waitForReply(url, 2_000, 100), true);
  } finally {
    // fetch keeps its connection open, which would hold close() up for the server's keep-alive time
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  // Nothing listens there now, so the wait gives up rather than going on as if it had started
  assert.equal(await waitForReply(url, 600, 100), false);
});

test("every npm script works in Windows' command prompt too", () => {
  const scripts = [
    ...Object.values(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).scripts),
    ...Object.values(JSON.parse(fs.readFileSync(path.join(root, "frontend", "package.json"), "utf8")).scripts),
  ];
  for (const script of scripts) {
    assert.doesNotMatch(script, /(^|\s|&&)(rm|export|cp|mv)\s/, script);
    assert.doesNotMatch(script, /(^|\s)[A-Z_]+=\S+\s/, script);
    assert.doesNotMatch(script, /(^|[^&])&([^&]|$)/, script);
    assert.doesNotMatch(script, /'/, script);
  }
});

test("with a port taken, it names the port and stops", async () => {
  const server = await listen(8393);
  try {
    const { code, output } = await runDev({ ACCOUNTABLE_API_PORT: "8393", ACCOUNTABLE_FRONTEND_PORT: "5393" });
    assert.notEqual(code, 0);
    assert.match(output, /Port 8393 is already in use/);
  } finally {
    server.close();
  }
});

test("without uv, it says how to install it", async () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-no-uv-"));
  const { code, output } = await runDev({
    PATH: bin,
    Path: bin,
    ACCOUNTABLE_API_PORT: "8394",
    ACCOUNTABLE_FRONTEND_PORT: "5394",
  });
  assert.notEqual(code, 0);
  assert.match(output, /needs uv/);
  assert.match(output, /docs\.astral\.sh\/uv/);
  fs.rmSync(bin, { recursive: true, force: true });
});

test("with free ports, it starts both servers and prints the address", async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-dev-"));
  const { output, child } = await runDev(
    {
      ACCOUNTABLE_API_PORT: "8395",
      ACCOUNTABLE_FRONTEND_PORT: "5395",
      ACCOUNTABLE_DATABASE_URL: `sqlite:///${path.join(data, "dev.db").split(path.sep).join("/")}`,
    },
    { until: /running at http:\/\/localhost:5395/ },
  );
  try {
    assert.match(output, /Accountable is running at http:\/\/localhost:5395/);
    const reply = await fetch("http://127.0.0.1:5395/api/health");
    assert.equal(reply.status, 200);
    assert.deepEqual(await reply.json(), { status: "ok" });
  } finally {
    const exited = new Promise((resolve) => child.on("exit", resolve));
    child.kill("SIGINT");
    await exited;
  }
  // Ctrl+C stops both servers
  for (let i = 0; i < 40 && !((await isPortFree(8395)) && (await isPortFree(5395))); i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(await isPortFree(8395), true);
  assert.equal(await isPortFree(5395), true);
  fs.rmSync(data, { recursive: true, force: true });
});
