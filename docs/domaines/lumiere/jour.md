# Light: the day's sun, tone function and golden hour (`soleil.ts`, `decor/ciel.ts`, `jeu/monde.ts`, `personnages/gens-dores.ts`)

The lights of the day and what every tone-mapped pixel goes through. Shadow colours on the ground: `ombres.md`. Haze and sky: `ciel.md`. Granite and ground sheen: `sol.md`. Stone in the sun: `pierre.md`. People: `gens.md`.

## Rules in force

- **Look: a clear summer afternoon, warm strong sun, crisp long baked shadows (owner, 19 Dec), now a golden hour (T1090, owner, 30 Dec).** Reached with baking, colours and environment-map reflections; never a full-screen pass; WebGPU stays out.
- **One tone function for every tone-mapped material (T91; `glslTons`, `TONS`, `tons` in `soleil.ts`).** Three.js's `CustomToneMapping` is filled by the game: `glslTons` goes into the `tonemapping_pars_fragment` chunk before the first shader compiles, and **the game throws at load if a Three.js bump changes that chunk**. Neutral curve, then contrast, then tint. `tons()` is the same function in TypeScript, for colours that do not go through the shader (painted horizon, blob shadows) and for tests: change both together.
- **Contrast comes from the luminance, with a toe; one factor for the three channels (review of 23 Dec).** Square root of the luminance above `TONS.genou` (0.3 linear), never under the floor set by `TONS.pied` (0.34) in the darks: darks are compressed, never crushed, 1 stays 1, hues do not move. Never a per-channel exponent (it turned sunlit skin and pale shirts orange and crushed a dark-skinned face against the light).
- **Tint:** `TONS.froid` in the darks to `TONS.chaud` in the lights; since T1090 `TONS.dore` replaces them above exposure 1.25 and does nothing under 1 (Christmas, exposure 0.74, keeps `froid` / `chaud`).
- **The shader tells night from day by the exposure**, the only uniform every material shares: day 1.54, night `TONS.expoNuit` (0.4536, absolute), the curve goes from the night dose (`contrasteNuit` 0.1, no tint) to the day dose between 0.5 and 1. A new world chooses its exposure knowing this (`reglagesTons` gives the game's value to tests).
- **Two sets of day lights, and which one to touch (T1090).** `JOUR` (T91's lights: sun `0xffe9c8` × 3.1, hemisphere `0xc2d4f6` / `0xd0c0a0` × 0.5, environment 0.6), `OMBRE_JOUR`, `SOL_SOLEIL_JOUR`, `PIERRE_SOLEIL_JOUR`, `TONS.froid` / `chaud` are **references that baked things, Christmas and the night read: never change them to tune the day.** The live day is `LUMIERES_JOUR` (sun `0xffdca2` × 3.5, same luminance as T91's within 2 %; hemisphere `0xb0c8fc` / `0xdcc090`), `OMBRE_DU_JOUR`, `SOL_SOLEIL_DU_JOUR`, `TONS.dore`, `AIR.soleil`, the day sky and a people term multiplied by `uJour`. The values before T91 are kept as `T36`.
- **Night and Christmas must not move when the day is tuned:** `t1090.test.ts` compares every value a world switch sets with a record taken before the adoption. Traps met: changing `JOUR` or `TONS.froid` / `chaud` changed Christmas and the baked far city at night; the night's foliage is set as a ratio to the scene's day lights, so the same ratio is applied back in `eclairerFeuillage`.
- **Foliage is lit outside the scene lights and follows by ratio:** `rapportT36` (each light against its T36 value) and by day `rapportDore` (each golden light against `JOUR`'s). Details: `arbres.md`.
- **Materials that light themselves read the scene's lights every frame** (`LUM`, `personnages/materiaux.ts`); the crowd's environment share is counted against `T36.env`, not the scene's value at load. Details: `gens.md`.
- **The punch is taken on the ground and the walls, not on people:** fill light (hemisphere 0.5, environment 0.6) stays where the crowd gains were fitted; a weaker fill dropped faces in shade and against the light to 59–88 % of their brightness.
- **Grey granite, a little warm (owner, 23 Dec): red − blue on sunlit slabs 12 to 18, still grey, not beige or pink, green not below blue.** `GRANIT_ROUGE_MOINS_BLEU` (15), `teinteGranit`, calibration `GRANIT_MESURE`, shared uniform `solSoleil` (neutral at night). By day since T1090 the uniform takes `SOL_SOLEIL_DU_JOUR` (adds green and no red: with `teinteGranit` under the golden sun the slabs went salmon). A target of 18 gave 17 to 21: refused. `ressemblance.mjs` holds the limit ≤ 18. One box measured 19 after T1090: accepted with the adoption.
- **The sun's reflection on the ground keeps 60 % by day only** (`solReflet`, shared uniform; `sol.md`): whole, it was a beige sheet 30 m wide towards the sun.
- **What does not go through the tone function must be given its result:** the painted horizon (`lointain.ts`, not tone-mapped) takes as colour what `tons` does to the haze and gets it back after a night; blob shadows use an exponent computed from `tons` (`taches.md`).
- **The golden tone tint bounds what the sky canvas can render** (a canvas white comes out 248 / 244 / 236, a pale blue at 218 at most): haze colours (`AIR.froid`, `AIR.chaud`) must stay under that bound or a seam shows on the horizon (`t295.test.ts`).
- **People under the golden day (T1090; `personnages/gens-dores.ts`, `GENS`):** three terms at the end of the near people's shader, each multiplied by `uJour` (1 by day only): golden rim against the light (`GENS.lisere`), warm bounce from the paving on faces turned down, clothes less saturated in the shade (skin untouched). `proches.ts` holds one line. Crowd bodies and cars only follow the scene's lights.
- **No painted detail on façades for the golden hour** (shadow line under mouldings, rain streaks, warm foot lines: not visible at the game camera, removed, B1525). No painted cumulus.
- **Cloud shadows:** never baked (tried and removed by T91); moving ones read by every lit material since T436 (`sol.md`).
- **Grade (T37):** Neutral tone mapping (ACES and AgX compared and not kept), no full-screen pass; ground paints grey since T42.
- **To go back on the golden hour:** `git revert` of the merge commit of T1090; frame time on iPhone is the open question (owner: merge, see later if it slows the app).

## Limits

- Brightness spread stays under 0.20 on six of ten day views (reference shots 0.24–0.29): the ground's sun-to-shade ratio carries the picture.
- Still on T91's sun: the baked wall shadows, place packs (B1526).
- `TACHE_SOL` was tuned on T91's shadow: a blob is less blue than the ground's shadow (blue / red 0.816 to 0.864, 4.9 screen levels at most), held by `t200.test.ts`. `OMBRE_FONCE_JOUR` was fitted again by T1160 (closes B1527).
- The warm tint multiplies red by 1.03 in the highlights: a white above 2.29 times the scene's white clips by 3 % at most.
- B225 (crowd against detailed people) is closed without a new measurement (`t83.mjs` not run). Only one of the pack's five models is dark-skinned: faces were measured on one.
- Not verified: an iPhone; frame time with the packs (T91: no timing run; T1090: software rendering without pack, two of three views unreliable); the game without the photo pack; car reflections under the new sky; places other than rue Royale and the Tuileries; the rendering tests whose constants T91 and T1090 move (`ressemblance`, `t81`, `t84`, `t80`, `reflets`, `nuit`, `contact`, `t48`, `lointain`, `hd`, `sol`, `t83`, `regression`).

## Experiment: the "pellicule" pass (T1441), off by default

`?pellicule` in the address (before the `#`) draws the scene in linear light into a half-float target with 4 samples, then one full-screen pass adds bloom, applies `glslTons`, a light vignette and a fine grain. It was authorised to question the "no full-screen pass" rule, which **still stands**. Without the flag: no target, same programs (125, 130 and 131 on both builds), same picture as the base to 14 pixels by day and none by night.

- What the game mixed in screen colours (fog, painted horizon, additive glows, puddles) goes back to scene light through `inverse` / `scene`, the inverse of `tons`. A new material that writes a screen colour must use `toneMapped: false` and the `colorspace_fragment` chunk, otherwise it is wrong in this mode only.
- Measured in software rendering: +8 draw calls, +5 programs (the budget of 127 is already full), +7,348 bytes of page; frame time +0 to +17 % depending on view and run, noise ±10 %. Software rendering says nothing of a phone's memory bandwidth, the real risk.
- **Not tried on an iPhone.** Not adapted: the washed doorstep (`caracteres/gardienne-sol.ts`). Not looked at: Christmas, snow, photo mode, other places. Figures: `PROGRESS.md`, T1441.

## Files

- T1441: `client/src/pellicule.ts` (flag, `PELLICULE_REGLAGE`, `inverse`, `tracer`)

- T1090, golden hour: `personnages/gens-dores.ts` (the people's three terms, `GENS`); in `soleil.ts`: `LUMIERES_JOUR`, `rapportDore`, `OMBRE_DU_JOUR`, `SOL_SOLEIL_DU_JOUR`, `TONS.dore`; in `decor/air.ts`: `AIR.soleil`; in `decor/ciel.ts`: `NUAGES_DORES`, `partNuage`, `pixelDore`
- `soleil.ts` (T254: night stone, `PIERRE_NUIT`, `pierreDeNuit`, `facteurPierreNuit`; sun direction, shadow tint, state of the dynamic shadow; T91: day lights `JOUR`, tone function `TONS`, `glslTons`, `tons`, granite tint)
- The sky, environment map and sun light are in `decor/ciel.ts` (map in `decor.md`). `hautOmbre` (T1249): in a place with a relief the sun's shadow map rises with the player's ground, by whole texels; 0 elsewhere. Test: `client/test/t1249-ombre.test.ts`.

## Checks

One line per test; what each proves in full: `histoire/jour.md`, "Checks".

- `t1090.test.ts` in vitest (9 tests on the real modules and world switches, the scenery piece that holds the lights registered as in the game): night and Christmas give, value for value, the lights, hemisphere, fog, exposure, shared uniforms, foliage lights and tone function recorded on `main` before the adoption, and the golden day comes back after each; `JOUR`, `OMBRE_JOUR`, `SOL_SOLEIL_JOUR` … Also: `t295.test.ts`, `lumiere.test.ts`, `t200.test.ts`.
- `t1441-pellicule.test.ts` in vitest: flag off, one render to the screen and shader texts unchanged; flag on, order and sizes of the passes, fog restored; round trip of the inverse under 0.01.
- `node test/ressemblance.mjs` (T42, the two viewpoints of the owner's photos, captures in `qa/t42/`; slabs and cobbles in the sun read grey granite (red − blue ≤ 18, owner, 23 Dec; 12 before), the underside of the fountain basin reads dark green bronze; 3 checks)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `sol`, `saison`, `dorures`, `lointain` (baked sun, haze), `t48` (cream stone), `cars` and `t47` (paint, glass), `hd`, `env`, `demarrage` (shadow cut and restored), `perf`, `shots`, `regression`.

History, measurements and replaced versions: `histoire/jour.md` (search it, do not read it whole).
