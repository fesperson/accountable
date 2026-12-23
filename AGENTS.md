# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Read it before writing or changing code

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. Read only the current change's folder. The others are records of past changes.

## Testing

Run `npm test` from the repo root. It runs every test in turn and stops at the first stage that fails, exiting non-zero:

1. `uv run pytest`: backend unit tests (`backend/tests/`)
2. Vitest: frontend unit tests (`frontend/src/**/*.test.ts(x)`)
3. `node --test scripts/`: tests for the scripts (`scripts/*.test.mjs`)
4. Playwright: end-to-end tests in Chrome (`e2e/*.spec.ts`). They start their own backend and frontend on ports 8100 and 5273 with their own database (`data/e2e.db`), so nothing else needs to be running

Run `npm test` before you say a piece of work is done, and fix anything that fails. New tests go in the folders above so that `npm test` picks them up.

Update `docs/STATUS.md` when you finish a piece of work
