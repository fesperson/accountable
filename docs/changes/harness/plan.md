# Plan: npm run check

One command that runs every automatic check, so that people and agents get the same answer before a change is called done.

## How it works

`scripts/check.mjs` runs the checks that only read the code at the same time, then the tests on their own, because the end-to-end tests are sensitive to a busy computer. Everything runs even after a failure, and a summary at the end says what failed.

- **ESLint and Prettier** cover the frontend, `e2e/` and `scripts/`. `course/`, `community_contributions/` and `docs/` aren't the app's code, so they're left out.
- **gitleaks runs twice.** One scan covers git's history on every branch, with no exceptions. The other covers the files on disk, including ones not committed yet, and allows only the root `.env`. A committed `.env` is still caught by the first.
- **Coverage** counts every source file, including ones no test loads. The commands in `cli.py` are tested in a separate process, so they count as not covered.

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

## Two version workarounds

- **TypeScript 6 at the root, 7 in `frontend/`.** `typescript-eslint` doesn't support TypeScript 7 yet. ESLint uses the root's copy, and tsc and the build use the frontend's. Remove the root's `typescript` once it's supported.
- **An npm override for `eslint-plugin-jsx-a11y`.** It works with ESLint 10 but only declares support up to 9. Remove the override once it declares 10.
