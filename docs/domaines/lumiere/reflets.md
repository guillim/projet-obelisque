# Light: reflections of the sky, the environment map, the Seine, mirrors (`decor/ciel.ts`, `decor/reflets-ciel.ts`, `decor/sud.ts`, `cars.ts`, `cars-vernis.ts`, `zones/rives.ts`, `tools/lieux/commun/vitrage.py`)

Everything that returns the sky or the scene without a render pass. The sky canvas and the fill light: `ciel.md`. Palace glass with its room and columns: `pierre.md`. Puddles: `sol.md`. Metalwork: `objets.md`. Cars' paint and glass in detail: `voitures.md`.

## Rules in force

- **Sky reflections without any extra pass (T38).** No camera, no render target, no planar reflection: the environment map, a small dome image, or a ray met with a few known planes.
- **A material that must reflect holds the environment map itself:** in Three.js 0.187 a material's `envMapIntensity` is ignored unless the material has its own `envMap` (otherwise the scene's intensity, 0.6, applies). `vcMetal`, car glass and fountain water get `scene.environment` as their `envMap`.
- **Car paint keeps its standard base at all three detail levels (no hue jump at the switch) and gets a cheap clear coat in the shader (`vernis` in `cars.ts`):** the environment sample already read for the base, re-weighted by a coat Fresnel, plus a sharp sun lobe, no extra texture read. `MeshPhysicalMaterial` clearcoat was tried and rejected (+ 5–7 % with the bonnet filling the frame, washed-out hue).
- **Car paint reflects a computed square (T439; `cars-vernis.ts`).** `eclairer` calls `vernisDuMonde`: **a new world needs its line in `VERNIS`.** Paint takes a neutral ambient light (green channel of the environment and hemisphere light). **The environment map must not be read sharp for paint:** its sky is tinted for the fill light (magenta on red).
- **Car glass is a tinted mirror** (metal, vertex colour = facing reflectance; side windows lower and more transparent since T112); the far car levels use a baked sky tint for glass.
- **Street and palace windows:** the environment reflection is boosted only where the ORM mask says glass, and the normal is tilted up so they return sky rather than the horizon band (zones keep this T38 formula; the palaces' own glass: `pierre.md`). Gold gets one broad sun lobe (a dot product) in `vcMetal`.
- **Sharp reflections follow the photo sky (T244, B186; `decor/reflets-ciel.ts`).** The environment map is not rebuilt: **only its two sharpest levels (0 and 1, roughness under about 0.1: glass, gilding, race-car lacquer) are rewritten in place, upper half only,** while the photo fades in. Levels 2 to 5, which light ground, façades and people, are never touched: no body colour and no fill light moves.
- **How, and what not to undo:** `toileEnv` paints the photo version of the environment canvas in bands with **one gain for the three channels** that keeps the painted sky's luminance (a gain per channel turned the clouds blue). **The painted canvas is read once at load, never in play** (a read-back in play stopped the image 6 to 18 ms). The sampling loop is one plain function on floats only (a branch per cube face, or a value integer on one face and float on the next, made the engine compile it again in play). At most two slices of 4,096 texels a frame with `texSubImage2D`, at most 2,048 directions per slice; level 1 takes a 9-point lobe. Both skies stay in memory on the CPU side so the night gets the painted sky back at once; the whole map goes in one image at a change of world.
- **The Seine is one unlit fragment shader kept as cheap as flat ground (T38; `decor/sud.ts`, material `t38-seine`):** two slope reads with per-vertex coordinates, first-order reflection, the sky read from a small stereographic dome image built once at load (no atan/asin per pixel), quay-wall reflection without division, capped Fresnel and sun glint by repeated squaring, fog. The far ground is split along the banks so the water shows. Turquoise in front of the square (owner, 19 Dec).
- **It changes tint eastwards (T503; `SEINE_EST`, `uEst`):** past x = 110 it blends over 220 m into brown-green and mirrors the bank under a veiled sky, its level drops from −2.6 to −6.5 m (same slope in `facade_quais.py`). Same program, everything per vertex; 0 at night and at Christmas.
- **One Seine for every river place (T824; `EAU_EST` in `decor/sud.ts`, `eauDuLieu` in `zones/zones.ts`, `rives` in `zones/rives.ts`).** The client draws any pack material named `z-seine` with the square's `t38-seine` (no pack rebuilt, the pack's colour ignored); each sheet's banks go in its unused `uv`. East of the square: other ripple scales, dark green-brown water (`EAU_EST.eau`), a more veiled sky, the bank mirrored only at its foot, the sun's trail reaching the horizon; all weighted by `vEst.x`, 0 in front of the square, at night and at Christmas. Never derive river water from the fountains' `eau-bassin` (a slope map of four sines repeating every 10 m: a lozenge cloth seen from a parapet). Three texture reads per pixel, no blending, no program added.
- **Real mirror through a pierced bay, in a zone (T453; `tools/lieux/commun/vitrage.py`, zone `havre`).** Flat glass in the environment map shows one tone of sky that barely moves: the bay is pierced and a painted panel of the building opposite stands behind it at the mirrored distance, the real sky above; exact parallax for two triangles per façade. The pane is blended over it in the same mesh, on `nappe-eau` (unlit, two draw calls because two-sided). **Not for a façade without room behind** (a zone wall that must keep its backing wall).

## Limits

- Middling roughness (level 2 and over: ordinary cars, matt paint, part of the F1 paint) keeps the painted sky; the clear coat of ordinary cars does not follow the photo (it reuses the paint's sample at roughness 0.32; a second sample per pixel is not worth its cost).
- People and cars are in no reflection (Seine, mirrors of T453, windows).
- River ripples: some parallel bars remain at mid-distance (self-similarity 0.69 against 0.91 for the old water).
- Not verified: frame time of T503, T824 and T244's arrival on a phone (Mac GPU only: longest task median 1.75 ms); the 24 s fade was measured, not watched; `t80`, `reflets`, `hd`, `nuit`, `noel` not run since; an iPhone.

## Files

- `decor/reflets-ciel.ts` (T244: the photo sky written into the two sharpest levels of the environment map, in slices)
- The sky, environment map and sun light are in `decor/ciel.ts` (map in `decor.md`).
- The Seine is in `decor/sud.ts` (map in `decor.md`).

## Checks

One line per test; what each proves in full: `histoire/reflets.md`, "Checks".

- `client/test/t824-eau.test.mjs`: the five river packs draw with `t38-seine` and know their banks; self-similarity of the ripples against the old water as witness; the square's scales, reads and turquoise unchanged.
- `node test/reflets.mjs` (T38 sky reflections: the Seine visible, turquoise and moving, palace windows (since T84 measured on an end pavilion, whose glass is in the sun: 8.2 % of the façade in sky blue, it fails under 4 %; the loggia glass, in shade, is checked by `t84.mjs`), car clear coat and glass, no hue jump of the car paint between 31 and 38 m, fountain curtains still falling, gilded pyramidion in the sun) …
- `reflets-t244.test.ts` in vitest (T244, B186: cube directions, slices that cover the upper half of the two levels once and never the lower half, half-float mix exact at both ends, the painted sky given back, at most two slices a frame, the whole map in one image at a change of world, at most 2,048 directions per slice) … Also: `teinte-t244.test.ts`.
- `node test/t80.mjs` (browser step, owner's yes: shaded sides and water measured against the base).

History, measurements and replaced versions: `histoire/reflets.md` (search it, do not read it whole).
