# Domain: zones beyond the square

To ADD a place: the orchestrator follows the skill `.claude/skills/ajouter-un-lieu/SKILL.md`. Read in full before editing `client/src/zones/`, `client/public/zones/`, `shared/zones.ts` or `tools/map/zones*.py`. This file holds the rules in force, for someone building a NEW place. It stays under 16,000 bytes (`docs.mjs`): dated passes, measurements, tries and limits of one place go to `docs/lieux/`, searched with `grep`, never read in full: `moteur.md` (engine, life cycle, gate, far scenery, server), `royale.md`, `tuileries.md` (one file per new place). A new rule is one line here and its story there, in the same commit.

## What a zone is

More ground in the square's own frame (origin = obelisk), behind one exit of the square: an entry in `ZONES` (its fiche `tools/lieux/<nom>/fiche.json` generates `shared/lieux/`, gathered by `shared/zones.ts`, read by page and server) and a pack `client/public/zones/<nom>-v<n>.txt` fetched on approach. Two exist: the rue Royale with the place de la Madeleine (street, cars) and the Tuileries garden (on foot). Owner (24 Dec): start-up unchanged, loading starts when the player heads for an exit, in small slices, no black screen, an exit whose zone is not ready stays closed, a fixed budget per zone; unlocking any part of a place never costs fluidity. Never seen loading on a real iPhone.

## Engine rules

