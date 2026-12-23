// A Claude Code hook, set up in .claude/settings.json. It runs before Claude edits a file or runs a shell command,
// and blocks any edit to a .env file, which holds real keys. Other files, such as .env.example, can be edited.
import fs from "node:fs";
import path from "node:path";
import { text } from "node:stream/consumers";

// A path ending in .env, quoted or not. The end rules out .env.example and .envrc.
const ENV_PATH = String.raw`["']?(?:[^\s"'<>]*[/\\])?\.env(?![\w.-])`;
const REDIRECT_TO_ENV = new RegExp(String.raw`>\|?\s*${ENV_PATH}`, "i");
const MENTIONS_ENV = new RegExp(String.raw`(?:^|[\s=])${ENV_PATH}`, "i");
// The usual commands that change, replace or delete a file, at the start of a command
const WRITES = /^\s*(?:sudo\s+)?(?:\S*\/)?(?:tee|cp|mv|rm|touch|truncate|dd|ln|install|unlink|rsync)\s/;
const EDITS_IN_PLACE = /^\s*(?:sudo\s+)?(?:\S*\/)?(?:sed|perl)\s(?:.*\s)?(?:-\w*i|--in-place)/;

function isEnvFile(file) {
  // Lower case, because .ENV is the same file as .env on a Mac or Windows
  const named = (name) => path.basename(name).toLowerCase() === ".env";
  if (named(file)) return true;
  try {
    // A link with another name can still lead to .env
    return named(fs.realpathSync(file));
  } catch {
    return false; // the file doesn't exist yet
  }
}

/** True if a shell command looks like it changes a .env. It catches the usual ways, not every possible one. */
function commandEditsEnv(command) {
  if (REDIRECT_TO_ENV.test(command)) return true;
  // Look at each command in a chain such as `a && b | c` on its own
  return command
    .split(/[;&|\n]+/)
    .some((part) => MENTIONS_ENV.test(part) && (WRITES.test(part) || EDITS_IN_PLACE.test(part)));
}

/** True if this tool call would edit a .env. `input` is what Claude Code sends the hook. */
export function editsEnv({ tool_name: tool, tool_input: args }) {
  if (tool === "Bash") return commandEditsEnv(args.command);
  const file = args.file_path ?? args.notebook_path;
  return Boolean(file) && isEnvFile(file);
}

// Only when run as a script, not when a test imports it. Claude Code sends the tool call as JSON on standard input.
if (import.meta.main && editsEnv(JSON.parse(await text(process.stdin)))) {
  console.error("Blocked: .env holds real keys, so only the user edits it. Tell them what to change instead.");
  process.exitCode = 2; // 2 tells Claude Code to block the call and show Claude the message
}
