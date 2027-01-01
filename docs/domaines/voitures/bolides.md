# Cars: race car, race motorbike, wheelie and stoppie, loops, Grand Prix cars (`cars-f1.ts`, `cars-moto.ts`, `shared/cabre.ts`, `shared/looping.ts`, `jeu/looping.ts`, `decor/looping.ts`)

The special vehicles and the loop-the-loop. The car model, drift and roll they share: `docs/domaines/voitures/conduite.md`. The Grand Prix itself, DRS rule and numbers: `docs/domaines/jeu/gp.md`. Snowmobile: `docs/domaines/jeu/noel.md`. Lamps at night: `docs/domaines/voitures/peinture.md`.

## Rules in force

- **Original vehicles:** the class and colours only, no logo, no brand, no name, not an exact replica.
- **Race car (T65; `cars-f1.ts`):** slot `F1_SLOT`, tuning `F1_CAR`, 200 km/h; `versant` 16. A helmeted driver (`docs/domaines/voitures/conducteur.md`); two small front-wing lamps at night only (T430).
- **Grand Prix (T734):** the 8 racers are single-seaters: the player takes `F1_SLOT`, the 7 AI traffic slots wear model 2 with their own colours for the race (the single-seater's instanced mesh holds 8 at least, `cars.ts`). They react 0.20 to 0.45 s after the green (T756, `REACTION`, `shared/gp.ts`). Online (B1133) all 8, mine included, take their seat's livery (`docs/domaines/jeu/gp.md`).
- **DRS (T759):** `F1_DRS` (`shared/drs.ts`) replaces `F1_CAR` while the flap is open, for all eight. The flap (`cars-f1.ts`) is part of the trim meshes and turns 34° about `VOLET_AXE` in the vertex shader (`VOLET_SOMMET`), driven by `Fleet.volet(i, k)` (0 closed, 1 open): no mesh, material or draw call more.
- **Race motorbike (`cars-moto.ts`; slot `MOTO_SLOT`, `MOTO_CAR`):** parked to the left of the race car (T433); 223 km/h, the best acceleration, weaker brakes than the race car. Narrow collision circles (`CarState.fin`, `rayonV`, `ecartV`, used by every body and car test instead of the constants), two wheels in line; the whole bike leans into the turn, up to 60°, from speed and steering (so also for another player's); it rests on its side stand when free. Same damage, bat and wreck rules as the cars, no windows; it loses no wheel as a wreck. It leaves one tyre mark.
- **Rider:** shown only while someone drives the bike, and kept while it smokes until it is wrecked (`docs/domaines/voitures/conducteur.md`). Four poses (tucked, upright under braking, hanging off left, right) blended on the processor in place (`Pilote.pose`: positions and normals of one small mesh, sent only when they change). The side stand is drawn only when nobody rides (`moto-bequille`, in place of the rider: one more draw call when the parked bike is on screen).
- **Livery (28 Dec, PR #275, asked by Paul, accepted by the owner).** Black bodywork, blue nose shield edged in white, blue winglets, fork guards, flashes and rims, thin lime lines, orange number 20 edged in white on the flanks, nose, tail and the rider's back. It evokes a real rider, allowed, name included (owner, 28 Dec), **only by its line in `docs/personnes-autorisees.md`, which only the owner changes; nothing beyond that line** (no face, voice, logo, brand or sponsor). If the line is withdrawn, the original livery of T170 comes back (emerald and gold, ivory 75). Colours and the two digits only: same panels, meshes and poses.
- **Body panels (`Nappe`):** smooth surfaces stretched over a grid of points with sharp edges between them (nose with an air intake, flank, belly, tank, tail, screen); the livery and numbers are laid on that skin.
- **Camera:** closer and lower than for a car (5.16 m / 2.44 m, unchanged by T160 and T1260, which moved the car's to 6.3 m / 2.6 m; `cadreAuto` in `src/tuning.ts`), tilting slightly with the bike.
- **Wheelie and stoppie (`shared/cabre.ts`):** the simulation stays flat, the pitch is one angle. Throttle above 0.7 from a standstill lifts the front wheel up to 40°, higher with more throttle; it comes down by itself before 137 km/h, or as soon as the throttle closes, and does not come back while already rolling. Handbrake taken in a straight line above 22 km/h acts as the front brake (15 m/s²): the rear lifts up to 38°, then drops when the button is released or the bike slows; it never reverses. Taken in a turn, or if the rider steers hard meanwhile, it is the drift. It never flips over and never costs damage; a hard landing thuds and shakes lightly. The bike pivots on the axle of the wheel on the ground (`Fleet.cabre`). Other players see it through `cp`, the field already used for the loop, with `cz` 0.
- **Looping (`shared/looping.ts`):** two steel loops in a row, 16 m high and 26 m apart, joined by a flat plate, on the former outer east roadway, taken in both directions. The simulation is flat: inside, the car follows the track from one number, the angle travelled in loop `n` (then the distance on the flat); only momentum counts (no engine, brake or steering). Minimum entry speed √(5·g·R), 71 km/h (72 on the signs). Below about 45 km/h it stops on the way up and rolls back down unharmed; in between it leaves the track, falls and is a wreck at once (`obstacle` at 30 m/s: explosion, driver thrown out, who gets up). Momentum is conserved: whoever passes the first loop passes the second. Nobody leaves a car inside the loops. AI cars never enter.
- **Approach:** a corridor 24 m long brings an approaching car into line (`guide`): the gate is only 1.1 m either side. **Access without hitting anything (Paul, 23 Dec):** `surAcces` keeps the surveyed bollards off the whole width of the roadway (x 90.5 to 101.5, y −142 to 18; 24 bollards removed, accepted by the owner), with 60 m of clear run-up each way; `looping.test.ts` drives both routes and both run-ups against every prop and solid.
- **Loop camera and HUD:** the camera eases to a three-quarter view, slides from one loop to the next, then back; heading north it stands further aside for the first loop (the statue pavilion would hide it). The speed shown inside is the one along the track. A pill (`hudLooping`) says red or green on the approach, for every vehicle.
- **Snowmobile (25 Dec, Paul):** its track grips, so 50 km/h are enough (`LOOP_V_SCOOTER`; `Tour.g` is the gravity it feels, scaled so that this speed just holds); it is drawn on the loop with its rider (`vueS`, `jeu/noel.ts`).
- **A car in the loop** is overhead (`CarState.z`, `docs/domaines/voitures/contacts.md`), stays dark at night, and its baked shade fades with height (`docs/domaines/voitures/ombres.md`).
- **Front wheels drawn (T1314, `client/src/braquage.ts`; owner, 1 Jan):** one law for every car, `braquageVu(model, steer)`: starts at `gain` times the simulated steer and levels off under `max`, smoothed in `fleet.commit` (`BRAQUE_LISSE`). Display only. Race car 2.4 and 0.40 rad: the tyre meets a suspension arm at 0.45. Ordinary cars 1.25 and 0.48 rad, motorbike 1.2 and 0.30.
- **Motorbike steering:** fork, front mudguard, front calipers, bars and the rider's hands and forearms carry `PIECE_DIRECTION` in `aPiece` and turn in the vertex shader about the fork line (`FOURCHE`), like the separate wheel. A new part that steers is built between `direction(true)` and `direction(false)`. The angle travels as the fraction of `aVitre.x`, whose integer stays the windscreen state: never compare it without rounding or a threshold at .5.

## Limits

- The double loop, race motorbike, wheelie, T170/PR #275 livery and the snowmobile on the loop were never verified on a real device.
- The motorbike's side stand costs one draw call while the parked bike is on screen; 20 triangles more per drawn number than the old 75.
- The motorbike's cast shadow keeps the fork and bars straight (the shadow pass does not run the steering shader); its lean still follows the simulated steer.

## Files

- `cars-f1.ts` (the race car, T65)
- `cars-moto.ts` (the race motorbike, its rider and the rider's poses), `cabre.ts` (`shared/`: wheelie, stoppie)
- `shared/looping.ts` (loop rules, place, solid parts), `jeu/looping.ts` (entering, leaving, crash, camera), `decor/looping.ts` (its mesh)
- `braquage.ts` (drawn steering angle, its bounds and its shader, T1314)

## Checks

One line per test; what each proves in full: `histoire/bolides.md`, "Checks".

- `node test/f1.mjs` (race car sheets and performance)
- `node test/moto.mjs` (real touch buttons: wheelie from a standstill, comes down alone, stoppie, released, held to a stop without reversing, no jump of the angle, turn, side stand; pictures `qa/moto-*.jpg`; 9 checks), `cabre.test.ts` in vitest (thresholds, dosing, no wheelie while rolling, drift kept in turns) and `moto-livree.test.ts` in vitest (T170) …
- `node test/looping.mjs` (motorbike driven; both loops passed both ways above the minimum speed, crash below, roll-back at walking pace, no exit inside; pictures `qa/looping-*.jpg`; 12 checks) and `looping.test.ts` in vitest (threshold for the three tunings, both ways, continuous path, approach tolerance, free place, narrow bike)

History, measurements and replaced versions: `histoire/bolides.md` (search it, do not read it whole).
- `braquage-t1314.test.ts`: F1 angle at speed, bounds taken from the geometry, smoothing, rivals, motorbike fork with its wheel, same angle across every detail level.
