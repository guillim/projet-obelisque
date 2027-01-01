# Characters: the sculpted head (`personnages/tete-heros.ts`, `tete-fichier.ts`, `tools/humans/tete/`)

T1230: the player wearing pack body h1 has a sculpted head: skin, real eyelids and gaze, mouth, hair and beard made of strands, five expressions. T1231: the woman player (f1) and every pedestrian drawn with a pack body wear one too, on the same topology and programs. Base mesh: ICT-FaceKit (MIT, USC Institute for Creative Technologies). The hero's face, skin and hair are made by the scripts; the eight others keep the face, skin colour and haircut of their own pack body (invented people, MIT). The pack: `paquet.md`; the outfit and collar under it: `heros.md`. T1233: all eight also have their hair redone, shell and strands, like the hero's, h4 his beard too. Measurements: `PROGRESS.md`, "T1230", "T1231", "T1233".

Why it was done this way, dead ends, remaining defects and next ideas: `synthese-graphismes.md` (only to improve the look).

## Rules in force

- **Who wears what** (`poserTete` in `rendu.ts`): the h1 player wears the hero's head; the f1 player and all pedestrians wear their own body's face (`p1` for h1). The body underneath hides its whole head for the hero (`SANS_TETE`, 512 added to the pattern code in `aShirt.w`), its skin and eyes only for the others (`SANS_PEAU`, 1024): their hair is redone (below); a face without a haircut in the file would keep the body's.
- **Kept hair is a list of body vertices in the file** (`garde`). One more row of skin triangles is kept at the hairline of h3, f2 and h4 only (`lisiere` in `origine.py`: daylight showed at their forehead or temple); on f1 and h5 that row shows as dark teeth. `detacherCheveux` duplicates the vertices that hair and skin share, or the hidden skin stretches into shards.
- **Redone hair** (T1233, `coupe` >= 0 in the file; `coiffure.py`): nothing of the body's hair is drawn any more, cut-out locks included (`garderCheveux(…, refaits)`, `refaits` in `rendu.ts`); `garde` then holds only the skin that carries a necklace. The shell and the strands come from one surface, measured on the original hairstyle (radius by direction around the whorl, hairline read in the atlas), so the silhouette and the colour stay those of the far levels. **Every face carries the same shell vertices and the same 900 strand places**: a face without redone hair folds its shell into a point and its strands are family 4, which the vertex shader drops. Strands leave the skin in the direction of the hairstyle (f1: up and back, to the bun). h4 spends 380 of his places on the beard. **Curls** (h3, f3) are one tile painted in the part of the colour map the bun does not use, repeated 7 x 3 over the shell (`BOUCLES`), and curled strands.
- **Two groups, whatever the number of faces**: the hero, and the eight faces together. A group is one instanced mesh per level and two of strands. The vertex shader pulls its face's line from integer textures by `gl_VertexID`, the pixel shader its layer from a texture array. **At most 5 draw calls a group.**
- **Three levels by size on screen**, not by metres (`tailleTete`, `SEUILS`): level 0 above 0.125 of the height (about 1.7 m at 60° of field), level 1 above 0.032 (about 6.8 m), level 2 beyond. Margin 9 % on each side; the memory of the level is per person, in `etats`. **In a crush** (within `SERRE_D`, 7 m, on a body that is not at level 0) a head is at level 1 at best, without strands or expression, and only the first `SIMPLES` (12) of them: the next take level 2.
- **Nothing pops:** the share of strands drawn (`partBrins`) follows the size continuously, each strand thickens from nothing, those left are wider (`largeurBrins`), and strands and expressions (`partVisage`) are back to zero before level 2, which reads neither. The strands of a passer-by fade out earlier than the hero's (`SEUILS.brins.passant`, about 4.5 m at 60° of field): they are met by the dozen.
- **A baked hair shell carries the hairstyle, strands only finish it.** The strands painted in the shell, the beard and the brows (alpha of the colour map) are what is seen at the game camera. The shell's edge fades over the forehead only (same alpha, alpha to coverage; `front` in `coqueC`): sides and nape stay full, or their strands stand out like a comb.
- **The grain of the redone hair is drawn by the shader, not by its map** (T1233, `MECHE`, `COULEUR`): the map has 512 texels around the head in 8x8 blocks, where a strand cannot survive, and the shell read as a smooth cap. The shell's last vertex byte (`vAo.y`, `grain` in `coiffure.py`) says what to draw: 0 nothing (hero, bun), 0.2 to 0.45 three widths of lock (tone, depth, frayed edge) with the share of grey above 0.2 (`gris`: h4), 1 curls (relief from the slope of their depth, outline cut where the shell is seen edge-on). The finest width fades before it goes under a pixel, so no level change shows. The shell must be empty along its own border (`2*d` in `matiere`), or its straight edge shows on the forehead. No program, texture or triangle.
- **Judge a haircut's tint on its unvaried person too:** most passers-by wear a palette tint (`m.chev`) that replaces `teinte`.
- **Strands never enter the shadow map,** nor does the head: the ground shadow is the body's. The shadow of the hair on the face is baked per vertex for a few sun directions (`aOmbre`, `vOmb`).
- **The nose's sharp shadow is computed, not drawn** (`uNez`, `gOmb`): no pass, no texture. The ray to the sun is cut by two sections of the nose, in the middle and at the wing (`nez` in the file: ridge line and underside line of each). It is affine, so the vertex shader does it and the edge stays sharp between vertices. On passers-by the middle section counts only away from the axis (`uNez[1].w`): under the nostril it left a lone dark corner.
- **The colour map's alpha holds two things**: below 0.5 the share of skin hidden, above it the tone of the hair. They are painted and reduced apart (`couv`, `ton` in `livrer.py`): averaged together, the beard became a flat mask. Its edge on the cheek is broken by noise, and the strands thin out across it.
- **Neck seam**: the back of the neck takes the skin's median tint along the shared edge, and its own occlusion.
- **One line per head:** the bones, expression, gaze and tints of a head are one line of a small float texture (`uFiches`), rewritten without allocation.
- **Sky and golden rims are tinted by the hair** (`BORD_POIL`): the body's rim whitened a dark beard.
- **Programs are born at load** (`gabaritsTete`): three, whatever the number of faces; caps in `elague.test.ts`.
- **Expressions** come from what the game knows (`visage.ts`, array `mine`: smile, surprise, fear, anger): a blow startles then frightens, falling frightens, a hug, a cradle or a selfie smiles, a frown or an emote shows its own. Their sum stays about one face.
- **Skin gain** (`peau`): the head's skin model came out more orange than the body's; the file's gain matches neck and hands. It was measured on captures of the same pose.
- **Files:** `tex/v1-h1-tete.txt` with maps `-tete-c`, `-tete-n` (512 px, 6x6 blocks) for the hero; `tex/v3-gens-tete.txt` (eight faces), one shared relief `v3-gens-tete-n` (256 px, 8x8) and one colour map per face `v3-<face>-tete-c` (512 px, 8x8) for the others. Sent as raw size, then base64 of raw deflate. A missing, cut or foreign file leaves the pack's head on those that need it, and blocks nothing.
- **A body waits for its head, 8 s at most** (`TETE_ATTENTE`), so that it never changes head on screen; later than that it keeps the pack's for the visit. The load already waits for the pack behind its screen.
- A changed file takes a new version name in `paquet.ts` and in the generator; its licence notice `LICENCE-ICT-FaceKit-MIT.txt` goes with it.

