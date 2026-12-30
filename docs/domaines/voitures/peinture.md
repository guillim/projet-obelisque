# Cars: paint, glass and lamps — varnish, side glass, brake lamps, baked glazing, lights at night (`cars-vernis.ts`, paint and glass of `cars.ts`, `decor/phares.ts`, `deuxFaces` in `decor/fusion.ts`)

The car materials. Light, reflections and night rules in full: `lumiere.md` (read it too). Shapes and levels: `docs/domaines/voitures/modeles.md`. Baked ground shade on cars (`ombreCuite`): `docs/domaines/voitures/ombres.md`. Dents and soot: `docs/domaines/voitures/accidents.md`.

## Rules in force

- **No texture, pass or shader program more for a car look (T112, T126, T177, T185, T439):** everything rides on vertex colours, per-vertex attributes and shared uniforms. Any new car material goes through the `ombreCuite` hook (baked shade, and the headlamp beam `vPhare` at night, T395).
- **Brake lamps (T112, B136; `STOP_RAPPORT` = 8, `estFeuStop` in `cars.ts`):** the lamps that light when braking are picked in the vertex shader from the vertex colour: red at least 8 times the green, so the front amber indicators never light (3 let them through).
- **Side glass (T112, B137):** side windows only: facing reflectance `GLASS_COTE` `0x40474f` (`GLASS` `0x66707c` for the others) and opacity `ALPHA_COTE` 0.46 (0.58); windscreen, rear window and roof unchanged. A view-dependent opacity (B285) was tried in T244 and not kept (0.07 % of pixels moved beside the car, for more operations per glass pixel).
- **Near glass in one pass (T390; `deuxFaces`, `decor/fusion.ts`):** the geometry holds back faces (normals turned over) then front faces and the material is one-sided: one draw call fewer per near model than Three.js's two-sided transparent draw. A new glass part goes through `deuxFaces` too.
- **Baked glazing takes no direct sun (T224, B454; `vernis` and `ombreCuite` in `cars.ts`).** At the mid, far and hull levels the glazing is opaque and painted like the body. Per vertex it gets no direct light (`vSoleil`) and no sun lobe of the coat at any azimuth, keeps `VERNIS_VITRE` = 0.68 of the coat's sky, and takes a tint: `TEINTE_VITRE` by day (warm, a beige and grey cabin; the baked colours must stay blue to be recognised), `TEINTE_NUIT` at night (neutral and dark: the festival's red light made red windows; the renderer's exposure says which, as in `soleil.ts`). Nothing per pixel. Baked tints per pane (`VITRE_CUITE`): `docs/domaines/voitures/modeles.md`.
- **Sharp varnish on near cars (T439, B100; `cars-vernis.ts`).** `vernisNet` is computed from the reflected direction, no texture: sunlit ground that darkens near the car, the dark silhouette of the square (palaces north, trees elsewhere) where the ray leaves the square's box, then a pale to deep sky with cloud streaks; every line is at least one pixel wide (`fwidth`). Colours per world in `VERNIS`, set by `vernisDuMonde` from `eclairer`.
- **Lamps in the paint at night:** at night and at Christmas one read of the people's lamp map (`uLampes`) where the ray meets 4.6 m or the ground; none by day (uniform test).
- **Neutral ambient on paint (T439):** environment and hemisphere light are read in their green channel, so blue sky and warm ground do not tint the body (Christmas snow keeps its colour). **`teinteProfonde`** deepens vivid car colours on the processor, the same at every level; greys do not move; debris follow.
- **Varnish range (`VERNIS_NET`):** full to 20 m of view depth, joined to the T38 coat at 30 m, in the near, mid and far materials alike, so the level switches change nothing; no step over 3.1 % per 0.2 m (`t439.test.ts`). Beyond 30 m a pixel pays one comparison and one multiplication. Base metalness 0.25, base sun highlight × 0.4, replaced by a sharp core in the coat's lobe. Roughness above 0.33 to 0.52 (dents, snow) removes the varnish.
- **Dents are dull (T439, review of 26 Dec):** `bosse = smoothstep( 0, 0.15, vBosse.w )` (`VERNIS_NET.bosse`, `terne`) puts out the computed varnish and the sharp core of the sun and halves the blurred coat; 0 on a clean panel. **Trap:** the core is computed before `vs *= vAir.z`; after it, its fourth power takes the air's factor again and clean cars change too.
- **Tried and dropped (T439):** one sharp read of the environment map (level 0): its sky is a saturated blue for the fill light, the red car turned magenta above and orange below. Sky and ground twice as strong: chalky body.
- **Tyres of the near wheels are a little lighter (`wheelHD`),** so they stand out from the black contact shade.
- **Fire colours and wreck soot** are in `docs/domaines/voitures/accidents.md`; a wreck's baked glazing is darkened by the colour rule `VITRAGE_LOIN`.
- **Lights at night (T257; `decor/phares.ts`; rules, cost and limits in `lumiere.md`).** A car that someone drives or that moved in the last 6 s has its headlamp halos up, tail lamps and halos lit (brighter when braking) and a pool of light ahead with a red wash behind (`t257-phares`: one mesh, one draw call for all cars, written each image in `commit` and `assign` from the drawn pose). Parked cars, wrecks and cars in the loop stay dark; the motorbike has one lamp. `cars.ts` holds three wiring points only: the level asked per car in `commit` (`phareVoiture`), the tail-lamp tint in `assign`, the write before each render (`poserPhares`); by day none runs (`PHARES.nuit`). A new vehicle model gets its lamps from `LAMP` and its kind (`DEUX`, `UN`, `AUCUN`) in `commit`.
- **Both night worlds (T430):** headlamps are on at the festival and at Christmas. The race car (model 2) has two small lamps on its front wing, at night only (by day its halos stay black). A followed car ahead cuts the light on the ground (`coupures`, `phares.ts`).
- **Headlamps light what is ahead (T395; `decor/eclairs.ts`, `decor/sol-nuit.ts`; `lumiere.md`):** at the festival night the car ahead, people, walls, plinths and balustrades take the beam and the road counts it in its own shader; the front fans of T257 remain only outside the square. Cars read it per vertex in `ombreCuite` (varying `vPhare`).
- **Cars out of reach of the shadow map are not drawn in it** (`porteurs.ts`, `lumiere.md`).

