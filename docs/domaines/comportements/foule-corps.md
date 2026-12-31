# Crowd bodies: meshes, bake, outfits, look-alikes, textures, self-shade (`personnages/foule.ts`, `materiaux.ts`, `foule-ombre.ts`, `crowd-data.ts`, `tools/humans/foule.py`, `foule.mjs`)

The simplified bodies of the 200 ambient people and the 150 spectators: how they are baked, dressed, coloured and lit. Which level is drawn at which distance, full people, silhouettes: `foule-niveaux.md`. Stances, stride, phones: `foule-poses.md`. The material rules of full people: `docs/domaines/personnages.md`.

## Rules in force

- **Principle (T24), unchanged:** one instanced mesh per crowd body and detail level; poses come from one bone texture with a row per body × loop × frame, shared by everyone, each instance only picks its row. Cheap material: light per vertex, two bones per vertex, no shadow cast, opaque; people chosen per frame and drawn nearest first. **One shader program for all crowd meshes**, and it has **no attribute left**: a tenth attribute stopped it from linking (T158), so new per-person data travels in an existing one (the pattern code in the second component of `aRow`, the self-shade in the length of the normal).
- **Seven bodies, 21 meshes (T78, T303).** `python3 tools/humans/foule.py` reads the committed pack (`client/public/tex/p2-*`: no Blender, no raw file; **run it again whenever a pack model changes**), samples colour and class (other, top, bottom, hair, skin) per triangle, and `foule.mjs` welds, simplifies and writes `crowd-data.ts`. Bodies: h1, f1, h3, f2, h4 (heavy older man in a vest), h5 (polo and shorts), f3 (curly hair, mini skirt); the older bald man h2 is left out.
  - Shape: nearest level by regions (rest 300, head 210, feet 150, hands 96), then about 300 and 110 triangles; the simplification runs in a space stretched below the knee so calves, ankles and shoes keep their shape.
  - Far level of h4, h5, f3 (`FONDS` in `foule.mjs`): 150, 140 and 190 triangles and locked vertices at ankles or wrists (in 110, f3 lost her hair and her feet floated, h4's arm melted into a cape). At every level the hem is locked, the thigh hidden under a skirt or shorts is left out, and the neck is kept (`COU_MIN`). h3's afro and f3's hair are convex hulls. The far silhouettes are fitted on this level, so they follow.
  - Hard edges without extra vertices: each triangle's class is carried by its last vertex and the fragment shader takes that vertex's colour (`flat` varying) when the three are not of one class.
- **Who wears which body (`tenuesFoule`, `personnages/foule.ts`).** Body, hair and top are chosen together, with shares (`PARTS`) and a quota (`QUOTA`: without it the neighbours' rule alone gave h4 16.7 % of the concert): no body under 1 in 12. The simulation's own draw of a model is no longer read.
  - Look-alikes: against the people within 3 m already dressed, a free body first, else neither the same hair nor a close top (CIELAB gap under 25). h1 and f1, which players wear, never take their original hair. **Dark hair counts as one (T398, `teteDe`).** A pure function of rank and place: the same on every phone.
  - Outfits (`tenues.ts`): tops and bottoms from the pedestrians' lists, hair from the model's variants, half the people slightly tanned, height 0.97 to 1.03, build 0.96 to 1.04; of 64 stable draws per person the one with the fewest clashes is kept; a loud top is offered on the first draw only; sand and cream tops are replaced in the crowd by lilac and charcoal (without cloth texture they read as a bare chest).
  - The 36 pedestrians and the crêpe queue have their own rule (`personnages/sosies.ts`, `personnages.md`); pedestrians and crowd are not compared with each other.
- **Someone drawn out of a crowd keeps body and outfit:** it is given its model's rank in the pack and its twelve outfit numbers (`people.look(…, tenue)`); without the pack, the fallback profile of the same sex with the same top colour. So a body that only a crowd wears must exist as a full person too (T303's test: same body from crowd to full person).
- **The singer** is model f1 with her red top, scaled so that her head bone sits 5 cm above the old profile's: the microphone is built for that height.
- **Colour without the pack:** no texture; the vertex shader computes the colour (the vertex's own, or the person's tint times the cloth's luminance over the garment's mean, the rule of `proches.ts`), the light (scene sun and hemisphere plus constant sky terms `ENV_AMB`, `ENV_REFLET` in `materiaux.ts`, fitted by hand to the full people) and the baked shade of the square (one texture read per vertex). **Fit the sky terms again if the sky, the sun or the pack textures change.**
- **With the pack, crowd bodies read their model's textures (T96; `crowdMat`, `texturerFoule`, called from `people.modele`).** Per pixel, the model's colour atlas and mask map already on the GPU: no new texture; `uTex` is the share of texture, faded in 0.6 s when a model lands during play.
  - Baked UVs: a simplified triangle whose corners are pack vertices of one atlas island takes their exact UVs; one across a seam takes the island of the triangles it replaces; vertices are doubled along seams.
  - **Three kinds of triangle stay in vertex colour, each for a defect seen:** those whose UV triangle passes over a notch of its island (armhole, crotch: it read the atlas background, the "dark band"); those with a UV edge longer than 2.5 times the model's density; every hair-class triangle (the pack paints the scalp as skin under the hair cards: a pale bald patch).
  - Tried and dropped: every textured triangle on one island (seam-keeping simplification stalls above budget); a narrower hair rule by the atlas's hair mask.
- **Patterned tops (T158):** the crowd shader computes the same pattern as full people from the rest position (`personnages/motifs.ts`), only with the pack's textures. The outfit's tint stays the mean colour of the top, which silhouettes, look-alike rules and the colour match at the swap read. Carried things exist on full people only.
- **Baked self-shade (T258; `personnages/foule-ombre.ts`, called by `geometriesFoule`).** Once at load, in the rest pose, a clarity per vertex (disc occlusion, a band under the hem, a fall towards the soles), carried in the length of the normal; open parts gain 7.5 % at most (`regain`) so tops keep their brightness. A stronger setting was dropped for the swap with full people.

## Limits

- Flat colours without the pack; with it, hair cards, hair hulls and hair-class triangles stay flat and helmet-like (B237), and 10 to 14 % of a model's body triangles stay flat-coloured.
- At the swap with the same full person the mean colours agree (T120, `foule-niveaux.md`) but one person's band can differ by up to 27 levels; dark cloth has a bluish floor from the constant sky terms (B238); T258's shade makes the crowd body's trousers darker there, not measured in a browser, and the far silhouette has no such shade.
- T258 alone does not change how the crowd reads on a phone (before and after barely told apart on ×3 crops); the seven stances barely read beyond 16 m (B552).
- h3 has one hair colour. The singer's hands cross under the microphone.
- Same body within 1.5 m still happens (26 pairs of 942 at T303); with same dark hair under 1.8 m, 2 pairs (T398).
- `foule-textures.test.ts` covers the baked UVs and the material, not the call from `people.modele`.
- Frame time never measured on the final bakes (T96, T100, T303); two texture reads per crowd pixel never timed on a phone. Nothing seen on an iPhone.

## Files

- `client/src/foule-fin-data.ts` is generated by `python3 tools/humans/foule_fin.py` (T371), do not edit: run it again after any change of a pack geometry file (`t371.test.ts` compares the CRC and fails otherwise). `client/src/personnages/foule-fine.ts`: level rule and fine geometry.
- `crowd-data.ts` is generated by `tools/humans/foule.py` (which calls `foule.mjs`), do not edit: `python3 tools/humans/foule.py` from the repository root, after any change of the pack's models (`pip install astc-encoder-py numpy scipy`, `npm ci` in `client/`).
- `client/src/personnages/foule.ts` (T78: reader of the crowd bodies, outfit of each crowd person) and `personnages/tenues.ts` (summer tops and bottoms shared with the pedestrians; at the festival night, T64c, `habitsFestival` fills `HAUTS`/`BAS` with festival colours, mostly dark since T393, and at Christmas `habitsHiver` with winter ones; the crowds and far silhouettes take theirs from their outfit seed, `hautMonde`/`basMonde` in `MONDE`; patterns lean to stripes, contrasting sleeves and bands, `PARTS_FESTIVAL`; per-instance colours only, players keep theirs).
- Also named in the rules above: `client/src/personnages/accessoires.ts`, `tools/humans/foule.mjs`.

## Checks

One line per test; what each proves in full: `histoire/foule-corps.md`, "Checks".

- `node test/foules.mjs [page]` (T78, deep step `foules`; a page from before T78 fails at once): twelve crowd meshes without texture, triangles per level within 90–100 % of 770 / 300 / 110; same-model neighbours within 3 m wearing the same top, at most a third of the count given by the rule of before replayed on the same scene (a third since the review: 11 against 40) … Also: `test/proches.mjs`.
- in vitest `foule-textures.test.ts` (T96: against the committed pack, no textured crowd triangle passes over a notch of its atlas island nor has an edge running across the atlas, and a floor on the share of exact triangles per level; no hair-class triangle reads the atlas (fails on the bake before the rule, 1 to 54 textured hair triangles on each of the twelve meshes)) …
- Also (what each proves: history): `t303-foule.test.ts`, `t398.test.ts`, `t258.test.ts`.

History, measurements and replaced versions: `histoire/foule-corps.md` (search it, do not read it whole).
