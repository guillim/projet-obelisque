# Light: the ground at night, headlamps and beams (`decor/sol-nuit.ts`, `decor/eclairs.ts`, `decor/phares.ts`)

How the night ground takes lamps and headlamps, and what a car lights. The night's world switch, stone and windows: `nuit.md`. Christmas ice: `noel.md`. The day's ground: `sol.md`. Cars themselves: `docs/domaines/voitures.md`.

## Rules in force

- **The night ground counts the light itself, times the stone's own colour, with two texture reads whatever the number of lights (T395, B612; `decor/sol-nuit.ts`, `SOL_NUIT`).** An additive fan adds the same grey to slab and joint, so the paving read as one flat blue sheet: do not go back to additive pools inside the square.
  - **Map** `uSolCarte` (192 × 256, `carteSol`, baked once with the night): light received from lamps, screen, cube, sound car and fire, square root of the value; alpha is where the stone is damp.
  - **Strip** `uSolBande` (96 × 40, `peindreSol`), repainted by the processor every frame, seen from the camera: column = direction, row = distance. A light is reflected along the line from its foot to the eye, a vertical stroke in that frame; alpha is the headlamps' light on the ground. Rows start at `BANDE.s0` 12.
  - The slab's tilt and the joint's hollow move the point read, which breaks the reflection; that break fades when a pixel covers more than half a sett (`net`), or the far ground shimmers. Moonlight away from lamps is cut to 0.72 (`fond`), otherwise nothing looks dark.
  - Kerbs and road paint take map and headlamps without reflection (`poseNuit`).
- **Trap: the block sits after the sum of the lights (`opaque_fragment`), never inside `reflectedLight`:** placed there, the compiler rounded 1 to 3 day pixels per view differently. By day `uSolNuit.w` is 0 and nothing is read.
- **Which world: `solDeNuit( 'nuit' | 'noel' | null )`,** called by `eclairer`. Christmas uses the strip without the map (`noel.md`).
- **Lamps that keep their additive fan:** those of the procession's path, lit one by one, and those whose pool leaves the square (`solCompte`, `surChemin`).
- **Ground tone spread at night (T291):** the night keeps its own factor of the slab-to-slab spread; rule and figures in `sol.md`.
- **A driver sees his own beam (T430; `CROISEMENT`).** A dipped beam: two patches that join, a flat top with a frank edge, half strength at 23 m, a cut at 27 m on the left and up to 38 m on the right, a share returned by the blackest asphalt (`vide`). A followed car ahead (three at most, within 30 m) cuts the beam behind it; people do not. A car behind the eye keeps 0.35 of its strength (`derriere`): at full strength it flooded the foreground in flat cream. **Do not raise `phare` above 3.7** for the same reason (4.5 to 7.5 tried).
- **The pool must stay smooth across slabs:** `calme` (`CALME_GLSL`, from the uniforms of `eclairs.ts`, no texture read) holds the point read still inside the pool of the three lit cars nearest the camera, or the pool is cut into one step of light per slab; pale stone returns less than its share (`clair`).
- **Headlamps light what stands ahead (T395, B550; `decor/eclairs.ts`).** The three lit cars nearest the camera go into shared uniforms (`ECLAIRS_U`, filled by `poserPhares`; the last rank fades out before it is replaced, so nothing pops) and one function, `phareRecu( point, normal )`, is summed per vertex on people (`personnages/lampes.ts`) and cars (`ombreCuite`), per pixel on stone (`pierreAuSoleil`, hence every material that carries `aoSol`), under `uPharesN > 0` and below 9 m. The beam stops 2.5 m after the first solid (`passe`), so the solid's own face is lit. The ground's reach reopens at 25 m/s (`PHARES.ouvre`): reopened at once, it grew 9 m in one frame when a wall left the beam, a flash.
- **Car lights (T257; `decor/phares.ts`): on at night only (`pharesDeNuit`, called by `eclairer`; both night worlds since T430), nothing exists by day.** One mesh for every car (`t257-phares`), created at the first night, one draw call, no texture, a material with the lamp pools' parameters so no program more. Inside the square the front fans are replaced by the T395 light; outside they remain, joined over 16 m inside the edge (`PHARES.seuil`); red fans behind, stronger while braking. Vertices are written each image from the car's **drawn** pose (no lag), then brought towards the camera along the line of sight to 16 cm above the road (`PHARES.h`). A 1 m grid of the solids at least 0.9 m high and wide (`portee`, rebuilt when `STATICS` changes) squeezes the fans to the first wall ahead.
- **Who is lit (`phareVoiture`):** a car someone drives, or one that moved in the last 6 s; never a parked car, a wreck or a car in the loop. Lights rise and fall in 0.35 s; the pool fades between 76 and 100 m from the camera, no switch (stepped by 0.2 m in `t257.test.ts`). The motorbike has one lamp on its axis; the race car has two small lamps, at night only.
- **Tried and dropped:** fans kept under the new light (pale, joints washed); lamps at 2.6 with a reach of 1.45 (no darkness left between two); a multiplying blend for the fans (the night ground has almost no red: weak and green).

