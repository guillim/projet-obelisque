# Domain: cars and traffic

Read in full before editing the paths that the table of `CLAUDE.md` sends here. Paint, glass and reflections: also `lumiere.md`. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## What is in the game

- **Moving:** on foot or by car (joystick only); 7 shared cars, one of them an original single-seater race car (T65: slot `F1_SLOT`, own tuning `F1_CAR`, 200 km/h instead of 122), 14 AI cars on the real lanes (T39; 12 before), any car can be taken; three original unbadged car models. 36 pedestrians.
- **Crashes (T64, T66):** a car that hits another one (shared, AI or parked) at 3 m/s or more explodes: both cars hop, turn sooty for 13 s, people within 6.5 m are knocked down and get up; the driver keeps driving until the car is a wreck: third explosion, or a single one at 28 m/s or more. The driver is then thrown out and gets up, the car is black, burning and unusable, and a new one replaces it 20 s later (shared: at its spawn; AI: through rue Royale). Online the server holds the damage (`deg`).
- 10 parked cars along the kerbs (solid, cannot be taken; spread by 45° sector around the obelisk: west and south lanes, and the north-east roadway, the only road of the east half).
- AI cars switch to their far model at 45 m instead of 60 m, which pays for the two added cars.

## Decisions

- **The pedestrian east half stays free roam for cars** (owner, 17 Dec, closing B18): the player may drive on it (`surfaceAt` returns `plaza`). AI cars never do: they keep to the surveyed carriageways, as on the real square since 2024 (owner, 16 Dec, T15).
- **Driving is on the joystick alone** (owner, 17 Dec, T17): forward = proportional throttle, back = brake then reverse, sideways = steering. No gas, brake or handbrake button on touch; the keyboard is for debugging.
- **Any car can be taken, AI traffic included** (owner, 17 Dec, T21): an AI car brakes for a person within 1.4 m of its path (`PERSON_CLEAR`) up to 26 m ahead, never runs anyone over on purpose, stays stopped while someone is within 3.4 m (`STAY_R`) then waits 1.2 s; once stopped it can be entered within 3.2 m (`AI_TAKE_R`). No carjacking, no violence; a replacement joins the traffic later.
**Arcade "bicycle" car model, written by hand.** Tuning is fixed defaults since T54 (no settings panel; readouts only with `?debug`). The owner judged the handling very good; change it only on request.
- Parked cars (T39) are extra entries of the instanced car fleet (no new draw call); AI cars use the mid model only up to 45 m (`MID_AI`; shared cars 60 m); their ground pose is computed once, they have no lamp halos, the detailed model only within 9 m, the far model beyond 26 m and nothing beyond 75 m (a far car is ~850 triangles).
- Detailed car (T47): among the near cars (at most 5 within 32 m), only the 2 nearest the camera within 16 m (hysteresis 4 m), and always the car being driven, swap their trim and wheels for a detailed version (`client/src/cars-hd.ts`: shut lines, raised handles, chrome window surround, wipers, roof rails, bumper inserts, lamp internals, shaped seats, dashboard, steering wheel; wheels with spoked rims, brake disc and caliper, grooved tyre); paint, glass and lamps stay shared with the ordinary near level. No texture and no normal map: roughness and metalness are a per-vertex attribute read by one material, so chrome, brushed aluminium, gloss black, leather and rubber share one draw call; the wheel spin is applied in the vertex shader so the brake caliper stays still in the same mesh. Since the 20 Dec review the ordinary near wheels are a lighter build of the detailed wheel (`wheelHD(…, true)`: same tints, per-vertex material, caliper and shader spin, 556 / 538 triangles instead of 684 / 744), so the rims no longer pop at the 16 m switch. Cost against the build before T47, counted from the geometry: +3,494 (SUV) / +3,414 (citadine) triangles per detailed car and −442 / −714 per ordinary near car (the lighter wheels pay for the near lamp internals and glass, +70 / +110), so at most +6,988 anywhere (two detailed SUVs and no other near car), and 0 to +4 draw calls.
- Motion (T49), no full-screen pass and no per-object CPU work. Tyre smoke and wheel dust (`effects.ts`): one instanced quad mesh for every car (144 particles, one draw call while any is alive, none at rest), animated in the vertex shader; the CPU writes only at birth. Emission is deduced from each car's motion alone (side slip, hard braking, fast start, rolling off the road), so the player's car, AI cars and other players' cars follow the same rule.
- Explosions (`explosion.ts`, redone 22 Dec): one instanced quad mesh (512 particles, one draw call while any is alive, none at rest, no added light), animated in the shader. Four relief puffs computed at load (normal, crease, density) lit by the sun of `soleil.ts`; fireball puffs cool from their edges into the smoke; puffs tear instead of fading. Fire colours stay near 1: above, the tone mapping turns them pale pink.

## Files

- `cars.ts` (the two car models)
- `cars-hd.ts` (detailed trim, interior and wheels of the two nearest cars, T47)
- `cars-f1.ts` (the race car, T65)
- `explosion.ts` (rendering of explosions, fire and smoke), `jeu/explosions.ts` (T64, T66: car-to-car crash, blast, damage, wrecks, relay), `shared/explosion.ts` (threshold, blast, hop, soot, per-pair delay, damage and wrecks)
- `effects.ts` (tyre smoke and wheel dust in one instanced mesh, skid marks)
- `shared/car.ts` (the car model), `shared/traffic.ts` (AI cars on the lanes), `jeu/voiture.ts` (entering and leaving); parked cars and lanes are in `shared/world.ts`.

## Checks

- `node test/voitures.mjs` (taking an AI car, replacement, a free car against a post, 9 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/cars.mjs` (car close-ups, brake lights)
- `node test/mouvement.mjs` (T49: field of view against speed and its smoothing, smoke and dust born and gone for the player's car, an AI car and another player's car, one draw call, buffer cap, wind moving near and far crowns and grass, impact shake bounded and back to rest, 46 checks)
- `node test/t47.mjs` (detailed car: before/after sheets in `qa/t47/`, switch distance and hysteresis, two detailed cars at most, the driven car always detailed, brake caliper still while the wheel spins, brake lights, triangle surcharge, 8 checks)
- `node test/explosion.mjs` (crashes, blast, wrecks, 13 checks), `node test/f1.mjs` (race car sheets and performance), `node test/epave-serveur.mjs` (damage held by the real server)
- Also: `explosion.test.ts`, `voitures.test.ts` and `sim.test.ts` in vitest.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.
