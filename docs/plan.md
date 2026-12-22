# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, with the stack in `docs/TECH_STACK.md`. The spec says what to build. This plan says which files to make, in what order, what could go wrong, and how each part is proved. Requirement numbers such as T1, L7 and D4 are the spec's.

The look follows `docs/mockups/2-midnight-final.html`. Its CSS is the reference for sizes, spacing, radii, shadows and colors. Copy its values into the theme instead of guessing them.

1. [Files that change](#1-files-that-change)
2. [Order of work](#2-order-of-work)
3. [Risks](#3-risks)
4. [Proof](#4-proof)

## 1. Files that change

Everything here is new apart from `.gitignore` and `docs/STATUS.md`. `README.md`, `docs/intent.md` and the mockups are not touched.

### Repo root

| File | What it holds |
|---|---|
| `package.json` | npm workspace with `frontend/`. Scripts: `dev`, `test`, `seed`, `empty`, `test:speed`, `audit`. `engines.node` is `>=24`. Root dev dependencies: `@playwright/test` |
| `package-lock.json` | Locked npm versions, committed |
| `pyproject.toml` | Python 3.12 (`>=3.12,<3.13`). Dependencies: FastAPI, Uvicorn, SQLAlchemy, Alembic, Pydantic. Dev group: pytest, httpx, pip-audit. Builds the `backend/app` folder as the package `app`, so `uv run python -m app.cli` and `uvicorn app.main:app` work from the root. pytest settings: `testpaths = ["backend/tests"]` |
| `uv.lock` | Locked Python versions, committed |
| `.python-version` | `3.12` |
| `playwright.config.ts` | End-to-end settings: installed Chrome (`channel: "chrome"`), one worker, test ports, two web servers (below) |
| `.gitignore` | Add `data/`, so the database folder never reaches git, even under another file name |

### Scripts

| File | What it holds |
|---|---|
| `scripts/dev.mjs` | The `npm run dev` command, using only Node's own modules so it runs before anything is installed. It checks the Node version and that `uv` is installed, with a clear message for each. It runs `npm install` if `node_modules` is missing or older than `package-lock.json`, and `uv sync` likewise. It checks ports 8000 and 5173 are free on `127.0.0.1`, and if not, names the port and stops (R1). The ports can be changed with `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_FRONTEND_PORT`, so its tests can run beside a real copy of the app. It starts the backend, waits for `/api/health`, starts Vite, prints `http://localhost:5173`, and stops both on Ctrl+C. On Windows it spawns `npm.cmd` and `uv.exe` |
| `scripts/platform.mjs` | Small functions `dev.mjs` uses and its tests check: the command names for each platform (`npm.cmd` and `uv.exe` on Windows) and the port check |
| `scripts/dev.test.mjs` | Tests of `dev.mjs` with Node's own test runner, listed in [Proof](#4-proof) |
| `scripts/run-e2e-servers.mjs` | Used by `playwright.config.ts`: seeds the test database, then starts the backend on port 8100 and Vite on port 5273, both pointing at `data/e2e.db` |

`npm test` is `uv run pytest && npm run test -w frontend && node --test scripts/ && playwright test`, which stops at the first failing part and fails if any test fails. `&&` works in npm scripts on every platform.

### Backend: `backend/app/`

| File | What it holds |
|---|---|
| `main.py` | Creates the FastAPI app with the documentation pages off (`docs_url`, `redoc_url`, `openapi_url` all `None`). Adds the security middleware (section 8 of the spec), the error handlers and the routers under `/api`. Runs Alembic's upgrade when it starts, then adds the sample data if `app_state` says it was never added (R3) |
| `config.py` | Settings from environment variables, each with a default: `ACCOUNTABLE_DATABASE_URL` (default `sqlite:///<repo>/data/accountable.db`), `ACCOUNTABLE_FRONTEND_PORT` (5173, used for the allowed `Origin`), `ACCOUNTABLE_TODAY` (tests only, an ISO date). `today()` and `now()` live here, so every rule reads the date from one place |
| `db.py` | The engine. For SQLite it turns on `PRAGMA foreign_keys=ON` and `PRAGMA busy_timeout=5000` on every connection, the one raw SQL exception (C10). Also creates `data/` if it's missing |
| `tables.py` | SQLAlchemy Core tables from section 6: foreign keys with `ON DELETE SET NULL` for organization and main contact, and `ON DELETE CASCADE` for activities and stage changes. Check constraints for stage, status, activity type, probability 0 to 100, value range, and exactly one of `contact_id` and `deal_id` |
| `rules.py` | Pure functions with no database: stage order, names and usual probabilities (L5), `is_late` (L3), follow-up status and days away, expected revenue in cents rounded once (spec's rule under D8), the furthest stage for the funnel (D4), and the website rule (`https://` added, `http` or `https` only) |
| `schemas.py` | Pydantic models for every request and response, with `extra="forbid"` so unknown fields are refused, and the length and range limits from section 6. A deal in a list carries `close_date`: the actual date for Won and Lost, the expected date otherwise (L2) |
| `errors.py` | Turns every error into the spec's one shape: `{message, fields}`. Validation errors become 422 with a message per field, written in plain English. Unexpected errors become 500 with a general message, and the log records only the error's type and place |
| `security.py` | Middleware: refuses a `Host` other than `localhost` or `127.0.0.1` (with any port) with 403; refuses `POST`, `PATCH` and `DELETE` whose `Origin` isn't the app's own address, or whose body isn't `application/json`, with 403; adds `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'` and `X-Content-Type-Options: nosniff` to every reply |
| `deal_changes.py` | The one place a deal changes stage, used by `PATCH /deals/{id}` and `POST /deals/{id}/move`: new probability (L5), required close date for Won and Lost (L7), clearing it when reopened (L10), a `stage_changes` row (A4), the main contact becoming a customer (L11) and the deal's position. All in one transaction |
| `positions.py` | Places a deal in a column: before a given card, at the end, or at the top (P7). Renumbers the column 0, 1, 2… each time, which is simple and fast enough for 500 deals |
| `dashboard.py` | Works out every dashboard figure from the database (D1 to D6) |
| `timeline.py` | Merges activities and stage changes for a contact or deal, newest first (A3, A5) |
| `sample_data.py` | Builds the sample data from section 6 with a fixed random seed and dates relative to `today()`. Also `empty()` and a `size` option that makes about 500 of each record for the speed run |
| `cli.py` | `python -m app.cli seed`, `empty` and `seed --size 500`. Runs the migrations first, so the commands also work on a new database |
| `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, `meta.py` | One file per section. `meta.py` holds `/stages` and `/health` |

### Backend: migrations and tests

| File | What it holds |
|---|---|
| `backend/migrations/env.py`, `script.py.mako` | Alembic, configured in code from `config.py`, so there's no `alembic.ini`. `render_as_batch=True`, because SQLite can't alter most columns in place |
| `backend/migrations/versions/0001_initial.py` | All six tables |
| `backend/tests/conftest.py` | Fixtures: a fresh database file in pytest's temporary folder for each test, `ACCOUNTABLE_TODAY` fixed at 2026-12-22, and a `client` that sends the right `Host`, `Origin` and `Content-Type`. Small builders such as `make_org()` and `make_deal()` |
| `backend/tests/test_*.py` | Listed in [Proof](#4-proof) |

### Frontend: `frontend/`

| File | What it holds |
|---|---|
| `package.json` | React 19, Vite, TypeScript, React Router, TanStack Query, TanStack Table, `@hello-pangea/dnd`, Recharts, React Hook Form, Tailwind CSS, shadcn/ui's Radix parts, Lucide, and the Fontsource packages for Instrument Sans, Instrument Serif and JetBrains Mono. Dev: Vitest, jsdom, Testing Library. Scripts: `dev`, `build`, `test` (`vitest run`) |
| `vite.config.ts` | Listens on `127.0.0.1`, `strictPort`. `/api` goes to the backend at the port in `ACCOUNTABLE_API_PORT` (default 8000). `server.fs.strict` with `allow` limited to `frontend/` and `node_modules`, so Vite can't serve `data/`. `allowedHosts` limited to `localhost` and `127.0.0.1` |
| `tsconfig.json`, `tsconfig.node.json`, `index.html`, `components.json` | Standard Vite and shadcn/ui setup. `index.html` loads no fonts from the internet |
| `src/main.tsx`, `src/App.tsx` | Query client and the routes from section 3 of the spec, plus a "not found" route |
| `src/index.css` | Tailwind with the brand as theme values, the only place colors are written: every color in section 4, the page `#E6ECED`, the panel shadow, radii and the three font families. The Fontsource imports. Reduced motion turns animation off |
| `src/api/client.ts` | One `fetch` wrapper: JSON in and out, and an `ApiError` holding the server's `message` and `fields` |
| `src/api/types.ts`, `src/api/queries.ts` | Types for every reply, and the TanStack Query hooks. Every change refreshes the lists, timelines and dashboard it affects |
| `src/lib/format.ts` | Money from cents, short money for chart axes, dates (`Dec 20, 2026`, read from `YYYY-MM-DD` without time zone shifts), percentages and "3 days overdue" |
| `src/lib/figures.ts` | Board figures per column and for open deals, using the same rounding as the backend (P4, P5) |
| `src/lib/search.ts`, `src/lib/sort.ts` | Search where every typed word must appear (T1). Sorting with stages in pipeline order and empty values last (T2) |
| `src/lib/tableState.ts` | Search, filter, sort and page kept in the address (`?q=&status=&sort=&page=`), so going back restores them (T5) |
| `src/components/AppShell.tsx`, `Band.tsx` | The Midnight band with "Accountable", the five sections, and a space for each screen's title, figures and buttons |
| `src/components/DataTable.tsx` | TanStack Table with search, sorting by heading, 50 rows a page, the count, and both empty states (T1 to T6) |
| `src/components/RecordDialog.tsx`, `ConfirmDelete.tsx`, `CloseDateDialog.tsx` | The add and edit dialog frame (F1, F2), the delete dialog with its numbers (O3, K4, L12) and the close date dialog (L7, L8) |
| `src/components/RecordPicker.tsx` | A searchable list for choosing an organization or contact (F3), with the deal's organization's contacts first |
| `src/components/Timeline.tsx`, `ActivityDialog.tsx` | The timeline with edit, delete and done (A2, A6), and the dialog to log an activity (A1) |
| `src/components/StageBadge.tsx`, `LateBadge.tsx`, `StatusBadge.tsx` | Badges with text labels, never color alone |
| `src/components/Loading.tsx`, `LoadError.tsx`, `EmptyState.tsx`, `Toast.tsx` | Loading shapes, the "Try again" message, empty screens and "Deal saved" |
| `src/components/ui/` | shadcn/ui parts actually used (dialog, popover, command, button, input, select, textarea), restyled to the brand |
| `src/pages/dashboard/` | `DashboardPage.tsx`, `RevenueChart.tsx`, `DealsWonChart.tsx`, `PipelineVisual.tsx`, `Funnel.tsx`, `FollowUps.tsx`, `RecentActivity.tsx` |
| `src/pages/organizations/`, `contacts/`, `deals/` | For each: the table page, the record page and the add and edit dialog |
| `src/pages/pipeline/` | `PipelinePage.tsx`, `Board.tsx`, `Column.tsx`, `DealCard.tsx`, `useMoveDeal.ts`. `@hello-pangea/dnd` is imported only here (C9) |
| `src/**/*.test.ts(x)` | Listed in [Proof](#4-proof) |

### End-to-end tests: `e2e/`

| File | What it holds |
|---|---|
| `e2e/fixtures.ts` | A `test` that fails on any browser console error or page error, and a `resetData("seed" or "empty")` helper that runs `uv run python -m app.cli` against `data/e2e.db`, before each test |
| `e2e/helpers/drag.ts` | Drags a card with the mouse in small steps, and with the keyboard (space, arrows, space) |
| `e2e/*.spec.ts` | Listed in [Proof](#4-proof) |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | How to install Node.js and uv, and how to run, seed, empty and test the app. Updated at the end of each phase |
| `docs/spec.md` | Only if the build finds something the spec got wrong. The one planned change: `GET /stages` also returns `today` (see [Risks](#3-risks)) |

## 2. Order of work

Ten phases. Each one ends with `npm test` passing and `docs/STATUS.md` updated. Each phase writes its own tests as it goes; [Proof](#4-proof) lists them all. Felix makes the commits.

The backend comes first, because the spec puts the rules there (section 5) and the frontend only shows them. The pipeline is the first screen built, because its library is the riskiest choice (C9).

### Phase 1: Skeleton and commands

1. Root `package.json` with the workspace and scripts, `pyproject.toml`, `.python-version`, `.gitignore`.
2. A minimal backend: `main.py`, `config.py`, `/api/health`.
3. A minimal frontend from Vite's React and TypeScript template, with the proxy and the safe server settings.
4. `scripts/dev.mjs` and `scripts/platform.mjs`, with the port check and installs, and `scripts/dev.test.mjs`.
5. One trivial test in each of pytest, Vitest and Playwright, and `playwright.config.ts` with its servers.

Done when: on a fresh clone, `npm run dev` installs everything and shows the page at `http://localhost:5173`, which reaches `/api/health`. Starting it twice gives the port message. `npm test` runs all four test runs and fails if one test is made to fail.

### Phase 2: Database and rules

1. `db.py`, `tables.py`, the first Alembic migration, and the upgrade at start.
2. `rules.py`, with every function tested on its own.
3. `schemas.py`, `errors.py`, `security.py`.

Done when: the database has every constraint in section 6, a migrated database matches `tables.py`, and the rule, error and security tests pass.

### Phase 3: The API

1. Organizations, contacts and deals: list, one, add, change, delete, with the counts the delete dialogs need and each deal's `close_date` (L2).
2. `deal_changes.py` and `positions.py`, then `POST /deals/{id}/move`.
3. Activities, and both timelines.
4. `GET /dashboard`, against a small set of data worked out by hand in the test.
5. `GET /stages`, with `today`.

Done when: every rule in section 2 that the backend owns has a passing pytest test, including the delete rules, every stage change path and the dashboard sums.

### Phase 4: Sample data, seed and empty

1. `sample_data.py`, following the list in section 6.
2. `cli.py`, and the `seed` and `empty` npm scripts.
3. The first start adds the sample data once (R3).

Done when: the sample data tests pass, `npm run seed` and `npm run empty` work while the app is running, and an emptied app stays empty after a restart.

### Phase 5: Frontend foundation

1. Tailwind theme from the spec and the final mockup's CSS, and the fonts from Fontsource.
2. `AppShell` and `Band`, and the routes, with placeholder pages.
3. `api/client.ts`, `types.ts` and `queries.ts`.
4. `format.ts`, `search.ts`, `sort.ts`, `figures.ts`, `tableState.ts`, each with its Vitest tests.
5. Shared parts: `RecordDialog`, `ConfirmDelete`, `CloseDateDialog`, `RecordPicker`, `Loading`, `LoadError`, `EmptyState`, `Toast`.

Done when: every address shows the band with the right section highlighted, the fonts load with the network off, and the Vitest tests pass.

### Phase 6: Pipeline

1. A quick check before anything else: the board with `@hello-pangea/dnd` and 500 deals from `seed --size 500`, dragged by mouse and keyboard. If it's slow, see the C9 risk below before going further.
2. Board, columns, headings with count, Total and Expected, and cards with the Late badge (P1, P2, P4).
3. `useMoveDeal`: the card and figures change at once, moves are sent one at a time in order through a TanStack Query mutation scope, and a failure puts them back with a message (P3, P5).
4. Dropping on Won or Lost opens the close date dialog, and cancelling puts the card back (L7, L8).
5. The deal dialog, shared with the Deals table, opened from each column's "+ Add deal" with that stage chosen (P6, P7, L9).
6. The band's open pipeline and expected revenue.

Done when: the pipeline tests pass, and the board looks like `2-midnight-final-pipeline.png` at 1440 by 900, with all six columns fitting at 1280.

### Phase 7: Tables, forms and record pages

1. `DataTable`, then the Organizations, Contacts and Deals tables (O1, K1, K2, L1, L2).
2. Add and edit dialogs for each, showing the server's messages beside the fields (F1 to F4, L6).
3. Delete from the table and the record page, with the numbers (O3, K4, L12).
4. The three record pages, with the facts and buttons in the band (O2, K3, L4).

Done when: the table and record tests pass, including searching, sorting, paging, the status filter and going back.

### Phase 8: Activities and timelines

1. `Timeline` on contact and deal pages, with stage changes and, on a contact, the entries of their deals, each naming its deal (A3 to A5).
2. `ActivityDialog` to log and edit, delete with a question, and done and not done (A1, A2, A6).

Done when: the timeline tests pass.

### Phase 9: Dashboard

1. The band: the opening line, the four figures with the overdue figure in dark Raspberry, the revenue line and the deals won bars with Recharts, styled as the mockup (D1, D2).
2. The panels: pipeline visual, funnel, follow-ups with "Show 6 more" and Done, and recent activity (D3 to D6).
3. The dashboard reloads its data every time it's opened (D7), and keeps its layout with zeros when empty (D8).

Done when: the dashboard tests pass, and it looks like `2-midnight-final-dashboard.png` at 1440 by 900.

### Phase 10: Finishing and acceptance

1. Every screen's loading state, "Try again" message and "not found" page.
2. Keyboard use and focus marks everywhere, and reduced motion.
3. The security tests, then `npm run audit` (`npm audit --audit-level=high && uv run pip-audit`), fixing anything high or above.
4. `npm run test:speed` against S1 and S2.
5. The screen comparison with the final mockup at 1280 and 1440.
6. `docs/STATUS.md`: how to install, run, seed, empty and test.
7. The run by hand in Chrome, every section and action, with the console open (criterion 8). Then a run from a fresh clone (criterion 1).

Done when: every check in [Proof](#4-proof) passes, including those done by hand.

## 3. Risks

### Riskiest steps

| Risk | What could go wrong | What this plan does |
|---|---|---|
| The board library (C9) | `@hello-pangea/dnd` gets slow with hundreds of cards in Won and Lost, or misbehaves with React 19 | It's tested with 500 deals at the start of phase 6. If it's slow, first keep cards light (no tooltips or heavy children while dragging). If that isn't enough, switch to `@dnd-kit/react`. Only `src/pages/pipeline/` changes |
| Moves out of order or lost | Quick drags save in the wrong order, or the card jumps back after the server replies | Moves go through one mutation scope, so they're sent in order. The board updates its cached list at once and refreshes after the last move settles. The backend renumbers the column on every move, so positions never collide |
| Close date dialog after a drag | The card has already moved on screen when the dialog opens, and cancelling must put it back exactly | The move isn't sent until the dialog is confirmed. The board keeps the previous list and puts it back on cancel |
| Today and time zones | A deal is late a day early, or a date shows the day before, because of UTC | "Today" only ever comes from the backend's `today()`. Dates travel as `YYYY-MM-DD` and are formatted without a time zone. Only `occurred_at` and `changed_at` are times, stored in UTC and shown in local time |
| The security checks break the app | The `Host` and `Origin` checks refuse Vite's proxied requests, or the tests' own | Allowed origins come from the frontend port in the settings, and Vite's proxy keeps the browser's `Origin`. Phase 2 tests the refusals and phase 1's end-to-end test proves a real page still works |
| Charts don't match the mockup | The mockup's charts are hand-drawn SVG, and Recharts draws differently | Match what the eye notices: colors, line weight, flat fill, labels on the best month and this month, counts above bars. Small differences in spacing are fine |
| Seed or empty while the app runs | SQLite is locked and the command fails | `busy_timeout` of 5 seconds on every connection, and both commands use one short transaction |
| Windows | Spawning `npm` and `uv` fails, or paths break | `dev.mjs` uses `.cmd` and `.exe` names on Windows and builds every path with `path.join`. Nobody here has Windows, so criterion 1 on Windows and Linux needs someone to try it (spec section 9) |
| Flaky end-to-end drags | Mouse drags in Playwright don't trigger the library | Drags move the mouse in small steps past the library's threshold. Each drag test also has a keyboard version |
| Alembic on SQLite | Later migrations fail to alter columns | Batch mode from the first migration |
| Library vulnerabilities | `npm audit` finds a high-severity problem in a dev dependency late in the build | Run `npm run audit` at the end of each phase, not only the last |

### What could break

Nothing exists yet, so the build can't break earlier work. Within the build, the shared parts carry the most weight: `deal_changes.py` decides every stage change from both the board and the edit form, and `DataTable` and `RecordDialog` serve all three sections. Their tests are written first in their phases.

### Gaps in the spec, and how this plan fills them

- **The frontend needs today's date**, for the close date dialog's default and its limit. `GET /stages` also returns `today`, and `docs/spec.md`'s API table is updated to say so. Follow-ups and deals carry their own "days away" and `is_late`, so the frontend never works those out.
- **The speed run needs 500 records.** `python -m app.cli seed --size 500` makes them, and `npm run test:speed` runs the timed checks against a separate database.
- **"After a restart" in Playwright** is checked by a test that starts and stops its own backend on another port, as well as in pytest.
- **End-to-end tests reset the data** with the same `seed` and `empty` commands people use, rather than a test-only API, which would be a way to wipe the data from the browser.
- **The close date column (L2)** is worked out once, by the backend, as `close_date` in the deals list, so the table, the card and the deal page agree.
- **Stage changes can't be edited or deleted (A4)** because they aren't activities: they're a separate table, and the API has no request that changes or deletes one.
- **Positions are renumbered on every move**, rather than using gaps or fractions. That's simpler, and 500 deals is small.

### Decided against

- Loading tables page by page from the server. The spec chose whole lists (section 5), and 500 records is small.
- A separate "services" layer for every section. Only deal stage changes are shared, so only they get their own module.
- Pixel-by-pixel comparison with the mockup. The data differs, so screenshots are compared by eye, and a few exact values are measured instead (see Proof).

## 4. Proof

`npm test` runs all of the pytest, Vitest, Node and Playwright tests below, using its own database and ports. The speed run, the library checks and the checks by hand are separate. The last table shows where every requirement and concern in the spec is built and proved.

### Backend unit tests: pytest, in `backend/tests/`

| File | What it proves |
|---|---|
| `test_rules.py` | Usual probability per stage (L5). Late from the day after the expected date, never for Won or Lost (L3). Follow-up status and days away. Expected revenue rounded once at the end, with cases where rounding each deal would give a different answer. Furthest stage for open, won, lost and added-as-Lost deals (D4, C11). The website rule |
| `test_migrations.py` | Upgrading an empty database gives the same tables, columns and constraints as `tables.py`. Links are enforced: a deal can't point to an organization that doesn't exist, which proves the `PRAGMA` is on (C10) |
| `test_organizations.py` | Add, list with contact and open deal counts, one with its contacts and deals, change only the fields sent, length limits, website rule (O1, O2) |
| `test_contacts.py` | Organization required when adding, but a contact that lost theirs can still be edited without one (C4). Email check, status values, starts as lead. One contact comes with their organization and the deals they're the main contact for (K1, K3) |
| `test_deals.py` | Organization required when adding, as for contacts (C4). Add at each stage, at the top of its column. Editing a deal's stage puts it at the top of the new column (P7). Added as Won or Lost needs the actual date, which becomes the expected date too (L9). Editing the stage sets the usual probability, a probability set by hand is kept until the stage changes, Won and Lost are always 100 and 0 (L5, L6). `close_date` is the actual date for Won and Lost and the expected date otherwise (L2). `is_late` in the list and on one deal (L3). One deal comes with its organization and main contact (L4). Value range and cents |
| `test_moves.py` | Moving before a card, to last place and within a column keeps the order (P3). Moving to Won or Lost without a date is refused, with one is saved and not in the future (L7). Won to Lost asks too. Reopening clears the actual date (L10). Winning makes the main contact a customer, and leaving Won or changing the main contact later doesn't change anyone's status (L11). A stage change writes one entry, a move within a column writes none (A4). A failed move changes nothing |
| `test_deletes.py` | Deleting an organization keeps its contacts and deals without one (O3). Deleting a contact deletes its activities and keeps its deals without a main contact (K4). Deleting a deal deletes its activities and stage changes (L12). The counts the dialogs show are right, including the number of activities that will go (C3) |
| `test_activities.py` | Exactly one of contact or deal. Type values. When it happened can't be after today (A1). Done is always no without a follow-up date. Edit, delete, done and not done (A2, A6) |
| `test_timelines.py` | Newest first, activities and stage changes mixed (A3). Stage change entries are marked as such and no request can change or delete one: `PATCH` and `DELETE /activities/{id}` with a stage change's id give 404 (A4). A contact's timeline includes the entries of deals they're the main contact for now, each naming its deal, and not those of a deal they no longer are (A5) |
| `test_dashboard.py` | Against data worked out by hand: open pipeline, expected revenue, won this month with count and last month, overdue and due today (D1). Twelve months of revenue and deals won by actual close date, including an empty month (D2). Open stage totals and expected revenue (D3). Funnel values and counts (D4). Latest 10 entries, each with its contact or deal and that record's id (D5). Follow-up order: overdue, today, upcoming (D6). A change, such as a deal won, shows in the next reply (D7). All zeros when empty (D8) |
| `test_errors.py` | Refused input gives 422 with a message per field, a missing record 404, unknown fields are refused, an unexpected error gives 500 with a general message and no data in the log |
| `test_security.py` | A wrong `Host` gets 403. A change from another `Origin`, or without JSON, gets 403. Framing headers on every reply. The documentation pages return 404 |
| `test_sample_data.py` | The numbers in section 6, deals won in each of the last 12 months, every stage present, 4 late deals, 4 overdue and 2 due-today follow-ups, stage changes that agree with each deal, only `.example` addresses and 555-01xx numbers. The same data each time apart from dates, and dates that move with `today()`: seeding on two different days gives the same number of late deals and overdue follow-ups (C7) |
| `test_commands.py` | `seed` replaces everything, `empty` deletes every record and keeps `app_state`, both work while another connection has the database open, a new app adds the sample data once, an emptied app stays empty after a restart, and data is still there after a restart (R2, R3) |

### Command tests: Node's test runner, in `scripts/`

| File | What it proves |
|---|---|
| `dev.test.mjs` | With a port already taken, `dev.mjs` names that port and stops with an error code (R1). With `uv` missing from the path, it says how to install it (C6). With free ports, it starts both servers and prints the address, and `/api/health` answers through Vite (R1). The command names are right for Windows, Mac and Linux, and every script in `package.json` uses only syntax that works in Windows' command prompt too: no `rm`, `export`, `VAR=value` or single `&` (R4) |

### Frontend unit tests: Vitest, in `frontend/src/`

| File | What it proves |
|---|---|
| `lib/format.test.ts` | `$48,000` and cents only when there are any, `$1.2M` on axes, `Dec 20, 2026` with no time zone shift, "3 days overdue", "Today", "In 2 days" |
| `lib/figures.test.ts` | Column and board figures, open deals only at the top, the same rounding cases as `test_rules.py` (P4) |
| `lib/search.test.ts` | Ignores case, every word must appear, only searchable columns (T1) |
| `lib/sort.test.ts` | Both directions, stages in pipeline order, empty values last (T2) |
| `lib/tableState.test.ts` | Search, filter, sort and page go into the address and come back out (T5) |
| `theme.test.ts` | Reads the colors in `index.css`. Each stage has the color in section 4, with Won Midnight, Lost gray and Raspberry used by no stage (C1). Every text color and background pair the spec lists has a contrast of at least 4.5:1, including white on dark Cerulean and dark Raspberry, and the band's Sea Mist and Sea Green on Midnight (C2) |
| `api/client.test.ts` | The server's `message` and `fields` reach an `ApiError`, and a network failure is told apart from a refusal |
| `components/RecordDialog.test.tsx` | Required fields marked, the server's message beside its field, nothing typed lost (F1, F2) |
| `components/RecordPicker.test.tsx` | Typing narrows the list, choosing sets the value, and for a deal the chosen organization's contacts come first (F3) |
| `components/CloseDateDialog.test.tsx` | Starts at today from the API, refuses future dates, cancel reports back (L7, L8) |
| `components/DataTable.test.tsx` | 50 rows a page with "1–50 of 312", the empty table and the no-matches states (T4, T6). Each row has edit and delete buttons, and the name is a link to the record (T3) |
| `components/Timeline.test.tsx` | Activities have edit, delete and done buttons, and stage change entries have none (A2, A4, A6) |
| `pages/deals/DealDialog.test.tsx` | Choosing a stage fills in its usual probability, which can still be changed. Won and Lost show 100% and 0% and can't be changed (L6). Choosing Won or Lost when adding shows an actual close date field in the form (L9) |
| `pages/pipeline/useMoveDeal.test.ts` | The cached list changes at once, moves are sent in order, a failure restores the list and shows the server's message (P5) |
| `pages/dashboard/FollowUps.test.tsx` | First 8, then the rest on "Show more" (D6) |

### End-to-end tests: Playwright in Chrome, in `e2e/`

Every test starts from freshly seeded data, or emptied data where it says so, and fails on any console error.

| File | What it proves |
|---|---|
| `smoke.spec.ts` | Each address opens with its band and data, and the dashboard is the landing page (criterion 1). With every request outside `127.0.0.1` and `localhost` blocked, the three fonts still load, checked with `document.fonts` (C8) |
| `organizations.spec.ts` | Add, search, sort, edit and delete with the dialog's numbers, then still there after a refresh. Clicking a name opens the organization's page, which lists its contacts and deals (T3, O1 to O3, criteria 2 and 3) |
| `contacts.spec.ts` | The same, plus the status filter with its counts working with search (K2), choosing the organization by typing part of its name (F3), the contact's page showing their organization, deals and timeline (K3), and going back restoring the table (T5). After `empty`, the contact form says an organization is needed first and links to adding one (F4) |
| `deals.spec.ts` | The same, plus: the table's seven columns, and searching by organization and contact name (L1). A won deal shows its actual close date and an open one its expected date (L2). A late deal has the "Late" badge in the table and on its page (L3). The deal's page shows its details, organization, main contact and timeline (L4). Editing the stage fills in the usual probability (L6), and choosing Won asks for the date, and cancelling returns to the form with the old stage (L7, L8). A deal added as Won takes the date in its form, with no second dialog (L9). After `empty`, the deal form says an organization is needed first (F4) |
| `pipeline.spec.ts` | Mouse and keyboard drags between columns and within a column, still in place after a refresh (P3). Figures change at once (P4, P5). When the server is made to fail a move, the card and figures go back and a message says why (P5). Dropping on Won or Lost asks for the date, and cancel puts the card back (L7, L8). A card shows the deal's name, organization, value, probability and close date, and a late one has the badge and a Raspberry date. Clicking a card opens the deal (P2, L3). Scrolling one column moves no other column (P1). A deal added from a column starts at that stage at the top (P6, P7), and so does a deal whose stage was changed on its page (P7). Winning makes the contact a customer (L11, criterion 4) |
| `timeline.spec.ts` | Logging a note with a follow-up on a contact and on a deal, newest first (A1, A3), a stage change entry after a drag, with no edit or delete buttons (A4), a deal's entries on its contact (A5), edit and delete (A2), done and not done (A6) (criterion 5) |
| `dashboard.spec.ts` | Figures as the backend gives them (D1 to D4), winning a deal changes this month's revenue and the line chart when the dashboard is opened again (D7), a new follow-up appears, Done removes it (A6, D6), and clicking a recent activity entry opens its contact or deal (D5) (criterion 6) |
| `empty.spec.ts` | After `empty`, every screen keeps its layout and shows how to add the first record (criterion 2, D8, T6) |
| `restart.spec.ts` | With its own backend on another port: a change is still there after a stop and start, and emptied data stays empty (criterion 2, R3) |
| `security.spec.ts` | A name such as `<img src=x onerror=alert(1)>` shows as text everywhere it appears, a `javascript:` website is refused, and Vite won't serve `data/e2e.db` or files outside `frontend/` (criterion 10) |
| `screens.spec.ts` | Dashboard and pipeline at 1280 and 1440 wide: saves screenshots for comparing by eye with `2-midnight-final-*.png`, and measures exact values: band `#073B4C`, page `#E6ECED` (C12), columns white, cards `#F0F4F5`, each column heading in its stage's color with Negotiation's in `#0E7090` (C1, C2), cards and Add deal buttons 8 pixels from each side of their column, six columns visible at 1280 (criterion 7, P1) |

### Outside `npm test`

| Check | How |
|---|---|
| Speed (criterion 11) | `npm run test:speed` seeds 500 of each record into its own database and runs `e2e/speed.spec.ts`: each screen shows its data within 1 second, and search, sort and a drop show their result within 100 milliseconds (S1, S2). The drop is timed in the Won column, the longest (C9) |
| Libraries (criterion 10) | `npm run audit` finds nothing of high severity or above |
| Another computer (criterion 10) | By hand: the app can't be opened from another computer on the same network |
| One command (criterion 1) | By hand from a fresh clone with nothing installed but Node.js and uv, which also shows the libraries being installed (C6) |
| Windows and Linux (R4) | `npm test` and `npm run dev` from a fresh clone on each, by someone with those computers, as the spec says. Until then, `dev.test.mjs` is the check |
| Used end to end (criterion 8) | By hand in Chrome: every section and action in the intent, each screen checked by eye against section 4 of the spec, with the console open |
| Looks and demo (criteria 7, 9) | The `screens.spec.ts` screenshots beside the final mockup, then Felix's judgment |

### Every spec ID, where it's built and how it's proved

Phases are those in [Order of work](#2-order-of-work).

| ID | Built in phase | Proved by |
|---|---|---|
| T1 | 5, 7 | `search.test`, table end-to-end tests |
| T2 | 5, 7 | `sort.test`, table end-to-end tests |
| T3 | 7 | `DataTable.test`, table end-to-end tests |
| T4 | 7 | `DataTable.test` |
| T5 | 5, 7 | `tableState.test`, `contacts.spec` |
| T6 | 7 | `DataTable.test`, `empty.spec` |
| F1 | 5, 7 | `RecordDialog.test` |
| F2 | 5, 7 | `RecordDialog.test`, `test_errors` |
| F3 | 5, 7 | `RecordPicker.test`, `contacts.spec` |
| F4 | 7 | `contacts.spec`, `deals.spec` |
| O1 | 3, 7 | `test_organizations`, `organizations.spec` |
| O2 | 3, 7 | `test_organizations`, `organizations.spec` |
| O3 | 3, 7 | `test_deletes`, `organizations.spec` |
| K1 | 3, 7 | `test_contacts`, `contacts.spec` |
| K2 | 7 | `contacts.spec` |
| K3 | 3, 7, 8 | `test_contacts`, `contacts.spec` |
| K4 | 3, 7 | `test_deletes`, `contacts.spec` |
| L1 | 3, 7 | `deals.spec` |
| L2 | 3, 7 | `test_deals`, `deals.spec` |
| L3 | 2, 3, 6, 7 | `test_rules`, `test_deals`, `deals.spec`, `pipeline.spec` |
| L4 | 3, 7 | `test_deals`, `deals.spec` |
| L5 | 2, 3 | `test_rules`, `test_deals` |
| L6 | 3, 7 | `test_deals`, `DealDialog.test`, `deals.spec` |
| L7 | 3, 6, 7 | `test_moves`, `CloseDateDialog.test`, `pipeline.spec`, `deals.spec` |
| L8 | 6, 7 | `CloseDateDialog.test`, `pipeline.spec`, `deals.spec` |
| L9 | 3, 6, 7 | `test_deals`, `DealDialog.test`, `deals.spec` |
| L10 | 3 | `test_moves` |
| L11 | 3 | `test_moves`, `pipeline.spec` |
| L12 | 3, 7 | `test_deletes`, `deals.spec` |
| P1 | 6 | `pipeline.spec`, `screens.spec` |
| P2 | 6 | `pipeline.spec` |
| P3 | 3, 6 | `test_moves`, `pipeline.spec` |
| P4 | 5, 6 | `figures.test`, `pipeline.spec` |
| P5 | 6 | `useMoveDeal.test`, `pipeline.spec` |
| P6 | 6 | `pipeline.spec` |
| P7 | 3, 6 | `test_deals`, `pipeline.spec` |
| A1 | 3, 8 | `test_activities`, `timeline.spec` |
| A2 | 3, 8 | `test_activities`, `Timeline.test`, `timeline.spec` |
| A3 | 3, 8 | `test_timelines`, `timeline.spec` |
| A4 | 3, 8 | `test_moves`, `test_timelines`, `Timeline.test`, `timeline.spec` |
| A5 | 3, 8 | `test_timelines`, `timeline.spec` |
| A6 | 3, 8, 9 | `test_activities`, `Timeline.test`, `timeline.spec`, `dashboard.spec` |
| D1 | 3, 9 | `test_dashboard`, `dashboard.spec` |
| D2 | 3, 9 | `test_dashboard`, `dashboard.spec` |
| D3 | 3, 9 | `test_dashboard`, `dashboard.spec` |
| D4 | 2, 3, 9 | `test_rules`, `test_dashboard`, `dashboard.spec` |
| D5 | 3, 9 | `test_dashboard`, `dashboard.spec` |
| D6 | 3, 9 | `test_dashboard`, `FollowUps.test`, `dashboard.spec` |
| D7 | 3, 9 | `test_dashboard`, `dashboard.spec` |
| D8 | 3, 9 | `test_dashboard`, `empty.spec` |
| R1 | 1 | `dev.test.mjs`, by hand from a fresh clone |
| R2 | 4 | `test_commands` |
| R3 | 2, 4 | `test_commands`, `restart.spec` |
| R4 | 1 | `dev.test.mjs`; a run on Windows and Linux by someone who has them |
| S1 | 10 | Speed run |
| S2 | 10 | Speed run |
| C1 | 5 | `theme.test`, `screens.spec` |
| C2 | 5 | `theme.test`, `screens.spec` |
| C3 | 3, 7 | `test_deletes` |
| C4 | 3, 7 | `test_contacts`, `test_deals` |
| C5 | Nothing to build: no confirmation, by decision | — |
| C6 | 1 | `dev.test.mjs`, by hand from a fresh clone |
| C7 | 4 | `test_sample_data` |
| C8 | 5 | `smoke.spec` |
| C9 | 6 | Speed run, the 500-deal check at the start of phase 6 |
| C10 | 2, 4 | `test_migrations`, `test_commands` |
| C11 | 2, 3 | `test_rules`, `test_dashboard` (same rule as D4) |
| C12 | 5 | `screens.spec` |
