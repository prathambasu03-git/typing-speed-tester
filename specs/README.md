# Spec-driven development

Every feature in this project starts as a written spec. The spec says **what**
the feature must do and **why**, as numbered requirements that can be tested.
Code, plans and tests follow from it, and every requirement is traced to at
least one test.

## Where things live

| File | Answers | Owner | Lifetime |
|---|---|---|---|
| `specs/NNN-name/spec.md` | What must be true, and why | The user approves; the lead drafts | Permanent; amended when behaviour changes |
| `PLAN.md` | How we will build it this milestone | `architect` | One milestone; archived at the end |
| `specs/NNN-name/plan.md` | How it was built | Lead (archived copy of `PLAN.md`) | Permanent |
| `docs/PROTOCOL.md` | The exact Socket.io contract | `architect` | Permanent; versioned |
| `tests/`, `server/test/` | Proof that each requirement holds | `qa-tester`, `server-tester` | Permanent |
| `README.md` | What a visitor or recruiter needs to know | `docs-writer` | Permanent |

If a spec and the code disagree, the spec wins until the user changes the
spec. If a spec and `docs/PROTOCOL.md` disagree about payload details, the
protocol wins and the spec gets corrected.

## Feature folders

```
specs/
  README.md                  this guide
  _template/spec.md          copy this to start a feature
  001-solo-typing-test/      SOLO-*   (implemented, baseline)
  002-multiplayer-race/      RACE-*   (implemented, baseline: M1 + deploy)
  003-lobby-room-codes/      LOBBY-*  (implemented, baseline: M2)
  004-saved-results-leaderboard/  RESULTS-*  (approved: M4)
```

M3 (server-side anti-cheat) has no spec yet. It takes the next free number
when it is written; spec 004 lists the gaps it should close (Non-goals).

Folders are numbered in the order features were started. The prefix in
capitals is the requirement ID prefix for that feature and is never reused.

## The workflow

```
1 Specify → 2 Clarify → 3 Approve → 4 Plan → 5 Build → 6 Verify → 7 Close
```

1. **Specify.** The lead copies `_template/spec.md` into a new folder and
   fills it in from the user's request: goal, user stories, numbered
   requirements, non-goals. Unknowns are written as
   `[NEEDS DECISION: question]` instead of being guessed.
2. **Clarify.** The lead asks the user every `[NEEDS DECISION]` question,
   records each answer in the spec's **Decisions** table, and removes the
   marker. A spec with any marker left cannot be approved.
3. **Approve.** The user reads the spec and says it is approved. The lead
   sets `Status: Approved` and the date. No code is written before this.
4. **Plan.** The `architect` writes `PLAN.md` from the approved spec, and
   updates `docs/PROTOCOL.md` if the contract changes. Every section of the
   plan names the requirement IDs it covers; a requirement with no plan item
   is a gap the lead sends back.
5. **Build.** Builders implement `PLAN.md`. Testers write tests that name the
   requirement IDs they prove (see Traceability). Reviewers check the code
   against the requirements, not only against the plan.
6. **Verify.** Both test suites pass, the spec's line in the
   `node scripts/spec-trace.js` report shows every automatable requirement
   tested, and the lead walks through the spec's **Acceptance checks** by
   hand.
7. **Close.** The lead sets `Status: Implemented`, confirms that
   `node scripts/spec-trace.js --strict` now passes (from this point it
   enforces the spec), copies `PLAN.md` to `specs/NNN-name/plan.md`, and the
   `docs-writer` updates `README.md`.

### Changing behaviour later

Never change behaviour that a spec describes without changing the spec first.
Add a row to the spec's **Change log**, edit or add requirements, get the
user's approval, then run steps 4 to 7 for the change. Retired requirements
are struck through and kept, with the reason, so their IDs are never reused.

### Small fixes

A bug fix that makes the code match an existing requirement needs no spec
change: write a test tagged with that requirement's ID that fails before the
fix and passes after. A fix that changes what the product does is a spec
change.

## Writing requirements

- One behaviour per requirement, with an ID: `- **SOLO-007** …`
- Write what an observer can check, not how the code does it.
  Good: "Pasting text into the typing area does not add characters."
  Bad: "The paste handler calls `preventDefault`."
- Use **must** for required behaviour. Put numbers in (seconds, limits,
  sizes); point to `docs/PROTOCOL.md` for payload shapes instead of copying
  them.
- State the unhappy paths too: errors, limits, disconnects, invalid input.
- Group requirements under short headings; the IDs stay unique across the
  whole spec.

## Traceability

A test proves a requirement by naming its ID in brackets in the test name:

```js
test('[SOLO-004] WPM is 0 when no time has passed', () => { … });
it('[LOBBY-012] a fifth player gets ROOM_FULL', async () => { … });
```

A test may name several IDs. A comment such as `// covers: RACE-010` also
counts, for tests whose names are already long.

`scripts/spec-trace.js` reads every spec and every test file and reports
which requirements have tests:

```bash
node scripts/spec-trace.js            # report only
node scripts/spec-trace.js --strict   # exit 1 if an Implemented, required spec has a gap
```

Each spec has a `Trace:` line. `required` (the default for new specs) means
`--strict` fails while any of its active requirements is untested, **once
the spec's status is `Implemented`**. Specs that are `Draft`, `Approved` or
`In progress` are reported (marked "not enforced until Implemented") but
never fail `--strict`, because their tests are written while the feature is
built. This keeps CI green while a new spec is committed ahead of its code.
Duplicate requirement IDs fail `--strict` in every spec, whatever its
status.
`optional` is used for the baseline specs until their existing tests have
been tagged; switch each to `required` once its report shows full coverage.

Some requirements can only be checked by hand (visual layout, screen reader
speech). Mark them `(manual)` at the end of the line; the script lists them
separately and does not expect a test. Keep these few.

## Definition of done

A feature is done when:

- its spec is `Implemented`, with no `[NEEDS DECISION]` left;
- `node scripts/spec-trace.js --strict` passes;
- `node --test "tests/**/*.test.js"` and, if the server changed, `npm test --prefix server`
  pass;
- every **Acceptance check** in the spec was walked through by hand;
- `PLAN.md` is archived into the feature folder and `README.md` is updated.
