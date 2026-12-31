# Performance: what people cost, players, pedestrians and crowds (`personnages/charge.ts`, `lots.ts`, `envoi.ts`)

Frame-cost rules of the character renderer: load of a full square, batches, uploads, allocations. How people are drawn: `personnages.md`. Crowd levels and places: `comportements/foule-niveaux.md`, `comportements/foule-corps.md`. Guard and crowd places by pixel ratio: `docs/domaines/performance/finesse.md`. Per-task cost records: `histoire/personnes.md`.

## Rules in force

- **A full square stays light (T184, `personnages/charge.ts`; owner, 22 Dec: detail far away gives way first, the number of people stays).** Each frame the renderer counts players and pedestrians in the picture within 32 m of the camera (`CHARGE_D`; crowd people are not counted, so the concert does not move it); from 20, 28 and 38 people (`SEUILS`) it enters notch 1, 2, 3 and leaves 3 people lower (`MARGE`); the shown level follows at 2 notches per second (`VITESSE`), so bodies change one at a time, at once after a clock jump. Per notch (`CRANS`): detailed bodies, which alone cast a real shadow, 6 / 4 / 3 / 2; third level from 18 / 12 / 7.5 / 0 m for a pack body; middle level of people held far (`Pose.loin`) under 7.5 / 5 / 0 / 0 m; crowd people drawn as full people no ceiling / 12 / 6 / 6. At notch 0 every factor is exactly 1. **No mesh, material, texture or program is added when the square fills.**
- **Never more than six detailed bodies (`NEAR_MAX`, T1023):** the player first, anyone in a hug or two-person action next, then the nearest. A remote player in a gesture, a hug or lulled is not held far whatever his rank.
- **47 other players (T180, `jeu/rang-joueurs.ts`):** the 8 nearest keep today's detail and a name label, one draw call each (`CORPS`, `NOMS`, leaving 2 ranks further, `MARGE`); the others stay at the lower levels with no label. The label is made when first shown and freed on leave (T211, `jeu/etiquette.ts`).
- **People are drawn in batches (T431; `personnages/lots.ts`, `rendu.ts`, `accessoires.ts`):** a crowd model (four levels), a pack model's two far levels (body, then hair) and the four carried objects each go out in one `multiDrawElementsInstancedWEBGL` call. It saves program, attributes and uniforms set again on the main thread; the GPU still receives one draw per level.
  - Every part of a batch starts at instance 0: per-person values are in a small float texture (`Fiches`, one row per part), not instance attributes; the vertex says which part it is.
  - **A value proper to one batch never goes in the shader text** (templates and models share the program; a slot count baked in the text moved people on top of each other).
  - **A vertex attribute the shader reads must exist in the batch geometry under that name** (WebGL reads 0 otherwise). Batch levels 1 and 2 carry their own normals (T434, `normalesLot`), and the warm-up templates the same formats.
  - The old meshes stay in the scene as records with an empty layer mask and no material: never drawn, uploaded or compiled. Without the extension, or with `?lots=0`, parts go one by one.
  - **Dropped: hair and body in one draw** (the alpha test on the body removes hidden-surface removal on Apple GPUs), and a level promoted into the next.
- **Bone textures send only the drawn rows (T122, B87, `personnages/envoi.ts`):** one update range per instance, **inside its row** (a range must not cross a row); range objects reused; a restored context reloads the page (`jeu/accueil.ts`). `?lignes=0` sends each texture whole, to compare on a phone.
- **No object per frame, per player or per person.** The pose of every person is reused (`jeu/poses.ts`, T201, B421); pose layers loop by rank, never iterators or closures (T241, B452): **new pose code uses `tourner(Q, B.x, q)` of `personnages/squelette.ts`, never `for … of SUB[…]`;** `niveauFoule` runs per person per frame on index loops only (T371). `alloc-joueurs.test.ts` and `t241-alloc.test.ts` gauge it.
- **Looks that cost no call:** clothes patterns ride in `aRow` (the crowd material was one vertex attribute too many and did not link, T158); closed hands are a vertex-shader rotation (T313); the player's outfit and back emblem are branches of the near fragment shader. Carried things are 4 instanced meshes on one program, in the scene from load with a count of 0.
- **A crowd loop or attitude is rows of the crowd's bone texture:** count its GPU memory when adding one (569 rows per body with seven bodies, T303; row counts of each task in the history); gestures are baked as segments played both ways (T350).
- Far silhouettes of the ambient crowd: `docs/domaines/performance/budgets.md`.

## Limits

- **Still over the budget with 47 players in view:** 356,994 triangles and 146 calls where the street alone is 135; the 47 at their lightest are 114,886 triangles and 8 labels are 8 calls (B424). The concert audience views: B790, B745.
- There is no dissolve between levels: a level change is a per-person pop (B425).
- **Unknown:** whether WebKit copies only the row or the whole array on each `texSubImage2D` (T122); the gain of the batches and the extension on a real iPhone.
- Views to measure, never run: six near people (closed hands), the concert audience at night and Christmas (T393).
- Frame time was measured for none of these tasks.

## Files

- `personnages/envoi.ts` (T122: upload of the drawn rows of the bone textures)

## Checks

- `test/envoi.test.ts` (vitest, T122: one range per drawn person inside its row, as slots are freed, retaken and change detail level; fails without the ranges)
- `test/charge.test.ts` (vitest, T184, T1023: notches of a full square, margins, never more than six detailed bodies)
- `test/lots.test.mjs` (vitest, T431: people drawn in batches)
- `test/alloc-joueurs.test.ts` (vitest, T201, B421: nothing created per other player; `B421_MESURE=1` with `-t 'allocations par image'` prints the count)
- `test/t241-alloc.test.ts` (vitest, T241, B452: objects per frame of the pose layers and the concert view)

History, measurements and replaced versions: `histoire/personnes.md` (search it, do not read it whole).
