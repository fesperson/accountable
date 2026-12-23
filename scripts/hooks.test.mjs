// Tests of the two Claude Code hooks, with Node's own test runner.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { editsEnv } from "./protect-env-hook.mjs";
import { decide, failuresIn } from "./stop-hook.mjs";

const scripts = path.dirname(fileURLToPath(import.meta.url));

/** Runs a hook as Claude Code does, with the event as JSON on standard input. */
function runHook(name, input) {
  return spawnSync(process.execPath, [path.join(scripts, name)], { input: JSON.stringify(input), encoding: "utf8" });
}

const checkOutput = `
=== Prettier
All matched files use Prettier code style!

=== ESLint
deals.ts
  1:7  error  'x' is never used

=== Unit tests
40 passed

=== Summary
pass  Prettier (2.1s)
FAIL  ESLint (3.1s)
pass  Unit tests (17.8s)
`;

test("the stop hook sends back only what failed", () => {
  const answer = decide({ stop_hook_active: false }, () => ({ passed: false, output: checkOutput }));
  assert.equal(answer.decision, "block");
  assert.match(answer.reason, /=== ESLint\ndeals\.ts\n {2}1:7 {2}error/);
  assert.doesNotMatch(answer.reason, /Prettier|40 passed/);
});

test("the stop hook lets Claude stop when the check passes", () => {
  assert.equal(
    decide({ stop_hook_active: false }, () => ({ passed: true, output: "" })),
    null,
  );
});

test("the stop hook blocks only once: the second time it doesn't even run the check", () => {
  const runCheck = () => assert.fail("the check ran");
  assert.equal(decide({ stop_hook_active: true }, runCheck), null);
  const { status, stdout } = runHook("stop-hook.mjs", { stop_hook_active: true });
  assert.equal(status, 0);
  assert.equal(stdout, "");
});

test("the stop hook keeps the end of long output, and of output it can't split up", () => {
  const long = `=== Unit tests\n${"x".repeat(50_000)}the failure\n=== Summary\nFAIL  Unit tests (9.0s)\n`;
  assert.ok(failuresIn(long).length < 3000);
  assert.match(failuresIn(long), /the failure$/);
  assert.equal(failuresIn("npm: command not found\n"), "npm: command not found");
});

test("the .env hook blocks edits to .env by the file tools", () => {
  for (const file of [".env", "/repo/.env", "/repo/backend/.env", "/repo/.ENV"]) {
    assert.equal(editsEnv({ tool_name: "Edit", tool_input: { file_path: file } }), true, file);
    assert.equal(editsEnv({ tool_name: "Write", tool_input: { file_path: file } }), true, file);
  }
  for (const file of ["/repo/.env.example", "/repo/.envrc", "/repo/src/env.ts", "/repo/my.env"]) {
    assert.equal(editsEnv({ tool_name: "Edit", tool_input: { file_path: file } }), false, file);
  }
});

test("the .env hook follows a link that leads to .env", { skip: process.platform === "win32" }, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-env-"));
  try {
    fs.writeFileSync(path.join(folder, ".env"), "");
    fs.symlinkSync(path.join(folder, ".env"), path.join(folder, "settings.txt"));
    assert.equal(editsEnv({ tool_name: "Edit", tool_input: { file_path: path.join(folder, "settings.txt") } }), true);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test("the .env hook blocks the usual shell commands that change .env", () => {
  const blocked = [
    "echo KEY=1 > .env",
    "echo KEY=1 >> '/repo/.env'",
    "cat <<'END' > .env\nKEY=1\nEND",
    "echo KEY=1 | tee -a .env",
    "sed -i '' 's/a/b/' .env",
    "sed -E -i.bak 's/a/b/' ./.env",
    "perl -pi -e 's/a/b/' .env",
    "cp .env.example .env",
    'cd backend && rm -f "../.env"',
    "dd if=/dev/null of=.env",
  ];
  for (const command of blocked) assert.equal(editsEnv({ tool_name: "Bash", tool_input: { command } }), true, command);
  const allowed = [
    "cp .env.example .env.test",
    "git check-ignore .env",
    "ls -la .env > list.txt",
    "test -f .env && rm list.txt",
    "git commit -m 'Block edits to .env'",
    "npm run check:quick 2>&1",
  ];
  for (const command of allowed) assert.equal(editsEnv({ tool_name: "Bash", tool_input: { command } }), false, command);
});

test("the .env hook blocks with exit code 2 and a reason, and says nothing otherwise", () => {
  const blocked = runHook("protect-env-hook.mjs", { tool_name: "Write", tool_input: { file_path: "/repo/.env" } });
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /only the user edits it/);
  const allowed = runHook("protect-env-hook.mjs", { tool_name: "Write", tool_input: { file_path: "/repo/a.ts" } });
  assert.equal(allowed.status, 0);
  assert.equal(allowed.stderr, "");
});