## Adding a face

No constant of a person is in a shader: eyes, scale, tints and atlas places come from the file or from the head's line.
1. The person needs a pack body. `origine.py` reads its geometry and atlas; add its eye line to `OEIL`.
2. `passants.py`: one entry in `VISAGES`, one in `IRIS`. The base mesh is wrapped on the original face, landmarks first; look at the lids, the mouth corners and the neck at 1 m.
3. Fingerprints (`EMPREINTES=1`). No draw call, no program; about 151 KB of download and 100 KB of graphics memory.
4. A necklace painted on the body's skin: add its atlas points to `COLLIER` and an edge margin to `MARGE`. The sculpted neck then stops above it and the body's own chest stays visible; look at it in the shade too, and on the woman player (f1's body).
5. Several skins or hair colours on one face: the person's own tint (`chev`) already colours painted brows and beard.

**Redoing the hair of a face:** one line in `COUPES` (`coiffure.py`): whorl, direction (from the roots to the tips, or pulled back to a bun), strand length, thickness over the skin, fading of the hairline, tone, `gris` (sides, top), `effile` (slope of the frayed edge); then the generator, and look at 0.8 m from the front, side and back. No program, no draw call, no triangle more: the shell and the strand places are already there. The eight lines there show a receding cut, a bun, short hair, a fringe, a long bob that leaves the skull, curls and a beard.

Passers' necks go matte and lose the warm ambient tint of the face from 5.5 to 11.5 cm below the eyes (blue channel of the shared relief, 0.76 to 1; the hero's stays under 0.76): the pack's body has neither, and the join showed orange against violet in the shade.
Wholly invented ICT faces were tried first for pedestrians and dropped: orange, doll-like, below the originals (`PROGRESS.md`, "T1231").

