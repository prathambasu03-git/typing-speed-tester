# NNN Feature name

- **Status:** Draft <!-- Draft | Approved | In progress | Implemented | Superseded -->
- **ID prefix:** ABC
- **Trace:** required <!-- required | optional -->
- **Milestone:** Mx
- **Approved:** <!-- YYYY-MM-DD, by the user -->
- **Related:** `docs/PROTOCOL.md` §…, `specs/NNN-other/spec.md`

## 1. Goal

One or two sentences: what changes for the user, and why it matters.

## 2. User stories

- As a **player**, I want …, so that …
- As a **visitor trying the demo**, I want …, so that …

## 3. Requirements

Each line is one testable behaviour. Use **must**. Add `(manual)` at the end
of a line only if it cannot be checked by an automated test.

### 3.1 Group name

- **ABC-001** …
- **ABC-002** …

### 3.2 Errors and limits

- **ABC-010** …

## 4. Non-goals

Things this feature deliberately does not do, so nobody builds them by
accident.

- …

## 5. Constraints

Project rules this feature must respect (see `CLAUDE.md`), plus anything
specific: performance budgets, accessibility, privacy, free-tier limits.

- Solo keeps working from `file://` with no server.
- No new `localStorage` keys, npm dependencies or env vars unless a
  requirement says so.

## 6. Decisions

Answers to questions raised while writing the spec. Leave open questions in
the text as `[NEEDS DECISION: …]` until the user answers.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | … | … | … |

## 7. Acceptance checks

Walk-throughs the lead does by hand before closing the feature, each naming
the requirements it exercises.

1. … (ABC-001, ABC-002)

## 8. Change log

| Date | Change | Requirements |
|---|---|---|
| YYYY-MM-DD | Spec created | ABC-001 to ABC-0NN |
