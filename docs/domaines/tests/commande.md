# Tests: the check command (`client/test/check.mjs`, `impact.mjs`, `port.mjs`, `lieu/`)

What `npm run check` runs, its options, its ports and the short loops of a place or a shop front. When to run what, and who may: `docs/regles/verifications.md` (§7). Writing a vitest test, lots and what GitHub runs: `docs/domaines/tests/vitest.md`. Browser scripts: `docs/domaines/tests/navigateur.md`.

## Rules in force

- **Default (owner, 27 Dec): tsc, `docs.mjs` and the tests of what changed.** The whole vitest runs on GitHub only; `--fast` stays to reproduce a failure. Every step that opens a browser is a rendering test and waits for the owner's yes (`CLAUDE.md` §7), except the mini-measurement of a big visual overhaul (`performance.md`, "Measuring frame time").
- **One command, a short summary** with each step's time; logs in `qa/.logs/`. From `client/`: `MULTI_PORT=<free port> npm run check`.
- **Two tiers (T61, T63).** Plain `npm run check` is the fast tier: `base`, `tsc`, `vitest`, `build`, `server`, `chaud`, `regression`, `docs` (`chaud` and `regression` open a browser). `--profond`: every step of `check.mjs` but `multi`. `--impact[=<ref>]` (default `origin/main`): the fast tier plus the deep steps the changed files need, from the map of `impact.mjs`; a rendering file, or any file without a rule, pulls the whole deep tier; docs and captures pull nothing. `--fast`: `base`, `tsc`, `vitest`, `build`, `docs`, no browser. `--only=a,b`, `--skip=a,b`; `--vues` writes the warm bench's captures; `--seq=<name>` for `anim`.
- **`multi` is outside normal merges (T86, owner, 23 Dec):** `--profond` leaves it out, `--impact` runs it only when `server/`, `shared/proto.ts`, `shared/instantane.ts`, `client/src/net.ts`, `client/src/jeu/reseau.ts` or `multi.mjs` changed (`MULTI` in `impact.mjs`), `--only=multi` runs it; a run that leaves it out prints one line saying so. The list stays narrow on purpose: the `shared/` action modules, the client code that sends actions and the shared harness (`navigateur.mjs`, `port.mjs`) do not pull it. It must pass before a deployment (T9).
- **`--paquet` (T74):** runs the action steps of `AVEC_PAQUET` (`impact.mjs`: `calin`, `ballon`, `t43`, `punch`, `kick`, `takedown`, `npc`, `t44`, `multi`) with the near-people pack, player included, through `avec-paquet.mjs` (preloaded with `node --import`; it serves the built folder over http, adds `?hd=1` to the `#test` page, waits for the 5 models and fails if the pack is absent). `--impact` turns it on when `client/src/personnages/`, `tools/humans/proches/` or the `p*` pack files changed (`--paquet=0` to skip); the fast tier never uses it; a plain `--profond` runs these steps with the built-in people. One script alone: `node --import ./test/avec-paquet.mjs test/punch.mjs`.
- **Order (T57).** `tsc`, `vitest`, `build` and `server` first (a red `tsc` or `build` stops the run unless `--keepGoing`); then the steps that time nothing in parallel, longest first (`--jobs=N`; default from cores and memory, 4 at most; `--jobs=1` one after another); last the `timed` steps (`env`, `anim`, `nuit`, `hd`, `demarrage`, `perf`, `charge`) one at a time, nothing else of the run alongside.
- **The measurement lock** `/tmp/obelisque-mesure.lock` is held by each timed step only while it runs: never wrap the whole check in `flock`; a lone `ab.mjs` or `perf.mjs` runs under `flock /tmp/obelisque-mesure.lock`. `--lockWait=<min>` bounds the wait (default 45); a timed-out step is killed with its whole process group.
- **`--resume`** reruns only the failed or unrun steps of the last run (state in `qa/.logs/etat.json`); refused if the commit, the diff or the untracked files changed.
- **Ports.** `MULTI_PORT` (default 2599) is given by the brief; `HD_PORT` defaults to `MULTI_PORT + 100`, `PROCHES_PORT` to `+ 200`, `T83_PORT` to `+ 300`. The servers of `batte-personnes`, `ausol`, `epave-serveur` and `casse-serveur` take `MULTI_PORT` + 10000, 11000, 12000 and 13000 (`portEssai` and `DECALAGES` of `port.mjs`; their own variable wins; without `MULTI_PORT`: 2595, 2596, 2597, 2598) (B206, B89). A server started by a test goes through `port.mjs` (B155): a taken port is an error, never a silent join of another session's server.
- **One user of `server/dist` at a time when it is mutated (B132, T243).** `mutants-monde.mjs` reserves it (`verrou-dist.mjs`), refuses while `relais` or a server script of the same tree runs, they refuse while it runs, and it rebuilds the intact server in a `finally`. `multi.mjs` stops its server in a `finally`. Never kill `server.mjs` processes globally: only one you started, by its PID.
- **Types (T1027).** `npm run types` is `tsc --noEmit --incremental`, its state in `qa/.logs/tsc.tsbuildinfo` (outside Git, one per worktree); the `tsc` step uses it. To start over, delete that file. `npm run build` and GitHub (no state file) stay full checks.
- **A place: `npm run check -- --lieu <nom> [<nom>…]`** (T364; several names since T506, `lieu/noms.mjs`): its control, the zone tests, tsc, docs and the database guard, under a minute, no browser. The filter `<nom>.` also takes the tests named after the place (for `louvre` and `carrousel` their basins, `t1084-`, `b1091-`: kept, moving an edge there can trap a player). Without the server's packages it stops at once and gives the command (`npm ci --prefix ../server`, T1041). Use: `docs/lieux/controle.md`.
- **One shop front: `npm run check -- --devanture <lieu> [--images --net --vue x,y,cap …] [--seul]`** (T1041): `lieu.mjs`, `docs.mjs` and the district's tests only (`t553` shops and names, `t425` camera, the files that name one of the place's street numbers); no tsc, no zone tests, no server packages. The rule is in `lieu/devanture.mjs`: in those files it leaves out only the tests named after ANOTHER place, so a new or oddly named test runs by itself. It prints the files left for the assembly and the numbers that have no test of their own.
- **A shop builder's tools.** `npm run apercu -- <place> <number file>` (T1040; `apercu.mjs`, `apercu/`, `tools/lieux/apercu.py`) draws one shop front on the built pack without building the place and prints its weight and the `t553` rules for that number; nothing of it enters the page or the pack. `npm run arbre -- <place>` (T1043, `arbre.mjs`) makes a fresh worktree ready (installs, survey copied from a sibling worktree, else downloaded); `lieu.py <place> --essai` then `lieu.py --remettre` (`tools/lieux/commun/essai.py`) builds and undoes it. Use and limits: `docs/lieux/devantures.md`.
- **A join of two places: `npm run raccord -- <parent> <child>`** (T720b; `raccord.mjs`, logic in `lieu/passage.mjs`), one line per check, no browser without `--images`. Use it instead of writing join scripts: `docs/lieux/controle.md`, "Raccord".

