# Network: places beyond the square (`ZONES_PROTO`, `BORNE_M`, `admettre`)

What the relay must know about the zones, and what to do when a place is added. The places themselves: `zones.md`. Redeploying the server: `docs/domaines/livraison/serveur.md`.

## Rules in force

- **`PROTO` stays 1 for places (T190).** A server that knows zones says so with `z: ZONES_PROTO` in `welcome`; without the field (`serveurSaitZones`, `shared/proto.ts`), or with a lower level, an online page keeps the exits it does not know closed and loads nothing (report: `serveur sans zones`). An older page ignores the field. Solo depends on no server.
- **The server knows only the places of the catalogue it was built from (T650, B925).** After new places reach `main`, redeploy it. `ZONES_PROTO` does not tell two builds of the same level apart: **a place added after a redeploy raises `ZONES_PROTO` again** (one comment line per level in `shared/proto.ts`, which holds the current number), or it opens online on a server that brings its players back to the square.
- **The relay keeps no zone state.** A position is accepted as sent on the square or inside the play area of any catalogue zone (`admettre`, `shared/zones.ts`; a car where a non-walking zone holds the point), otherwise brought back onto the square. Nothing changes in the snapshot format; the server and the protocol carry no mask of places, and the number of places has no limit (T710, one cell per place in `jeu/zones-mobiles.ts`).
- **A distance bound on the wire is `BORNE_M`, never a number of its own (T611, T650).** 3,500 m (`shared/zones.ts`): it clamps x and y everywhere the server reads a position and bounds a relayed `grimpe` (`lireGrimpe`, server and page). A place must end inside it; beyond: raise it, raise `ZONES_PROTO`, redeploy. Snapshot integers (cm, up to 1e9) do not bind.
- **Shared cars come home (T494).** A shared car left free in a zone goes back to its slot 60 s (`RAPPEL_MS`) after the last player left that zone's play area (`rappelerVoitures`); where a walking and a car zone overlap, the car zone counts; never while someone is in it, only if its slot is free. The recall ignores distance.
- **A new level is tested against a real server built with the place** (`t611.test.mjs`, `t650.test.mjs`, `t667.test.mjs` are the models): position and climb relayed there, and the level an older server lacks.

## Limits

- Places added since the last manual redeploy stay closed online; the owner decides the redeploy (`docs/domaines/livraison/serveur.md`).
- A player who opened a zone solo, stands in it and then joins an old server is not pulled back on his own phone, but that server relays him on the square's edge.
- An older page sees a player or car of a newer page far in the street, drawn where it is; it refuses a relayed climb beyond 1,200 m.
- A square car left far away stays there until its slot is reused (the server only recalls from zones).

## Files

No file of its own: `ZONES_PROTO` and `serveurSaitZones` are in `shared/proto.ts` (`docs/domaines/reseau/relais.md`), `BORNE_M` and `admettre` in `shared/zones.ts` (`zones.md`), `rappelerVoitures` in `server/index.ts`, `lireGrimpe` in `shared/escalade.ts`.

## Checks

One line per test; what each proves in full: `histoire/lieux.md`, "Checks".

- `test/t650.test.mjs` (T650, real server built with a trial place): player, climb, pedestrian and car at (1366, 2956) relayed as they are.
- `test/t667.test.mjs` (T667): position and climb relayed on the place de Clichy (-427, 2,050), and the level an older server lacks.
- `test/t611.test.mjs` (T611): position and climb relayed at x = -2,299, the bound, walkers' grid there. The number of places has no limit since T710: one cell per place in `jeu/zones-mobiles.ts` (a bit of an integer before, 31 at most); `test/t710-rangs.test.mjs`, a place at rank 33. The server and the protocol carry no mask of places.

History, measurements and replaced versions: `histoire/lieux.md` (search it, do not read it whole).
