# Light: shadows on the ground, baked and dynamic, and who receives them (`soleil.ts`, `porteurs.ts`, `decor/sol-texture.ts`, `shared/concert.ts`, `personnages/materiaux.ts`, `cars.ts`)

The single shadow colour, the dynamic shadow map and the baked shade read by ground, kerbs, people and cars. Blob and contact shadows: `taches.md`. Shadows on walls: `pierre.md`. How the bake is painted: `docs/domaines/decor/sol.md`.

## Rules in force

- **One shadow colour on the ground (T81; `OMBRE_SOL`, `ombreUniquePars` in `soleil.ts`).** The baked shadow is a coverage channel of the ground texture; the ground shader lights the ground as in full sun, then takes it from its sunlit colour to that colour × `OMBRE_SOL` by what is left of the sun: **the smaller of the baked coverage and the dynamic shadow** (read back from the light colour Three.js hands to `RE_Direct`, which the material redirects), so a shadow inside another never darkens twice; the sun's highlight goes with it. One shared uniform, linear: by day `OMBRE_JOUR` 0.19 / 0.21 / 0.26 as reference and `OMBRE_DU_JOUR` live since T1090 (`jour.md`); lighter at night (set by `basculerNuit`). Red is kept close to blue because the foot of the tone curve darkens and blues shadows on screen.
- **Kerbs read the same block** (`ombreUniquePars`), baked and dynamic. Tree shade is a coverage of 89 %, not 100 %.
- **The shadow on dark ground is lifted (B173, T115, T295; `OMBRE_FONCE`, `OMBRE_FONCE_JOUR`, `ombreSurSol`, `SOL_FONCE`, `solFonce` in `soleil.ts`).** The tone curve's foot darkens and blues a shadow more on dark ground: the shadow colour is multiplied per channel by 1 + r × (gain + carre × r), r = what the ground's luminance lacks to reach the threshold (0.44 by day, 0.5 at night and Christmas with `carre` at zero: same shader line), fitted with `tons` so that every ground keeps on screen the slabs' shadow-to-sun ratio. `eclairer` sets the old values back at night and at Christmas. `lumiere.test.ts` holds it; under the golden shadow the gap is known and held at measured figures (B1527).
- **Ground shadows are baked for the sun of `SH` (T36: west-south-west, 30° high):** painted opaque at half resolution into one coverage layer (statics, trees with sun flecks, crêpe truck, parked cars since T172; lamps computed apart since T81), so overlaps never darken twice.
- **One single 1024 px dynamic shadow follows the player** (people, cars, traffic lights, Vauban barriers; not the many small posts). Whoever has none (out of the near level or of its reach, concert front rows, everyone when the perf guard cuts it) stretches its blob away from the sun instead (`taches.md`).
- **Casters are marked and sorted (T390; `porteur`, `trierPorteurs` in `porteurs.ts`):** a mesh is left out of the shadow map when none of its copies can reach the picture; `userData.muets` = number of its last instances left out, set each frame by `cars.ts` for near parked cars beyond `GAREE_PORTE` (9 m, hysteresis 5 m, T1080, `voitures.md`). People's shadow is drawn with 1,100 to 1,200 triangles (T391: the light list of body and hair in the shadow pass only; `personnages.md`).
- **The cast shadow starts at the shoes (T396; `BIAIS`, `ecartOmbre` in `soleil.ts`):** offsets −0.0003 and 0.01 m leave 6 cm, hidden by the shoe (the old ones left 26 cm of sunlit ground). Possible because ground, kerbs and paint receive the shadow without being in the map; only the Vauban barriers do both (no acne seen). People, cars and walls do not receive the dynamic shadow, so nothing can leak on them; zone ground takes the same light.
- **People receive the baked shade (T74, T78; `OMBRE_U` in `decor/sol-texture.ts`, `ombreRecue` in `personnages/materiaux.ts`):** the half-resolution layer kept as one small single-channel texture, read once per vertex at the ground point the same sun ray reaches; it cuts the direct sun only.
- **Only on the square (T220, B455; `partSoleil`):** outside it people, crowd bodies, far silhouettes and carried objects get full sun, joined over 2 m (the layer repeated its edge), as cars and debris do.
- **Cars receive it too (T200, B172 car half; `ombreCuite` in `cars.ts`):** same layer and ground point, once per vertex, cuts the direct sun and the clear coat's sun lobe, never the ambient or the sky reflection; full sun outside the square and in the air; parked cars step out of their own baked shadow. **A new lit car material must be wrapped in `ombreCuite`, and every material sharing its program with it** (`ombre-t200.test.ts` counts them).
- **A ground map is only right for what is lower than the caster.** The concert stage's shadow (T118, closes B98, B228; `ombresScene` in `shared/concert.ts`, pure, from `PORTIQUE`, `ENCEINTE_H`) is painted with the statics by `decor/sol-texture.ts`: backdrop full, towers and truss half coverage, lights, speakers. **The deck (1.2 m) is painted after the people's layer is taken**, or the singer standing on it would be in shade. Nothing at run time.
- **The deck's own shadow on people is computed in their vertex shaders (T200, B297; `ombrePlateau`, `PLATEAU_BORD` in `soleil.ts`):** the deck is one upright box; a vertex under its top is in shade when the ray rising to the sun crosses the footprint before that height; soft over 0.4 m and over the 10 cm under the top. **Same lines in the four reads** (near bodies of profiles and pack, crowd bodies, far silhouettes, carried things): constants only, no uniform. Cars do not take it.
- **Shade in a street canyon (T260, T271; `ROYALE_REBOND`):** a zone almost all in cast shade does not bake a full shadow; rule in `pierre.md`.
- **Under a car the contact tile has a full floor with the four tyres painted in it** and its tint is the shadow's raised to `CAISSE_FORCE` (T396; `taches.md`).

