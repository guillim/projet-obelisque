# Domain: zones beyond the square

To ADD a place: the orchestrator follows the skill `.claude/skills/ajouter-un-lieu/SKILL.md`. 16,000 bytes at most (`docs.mjs`): dated passes, measurements and limits go to `docs/lieux/` (`grep`): `moteur.md` (engine), one per place. A new rule: one line here, its story there.

## What a zone is

More ground in the square's own frame (origin = obelisk), behind one exit of the square: an entry in `ZONES` (its fiche `tools/lieux/<nom>/fiche.json` generates `shared/lieux/`, gathered by `shared/zones.ts`, for page and server) and a pack `client/public/zones/<nom>-v<n>.txt` fetched on approach. `horsJeu`: not in the game. Open: rue Royale, Madeleine, Champs-Élysées (cars), rue Tronchet, boulevard Haussmann (two), rue du Havre, place Saint-Augustin (chained), the Tuileries, the Louvre (on foot, chained), Rivoli, Rohan, quai, galerie (cars). Owner: start-up unchanged, no black screen, exits closed until ready, a budget per zone, never a cost in fluidity.

## Engine rules

- `WORLD` stays the square; the play area is the square plus the catalogue boxes of the open zones (`AIRES`). **Building walls are not solids:** the boxes are the walls (`versAire`); a narrower box overlaps its wider neighbour by 3 m. Solids only for what stands inside. A terrace or pit is a solid.
- **The page gains no code for a new place:** its look is data in the pack and materials the square already has. A further zone costs its fiche. **Every pack change takes a new version number** in the catalogue.
- Catalogue: `nom, version, octetsMax, porte` (rank in `GATES`), gate point and normal, `aire` (boxes `[x, y, half width, half height]`, a fifth number turns it, in degrees), `parent`, `remplace` (hub meshes hidden while shown), `fermeture` (`lisses` = lifting arms, or `grille` with `porte` -1), `pietons` (cars stop at the square's edge, the relay refuses a car there), `proto`, `murs`, `ecran`, `voile`, `coiffes`, `sansPlace`, `horizon` (T499, `docs/lieux/moteur.md`), `repli`, `carte` (names, `jeu.md`).
- Pack `ZON1`: base64 text (the host refuses binaries) of size + zlib(JSON + arrays), fields `sim { aire, solides, trottoirs }, vie, tex, mats, mailles, inst`. `lirePaquet` refuses a damaged pack or another zone's or version's. Meshes are baked offline in the render frame (shadows, sun).
- **Materials are the square's, textures the pack's:** a mesh names a square material, or a `mats` entry derived from one (`base, tex, coul, opac, uni`), so that **a zone links no new program**. The mesh carries exactly the attributes (same component counts) of the square's geometry with that material. The base is the original material, never its photo-pack variant (`hdBase`). A material the square draws only as instances may only be named by a pack model. A new base gets a `name` in the hub first.
- Meshes are named `zone-<nom>-<name>`. Hub meshes and materials a zone names must keep their names (`decor.md`; `zones.test.mjs` reads them).
- Trees: the square's (`inst` with `arbre`, or `arbre-loin`, the picture only) or a pack model; they have no solid of their own. Hub trees inside a shown area are left out. `inst` poses are x, y, z, turn, scale in the render frame; `niveaux` `[[model, metres], …]` switch with 2 m of margin, `['', m]` and a mesh's `portee` shrink to nothing over the last fifth.
- **One zone at a time off the square** (two in a chain, below), one more only beside one that holds something movable (car, pedestrian, player); the player always gets in; **nothing teleports or vanishes in view** (`enVue`, `VUE_M` 150 m, whatever the camera's direction).
- Life cycle (`cycle.ts`): loads within 60 m of the gate (140 m in the open Louvre chain, T499), or under 6 s away within 260 m (car: 9 s of road; one gate at a time, the one ahead; a shut barrier brakes a car, no damage: T550); frees after 20 s beyond 150 m (`FERME_D`), never with the player or something movable inside; **a load always ends open or failed, then asked again** (T441: 20 s of game time without progress; rarer after 3). No zone loads at minimum sharpness, in a passage, another world or the bench. A shared car left in a zone goes home after 60 s, out of view only.
- **Cars behind a `pietons` zone (T494):** parked cars or another car door required; in the overlap cars belong to the car zone.
- **Server:** `PROTO` stays 1; `welcome.z` = `ZONES_PROTO`; a zone opens online only if the server's level reaches its `proto` (it may be older than the page). It is redeployed **by hand** (`livraison.md`): until then a new place stays closed online. The relay keeps no zone state.
- **AI lanes are global** (rue Royale lanes turn at the Saint-Honoré crossing, T194). Changing them or `AI_CARS` breaks old page/server pairs and damage ranks: read `moteur.md`, "Limits", first. Square traffic and pedestrians are never paused; local crowds sleep more than 160 m out.
- **Bikes and scooters are rides, not geometry** (T563, `jeu.md`): `vie.velos`, `vie.scooters` `[x, y, h]`.
- **Life is automatic:** passers-by and parked cars come from `aire`, `trottoirs`, `solides` (plus `vie.gens, garees, mobilier, pelouses`), as reserve places of the ambient crowd and fleet, shared by the two streets of a chain (T441): no draw call for people, same actions on them. Seats: pack chairs and benches. Parked cars: streets only.
- **The square seen from a zone** fades by distance on its own (people, small furniture, coins, `recul.ts`). A walled zone declares `ecran` (wall height, openings); nothing checks the pack's walls against it. `voile` lists low hub pieces dropped from deep in a zone.
- **Beyond the square** the sky and painted horizon follow the camera (`decalageCiel`, `decalagePanorama`); the walkers' grid follows the open areas; no baked shadow of the square applies.

## Chained zones (T381 to T500)

A zone with a `parent` opens from inside it; `liens` adds gates to other zones (a loop); `PORTES` lists every gate. Two loaded, two drawn at most. Declared: `moteur.md`, "Chained zones", checked by `lieu.mjs` (rule `catalogue`). Stand-ins reuse the neighbour's façades and trees (`raccord.py`), or triangles cut from its own pack (`voisin.py`): **build the child, then the parent**.

## Budgets

| Per zone | Limit |
|---|---|
| Start-up, page | unchanged; no request before the approach |
| Pack, per place, no map total (owner, 26 Dec) | file 2,097,152 bytes (`octetsMax`), 1,600,000 downloaded (gzip) |
| Draw calls of the zone, worst spot (`portee` lots: only in reach) | 40 |
| Draw calls of any view, look back at the square included | 150 (owner, 25 Dec) |
| Triangles of the zone, each copy at its level | 60,000; whole view 350,000 |
| Textures in graphics memory | 24 MB |
| New shader programs | 0 |
| Build slice | under 30 ms (not held for a large texture in software, B442) |
| After closing | no solid, mesh or area left |

## Traps (each came back on a real place; symptom: rule)

**Draw calls and pack room**
- Looking back at the square: measure it from the far end and mid-zone on the first build; declare `ecran` if walled.
- A 280 m mesh behind the camera was drawn: cut baked meshes and lots into blocks (`trancher`, `couper`).
- Later passes found the pack full: leave room at the first build. Cheap savings: ground luminance and tint in steps of 3 (290 and 120 kB), foliage vertices at 1/64 m, `plans` storage.

**Hand-over at the gate**
- Far street and temple changed shape and colour at opening: far (hub) and near share one plan and one baked light; compare screen colours closed against open at the same pose.
- Covering the hub with coplanar walls flickers: hide it (`remplace`), do not cover. Hub tree pictures that stay true must stay drawn (`massifsJardin` `garde`).

**Camera and dissolve**
- Façades cut or hid the hero: camera 0.85 m off the edge, 3 m from him (`camera-mur.ts`); thin flanks: `ZoneCat.murs`; palace inside the area: tag `zone-palais`, it slides, rises (T573).
- Pack furniture does not dissolve (baked meshes, trunks on `vcFlat`): use `vcFlat-efface` or the wood material; overhead things need `coiffes` (every solid tagged `zone-table` gets a canopy).
- The dissolve opened on the void behind a shop front: a backing wall 0.55 m behind every façade, on a `sol`-derived material.

**Solids and what is drawn**
- Water walked on (4,076 cells), hedges crossed: turned boxes follow the drawn outline, every segment has one, short ones too.
- 340 invisible stops: walk (never teleport) the whole perimeter by script (flood fill): something drawn within 1.2 m of every stop, nothing drawn at 0.5 or 1 m height in a walkable cell.

**Trees and trunks**
- Tree pictures from below, a black ceiling: pack trunks on `bois-arbre`, smooth normals, clipped leaf curtains.
- The square's wood shader stretches a model above 3 m towards chestnut crowns: compute heights backwards (`vers_modele`); non-trees stay under 2.9 m; `uEcHaut` fades the bark at the fork.
- Bark: hard-edged plates and long unbroken fissures; random tones per vertex smear, stacked courses read as scales.

**Buildings, sculpture, furniture**
- Bright dots under a dissolved wall (`DEVANT.ras`): start walls 1.6 cm up.
- Flat dark shop fronts: real recesses (0.3 to 0.45 m), frames in relief (9 cm), cut-out bays with glazing on a second panel.
- Beige plates on upper floors: no gable over façades (`pignons.py`).
- Statues like chess pieces, flowers like cones: 1,000 smooth triangles, a baked core for far off (`statues_carrousel.py`); flowers as cut-out cards.

**Ground, colour, shade**
- Stone in shade read slate blue: warm gain on a separate mesh (`RENVOI`); the wall material has no vertex colour. It must go out at night (`renvoyer`).
- Asphalt in shade read navy (34, 35, 52): return light (`ROYALE_REBOND` 0.4). Flat colour reads lilac: add patches and grain.
- Sand looked like soft pebbles or a blur: mask B = 176 (`GRAIN_SABLE`). A hard grey shade band: blur it 2.4 m and tint it warm.
- A mesh of the ground with height needs `userData.devant = false`, or two more programs link; `plein: 1`: same.
- A hub road or grass showed over or under the zone: pierce or stop everything the hub lays there (a hole crossing the dodecagon's edge is silently lost).
- Constants shared by a builder and `lointain.ts` (`ROYALE_REBOND`, `GARDE_PLACE`, `GARDE_QUAI`) change together.

**Seats, parked cars, paint**
- Pack chairs and benches are player seats (T301): keep their front clear (standing place, 0.44 m seat); the 0.32 m low chairs give none.
- Parked cars can be taken (T300): leave each a way out, and the empty place clean.
- Paint on a folded ground sheet read the wear at the wrong place: shift its reading with `aP.w` (T302).

**Process**
- No survey in a fresh worktree: `python3 tools/map/zones.py <nom> --fetch` first.
- The pack's base64 can spell a forbidden name by chance (`docs.mjs` red): change the material's salt `SEL`.

## How to add a zone

The place is a file, not code (`docs/lieux/`: `fiche.md`, `controle.md`). **Notable buildings (`notables.md`); look-alike shop signs (`enseignes.md`).**

0. Facts first: a details document like `docs/details-royale-tuileries.md`; raw downloads never committed. Licences, credits: `CLAUDE.md` §3. No name, sign or poster.
1. New place: `python3 tools/lieux/lieu.py <nom> --nouveau --cadre x0,x1,y0,y1 --porte x,y,nx,ny --releve` writes a draft `tools/lieux/<nom>/fiche.json` (survey, ground, buildings, furniture). Then edit it (door, area, height, `vie.pelouses`).
2. Build: `python3 tools/lieux/lieu.py <nom>` writes the pack `client/public/zones/<nom>-v<n>.txt`, the generated `shared/lieux/<nom>.ts` and the report. After a fiche change outside the pack: `python3 tools/lieux/lieu.py --catalogue` (no survey). Bump `paquet.version` at each pack change.
3. Never edit `shared/zones.ts` or `shared/lieux/` by hand: `shared/zones.ts` only gathers the generated entries (`ZONES`, `ROYALE_MURS`).
4. Control from the first pack, before any detail pass: `node test/lieu.mjs <nom>` (from `client/`; no name means every zone). Failing rules name the fix; an accepted defect goes in `client/test/lieu/exceptions.mjs`.
5. `lieux.test.mjs` (in `--fast`) fails if the generated catalogue or a pack does not follow its fiche. `lieu.test.mjs` runs the same control in vitest.
6. Looking at your own work is free (`CLAUDE.md` §7), test suites are not: `node test/lieu.mjs <nom> --court` (5 views, under 1 min) or `--vue x,y,cap` (yours, repeatable); `--images` is all 12 (over 2 min). `npm run check -- --lieu <nom>` is the loop (under 1 min). `deploy/publication.mjs` lists the packs itself.
7. History: `docs/lieux/<nom>.md`, not here.

## Limits true for any zone

- Software captures only: no frame time or iPhone.
- At night the pack keeps its day textures (B570) and takes no photo pack. No reflection pass, no climbing onto terraces, nothing knocked over.
- Each phone draws its own zones, crowd and fade: another player in an unloaded zone shows in the far scenery.
- Never measured: opening at high speed; pack textures alternating with photos (B549).

## Files

- `shared/`: `zones.ts` (`ZONES`, areas, queries, `ROYALE_MURS`), `lieux/` (generated: `<nom>.ts`, `index.ts`), `world.ts` (`ouvrirZone`, `fermerZone`, gate), `relief.ts` (T630, raised ground, `moteur.md`), `walker.ts` (grid), `proto.ts` (`ZONES_PROTO`); `comportements/vie-zones.ts` (life), `comportements/assis.ts` (seated).
- `portes.ts` (`shared/`, barriers); `client/src/zones/`: `zones.ts` (fetch, sliced build, orders, gate cue), `cycle.ts` (life cycle), `paquet.ts` (reader), `inst.ts` (copies and levels), `masque.ts` (hub trees hidden), `recul.ts` (distance), `ecran.ts` (walls), `camera-mur.ts`.
- `client/src/jeu/`: `zones.ts`, `zones-mobiles.ts`, `vie-zones.ts`, `place-loin.ts`, `camera-mur.ts`. Elsewhere: `personnages/assis.ts` and `foule-assis.ts`, `decor/portail.ts`, `lointain.ts` (hub far scenery).
- `tools/lieux/`: `lieu.py` (entry), `<nom>/fiche.json`, `empreinte.json`, `notables.json`, `commun/` (`volumes.py`, `maisons.py`, `facade_relief.py`, `croisee.py`, `gare.py`, `facade_gare.py`, `opera.py`, `vitrage.py`, `bulle.py`, `oeuvres.py`, `arbre_voyelles.py`, `palais.py`, `scans.py`, `figures.py` (sculptures: `docs/details-louvre-sculptures.md`), `mobilier_rue.py`, `mobilier_jardin.py`, `brouillon.py`, `raccord.py`, `voisin.py`, `pignons.py`, `fiches.py`).
- `tools/map/`: `zones.py` (survey, area, pack writer), `zones_outils.py` (light, walls, ground, atlas), `zones_madeleine.py`, `zones_royale*.py` (`_facades`, `_eglise`, `_sculpture`, `_platanes`), `zones_tuileries*.py` (`_feuil`, `_statues`), `releves.py`; needs numpy, pillow.
- `client/public/zones/` (packs), `server/index.ts` (`lieu`, `rappelerVoitures`), `deploy/publication.mjs`.

## Checks

Vitest (`client/test/`), explained in `docs/lieux/` (grep).

- Places, all of them: `notables.test.mjs`, `lieu.test.mjs` (`docs/lieux/controle.md`), `lieu/` (its rules), `lieux.test.mjs` (fiche, generated catalogue and packs agree), `lieu.mjs` (command line; `--court`, `--vue`, `--images`; `--neuf` warns above 75 % of a budget).
- Engine: `zones.test.mjs` (pack against catalogue, budgets, hub names), `zones-moteur.test.mjs` (gate leaves, on foot, levels, two zones), `zones-cycle.test.ts`, `zones-mobiles.test.mjs`, `t494.test.mjs`, `zones-chaine`, `zones-boucle` (`.test.mjs`), `t383-raccord`, `t389-`, `t402-`, `t455-raccord`, `t499-chaine`, `t504-boucle`, `t442`, `t451-relief`, `t452`, `t384-maisons`, `t492-scans` (`.test.mjs`), `zones-ecran.test.ts`, `place-loin.test.ts`, `camera-mur.test.ts`, `vie-zones.test.ts`, `assis.test.ts`, `t286-parasols`, `t286-autos`, `t286-entree`, `t441-porte`, `t441-rues`, `t550-portes`, `t551-finitions`, `t571-pignons`, `t571-rues` (`.test.mjs`), `relais.test.mjs`.
- Places, older checks: `havre`, `tuileries.test.mjs`, `t285`, `t287` (garden); `t260`, `t271`, `t282`, `t284`, `t302` (rue Royale) (`.test.mjs`).
- `client/test/zones.mjs` (browser probe, owner's yes).
