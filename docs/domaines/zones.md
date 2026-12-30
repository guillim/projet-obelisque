# Domain: zones beyond the square

Adding a place: skill `ajouter-un-lieu`. 16,000 bytes at most (`docs.mjs`): measures and limits go to `docs/lieux/` (`moteur.md`, one per place). A new rule: one line here.

## What a zone is

More ground behind an exit: an entry in `ZONES` (its fiche `tools/lieux/<nom>/fiche.json` generates `shared/lieux/`, for page and server) and a pack `client/public/zones/<nom>-v<n>.txt` fetched on approach. `horsJeu`: not in the game. Open: Royale, Madeleine, Champs-Élysées to the Arc (`champs` to `etoile`: cars), Tronchet, Vignon, bd Haussmann, Malesherbes, Opéra, La Fayette, Le Peletier, Maubeuge, Mathurins, Havre, Amsterdam, Clichy, Saint-Augustin, Tuileries, Louvre, colonnade (on foot), Rivoli, Rohan, quai, galerie, arts, pontneuf, orfevres, Vendôme, Capucines, Montmartre (cars), Bourbon, Esplanade, Invalides, notredame (on foot). Owner: start-up unchanged, no black screen, exits shut until ready.

## Engine rules

- `WORLD` stays the square; the play area is the square plus the catalogue boxes of the open zones (`AIRES`). **Building walls are not solids:** the boxes are the walls (`versAire`); a narrower box overlaps its wider neighbour by 3 m. Solids only for what stands inside. A terrace or pit is a solid.
- **The page gains no code for a new place:** its look is pack data and the square's materials. A further zone costs its fiche. **A pack change takes a new `version`** in the catalogue.
- Catalogue: `nom, version, octetsMax, porte` (rank in `GATES`), gate point and normal, `aire` (boxes `[x, y, half width, half height, turn°]`), `parent`, `remplace` (hub meshes hidden while shown), `fermeture` (`lisses` = lifting arms, or `grille` with `porte` -1), `pietons` (cars stop at the square's edge, relay too), `proto`, `murs`, `ecran`, `voile`, `coiffes`, `sansPlace`, `horizon` (T499, `moteur.md`), `aCote`, `prendA`, `repli`, `retourA`, `cedeA`, `rasante`, `carte` (names, `jeu.md`).
- Pack `ZON1`: base64 text (the host refuses binaries) of size + zlib(JSON + arrays), fields `sim { aire, solides, trottoirs }, vie, tex, mats, mailles, inst`. `lirePaquet` refuses a damaged or wrong pack. Meshes are baked offline in the render frame (shadows, sun).
- **Materials are the square's, textures the pack's:** a mesh names a square material, or a `mats` entry derived from one (`base, tex, coul, opac, uni`), so that **a zone links no new program**. The mesh carries exactly the attributes (same component counts) of the square's geometry with that material. The base is the original material, never its photo-pack variant (`hdBase`). A material the square draws only as instances may only be named by a pack model. A new base gets a `name` in the hub first. Thin bars: `grille-fer`, not `ajoure` (B886).
- Meshes are named `zone-<nom>-<name>`. Hub meshes and materials a zone names must keep their names (`decor.md`; `zones.test.mjs` reads them).
- Trees: the square's (`inst` with `arbre`, or `arbre-loin`: picture only) or a pack model; no solid of their own. Hub trees inside a shown area are left out. `inst` poses are x, y, z, turn, scale in the render frame; `niveaux` `[[model, metres], …]` switch with 2 m of margin, `['', m]` and a mesh's `portee` shrink to nothing over the last fifth.
- **One zone at a time off the square** (two in a chain), one more only beside one holding something movable (car, player, pedestrian except characters); the player always gets in; **nothing teleports or vanishes in view** (`enVue`, `VUE_M` 150 m, any camera direction).
- Life cycle (`cycle.ts`): loads within 60 m of the gate (140 m in the open Louvre chain, T499), or under 6 s away within 260 m (car: 9 s of road; one gate at a time, the one ahead; a shut barrier brakes a car, no damage: T550); frees after 20 s beyond 150 m (`FERME_D`), never with the player or something movable inside; **a load ends open or failed, then asked again** (T441: 20 s of game time stalled; rarer after 3; T755: none page hidden). No zone loads at minimum sharpness (teleport aside), in a passage, another world or the bench. A shared car left in a zone goes home after 60 s, unseen only.
- **Cars behind a `pietons` zone (T494):** parked cars or another car door required; in the overlap, the car zone wins.
- **Server:** `PROTO` stays 1; online a zone needs `welcome.z` (`ZONES_PROTO`) at least its `proto`. It is redeployed **by hand** (`livraison.md`): until then a new place stays closed online. The relay keeps no zone state.
- **AI lanes are global.** Changing them or `AI_CARS` breaks old page/server pairs and damage ranks: read `moteur.md`, "Limits". Square traffic and pedestrians are never paused; local crowds sleep more than 160 m out.
- **Bikes and scooters are rides** (T563, `jeu.md`): `vie.velos`, `vie.scooters` `[x, y, h]`.
- **Common furniture (T1070, `mobilier.ts`):** detailed models replace baked pieces near the player; a piece changed in `mobilier_rue.py` changes `SIMPLES` (`moteur.md`).
- **Life is automatic:** passers-by, parked cars come from `aire`, `trottoirs`, `solides` (plus `vie.gens, garees, mobilier, pelouses`), as reserve places of the ambient crowd and fleet, shared by the two streets of a chain (T441): no draw call for people, same actions. Seats: pack chairs and benches. Parked cars: streets only.
- **The square seen from a zone** fades by distance (people, small furniture, coins, `recul.ts`). A walled zone declares `ecran` (wall height, openings); nothing checks the pack's walls against it. `voile` lists low hub pieces dropped from deep in a zone.
- **Beyond the square** sky and horizon follow the camera; the walkers' grid follows the open areas; no baked shadow of the square.

## Chained zones

A `parent` zone opens from inside it; `liens` adds gates. Two loaded and drawn at most, except at a crossroads. Declare as `moteur.md`, "Chained zones", "Several openings, crossroads" (rule `catalogue`).
- T582: several openings per pair: a `liens` entry with a `nom` each, barriers `porte-<other>-<nom>`.
- T600: gate pieces may ship as annex packs (`paquet.annexes`, `garde`): `moteur.md`, "Gate annexes". T736: HD shops (`paquet.pres`, `zones/pres.ts`): `devantures-hd.md`, "Moteur"; auto: `pres_auto.py`.
- T582, T608: `carrefour` (4 neighbours) loads within 90 m, 4 zones kept, an empty one past 80 m yields; drawn: 130 calls, 240,000 triangles, 92 MiB. Stand-ins: `raccord.py`, `voisin.py`; **build child, then parent**.

- T789: chained places drawing the same ground: one `style.limite`, same `sol`; the child's entry box turns like its gate; each opening raises `ZONES_PROTO`.

## Budgets

| Per zone | Limit |
|---|---|
| Start-up, page | unchanged; no request before the approach |
| Pack, per place, no map total (owner, 26 Dec) | file 2,097,152 bytes (`octetsMax`), 1,600,000 downloaded (gzip) |
| Draw calls of the zone, worst spot (`portee`: in reach) | 40 |
| Draw calls of any view, look back included | 150 (owner, 25 Dec) |
| Triangles of the zone, each copy at its level | 60,000; whole view 350,000 |
| Textures in graphics memory | 24 MB |
| New shader programs | 0 (funfair: 4, `tuileries-foire.md`) |
| Build slice | under 30 ms (software textures excepted, B442) |
| After closing | no solid, mesh or area left |

Champs (owner, 27 Dec): 69,000 triangles, 46 calls, 2,400,000 bytes; `etoile` (29 Dec): 72,000, 48

## Traps (symptom: rule)

**Draw calls and pack room**
- Looking back at the square: first measure from the far end and mid-zone; `ecran` if walled; `axe` for a straight street's `repli` (T706).
- A long mesh behind the camera was drawn: `trancher`.
- Leave pack room: ground light and tint in steps of 3, foliage at 1/64 m, `plans`.

**Hand-over at the gate**
- Shape and colour changed at opening: far (hub) and near share one plan and one baked light; compare closed against open at the same pose.
- Covering the hub with coplanar walls flickers: hide it (`remplace`), do not cover. Hub tree pictures that stay true must stay drawn (`massifsJardin` `garde`).

**Camera and dissolve**
- Façades cut or hid the hero: camera 0.85 m off the edge, 1.6 m from him (`camera-mur.ts`, T1120); thin flanks: `ZoneCat.murs`; palace inside the area: tag `zone-palais`, it slides, rises (T573).
- Pack furniture never dissolves (baked meshes, trunks on `vcFlat`): use `vcFlat-efface` or the wood material; overhead things need `coiffes` (every solid tagged `zone-table` gets a canopy).
- The dissolve opened on the void behind a shop front: a backing wall 0.55 m behind every façade, on a `sol`-derived material.

**Solids and what is drawn**
- Water walked on, hedges crossed: turned boxes follow the drawn outline, one per segment.
- A `pietons` door cars reach: bollards, or they hit nothing drawn (T788).
- 340 invisible stops: flood-fill on foot, never teleport: something drawn within 1.2 m of every stop, nothing at 0.5 or 1 m height in a walkable cell.

**Trees and trunks**
- Tree pictures from below, a black ceiling: pack trunks on `bois-arbre`, smooth normals, clipped leaf curtains.
- The wood shader bends a model above 3 m to chestnut crowns: compute heights backwards (`vers_modele`); non-trees stay under 2.9 m; `uEcHaut` fades the bark at the fork.
- Bark: hard-edged plates and long unbroken fissures; random tones per vertex smear, stacked courses read as scales.

**Buildings, sculpture, furniture**
- Dots under a dissolved wall (`DEVANT.ras`): walls start 1.6 cm up.
- Flat dark shop fronts: recesses (0.3 to 0.45 m), frames in relief (9 cm), glazing on a second panel.
- Beige plates upstairs: `pignons.py`.
- Statues like chess pieces, flowers like cones: 1,000 smooth triangles, a baked core for far off (`statues_carrousel.py`); flowers as cut-out cards.

**Ground, colour, shade**
- Stone in shade read slate blue: warm gain on a separate mesh (`RENVOI`), out at night (`renvoyer`).
- Wall grazed by the sun read black: `style.rasant`.
- Asphalt in shade read navy: `ROYALE_REBOND` 0.4. Flat colour reads lilac: add patches and grain.
- Sand like pebbles or a blur: `GRAIN_SABLE`. A hard grey shade band: blur it 2.4 m and tint it warm.
- A mesh of the ground with height needs `userData.devant = false`, or two more programs link; `plein: 1`: same.
- Hub road or grass over or under the zone: pierce or stop what the hub lays there (a hole over the dodecagon's edge is lost).
- Constants shared by a builder and `lointain.ts` (`ROYALE_REBOND`, `GARDE_PLACE`, `GARDE_QUAI`) change together.

**Seats, cars, paint**
- Pack chairs and benches are player seats (T301): keep their front clear (standing place, 0.44 m seat); the 0.32 m low chairs give none.
- Parked cars can be taken (T300): leave each a way out and a clean spot. `garer` parks across a side street's mouth: cut its sidewalk (`debouches`, T678). Also T680.
- Paint on folded ground read the wear off place: shift its reading with `aP.w` (T302).

**Process**
- The pack's base64 can spell a forbidden name by chance (`docs.mjs` red): change the material's salt `SEL`.

## How to add a zone

A place is a file (`docs/lieux/`: `fiche.md`, `controle.md`). **Notables: `notables.md`; signs: `enseignes.md`; shops: `devantures.md`.**

0. Facts first: a details document like `docs/details-royale-tuileries.md`; raw downloads never committed. Licences, credits: `CLAUDE.md` §3. No name, sign or poster.
1. New place (or a worktree without survey: `--releve`): `python3 tools/lieux/lieu.py <nom> --nouveau --cadre x0,x1,y0,y1 --porte x,y,nx,ny --releve` writes a draft `tools/lieux/<nom>/fiche.json` (survey; `opencities.md`). Then edit it (door, area, height, `vie.pelouses`).
2. Build (with `rustc`, else slow: `moteur.md`, "Build speed"): `python3 tools/lieux/lieu.py <nom>` writes the pack `client/public/zones/<nom>-v<n>.txt`, the generated `shared/lieux/<nom>.ts` and the report. After a fiche change outside the pack: `python3 tools/lieux/lieu.py --catalogue` (no survey). Bump `paquet.version` at each pack change.
3. Never edit `shared/zones.ts` or `shared/lieux/` by hand: the first only gathers the generated entries (`ZONES`, `ROYALE_MURS`).
4. Control from the first pack, before any detail pass: `node test/lieu.mjs <nom>` (from `client/`; no name: every zone). Accepted defects: `client/test/lieu/exceptions.mjs`.
5. `lieux.test.mjs` fails if catalogue or pack strays from its fiche; `lieu-*.test.mjs` are the control in vitest.
6. Look (§7): `node test/lieu.mjs <nom> --court` (5 views), `--vue x,y,cap`, `--images`: 12. `npm run check -- --lieu <nom>` is the loop.
7. History: `docs/lieux/<nom>.md`.

## Limits true for any zone

- No zone opens outside the day world (T190, `jeu/passage.ts`): a pack never shows at night. No photo pack. No reflection pass, no climbing onto terraces, nothing knocked over.
- A player in a zone not loaded here shows in the far scenery.
- Unmeasured: frame time, iPhone, fast opening, textures alternating with photos (B549).

## Files

- `shared/`: `zones.ts` (`ZONES`, area registry and queries; `ROYALE_MURS`), `lieux/` (generated: `<nom>.ts`, `index.ts`; never by hand), `world.ts` (`ouvrirZone`, `fermerZone`, gate), `walker.ts` (grid), `proto.ts` (`ZONES_PROTO`); `comportements/vie-zones.ts` (life), `comportements/assis.ts` (seated).
- `portes.ts` (`shared/`, barriers); `client/src/zones/`: `zones.ts` (`garderZones`; fetch, build, cue), `cycle.ts` (life cycle), `chauffe.ts` (warm-up), `paquet.ts` (reader), `rives.ts`, `pres.ts`, `pres-lumiere.ts` (HD shops), `inst.ts` (copies), `masque.ts` (hub trees), `porche.ts`, `mobilier*.ts`, `recul.ts` (distance), `ecran.ts` (walls), `camera-mur.ts`, `deblai.ts` (`jeu.md`).
- `client/src/jeu/`: `zones.ts`, `zones-mobiles.ts`, `vie-zones.ts`, `place-loin.ts`, `camera-mur.ts`. Elsewhere: `personnages/assis.ts` and `foule-assis.ts`, `decor/portail.ts`, `lointain.ts` (far scenery).
- `tools/lieux/`: `lieu.py` (entry), `<nom>/`, `commun/` (`volumes.py`, `saintdenis.py`, `maisons.py`, `facade_relief.py`, `croisee.py`, `etoile.py`, `gare.py`, `facade_gare.py`, `opera.py`, `vitrage.py`, `bulle.py`, `oeuvres.py`, `arc_etoile.py`, `arbre_voyelles.py`, `palais.py`, `scans.py`, `figures.py` (`docs/details-louvre-sculptures.md`), `mobilier_*.py`, `brouillon.py`, `raccord*.py`, `voisin.py`, `voir.rs`, `pignons.py`, `limite.py`, `chez_voisin.py`, `rideau_taille.py`, `fiches.py`, `profil_rue.py`, `lorette.py`, `magenta.py`, `contresens.py`, `*_pres*.py`, `facades_paix*.py`, `numeros/`: `devantures.md`).
- `tools/map/`: `zones.py` (survey, area, pack writer), `zones_outils.py` (light, walls, ground, atlas), `zones_madeleine.py`, `zones_royale*.py` (`_facades`, `_eglise`, `_sculpture`, `_platanes`), `zones_tuileries*.py` (`_feuil`, `_statues`), `releves.py`, `opencities.py`.
- `client/public/zones/`, `server/index.ts` (`lieu`, `rappelerVoitures`), `deploy/publication.mjs`.

## Checks

Vitest (`client/test/`):

- `notables.test.mjs`, `lieu*.test.mjs` (`controle.md`), `lieu/` (its rules), `lieux.test.mjs` (fiche, catalogue, packs), `lieu.mjs` (`--court`, `--vue`, `--images`; `--neuf`: 75 % warning).
- Engine: `zones.test.mjs`, `zones-moteur.test.mjs`, `zones-cycle.test.ts`, `zones-mobiles`, `t494`, `t710-rangs`, `zones-chaine`, `zones-boucle`, `t1055-`, `t383-`, `t389-`, `t402-`, `t455-`, `t499-`, `t709-`, `t504-`, `t695-`, `t582-carrefour` (`t582-essai.mjs`), `t608-carrefour`, `t600-annexes`, `t442`, `t451-relief`, `t452`, `t384-`, `t492-`, `t633-opencities`, `t625-`, `t680-`, `t681-`, `t685-`, `t686-`, `zones-ecran.test.ts`, `place-loin.test.ts`, `camera-mur.test.ts`, `vie-zones.test.ts`, `assis.test.ts`, `t286-`, `t739-`, `t441-`, `t550-portes`, `t668b-portes`, `t551-finitions`, `t571-`, `t602-rasant`, `t651-` to `t656-`, `t678-debouches`, `t720-voir`, `t736-`, `t737-`, `t741-`, `t743-`, `t744-`, `t995-`, `t1070-`, `t606-`, `t682-` (`.test.mjs`), `relais.test.mjs`.
- Places: `t6*-amsterdam`, `t6*-clichy`, `havre`, `tuileries.test.mjs`, `t285`, `t287` (garden); `t580-`, `t260`, `t271`, `t282`, `t284`, `t302` (rue Royale) (`.test.mjs`).
- `zones.mjs` (browser).
