# Game: the mogul ski descent on the Butte (`shared/bosses.ts`)

T1248: **the rule only**. Nothing of it is in the game yet: no button, camera, snow, ski pose or sound. Accepted spec: `docs/lieux/montmartre-spec.md` §6.3, §6.4, §6.6, §8 (commit `35c96244c`; the metro is dropped, the place is `butte`). Terrain: `docs/details-butte.md`.

## Rules in force

- **Place frame** (`REPERE`): u to the right, v towards the basilica, height 0 at the foot of the square, the same as the pack's relief grid. `versJeu` / `versLieu` convert. The run goes from `PISTE.depart` (v 140) down to `PISTE.arrivee` (v -16), between u 4 and 16.
- **Snow is a 1D profile plus moguls:** `altitudeNeige(u, v) = profil(v) + bosse(u, v)`, pure, no relief read. `PROFIL` is a list of [v, height] knots, straight in between. Snow above relief: 0.3 m on the street, 1 to 2 m on the slopes, up to 10.7 m at the lip on the great wall (v 96), 6 m over the horseshoe (v 0).
- **Profile choice:** covers the handrails of both flights (v 108..147), the great wall and its balustrade (v 96.5), the horseshoe (v 0.5). Jump 1 (lip v 129, 2.6 m drop onto a flat street v 128.5..119.4, landing kicker at v 118.8) clears the rue du Cardinal-Dubois; jump 2 (lip v 96) leaves the top of the great wall, the snow below being a landing ramp down to v 78. Three mogul fields (`CHAMPS`): 3.5 m, staggered 3 m columns, 0.45 m.
- **Stepping:** `stepDescente(d, entree, dt)` advances by fixed 1/120 s substeps (`dt` capped at 0.1 s): same inputs, same run at 30, 60 or 120 images per second. No randomness, no allocation.
- **Skiing:** the stick turns, turning brakes; nets at u 4 and 16 send the skier back. ABSORBER at each mogul crest: within 0.12 s perfect, 0.25 s correct, else shaken. A press with no crest in a field, or a second press while one is pending, stiffens the legs for 0.3 s (every press during it prolongs it): mashing does not pay. Imbalance 0..1; at 1: fall, roll and get up (2 s) on the spot, the clock runs.
- **Jumps:** hold ABSORBER through the last 6 m, release at the lip (detente: ±0.12 / ±0.25 s). In the air, a stick direction after neutral starts a figure (forward: écart, back: somersault, right: half turn, left: cross); unfinished at landing: fall. Landing on the flat (the street): no jump points, a heavy jolt.
- **Score /100** (`noter`): turns 60 (absorption 45, linked turns 15; going straight counts half), jumps 20 (10 each), speed 20 (full under 23 s, zero over 36 s), minus 8 per fall.
- **Record:** `obelisque.bosses.1` (`CLE_RECORD`), read back with `lireRecordBosses` (bounds checked). Board event `bosses`, floor `PLANCHER_BOSSES` = 17 s (85 % of the best perfect robot), replayed by the server (`reseau/classement.md`).

## Wiring it (next task)

- **One function for picture and ground.** The snow mesh takes its heights from `altitudeNeige(u, v)`, with a vertex row at **every knot of `PROFIL`** (the lip faces are steep: a 0.7 m grid would cut them) and a spacing of 0.5 m or less elsewhere, u from 4 to 16. During the descent, `d.z` is the skier's height (feet), in place frame: the body is drawn at `versJeu(d.u, d.v)`, height `d.z` above the foot of the square. `hauteurBosses(u, v, sol)` gives the thickness above a relief height `sol` (0 outside the run): side skirts are needed, the snow is metres above the ground at places.
- **No world collision for the skier.** The rule reads no solid: do not call `stepWalker` or `collideStatics` while it runs. Under or below the snow inside the run: the `zone-mur` solids at v 0.5 and 96.5 and the handrail `zone-barriere` solids at u 6.9 (v 129..141) and u 7.9 (v 108..119); they stay in place for walkers. Nets and straw bales at u 4 and 16 are to be drawn (and made solid for walkers if wanted).
- **Input** (`Entree`): `x` > 0 is the skier's right seen from behind (a front view inverts `x` before the call), `y` > 0 forward, `absorber` held. Set it each image, then `stepDescente(d, e, dt)`.
- **Read back:** `d.phase` (`course`, `air`, `chute`, `fini`), `d.cap`, `d.vitesse`, `d.desequilibre`, `d.figure`/`d.faite`, `d.tChute`, `d.evts` (bits of `EVT`, only for that call), `prochainSommet(d)` for a cue.
- **Board:** `shared/trace/trace.ts`: `debut` at S'ÉLANCER, `noter(r, d.t, x, y)` each image, `finir` when `phase` turns `fini`, then `jeu/records.ts` `noter('bosses', d.t, trace)`; write `JSON.stringify(noter(d))` under `CLE_RECORD` when the score beats the one kept. A board sheet needs `bosses` in `AFFICHEES` (`jeu/feuilles-plan.ts`) and its texts in the ten languages.
- **Replay at the finish** (spec §6.5): record the inputs and `dt` of each image and run the rule again.

## Limits

- Tuned with robots only, never played by a person: the run lasts 20.5 s (straight) to 33 s (nothing pressed), a perfect slalom 22 to 24 s. Speed here is not the spec's 7 to 11 m/s everywhere (bounds 3..14 m/s).
- Jump 2 flies 4 to 6 m: it leaves the wall top but does not cross the whole middle terrace.
- The skier's height over the moguls is not smoothed (the legs' absorption is for the pose).

## Files

- `bosses.ts` in `shared/` (T1248: snow, rule, score, local record).
- `client/test/bosses-robot.ts`: the robot skiers of the test.

## Checks

- `test/bosses.test.ts` (T1248, no browser): frame-rate independence, perfect and idle robots, mashing, random inputs, nets, timing windows, falls, figures, jumps, no allocation, snow over the real relief and solids of the `butte` pack, board floor and trace replay, stored record.
