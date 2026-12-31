# Domain: cars and traffic

**How to read this domain (T1132).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/voitures/histoire/<topic>.md` holds the trials, measurements and replaced versions, as they were written: never read by default, search it (`grep -rn <word> docs/domaines/voitures/histoire/`) when a topic file sends you there or to learn why a rule exists. Paint, glass, shadows and reflections: also `lumiere.md`. Recipe of this layout: `docs/domaines/METHODE.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. This file changes only for a rule that holds across topics or for a new topic. A topic file that nears 16,000 bytes sheds its story to its history file, or is split.

## What is in the game

On foot or by car, on the joystick alone plus a handbrake button: 8 shared vehicles (three original unbadged car models, an original single-seater race car, an original race motorbike that leans, wheelies and stoppies), 14 AI cars that come and go by the rue Royale, the bridge and the Champs-Élysées and brake for people, 10 parked cars on the square and more in the zones' streets; any of them can be taken. Drift, roll and burn-out, two loop-the-loops, slopes and jumps on the pyramids. A hit is graded by its speed: sparks and dust, engine smoke, then a wreck with fireball, debris, a lost wheel, soot and fire that lights the ground and people; obstacles dent panels, break glass and burst tyres; a baseball bat breaks cars only. Cars push lying bodies aside instead of crossing them. Every car has a visible driver, several levels of detail, a sharp varnish, baked shade, one shadow, lamps at night.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `shared/car.ts`, `shared/drift.ts`, `jeu/voiture.ts`, `jeu/actions/frein.ts`, car part of `shared/pentes.ts`, `tuning.ts`; handling, handbrake, drift, roll, thin solids, wedged cars, jumps, `CAR_SPAWNS` | `docs/domaines/voitures/conduite.md` |
| `shared/traffic.ts`, `shared/demi-tour.ts`, `cars-bouts.ts`, `LANES` of `shared/world.ts`; AI cars, street ends, bridge U-turn, taking an AI car | `docs/domaines/voitures/trafic.md` |
| `shared/garees.ts`, `jeu/garees.ts`, `jeu/sorties.ts`, `decor/sol-garees.ts`, `PARKED`; taking a parked car, its empty place, refill | `docs/domaines/voitures/garees.md` |
| `cars.ts` (shapes, levels, slots), `cars-hd.ts`, `cars-coque.ts`; near, detailed, lightened, mid, far, hull; any distance switch | `docs/domaines/voitures/modeles.md` |
| `cars-vernis.ts`, paint, glass and lamp materials of `cars.ts`, `decor/phares.ts`; varnish, side glass, brake lamps, baked glazing, lights at night | `docs/domaines/voitures/peinture.md` |
| `ombreCuite`, `ombreSansSol` of `cars.ts`, the cars' tile of `contact.ts`; baked shade on cars, cast shadow, parked cars and the shadow map | `docs/domaines/voitures/ombres.md` |
| `cars-conducteur.ts`, driver wiring of `jeu/rendu.ts`; the bust at the wheel | `docs/domaines/voitures/conducteur.md` |
| `shared/explosion.ts`, `shared/dommages.ts`, `jeu/explosions.ts`, `cabosse`, `etatEpave`; crash grading, obstacles, local damage, wrecks, lost wheel | `docs/domaines/voitures/accidents.md` |
| `shared/contacts.ts`, `jeu/contacts.ts`, `shared/gisant.ts`; a car against a lying body, a free car against an AI car, a car overhead | `docs/domaines/voitures/contacts.md` |
| `explosion.ts`, `effects.ts`, `personnages/feux.ts`; sparks, dust, smoke, fire, ground glow, tyre smoke, skid marks | `docs/domaines/voitures/effets.md` |
| `debris.ts`, `ecarterDebris`; shards and pieces, their obstacles, shade and pushing | `docs/domaines/voitures/debris.md` |
| `battes.ts`, `jeu/batte.ts`, `jeu/actions/batte.ts`; the baseball bat | `docs/domaines/voitures/batte.md` |
| `cars-f1.ts`, `cars-moto.ts`, `shared/cabre.ts`, `shared/looping.ts`, `jeu/looping.ts`, `decor/looping.ts`; race car, motorbike, wheelie, loops, Grand Prix cars | `docs/domaines/voitures/bolides.md` |

`cars.ts` is shared by four topics: read the one of the part you change (levels and shapes, materials, shadows, damage). A new vehicle model touches `modeles.md`, `peinture.md` (lamps, `ombreCuite` hook), `ombres.md` and `conducteur.md`.

## Rules in force for the whole domain