## Limits

- B137: the lower opacity also weakens the grazing sky reflection on the side glass (0.46 / 0.58 of what it was).
- T224: no glint of the sun on glazing beyond the near level (32 m); at 50° against the light the SUV's windscreen at the mid level is still twice the near one.
- T439: trees, palaces and clouds in the paint are shapes, not the real ones; people and other cars are not reflected; from the front in full sun the red still reads pale; a dent keeps the sun's soft glare in blocks of two pixels at 12 m; outside the square the silhouette is only a tall dark band.
- Frame time never measured for T112, T224 or T439 (T439: worth an `ab.mjs` with a bonnet filling the frame, by day and at night). Nothing seen on an iPhone.

## Files

- `cars-vernis.ts` (T439: `VERNIS` colours per world, `VERNIS_NET` range and Fresnel, `vernisNet` GLSL, `teinteProfonde`)
- `cars.ts` (the two car models)
- `decor/phares.ts` (T257: lights at night, the pool of light on the road; `lumiere.md`)

## Checks

One line per test; what each proves in full: `histoire/peinture.md`, "Checks".

- `t439.test.ts` in vitest (T439: the varnish is in the four paint materials with shared uniforms, computed only under 30 m where it has already joined the T38 coat, no step over 3.1 % per 0.2 m; one texture read, behind the lamps' test, off by day; world switches; silhouette continuous; deep tint keeps greys and the order of channels; varnish out on a dent, unchanged at 0)
- `t257.test.ts` in vitest (T257: lights at night on the real fleet; described in `lumiere.md`).
- `node test/cars.mjs` (car close-ups, brake lights)
- `voitures-t112.test.ts` in vitest (T112, the two models' geometry built without a browser: no amber vertex in the brake mask and every tail-lamp red in it, the old ratio let amber in; side glass colour and opacity, windscreen untouched; the ordinary near trim carries the per-vertex material and at least 85 % of its chrome and brushed-metal vertices exist identically in the detailed trim, surround on both sides) …
- `voitures-t185.test.ts` in vitest (T185, B412: mid rim darker at the hub than at the edge on both sides with the same 120 vertices, its mean within 20 % of the far rim, no wheel vertex inside the glazing rule; one baked tint per pane at the mid and far levels and on the hull, each inside the rule; 16 rail triangles on the SUV's mid level only, facing out, on the near rails' line) … Also: `decor/ciel.ts`, `ombres-t185.test.ts`.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/peinture.md` (search it, do not read it whole).
