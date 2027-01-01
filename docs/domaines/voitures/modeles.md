# Cars: models and levels of detail — near, detailed, lightened, mid, far, hull; switches and slots (`cars.ts`, `cars-hd.ts`, `cars-coque.ts`)

The shapes of the two car models and which one is drawn at each distance. Paint, glass, lamps and varnish: `docs/domaines/voitures/peinture.md`. Shadows: `docs/domaines/voitures/ombres.md`. Driver's bust (lives in the trim buffer): `docs/domaines/voitures/conducteur.md`. Wreck and lost wheel at each level: `docs/domaines/voitures/accidents.md`. Budgets: `performance.md`.

## Rules in force

- **Distances (T1080, owner, 30 Dec: parked cars follow the traffic's).** Near model within 32 m (`NEAR_DIST`, hysteresis `HYST` 5 m), detailed within 16 m (`HD_DIST`, `HD_HYST` 4 m), mid up to 45 m for AI and parked cars (`MID_AI`) and 60 m for shared cars (`MID_DIST`), then far; parked cars only: hull beyond 80 m, back at 75 m (`enCoque`). `NEAR_MAX` = 10, `HD_MAX` = 2.
- **Who gets a near slot:** the car followed by the camera first, then the closest; a near car keeps its slot until another is 5 m closer.
- **Detailed car (T47, `cars-hd.ts`):** among the near cars, only the 2 nearest within 16 m, and always the car being driven, swap trim and wheels for the detailed version; paint, glass and lamps stay shared with the ordinary near level. No texture, no normal map: roughness and metalness are a per-vertex attribute read by one material (chrome, brushed aluminium, gloss black, leather, rubber in one draw call); the wheel spin is applied in the vertex shader so the brake caliper stays still in the same mesh.
- **Ordinary near wheels are a lighter build of the detailed wheel (`wheelHD(…, true)`):** same tints, per-vertex material, caliper and shader spin, so the rims do not pop at 16 m.
- **Trim that shines or sticks out is common to both near levels (T112, B133; `garnituresCommunes`, `cars-hd.ts`):** chrome window surround, roof rails and aerial, bumper skid plates, chrome strips and reflectors, the SUV's lamp modules, the citadine's headlamp reflector bowl: same vertices on both sides of the switch. The ordinary near trim reads the per-vertex roughness and metal too (material `voiture-garnitures`, same program as `t47-garnitures`).
- **Turning on the spot changes no level (T1080, review of 30 Dec).** Every car in reach competes for the slots, in view or not (only those in view are drawn), and `fleet.centre(x, y, recul)`, called by `jeu/rendu.ts` before it places the camera, gives the point the camera turns around: the distance is the one the camera would have if turned towards the car. A view imposed far from the player (more than the usual distance + 1.5 m) falls back on the camera's distance.
- **Lightened near model (`ALLEGE` = 19 m, `ALLEGE_HYST`):** an intact parked car, not detailed, beyond 19 m (back to the full near model within 16 m) keeps the near materials (see-through glass, cabin, chrome, lamps) on the mid level's shapes, wheels baked in. Four more meshes per model, drawn only when used. A damaged or moving car never takes it.
- **Wheels seen from behind (`dos`):** on an intact parked car, a wheel whose outer face points away from the camera is drawn as the mid level's 100-triangle wheel.
- **Indexed meshes (`soudee`, `decor/fusion.ts`):** every fleet mesh shares its identical vertices. A test that looks for a fleet mesh by size counts `(geometry.index ?? position).count`.
- **Christmas world:** cars held in the ice keep 9 m and 26 m (`GEL_NEAR`, `GEL_MID`); the T1080 distances were not measured there.
- **Hull for far parked cars (T112, B108; `cars-coque.ts`):** 162 triangles per car, drawn with the far level's material; `maillageLoin` picks the one mesh that draws a car outside the near level (far, hull, far again, never both; a car that drives never gets a hull). A coarse loft of the body's own surfaces with their real normals, glass limits and tints of the far level. A flat-faced hull popped (review of 23 Dec): keep side glass and paint areas, length, width and roof height near the far level's (`voitures-t112.test.ts`).
- **Same flank normals at every level (T177, B311; `anglesAnneau`, `cars.ts`):** the body ring of the mid and far levels is −90°, −30°, −10°, 10°, 30°, 60°, 90°, with normals on the near level's ±20° chord; otherwise the sun draws a wide pale band on the door at the switch.
- **Foot of the rear glass (T177, B320; `dessusCaisse`, `pied`):** behind the top of the rear glass the greenhouse never goes under the tail deck, at the three levels; the glass starts where the roof clears the deck's crown.
- **Mid level reads like the near one at 32–37 m (T185, B412):** baked rim as a fan with a dark hub and a pale edge (`JANTE_CUITE`, neutral greys; the far level and hull take its mean, `JANTE_LOIN`); one baked tint per pane (`VITRE_CUITE`), the same at the far level and on the hull; the SUV's roof rails are in its mid level (`barresLoin`, `cars-hd.ts`, 16 triangles).
- **Trap: baked glazing is recognised by its colour** (blue at least 1.5 times red: wreck darkening, sky reflection, T224's rule). The cars' buffer converts colours with a power of 2.2 and baked wheels pass through it twice: a slightly blue rim grey falls inside the rule. Rim greys stay neutral; a new baked tint is checked against the rule.
- **Every switch has hysteresis and a ±0.2 m test** (`garees-t1080.test.ts`, `voitures-t112.test.ts`): one change at most across a threshold, no flicker.
- **Wheels at the 16–20 m switch are left as they are (T1080):** a flatter, darker disc was tried and dropped. Side glass more opaque at a grazing angle (B285): tried in T244, not kept.
- **Budget, triangles per car**, from the geometry: lightened near 3,460 (SUV) / 2,980 (citadine) against 8,776 / 8,060 for the full near; mid 2,334 / 2,002; far 880 / 824; hull 162; near wheel 556, detailed 1,224, mid 100. A detailed car costs +3,494 / +3,414 over the pre-T47 near car.
- **Budget, T1080 frame time**, limit +5 %: `f-balustrade` +3.9 %, `t1080-garees` +4.9 %, `n-t1080-nord` +3.3 %; **rue Royale `garees` +12.9 %, over the limit, accepted by the owner on 30 Dec 2026, to be lightened if his iPhone stutters there** (+5 % would need about 13,000 fewer triangles).
- **Baked front wheels steer (T1316):** in the mid and far models the front wheel's vertices carry their centre in `aPiece.y` (`placeRoue`) and turn in the shader by the same drawn angle as the separate wheel, so nothing jumps at the switch and no draw call is added. The hull's flat wheels stay straight (parked cars only). The law holds for every car: an ordinary one draws 35.5° at full stick when stopped, as before, and 11.7° instead of 9.5° at 30 m/s (`docs/domaines/voitures/bolides.md`). The cast shadow of the baked wheels stays straight.

## Limits

- Still different at the 16 m switch: wipers, handle shape, shut lines, seats and dashboard, the citadine's fog lamps and projector lenses, the wheels' spokes; judged on stills, not frame by frame.
- B412 stays open: at 32–37 m the switch still changes 12 to 65 % more pixels than a plain 0.2 m step (near tyre and rim, cabin behind the glass, chrome surround, crisp shadow). It needs mid-level geometry and is set aside for fluidity unless the owner finds it disturbing (orchestrator, 24 Dec).
- Hull: the 75–80 m switch still changes the outline (less than a 0.2 m camera step does around it); switching at about 110 m would halve it at up to 880 triangles per parked car: not done without a frame-time run.
- Accepted (T1080): slots held by cars behind the player show as mid a few cars, 25 to 32 m away; a traffic car driving past still takes a slot from a parked one. Other streets not counted (`malesherbes` has as many cars within 32 m as the rue Royale).
- Frame time of T112, T177, T185 never measured; none of it seen on an iPhone.

## Files

- `cars.ts` (the two car models)
- `cars-hd.ts` (detailed trim, interior and wheels of the two nearest cars, T47; trim common to both near levels, T112)
- `cars-coque.ts` (T112: hull of the parked cars beyond 75 m, and its switch rule)

## Checks

One line per test; what each proves in full: `histoire/modeles.md`, "Checks".

- `node test/cars.mjs` (car close-ups, brake lights)
- `node test/t47.mjs` (detailed car: before/after sheets in `qa/t47/`, switch distance and hysteresis, two detailed cars at most, the driven car always detailed, brake caliper still while the wheel spins, brake lights, triangle surcharge, 8 checks)
- `garees-t1080.test.ts` in vitest (T1080, the real fleet without a browser: a parked car at every threshold like a traffic car, one change at most at ±0.2 m; ten near and two detailed at most, the approached car takes the farthest one's slot, the driven car always detailed; frozen cars at 9 and 26 m; on the square and in a street a parked car beyond 9 m is left out of the shadow map, a moving one is not) …
- `voitures-t112.test.ts` in vitest (T112, the two models' geometry built without a browser: no amber vertex in the brake mask and every tail-lamp red in it, the old ratio let amber in; side glass colour and opacity, windscreen untouched; the ordinary near trim carries the per-vertex material and at least 85 % of its chrome and brushed-metal vertices exist identically in the detailed trim, surround on both sides) …
- `voitures-t177.test.ts` in vitest (T177: flank normal tilt equal at the near, mid and far levels, 10.3° apart before; nothing of the greenhouse under the deck's crown on the axis at the three levels; the profile table equals `tools/humans/profiles.json` and each profile gets its nearest hair and skin; the race car's bust identical at the near and mid levels, the one-piece program folds and colours it) … Also: `cars.ts`, `jeu/rendu.ts`.
- `voitures-t185.test.ts` in vitest (T185, B412: mid rim darker at the hub than at the edge on both sides with the same 120 vertices, its mean within 20 % of the far rim, no wheel vertex inside the glazing rule; one baked tint per pane at the mid and far levels and on the hull, each inside the rule; 16 rail triangles on the SUV's mid level only, facing out, on the near rails' line) … Also: `decor/ciel.ts`, `ombres-t185.test.ts`.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/modeles.md` (search it, do not read it whole).