## Limits

- Only the ground and the kerbs take the single colour from the dynamic shadow; the Vauban barriers, the only other receivers, keep the old blue one (B172).
- People's copy of the layer lacks the thin lamp shadows; the unlit crowd materials did not read it at T74 (B156; the old text does not say whether later crowd materials closed it).
- Below 0.12 of ground luminance the shadow still falls and blues; the lift for setts and asphalt is computed, not measured on screen. Kerbs, road paint, far grounds and zone packs' grounds are not darkened by `SOL_JOUR`; the hub's far roadway `royale-chaussee` keeps the old lift.
- Stage: stairs, keyboard and amplifier cast nothing; the shadow does not move with the banner. Not looked at in a browser: a player on the deck, the mantle onto the stage, a pack body in the deck's shade.
- `t81.mjs` figures date from before T91. Frame cost of the per-vertex reads (people's layer, deck: about twenty scalar operations per person vertex) not measured.

## Files

- `soleil.ts` (T254: night stone, `PIERRE_NUIT`, `pierreDeNuit`, `facteurPierreNuit`; sun direction, shadow tint, state of the dynamic shadow; T91: day lights `JOUR`, tone function `TONS`, `glslTons`, `tons`, granite tint)
- `porteurs.ts` (T390: `porteur` marks a mesh that casts the dynamic shadow, `trierPorteurs` leaves it out of the shadow map when none of its copies can reach it; `userData.muets` on a mesh: number of its last instances left out of the shadow map, set each frame by `cars.ts` for the near parked cars beyond `GAREE_PORTE`, 9 m, hysteresis 5 m, T1080, `voitures.md`)

## Checks

One line per test; what each proves in full: `histoire/ombres.md`, "Checks".

- `lumiere.test.ts` in vitest (B173, T115, refitted in T295 for the darker day ground: the model returns the slab shadow measured on screen within 4 levels; the slabs keep the shadow-to-sun ratio of before T295 within 4 % per channel; from pale slabs down to dark asphalt, day gain included, the shadow keeps 0.96 to 1.06 times the slabs' on-screen share and 0.97 to 1.05 times their blue over red) …
- `ombre-t200.test.ts` in vitest (T200; B172: `voitures.md`; B297: the deck lines taken from the real hook of the near bodies and run: shade in the 2 m east and 0.8 m north strips up to the height the deck hides, sun beyond and on the sun side at every height; on a grid around the deck, full shade wherever the rising ray crosses more than 0.4 m of footprint and full sun where it misses it) …
- `node test/t81.mjs` (T81: one shadow colour, no shadow darker inside another, lamp shadow edge; described in `decor.md`)
- `t396.test.ts` in vitest (T396, 12 tests: shadow offset under 7 cm, every tyre of the three cars in the full tile, the motorbike's two, a car in the air, dust area under the old one, tyre smoke normalised by day, opened objects in one piece with their people and shadow, no flicker at the threshold).

History, measurements and replaced versions: `histoire/ombres.md` (search it, do not read it whole).
