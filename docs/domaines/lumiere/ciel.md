# Light: the day sky, the haze and the fill light it gives (`decor/ciel.ts`, `decor/ciel-photo.ts`, `decor/air.ts`, `tools/tex/ciel.py`, `lointain.ts`, `decor/arbres-loin.ts`)

The painted and photo skies, the day haze and the environment map's fill light. Reflections that read the sky (cars, Seine, glass, sharp levels of the environment map): `reflets.md`. Night and Christmas skies: `nuit.md`, `noel.md`. The far city itself: `docs/domaines/decor/lointain.md`. Lights and tone function: `jour.md`.

## Rules in force

- **Painted sky on a 2048 × 512 canvas, upper hemisphere only** (the sphere repeats the horizon row below), computed at 1024 × 256 then enlarged; the environment map is generated from it; the Seine and the glass read the same canvas, so reflections follow its shapes.
- **The game camera only sees the first 12° of sky:** a luminous band of about 4°, warm towards the sun, then a blue that deepens fast. A wider pale band (16°) covered all the visible sky and read as a whitish strip.
- **The sky's last row is the haze colour of each bearing, so the far city fades into it (T295).** The table `CIEL` is written in screen colours and converted by `versToile` (the inverse of the tone function, by iteration: the sky material is tone-mapped). `t295.test.ts`: the canvas returns the haze colour on screen within 1.6 levels. Since T1090 haze colours must stay under what the golden tone tint lets the canvas render (`jour.md`).
- **No painted cumulus, ever again** (removed by T80 as torn paper, painted again and removed by T295 pass 2 as airbrushed sausages; T1090 kept none): a sky canvas has 5.7 pixels per degree, shown enlarged about 3.5 times, so a painted cloud cannot have a crisp sunlit edge. Only T80's thin high wisps (fractal noise stretched along the wind) and a low soft bank far away.
- **Photo sky (T80 stage 3, B174, owner's go on 22 Dec; `decor/ciel-photo.ts`, `tools/tex/ciel.py`).** A CC0 photo (Poly Haven "Kloofendal 48d Partly Cloudy (Pure Sky)") replaces the painted sky after play starts, when the optional pack arrives (`textures-hd.md`). Offline: turned so its sun is at our sun's bearing, its own sun erased (it stands at 47°, ours at 30°), its blue brought to the painted sky's by one curve per channel (white stays white; a plain gain per channel turned the horizon cyan). In the page: decoded off the main thread, our sun and a haze veil over the last 5° drawn on it, **sent to the GPU 16 rows per frame, faded in over 24 s on a second transparent dome that exists from load** (so it goes through the warm-up: one more program at load, none in play) and is removed at the end; the painted sky's texture is freed.
- **The photo's file is never retouched for a new light:** the page multiplies its canvas when the pack arrives, in slices, nothing per frame: `accorderCiel` (T295: blue gradient and the same horizon band), `relumerCiel` (T1090: eight slices of 131,000 pixels; a cloud, found by `partNuage`, a wide ramp so its edge is not cut out, takes only 40 % of the gradient and is relit below its own white: cream where bright, mauve underneath, `NUAGES_DORES`, `pixelDore`; a golden glow of ± 47° by 19° round the sun's azimuth, `lueurDoree`). A wider, stronger glow gave a flat clipped cream sheet with paper-cut cloud edges and no blue left.
- **The environment map is NOT rebuilt in play** (a PMREM pass would hitch): the fill light on ground, façades and people is the painted sky's. Its sky half is brought back, channel by channel, to the mean of the T36 sky (`TEINTE_T36` in `ciel.ts`), so repainting the sky never moves the fill light. Sharp reflections do follow the photo since T244 (`reflets.md`).
- **The Seine's dome image is recomputed from the photo, in slices, into the same texture** (the night keeps the right day image); it takes the same tint and reads the sky 10° above the horizon so the water stays turquoise at the game camera.
- **Day haze replaces Three.js's fog (T295; `decor/air.ts`: `AIR`, `poserAir`).** The four fog blocks are replaced before the first compile (called beside the tone function in `jeu/monde.ts`; **it throws if a Three.js bump changes them**). **The day is told by the sign of `scene.fog.near`:** negative = day air; positive = the old smoothstep fog and plain colour, which night and Christmas set through `eclairer`, unchanged. A new world keeps a positive `near`.
- **The veil rises as the square of the distance:** x² / (x² + `AIR.moitie`²), x = distance − `AIR.debut` (40 m, 560 m; `scene.fog.far` holds the square by day): zero to 40 m, under 0.15 % at 60 m, half at 600 m. A veil from 25 m in x / (x + 520) washed out the palaces' relief and greyed the darks. Since T1090 the squared half distance is multiplied by 1 − `AIR.soleil` (0.88) × the sun lobe: denser towards the sun only (`voileAir(d, cos)`).
- **The haze colour turns with the bearing:** `AIR.froid` away from the sun to `AIR.chaud` in its azimuth, by cos² of the horizontal angle, per pixel from a two-component varying linear in position. Fog is laid after the tone function: **these are screen colours.**
- **A material that writes its own fog must call `airVoile()` and `airCouleur()`** (`lointain.ts` and `decor/arbres-loin.ts` do; `t295.test.ts` refuses any other source file that writes a fog). TypeScript twins for tests: `voileAir`, `lobeAir`, `couleurAir`.
- **Cost per fogged pixel by day:** one vec2 varying, two divisions, about 24 additions and multiplications, no texture read, no exponential; T1090 added a max, three multiplies, a dot product and a division. Any line added here is paid on every fogged pixel.

