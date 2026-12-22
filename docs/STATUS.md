The build has not yet started.

- `docs/intent.md` reviewed and updated after an interview about scope, users, constraints and success. The questions it raised are settled; what's left under "Open questions" is for later intents.
- `docs/spec.md` written, with the requirements and the design for the MVP. Its concerns have all been reviewed and settled.
- Three mockups of the dashboard and pipeline are in `docs/mockups/`, each an HTML file with two screenshots: `1-workday`, `2-midnight` and `3-blocks`.
- **Mockup 2, Midnight, is chosen.** Its final version, `docs/mockups/2-midnight-final.html` with two `2-midnight-final-*.png` screenshots, is the one the build follows and is compared with. `docs/spec.md` (C12 and sections 3, 4 and 9) describes it. Its colors are kept exactly, with these changes after review:
  - Everything below the Midnight band is a pale Sea Mist, `#E6ECED`, on both screens, not the brand's light `#F0F4F5`. It's a little darker than the white panels and the light blue deal cards, so both stand out. Panels also have a very soft shadow. A white page was tried first, but the panels barely showed on it.
  - Each pipeline column's heading is laid out as in mockup 1: the name and number of deals, then Total and Expected rows. A full-width "+ Add deal" button sits under the heading, above the cards.
  - The Add deal button and the deal cards are centered in their column, 8 pixels from each side.
- `2-midnight.html` and its screenshots are the earlier version, kept for the record.
- A fourth mockup, Night (Midnight in the brand's dark mode), was tried and removed.
- `docs/plan.md` written: the files that change, ten phases of work, the risks and the tests that prove each part. No code yet.
