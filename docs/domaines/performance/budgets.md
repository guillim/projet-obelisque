# Performance: budgets of a view, page size, what every new mesh or material owes

The figures a view must stay under and the rules that keep it there, for any new mesh, texture, material or draw call. What exists before play: `docs/domaines/performance/prechauffe.md`. How a cost is measured: `docs/domaines/performance.md`, "Measuring frame time", and `docs/domaines/performance/mesure.md`. Per-task cost records: `docs/domaines/performance/couts-decor.md`, `docs/domaines/performance/personnes.md`.

## Rules in force

- **Budget of a view at the game camera: at most 150 draw calls and 350,000 triangles** (owner, 25 Dec: « Passons la limite à 150 appels pour voir »; it was 140, the figure older notes and the history use). Checked on the views of `densite.mjs`, `t48.mjs` (`chaud`) and `nuit.mjs`; usual range 290,000 to 350,000 triangles; 400,000 with the people pack in `proches.mjs`. **These are not measured limits** (T1100, `docs/domaines/performance/charge-iphone.md`) **and do not change without the owner's agreement.**
- **No full-screen pass.** `InstancedMesh` everywhere, still geometry merged with vertex colours. An `InstancedMesh` whose count is 0 costs no draw call (Three.js returns before drawing): a mesh that may be needed sits in the scene from load with a count of 0.
- **New objects are in the scene at load, never created at first use** (`demarrage.mjs` fails otherwise): `docs/domaines/performance/prechauffe.md`. The agreed exceptions (secret worlds, HD shop fronts): `docs/domaines/performance/mondes.md`.
- **Fewer drawable meshes (T390; `decor/fusion.ts`, `contact.ts`, `porteurs.ts`, `decor/festival.ts`).** Still pieces of one material go in one mesh, all blob shadows in one sheet, casters out of reach stay out of the shadow map. `t390.test.ts` caps the drawable meshes (104 by day, 109 at night, 118 at the departure, without the people pack): **before raising the cap, merge with `d.fondre`.** The price: a merged mesh is culled whole, about 5 % more triangles sent off screen.
- **What nobody sees is not sent (T391, T432; `decor/fenetre.ts`, `fenetrer`; for people `personnages/pieton-loin.ts`, `personnages/caches.ts`, `personnages/rendu.ts`).** Blocks of a merged mesh out of view, faces turned away, pieces behind the camera or switched off, trees out of view are left out of the draw (`BLOC` 40, `SUITES` 24, `TROU` 32); fountains and palace columns beyond 65 and 90 m, bodies (not heads) of detailed people beyond 4.1 m, coins and balloons when none is near. `t391.test.ts` caps the scenery of the three heaviest night views and fails when the sorting is off. A run is probably a draw of its own inside Apple's driver (up to 24 per mesh): **if a phone shows a cost, lower `SUITES` first.** Rules of the windows: `decor.md`.
- **Density is sized by frame time, not by taste** (T39, rule 3b): 24, 20 then 16 AI cars, 36 parked cars and 600 people were tried and cut.
- **Far silhouettes of the ambient crowd (T155, `personnages/silhouettes.ts`):** one draw call whenever an ambient person is beyond its relay distance in view, which is nearly always; 50 triangles and 52 vertices per far person; the relay is each person's own, from 48 to 54 m (`AMB_LOIN` 48, `AMB_ETALE` 6, `relaisDe` in `concert.ts`; B1558). Rules: `comportements/foule-niveaux.md`.
- **The canvas is opaque (B208; `jeu/monde.ts`, `index.html`).** Three.js 0.187 always asks for `alpha: true`; the game creates the WebGL2 context itself with `alpha: false` and hands it to the renderer, and the canvas has a black CSS background. **A new material must not count on the canvas alpha** (alpha to coverage wrote a partial alpha on its edges and the page showed through). `t80.mjs` checks it.
- **Page size (rule 3b):** any rendering change gives the page-size delta from a build of the parent commit. The game stays one self-contained page; data embedded compactly: `docs/domaines/performance/donnees.md`.
- **GPU texture memory** is read with `node test/charge.mjs` (load stages, one line per texture; a rendering test). Last figures: 94.2 MB and 126 textures measured on 23 Dec, about 98.4 MB computed since T111.
- **A trick is written with its domain,** its cost here: baked shadows and contact (`lumiere.md`), far city, façades, trees (`decor.md`), crowd levels (`comportements/foule-niveaux.md`), character levels (`personnages/rendu.md`), car levels (`voitures.md`), photo pack (`textures-hd.md`).

## Limits

- Views known over the budget: the two views from inside the concert audience, (72, −72) at 90° and 135°, 378,000 to 408,000 triangles at night and Christmas, people at the level their distance asks for (B790); (78, −64) facing 135° at Christmas, over 150 calls with all detail places filled, some 60 to 70 of them people (B745); 47 players in view (B424, `docs/domaines/performance/personnes.md`); 24 night views between 350,000 and 381,043 in the sweep of T391.
- `festival-tentacules` and `festival-feux` are still sent whole: rewritten each frame (B743).
- The sweeps (T390, T391, T432) are software rendering: counts, not frame time. Frame time of the windows was never measured, in emulation or on a phone.
- The texture memory after T111 is computed, `charge` not run since.

## Files

- no source file of its own: `decor/fenetre.ts` and `decor/fusion.ts` are mapped in `decor.md`, `personnages/silhouettes.ts` in `personnages.md`, `concert.ts` in `comportements.md`, `jeu/monde.ts` in `docs/domaines/jeu/boucle.md`

## Checks

- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `chaud` (fast tier: warm-up, budgets), `shots`, `env`, `densite` and `t48` (view budgets), `hd` (guard drops the pack).
- `test/t390.test.ts` (vitest, T390: cap on the drawable meshes by day, at night, at the departure)
- `test/t391.test.ts` (vitest, T391, T399: scenery of the three heaviest night views capped; fails when the sorting is off)
- `node test/t80.mjs` (rendering test, B208: no pixel of the drawing buffer with alpha under 1)

History, measurements and replaced versions: `histoire/budgets.md` (search it, do not read it whole).
