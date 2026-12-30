# Scenery: sculpture, horses, fountains, ornaments (`sculpture.ts`, `ornements.ts`, `decor/chevaux.ts`, `decor/marbre.ts`, `decor/monuments.ts`)

Figures are modelled by code as distance fields and meshed by surface nets, after load. Light and materials: `lumiere.md`.

## Rules in force

- **No file downloaded:** every figure is modelled from knowledge of the public-domain originals in the field of `sculpture.ts`. Figures are built with their pedestal alone and meshed in the deferred jobs (three per horse pair: masses, fine pieces, far level).
- **Pedestal boxes are `STATICS`, never edited for looks:** collisions, climbing and baked shadows stay as they are (T210, T230, T252). The moulded pedestal (`piedestal`, `PIEDESTAL`, T252: plinth, base, die with a recessed panel, cornice with a drip, shade baked × 0.74 in vertex colours, 146 triangles) keeps the box's envelope 3.8 × 6 × 5.85 m.
- **Pancarte du piédestal (T1130, owner, 30 Dec; temporary, until he asks to remove it).** `decor/pancarte.ts`, the only place where its text is written: an ivory board in a wooden frame, 3.3 × 2.3 m, held 5 cm off the granite by four brass brackets, on the +x face (Tuileries side) of the obelisk's pedestal, over part of the golden diagram.
  - Child of the pedestal's mesh: hidden or shown with it in every world. One mesh, one material, 322 triangles, one 1024 × 746 texture, no new program (it borrows the shaft's: `CLE_ARCADES`, night class `relief`, snow included). Its contact shadow is painted into the pedestal's own atlas. Warm gain on the paint: the face is in the shade in the afternoon, the ivory would turn blue grey.
  - Real names and « Roland-Garros » are exceptions limited to this text (`docs/personnes-autorisees.md`, `docs/regles/strictes.md`). The button LIRE: `docs/domaines/jeu.md`.
  - **To remove it:** delete `client/src/decor/pancarte.ts`, `client/src/jeu/actions/pancarte.ts` and `client/test/t1130.test.ts`; the import and the `pancarte( … )` call around the pedestal in `decor/monuments.ts` (keep the `add(pedestalBox…)` inside); the line in `jeu/actions/index.ts`; `lire` and `lireAria` in `jeu/textes.ts`; `pancarte` in `jeu/icones.ts`; its row in `docs/personnes-autorisees.md`, the exception in `docs/regles/strictes.md`, and its text in `docs/domaines/decor.md` (table), `docs/domaines/decor/sculpture.md`, `docs/domaines/decor/histoire/sculpture.md`, `docs/domaines/jeu.md`, `PLAN*.md` and `PROGRESS.md`. The Git history keeps it.