## Limits

- f2's neck keeps a faint, slightly paler sliver above the necklace at 0.6 m.
- Redone hair: less relief than the hero's, whose hair is longer and in locks; from behind in full sun, darker than the pack's. h1 stays a little darker than his original, the temples of h1 and h4 are cleaner than real ones, and the tips of f2's bob show small teeth at 0.6 m.
- During a blink the eyelids show a jagged dark brown edge at 0.6 m (since T1231, B1715).
- Beyond 28 to 32 m, and in the standing crowd, the head is the crowd body's, fitted to the sculpted one (T1232, `foule.md`): hair is a plain shell, without strands or highlight, and eyes and mouth are those of the body's atlas.
- Mouth corners at level 1 may show one darker pixel at the game camera.
- The nose's shadow ignores expressions and what shades the head from outside; the brows and the hair keep the soft baked one.
- Hair does not move with the wind or the run (B1640). Strands of a close head, and the edges and curls of the redone shells, are drawn with alpha to coverage: they need the canvas's antialiasing.
- Expressions stop where the head is about 30 px high. The tongue and the inside of the mouth are plain.
- Not checked: an iPhone, every frame of a hug or a punch seen close, a driver in a car.

## Files

- `client/src/personnages/tete-fichier.ts` (reads the file, no rendering import), `client/src/personnages/tete-heros.ts` (levels, materials, strands, instances).
- `tools/humans/tete/` (offline chain: `LISEZMOI.md`; `origine.py`, `passants.py` and `coiffure.py` for the pedestrians); `client/test/tete-commitee.ts` (reads the shipped files).

## Checks

- `npx vitest run test/tete-heros.test.ts` (no browser): file sound and within the triangle ceilings, cut or foreign file refused; the two sections of the nose follow the skin; levels and margins by 0.2 m steps; strands and expressions at zero before level 2; hero and pedestrians share their programs, eight faces one call, no shadow, the crush rule; kept hair never shares a triangle with hidden skin; the eight redone heads have their strands near the head, none in front of the eyes, and none of the body's locks; a passer-by has no strand left at 5 m; player and pedestrian on one body each wear their own, at every distance; under a winter hat every strand point above its edge is hidden, families 0 to 2 (h4's grey hairs share family 2 with his beard, which stays 49 mm below the edge), and nothing below it; a player whose sculpted head file is missing keeps his cut locks (T1161); no screen derivative inside the curls branch; expressions without a jump at 60 and 120 images a second, interrupted blow included.
- `test/t298-chargement.test.ts` (load order, each missing file, heads too slow, common files asked once), `test/premier-dessin.test.ts` (the real heads are born at load, no new state), `test/paquet-empreintes.test.ts` (shipped bytes), `test/elague.test.ts` (program caps).
