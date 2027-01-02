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

## The match trial page (T1464, `client/essai/`, `npm run essai -- <folder>`)

Same recipe as the load page, for a private artifact: today's `index.html` with `essai/page.ts` in place of `main.ts`, the real match entered as from the map (`sauter(hoteMatch(...))`), nothing lightened, no server. It ends on a screen to screenshot: frames per second, lowest second, share over 20 and 34 ms for entry, play, goals and end; pixel ratio, screen, strokes by what the match made of them, missing packs, detailed faces. The one detour is `jouerTrait` for `match-traits.ts` (counting); the build stops if it is gone.

- **Files shipped:** `essai/paquets.txt` (read off the requests, not guessed) plus the detailed heads of `client/public/match/` (put there by `ranger.py`, never in Git); `fichiers.tsv` is written beside the folder. Limits held by the build: 256 files, 32 MiB each, 64 MiB in all.
- **Host:** the packs need the page's cookie, so the sandbox needs `allow-same-origin`. Match textures and heads need ASTC (`WEBGL_compressed_texture_astc`) and `DecompressionStream`; there is no KTX2 worker or wasm.
- **Checks:** `test/page-essai.test.mjs` (graft, closed network, frame counts, folder). The browser run (844 × 390, sandboxed frame, real touches) is a one-off script, not in the repository.
- **Limits:** never run on an iPhone; a software-rendering frame rate says nothing about one. A match only loads the heads it shows, three at most alive.

History, measurements and replaced versions: `histoire/charge-iphone.md` (search it, do not read it whole).
