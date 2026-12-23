# Plan: dark mode

Builds M1 to M3, C13 and C14 of `docs/spec.md`. A `data-theme="dark"` attribute on `<html>` swaps the color tokens. No new libraries.

## Files that change

**New**

- `frontend/src/lib/theme.ts`: reads the current mode, switches it and stores it in `localStorage`. If storage is blocked, the button still works.
- `frontend/src/components/ThemeToggle.tsx`: the moon or sun button, with its tooltip and screen reader name.
- `frontend/src/lib/theme.mode.test.ts`, `frontend/src/components/ThemeToggle.test.tsx`, `e2e/theme.spec.ts`: listed in Proof.
- `docs/changes/dark-mode/*.png`: the dashboard and the pipeline, in both modes.

**Changed**

- `frontend/src/index.css`: the dark values, next to the light ones, and `color-scheme` for scrollbars and date pickers. Colors that do two jobs today are split into named tokens:
  - panel (white today, also used as text on dark colors)
  - raised list, its highlighted item, and the selected button in a filter
  - Raspberry text, separate from the Raspberry fill
  - message background, text and tick; stage change icon; text on Won's heading
  - status badge and error box backgrounds, row hover, drop target, small shadows, chart hover and scrollbar
- `frontend/index.html`: a short script in the head sets the stored mode before anything is drawn.
- `frontend/src/components/Band.tsx`: the toggle after Pipeline, and the panel token.
- `frontend/src/lib/stages.ts`: Won's heading text uses its own token.
- Shared parts, tokens only: `ui/` (button, command, dialog, input, popover), `Toast`, `Badges`, `ActivityIcon`, `ActivityDialog`, `RecordDialog`, `ConfirmDelete`, `DataTable`, `Timeline`.
- Pages, tokens only: `pipeline/` (page, `Column`, `DealCard`), `dashboard/` (`FollowUps`, both charts, `ChartTooltip`, `HoverTip`), and the late dates and stage label on the contact, deal and organization pages.
- `frontend/src/theme.test.ts`, `e2e/screens.spec.ts`: cover both modes.
- `docs/STATUS.md`: updated at the end. `docs/spec.md` changes only if the build shows it's wrong.

## Order of work

1. **Baseline.** Run `npm run check`. Save temporary light screenshots of every screen, a form, a delete dialog, an open list and a message, for comparing later.
2. **Tokens, light only.** Split the tokens and move the hard-coded colors into `index.css`, with today's values. Compare with the baseline: nothing may differ. Commit.
3. **Dark values.** Extend the contrast tests first, then add the dark values until they pass. Commit.
4. **Toggle and memory.** Write the unit tests, `theme.ts`, the button and the head script. Then write the end-to-end test. Commit.
5. **Look at everything in dark mode.** Go through every screen, dialog, list, message, empty, loading and error state, at 1280 and 1440 wide. Fix problems in the tokens. Commit.
6. **Finish.** Save the four screenshots, update `docs/STATUS.md` and run `npm run check`.

Phase 2 comes first because it's the riskiest for light mode, and it's easy to prove while nothing else has changed.

## Risks

- **Light mode shifts by accident.** The phase 2 comparison catches it. Take both sets on the same day, because the sample data's dates move.
- **A color does two jobs.** White is both a panel and text, and dark Raspberry is both text and a fill. Swapping either token directly would break one use, so they're split first.
- **Pale text on Sea Green.** "Done" and "+ Add deal" turn Sea Green on hover, so their text must switch to Midnight.
- **A flash of white on loading.** Vite's development server adds the styles by script, so the head script must also set the browser's `color-scheme`. Check with a slow reload.
- **Black on black.** Dialogs over panels, and a card being dragged, lose their shadow. If phase 5 shows they blend in, give dialogs the card color and the dragged card a Sea Mist ring. Ask before changing the spec.
- **The contrast test misreads the file.** It keeps the last value it finds for each name, so the dark values would replace the light ones. It must read each mode separately.
- **The top bar gets crowded** at 1280 wide. Check that nothing wraps.

## Proof

**Unit tests (Vitest)**

- `theme.test.ts`: every light value is what it is today. Every text and background pair reaches 4.5:1 in both modes, including badges, messages, headings and hover states. Text box outlines reach 3:1. Won is Sea Mist in dark mode.
- `theme.test.ts`: no component contains a color code, `rgba` or a mix with `white`, so colors stay in one place.
- `theme.mode.test.ts`: starts light, switches both ways, stores the choice, ignores an unknown stored value, and still switches when storage is blocked.
- `ThemeToggle.test.tsx`: the icon, name and tooltip say what the button will do, and it works from the keyboard.

**End-to-end tests (Playwright, `e2e/theme.spec.ts`)**

- A first visit is light, even when the computer prefers dark.
- The toggle switches to dark, and dark is kept after a reload and on every screen, record page and "not found" page. Switching back to light is kept too.
- After a reload in dark mode, the mode is set before the app's own script runs.
- Switching keeps a search that's been typed in a table.
- In dark mode, a dialog, its open list, a message, the funnel and Won's heading have the spec's colors.
- `screens.spec.ts`: checks the dashboard and the pipeline in both modes, and writes screenshots to `test-results/`. The four to keep are copied from there, so a test run never changes files in git.

**By hand**

- The phase 2 comparison shows no difference in light mode. At the end, the only difference is the toggle.
- Every screen in dark mode is checked against section 4 of the spec, with the browser console open.
- `npm run check` passes.
