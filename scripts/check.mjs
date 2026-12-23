// `npm run check`: every check on the code, then every test. `npm run check:quick` leaves out the end-to-end tests.
// All of them run even when one fails, so a single run shows everything there is to fix.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const quick = process.argv.includes("--quick");

// These only read the code, so they can run at the same time
const codeChecks = [
  ["Prettier", "npx prettier --check ."],
  ["ESLint", "npx eslint ."],
  ["ruff format", "uv run ruff format --check"],
  ["ruff check", "uv run ruff check"],
  ["tsc", "npm run typecheck -w frontend"],
  ["ty", "uv run ty check"],
  ["gitleaks (git history)", "gitleaks git . --no-banner --redact"],
  ["gitleaks (files)", "gitleaks dir . --no-banner --redact --config scripts/gitleaks-files.toml"],
];
// The tests run on their own afterwards, because the end-to-end ones are sensitive to a busy computer
const tests = quick ? ["Unit tests", "npm run test:unit"] : ["All tests", "npm test"];

/** Runs a command. With `live` its output shows as it comes, otherwise it's kept and returned. */
function run([name, command], live = false) {
  return new Promise((resolve) => {
    const started = Date.now();
    let output = "";
    // A shell finds npx and uv on Windows too. Every command is fixed text from this file.
    const child = spawn(command, { cwd: root, shell: true, stdio: live ? "inherit" : ["ignore", "pipe", "pipe"] });
    child.stdout?.on("data", (data) => (output += data));
    child.stderr?.on("data", (data) => (output += data));
    child.on("close", (code) => {
      resolve({ name, passed: code === 0, output, seconds: ((Date.now() - started) / 1000).toFixed(1) });
    });
  });
}

const results = await Promise.all(codeChecks.map((check) => run(check)));
for (const { name, output } of results) console.log(`\n=== ${name}\n${output.trim()}`);

console.log(`\n=== ${tests[0]}`);
results.push(await run(tests, true));

console.log("\n=== Summary");
for (const { name, passed, seconds } of results) console.log(`${passed ? "pass" : "FAIL"}  ${name} (${seconds}s)`);

if (results.some((result) => !result.passed)) {
  console.error(
    "\nAt least one check failed. Fix formatting with npm run format. gitleaks has to be installed separately.",
  );
  process.exit(1);
}
console.log("\nEvery check passed.");
