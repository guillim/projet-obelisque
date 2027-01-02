# Light: traced offline (`?cuit`, trial on rue Royale, T1444)

Light computed once by a path tracer and delivered ready: occlusion, bounce and dirt on a place's fixed walls. Off by default; `?cuit` goes before the `#`. The world is fixed and so is the sun: nothing is computed per frame.

## Rules in force

- **Without `?cuit`, nothing changes:** `cuire` returns null before any request, no program, no texture, no byte of the pack moved. The same when the file is missing, late (4 s) or was baked for another version of the pack (`convient`: as many vertices in every baked mesh). **Rebuilding the place's pack means baking again** (below), even if the count happens to match.
- **It never replaces the game's direct light.** The traced street says the ground should be almost all in shade (T1442, B1824): that is the owner's question, so the sun part of the tracing is left out (sky, and sun after a first bounce, only) and the result multiplies what the game already gives.
- **The exposure is the owner's:** the median luminance of the shaded façade above the shops is kept (`calage`), and its mean tint is a taste setting (`TEINTE`): the traced mean turned olive-green through the game's tone curve. Traced are the differences from one point to the next, not the mean.
- **Walls and shop fronts: one atlas** (8 texels per metre on the street, 3 elsewhere; factor = square of the texel × `K`, so half of the range goes to the dark). Our wall quads are far too large for vertices. Its coordinates are stored negative in `aFen.xy`, zero by day in every pack: no new buffer. **A pack that starts using `aFen.xy` by day breaks this.**
- **Relief stone and furniture: one byte per vertex** (128 = unchanged), multiplied into the colour: no cost per frame.
- **Ground: a 0.4 m grid** laid at opening into the shade channel of the place's own ground sheet, before its upload; it only darkens, and fades at both ends of the street.
- **One program more, with the flag only** (`-cuit`, the walls' program); every wall material takes the hook with the same map. One texture read more per wall pixel.
- **The file travels beside the page** (`client/public/cuit/<place>-v<n>.txt`), fetched on approach, listed by `deploy/publication.mjs` (`copies.md`). Change its number when its content changes after a merge.

## Baking again

`python3 tools/cuit/cuire.py --travail <folder outside Git>` (needs Mitsuba 3.10, Pillow, numpy): reads the place's pack, traces, composes, writes the file. `--garder` keeps the traced folder and composes only (5 s): that is the loop for dirt, tint and contrast.

## Limits

- Rue Royale only, by day only: this place is never opened at night, so lamp pools were not baked. Christmas, snow, photo mode and the HD packs were not tried.
- The near shop fronts (`pres` packs), the far Madeleine, people, cars and trees do not read the baked light; roofs keep the game's.
- Dirt is an invention derived from ledges and noise, not traced. Little relief means little occlusion: windows are painted flat.
- GPU memory: 6.1 MB for the atlas (RGBA, with mips), computed; a compressed format was not tried (B1828). Frame time not measured.

## Files

- `cuit.ts` in `client/src/` (reads the file, poses the coordinates, the vertex bytes and the ground, hooks the wall materials); the call is in `chantier` of `zones/zones.ts`.
- `tools/cuit/cuire.py` (charts, tracing, dirt, packing); `client/public/cuit/royale-v1.txt` (its output).

## Checks

- `t1444-cuit.test.ts` in vitest: the baked file fits the page's pack, each vertex falls in its chart, another pack is refused, the ground only darkens and more at the wall foot, the shader anchors exist, nothing without the flag.