- **Same rules for everyone** (`docs/regles/strictes.md`): the player's car, AI cars and other players' cars follow one rule for contacts, crashes, damage, smoke and marks; an AI car is taken, hit and wrecked like a shared one. Simulation in `shared/`, deterministic, the same on the phone and on the server.
- **Impacts are non-graphic:** nobody is hurt, a thrown or knocked driver or pedestrian always gets up; no carjacking, no violence against a driver.
- **The baseball bat is the one accepted exception to "no weapons"** (owner, 23 Dec): cars only, never in a hand during an action with a person, given or received: `docs/domaines/voitures/batte.md`.
- **Original vehicles:** class and proportions of real models at most, no badge, brand, name or replica. The motorbike's livery evokes a real rider only by its line in `docs/personnes-autorisees.md`, which only the owner changes: `docs/domaines/voitures/bolides.md`.
- **The handling is fixed** (owner judged it very good, T54): change the tuning only on request. Driving stays on the joystick alone; the handbrake is the only button.
- **Fluidity is paid for: a car look adds no mesh, material, texture, shader program, pass or draw call.** Looks ride on vertex colours, per-vertex marks (`aPiece`), the per-instance damage buffer (`aBosse2`, `etatEpave`) and shared uniforms; effects are fixed pools in the scene from load, written at birth only, none drawn at rest; nothing is allocated per frame (`performance.md`).
- **No added light and no full-screen pass** for crashes, fire or lamps: glows are emissive terms or particles.
- **Every switch by distance has hysteresis and a test stepping ±0.2 m** around it (5 m for levels, 4 m for the detailed car, 3 m for the lightened model); prefer a rule with no threshold (shadow tile, baked shade, shrink at street ends). What is identical on both sides of a switch is built once and shared (trim, bust, tints, flank normals).
- **Every lit car material goes through the `ombreCuite` hook** (baked shade by day, headlamp beam at night); a new glass part goes through `deuxFaces`.
- **Every reader of an AI car's path takes `voieDe(c)`; every body or car test takes `rayonV`, `ecartV`, `CarState.fin`,** never `LANES[c.lane]` or the collision constants.
- **Never loop over `STATICS` per car step or per landing try:** grid cells (`fixesPres`); a cache built on `STATICS` reads `revSolides`.
- **Nothing new on the network for a look or a pose:** poses of a hit, a roll, a wheelie are closed forms of time or ride on existing fields (`cp`, `cz`); abscissas and slots keep their meaning between an old page and a new server (`reseau.md`).

## Traps (symptom: rule)

- Front indicators turn pale at each braking: the brake mask is a colour rule (`STOP_RAPPORT`, `peinture.md`).
- A wreck keeps a sky-blue roof, or a rim darkens like glass: baked glazing is recognised by its colour, and baked wheels pass twice through the 2.2 conversion (`modeles.md`).
- A near car has two shadows, or none past the square's edge: the tile follows the light's real box and the receiving ground, never a circle (`ombres.md`).
- Parked cars all dark, or with a white roof glare under trees: they must not read their own baked shadow, and are recognised by `GAREE_ECH` (`ombres.md`).
- A far wreck's flames show through a near wreck's smoke, or smoke sorted wrongly after a shader change: the CPU sort recomputes the puff's path (`reculDe`, `effets.md`).
- Clean cars change when the dull-dent term is touched: the sun core is computed before `vs *= vAir.z` (`peinture.md`).
- Levels flicker when the player turns on the spot: distances come from `fleet.centre`, not the swinging camera (`modeles.md`).
- A test finds no fleet mesh by its size: meshes are indexed, count `(geometry.index ?? position).count` (`modeles.md`).
- A car stays in a notch, or jumps metres out of a wedge: `deloge` (`conduite.md`). A car flung out on landing, or a 50 ms step: `rebondir`, `fixesPres` (`conduite.md`).
- A driver knocked down again each second by the car that pushes him: `pousse` (`contacts.md`).
- The bat stays in hand during a gesture: the new pose field is missing from, or wrongly added to, `LIBRE` (`batte.md`).
- Red windows at the festival: `TEINTE_NUIT` (`peinture.md`). A pink car shadow by a fire in daylight: `LUEUR_JOUR` (`effets.md`).

## Known limits

- **Frame time is mostly unmeasured:** timing runs exist for T67/T69 (22 Dec; +7.2 % for about a second after a wreck explosion, accepted: `effets.md`) and T1080 (rue Royale `garees` +12.9 %, over the +5 % limit, accepted by the owner on 30 Dec, to be lightened if his iPhone stutters there: `modeles.md`); the topics name the car looks with no timing run (T112, T126, T177, T185, T200, T224, T244, T251, T439).
- Real iPhone: only the owner's "looks smooth" near exploding and burning wrecks (22 Dec); the looping, motorbike, handbrake, bat, contacts, drivers, varnish, baked shade, lamps and parked-car levels were never verified on a device.
- The 32–37 m switch still shows (B412 open, set aside for fluidity); smoke puffs are flat squares that cross walls (B533); AI cars are hidden, not removed, over the last metres of their streets.
- Rules replaced by later ones are only in the history files (for instance T64's "every hit explodes", parked cars near within 9 m, T185's reflected-ray rule for glazing, the first flat hull, the 23 m shadow circle, the skid rectangles of T49).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/voitures/*.md`); `node test/docs.mjs` reads them all.

## Checks

Each topic file lists its tests under "Checks". For any change: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`. Browser steps (`cars`, `t47`, `explosion`, `t69`, `casse`, `drift`, `moto`, `looping`, `f1`, `mouvement`, `reflets`, `contact`, `densite`, `demarrage`, `multi`) only after the owner's yes (`docs/regles/verifications.md`); a rendering change gives its page-size delta and recommends the frame-time measurement on the views it fills most (`x-epave`, `x-brasier`, `x-debris`, `t1080-garees`, a bonnet close-up).
