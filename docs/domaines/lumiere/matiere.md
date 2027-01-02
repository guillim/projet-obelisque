# Light: photographed matter (`?matiere`, trial on 40 m of rue Royale, T1468)

Stone, joints, dirt, wear and baked light drawn offline into two images and only displayed by the phone. Off by default; made to be seen with `?cuit` (`?cuit&matiere`, before the `#`). Stretch: y 245 to 285, both façades, pavements and roadway.

## Rules in force

- **Without `?matiere`, nothing changes:** `photographier` returns null on its first line, no request, no program, no texture. Same when a file is missing.
- **Façades: an orthographic photograph.** One ray per texel, perpendicular to the wall, through the real pack mesh: depth, normal, game colour and stone mask. Blocks, joints, pits, streaks under every ledge found in the depth map, black foot and moss are invented by the tool; the light is traced (Mitsuba: sky and bounces) plus the sun with the shadow of ledges. The opposite building casts no shade: that is the choice of T1444, and B1824 is the owner's.
- **The photograph replaces the stone's colour, the game still lights it.** Alpha is the stone mask: windows, doors, glass and signs keep the game's. On stone the `?cuit` factor is cancelled, otherwise the light counts twice. On the shaded side direct light is cancelled too (arch reveals glowed as if in the sun) and relief stone takes the cold shade of walls (`OMBRE_RELIEF`).
- **Exposure is the game's:** the median luminance of the game's stone is kept (× 1.08 in shade, × 0.97 in the sun).
- **Return faces** (reveals, sides of ledges) read the neighbouring stone, unfolded: no smear.
- **Ground: two channels**, a colour factor and a roughness, over the game's setts and slabs; the tint per slab follows the game's own 1.2 × 0.6 m grid, or it looks like clouds. Its light stays that of `?cuit`.
- **Fineness:** 2 cm up to 6.56 m and on the ground, 4 cm from there to 16.04 m. Both ends fade over 1.2 m.
- **Graphics memory is the limit, not weight:** 18.1 MB computed for 40 m (walls 10.3, ground 7.9, mips included). A longer stretch needs tiles loaded and freed on approach, or a compressed format.
- **Frame time is over the +5 % limit**, so the flag stays off: `?cuit&matiere` against no flag, 1.10 to 1.19 on three views (16 pairs, software rendering, shared machine); against `?cuit` alone 1.08 to 1.12. Anisotropy is 2: 8 cost 3 to 9 points more (8 pairs, two views) and was hard to tell apart at the game camera.
- The files travel beside the page, declared in `deploy/publication.mjs` (`copies.md`). Change their number when their content changes after a merge.

## Baking again

`python3 tools/cuit/matiere.py` from the repository root (Mitsuba 3.10, numpy, Pillow): reads the place's pack as it is, traces, writes both images; 132 s measured on a shared 4-core machine. This is the command after any change of geometry (bake `?cuit` again too, `cuit.md`). `--travail <folder> --garder` redoes the matter only, 15 to 16 s.

## Compressed formats (note, nothing tried)

WebGL2 extensions, each to be asked of the device: ASTC (`WEBGL_compressed_texture_astc`) 4×4 = 1 byte per texel, 6×6 = 0.45; ETC2 RGBA = 1, EAC RG11 = 1; BC7 on desktop = 1. Walls are 4 bytes per texel today and the ground 2. The price: a larger file than WebP, one file per family. Support on a given iPhone not verified.

## Limits

- Shop fronts, windows, signs, pipes and glass are untouched and now look cleaner than their wall. Flat: no relief is added. The stretch's ends show a break of style.
- 2 cm is soft at 3 m from the wall. The gain on the roadway is small, and its relaid trench reads as a dark bar.
- Invented matter, not surveyed. Day only; Christmas, snow, photo mode, HD packs and other places not tried.

## Files

- `cuit-matiere.ts` in `client/src/` (loads, hooks the materials); called after `cuire` in `chantier` of `zones/zones.ts`.
- `tools/cuit/matiere.py`; `client/public/cuit/royale-matiere-v1-mur.webp` and `-sol.webp` (its output).

## Checks

- `t1468-matiere.test.ts` in vitest: no request without the flag or in another place (with a control that does ask), image sizes and constants equal to the tool's, colour replaced and `?cuit` cancelled, shader anchors present and a missing one reported.
