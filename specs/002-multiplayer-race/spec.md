# 002 Multiplayer race

- **Status:** Implemented
- **ID prefix:** RACE
- **Trace:** optional <!-- switch to required once existing tests are tagged -->
- **Milestone:** M1 and Deploy
- **Approved:** baseline, written from the shipped app on 2026-12-07
- **Related:** `docs/PROTOCOL.md` §1, §3, §5, §6, §8; `docs/DEPLOY.md`;
  `specs/003-lobby-room-codes/spec.md` (rooms, hosts, rematches)

> Baseline spec: it records what M1 and the Render deploy already do. Room
> codes, hosts and rematches are in spec 003. If a line does not match the
> app, correct the line and note it in the change log.

## 1. Goal

Players in the same room race the same passage in real time, see each
other's progress live, and get results they can trust, because the server
decides every score.

## 2. User stories

- As a **player**, I want to see my opponents' progress while I type, so
  that it feels like a real race.
- As a **player**, I want the result to be fair, so that nobody can win by
  faking a score.
- As a **visitor on the live site**, I want multiplayer to work even when
  the free server is asleep, or tell me clearly when it cannot.

## 3. Requirements

### 3.1 The race

- **RACE-001** When a race starts, every racer must get the same passage of
  30 words, picked by the server, after a 3-second countdown.
- **RACE-002** During a race, each racer must see every other racer's
  progress and WPM, updated at least every 200 ms while anything changes.
- **RACE-003** A racer must finish only when the whole passage has been
  typed correctly; reaching the end with mistakes does not finish.
- **RACE-004** A race must end when every connected racer has finished, or
  2 minutes after it started, whichever comes first.
- **RACE-005** When a race ends, every racer must see each racer's place,
  WPM, accuracy and time.
- **RACE-006** Finish order must be: finished racers by finishing time; then
  unfinished connected racers by correct characters, then accuracy; then
  racers who left, with the same tie-breaks.
- **RACE-007** Multiplayer results must not be saved to the solo history or
  personal bests.

### 3.2 Server authority (fairness)

- **RACE-010** The client must send only keystrokes (including Backspace);
  the server must replay them against its own copy of the passage to decide
  what is correct.
- **RACE-011** WPM, accuracy, time and finish order must be computed by the
  server from its own clock; any score or time sent by a client must be
  ignored.
- **RACE-012** The server must use the same scoring formulas as solo (spec
  001, SOLO-010 to SOLO-012), with a minimum elapsed time of 1 second so a
  tiny time cannot produce a huge WPM.
- **RACE-013** Scores must be clamped: WPM 0 to 1000, raw WPM 0 to 5000,
  accuracy 0 to 100.
- **RACE-014** The client must send at most one progress event every 150 ms
  during normal typing, with at most 64 keystrokes per event.

### 3.3 Disconnects

- **RACE-020** If a racer disconnects mid-race, their numbers must freeze
  and the race must continue for the others.
- **RACE-021** If every racer disconnects, the race must end without results.
- **RACE-022** A player whose connection drops must leave the room; joining
  again counts as a new player (reconnecting is not supported).
- **RACE-023** If the connection drops after entering a room, the page must
  show a clear message and fall back to solo.

### 3.4 Connecting and the free-tier server

- **RACE-030** The client must load the Socket.io script only from the game
  server, and only after the user presses Multiplayer.
- **RACE-031** The page must use `http://localhost:3000` when served from
  localhost, and otherwise the URL in `<meta name="typing-server-url">`.
- **RACE-032** A page opened from `file://`, or a fork whose meta tag still
  holds the placeholder, must stay solo-only and not try to connect.
- **RACE-033** If the remote server has not answered after 3 seconds, the
  page must say it is waking the server, with a way to cancel back to solo.
- **RACE-034** The client must keep trying to reach a remote server for up
  to 90 seconds (5 seconds for a local one), then fall back to solo with a
  clear message.
- **RACE-035** `GET /health` on the server must answer `{"status":"ok"}`.

### 3.5 Server protection

- **RACE-040** Every socket payload must be validated before it touches room
  state; invalid payloads get `BAD_PAYLOAD` and change nothing.
- **RACE-041** Each socket must be rate-limited (token bucket of 20, refilled
  at 10 per second), with at most one `RATE_LIMITED` error per second.
- **RACE-042** Messages larger than 4 KB must be refused.
- **RACE-043** Only the GitHub Pages origin and localhost may connect
  (CORS); `file://` pages only when `ALLOW_NULL_ORIGIN=true` is set for
  local development.
- **RACE-044** Connections per client IP must be capped, using the real
  client IP behind Render's proxy (`TRUST_PROXY_HOPS`), not the proxy's IP.
- **RACE-045** A socket that has not created or joined a room within 10
  seconds must be disconnected.
- **RACE-046** A handler that throws must answer `INTERNAL` and must never
  crash the server.
- **RACE-047** Every server event the client receives must be validated
  before it reaches `state`; invalid ones are ignored.

### 3.6 Accessibility

- **RACE-050** Progress bars must be hidden from screen readers, with the
  same information in text beside each bar.
- **RACE-051** The live region must announce the countdown, "Go!", an
  opponent reaching halfway, each finish, and the end of the race, with no
  per-update speech.
- **RACE-052** When the countdown starts, focus must move to the typing
  input.

## 4. Non-goals

- Reconnecting to a race after a dropped connection.
- Rooms surviving a server restart, redeploy or free-tier spin-down.
- Anti-cheat beyond replaying keystrokes, validation and rate limits (M3;
  its spec is not written yet).

## 5. Constraints

- Rooms are held in server memory only.
- Free Render instance: spins down after 15 minutes without traffic and
  takes about a minute to wake.

## 6. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Must racers fix every mistake to finish? | Yes | Stops winning by mashing keys. |
| 2 | Where is the server hosted? | Render free tier, Singapore | Free, supports WebSockets, closest region to India. |
| 3 | When does the client start waking the server? | When Multiplayer is pressed | Hides part of the cold start while the user chooses. |

## 7. Acceptance checks

1. On the live site, two devices on different networks race to the end and
   see the same results. (RACE-001 to RACE-005, RACE-044)
2. Close one tab mid-race: the other racer finishes and sees the leaver
   ranked last. (RACE-006, RACE-020)
3. With the server asleep, press Multiplayer: the waking message appears and
   the room opens within about a minute. (RACE-033, RACE-034)
4. Open `index.html` from the file system: no Multiplayer connection is
   attempted. (RACE-032)

## 8. Change log

| Date | Change | Requirements |
|---|---|---|
| 2026-12-07 | Baseline spec written from M1 and the Render deploy | RACE-001 to RACE-052 |
| 2026-12-08 | Existing tests tagged with IDs (28/33 traced). Known test gaps: RACE-002 tagged but the 200 ms update interval is untested; RACE-006 tagged but only one leaver is tested, not several; RACE-013 tagged but the accuracy cap of 100 is untested; RACE-023 untagged because the fallback to solo is untested. Trace stays optional | RACE-002, RACE-006, RACE-013, RACE-023 |
| 2026-12-10 | Non-goals: anti-cheat no longer points to "spec 004" (now saved results and leaderboard); the M3 spec is not written yet | none |
