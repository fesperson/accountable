The MVP is built, following `docs/plan.md`. Every automated check in the plan's Proof section passes. The checks done by hand are still to do (see the end of this file).

- `docs/intent.md` reviewed and updated after an interview about scope, users, constraints and success. The questions it raised are settled; what's left under "Open questions" is for later intents.
- `docs/spec.md` written, with the requirements and the design for the MVP. Its concerns have all been reviewed and settled.
- Three mockups of the dashboard and pipeline are in `docs/mockups/`, each an HTML file with two screenshots: `1-workday`, `2-midnight` and `3-blocks`.
- **Mockup 2, Midnight, is chosen.** Its final version, `docs/mockups/2-midnight-final.html` with two `2-midnight-final-*.png` screenshots, is the one the build follows and is compared with. `docs/spec.md` (C12 and sections 3, 4 and 9) describes it. Its colors are kept exactly, with these changes after review:
  - Everything below the Midnight band is a pale Sea Mist, `#E6ECED`, on both screens, not the brand's light `#F0F4F5`. It's a little darker than the white panels and the light blue deal cards, so both stand out. Panels also have a very soft shadow. A white page was tried first, but the panels barely showed on it.
  - Each pipeline column's heading is laid out as in mockup 1: the name and number of deals, then Total and Expected rows. A full-width "+ Add deal" button sits under the heading, above the cards.
  - The Add deal button and the deal cards are centered in their column, 8 pixels from each side.
- `2-midnight.html` and its screenshots are the earlier version, kept for the record.
- A fourth mockup, Night (Midnight in the brand's dark mode), was tried and removed.
- `docs/plan.md` written: the files that change, ten phases of work, the risks and the tests that prove each part.

## How to run it

**Install once:** Node 24 or later (from nodejs.org) and uv (from docs.astral.sh/uv). Nothing else: `npm run dev` installs the libraries it needs the first time, and again whenever `package-lock.json` or `uv.lock` changes. Python 3.12 comes through uv.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend on port 8000 and the app on http://localhost:5173. The first start creates `data/accountable.db` with the sample data. Ctrl+C stops both |
| `npm run seed` | Replaces everything with fresh sample data, with dates set from today. Run it before a demo |
| `npm run empty` | Deletes every record. The sample data isn't added back on the next start |
| `npm test` | pytest, Vitest, Node's tests for the scripts, then Playwright in Chrome. Uses its own database (`data/e2e.db`) and ports 8100 and 5273, so it works while the app is open |
| `npm run test:speed` | Seeds about 500 of each record into `data/speed.db` and times each screen, search, sort and a drop |
| `npm run audit` | Checks the npm and Python libraries for known problems of high severity or above |

`seed` and `empty` work while the app runs; refresh the page afterwards. `npx playwright test e2e/screens.spec.ts` saves screenshots of the dashboard and pipeline at 1280 and 1440 wide in `test-results/screens/`, for comparing with `docs/mockups/2-midnight-final-*.png`.

## Build progress

Following `docs/plan.md`'s order of work.

- **Phase 1, skeleton and commands: done.** Root `package.json` with the `frontend/` workspace, `pyproject.toml` and `uv.lock`, `scripts/dev.mjs` (checks Node and uv, installs what's missing, refuses a taken port, starts both servers), Playwright config with its own servers on ports 8100 and 5273. `npm test` runs pytest, Vitest, Node's test runner and Playwright in turn and stops at the first failure.
- **Phase 2, database and rules: done.** SQLAlchemy Core tables with every constraint, the first Alembic migration (run when the app starts), `rules.py`, error handling in the spec's one shape, and the security middleware.
- **Phase 3, the API: done.** Every request in section 7, with `GET /stages` also returning `today`.
- **Phase 4, sample data, seed and empty: done.** The sample data reproduces the mockup's figures, with dates relative to today.
- **Phase 5, the frontend's base: done.** Theme tokens, fonts bundled with the app, the API client and queries, the shared table, dialogs, record picker, toasts and loading and error states.
- **Phase 6, the pipeline: done.** Drag and drop by mouse and keyboard, figures that change at once and go back if saving fails, the close date question for Won and Lost, and Add deal from a column. A quick check with 500 deals showed @hello-pangea/dnd is quick enough (the board shows in about 0.4 seconds and a drop takes under 0.1 seconds), so there was no need to switch to dnd-kit. To keep drops fast, columns that don't change keep their card lists and the drop animation is short.
- **Phase 7, tables and record pages: done.** Organizations, contacts and deals, each with a table, a record page with its facts in the band, add, edit and delete dialogs that say what a delete keeps and removes.
- **Phase 8, timelines: done.** Log, edit and delete notes, calls and emails, with follow-ups marked done and not done. Stage changes show in the timeline and can't be edited.
- **Phase 9, the dashboard: done.** Four figures, the revenue line and deals won bars, the pipeline visual, the funnel, follow-ups and recent activity, matching the final mockup. The sample follow-ups are logged over a week back, so recent activity shows the same ten entries as the mockup.
- **Phase 10, finishing: done, apart from the checks by hand.** Loading shapes, "Try again" and "not found" on every screen, focus marks on everything that takes the keyboard, reduced motion, and the security, empty, restart, screen and speed tests. `npm run audit` finds nothing. The speed run's times with 500 of each record: screens 70 to 310 ms (limit 1 second), search and sort 16 to 66 ms and drops in Won 53 to 62 ms (limit 100 ms). `docs/spec.md`'s API table now says `GET /stages` returns today's date.

Still to do, by hand (plan section 4):

- The run in Chrome with the console open, through every section and action (criterion 8).
- A run from a fresh clone (criterion 1), and on Windows and Linux if someone can try it.
- Comparing the screenshots with the final mockup, and Felix's judgment of the looks and the demo (criteria 7 and 9).

Choices made during the build:

- TanStack Table is pinned to version 8. Version 9 came out in October 2026 with a different API; version 8 is still maintained and widely used.
- The backend's tests use `httpx2`, which Starlette's test client now asks for in place of `httpx`.
- A test can name console errors it causes on purpose, such as Chrome's line for a request the server refuses. Any other console error still fails the test.
- Vite now refuses to start a second dev server for the same folder, so `npm run dev` and the test servers pass `--bypass-lock`. Each still checks its own ports, so the tests can run while the app is open.
- With no sort chosen, a table is in order of its first column and that heading shows it, so one click reverses the order.
- `AGENTS.md` now says to run `npm test` before finishing work, and what it runs. A deliberately failing test in each stage (pytest, Vitest, Node's tests, Playwright) was checked to fail `npm test`.
- The dashboard and pipeline were compared with `docs/mockups/2-midnight-final.html` in Chrome at 1440 wide, measuring where each element lands and diffing the pixels with the app's date fixed at the mockup's (Dec 20, 2026). Fixes: the Open pipeline table's All open row has the mockup's 9 pixels under it and its label in 600, not bold, and its headings keep the mockup's 1 pixel of padding (together these had moved the lower panels up 10 pixels); the revenue axis labels end 10 pixels from the plot, not 16; the deals won baseline, month labels and bar width are the mockup's; the funnel's deal counts have the normal line height; screen titles such as Pipeline have no letter spacing; and the Done tick has the mockup's thinner stroke. The pipeline now matches pixel for pixel. What still differs on the dashboard: the call, email and note icons and the Done tick keep Lucide's shapes (spec section 9 names Lucide), and the bars sit half a pixel off where Recharts rounds.
- `backend/app/records.py` holds the queries that list organizations, contacts and deals with their linked names and counts, since several routes need them. The plan didn't name this file.
