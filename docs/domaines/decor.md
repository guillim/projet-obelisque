# Domain: the square's scenery

**How to read this domain (T1123).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/decor/histoire/<topic>.md` holds the trials, measurements and replaced versions, moved as they were: never read whole, searched (`grep -n T233 docs/domaines/decor/histoire/*.md`). Light, shadows, reflections and colours: `lumiere.md`. Fluidity tricks and warm-up: `performance.md`. Places around the square: `zones.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force at the top ("Rules in force"), in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes, a topic not named below, a `.ts` of `client/src/decor/` named in no "Files".

## What is in the game

The Place de la Concorde at real size and layout (OpenStreetMap and City of Paris open data; play area about 213 × 344 m), on a clear summer afternoon: obelisk with carved signs, two fountains with jets and sculpted figures, eight pavilions and statues, the marble horses, rostral columns and lamps, the two palaces with glazing, doors and pediments, the Tuileries wall with its greenery, the quay, the bridge and the east exits; 380 trees as pictures with their vault and wood; a ground with paving layout, wear, road paint as a mesh, manhole covers, leaves and puddles; street furniture (advertising columns, metro stairwells, bus shelter, bins, barriers, 23 parked two-wheelers, work sites with fences, a coach, a van and two diggers, portable toilets with a records sheet, a pixel mosaic, loops); around it the far city, far bank, landmarks at their real bearings and a painted or photo sky. Two other worlds reuse it: the festival night and the Christmas world; a funfair and a train belong to the places. Whatever stands between the camera and the player dissolves or opens.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `shared/world.ts`, `shared/map-data.ts`, `marks-data.ts`, `furniture-data.ts`, `tools/map/`, statics, props, turned footprints, golden digests | `docs/domaines/decor/monde.md` |
| `scene.ts`, `decor/contexte.ts`, `decor/outils.ts`, `decor/fusion.ts`, `decor/fenetre.ts`, the registry `PIECES`, merged meshes, windowing, instances, mesh names the zones rely on | `docs/domaines/decor/maillages.md` |
| `decor/sol*.ts`, `sol-vie.ts`, `decor/calepinage.ts`, `decor/peinture.ts`, `marks.ts`, `densite.ts`, `pigeons-dessin.ts`, kerbs, covers, baked ground shadows, standing height | `docs/domaines/decor/sol.md` |
| `decor/feuillage.ts`, `decor/arbres*.ts`, `decor/allure.ts`, `saison.ts`, `tools/arbres/`, wind, frost on trees | `docs/domaines/decor/arbres.md` |
| `facades.ts`, `pierre.ts`, `decor/palais.ts`, `decor/vitrages.ts`, `decor/portes.ts`, `decor/pignon.ts`, `decor/fronton.ts`, `decor/lanternon.ts`, `decor/vie-fenetres.ts`, stone, glazing | `docs/domaines/decor/facades.md` |
| `sculpture.ts`, `ornements.ts`, `decor/monuments.ts`, `decor/chevaux.ts`, `decor/marbre.ts`, obelisk, fountains, statues, pavilions | `docs/domaines/decor/sculpture.md` |
| `decor/mur.ts`, `decor/verdure.ts`, `decor/bords.ts`, `decor/sud.ts`, `decor/sorties-est.ts`, `decor/portail.ts`, railings, quay, bridge, exits | `docs/domaines/decor/bords.md` |
| `lointain.ts`, `decor/*-loin.ts`, `decor/ville-lieux.ts`, `decor/notables-loin.ts`, `decor/ciel*.ts`, `decor/air.ts`, far city, far tree masses, landmarks, far pieces a place replaces | `docs/domaines/decor/lointain.md` |
| `decor/mobilier*.ts`, `decor/reverberes.ts`, `decor/deux-roues.ts`, `shared/deux-roues.ts`, `decor/details.ts`, `decor/abri.ts`, `decor/volumes.ts`, `decor/engins.ts`, `decor/pelle.ts`, `decor/carrosserie.ts`, `temporaire.ts`, `decor/cabines.ts`, `decor/mosaique.ts`, `decor/looping.ts`, `decor/gp.ts`, coins, start line | `docs/domaines/decor/mobilier.md` |
| `decor/efface.ts`, `decor/devant.ts`, `decor/ouvre.ts`, anything tall or solid that could hide the player, a new object that can hold the camera | `docs/domaines/decor/camera.md` |
| `decor/levrier.ts`, `decor/levriers.ts`, the greyhound track | `docs/domaines/jeu/levriers.md` |
| `decor/nuit.ts`, `decor/festival.ts`, `decor/cube.ts`, `decor/noel*.ts`, `neige.ts`, `decor/neige-butte*.ts`, `decor/stade.ts`, `decor/foire*.ts`, `decor/train*.ts`, the night and Christmas worlds | `docs/domaines/decor/mondes.md` |

A file not listed: `grep -l '<name>.ts' docs/domaines/decor/*.md`. A new scenery file is named under "Files" of its topic.

## Rules in force for the whole domain

- **Everything is made by code** (`CLAUDE.md` §3: no brand, sign, logo, real venue, work or person; invented designs, blank plates). Textures are painted on canvas, geometry is built and merged, shadows are baked. The only photos are the optional pack's and the bark tile (CC0).
- **One file per scenery piece** in `client/src/decor/`, one registration line in `PIECES`; `scene.ts` stays a thin entry. A file over about 500 lines is split along its subject.
- **Fluidity is paid for.** A new still object is merged into an existing mesh and material (`maillages.md`), is in the scene at load and goes through the warm-up (`performance.md`). Give draw calls, triangles, programs, textures and page size before and after; count the operations added per pixel in a shader that fills the screen (ground, façades, trees) and recommend the frame-time measurement.
- **Nothing passes through anything:** what is drawn solid has a solid in `shared/world.ts` (`monde.md`), and a drawing never moves a collider (bounds held by tests). Decoration that is not solid says so (leaves, puddles).
- **Three worlds.** Day, festival night and Christmas share the scenery: a new material needs its night class or tint (`lumiere.md`) and its snowy variant or a reason not to have one (`mondes.md`); look at the three before handing back.
- **The player must stay visible:** any new tall object follows one of the four mechanisms of `camera.md`, mostly without a line.
- **Every switch has a margin and a fade** (distance level, list, opening): hysteresis of 2 to 4 m or its equivalent in time, the entering mesh has no size at the threshold, and a test steps around it.
- **Judge in motion.** Thin lines, joints, cut-outs and wear are filtered to the pixel size or replaced by their mean with distance; a still capture does not show shimmer, a pop or a jump.
- **Names, ranks and random draws that others depend on do not move:** mesh names the zones list (`maillages.md`, `lointain.md`), prop and two-wheeler ranks sent on the network (`monde.md`, `mobilier.md`), the far city's seeded sequence (`lointain.md`), the order of pictures in `t210-massifs`.
- **Real things are surveyed, the rest says "our drawing":** sizes and places come from `docs/details-concorde.md`; never from Google Maps or 3D Tiles.

## Traps (symptom: rule)

- A golden digest or a pinned pedestrian trace changes after a scenery change: a static or a prop moved or was inserted; append new solids last, record again only after showing the old traces come back without the object (`monde.md`).
- One more shader program at warm-up for a plain merged mesh: it used `vcSmooth`, drawn instanced only; use `vcFlat` (`mobilier.md`).
- Zone foliage changes when the site fence changes: the zones derive it from that material (`ajoure`); the alpha threshold tells them apart (`mobilier.md`).
- A program links at the first obstacle in front of the camera: the pattern switch must be the flag `userData.trame`, never a `#define` (`camera.md`).
- A tree loses its look: its matrix was rewritten after `poserAllure` by a function that resets the last row (`arbres.md`).
- The far city shifts or night windows move: a random draw was removed or reordered (`lointain.md`).
- A place opens on a hole or a far piece stays in front of it: the piece was renamed, or a far object of that ground was filed in `lointain-ville` (`lointain.md`).
- A stain reads as a shadow with no owner: it is round and soft; stains have an uneven outline and an edge (`sol.md`).
- A soft shadow pulses, or a lamp's shadow moves: the baked shade was modulated; it is read once (`sol.md`).
- White snow stripes or slabs where none should be: a material took the snowy variant by default (`userData.nue`, `nu(…)`; `sol.md`, `camera.md`, `mondes.md`).
- Triangle totals of two captures differ for no reason: the player's body is drawn from the seeded random and changes with what is created at load (`lumiere.md`); count what was built in vitest instead.
- The ground bake time cannot be compared between two loads on a shared machine: the spread is larger than the effect (`sol.md`).
- Paint or noise differs between phones: a `sin` hash of large numbers; use the multiply-and-`fract` hash (`sol.md`).
- A pool of light or a blob shadow floats over a hole: holes in the ground need an invisible lid that writes depth (`mobilier.md`).

## Known limits

- Nothing of this domain is verified on a real iPhone unless `docs/regles/projet.md` §2 says so; frame time was not measured for most tasks after 23 Dec (owner's rule on rendering tests). Each topic file lists its own.
- Alpha-tested tree pictures were never timed on a phone GPU (B171, `arbres.md`). Cars never dissolve before the camera (B555, `camera.md`).
- Much of the paving, wear and far gardens is our drawing, not a survey (`sol.md`, `lointain.md`).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/decor/*.md`) (`levrier.ts` and `levriers.ts`, the greyhounds and their track: `docs/domaines/jeu/levriers.md`; `parc.ts`, the Parc des Princes: `docs/domaines/jeu/match.md`); `node test/docs.mjs` reads them all. Tools shared by every piece: `client/src/scene.ts`, `client/src/decor/contexte.ts` and `client/src/decor/outils.ts` (`maillages.md`).

## Checks

Each topic file lists its tests under "Checks". For any scenery change: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`; rendering tests (`regression`, `mobilier.mjs`, `sol`, `nuit`, `noel`, `demarrage`, `ab.mjs`) only after the owner's yes (`CLAUDE.md` §7).
