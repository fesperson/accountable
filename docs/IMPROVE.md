# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. If review findings are still open, list them for the person.
2. Compare them with earlier mistakes, in `docs/STATUS.md`, the design decisions in `docs/spec.md` and git's history. Look for the same kind of mistake, even in a different place. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, see the new check fail on the old code, then fix what it finds.
3. Remove anything out of date from AGENTS.md and the files in `docs/`, apart from the records in `docs/changes/`. Then add what this round found and changed to `docs/STATUS.md`, so the next round can compare.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
