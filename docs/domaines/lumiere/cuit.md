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

## Near relief (`?relief`, trial on 42 m of rue Royale, T1470)

Decision: to learn how far a façade can go and at what price, eleven whole bays on both sides (y 243.8 to 286.0) get real geometry near the camera. Off by default; `?relief` goes before the `#`, `?relief=leger` has about a third of the triangles.

- **Without it, nothing changes:** `enRelief` returns null at its first line; no byte of the pack moved, no program.
- **Every vertex has two places:** its own, and the point of today's flat façade it comes out of (`aDepart`, with `aImage` for the picture). The vertex shader moves it between 30 m and 22 m; a bay takes the flat wall's place at 31 m and gives it back at 33, where both draw the same thing (`PORTEE`). A new piece must start on or behind the wall, or inside the pack's own 9 or 12 cm surrounds: the test refuses anything else.
- **The flat wall of a bay is removed, not covered:** one `coupes` piece per bay, like annexes. Two meshes a side (wall, carved stone and iron), cut by draw range to the bays in view.
- **The pieces shade themselves** from a 4 cm height grid computed at opening (sky and sun, RG8), never the sun or the ambience changed. Iron and anything thinner than a cell is left out.
- **On the side without sun,** a joint keeps almost the wall's normal and the painted dark line: with its true normals the sky tinted it blue and the ground ochre.
- **The inner edge of a surround reads the picture 4 cm outwards:** at the very edge of an opening the picture is already its black.
- Materials derive from the place's once its hooks are posed (`vetir` after the others): `?cuit` coordinates are read from the old wall (`fenDe`).

## Baking again

`python3 tools/cuit/cuire.py --travail <folder outside Git>` (needs Mitsuba 3.10, Pillow, numpy): reads the place's pack, traces, composes, writes the file. `--garder` keeps the traced folder and composes only (5 s): that is the loop for dirt, tint and contrast.

## Limits

- Rue Royale only, by day only: this place is never opened at night, so lamp pools were not baked. Christmas, snow, photo mode and the HD packs were not tried.
- The near shop fronts (`pres` packs), the far Madeleine, people, cars and trees do not read the baked light; roofs keep the game's.
- Dirt is an invention derived from ledges and noise, not traced. Little relief means little occlusion: windows are painted flat.
- Relief: +15 to +17 % of frame time in software rendering (6 pairs, 3 views), +6 to +11 % for `leger`; 9.8 MB of geometry more (3.7); two programs and up to four draw calls. By day, flat stone above the joints stays plain, old shop signs and awnings are untouched, and the near shop fronts (`pres`) were never open in the captures. Christmas, snow and a real phone: not tried.
- GPU memory: 6.1 MB for the atlas (RGBA, with mips), computed; a compressed format was not tried (B1828). Frame time not measured.

## Files

- `cuit-relief-facade.ts` (the geometry, no rendering import: `detacher` then `batir`, deterministic, runs under Node), `cuit-relief-ombre.ts` (height grid and its shade), `cuit-relief.ts` (distances, hooks, buffers, bays in view); calls in `zones/zones.ts`.
- `cuit.ts` in `client/src/` (reads the file, poses the coordinates, the vertex bytes and the ground, hooks the wall materials); the call is in `chantier` of `zones/zones.ts`.
- `tools/cuit/cuire.py` (charts, tracing, dirt, packing); `client/public/cuit/royale-v1.txt` (its output).

## Checks

- `t1444-cuit.test.ts` in vitest: the baked file fits the page's pack, each vertex falls in its chart, another pack is refused, the ground only darkens and more at the wall foot, the shader anchors exist, nothing without the flag.
- `t1470-relief.test.ts` in vitest: nothing without the flag, the wall set apart has the same area, every piece starts flat, one switch per threshold at ±0.2 m, shader anchors, shade in the recesses.
