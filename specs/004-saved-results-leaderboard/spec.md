# 004 Saved results and leaderboard

- **Status:** Approved <!-- Draft | Approved | In progress | Implemented | Superseded -->
- **ID prefix:** RESULTS
- **Trace:** required
- **Milestone:** M4
- **Approved:** 2026-12-10, by the user
- **Related:** `docs/PROTOCOL.md` §5 (`race:end`, `ResultEntry`), §6 (results
  and finish order); `specs/002-multiplayer-race/spec.md` (RACE-005 to
  RACE-013, RACE-044); `specs/003-lobby-room-codes/spec.md` (LOBBY-052,
  Non-goals: nicknames); `specs/001-solo-typing-test/spec.md` (SOLO-021,
  SOLO-023, SOLO-053, Non-goals)

## 1. Goal

Multiplayer race results are saved on the server so they outlive a restart,
and a public leaderboard shows the fastest players. Players get a reason to
come back and race again, and a visitor can see the site has real use.

## 2. User stories

- As a **player**, I want my race results saved, so that a good race isn't
  lost when I close the tab.
- As a **player**, I want to see where I rank against everyone else, even
  outside the top 20, so that I have a target to beat.
- As a **visitor trying the demo**, I want to open the leaderboard without
  joining a race, so that I can see what the site does.
- As a **keyboard or screen reader user**, I want the leaderboard to be a
  proper table I can navigate, so that I can read the ranks and scores.
- As a **player who cares about privacy**, I want only a display name I chose
  to be shown, never anything that identifies me.

## 3. Requirements

### 3.1 Which results are saved

- **RESULTS-001** When a race ends (`race:end` with reason `all_finished` or
  `time_limit`), the server must save one record for each racer in its
  results, including racers with status `unfinished` or `left`.
- **RESULTS-002** A saved record must hold exactly the values the server sent
  in `race:end` for that racer (status, place, WPM, raw WPM, accuracy,
  correct and incorrect characters, time), plus the number of racers, the
  time the race ended, whether it is ranked (3.4), and the racer's display
  name (3.2) and hashed player identity (3.3).
- **RESULTS-003** A race abandoned because every racer disconnected
  (RACE-021) must save nothing.
- **RESULTS-004** Saving must not change what any client sends: scores and
  times still come only from the server's keystroke replay (RACE-010,
  RACE-011). No new client event may carry a score, time or place.
- **RESULTS-005** Solo results must never be sent to the server, and must
  never appear on the leaderboard.
- **RESULTS-006** A record must never contain an IP address, email, user
  agent or any other identifier beyond the display name and the hashed
  player identity of 3.3.

### 3.2 Display names

> Spec 003 lists nicknames as a non-goal. This section adds them; spec 003
> needs a Change log row when this spec is approved.

- **RESULTS-010** Before creating or joining a room, the player must be able
  to enter an optional display name.
- **RESULTS-011** A name must be trimmed, and runs of spaces collapsed to
  one, before it is checked. After that it must be 1 to 16 characters long.
- **RESULTS-012** A name may contain only the letters A–Z and a–z, the
  digits 0–9, spaces, `-` and `_`. Any other character (accented letters,
  other scripts, emoji, `<`, `>`) must be refused.
- **RESULTS-013** A name must be refused if it contains a word from a
  built-in blocklist of offensive words. Matching must ignore case. The
  name is split into words on spaces, `-` and `_`, and every run of one or
  more consecutive words, joined without separators, is compared whole
  against the list. So `B-A-D` and `b a d` match the blocked word `bad`,
  but `Badger` and `Abad` do not.
- **RESULTS-014** A name beginning with `Guest` in any case (after trimming)
  must be refused, because that prefix is reserved for RESULTS-016.
- **RESULTS-015** A refused name must show an inline error that says which
  rule it broke (too long, a character not allowed, a blocked word, or
  reserved). The page must not create or join a room until the name is
  fixed or cleared.
- **RESULTS-016** A player who leaves the name empty must race as `Guest`
  followed by 4 random digits (for example `Guest4821`).
- **RESULTS-017** The server must apply every rule of RESULTS-011 to
  RESULTS-014 itself, and refuse a name that breaks one with a new error
  code `BAD_NAME`, whatever the page sent. A client must not be able to
  claim a `Guest` name; the server assigns guest names.
