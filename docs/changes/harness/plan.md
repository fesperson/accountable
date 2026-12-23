# Plan: npm run check

One command that runs every automatic check, so that people and agents get the same answer before a change is called done.

## How it works

`scripts/check.mjs` runs the checks that only read the code at the same time, then the tests on their own, because the end-to-end tests are sensitive to a busy computer. Everything runs even after a failure, and a summary at the end says what failed.

- **ESLint and Prettier** cover the frontend, `e2e/` and `scripts/`. `course/`, `community_contributions/` and `docs/` aren't the app's code, so they're left out.
- **gitleaks runs twice.** One scan covers git's history on every branch, with no exceptions. The other covers the files on disk, including ones not committed yet, and allows only the root `.env`. A committed `.env` is still caught by the first.
- **Coverage** counts every source file, including ones no test loads. The commands in `cli.py` are tested in a separate process, so they count as not covered.

## Hooks

- **Before each commit** (`lefthook.yml`): formats the staged files and adds the result to the commit, then runs ESLint, ruff, tsc, ty and gitleaks at the same time. ESLint and ruff look at the staged files only. tsc and ty check every file, because a change in one can break another. The tests are left out to keep it quick.
- **When Claude Code finishes a turn** (`scripts/stop-hook.mjs`): runs `npm run check:quick` and sends back only the checks that failed. Claude Code sets `stop_hook_active` once a hook has blocked it, and the hook then lets it stop without checking again, so it can't loop. It adds about 20 seconds to every turn, including ones that change nothing.
- **When Claude Code edits a file or runs a shell command** (`scripts/protect-env-hook.mjs`): blocks changes to any `.env`. For shell commands it recognizes the usual ways of writing a file, such as `>`, `tee`, `cp` and `sed -i`. It can't recognize every way: a script that writes `.env` gets past it.

Claude Code's two hooks are set up in `.claude/settings.json`. Other coding agents don't read them.

## New libraries

All are development tools: none reaches the running app. Nothing already here does these jobs.

| Library | What it's for | Support |
|---|---|---|
| `prettier` | Frontend formatting | The usual choice, active |
| `eslint`, `@eslint/js`, `globals` | Lint rules, including complexity | The usual choice, active |
| `typescript-eslint` | The recommended TypeScript rules | The official ESLint integration, active |
| `eslint-plugin-react-hooks` | The recommended React Hooks rules | From the React team |
| `eslint-plugin-jsx-a11y` | The recommended accessibility rules | The usual choice, though slow to release |
| `eslint-config-prettier` | Turns off lint rules that argue with Prettier | From the Prettier team |
| `@vitest/coverage-v8` | Frontend coverage | Part of Vitest |
| `ruff`, `ty` | Backend formatting, lint and types | From Astral, who make uv |
| `pytest-cov` | Backend coverage | From the pytest project |
| `lefthook` | The git pre-commit hook. Git's own hooks aren't shared through the repo, and formatting only what's staged, without touching unstaged changes, is easy to get wrong by hand | From Evil Martians, active |

## Two version workarounds

- **TypeScript 6 at the root, 7 in `frontend/`.** `typescript-eslint` doesn't support TypeScript 7 yet. ESLint uses the root's copy, and tsc and the build use the frontend's. Remove the root's `typescript` once it's supported.
- **An npm override for `eslint-plugin-jsx-a11y`.** It works with ESLint 10 but only declares support up to 9. Remove the override once it declares 10.

## CI

`.github/workflows/ci.yml` runs the same `npm run check` on GitHub for every push to any branch, in one job named `check`. gitleaks is installed and run before anything else, so a secret fails the run straight away. The gitleaks version and its checksum are pinned in the workflow and are changed together. If the run fails, the Playwright report is uploaded, when there is one.
