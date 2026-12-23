# Coding standards

These apply to all new code, and to existing code when a change touches it.

- **Must** rules: breaking one is an Important finding in review, and blocks the merge.
- **Should** rules: breaking one is a nit.

## Readability

- Code **should** be expressive and easy to read: clear names and simple control flow before clever or compact code.
- Each file and function **should** have one clear purpose. Split it when it has more than one, not because it reaches a certain length.
- Shared code **should** be extracted when it's needed a third time. Two similar pieces can stay separate.

## Comments

Write comments for a person who is new to this codebase, and may be new to React or FastAPI.

- Comments **should** explain what the code does as well as why, especially where a library or pattern does something a newcomer wouldn't expect.
- A comment **must** be updated in the same change as the code it describes. A wrong comment is worse than none.
- When a change touches a file, the code it touches **should** gain comments in this style. Don't make unrelated comment-only edits to the rest of the file.

## Style and types

- Formatting, linting and type checks are left to tools, run by `npm run check`. Don't debate in review what a tool can check.
- Code **must** pass those checks.

## Testing

- Every bug fix **must** come with a test that fails on the old code and passes on the new.

## Privacy

- Logs **must not** contain customer data. For an unexpected error, log only its type and place, never its message or traceback, which can hold record contents. `backend/app/errors.py` shows how.

## Libraries

- A new library **must** be justified in the change's `plan.md`: what it's for, why existing code or libraries won't do, and that it's well supported and maintained.
- `npm run audit` **must** pass after adding it.