## Limits

- People do not stop a beam; trees, hedges, thin fences and signs do not take it (B751); a light behind a building still draws its stroke; no lit window or quay lamp on the south bank (B551).
- Setts lit by lamps have more contrast: frame-to-frame change while driving is three times the old one in absolute value.
- Cost never measured on a GPU: per ground pixel at night two reads and about 50 scalar operations (counted by hand); strip 15,360 bytes uploaded per frame; one more draw call when a lit car is within 100 m. Nothing was dropped at night to pay for it (B543 open).
- Not seen in a browser: the motorbike and race car at night, another player's car; nothing on an iPhone.

## Files

- `decor/phares.ts` (T257: car lights at night: settings `PHARES`, fans `EVENTAILS`, reach grid `portee`, per-car state `phareVoiture`, mesh and write `poserPhares`, switch `pharesDeNuit`).
- `decor/sol-nuit.ts` (T395: night ground: settings `SOL_NUIT`, festival sources, map `carteSol`, strip `peindreSol`, GLSL of the ground, `poseNuit` for kerbs and paint) and `decor/eclairs.ts` (T395: headlamps on stone, cars and people)
- Also touched by the night ground and car lights: `marks.ts`, `decor/peinture.ts` (`poseNuit`), `sol-vie.ts`, `cars.ts`.

## Checks

One line per test; what each proves in full: `histoire/nuit-sol.md`, "Checks".

- `t257.test.ts` in vitest (T257, the real fleet built without a browser and the real `eclairer`: by day the day's halos and no mesh; at night an additive mesh drawn right after the road paint; lights rise without a step, tail halos at rest and braking, parked, never-moved and wrecked cars dark, a driverless car that just moved stays lit 6 s; the pool at the car's pose in the same image after a jump and a turn) … Also: `facades.test.ts`.
- `npx vitest run test/t430.test.ts` (T430, no browser): both skies read back as sent to the graphics card: stars one or two texels wide, most faint, rare near the horizon, warm and cold ones, no flat run in the dark, no seam; the beam's pool, edge, cut and right side; a car ahead cuts it; the ice's strokes; both faces of the banner
- `npx vitest run test/t395.test.ts` (T395, no browser, about 1 s): two reads at most, under the uniform, after the day's sum; the strip read back as the shader does: a lamp gives a warm stroke, long, narrow, on the line to the eye, nothing when it is out, no jump per 0.2 m of walk nor at the edge of its range; the cube's stroke changes colour; the map warm under a lamp, black between two, pink before the screen …
- `node test/nuit.mjs` (T64b: day and night views side by side `qa/t64b/planche.jpg`, no new shader program after the game's warm-up, budgets, night against day frame time, build in slices, return to day identical; T64c: festival pieces present, solid at night and gone by day, ride, arms and bikes moving, drone dragon lit in a show and dark between shows) and `nuit.test.ts`, `festival.test.ts` … Also: `drones.test.ts`.

History, measurements and replaced versions: `histoire/nuit-sol.md` (search it, do not read it whole).
