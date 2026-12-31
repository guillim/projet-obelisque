# Characters: the sculpted head (`personnages/tete-heros.ts`, `tete-fichier.ts`, `tools/humans/tete/`)

T1230: the player wearing pack body h1 has a sculpted head: skin, real eyelids and gaze, mouth, hair and beard made of strands, five expressions. Base mesh: ICT-FaceKit (MIT, USC Institute for Creative Technologies); skin, eyes, hair, beard and the face itself (an invented person) are made by the scripts. The pack: `paquet.md`; the outfit and collar under it: `heros.md`. Measurements: `PROGRESS.md`, "T1230".

## Rules in force

- **Who wears it** (`tetePosee` in `rendu.ts`): a body of kind `GENRE_JOUEUR` on a model that has a head file, at every distance. The body under it hides its own head (`SANS_TETE`, 512 added to the pattern code in `aShirt.w`), hair cards and eyes included. A walker on the same body keeps the old head.
- **Three levels by size on screen**, not by metres (`tailleTete`, `SEUILS`): level 0 above 0.125 of the height (about 1.7 m at 60° of field), level 1 above 0.032 (about 6.8 m), level 2 beyond. Margin 9 % on each side.
- **Nothing pops:** the share of strands drawn (`partBrins`) follows the size continuously, each strand thickens from nothing, those left are wider (`largeurBrins`), and strands and expressions (`partVisage`) are back to zero before level 2, which reads neither.
- **A baked hair shell carries the hairstyle, strands only finish it.** The strands painted in the shell, the beard and the brows (alpha of the colour map) are what is seen at the game camera. The shell's edge fades over the forehead only (same alpha, alpha to coverage; `front` in `coqueC`): sides and nape stay full, or their strands stand out like a comb.
- **Strands never enter the shadow map,** nor does the head: the ground shadow is the body's. The shadow of the hair on the face is baked per vertex for a few sun directions (`aOmbre`, `vOmb`).
- **The nose's sharp shadow is computed, not drawn** (`uNez`, `gOmb`): no pass, no texture. The ray to the sun is cut by two sections of the nose, in the middle and at the wing (`nez` in the file: ridge line and underside line of each). It is affine, so the vertex shader does it and the edge stays sharp between vertices.
- **The colour map's alpha holds two things**: below 0.5 the share of skin hidden, above it the tone of the hair. They are painted and reduced apart (`couv`, `ton` in `livrer.py`): averaged together, the beard became a flat mask. Its edge on the cheek is broken by noise, and the strands thin out across it.
- **Neck seam**: the back of the neck takes the skin's median tint along the shared edge, and its own occlusion.
- **One draw call for every head of a level, one for their strands,** whatever the number of players: the bones, expression, gaze and tints of a head are one line of a small float texture (`uFiches`), rewritten without allocation.
- **Sky and golden rims are tinted by the hair** (`BORD_POIL`): the body's rim whitened a dark beard.
- **Programs are born at load** (`gabaritsTete`): three, whatever the number of faces; caps in `elague.test.ts`.
- **Expressions** come from what the game knows (`visage.ts`, array `mine`: smile, surprise, fear, anger): a blow startles then frightens, falling frightens, a hug, a cradle or a selfie smiles, a frown or an emote shows its own. Their sum stays about one face.
- **Files:** `tex/<TETE_VERSION>-h1-tete.txt` (raw size, then base64 of raw deflate) and two ASTC maps `-tete-c`, `-tete-n` (512 px, 6x6 blocks), asked with the body (`chercherTete`). A missing, cut or foreign file leaves today's head and blocks nothing. A changed file takes a new version name in `paquet.ts` and `livrer.py`, and its licence notice `LICENCE-ICT-FaceKit-MIT.txt` goes with it.

## Adding a face

No constant of this man is in a shader: eyes, scale, tints, atlas places and strands come from the file or from the head's line.
1. `ident.py`: another draw of identity shapes; `cuit.py` and `cheveux.py`: skin, beard and haircut.
2. `livrer.py`: one entry in `YEUX` (where the eyes sit on that body) and one in `APPARENCE` (tints of skin, hair and beard, strand width).
3. `A_TETE` in `paquet.ts`, then the fingerprints (`EMPREINTES=1`). Same topology rules and same programs; one `TetesHeros` per body, so at most two draw calls more per face seen.
4. Several skins or hair colours on one face: write the tints per person in `poser` instead of the file's; the line has the room.
Walkers: `tetePosee` tests the kind; levels, places (`TETES_MAX`, 48) and cost must be measured again first.

## Limits

- Only h1 has one; the woman player f1 keeps the pack head.
- The nose's shadow ignores expressions and what shades the head from outside; the brows and the hair keep the soft baked one.
- Hair does not move with the wind or the run (B1640). Strands of a close head are drawn with alpha to coverage: they need the canvas's antialiasing.
- Expressions stop where the head is about 30 px high. The tongue and the inside of the mouth are plain.
- Not checked: an iPhone, every frame of a hug or a punch seen close, a driver in a car.

## Files

- `client/src/personnages/tete-fichier.ts` (reads the file, no rendering import), `client/src/personnages/tete-heros.ts` (levels, materials, strands, instances).
- `tools/humans/tete/` (offline chain: `LISEZMOI.md`); `client/test/tete-commitee.ts` (reads the shipped files).

## Checks

- `npx vitest run test/tete-heros.test.ts` (no browser): file sound and within the triangle ceilings, cut or foreign file refused; the two sections of the nose follow the skin; levels and margins by 0.2 m steps; strands and expressions at zero before level 2; two faces share their programs, several heads one call, no shadow; only the player wears it, one head at every distance; expressions without a jump at 60 and 120 images a second, interrupted blow included.
- `test/t298-chargement.test.ts` (load order, missing file), `test/paquet-empreintes.test.ts` (shipped bytes), `test/elague.test.ts` (program caps).