- **RESULTS-018** The name must be remembered in `localStorage` under
  `typing:name`, checked again on load with the same rules, and ignored if
  it breaks one.
- **RESULTS-019** Names need not be unique: two players may use the same
  name in one room and on the leaderboard. Neither may be refused for it.
- **RESULTS-020** Each player's name must be shown together with their slot
  number in the lobby, the live race and the results, so two players with
  the same name can be told apart.
- **RESULTS-021** Names must reach the page only as text, never as HTML
  (SOLO-053), in the lobby, race, results and leaderboard.

### 3.3 Player identity

A player is recognised across races by an anonymous token kept in their
browser. There is no sign-up.

- **RESULTS-025** The first time a player creates or joins a room, or opens
  the leaderboard, the client must create a player token of 128 random bits
  with `crypto.getRandomValues` and keep it in `localStorage` under
  `typing:playerToken`. Later visits must reuse it.
- **RESULTS-026** A stored token that does not have the expected format
  must be discarded and replaced with a new one.
- **RESULTS-027** If `localStorage` is unavailable or throws, solo must
  work normally (SOLO-023). Multiplayer and the leaderboard must still
  work, using a token kept in memory for that page load only.
- **RESULTS-028** The server must store only the SHA-256 hash of the token,
  never the token itself. No page, log or endpoint may show the token. The
  only part of the hash any page may show is the tag of RESULTS-029.
- **RESULTS-029** Each player's public tag must be the first 4 hexadecimal
  characters of their token hash, in lower case (for example `4f2a`).
- **RESULTS-030** A `room:create` or `room:join` with a missing or malformed
  token must be refused with a new error code `BAD_TOKEN`. The client must
  then create a new token and retry once.
- **RESULTS-031** Clearing site data or switching browsers must start a new
  identity. Results already saved stay on the leaderboard under the old
  identity.

### 3.4 Which results are ranked

Until M3 anti-cheat exists, simple guards keep the leaderboard believable.
Their known gaps are listed in section 4. A result is ranked only if every
rule below allows it.

- **RESULTS-035** Only results with status `finished` may be ranked.
  Unfinished and left results are saved (RESULTS-001) but never ranked.
- **RESULTS-036** A race must count for the leaderboard only if its racers
  connected from at least 2 different client IPs, using the same client IP
  and IPv6 /64 grouping as the connection cap (RACE-044, LOBBY-052). If not,
  every result in that race is saved but none is ranked.
- **RESULTS-037** The IP check of RESULTS-036 must use only the server's
  memory during the race. No IP address, IP hash or network prefix may be
  written to the database or the logs.
- **RESULTS-038** A result over 250 WPM must be saved but never ranked.
- **RESULTS-039** A result with accuracy below 90% must be saved but never
  ranked.
- **RESULTS-040** Guest results (RESULTS-016) must be saved but never
  ranked.

### 3.5 Leaderboard

- **RESULTS-045** The main screen must have a Leaderboard button that opens
  the leaderboard view without creating or joining a room.
- **RESULTS-046** The leaderboard must show the top 20 players of all time,
  each with rank, display name followed by their tag (for example
  `Sam #4f2a`), WPM, accuracy and the date of the race.
- **RESULTS-047** Each player identity must appear at most once, with their
  best ranked result, under the name used in that race.
- **RESULTS-048** Players must be ordered by WPM (highest first), then
  accuracy (highest first), then the earlier result first. Ranks are
  positions in this order, so no two players share a rank.
- **RESULTS-049** If the viewer is in the top 20, their row must be
  highlighted, and marked with the word "(you)" so the highlight does not
  rely on colour alone.
- **RESULTS-050** If the viewer has a ranked result but is outside the top
  20, the view must show their own rank and best below the table (for
  example "Your best: #57, 84 WPM, 96% accuracy"). If they have no ranked
  result, it must say "You're not on the leaderboard yet."
- **RESULTS-051** To know who is viewing, the client must send the player
  token in a request header, never in the URL or query string. The server
  must answer which entry, if any, is the viewer's, and their rank. A
  missing or malformed token must still return the leaderboard, without
  the viewer's details, and not an error.
- **RESULTS-052** The leaderboard must be read over plain HTTP
  (`GET /leaderboard`), so opening it does not load the Socket.io script or
  open a socket.