## Limits

- Around the sun the photo is a wide pale glare. The painted horizon (`lointain-panorama`) keeps a neutral material colour and does not take the warm bearing (B621).
- The fill light after T295 and T1090 was not measured (the environment map is still brought to T36's mean); the environment map and car reflections under the golden sky were not looked at.
- Not verified: frame time of the haze (recommended at T295: `ab.mjs` on eye-level, oblique, island and west-avenue views); the arrival of the photo sky frame by frame; the game without the photo pack under the golden hour; rue Royale and the Tuileries with the darker square; an iPhone; the rendering tests that read these colours (`ressemblance`, `t80`, `t81`, `t84`, `lointain`, `reflets`, `sol`, `saison`, `contact`, `t48`, `hd`, `nuit`, `regression`, `shots`).

## Files

- T1090, golden hour: `personnages/gens-dores.ts` (the people's three terms, `GENS`); in `soleil.ts`: `LUMIERES_JOUR`, `rapportDore`, `OMBRE_DU_JOUR`, `SOL_SOLEIL_DU_JOUR`, `TONS.dore`; in `decor/air.ts`: `AIR.soleil`; in `decor/ciel.ts`: `NUAGES_DORES`, `partNuage`, `pixelDore`
- `decor/air.ts` (T295: day haze: settings `AIR`, `poserAir`, GLSL `airVoile` / `airCouleur`, twins `voileAir`, `lobeAir`, `couleurAir`, `versToile`); in `decor/ciel.ts`: `CIEL`, `accorderCiel`; in `soleil.ts`: `SOL_JOUR`, `OMBRE_FONCE_JOUR`, `solFonce`, `SOL_FONCE`, `SOL_FONCE2`; in `contact.ts`: `tachePave`, `TACHE_PAVE`.
- The sky, environment map and sun light are in `decor/ciel.ts` (map in `decor.md`).

## Checks

One line per test; what each proves in full: `histoire/ciel.md`, "Checks".

- `t295.test.ts` in vitest (T295, 10 tests: the four real fog blocks replaced once, a changed block throws; night and Christmas keep the smoothstep fog and plain colour, and the ground gain, shadow lift and blob tint of before, through the real `eclairer`; no source file writes a fog of its own; the veil is zero to 40 m, under 0.15 % at 60 m, 3 to 13 % from 150 to 250 m, over 27 % at 400 m) …
- `t436.test.ts`, `t1090.test.ts` in vitest (clouds; worlds unchanged by the golden hour: `sol.md`, `jour.md`); `node test/t80.mjs` (browser step, owner's yes: fill light equal under painted and photo sky).

History, measurements and replaced versions: `histoire/ciel.md` (search it, do not read it whole).
