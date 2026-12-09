# 003 Lobby and room codes

- **Status:** Implemented
- **ID prefix:** LOBBY
- **Trace:** required
- **Milestone:** M2
- **Approved:** baseline, written from the shipped app on 2026-12-07
- **Related:** `docs/PROTOCOL.md` (version M2 r2) §2, §3, §4, §7;
  `specs/002-multiplayer-race/spec.md`; M2 plan in `plan.md` here once
  archived

> Baseline spec: it records what M2 already does. If a line does not match
> the app, correct the line and note it in the change log.

## 1. Goal

A player creates a private room, shares a code or link, and races 1 to 3
friends; the host decides when each race starts. A visitor on their own can
open the link in a second tab to try it.

## 2. User stories

- As a **host**, I want a short code and a link I can send, so that my
  friends land in my room.
- As a **friend with a link**, I want to join with one click, so that I do
  not have to type a code.
- As a **host**, I want to start when everyone has arrived, so that nobody
  misses the race.
- As a **visitor on my own**, I want to try a race without a friend, so that
  I can see what multiplayer does.

## 3. Requirements

### 3.1 Creating and joining

- **LOBBY-001** Pressing Create a room must give a 6-character code from the
  alphabet `ABCDEFGHJKMNPQRSTVWXYZ23456789` (no 0, 1, I, L, O or U).
- **LOBBY-002** Codes must be generated with a cryptographic random source
  and retried on a collision; after 10 failed attempts, or with 200 rooms
  open, creating fails with `TOO_MANY_ROOMS`.
- **LOBBY-003** A typed code must be accepted in any case, with spaces and
  hyphens ignored (`k7q-m2x` joins `K7QM2X`).
- **LOBBY-004** A code that cannot be valid after normalising must be
  rejected in the page without contacting the server.
- **LOBBY-005** A wrong code must show an inline error and keep the user in
  the menu with the code still typed.
- **LOBBY-006** A room must hold at most 4 players; a fifth gets "That room
  is full (4 players). Ask the host for a new room or try another code."
- **LOBBY-007** A room that is counting down or racing must refuse joins with
  `RACE_IN_PROGRESS`; a full room answers `ROOM_FULL` first.
- **LOBBY-008** A player may join a room whose race has just finished; they
  race in the next race the host starts.

### 3.2 Invite links

- **LOBBY-010** After creating a room, the page must show the code with a
  Copy invite link button; the link has the form `…/#room=CODE`.
- **LOBBY-011** If the clipboard is unavailable, Copy must select the link
  and tell the user how to copy it.
- **LOBBY-012** Opening an invite link must show a banner with a Join room
  button, and must send nothing to the game server until Join room or
  Multiplayer is pressed.
- **LOBBY-013** The room code must live only in the URL hash, so it is never
  sent to the web server or in `Referer` headers.
- **LOBBY-014** While a player is alone in the lobby, the page must show the
  tip to open the invite link in a second tab.

### 3.3 Host and starting

- **LOBBY-020** The room's creator must be the first host, shown as
  "(host)".
- **LOBBY-021** Only the host must see Start race; it is disabled (but still
  focusable) with "Waiting for at least one more player." until at least 2
  players are in.
- **LOBBY-022** A `room:start` from a non-host must fail with `NOT_HOST` and
  change nothing.
- **LOBBY-023** When the host leaves, in any phase, the host must pass at
  once to the connected player who has been in the room longest (join
  order, not slot number).
- **LOBBY-024** After a host change, the new host must hear "You are now the
  host." and get Start race; others hear "Player N is now the host.";
  focus does not move.

### 3.4 Rematches

- **LOBBY-030** After a race, Race again must take the player back to the
  room lobby.
- **LOBBY-031** The host must be able to start the next race once at least
  2 players, counting the host, have pressed Race again.
- **LOBBY-032** Players still on their results when the host starts must sit
  that race out, be told "The host started a new race. You'll join the next
  one.", and race in the following one.
- **LOBBY-033** A player who sits out a race must not be removed by the
  rematch timeout.
- **LOBBY-034** A player who raced and has not pressed Race again within 60
  seconds, while no new race has started, must be removed with
  `IDLE_TIMEOUT`, after a notice and a spoken warning.

### 3.5 Lobby timeout

- **LOBBY-040** A room that stays in the lobby for 10 minutes without a race
  starting, a join or a Stay in room must close, sending every player back
  to solo with the `ROOM_EXPIRED` message.
- **LOBBY-041** One minute before the lobby closes, players must be warned
  and offered a Stay in room button that restarts the 10 minutes.
- **LOBBY-042** When a lobby closes on timeout, players must not get
  "player left" or "you are now the host" updates on the way out.

### 3.6 Brute-force protection

- **LOBBY-050** Creating rooms must be limited per client IP (3 at once,
  then 1 every 20 seconds), answering `RATE_LIMITED`.
- **LOBBY-051** Failed joins (`BAD_CODE`, `ROOM_NOT_FOUND`) must be limited
  per client IP (10, then 1 every 6 seconds), answering `RATE_LIMITED`.
- **LOBBY-052** For these limits and the connection cap, IPv6 addresses must
  be grouped by /64, so one host cannot dodge them by rotating addresses.
- **LOBBY-053** The per-IP limiters must not grow without bound: at most
  10,000 tracked keys each, with idle entries swept.

## 4. Non-goals

- Quick match, public room lists, spectators.
- Avatars, chat. (Nicknames were a non-goal here; spec 004 adds display
  names.)
- Kicking players, handing over the host by choice, room settings.
- Rejoining after a dropped connection; rooms surviving a restart.

## 5. Constraints

- No new `localStorage` keys, npm dependencies or env vars were added in M2.
- Solo still works from `file://`.

## 6. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Codes only, or codes plus quick match? | Codes only | A portfolio site has too few visitors for matchmaking; codes always work. |
| 2 | Room size and start rule? | 2 to 4 players, host starts | Friend groups are often 3–4; the host can wait for everyone. |
| 3 | Lobby timeout? | 10 minutes, with a Stay button | Cleans up abandoned rooms and lets the free server sleep; meets WCAG 2.2.1. |

## 7. Acceptance checks

1. Create a room, copy the link, open it in a second tab, join, start, race,
   and press Race again in both. (LOBBY-001, LOBBY-010, LOBBY-012,
   LOBBY-014, LOBBY-021, LOBBY-030)
2. With three players, two press Race again and the host starts: the third
   sits out and races next time. (LOBBY-031 to LOBBY-033)
3. Close the host's tab in the lobby and mid-race: the host moves to the next
   joiner. (LOBBY-023, LOBBY-024)
4. Open a fifth tab with the link: it gets the room-full message.
   (LOBBY-006)
5. Leave a lone lobby open: the warning comes after about 9 minutes, and
   ignoring it ends in solo. (LOBBY-040, LOBBY-041)

## 8. Change log

| Date | Change | Requirements |
|---|---|---|
| 2026-12-07 | Baseline spec written from M2 | LOBBY-001 to LOBBY-053 |
| 2026-12-08 | Existing tests tagged with IDs (30/30 traced); Trace switched to required. Known test gaps: room, timeout and limiter caps are tested with small injected limits; the real defaults are checked only as constants | LOBBY-002, LOBBY-040, LOBBY-050 to LOBBY-053 |
| 2026-12-10 | The "Nicknames" non-goal is lifted by spec 004 (approved 2026-12-10): display names are added there (RESULTS-010 to RESULTS-021), not here. No LOBBY requirement changes. Avatars and chat stay non-goals | none |
