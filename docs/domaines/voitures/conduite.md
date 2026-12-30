# Cars: driving — car model, handbrake and drift, thin solids, wedges, slopes and jumps, start places (`shared/car.ts`, `shared/drift.ts`, `jeu/voiture.ts`, `jeu/actions/frein.ts`)

How a driven car moves and what stops it. AI cars: `docs/domaines/voitures/trafic.md`. Race car, motorbike, wheelie, loops: `docs/domaines/voitures/bolides.md`. Crashes and damaged driving (`bride`): `docs/domaines/voitures/accidents.md`. Slopes on foot and pyramids: `docs/domaines/jeu/pentes.md`.

## Rules in force

- **Arcade "bicycle" car model, written by hand (`shared/car.ts`).** Tuning is fixed defaults since T54 (no settings panel; readouts only with `?debug`). The owner judged the handling very good: change it only on request.
- **The fleet:** 8 shared vehicles, one an original single-seater race car (T65: slot `F1_SLOT`, tuning `F1_CAR`, 200 km/h instead of 122), one an original race motorbike (`MOTO_SLOT`, `MOTO_CAR`), 14 AI cars (T39); any car can be taken (T21, T300); three original unbadged car models.
- **Driving is on the joystick alone (owner, 17 Dec, T17):** forward = proportional throttle, back = brake then reverse, sideways = steering. No gas or brake button on touch; the keyboard is for debugging. One exception (Paul, 23 Dec, accepted by the owner): the handbrake button.
- **The pedestrian east half stays free roam for cars (owner, 17 Dec, closing B18):** the player may drive on it (`surfaceAt` returns `plaza`); AI cars never do (T15).
- **Handbrake (`jeu/actions/frein.ts`):** button FREIN À MAIN, held with the right thumb while the left one drives; space bar on a keyboard. It only sets `CarInput.handbrake`, which `stepCar` already had (low lateral grip): handling without it is unchanged.
- **Drift and roll (`shared/drift.ts`):** handbrake held, a car sliding sideways faster than its `versant` (`CarConfig`: 11 m/s, race car 16, motorbike 14) lifts onto two wheels and rolls over if it goes on for a few tenths of a second. Releasing or opening the turn puts it back down; a short tap never rolls it; without the handbrake it never rolls. The roll (`ROULE_S` = 1.1 s) reuses the pose `TONNEAU` of `secousse`; nobody drives meanwhile, scenery still stops the car. It counts one hit (`ROULE` in `shared/dommages.ts`: flanks, windows, mirror, never a tyre), so the third makes a wreck; the motorbike's rider is thrown off and gets up. During a drift the camera looks where the car goes; the speed shown is the real one, sideways included.
- **Drift on the spot (`stepPatine`, `shared/drift.ts`):** below 4 m/s, handbrake held and throttle open, the rear wheels spin and the car stays (burn-out); with steering, the tail swings around the locked front wheels, one turn in about 1.8 s. `stepPatine` replaces `stepCar` meanwhile (fixed point between the front wheels; collisions stay those of `stepCar`), for the three tunings. Two thirds of steering and throttle give the full effect (one thumb gives both). Releasing with the throttle open drives off; the motorbike then leaves on its rear wheel. Above 4 m/s it is the ordinary drift. Nothing new on the network: another phone derives smoke from the car's movement, so a straight burn-out does not show there.
- **Thin solids are not jumped over (T145, B325; `stepCar`).** When a car moves more than `PAS_M` = 0.25 m in a step and a fixed object is within reach, the step is cut into slices of at most that, each with its contacts (only nearby objects are tried); a hit above `FRANC` = 3 m/s ends the step at the contact. A third, middle circle stops thin objects (round of radius ≤ 0.35 m, box of half-width ≤ 0.35 m) entering between the wheels in a sideways slide. `carVsProps` tries street furniture along the path of the last step (`CarState.ax`, `ay`). The heading's sine and cosine are computed once per pass.
- **The car only tries the statics of each circle's grid cell (B1145):** same path, bit for bit, as trying them all (`b1145-grille-voiture.test.ts`).
- **Narrow vehicles:** every body and car test uses `CarState.fin`, `rayonV`, `ecartV`, never the collision constants (the motorbike's circles are narrow).
- **Wedged cars (T117, `deloge` in `shared/car.ts`).** After the pushes, if a circle is still more than 4 cm inside a solid (three more passes tried) and the pose before the step was not, the car goes back to that pose, at rest: it never enters a notch narrower than itself and leaves the way it came. A second read of the statics, on steps with a contact only. Since T594: a push longer than the car's own travel plus 0.25 m puts it back at its previous pose, stopped, unless it was already embedded there; embedded within 30 m of a pyramid (`AUTOUR`) it is pushed out at most 0.25 m a step beyond its travel; embedded anywhere else there is no limit (B1128).
- **Slopes and jumps (T594, T670; `shared/pentes.ts`, `shared/car.ts`).** After `stepCar`, `reliefAuto` runs the vertical step: follow the surface, take off (over 7 m/s, when the surface falls away from the previous step's slope) or land; `freinePente` holds the car on the way up and pulls it down (0.7 of gravity). In the air `planer` replaces `stepCar`: no engine, no wheel. Only then (`CarState.vol`) does `passe` let it over what is low (basin rims, 0.6 m) or under its wheels: on the ground, even high on a face, everything stops it.
- **Landing inside a solid (B1100):** a touchdown more than 0.25 m inside a solid bounces (`rebondir`) to the nearest free place along a flight checked beforehand (`volLibre`: above the surface, clear of obstacles), so one bounce is enough. In the air a push of the scenery adds at most 0.15 m a step to what the speed explains (`etale`); the rest follows on the next steps.
- **Never loop over `STATICS` in the landing search (B1111):** it tries up to about 1,700 places in one step, so each try reads only the solids of its grid cell (`fixesPres`, `shared/world.ts`) and stops at the first that refuses, the one that refused last being tried first (`tient` for cars, `serre` for rides). `b1111-retombee-cout.test.mjs` counts solids read, not time; `b1100-retombees.test.mjs` the bounces.
- **Drawn height and pitch** come from the surface under both axles (`appui`, `assiette`), roll from the face; `fleet.tour` takes the roll as its fifth argument. A driven car stuck on the glass or between two basins hops out after 0.6 s of throttle or brake (2 s when steering would free it, B1128); a bounce keeps it near level (B1125, `docs/domaines/jeu/pentes.md`).
- **Start places (T433; `CAR_SPAWNS`, slots 0, 6 and 7):** the first three vehicles stand beside the first path, each in its own column with 40 m free ahead: car (27, −44), race car (31, −35), motorbike (18.5, −36). The places also hold at night: more than 5 m from the cube, clear of the festival pieces, 8 m from the crêpe truck. `CAR_SPAWNS_AVANT` keeps the old three, for the furniture and for servers not redeployed yet (`reseau.md`). Moving a spawn: `depart.test.ts`.

## Limits

- T145: a graze less than 2 cm deep may still pass without contact.
- T117 (review): entered askew, a gap a little wider than the car can stop it dead (6 of 1,324 runs through gaps of 1.5 to 2.8 m, five between the north-west pavilion and the parked car at (−73.1, 125.5)); full throttle does nothing there, reversing straight always frees it.
- T594: a car stopped three times running in mid-air would still get the ground push (never seen in 3,360 flights off the pyramids). From inside the closed gate of the Tuileries fence (106.2, 77.4) an embedded car is pushed up to 5 m in one step (B1128).
- A burn-out in a straight line is not seen by other players.
- Handbrake button, roll and drift on the spot: never verified on a real iPhone.

## Files

- `drift.ts` (`shared/`: handbrake slide, roll, drift on the spot)
- `shared/car.ts` (the car model)
- `jeu/voiture.ts` (entering and leaving); parked cars and lanes are in `shared/world.ts`.

## Checks

One line per test; what each proves in full: `histoire/conduite.md`, "Checks".

- `depart.test.ts` in vitest (T433): with the new and the old parking places, 14 m free ahead of the 48 start places, MONTER within 1 to 2.5 s of running for the first place of each group, 40 m free ahead of the car, the race car and the motorbike.
- vitest `balayage.test.ts` (T145: every vehicle at top speed against each family of thin objects, eight headings, grazes, sideways slide, street furniture).
- `node test/voitures.mjs` (taking an AI car, replacement, a free car against a post, 9 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/drift.mjs` (two thumbs on the real touch buttons: slide, release, burn-out and circling on the spot, driving off, roll and damage, driving off again, motorbike rider thrown; pictures `qa/drift-*.jpg`) and `drift.test.ts` in vitest (slide angle, thresholds for the three tunings, never without the handbrake, short tap, direction of the roll, damage)
- `b1145-grille-voiture.test.ts` (B1145): the car only tries the static solids of each circle's grid cell; same path, bit for bit, as trying them all.
- Also: `solides.test.ts` (T117: debris against a balustrade, from inside it, and against a body; T132: the wheel of a wreck against a wall and a body), `dommages.test.ts`, `explosion.test.ts`, `voitures.test.ts` and `sim.test.ts` in vitest.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/conduite.md` (search it, do not read it whole).
