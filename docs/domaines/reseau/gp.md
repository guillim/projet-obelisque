# Network: the Grand Prix online and its best lap (`server/gp.ts`, `shared/gp-salon.ts`, `shared/gp-enligne.ts`, `jeu/gp-record.ts`)

Rooms and races between phones, and the lap sent to the board. The race itself: `docs/domaines/jeu/gp.md`. The board, traces and names: `docs/domaines/reseau/classement.md`.

## Rules in force

- **`PROTO` stays 1 (T764):** `welcome` carries `gp`, and a page that does not read it races solo. The server must be redeployed by hand before a change here is live.
- **The server is a relay, it simulates nothing.** It holds the rooms, seats (`SIEGES` 8), the instant of the green light, who drives the AI, the arrivals. JSON `gp` messages for the room (documented at the top of `shared/gp-salon.ts`); binary frames of 17 bytes a car (`OCTETS`) at 15 Hz, to the racers only. Checked: a car goes only to whoever drives it, bounds, rate, no finish before 150 s (`TEMPS_MIN_S`), contacts bounded to 15 m/s.
- **Others' cars are shown at the present**, not late like on the square (at 80 m/s the delay is 8 m): dead reckoning on the server's clock (best round trip of 8), error absorbed over 0.15 s. Silent for 0.6 s (`SILENCE_S`): driven here by the AI; a human silent for 3 s (`ABSENT_S`) is hidden; AI driver silent for 1.5 s (`RELEVE_MS`): another phone takes over.
- **Server gone for good mid-race:** the race ends solo, every opponent driven by the phone.
- **Nobody is left in a dead room (B1144).** A player dropped for 8 s of silence (`SALON_MUET_MS`) with the socket open is told (an empty `salon`) and the page asks to enter again. Quitter or COURIR SEUL during a cut is kept and said at the return (`revient`, then `sort`), before anything else.
- **An idle first player (B1144):** with 2 or more waiting, 45 s without a gesture (`MAIN_MS`; launch or a tap, `la`) sends the first to the back; `salon` carries `r`, the time left. A page whose socket is up and that waits in the room is never expelled as `absent`.
- **Bounds (B1144):** `entre` 4 a second, `revient` 4, `la` 2; a `choc` between cars more than 80 m apart (`CHOC_M`) is dropped; a finish needs `TOURS` x length metres driven on the server's line of that car, 500 m of play (`FIN_M`).
- **Best lap (T765; `jeu/gp-record.ts`).** One more event of the same board, solo and online alike: every lap of the race, the standing-start one included, is timed, traced and proposed. No table change. Lap time = seconds driven on this phone.
- **Name and floor come from the track (`shared/records.ts`):** `gp-<length>-<sum of half widths / 10>`, so changing the track's length or width opens a new empty board by itself. A change that keeps both sums (a moved corner) keeps the name: rename it there or cancel the rows. Floor: the shortest path at the DRS top speed plus 5 %, not from anyone's laps.
- **Replay (`tourGp`, `shared/trace/verif.ts`).** Starts on the line or in the grid behind it, ends on the line, follows `PISTE` in 8 m steps, centre never more than 1.2 m plus the edge beyond the half width (`HORS_M`), one turn exactly in the race's direction, no marked jump, no hole of more than 1.2 s (`TROU_S`), 1.15 times the DRS top speed at most (`V_GP`).
- **What the car can do (B1144, B1141; `impossible`),** on chords of 0.4 s or more: sideways at most 1.5 × grip × slide start (`LATERAL`), and a bounded distance per lap above 1.02 times the top speed without DRS (`EXCES_M`, derived from `ASPI` and `F1_DRS`, never a hand-written figure).
- **The pseudo card never opens while driving:** the time is queued, the card comes on leaving only, never on the results nor on « Recommencer ».

## Limits

- Not checked, still forgeable: a modified game; a written trace inside the bounds (a constant 57 m/s on the centre line passes); barriers within the margin, DRS rules, collisions; a slowed game.
- The HUD's best follows the server's clock, which jumps after a freeze, so it can differ from the lap time sent.
- Old server: no `r`, no countdown, no `la`, and it would refuse the lap event (the page waits, `RECENTES`); old page: ignores `r`, can only lose the lead.
- Measured on a simulated network only (median gap 0.58 m at 80 ms of round trip, 1.32 m at 250 ms); never raced between two real phones.

## Files

- In the page `jeu/gp-record.ts` (T765: the lap trace, the results board, the announcement).
- `server/gp.ts` (T764: rooms and races of the Grand Prix), with `gp-salon.ts` and `gp-enligne.ts` in `shared/`.

## Checks

One line per test; what each proves in full: `histoire/gp.md`, "Checks".

- `test/gp-salon.test.mjs`, `test/gp-enligne-banc.mjs`, `test/gp-page.test.mjs` (T764, no browser): the room against the real server (host leaving, eighth, ninth, order of arrival, cut and return, refusals); whole races between simulated phones over a late, irregular network (WebSocket: a loss is only a delay) and cuts, with the server's own code (same grid, clock, classification; takeover; contacts with a control) … Also: `net.ts`.
- `test/gp-salon-retour.test.mjs`, `test/gp-b1144.test.ts` (B1144, no browser): dropped room, leaving during a seen or unseen cut, the idle first player, repeated messages, far `choc`, finish without metres, old server; lap after a frozen game, forged traces refused, 8-car melee laps accepted. `gp-enligne-banc.mjs`: laps of a phone frozen twice, four racing, pass the replay.
- `test/gp-record.test.ts` (T765): three-lap races driven at the limit with the game's rules (both walls, zigzag, 1.6 times the racers' grip) all pass; reverse, shortcut, straight through the barriers, trimmed, sped up, teleported, off track and two laps at once are refused; the game's hook sends every lap. `leaderboard.test.mjs` holds the older-server case …

History, measurements and replaced versions: `histoire/gp.md` (search it, do not read it whole).
