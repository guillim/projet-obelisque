# Network: bytes on the wire (`shared/instantane.ts`, `shared/diffusion.ts`, `server/diffusion.ts`, `bots.mjs`)

The compact snapshot, who is sent how often, how others' gestures are packed, and the byte budget of the free plan. Guards and quotas: `docs/domaines/reseau/lien.md`. What each message means: `docs/domaines/reseau/relais.md`.

## Rules in force

- **Size comes from the message, not from compression (T162):** Render's proxy removes `permessage-deflate`. Budget: 5 GB out a month for the account, a daily stop at 400 MB.
- **Compact snapshot (T162, `shared/instantane.ts`).** The snapshot, the only message sent without end, is a binary frame: integers at the JSON's precision (`vx`, `vy` to 0.01 m/s), only what differs from the previous frame. A page asks with `c: 1` in `hello`; without it the server sends JSON as before, and an older server ignores `c`: no `PROTO` bump. A player's first frame, and the first after a return by token, is complete. Nothing sent to such a page is compressed (`compress: false`); other messages stay JSON text. `permessage-deflate` (window 4 KB, level 3) stays for pages that do not ask for the compact form.
- **Assault state (T1463):** its own binary frame, first byte 0x41 (`shared/assaut/trame.ts`): integers, differences, never compressed, but its own limits and faults: 16,384 bytes (`TRAME_AS_MAX`), 256 in a list (64 weapons on the ground), 400 events. A bad frame ends the match, not the link: the page leaves the room and asks for JSON at the next entry, until reload. Figures in `relais.md`.
- **A bad frame drops the link:** the page refuses a frame over 4 KB (`TRAME_MAX`), counts over 64 or any inconsistency, then rejoins asking for JSON until reload. No decompressor in the page, so no decompression bomb.
- **Far players sent less often (T180, `shared/diffusion.ts`, `server/diffusion.ts`).** `r: 1` in `hello` (with `c: 1`) gets frame 2: only the players sent this turn, plus those gone. Every turn for the 6 nearest (`PLEINS`), anyone within 5 m (`PRES`, the reach of every action), drivers, the tag, my takedown partner; else 7.5 Hz up to 30 m among the 16 nearest, 5 Hz up to 70 m, 3 Hz beyond (`PERIODES`). Up to 7 players nothing changes. A driver sees distances shortened by 2 s of his speed; ranks are redone one turn in 3 per page; **a row is written once per turn** for all the pages that got that player on that turn.
- **No switch without margin:** speeding up is immediate, slowing down needs 3 m or 2 ranks more (`MARGE_M`, `MARGE_RANG`); the server announces a slower rate 9 turns before applying it (`PREAVIS`); the page delays that player's interpolation to 130 ms or period + 70 ms (`retard`), moving the delay by at most 0.5 ms a ms up and 0.25 down (`RETARD_MONTE`, `RETARD_DESCEND`). Neither jump nor stop. Positions judged by the server (tag, hits) are unchanged.
- **Others' gestures cost a few bytes (T211; `relayer` in `server/index.ts`).** At once, in JSON, to whoever is concerned (the one hit and the one who hit; for a guard, the defended player and the target). To the others (`g: 1` in `hello`), at the end of their next frame 2: punch, kick, emote, `npc` and `grimpe` as one byte and zigzag integers, 64 per page and turn at most (`GESTES_MAX`; beyond: JSON). Nothing to a page that receives the actor at the longest period, **except what says who holds whom** (`npc` hug and takedown), which goes to all. A blow still comes back to its author. A frame whose gesture section cannot be read drops the link like any bad frame.
- **State is the same everywhere:** what a blow causes travels in the snapshot rows (fall, stagger); `hug`, `take`, `choke`, `npc` friendship, balloons, damage, tag and claims are relayed to everyone.
- **No `PROTO` bump for any of this:** an old page (no `c`, `r`, `g`) gets the same JSON as before, a new page gets JSON from an old server.
- **Measure with `server/bots.mjs`** (wire bytes a second per player, TCP without TLS, fresh server each run; 5th argument `json` for an older page; `GROUPE=1` within 8 m; `ACTES=1` or `coups` everyone acting). Runs differ by up to 40 % at rest on a loaded machine: a smaller difference is noise.

## Budgets (measured 24 Dec, bots, without TLS)

- One walking player: about 515 bytes a second compact (6,282 in JSON); 12: 1,365; 24: 1,681; 48 spread: 2,615, grouped 3,178.
- 48 grouped all acting: 1.15 times rest in the air, 1.32 with blows landing (aim 1.3).
- Hours in 5 GB, all connected: about 1,305 for 2, 85 for 12, 34 for 24, 11 for 48. Daily stop with 48: about 53 min at rest, 32 min fighting.
- Server at 48: 7.8 % of a core of the build machine, 75–79 MB; held to 0.1 core it keeps 14.8 snapshots a second, at 0.05 it stumbles (margin under 2).

## Limits

- An old page open during a redeploy draws only 13 other players if the square holds more, until reloaded.
- Not measured: `npc`, `grimpe` and `guard` at load, older pages, TLS and TCP/IP headers (whether Render counts them is unknown), Render's own processor.
- Drivers are sent to everyone at full rate. `guard` stays JSON, only filtered by distance.

## Files

- `server/` — `diffusion.ts` (T180: one frame per page).
- `server/` — `bots.mjs` (load test, bytes on the wire; 5th argument `json` for an older page; `ACTES=1` or `coups`: everyone acting).
- `instantane.ts` in `shared/` (the compact snapshot: written by the server, read by the page, T162).
- `diffusion.ts` in `shared/` (T180: who is sent how often, and the delay the page adds).

## Checks

One line per test; what each proves in full: `histoire/debit.md`, "Checks".

- `test/gestes.test.mjs` (T211, real server): packed gestures read back equal to the JSON, size limits, who gets JSON, frame or nothing, the far player still told who holds whom; a cap of 50 asked for still refuses the 49th; the author or the target of a takedown leaving in its middle; the partner no longer at full rate once it is over; a driver silent for too long loses his car. `test/etiquette.test.ts` …
- `test/diffusion.test.ts` (T180): thresholds without flicker, frames of 47 players read back value for value, `net.ts` replays a player through rate changes without jump or stop, 48 free spawn places, labels and detail for the nearest. `test/departs.test.mjs` (T180): the first player leaves (cut or closed) driving, being the tag, mid-hug or holding a balloon, then the second; two pages meet again after a restart.
- `test/instantane.test.mjs` (T162, part of `npx vitest run`): round trip of 500 frames, damaged and hostile frames, an old page and a new one on the same server see the same values tick by tick, a return starts with a complete frame, size under T156's compressed figures for 1 and 4 walking players. `lien-page.test.mjs`: the page places the other player from binary frames, and falls back to JSON after a bad one.

History, measurements and replaced versions: `histoire/debit.md` (search it, do not read it whole).
