# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Surfaces:** below the band, dark mode follows the brand: page `#04232E` with black panels. Deal cards and small controls are the exception: they're a dark blue-green lighter than black, so they stand out from the panels they sit in.
- **Won stage:** in dark mode, Won is Sea Mist `#CDD8DB` with Midnight text, everywhere the stage's color appears. Midnight would barely show on black. Light mode keeps Midnight.
- **Toggle:** one sun/moon icon button at the far right of the top bar, after Pipeline. It has a name for screen readers and a tooltip, such as "Switch to dark mode".

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