- **RESULTS-053** `GET /leaderboard` must be rate-limited per client IP (at
  most 30 requests a minute) and its response must be under 16 KB.
- **RESULTS-054** A new ranked result must appear on the leaderboard within
  60 seconds of the race ending.
- **RESULTS-055** Every value the client receives from `GET /leaderboard`
  must be validated before it is shown (RACE-047). An invalid response must
  show the error of RESULTS-066 instead of a partial table.

### 3.6 Your result after a race

- **RESULTS-060** After a race, the results screen must tell each racer
  one of these about their own result, in plain words:
  - saved and ranked as their new best, with their rank (for example
    "Saved. You're #12 on the leaderboard" or "Saved. You're #57; the
    leaderboard shows the top 20");
  - saved and ranked, but not better than their best (for example "Saved.
    Your best is still 84 WPM (#57)");
  - saved but not ranked, with the reason: "Not ranked: all racers were on
    the same network", "Not ranked: over 250 WPM", "Not ranked: accuracy
    below 90%", "Not ranked: you didn't finish" or "Not ranked: guests
    don't appear on the leaderboard. Add a name to be ranked";
  - not saved (RESULTS-065).
- **RESULTS-061** The message of RESULTS-060 must be announced through the
  existing polite live region together with the results.

### 3.7 Unhappy paths

- **RESULTS-065** If the database is unreachable or a save fails, the race
  must still run and end normally for every racer, and the results screen
  must say "This result couldn't be saved." Results must not be queued and
  retried later.
- **RESULTS-066** If the leaderboard cannot be loaded, the view must say so
  in words and offer Try again. It must never show an empty table as if no
  one had raced.
- **RESULTS-067** When the server is asleep, the leaderboard view must show
  the same waking message as multiplayer after 3 seconds (RACE-033), wait up
  to 90 seconds (RACE-034), then show the error of RESULTS-066.
- **RESULTS-068** Opened from `file://` (RACE-032), the Leaderboard button
  must still be shown, and the view must say the leaderboard needs the live
  site, without making a network request.
- **RESULTS-069** Saved results and the leaderboard must survive a server
  restart, redeploy and free-tier spin-down.
- **RESULTS-070** `race:end` must reach the racers without waiting for the
  save. A slow database must not delay the results. The save status of
  RESULTS-060 may arrive after the results. If it has not arrived 5 seconds
  after the results are shown, the page must say "We couldn't confirm your
  result was saved." If the status arrives later, while the results are
  still shown, the page must replace that message with the real status of
  RESULTS-060 and announce it (RESULTS-061).
- **RESULTS-071** A saved record older than 365 days must be deleted,
  unless it is a player's current leaderboard best (RESULTS-047). Bests
  are kept, so the all-time board never loses an entry.
- **RESULTS-072** The cleanup of RESULTS-071 must run inside the game
  server: once at startup, and then at most once every 24 hours while it
  runs. A failed cleanup must not stop the server or any race, and must be
  tried again at the next run.
- **RESULTS-073** `README.md` must have a short privacy note saying what is
  stored (display name, an anonymous player ID derived from a random token,
  and race scores), that records are kept for one year except leaderboard
  bests, and that no IP addresses are stored. (manual)

### 3.8 Accessibility and layout

- **RESULTS-075** The leaderboard must be an HTML table with a caption and
  column headers.
- **RESULTS-076** Opening the leaderboard must move focus to its heading.
  Closing it must return focus to the Leaderboard button.
- **RESULTS-077** Loading, loaded ("Leaderboard loaded, 20 entries") and
  error states must be announced through the existing polite live region.
- **RESULTS-078** The leaderboard and the name field must have no
  horizontal scrolling at 360px wide, and text contrast of at least 4.5:1
  in both themes, including the highlighted row. (manual)
- **RESULTS-079** The name field must have a visible label, and its error
  must be tied to it so screen readers read it.

## 4. Non-goals

- Accounts, passwords, email, or signing in with another service.
- Identity across browsers or devices: a new browser is a new player.
- Server-side anti-cheat beyond RESULTS-036, RESULTS-038 and RESULTS-039.
  Bot detection and keystroke-timing analysis belong to M3. Known gaps
  until then:
  - **Shared networks.** Friends racing on the same Wi-Fi, office or
    college network, or mobile carrier NAT share one IP, so their races are
    never ranked (RESULTS-036). M3 should replace the IP check with a better
    signal.
  - **Human-speed bots.** A script that types the passage at, say, 200 WPM
    and 98% accuracy against a second real or scripted player on another
    network passes every guard. Detecting it needs keystroke-timing
    analysis (M3).
- Unique or reserved names (other than `Guest`). Copied names are told
  apart by their tag (RESULTS-029).
- Names in other scripts or with accents. M4 allows A–Z only
  (RESULTS-012); wider Unicode support is a possible future change, and
  needs its own rules for look-alike characters.
- Checking names against anything beyond the built-in blocklist (no
  external moderation service, no reporting).
- A weekly or monthly leaderboard; M4 has one all-time board.
- **Personal race history** (your last N results from the server, looked
  up by player token). A possible future spec. In M4 a player sees only
  the post-race message (RESULTS-060) and their best on the leaderboard.
- **Verified solo results** (solo keystrokes replayed by the server so solo
  scores can be ranked). A possible future spec. Spec 001's non-goal of a
  global solo leaderboard still holds.
- Editing or deleting your own results, or reporting other players.
- Changing your name on results already saved.
- Leaderboards per room, per friend group or per country.
- Charts, per-race replays or per-second WPM graphs.
- Redis: nothing in M4 needs it.
- Docker Compose (later milestone).

## 5. Constraints

- Solo keeps working from `file://` with no server; the leaderboard is an
  extra view, like multiplayer.
- The server stays authoritative: saved values are the server's own.
- PostgreSQL with Prisma, per `CLAUDE.md`. New server dependencies:
  `prisma` and `@prisma/client`.
- The database is hosted on Neon's free plan (1 GB per project, no time
  limit), in the Singapore region if Neon offers it, otherwise the closest
  region to the Render server.
- New env var `DATABASE_URL`. It is a secret, set only in Render's
  dashboard (`sync: false` in `render.yaml`) and never committed. It is
  listed in `server/.env.example` with a placeholder value only.
- Tests and CI must use their own throwaway PostgreSQL (for example a CI
  service container) or an in-memory fake, never the Neon database. No
  database secret may be stored in GitHub; no scheduled job outside the
  server touches the database (RESULTS-072).
- The server must still start and run races when `DATABASE_URL` is unset or
  the database is unreachable (RESULTS-065), so local development and the
  existing tests work without a database.
- New `localStorage` keys: `typing:name`, `typing:playerToken` (both
  validated on load, SOLO-021).
- Client IPs stay in server memory only (RESULTS-037).
- The player token travels only in socket payloads and a request header,
  over HTTPS on the live site; never in a URL.
- No build step, npm dependency or CDN on the client.
- WCAG 2.2 AA; 360px wide.
- `docs/PROTOCOL.md` must document the name and token on `room:create` and
  `room:join`, the names in `RoomSnapshot` and `race:end`, the `BAD_NAME`
  and `BAD_TOKEN` errors, the save status sent after a race, and
  `GET /leaderboard` with its token header and response shape.

## 6. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Build M4 before M3 anti-cheat, and what protects the leaderboard meanwhile? | Build M4 now. A race is ranked only if its racers come from at least 2 client IPs, checked in memory only; results over 250 WPM are never ranked. The results screen says in plain words why a result isn't ranked. Shared-network and human-speed-bot gaps are listed in Non-goals, pointing to M3. | Stops the easy cheats (two tabs, absurd speeds) without waiting for M3, and stores no IPs. |
| 2 | How is a player recognised across races? | An anonymous browser token: 128 bits from `crypto.getRandomValues`, kept in `typing:playerToken`. The server stores only its SHA-256 hash. Without `localStorage`, solo still works and multiplayer uses a token for that page load. | No sign-up and no personal data, and still one leaderboard entry per player. |
| 3 | Name rules, moderation, and do guests rank? | 1–16 characters after trimming and collapsing spaces; A–Z, a–z, 0–9, spaces, `-`, `_`. A case-insensitive blocklist matched on whole words and runs of words joined without separators. `Guest…` is reserved. The server enforces every rule. A blank name races as `Guest1234` and is never ranked. Non-English names are a possible future change. | Names are public, so they need basic moderation without refusing ordinary names; A–Z only keeps look-alike characters out of M4. |
| 4 | Do solo results appear on any leaderboard? | No. Multiplayer only. Verified solo results are a possible future spec. | Solo scores are computed in the browser and easy to fake. |
| 5 | Leaderboard size and period? | Top 20, all time. Ties broken by higher accuracy, then the earlier result. A viewer outside the top 20 sees their own rank and best. Results under 90% accuracy are never ranked. | Few visitors, so a weekly board would often be empty; 20 rows fit on a phone; the own-rank line still gives everyone a target. |
| 6 | Where does a player see their own past races? | Only in the post-race message, plus their best on the leaderboard. Personal race history from the server is a possible future spec. | Smallest scope; avoids a new token-authenticated history endpoint in M4. |
| 7 | Where is the database hosted? | Neon free plan (1 GB, no time limit), Singapore region if offered. `DATABASE_URL` is set only in Render's dashboard. Tests and CI use a throwaway Postgres or a fake, never Neon. | Free with no expiry, unlike Render's free Postgres; keeps production data out of tests. |
| 8 | How long are records kept? | 365 days, except each player's leaderboard best. The server runs the cleanup itself, at startup and at most every 24 hours; no cron service and no database secret in GitHub. `README.md` gets a short privacy note. | Keeps no data the site has no use for, without losing all-time entries or adding infrastructure. |
| 9 | May two players use the same display name? | Yes, in a room and on the leaderboard. Rooms show the slot number with the name; the leaderboard shows a 4-character tag from the token hash (`Sam #4f2a`) and highlights the viewer's own row. | No name registry to build, nothing to claim or lose; the tag makes copied names obvious. |

## 7. Acceptance checks

1. On the live site, set a name and race a second player on a different
   network (for example a phone on mobile data) to the end. The results
   screen says the result is saved with a rank; the leaderboard shows the
   entry with a tag, highlighted and marked "(you)". (RESULTS-001,
   RESULTS-002, RESULTS-010, RESULTS-020, RESULTS-029, RESULTS-036,
   RESULTS-045 to RESULTS-049, RESULTS-060)
2. Race yourself in two tabs on one machine: both results say "Not ranked:
   all racers were on the same network", and the database holds no IP.
   (RESULTS-036, RESULTS-037, RESULTS-060)
3. Race with a blank name: you race as `Guest` plus 4 digits and are told
   guests aren't ranked. Try the names `Guest7`, `<b>`, a 17-character name
   and a spaced-out blocked word: each is refused with the right message,
   and the same names sent straight to the server get `BAD_NAME`. Two
   players named `Sam` can join the same room. (RESULTS-011 to
   RESULTS-021, RESULTS-040)
4. With a test database holding more than 20 ranked players, open the
   leaderboard as a player ranked below 20th: the "Your best" line shows
   the right rank. Open it in a fresh browser: "You're not on the
   leaderboard yet." The token appears in no request URL. (RESULTS-050,
   RESULTS-051)
5. Restart the server and open the leaderboard: the entry is still there.
   (RESULTS-069)
6. Point `DATABASE_URL` at a stopped database and finish a race: results
   appear on time, with "This result couldn't be saved." (RESULTS-065,
   RESULTS-070)
7. With the server asleep, open the leaderboard: the waking message
   appears, then the table. Open `index.html` from the file system: the
   view says it needs the live site. (RESULTS-067, RESULTS-068)
8. Block `localStorage` in the browser: solo works, and a race and the
   leaderboard still work. (RESULTS-027)
9. Use the name field and the leaderboard with only the keyboard and a
   screen reader at 360px wide, in both themes. (RESULTS-075 to
   RESULTS-079)
10. In a test database, add records dated 366 days ago, one of them a
    player's leaderboard best, and restart the server: the old records are
    gone, the best is still on the board. Read the README's privacy note.
    (RESULTS-071 to RESULTS-073)

## 8. Change log

| Date | Change | Requirements |
|---|---|---|
| 2026-12-10 | Spec created | RESULTS-001 to RESULTS-079 |
| 2026-12-10 | Before approval: a late save status shows "We couldn't confirm your result was saved" and is replaced by the real status if it arrives later. Spec approved | RESULTS-070 |
