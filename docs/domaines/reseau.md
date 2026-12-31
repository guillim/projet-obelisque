# Domain: network and server

**How to read this domain (T1134).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/reseau/histoire/<topic>.md` holds the measurements, trials and replaced versions, moved as they were: never read whole, searched (`grep -n T180 docs/domaines/reseau/histoire/*.md`). Hosting, redeploys and what only the owner can do: `livraison.md`. Places: `zones.md`. Gestures and the race as played: `jeu.md`. Cars and crashes as simulated: `voitures.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes or one that this file does not name. How the split was made: `docs/domaines/METHODE.md`, plan `tools/docs/plan-reseau.txt`.

## What is in the game

Each phone simulates its own player; a small `ws` server relays snapshots 15 times a second and owns the shared state (cars, AI traffic, tag, hug, damage, knocked props, balloons). One square of 48 players, no host. The snapshot is a compact binary frame, far players are sent less often and others' gestures are packed in a few bytes. The page finds its server by its own address, waits for a sleeping server, survives a cut and gets its place back with a token. The server also keeps a leaderboard in Postgres (best three times per event, solo included, each time replayed from its trace; reserved pseudos), an anonymous daily player counter, and the rooms of the online Grand Prix. It runs on a free plan, is redeployed by hand, and was never tried between real phones (T10).

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `server/index.ts`, `shared/proto.ts`, `jeu/reseau.ts`; a new message or field, what an action sends, `PROTO`, the room of 48, spawns, `multi` | `docs/domaines/reseau/relais.md` |
| `net.ts`, `server/prises.ts`, `garde.ts`, `page.ts`, `controle.mjs`; where the server is, joining, cuts, token, origin, caps, rate, traffic guard, the live check | `docs/domaines/reseau/lien.md` |
| `shared/instantane.ts`, `shared/diffusion.ts`, `server/diffusion.ts`, `bots.mjs`; the binary frame, who is sent how often, packed gestures, bytes and budgets | `docs/domaines/reseau/debit.md` |
| `ZONES_PROTO`, `BORNE_M`, `admettre`, the recall of cars; a new place online, a place further than the bound | `docs/domaines/reseau/lieux.md` |
| `server/leaderboard.ts`, `base.ts`, `schema.ts`, `stats.ts`, `stats-page.ts`, `shared/records.ts`, `shared/trace/`, `jeu/envois.ts`, `records.ts`, `fiche-pseudo.ts`; times, traces, pseudos, a new event, the player counter | `docs/domaines/reseau/classement.md` |
| `server/gp.ts`, `shared/gp-salon.ts`, `gp-enligne.ts`, `jeu/gp-record.ts`; rooms and races online, the best lap and its replay | `docs/domaines/reseau/gp.md` |

## Rules in force for the whole domain

- **Client-authoritative, tiny relay.** The server only sanity-checks movement and owns shared state; it simulates no player. Fine for friends, not cheat-proof: say so, do not pretend otherwise.
- **The server is redeployed by hand, so the published page is newer than it for an unknown time.** Every change must work with an older server and an older page: a new field or message is optional and ignored by an old peer, announced by a flag (`c`, `r`, `g` in `hello`; `z`, `gp`, `ev` from the server). `PROTO` (still 1) is raised only when two ages would misbehave (`docs/domaines/reseau/relais.md`).
- **Same rules for everyone:** the server validates with the same deterministic code of `shared/` that the phones run (`lireGrimpe`, damage, reach); never a second copy of a rule in `server/`.
- **Every message a phone can send is bounded:** values clamped, a rate of its own (`cadence`), a refusal that corrects the phone. A distance bound on the wire is `BORNE_M`, never a number of its own.
- **Nothing about a player is logged or stored:** no IP address, account or identifier in the log or the base, not even hashed; tokens and secrets are never relayed.
- **The repository is public:** no key, connection string or account identifier here; they live in the host's settings (`docs/domaines/livraison/serveur.md`).
- **Bytes are a budget:** 5 GB out a month on the free plan and no compression through the host's proxy; anything sent without end goes in the compact frame, and its cost is measured with `server/bots.mjs` (`docs/domaines/reseau/debit.md`).
- **The base never holds the game:** `/health`, the relay and play never wait for it; tables only in `server/schema.ts`, with the owner's approval.
- **A move of more than 6 m in one step during a race or a lap calls `sauter`**, or the run is refused by the replay.
- **No player is host;** what must be the same on every phone travels in the snapshot or in a message relayed to all, and what is local (pedestrians, crowds, stances, other worlds) is said to be local.
- **`multi` before any deployment**, and it is a rendering test: only after the owner's yes. Never kill `server.mjs` processes globally.

## Traps (symptom: rule)

- A check of the live server from an agent's container shows no compression and no per-address cap: its proxy rewrites both; use the GitHub workflow (`lien.md`).
- A new place opens online and its players are brought back to the square: the server was built before it and `ZONES_PROTO` was not raised (`lieux.md`).
- A new event's times are dropped by the live server: it is missing from `RECENTES` (`classement.md`).
- Furniture knocked on one phone and another object on the other: `makeProps()` changed its order (`relais.md`).
- A frozen car grading a crash with a speed it no longer has: `ST_FRAIS_MS` (`relais.md`).
- A far player who jumps when he comes near: a rate switch without `PREAVIS` or margin (`debit.md`).
- 49 asked of `LIMITE_JOUEURS`: it can only lower the cap (`lien.md`).

## Known limits

- Never tried between real phones (T10); every figure comes from bots or simulated networks on the build machine, without TLS, not from Render.
- Not cheat-proof: a modified game, a forged origin or a carefully forged trace passes.
- The server knows neither the gesture lock nor parked cars nor other worlds; a late joiner misses what is in progress.
- Rules replaced by later ones are only in the history files (several rooms of 12, the 1,200 m bound of `lireGrimpe` and the 2,500 m of `BORNE_M`, the board rebuilt by the phones, `permessage-deflate` as the size saver, the 0.45 s race silence, the 171 m lap excess, the list of `ZONES_PROTO` levels up to 20).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/reseau/*.md`); `node test/docs.mjs` reads them all.

## Checks

Each topic file lists its tests under "Checks". For any change: `npm run types`, the vitest files named for the files touched (most run Node clients against the real server, no browser), `node test/docs.mjs`. `multi` and the other browser steps only after the owner's yes.
