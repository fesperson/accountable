// A Claude Code hook, set up in .claude/settings.json. It runs each time Claude finishes a turn.
// It runs `npm run check:quick`, and if anything fails it stops Claude from finishing and sends it the failures to fix.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";

// Claude Code shortens a hook's message when it's too long, so keep only the end of each failure
const MAX_PER_CHECK = 2500;
const MAX_TOTAL = 9000;

/** The parts of check.mjs's output that belong to the checks that failed. Falls back to the end of the output. */
export function failuresIn(output) {
  // check.mjs starts each check's output with a line such as "=== ESLint", and its summary has "FAIL  ESLint (3.1s)"
  const [, ...parts] = output.split(/^=== (.+)$/m);
  const failed = [...output.matchAll(/^FAIL {2}(.+) \([\d.]+s\)$/gm)].map((match) => match[1]);
  const sections = [];
  // Splitting on a pattern with a group gives name, text, name, text...
  for (let i = 0; i < parts.length; i += 2) {
    if (failed.includes(parts[i])) sections.push(`=== ${parts[i]}\n${parts[i + 1].trim().slice(-MAX_PER_CHECK)}`);
  }
  return (sections.join("\n\n") || output.trim()).slice(-MAX_TOTAL);
}

/** What to answer Claude Code: null lets Claude stop, and a "block" sends it back to work with the reason. */
export function decide(input, runCheck) {
  // True when Claude is only still going because this hook blocked it. Letting it stop now is what prevents a loop.
  if (input.stop_hook_active) return null;
  const { passed, output } = runCheck();
  if (passed) return null;
  return {
    decision: "block",
    reason: `npm run check:quick failed. Fix what it found, then run it again yourself, because this hook won't check a second time. If you can't fix it, tell the user what still fails.\n\n${failuresIn(output)}`,
  };
}

function runQuickCheck() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  // A shell finds npm on Windows too. The command is fixed text.
  const result = spawnSync("npm run check:quick", {
    cwd: root,
    shell: true,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  return { passed: result.status === 0, output: `${result.stdout}\n${result.stderr}` };
}

// Only when run as a script, not when a test imports it. Claude Code sends the event as JSON on standard input.
if (import.meta.main) {
  const answer = decide(JSON.parse(await text(process.stdin)), runQuickCheck);
  if (answer) console.log(JSON.stringify(answer));
}