## Limits

- `multi` left out: a change to actions, pedestrians or cars can break multiplayer unnoticed until the next `multi` run (accepted risk, T86).
- A run killed by a signal (Ctrl-C) rebuilds nothing (`npm run build` in `server/`); the `server` step of `check.mjs` and a manual `node server/dist/server.mjs` do not look at the reservation of `server/dist`.
- Two `MULTI_PORT` exactly 1000, 2000 or 3000 apart can still share a port, which then fails clearly.
- `--impact` reads a hand-kept map (`impact.mjs`); the incremental `tsc` gains nothing when a widely shared file changes.
- Durations quoted in the history (fast tier 5 to 6½ min, `--lieu` 46 s, `--devanture` 37 s) were measured on a 4-core container and are not budgets.

## Files

- `client/test/` — `check.mjs` (`npm run check`: fast tier, `--profond` every step but `multi`, `--impact` by changed paths, logs in `qa/.logs/`)
- `client/test/` — `impact.mjs` (T61: changed path → deep steps), `avec-paquet.mjs` (T74: preload that runs an action script with the near-people pack)
- `client/test/` — `port.mjs` (B155: a test server's port must be free; B206: ports from `MULTI_PORT`), `lieu/voile.mjs` and `t1027-voile.test.mjs` (T1027: the control sheets draw only what they photograph), `lieu/devanture.mjs` and `t748-planche-aveugle.test.mjs` (T1041: `--devanture`, failure messages), `verrou-dist.mjs` (B132: one user of `server/dist` at a time when it is mutated)
- `client/test/` — `lieu/noms.mjs` (T506: the places asked for, image options, missing server packages), `lieu.mjs` (the control of a place), `raccord.mjs` and `lieu/passage.mjs` (T720b), `arbre.mjs` (T1043), `apercu.mjs` and `apercu/` (T1040), `mutants-monde.mjs` (T62b).
- `client/package.json` (scripts `types`, `check`, `raccord`, `arbre`, `apercu`), `tools/lieux/apercu.py`, `tools/lieux/commun/essai.py`.

## Checks

- `impact.test.ts` (T86: which changes pull `multi`, the selection of deep steps).
- `t748-planche-aveugle.test.mjs` (T1041, T1043: the lists of `--devanture` against the complete one for every place; `arbre` and `--essai`/`--remettre` in temporary folders; the blind sheet's refusals and its decoy reserve).
- `t1040-apercu.test.mjs` (T1040: the preview's rules on small hand-made meshes, no Python, no browser).
- `t1027-voile.test.mjs` (T1027: the control sheets draw only what they photograph).
- `outils-essais.test.mjs` (T243, no browser: the ports from `MULTI_PORT` (B206), a test's server stopped on an error (B89), the reservation of `server/dist` (B132)).

History, measurements and replaced versions: `histoire/commande.md` (search it, do not read it whole).
