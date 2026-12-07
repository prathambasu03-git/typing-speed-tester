# 001 Solo typing test

- **Status:** Implemented
- **ID prefix:** SOLO
- **Trace:** optional <!-- switch to required once existing tests are tagged -->
- **Milestone:** Before M1
- **Approved:** baseline, written from the shipped app on 2026-12-07
- **Related:** `README.md` (Features, Formulas, Stored data, Accessibility)

> Baseline spec: it records what the shipped app already does, so later
> changes have something to be checked against. If you find a line that does
> not match the app, the app is the truth for now: correct the line and note
> it in the change log.

## 1. Goal

Anyone can open the page, type for 15, 30 or 60 seconds, and get an honest
WPM and accuracy score, with no account, no server and no install.

## 2. User stories

- As a **visitor**, I want to start typing immediately, so that I can see my
  speed without setup.
- As a **returning user**, I want my best scores and recent results kept, so
  that I can see if I am improving.
- As a **keyboard or screen reader user**, I want to use every feature
  without a mouse, so that the test is fair to me too.

## 3. Requirements

### 3.1 Running a test

- **SOLO-001** The user must be able to choose a test length of 15, 30 or 60
  seconds; the last choice is remembered.
- **SOLO-002** The test must start on the first valid keystroke, not on page
  load.
- **SOLO-003** While a test runs, live WPM, accuracy and the time left must
  be shown.
- **SOLO-004** The test must end when the time runs out; keys pressed after
  that must not be counted.
- **SOLO-005** New words must be added as the user types, so the text never
  runs out.
- **SOLO-006** Pressing Esc, or activating the restart button, must restart
  the test at any time.
- **SOLO-007** Pasting or dropping text into the typing area must not add
  characters.
- **SOLO-008** Browser shortcuts (Ctrl, Cmd, Alt combinations) must be
  ignored, while AltGr characters such as `@` and `€` must still type.
- **SOLO-009** Typing through a mobile on-screen keyboard or an IME must
  work.

### 3.2 Scoring

- **SOLO-010** WPM must equal (correct characters ÷ 5) ÷ minutes elapsed,
  rounded.
- **SOLO-011** Raw WPM must equal (all typed characters ÷ 5) ÷ minutes
  elapsed, rounded.
- **SOLO-012** Accuracy must equal correct keystrokes ÷ total keystrokes ×
  100, rounded down, so any mistake keeps it below 100%.
- **SOLO-013** Backspace must not undo a mistake in the accuracy count.
- **SOLO-014** Elapsed time must come from timestamps, not from counting
  timer ticks, so a throttled background tab does not change the score.
- **SOLO-015** No score shown or stored may be `NaN` or `Infinity`,
  including with zero time or zero keystrokes.
- **SOLO-016** The results must show WPM, raw WPM, accuracy, and correct and
  incorrect characters.

### 3.3 Saved data

- **SOLO-020** The best result for each test length and the last 10 results
  must be saved in the browser and shown after a reload.
- **SOLO-021** Every `localStorage` key must start with `typing:`.
- **SOLO-022** A stored result must be accepted only if its WPM is 0 to
  1000, its accuracy 0 to 100, its duration 15, 30 or 60, and its date a
  finite number; anything else is ignored.
- **SOLO-023** Corrupt JSON, a non-array history, or a `localStorage` that
  throws must fall back to safe defaults without breaking the page.
- **SOLO-024** The personal best must change only when it is beaten.

### 3.4 Themes and layout

- **SOLO-030** The user must be able to switch between dark and light
  themes; the choice is remembered, and the default follows the system
  setting.
- **SOLO-031** There must be no horizontal scrolling at 360px wide, in both
  themes. (manual)
- **SOLO-032** Caret, scroll and progress animations must be turned off when
  `prefers-reduced-motion` is set.

### 3.5 Accessibility

- **SOLO-040** Every control must work with the keyboard and show a visible
  focus ring; Tab is never captured.
- **SOLO-041** Results and restarts must be announced through one polite
  live region, with no per-second announcements.
- **SOLO-042** Text contrast must be at least 4.5:1 in both themes.
  (manual)
- **SOLO-043** When a test ends, focus must move to the Results heading.

### 3.6 Robustness

- **SOLO-050** Opening `index.html` directly from the file system must give
  a fully working solo test, with no server.
- **SOLO-051** If `stats.js` fails to load, the page must show an error
  message announced with `role="alert"` instead of a broken test.
- **SOLO-052** If `multiplayer.js` fails to load, solo must work normally
  and the Multiplayer button must be hidden.
- **SOLO-053** No user-controlled or stored text may be written to the page
  as HTML (`innerHTML` and similar are never used for it).

## 4. Non-goals

- Accounts, cloud sync, or a global solo leaderboard.
- Custom texts, punctuation or number modes (on the ideas list in
  `README.md`).

## 5. Constraints

- No build step, no frameworks, no npm runtime dependencies, no CDNs.
- WCAG 2.2 AA.

## 6. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Should Backspace restore accuracy? | No | Accuracy measures how often you hit the right key first. |
| 2 | Round accuracy up, down or to nearest? | Down | A run with any mistake never shows 100%. |

## 7. Acceptance checks

1. Open `index.html` from the file system, pick 15 s, type, and see live
   numbers, then results with focus on the Results heading. (SOLO-001 to
   SOLO-004, SOLO-016, SOLO-043, SOLO-050)
2. Reload: the best score and history are still there. (SOLO-020)
3. Resize to 360px in both themes: no sideways scroll. (SOLO-030, SOLO-031)
4. Do the whole test with the keyboard only, then with a screen reader.
   (SOLO-040, SOLO-041)

## 8. Change log

| Date | Change | Requirements |
|---|---|---|
| 2026-12-07 | Baseline spec written from the shipped app | SOLO-001 to SOLO-053 |
| 2026-12-08 | Existing tests tagged with IDs (8/32 traced). Known test gaps: no tests for script.js storage, theme, restart, input handling, timer end or results; SOLO-020 to SOLO-024 are the biggest gap. Trace stays optional | SOLO-020 to SOLO-024 |
