The MVP is built, following `docs/changes/mvp/plan.md`. Every automated check in the plan's Proof section passes. The checks done by hand are still to do (see the end of this file).

- `docs/changes/mvp/intent.md` reviewed and updated after an interview about scope, users, constraints and success. The questions it raised are settled; what's left under "Open questions" is for later intents.
- `docs/spec.md` written, with the requirements and the design for the MVP. Its concerns have all been reviewed and settled.
- Three mockups of the dashboard and pipeline are in `docs/mockups/`, each an HTML file with two screenshots: `1-workday`, `2-midnight` and `3-blocks`.
- **Mockup 2, Midnight, is chosen.** Its final version, `docs/mockups/2-midnight-final.html` with two `2-midnight-final-*.png` screenshots, is the one the build follows and is compared with. `docs/spec.md` (C12 and sections 3, 4 and 9) describes it. Its colors are kept exactly, with these changes after review:
  - Everything below the Midnight band is a pale Sea Mist, `#E6ECED`, on both screens, not the brand's light `#F0F4F5`. It's a little darker than the white panels and the light blue deal cards, so both stand out. Panels also have a very soft shadow. A white page was tried first, but the panels barely showed on it.
  - Each pipeline column's heading is laid out as in mockup 1: the name and number of deals, then Total and Expected rows. A full-width "+ Add deal" button sits under the heading, above the cards.
  - The Add deal button and the deal cards are centered in their column, 8 pixels from each side.
