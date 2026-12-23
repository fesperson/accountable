# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Read it before writing or changing code

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. Read only the current change's folder. The others are records of past changes.

## Checks

Run `npm run check` from the repo root before you say a piece of work is done, and fix anything that fails. It runs all of these, even after one fails, and exits non-zero if any did:

- Prettier and ESLint, for the frontend, the end-to-end tests and the scripts
- `ruff format` and `ruff check`, for the backend
- tsc for the frontend and ty for the backend
- gitleaks, over git's history and the files on disk. Only the git-ignored `.env` at the root is allowed to hold keys. gitleaks is installed separately (`brew install gitleaks`)
- `npm test`, below

No function may have a cyclomatic complexity over 15. Fix what a check finds in the code. Don't weaken a rule or switch it off with a comment: if one doesn't suit the project, ask first.

- `npm run check:quick` leaves out the end-to-end tests. Use it while you work
- `npm run format` fixes the formatting

### Hooks

- **Before each commit**, lefthook formats the staged files, then runs lint, types and gitleaks, but no tests (`lefthook.yml`). `npm install` sets it up. Don't skip it with `--no-verify`
- **When Claude Code finishes a turn**, `scripts/stop-hook.mjs` runs `npm run check:quick` and sends any failure back once
- **When Claude Code tries to edit `.env`**, `scripts/protect-env-hook.mjs` blocks it. Only the user edits `.env`

## Testing

`npm test` runs every test in turn and stops at the first stage that fails, exiting non-zero:

1. `uv run pytest --cov`: backend unit tests (`backend/tests/`). Fails below 80% coverage
2. Vitest: frontend unit tests (`frontend/src/**/*.test.ts(x)`). Fails below 80% coverage of statements, branches, functions or lines
3. `node --test scripts/`: tests for the scripts (`scripts/*.test.mjs`)
4. Playwright: end-to-end tests in Chrome (`e2e/*.spec.ts`). They start their own backend and frontend on ports 8100 and 5273 with their own database (`data/e2e.db`), so nothing else needs to be running

New tests go in the folders above so that `npm test` picks them up.

Update `docs/STATUS.md` when you finish a piece of work. It's a record of the work, so it never stands in for the spec: if you build something `docs/spec.md` doesn't describe, such as a color, a header or a message, add it to `docs/spec.md` in the same change

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`
