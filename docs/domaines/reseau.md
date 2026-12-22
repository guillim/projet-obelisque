# Domain: network and server

Read in full before editing the paths that the table of `CLAUDE.md` sends here. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## Decisions

**Client-authoritative networking with a tiny relay.** Each phone simulates its own player; a small `ws` server relays snapshots at 15 Hz, clients interpolate 130 ms behind. The server only sanity-checks movement and owns shared state: cars, AI traffic, tag game, hug, hit relay, knocked props. We deviated from the original plan (Colyseus) because free roam with at most 12 players does not need it, and this is simpler and cheaper to host. Fine for friends; it is not cheat-proof.
- What stays local to each phone (not relayed): concert spectators, crêpes and the crowd's reactions are local to each phone (not relayed).

## Files

- `server/` — `index.ts` (HTTP static + `ws` relay and checks), `bots.mjs` (load test).
- `shared/proto.ts` (constants, spawns, coins, message limits) and `jeu/reseau.ts` (remote players sampled, remote-held cars).
- `net.ts`

## Checks

- `MULTI_PORT=<free port> node test/multi.mjs` with a timeout (port defaults to 2599; builders in parallel worktrees each pick their own): 66 checks expected (T57: +1, Chloé's placement seen by all three phones before the hug) (all phones join through the start screen; the punch and kick variants are relayed) (with the ground takedown between players, its hold relayed and a refused takedown cancelled on the attacker's phone). The test starts and stops its own server; never kill `server.mjs` processes globally (other worktrees run theirs), only one you started yourself, by its PID.
- In vitest: `relais.test.mjs` and `relais-prise.test.ts` run Node clients against the real server (see `tests.md`).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `demarrage`, `emote`, `accueil` (joining, no-server message), and `server` (build).