- `2-midnight.html` and its screenshots are the earlier version, kept for the record.
- A fourth mockup, Night (Midnight in the brand's dark mode), was tried and removed.
- `docs/changes/mvp/plan.md` written: the files that change, ten phases of work, the risks and the tests that prove each part.

## How to run it

**Install once:** Node 24 or later (from nodejs.org) and uv (from docs.astral.sh/uv). Nothing else: `npm run dev` installs the libraries it needs the first time, and again whenever `package-lock.json` or `uv.lock` changes. Python 3.12 comes through uv.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend on port 8000 and the app on http://localhost:5173. The first start creates `data/accountable.db` with the sample data. Ctrl+C stops both |
| `npm run seed` | Replaces everything with fresh sample data, with dates set from today. Run it before a demo |
| `npm run empty` | Deletes every record. The sample data isn't added back on the next start |
| `npm test` | pytest, Vitest, Node's tests for the scripts, then Playwright in Chrome. Uses its own database (`data/e2e.db`) and ports 8100 and 5273, so it works while the app is open |
| `npm run check` | Formatting, lint, types and leaked secrets, then `npm test`. Needs gitleaks (`brew install gitleaks`). `npm run check:quick` leaves out the end-to-end tests |
| `npm run format` | Fixes the formatting |
| `npm run test:speed` | Seeds about 500 of each record into `data/speed.db` and times each screen, search, sort and a drop |
| `npm run audit` | Checks the npm and Python libraries for known problems of high severity or above |

`seed` and `empty` work while the app runs; refresh the page afterwards. `npx playwright test e2e/screens.spec.ts` saves screenshots of the dashboard and pipeline in both modes, at 1280 and 1440 wide, in `test-results/screens/`. Compare the light ones with `docs/mockups/2-midnight-final-*.png`.

## Build progress

Following `docs/changes/mvp/plan.md`'s order of work.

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

Files that differ from the plan's list in section 1, none changing behavior:

- `components/Badges.tsx` holds the plan's `StageBadge`, `LateBadge` and `StatusBadge`; `components/States.tsx` holds `Loading`, `LoadError` and `EmptyState`.
- Added: `components/RecordBand.tsx` (record pages' band and the website link), `RecordPage.tsx` (loading and not found for a record), `SidePanel.tsx`, `ActivityIcon.tsx`, `ui/field.tsx`, `lib/stages.ts`, `lib/utils.ts`, `pages/organizations/deleteText.ts`, the dashboard's `ChartTooltip.tsx`, `HoverTip.tsx` and `chartScale.ts`, `e2e/helpers/records.ts`, `scripts/speed.mjs` and `backend/app/records.py` (the queries that list organizations, contacts and deals with their linked names and counts, which several routes share).
- `security.py` also sends `Referrer-Policy: no-referrer` and treats `PUT` as a change, beyond spec section 8. Both only tighten it.

## After the review (`docs/REVIEW.md`), December 22

Fixes:

- **Unexpected errors no longer leak into the server's log** (Important). Starlette re-raises an error after an `Exception` handler replies, so uvicorn logged the whole traceback with the error's message, which can hold customer data. `UnexpectedErrors`, a middleware in `backend/app/errors.py`, now replies with the general 500 and stops the error there; the log has only its type and place. `test_errors.py` now keeps the test client's `raise_server_exceptions` on, so the test fails if an error ever reaches the server again, and checks the full log text, tracebacks included.
- **A card dropped on Won or Lost stays there while the date dialog is open.** The waiting move is laid over the deals list (`withPending` in `Board.tsx`, held by `PipelinePage`) instead of written into the cache, so a refresh, such as when the window regains focus, can't send the card back. The band and the column figures count it where it was dropped. Checked by `pipeline.spec.ts`, which fails on the old code.
- **Editing an activity sends only the fields that changed** (spec section 5), and an untouched time isn't sent back without its seconds. `ActivityDialog.test.tsx` checks it.
- **`npm run dev` stops with a message if the frontend doesn't start**, instead of printing the address anyway. The wait is `waitForReply` in `scripts/platform.mjs`, tested in `dev.test.mjs`.

Two features were built after the review, then rolled back to keep this release to the MVP as specified: an organization's timeline, and adding a new organization from the add deal form. They are listed under "Possible future additions" in `docs/changes/mvp/intent.md`, for a later intent.

A second pass over these fixes against `docs/REVIEW.md` found nothing Important. Its nits, all fixed:

- `errors.py`: the 500's message, its logging and `UnexpectedErrors` are defined before `install()`, which uses them; the logging helper is private; and a comment says why `SecurityMiddleware` has to wrap `UnexpectedErrors`.
- `ActivityDialog.tsx` decides between logging and editing once, not twice.
- `dev.test.mjs`: `node:http` is imported with the other built-in modules, and the `waitForReply` test uses a port the system gives out, not a fixed one that something else could hold, and waits for its server to close.
- This file: the list of files that differ from the plan moved out of this section, where it didn't belong, and `records.py` is described once, not twice.

## Docs reorganized for future changes, December 23

- `docs/spec.md` now describes the whole product as it stands today, starting with the problem, and is the first thing to read. It was checked against the code, and small differences were corrected. Its section and requirement numbers are unchanged, because the code and tests refer to them. New ones: L13, R5 and R6.
- The MVP's `intent.md` and `plan.md` moved to `docs/changes/mvp/`, unedited, as a record. Each later change gets its own folder, `docs/changes/<branch name>/`.
- `docs/REVIEW.md` now asks the reviewer to flag code that the spec doesn't describe.

## `npm run check`, December 23

- `npm run check`, `npm run check:quick` and `npm run format` added. `docs/changes/harness/plan.md` says how they work and why each tool was chosen.
- What the checks found is fixed, with no rule relaxed or switched off. Users should notice no difference, apart from the bug below.
  - The deal form is split into `DealDialog.tsx`, `DealFields.tsx` and `dealForm.ts`, and `build_standard` in `sample_data.py` into steps, because both were over the complexity limit. The sample data is identical to before.
  - `OrganizationFirst.tsx` is the "Add an organization first" message the contact and deal forms share.
  - The board's columns decide for themselves whether to redraw (`sameColumn` in `Column.tsx`), instead of the board reading a ref while rendering.
  - Routes take the database as `Database`, from `routes/deps.py`.
- **The deal form no longer loses what was typed** when today's date or a changed deal arrives while it's open. It also sends only what was changed in the form, even if the deal has changed since. `DealDialog.save.test.tsx` checks both. The contact, organization and activity forms still start again if their record changes while they're open.
- Unit tests added for every page, to reach 80% coverage of the frontend.
- ESLint shows one warning, which doesn't fail the check: React's compiler rules can't analyze TanStack Table version 8 (`DataTable.tsx`).

## Hooks, December 23

- A lefthook pre-commit hook (`lefthook.yml`), set up by `npm install`. It takes about 2 seconds.
- Two Claude Code hooks (`.claude/settings.json`): `npm run check:quick` when it finishes a turn, and no edits to `.env`. `scripts/hooks.test.mjs` tests both. `docs/changes/harness/plan.md` says how they work and what the `.env` one can't catch.

## CI, December 23

- `.github/workflows/ci.yml` runs on every push to any branch. Its one job, `check`, scans for secrets with gitleaks first, then installs Node and uv and runs `npm run check` with the Chrome on GitHub's runner. It needs no secrets.
- If it fails in the end-to-end tests, the run's page on GitHub has the Playwright report to download. `playwright.config.ts` writes that report only when `CI` is set.

## Improving the harness, December 23

- `docs/IMPROVE.md` says how to learn from each change's mistakes. `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.

## The first CI run's failures, December 23

- **The arrow keys now move a card between columns where scrollbars take up space**, as on Windows, Linux and a Mac with a mouse. The first run on GitHub's Linux runner found this: the drag library didn't allow for the space the card list kept on its left, so the move did nothing. A wrapper around the list keeps that space now (`Column.tsx`). `e2e/scrollbars.spec.ts` makes scrollbars take up space on every computer, and fails on the old code.
- The Add deal button keeps the same scrollbar space as the cards, so they line up there too.
- `screens.spec.ts` allows for the scrollbar's width, as spec section 9 does.

## Dark mode, December 23

- A button at the far right of the top bar switches between light and dark mode (M1 to M3, C13, C14). The app starts in light mode and remembers the choice in the browser. `docs/changes/dark-mode/` has the intent, the plan, and screenshots of the dashboard and the pipeline in both modes.
- `data-theme="dark"` on `<html>` swaps the color tokens in `index.css`. A script in `index.html` sets it before anything is drawn, and `lib/theme.ts` changes it when the button (`components/ThemeToggle.tsx`) is used.
- Colors that did two jobs are now separate tokens, such as `panel` for a white surface and `white` for text on dark colors, or `raspberry-text` and the `raspberry-dark` fill. No component writes a color itself, and `theme.test.ts` checks that. It also checks every light value, and the contrast of text in both modes.
- Light mode was compared with screenshots from before the change, at 1280 and 1440 wide. With the button hidden, the pages checked were identical.

### After the review

The review found nothing Important. Following `docs/IMPROVE.md`, two of its findings were mistakes made before:

- **Colors too close to tell apart**, as in C12 and C13. In dark mode, a column with a card held over it blended into the page, and the Lead badge blended into the band. Both are `#174857` now. `theme.test.ts` checks surfaces that sit side by side in both modes, and failed on the old colors.
- **Choices written here but not in the spec**, as with the MVP's `Referrer-Policy` header. The dragged card's ring and the stage change icon are now in spec section 4, and `AGENTS.md` says to put such choices there.

Not changed: `--color-cerulean-text` and `--color-coral-text` are in the spec, but no component uses them yet.

## Ideas for later

- Rework the dark mode colors: the dark blue and black clash a bit, and make the pipeline especially look busy.
- Add a new organization from inside the add deal form.
- A cool opening animation when the main page launches, for example in the chart.
- Don't highlight the selected pipeline column (the one a card is held over) in dark mode; light mode barely shows it, and that's fine.