- `WORLD` stays the square; the play area is the square plus the catalogue boxes of the open zones (`AIRES`). **Building walls are not solids:** the boxes are the walls (`versAire`); a narrower box overlaps its wider neighbour by 3 m. Solids only for what stands inside. The simulation is flat: a terrace or a pit is a solid outside the walkable area.
- **The page gains no code for a new place:** its look is data in the pack and materials the square already has. A further zone costs its fiche (a file, no code). **Every pack change takes a new version number** in the catalogue.
- Catalogue: `nom, version, octetsMax, porte` (rank in `GATES`), gate point and normal, `aire`, `remplace` (hub meshes hidden while shown), `fermeture` (`lisses` = lifting arms, or `grille` with `porte` -1), `pietons` (cars stop at the square's edge, the relay refuses a car there), `proto`, `murs`, `ecran`, `voile`, `coiffes`.
- Pack `ZON1`: base64 text (the host refuses binaries) of size + zlib(JSON + arrays), fields `sim { aire, solides, trottoirs }, vie, tex, mats, mailles, inst`. `lirePaquet` refuses a damaged pack or another zone's or version's. Meshes are baked offline in the render frame (shadows, sun).
- **Materials are the square's, textures the pack's:** a mesh names a square material, or a `mats` entry derived from one (`base, tex, coul, opac, uni`), so that **a zone links no new program**. The mesh carries exactly the attributes (same component counts) of the square's geometry with that material. The base is the original material, never its photo-pack variant (`hdBase`). A material the square draws only as instances may only be named by a pack model. A new base gets a `name` in the hub first.
- Meshes are named `zone-<nom>-<name>`. Hub meshes and materials a zone names must keep their names (`decor.md`; `zones.test.mjs` reads them).
- Trees: the square's (`inst` with `arbre`, or `arbre-loin` for the picture only) or a pack model; trees have no solid of their own. Hub trees inside a shown area are left out. `inst` poses are x, y, z, turn, scale in the render frame; `niveaux` `[[model, metres], …]` switch with 2 m of margin, `['', m]` and a mesh's `portee` shrink to nothing over the last fifth.
- **The square is the hub: one zone at a time,** a second only beside one that holds something movable (car, pedestrian, player); the player always gets in; **nothing teleports or vanishes in view** (`enVue`, `VUE_M` 150 m, a rule on the map, not on the camera's direction).
- Life cycle (`cycle.ts`): loads within 60 m of the gate, or under 6 s away within 260 m; frees after 20 s beyond 150 m (`FERME_D`), never with the player beyond the square's edge nor with something movable inside; 3 failures stop retries. No zone loads at minimum sharpness, during a passage, at night festival, Christmas world or bench. A shared car left in a zone goes home after 60 s, out of view only.
- **Server:** `PROTO` stays 1; `welcome.z` = `ZONES_PROTO`; a zone opens online only if the server's level reaches its `proto` (it may be older than the page). It is redeployed **by hand** (`livraison.md`): until then a new place stays closed online; the redeploy cuts games in progress (say so). The relay keeps no zone state.
- **AI lanes are global** (rue Royale lanes end at y = 302 in page and server). Changing a lane length or `AI_CARS` breaks old page/server pairs and damage ranks: read `moteur.md`, "Limits", first. Square traffic and pedestrians are never paused; local crowds sleep more than 160 m out.
- **Life is automatic:** passers-by and parked cars come from `aire`, `trottoirs`, `solides` (plus `vie.gens, garees, mobilier, pelouses`), as reserve places of the ambient crowd and fleet: no draw call for people, same actions on them as on anyone. Seats come from pack chairs and benches. Parked cars: streets only.
- **The square seen from a zone** fades by distance on its own (people, small furniture, coins, `recul.ts`). A walled zone declares `ecran` (wall height, openings); nothing checks the pack's walls against it. `voile` lists low hub pieces dropped from deep in a zone.
- **Beyond the square** the sky and painted horizon follow the camera (`decalageCiel`, `decalagePanorama`); the walkers' grid grows north and east only (west or south: move its origin); no baked shadow of the square applies.

## Budgets

| Per zone | Limit |
|---|---|
| Start-up, page | unchanged; no request before the approach |
| Pack download | 2 MB (2,097,152 bytes, `octetsMax`) |
| Draw calls of the zone | 40 |
| Draw calls of any view, look back at the square included | 150 (owner, 25 Dec) |
| Triangles of the zone, each copy at its level | 60,000 (the garden's test asks 58,500); whole view 350,000 |
| Textures in graphics memory | 24 MB |
| New shader programs | 0 |
| Build slice | under 30 ms (not held for a large texture in software, B442) |
| After closing | no solid, mesh or area left |

## Traps (each came back on a real place; symptom: rule)

**Draw calls and pack room**
- Looking back at the square read 130 to 148 calls, found late: measure it from the far end and from mid-zone on the first build; declare `ecran` if walled; limit 150.
- A 280 m mesh behind the camera was still drawn: cut baked meshes and lots into blocks (`trancher`, `couper`); each block in view is a call.
- Later passes found the pack full (59,260 of 60,000 triangles; 2,008,316 bytes): leave room at the first build. Cheap savings: ground luminance and tint in steps of 3 (290 and 120 kB), foliage vertices at 1/64 m, `plans` storage.

**Hand-over at the gate**
- Far street and temple changed shape and colour at opening: far (hub) and near share one plan and one baked light; compare screen colours closed against open at the same pose.
- Covering the hub with coplanar walls flickers: hide it (`remplace`), do not cover. Hub tree pictures that stay true must stay drawn (`massifsJardin` `garde`).

**Camera and dissolve**
- Façades cut or hid the hero: the camera stays 0.85 m off the area's edge (`camera-mur.ts`); thin flanks go in `ZoneCat.murs`.
- Pack furniture does not dissolve (baked meshes, trunks on `vcFlat`): use `vcFlat-efface` or the wood material; overhead things need `coiffes` (every solid tagged `zone-table` gets a canopy).
- The dissolve opened on the void behind a shop front: a backing wall 0.55 m behind every façade, on a `sol`-derived material.

**Solids and what is drawn**
- Water walked on (4,076 cells), hedges crossed: turned boxes follow the drawn outline, every segment has one, short ones too.
- 340 invisible stops: walk the whole perimeter by script (flood fill): something drawn within 1.2 m of every stop, nothing drawn at 0.5 or 1 m height in a walkable cell.
- "Invisible wall" and "floating building" were a reviewer teleported into a solid (`setWalker`): check by walking.

**Trees and trunks**
- Six-sided prisms filled the screen; tree pictures seen from below made a black ceiling: pack trunks on `bois-arbre`, smooth normals, clipped leaf curtains.
- The square's wood shader stretches a model above 3 m towards chestnut crowns: compute heights backwards (`vers_modele`); non-trees stay under 2.9 m; `uEcHaut` fades the bark at the fork.
- Bark took three tries: hard-edged plates and long unbroken fissures; random tones per vertex smear, stacked courses read as scales.

**Buildings, sculpture, furniture**
- Flat dark shop fronts and boxy pavilions: real recesses (0.3 to 0.45 m), frames in relief (9 cm), cut-out bays with glazing on a second panel.
- Statues like chess pieces, flowers like cones: swept sections with averaged normals (about 1,000 triangles) with a baked core far off; flowers as cut-out cards.

**Ground, colour, shade**
- Stone in shade read slate blue: warm gain on a separate mesh (`RENVOI`); the wall material has no vertex colour. It must go out at night (`renvoyer`).
- Asphalt in shade read navy (34, 35, 52): return light (`ROYALE_REBOND` 0.4). Flat colour reads lilac: add patches and grain.
- Sand looked like soft pebbles or a blur: mask B = 176 (`GRAIN_SABLE`). A hard grey shade band: blur it 2.4 m and tint it warm.
- A mesh of the ground with height needs `userData.devant = false`, or two more programs link.
- A hub road or grass showed over or under the zone: pierce or stop everything the hub lays there (a hole crossing the dodecagon's edge is silently lost).
- Constants shared by a builder and `lointain.ts` (`ROYALE_REBOND`, `GARDE_PLACE`, `GARDE_QUAI`) change together.

**Seats, parked cars, paint**
- Pack chairs and benches are player seats (T301): keep their front clear (standing place, 0.44 m seat); the 0.32 m low chairs give none.
- Parked cars can be taken (T300): leave each a way out, and the empty place clean.
- Paint on a folded ground sheet read the wear at the wrong place: shift its reading with `aP.w` (T302).

**Process**
- A fresh worktree has no survey: `python3 tools/map/zones.py <nom> --fetch` first.
- The pack's base64 can spell a forbidden name by chance (`docs.mjs` red): change the material's salt `SEL`.

## How to add a zone

The place is a file, not code (T362, `docs/lieux/fiche.md`; the control is `docs/lieux/controle.md`).

0. Facts first: a details document like `docs/details-royale-tuileries.md`; raw downloads are never committed. Keep the OpenStreetMap credit. CC0 textures are fine; CC BY files and City of Paris data (ODbL) need no permission but a credit in `README.md` and on the start screen; other share-alike or non-commercial files: ask the owner first. No name, sign or poster.
1. New place: `python3 tools/lieux/lieu.py <nom> --nouveau --cadre x0,x1,y0,y1 --porte x,y,nx,ny --releve` writes a draft `tools/lieux/<nom>/fiche.json` (survey, ground, buildings, street furniture). Then edit the fiche by hand (door, area, height, `vie.pelouses`).
2. Build: `python3 tools/lieux/lieu.py <nom>` writes the pack `client/public/zones/<nom>-v<n>.txt`, the generated `shared/lieux/<nom>.ts` and the report. After a fiche change outside the pack: `python3 tools/lieux/lieu.py --catalogue` (no survey). Bump `paquet.version` at each pack change.
3. Never edit `shared/zones.ts` or `shared/lieux/` by hand: `shared/zones.ts` only gathers the generated entries (`ZONES`, `ROYALE_MURS`).
4. Control from the first pack, before any detail pass: `node test/lieu.mjs <nom>` (from `client/`; no name means every zone). Its failing rules name the fix; a true accepted defect goes in `client/test/lieu/exceptions.mjs`.
5. `lieux.test.mjs` (in `--fast`) fails if the generated catalogue or a pack does not follow its fiche. `lieu.test.mjs` runs the same control in vitest.
6. Looking at your own work is free (`CLAUDE.md` §7), test suites are not: `node test/lieu.mjs <nom> --court` (5 views, under 1 min) or `--vue x,y,cap` (yours, repeatable); `--images` is all 12 (over 2 min). `npm run check -- --lieu <nom>` is the loop (under 1 min). `deploy/publication.mjs` lists the packs itself.
7. Its history goes in `docs/lieux/<nom>.md`, not here.

## Limits true for any zone

- Judged on software captures: frame time is not measured and nothing is checked on an iPhone.
- At night the pack keeps its day textures (B570) and takes no photo pack. No reflection pass, no climbing onto terraces, nothing knocked over.
- Each phone draws its own zones, crowd and fade: another player in an unloaded zone shows in the far scenery.
- The opening while approaching fast was never measured; pack textures taking turns with the photo packs was never timed (B549).

## Files

- `shared/`: `zones.ts` (gathers `ZONES`, area registry and queries; `ROYALE_MURS`), `lieux/` (generated per place: `<nom>.ts`, `index.ts`; never by hand), `world.ts` (`ouvrirZone`, `fermerZone`, gate), `walker.ts` (grid), `proto.ts` (`ZONES_PROTO`); `comportements/vie-zones.ts` (life), `comportements/assis.ts` (seated).
- `client/src/zones/`: `zones.ts` (fetch, sliced build, orders, gate cue), `cycle.ts` (life cycle), `paquet.ts` (reader), `inst.ts` (copies and levels), `masque.ts` (hub trees hidden), `recul.ts` (distance), `ecran.ts` (walls), `camera-mur.ts`.
- `client/src/jeu/`: `zones.ts`, `zones-mobiles.ts`, `vie-zones.ts`, `place-loin.ts`, `camera-mur.ts`. Elsewhere: `personnages/assis.ts` and `foule-assis.ts`, `decor/portail.ts`, `lointain.ts` (hub far scenery).
- `tools/lieux/`: `lieu.py` (the one entry point: survey, new draft, pack, catalogue, report), `<nom>/fiche.json` (the place's data) and `empreinte.json` (written by the build), `commun/` (the shared library: `pieces.py`, `mobilier_rue.py`, `mobilier_jardin.py`, `brouillon.py`, `fiches.py`).
- `tools/map/`: `zones.py` (survey, area, pack writer), `zones_outils.py` (every zone: light, walls, ground, atlas), `zones_royale*.py` (`_facades`, `_eglise`, `_sculpture`, `_platanes`), `zones_tuileries*.py` (`_feuil`, `_statues`), `releves.py`; needs numpy and pillow.
- `client/public/zones/` (generated packs), `server/index.ts` (`lieu`, `rappelerVoitures`), `deploy/publication.mjs`.
- `foire.ts`, `foire-rail.ts` in `shared/` (funfair: rules of the rides, coaster track; section "The funfair of the Tuileries")

## Checks

Most of it runs in `npm run check -- --fast` (vitest in `client/test/`); what each proves, and on which old pack it fails, is in `docs/lieux/` (grep the file name).

- Places, all of them: `lieu.test.mjs` (the control of `docs/lieux/controle.md`: walk, camera, budgets, life, joins), `lieu/` (its rules and inputs), `lieux.test.mjs` (fiche, generated catalogue and packs agree), `lieu.mjs` (the same control from the command line; `--court`, `--vue`, `--images` for the probe; `--neuf` warns above 75 % of a budget, on by itself for a v1 pack).
- Engine: `zones.test.mjs` (pack against catalogue and budgets, open and close with controls, hub names), `zones-moteur.test.mjs` (gate leaves, on foot, levels, two zones), `zones-cycle.test.ts`, `zones-mobiles.test.mjs`, `zones-ecran.test.ts`, `place-loin.test.ts`, `camera-mur.test.ts`, `vie-zones.test.ts`, `assis.test.ts`, `t286-parasols`, `t286-autos`, `t286-entree` (`.test.mjs`), `relais.test.mjs` (server).
- Places, older checks: `tuileries.test.mjs`, `t285`, `t287` (garden); `t260`, `t271`, `t282`, `t284`, `t302` (rue Royale) (`.test.mjs`).
- `client/test/zones.mjs` (browser probe, not in `npm run check`, owner's yes only).

## The funfair of the Tuileries (25 Dec, asked by Paul, no task number yet)

Asked: "a funfair in the Tuileries, at its usual place: a big wheel, bumper cars we could do, and a thrilling coaster we can also ride, with moments where we fly from one rail to the other, passages in the dark with scary monsters, a water drop". It stands on the Feuillants esplanade (x 285 to 580, y 130 to 154), between the walk and the north terrace.

- **Added to the zone, not to its pack.** `completerZone(nom, plus)` (`client/src/zones/zones.ts`): solids go in before the zone's people are placed, meshes are built by a generator in the zone's own slices, `montrer` says when the zone is shown or hidden. A mesh with `userData.mobile` handles its own visibility. The pack, its budgets and the server are unchanged. Everything is original: no brand, no real fair.
- **Rules** (`shared/foire.ts`, `shared/foire-rail.ts`, pure and deterministic): quays, solids, wheel (20 cars, 80 s a turn), bumper cars (10, impulse on contact, simple drivers), train. The coaster is drawn by a turtle that also integrates the speed: 505 m, 33 m high, 27 m/s, about 51 s; vertical drop, loop, barrel roll, two flights (`V_AIR`) that are exact free falls onto the next rail, dark tunnel, catapult, splash. A track edit must keep `foire.test.ts` green (closure, no two parts under 3.4 m, tunnel walls, feet).
- **A ride is local.** The walker stays on the quay (`abri`, `verrou`); only the pose (`Pose.wagon`, a root matrix, with `bras` and `volant`) and the camera (`vueFoire`) are on the ride. Nothing goes on the network, `PROTO` does not move: other players see somebody waiting at the quay, and each player has their own rides.
- **Cost.** Everything fixed and matt is one mesh (`foire-fixe`), rides out of view are culled by hand-set spheres, monsters exist only within 34 m of the train. From a ride the whole town enters the view: `piecesPlace` leaves out the square's pieces under 8 m, more than 270 m away. Worst view of the full tour, software renderer, 844 × 390: 133 draw calls, 332,032 triangles. No program linked by boarding.
- **Checks**: `client/test/foire.test.ts` (vitest) and `client/test/foire.mjs` (`npm run check -- --only=foire`: the three rides by their button, a full lap frame by frame, budgets, pictures in `qa/foire/`).

**Walls of the garden and the camera (25 Dec, "the edge disappears and comes back").** The camera, 6 m behind, entered the terraces; the dissolving of `devant.ts` then removed every wall nearer than the player. In a pedestrian zone `brasCamera` (`zones/camera-mur.ts`) now shortens the boom before the wall, fast in and slowly out, and `envahit` no longer dissolves these walls (`TAGS_MUR`) unless the camera really is inside one. Known remainder: back flat against a wall, a slice of it can still be cut at the edge of the screen.
