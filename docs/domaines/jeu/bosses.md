# Game: the mogul ski descent on the Butte (`shared/bosses.ts`)

Rule: T1248. In the game: T1253, in the hidden winter (`neige-butte.md`). Accepted spec: `docs/lieux/montmartre-spec.md` §6.3, §6.4, §6.6, §8 (commit `35c96244c`; the metro is dropped, the place is `butte`). Terrain: `docs/details-butte.md`.

## Rules in force

- **Place frame** (`REPERE`): u to the right, v towards the basilica, height 0 at the foot of the square, the same as the pack's relief grid. `versJeu` / `versLieu` convert. The run goes from `PISTE.depart` (v 140) down to `PISTE.arrivee` (v -16), between u 4 and 16.
- **Snow is a 1D profile plus moguls:** `altitudeNeige(u, v) = profil(v) + bosse(u, v)`, pure, no relief read. `PROFIL` is a list of [v, height] knots, straight in between. Snow above relief: 0.3 m on the street, 1 to 2 m on the slopes, up to 10.7 m at the lip on the great wall (v 96), 6 m over the horseshoe (v 0).
- **Profile choice:** covers the handrails of both flights (v 108..147), the great wall and its balustrade (v 96.5), the horseshoe (v 0.5). Jump 1 (lip v 129, 2.6 m drop onto a flat street v 128.5..119.4, landing kicker at v 118.8) clears the rue du Cardinal-Dubois; jump 2 (lip v 96) leaves the top of the great wall, the snow below being a landing ramp down to v 78. Three mogul fields (`CHAMPS`): 3.5 m, staggered 3 m columns, 0.45 m.
- **Stepping:** `stepDescente(d, entree, dt)` advances by fixed 1/120 s substeps (`dt` capped at 0.1 s): same inputs, same run at 30, 60 or 120 images per second. No randomness, no allocation.
- **Skiing:** the stick turns, turning brakes; nets at u 4 and 16 send the skier back. ABSORBER at each mogul crest: within 0.12 s perfect, 0.25 s correct, else shaken. A press with no crest in a field, or a second press while one is pending, stiffens the legs for 0.3 s (every press during it prolongs it): mashing does not pay. Imbalance 0..1; at 1: fall, roll and get up (2 s) on the spot, the clock runs.
- **Jumps:** hold ABSORBER through the last 6 m, release at the lip (detente: ±0.12 / ±0.25 s). In the air, a stick direction after neutral starts a figure (forward: écart, back: somersault, right: half turn, left: cross); unfinished at landing: fall. Landing on the flat (the street): no jump points, a heavy jolt.
- **Score /100** (`noter`): turns 60 (absorption 45, linked turns 15; going straight counts half), jumps 20 (10 each), speed 20 (full under 23 s, zero over 36 s), minus 8 per fall.
- **Record:** `obelisque.bosses.1` (`CLE_RECORD`), read back with `lireRecordBosses` (bounds checked). Board event `bosses`, floor `PLANCHER_BOSSES` = 17 s (85 % of the best perfect robot), replayed by the server (`reseau/classement.md`).

## In the game (T1253)

- **Gate** (`PORTILLON` in `jeu/descente.ts`, above the mantle), skis on the shoulder: the shared use button reads CHAUSSER (1.2 s, still tackleable: a hold or a knock cancels), then S'ÉLANCER. The skier glides 0.9 s to the start while the camera stays 1.5 s low in front, then goes back behind (0.6 s).
- **Run:** stick, ABSORBER (place and size of POUSSER, or the space key), PARFAIT / BIEN, clock and imbalance gauge. No walker collision: the walker is carried and locked (`setVerrou`, `setAbri` from S'ÉLANCER). Pose: knees, poles, four figures, fall and get up (`personnages/skieur.ts`), feet on `altitudeNeige`; skis follow heading and slope, the feet in the air and in a fall.
- **Cameras:** behind, a little higher than on foot; higher and closer while waiting at the gate (the terrace balustrade behind). VUE looks back at the basilica, the stick stays screen relative. At the line, 5 s of slow motion of the last jump (inputs replayed), camera `RALENTI` above the retaining wall so the whole basilica shows; a tap skips it.
- **Note:** the common card (`cartes-resultat.md`): time against the board, score /100 in the seal, my best time in `obelisque.bosses.temps`; the board time is sent only on leaving that screen (the pseudo prompt would cover the slow motion). REJOUER: gate, skis on, police removed. QUITTER: foot of the run, `arreterNeige()`, summer back.
- **Arrest at the gate** (ground or standing): the run is dropped (`policeTient()`), no ski button shows or acts until control is back; fine, then free at the foot of the hill.
- **Police** (`comportements/police.md`): they stop and one claps at S'ÉLANCER (`demarrerPolice(skiLance)` in `actions/esquiver.ts`), not at CHAUSSER; `arreterPolice()` at REJOUER; an officer holding the player keeps his lock.
- **Exits:** teleport, map, other mode, snow removed: the run is dropped where the walker is. Page hidden: walker back at the gate or the foot, summer at once.
- **Sounds** (`audio-ski.ts`): glide, edges, landing, made in code.
- **Remote players** are in summer (the winter is local): they see my walker slide along the ground of the square, without skis or ski pose. `PROTO` unchanged. An older server ignores the `bosses` event.
- **Cost:** skis and poles are one mesh, 1 draw call, 144 triangles, built in the snow fade. Page 5,115.4 → 5,143.2 kB (gzip 2,574.3 → 2,584.7), against the police branch alone.

## Limits

- Tuned with robots only, never played by a person: the run lasts 20.5 s (straight) to 33 s (nothing pressed), a perfect slalom 22 to 24 s. Speed here is not the spec's 7 to 11 m/s everywhere (bounds 3..14 m/s).
- The climb to the gate was not walked in the probe (teleport). Frame time not measured, sounds not heard, no phone, nobody has played it, no second player watched.
- At the gate the police see the player only from some sides (gate and balustrade block sight).
- Jump 2 flies 4 to 6 m: it leaves the wall top but does not cross the whole middle terrace.
- The skier's height over the moguls is not smoothed (the legs' absorption is for the pose).

## Files

- `bosses.ts` in `shared/` (T1248: snow, rule, score, local record).
- `client/src/jeu/`: `descente.ts` (steps, pure), `descente-vue.ts` (buttons, camera, note, record, exits), `actions/descente.ts` (registration).
- `skieur.ts` (pose, in `client/src/personnages/`), `audio-ski.ts` (sounds).
- `client/test/bosses-robot.ts`: the robot skiers of the test.

## Checks

- `test/descente-vue.test.ts`: a real standing arrest at the gate, real buttons (fake page and game).
- `test/descente.test.ts` (T1253, no browser): steps, start, run to the note, replay, leaving at any step, knock at the gate.
- `test/bosses.test.ts` (T1248, no browser): frame-rate independence, perfect and idle robots, mashing, random inputs, nets, timing windows, falls, figures, jumps, no allocation, snow over the real relief and solids of the `butte` pack, board floor and trace replay, stored record.