- **Horses (T210, redone by T230; `decor/chevaux.ts`).** Two Marly groups on the west avenue (horse and groom), two winged groups at the garden gate (rider with trumpet). One mesh and one draw call per pair (`t210-marly`, `t210-ailes`), each culled by its own sphere.
  - Pose: horse at a slant on its pedestal (`LACET` 35°, front to the outside of the pair), head turned 20° back (`TETE`), rock a low mound at the hooves; figure 5.7 m above the pedestal (5.9 m at the trumpet). Pedestals keep their long axis along the avenue, groups turned to the square: **facing not confirmed** by a written source.
  - Two cell sizes from one field (`Sculpt.fin`, `Sculpt.mesh(…, zone)`): fine primitives at 13 cm (`FIN`), masses at 22 cm (`MAILLE`), 20 cm of overlap (`RECOUVRE`) so no gap opens (`t230.test.ts`). Other sculptures pass no zone.
  - The pendant is the mirror of the first (`miroir`: x negated, triangle order swapped; an instance cannot be mirrored without flipping faces), merged at its place (`paire`).
  - **Far level** from 200 m of the middle of the pair (`LOIN_D`; it was 120 m until T397: its 42 cm cells lose the hind legs, B754), ± `LOIN_MARGE` 3 m (`proche`); 42 cm cells swollen by 5 cm; only one of the two is visible.
  - Triangles per pair with pedestals (T230, before T252's + 244): 6,572 and 7,088 near, 896 and 1,032 far.
- **Marble (T397; `decor/marbre.ts`).** One material for the four groups and their far level, own program. A 256 × 256 tile computed at load, read three times per pixel; an inscription texture (768 × 256) read twice on the square-side panel only (`INSCRIPTIONS`, `inscriptionDe`: La Renommée south of the garden gate, Mercure north, as in `tools/map/data-details/osm_points_in.csv`; both Marly groups share one title). Hollows and the figure's own sun shadow come from its field, per vertex, at load (`cuireMarbre`, attribute `marbre`). Pedestal details are drawn in each face's frame (`FACE`) and filtered by `fwidth`. Snow on tablet edges at Christmas.
- **Fountain figures in patinated bronze (T172, B307).** Material class `PATINE` (0.24) in the vertex-colour alpha (metalness 0.24, roughness 0.68 through `vcMetal`'s existing formulas: shader untouched), `BRONZE_FIG` `0x54563c`, patina per vertex at meshing (`patine`): up to 72 % `VERT_DE_GRIS` `0x7fa690` on open surfaces facing the sky. Gilded fish and crowns, rocks, basins and stem keep their classes. Trap: **a dark colour on `vcMetal` at metalness 0.5 is a reflectance: the figure turns into a black silhouette.**
- **Occlusion per vertex** from the field since T7 (two probes at 4 and 9 cm along the normal, at most half the light removed). A three-scale version and a lightening patina were tried and removed (T123, B138): nothing visible. What stone figures would need: B68 (`PLAN.md`).
- **Basin water (T115, B114):** `EAU_BASSIN`: roughness 0.24, reflection 0.68, colour `0x44724f`; the reflection is read in a blurred level of the environment map (a mirror facet per swell read as a mosaic of dots). After the Christmas world, whose fountains are frozen (`geler`), **every setting goes back to the one read on the day material, never to a number written there** (T170, `fontaines-gel.test.ts`).
- **Fountains far level:** one mesh `fontaines-loin`, lighter from 65 m (`maillages.md`). At the festival night `eauNuit` turns the water to rainbow colours (`mondes.md`).
- **Street furniture keeps 0.95 m from a balustrade** (`PASSAGE` in `shared/world.ts`, wider than a walker's 0.84 m; T178, B245).

## Limits

- Figures stay coarse close up (8 cm mesh for the fountains, 22 cm for the horses): marble hides facets, not the missing faces and hands (B68). Fountain stem and basin undersides are still the dark metal class.
- Horses: seen head-on from about 35° off a pedestal's axis a group reads as a narrow column (B497); the garden rider is hidden between wing and neck, the wing reads as a blade (B496) and overhangs the tablet by up to 0.13 m; Mercure holds the trumpet too (one figure and its mirror). The far-level switch was never looked at frame by frame.
- No rendering test reads the water's colour. Frame time of T210, T230, T172 never measured; nothing verified on an iPhone.

## Files

- `decor/marbre.ts` (T397: the horses' marble, its textures, hollows and shadows from the distance field, its shader block)
- `decor/monuments.ts` (obelisk, fountains, guérites, balustrades; at the festival night `eauNuit` turns the fountain water to rainbow colours — falling sheets repainted rainbow-striped on their own canvas (no extra texture), basins and spray cycling through the hues — with no new shader program)
- `decor/pancarte.ts` (T1130: the sign on the obelisk's pedestal, its text, painting and geometry)
- `decor/chevaux.ts` (T210, T230: the sculpted rearing horses of the west avenue and of the garden gate, their mirrored pendants, the pair mesh and its far level)
- `ornements.ts` (lamps, rostral columns, gilding, fountains, statues; the shared `vcMetal` material)
- `sculpture.ts` (SDF figures by surface nets, built after load; T230: two cell sizes from one field, `fin` and the `zone` of `mesh`)

## Checks

One line per test; what each proves in full: `histoire/sculpture.md`, "Checks".

- `t210.test.ts` in vitest (T210: under `?feuilles=0` no picture and the old domes; far city plus pictures lighter than the far city before, measured on both builds of the same test; every picture more than 59 m outside the play area (64.7 m measured; a fixed bound since T231); nearest first; the far flag outside the matrix columns the shader reads; second mesh on the T141 material, four triangles a picture) … Also: `t230.test.ts`.
- `t230.test.ts` in vitest (T230: pedestal alone unchanged, figure above its tablet with only the wings overhanging; at most 1,250 triangles more per group than T210's, far level under 600; ears on top, nose far ahead of them and lower, neck thinner than the trunk, forelegs in the air, hind hooves down, tail above the croup and down again; no vertex under the belly between hind legs and forelegs) …
- `t252.test.ts` in vitest (T252: a cut box keeps the box's envelope, has 32 slanted faces, every face outward and none towards the ground; mouldings turned away from their axis, drip downward, recessed panel behind its band; pedestal: 146 triangles in the old envelope, one panel back per face, at least four slopes under the die and three above) … Also: `t230.test.ts`.
- `t172.test.ts` in vitest (T172, B307: the fountain figures' material class is matte, verdigris on clear tops, bare bronze below, gold kept) and `sol-ombres.test.ts` (T118 stage; T172: one fill per barrier stack at half coverage, a thin shadow along each LED mast, two full volumes per parked car before the people's copy, along `PARKED`'s heading, over the raised pavements).
- `t1130.test.ts` in vitest (T1130: exact text, board against the granite and hanging from the pedestal, where LIRE shows, message opened and closed by touch, every forced close)

History, measurements and replaced versions: `histoire/sculpture.md` (search it, do not read it whole).
