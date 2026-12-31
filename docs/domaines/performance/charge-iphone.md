# Performance: load limits on a real iPhone, the « Test de charge » page (`client/charge/`)

Owner, 30 Dec (T1100): find the load from which the game stutters on a real iPhone, his first, then others. Publishing the page: `livraison.md`. Budgets: `docs/domaines/performance/budgets.md`.

## Rules in force

- **The budgets (350,000 triangles, 150 draw calls; `BUDGET` in `charge/paliers.ts`) are not measured limits, and do not change without the owner's agreement.**
- **The page.** « Test de charge », a claude.ai artifact private to the owner: https://claude.ai/artifact/PTQV2DGHpGWyjdFLqVHqsA (update: `livraison.md`; build: `npm run charge`). It is the game's own `index.html` with `client/charge/page.ts` in place of `main.ts`: same scene, eye-level view of the bench, ratio chosen by the game, photo and people packs loaded. **The published game does not contain it** (same bytes with and without); the page is grafted onto today's `index.html`, or the build stops.
- **Four ramps, each from the normal scene:** triangles (copies of the game's near car, instanced, five calls whatever their number), draw calls (pyramids of 4 triangles, material and shape changing from one call to the next), pixels (same scene, higher ratio), shadows (posts within the ±24 m of the shadow map: one draw in the map, one in the image). Triangles and calls are what Three.js counted for the whole image, shadow map included.
- **Step:** 4 s, the first ignored (`IGNORE`, `MESURE`). Load × 1.35 until it stutters (`PAS_RAPIDE`), then halving down to a 5 % gap (`FINESSE`). **Stutters:** more than 5 % of images over 20 ms (`PART_LENTE`, `IMAGE_LENTE`), on two passes of the same step. The ramp stops at the first step under 30 fps (`SOUS_30` 29.5, seen twice), at one image longer than 2 s (`IMAGE_BLOQUEE`), or at the ceiling (`PLAFOND`: 4 M triangles, 4,000 calls, 8.3 M pixels, 3,000 calls for shadows).
- **Before:** the normal scene must hold 60; otherwise the page says so and asks to turn Low Power Mode off, with « Mesurer quand même ». 45 s of rest between ramps (`PAUSE`). Optional: 10 min at 70 % of the triangle limit found, minute by minute (`MINUTES_CHALEUR`, `PART_CHALEUR`).
- **Kept on the phone** (`localStorage`, `obelisque.palier`) after each step: a page reloaded by Safari shows the last step that held and goes on with the next ramps. Leaving the tab stops cleanly. **Nothing goes out:** `isole.ts` answers 404 to everything but the packs beside the page.
- About 7 min, 17 with the heat test (an estimate).
- **Recording a result:** the copied text goes in the table below with model, iOS version, date. The page marks as worthless what does not come from an iPhone, and `?court` (shortened steps, for trying the page): **never copy those here.**

| Model | iOS | Date | Triangles 60 / 30 | Calls 60 / 30 | Pixels 60 / 30 | Shadows 60 / 30 | After 10 min |
|---|---|---|---|---|---|---|---|
| none yet | | | | | | | |

## Limits

- 60 fps is the screen's cap: the page gives the load where images start to be missed, not the time left on each.
- Each ramp loads one thing at a time; loads add up in the game.
- The step under 30 is met on a phone warmed by the previous ones.
- The old text said the ramp stops "at an image longer than 1 s"; the code says 2 s (`IMAGE_BLOQUEE` 2000), which is what is written above.

## Files

- `client/charge/` (T1100, page apart, `npm run charge`): `page.ts` (order of the imports), `isole.ts` (closed network), `trame.ts` (image loop), `paliers.ts` (steps, limits, resuming; pure), `charges.ts` (the four loads), `pilote.ts` (the measurement), `carnet.ts` (notebook on the phone), `resultat.ts` (words and copied text), `modeles.ts` (list of models), `ecran.ts` and `ecran.html` (screens), `greffe.ts` (the page made from `index.html`), `vite.config.ts` (build)

## Checks

- `test/page-charge.test.ts` (vitest, T1100, no browser: choice of the steps, limits seen twice, stop under 30, ceilings, notebook read again after a reload or a crash, words and margins), `test/page-charge-html.test.mjs` (T1100: the page is grafted onto today's `index.html`, or the build stops; the game does not know it; only `tex/` goes through)

History, measurements and replaced versions: `histoire/charge-iphone.md` (search it, do not read it whole).
