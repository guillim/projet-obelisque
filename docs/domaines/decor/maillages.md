# Scenery: meshes, merging, windowing and the names others rely on

How scenery pieces are registered, merged and sent to the GPU. Figures and frame cost: `performance.md`.

## Rules in force

- **Everything procedural.** Textures are painted on canvas, geometry is built and merged in code, ground shadows are baked into the ground textures. Reasons: clean licensing, tiny download, no asset host. Only exception: the optional photo pack (`textures-hd.md`).
- **One file per scenery piece (T59d)** in `client/src/decor/`, registered by one line in `PIECES` (`scene.ts` stays a thin entry: `buildScene` calls the pieces in order). A piece receives the `Decor` context (`decor/contexte.ts`: scene, `add`/`inst`/`lodSet`, per-frame and LOD lists, results left for later pieces).
- **Still pieces of one material are one mesh (T390; `decor/fusion.ts`).** A piece hands its meshes over with `d.fondre(group, mesh)`; `fusion`, last in `PIECES`, replaces each group by one mesh with the same material (no program added). Groups: `mobilier-fixe` (benches, cabins and their doors, pixel mosaic, bus shelter, details), `palais-pierre`, `palais-arcades`, `palais-loggias`, `palais-pavillons`, `palais-toits`, `palais-faite`, `fontaines-pierre`, `t111-quai`, `grille-ouest`, `aplats` (lawns and avenue, plain colours in the vertices). Outside `fusion`: `chantiers` (`temporaire.ts`), `t46-jardins` (`sol-vie.ts`), and the far level of statues, columns, lamps and candelabra, inside `ornements`.
  - Same material, `renderOrder` and shadow flags within a group (`t390.test.ts`).
  - `garde: true` keeps the source in the scene, invisible, when something still reads it (night lamps read `t255-piles`; zone packs take the instanced form of its material and of `ouv-lisses`).
  - `pose` gives a moving piece the place of its vertices, rewritten with `ecrireBloc` only when it moves.
  - A stone whose courses follow the local position sets `userData.local` and reads `aLocal`.
  - **Only flat sheets go into `aplats`:** one standing piece there puts the whole sheet under the rule of `devant.ts`, which would cut holes in the ground in front of the player.
  - Far levels (`lodSet`): each instance has its block of vertices in `ornements`, reduced to a point while its near level is drawn. Fountain figures keep their own far mesh (`seul`, 14,744 triangles).
- **A large mesh sends only the blocks in view and facing the camera (T391, rewritten by T432; `decor/fenetre.ts`).** `fenetrer(mesh)` orders triangles once at load, by facing (six directions, one-sided materials only) then by neighbourhood, in blocks of 40 (`BLOC`) with their box and face cone. Before each draw the visible blocks make at most 24 runs (`SUITES`; gaps under 32 triangles are drawn too), sent in one `multiDrawElementsInstancedWEBGL` call (one draw per run without the extension). The shadow pass uses the light's box and never drops a face.
  - **Opaque or additive materials only** (the order of triangles changes; it throws otherwise).
  - Pass `bas` when the shader lowers vertices (balustrades rising from the ground: no cone then).
  - Whoever rewrites vertices calls `elargir` (`ecrireBloc` does); `coupes` and `voit` pick a part of the mesh.
  - **To count triangles, read `suitesDe(mesh)` between `onBeforeRender` and `onAfterRender`**, or `drawRange`; never `index.count` (the index is twice as long as the triangles).
  - A mesh rewritten whole each frame does not use it.
  - Used by: `fusion` groups over 1,500 triangles, `ornements`, `chantiers`, `t46-jardins`, `looping`, `t230-*`, `nuit-flaques`, `festival-corps`, `festival-lumieres`, `fontaines-loin`, `t48-relief`, `t48-balustres`, `d5-balpierre`, the six merged meshes of the Christmas world.
- **Meshes rewritten at every image (T432).** `fenetrerMobiles(mesh, pieces)` drops piece by piece what is out of the picture, switched off (opacity of one vertex at zero) or, for a flat additive face, seen from behind (`parFaces`, called before merging): festival arms, elephants, cyclists' bodies, flames, rockets, bikes.
- **Instances (T432).** `trierInstances(im)` puts the copies in view first in the buffer, rewritten only when the list changes; it takes instance colours, meshes that share the buffers (`amis`) and a margin (`large`: 6 m). For instanced meshes that cast no shadow (bollards, palace columns, far fountain figures, far trunks, tree pictures and their screens). An instance whose sphere touches the picture is tested again with its box. **Read an instance with `getMatrixAt`, never from `instanceMatrix.array`** (the buffer is filled at render time); go on calling `setMatrixAt`, `getMatrixAt`, `count`.
- **Far shapes with a margin (T432).** `listeDeLoin(im, n0, R)`: two triangle lists in one instanced geometry, the lighter when every instance is beyond R (coins 40 m, 360 → 200 triangles; heart balloons 30 m, 840 → 256). Fountains: far levels of both are one mesh `fontaines-loin`, lighter level from 65 m of the player (± 2.5 m); tritons and nereids keep their former far shape (coarser ones lost the golden fish at 78 m). Palace columns: one side in two beyond 90 m of the façade (± 2.5 m), 136 → 80 triangles.
- **Names the zones rely on (T190, T195, T260; `zones.md`). Do not rename or remove them without the zones.**
  - Meshes hidden while a zone is shown: `royale-chaussee`, `royale-murs`, `royale-murs-ombre` (`decor/palais.ts`), `lointain-royale` (`lointain.ts`). A missing mesh name makes the hand-over skip silently.
  - Materials found by name: a pack derives its own from the hub's `sol`, `bordure`, `peinture`, `t38-vitres` (the darkened wall is `t38-vitres-ombre` so that a search by name never returns it) and uses `vcFlat` and `vcFlatP` as they are. `vcFlat` carries `material.name = 'vcFlat'` (`decor/outils.ts`) and **must stay on at least one plain mesh of the scene** (not instanced, not skinned). A missing material name makes the zone fail to load.
  - Surveyed dimensions shared with the pack: `ROYALE_MURS` (`shared/zones.ts`), `ROYALE_HAUT` (cornice and ridge: 16 and 19.5 m south of the crossing, 20.72 and 24.2 m north; `ROYALE_SAUT` skips one floor of the tile on the 16 m stretch), `MADELEINE` (far temple centred at y = 561.7, ridge 36.1 m), the far block closing the place at y = 664, the near skyline ring (640 m) without its three north panes. Change them only with `tools/map/zones_royale*.py` and a new pack (`t260.test.mjs`).
  - `client/test/zones.test.mjs` fails on a missing name, from the source; that a plain mesh still uses `vcFlat` is only seen by the browser probe `zones.mjs`.
  - The site-fence material is the base of the zones' foliage (`ajoure`): `mobilier.md`.
- **Seen from a zone (T193).** `client/src/jeu/place-loin.ts` enrols by itself every static instanced mesh standing on the ground whose largest dimension is under about 4.8 m and packs out the instances beyond their range while the player is outside the square. A new small piece built as a static `InstancedMesh` is covered without a line; one that rewrites its instances every frame must use `DynamicDrawUsage` or it will be packed too. The coin glints are named `pieces-eclats` for it.
- **New objects are in the scene at load**, never created at first use, and any new mesh, texture, material or draw call is paid for: `performance.md`.

## Limits

- A merged mesh is culled as a whole: more triangles are sent off screen than before T390 (`performance.md`); `fenetrer` is the remedy above 1,500 triangles.

## Files

- `scene.ts` (entry point of the square: `buildScene` calls the scenery pieces of `decor/` in the order of its `PIECES` list, which is the order meshes and materials are created; also the coins and labels)
- `decor/contexte.ts` (the `Decor` context passed to each piece: scene, `add`/`inst`/`lodSet`, per-frame and LOD lists, results left for later pieces)
- `decor/outils.ts` (canvas, vertex-coloured geometry, shared materials)
- `decor/fenetre.ts` (T391, T432: `fenetrer`, `fenetrerMobiles`, `parFaces`, `elargir`, `suitesDe`, `listeDeLoin`, `trierInstances`, `suivreInstances` called once in `jeu/rendu.ts`; `FENETRE.active` is off during the warm-up so that everything is drawn once).
- `decor/fusion.ts` (T390: `fusion`, last entry of `PIECES`, turns each group given to `d.fondre` into one mesh; `ecrireBloc` moves a piece inside a merged mesh; `depliee`, `VIDE`, `deuxFaces`; rules in Decisions).
- `decor/trame.ts` (T456: program key of a variant that is never tramé: `efface`, snow; see `performance.md`)

## Checks

One line per test; what each proves in full: `histoire/maillages.md`, "Checks".

- `t391.test.ts` in vitest (T391; `T391_MESURE=1` prints): no triangle that may show is left out of the range, on ten meshes and seven views; the range is given back; a block that leaves its box stays drawn; bollards in view in place, one knocked over keeps its matrix; cap on the scenery of the three heaviest night views, with the count without sorting above it. People part: `personnages.md`.
- `t432.test.ts` in vitest (T432; `T432_MESURE=1` prints): the three levels of a fountain and the columns change once each way and not for ± 0.2 m at a threshold; caps on the scenery of four night and two Christmas views, page bodies left out, with the count without windows above them; over 40 s of festival no dropped piece shows; trees while turning and walking, and how often their buffer is rewritten … Also: `t432-gens.test.ts`.
- `t390.test.ts` in vitest (T390: the whole game loaded without a browser: every merged mesh has the vertices and the box of its pieces, same settings per group, blocks that leave and come back identical, cabin doors and gate arms move, blob sheet equal to its families, no caster left out that could reach the shadow map, night meshes gone, cap on drawable meshes: 110 by day, 115 at night) …
- `node test/env.mjs` (T7 close-ups of figures, obelisk, palaces and pavilions, plus frame time on 5 cameras; `perf` as 4th argument)
- Also: `saison` (summer season), `dorures` (gilding), `solvie.test.ts`, `ouvertures.test.ts` and `solides.test.ts` (T117: turned pavilion corners on foot, by car, in flight, by sight, and for a body thrown at them or pushed lying by a car) in vitest.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `mouvement` (wind in crowns and grass), `ressemblance` (ground, fountain bronze), `contact` (foot of the scenery), `reflets` (Seine, palace windows, gilding), `densite` (scooters, wear, budgets), `concert` (stage), `ballon` (posts, roofs), `t43` and `but` (monuments) …

History, measurements and replaced versions: `histoire/maillages.md` (search it, do not read it whole).
