# Light: the street in the glass and in puddles (`?reflets`, trial on rue Royale, T1469)

Forty metres of rue Royale (y 245 to 285) whose shop windows, upper windows and puddles reflect the street opposite. Off by default; `?reflets` goes before the `#`.

## Rules in force

- **Without `?reflets`, nothing changes:** `refleter` returns null at its first line, before any request; no program, texture or mesh. Same when the file is missing or late (4 s).
- **No render target, no extra pass.** One image, traced offline, holds the two facades and the ground unrolled flat; each pixel of glass or water sends its reflected ray to the plane opposite (or to the ground) and reads the image there. Parallax is exact for a flat facade, which a cube map with a box does not give at 3 m.
- **Above the roofs it is the game's own sky** (`CIEL_VU`), so the reflected sky is the one overhead.
- **Glass is straighter than real glass:** more than about 0.4 degrees of tilt and the cornices opposite turn into waves.
- **Reflection strength is a taste setting, not physics:** 0.3 face-on for shop windows, 0.35 upstairs (real glass: 0.08).
- **Derivatives are taken outside any condition**, or the mip level is undefined at the edges of the glass.
- **Two programs more, with the flag only** (`-reflets`: shop windows and water together, walls). They come with the place, which has no night. The page's ceiling (127, `performance.md`) is checked without flags; kept for good, they should replace the plain versions at build time.
- **Water never straddles a kerb**; its height is the image's alpha on the ground band. Where it is thin, setts pierce it.
- **The glass is drawn in one pass** (`forceSinglePass`): Three.js draws a transparent two-sided material twice. That pays for the puddles' draw call.
- **The file travels beside the page** (`client/public/cuit/royale-reflets-v1.txt`), listed by `deploy/publication.mjs`. Change its number when its content changes after a merge.

## Computing it again

`python3 tools/cuit/refleter.py` (Mitsuba 3.10, Pillow, numpy; 272 s on the shared test machine): reads the place's pack, traces, writes the file. `--rayons 16` for a draft, `--apercu <folder outside Git>` to look at the image. To run after the relief or the photographed matter changes the pack. It reads the scene from `cuire.py`: what only the page's shaders draw is not in the reflection.

## Limits

- **Frame time over the +5 % limit in front of a window:** 1.087 at 3 m, 1.044 on a puddle, 1.035 mid-street (16 pairs, software rendering, T1469). All of it is in the panes' pixels; to settle before it leaves the flag.
- People and cars are not reflected: parked cars are missing behind you in a window and under their own wheels in the gutter; the player has no reflection face-on at 3 m.
- Car bodies: not done. Their paint program is shared by every car of the game, so a hook would not stay on 40 m.
- The facade opposite is a plane: balconies and dormers do not slide against it. Beyond 128 m of street the image mirrors.
- Rue Royale only, by day; snow, Christmas and the HD packs not tried.

## Files

- `cuit-reflets.ts` in `client/src/`; called in `chantier` of `zones/zones.ts`. `tools/cuit/refleter.py` (facades, ground, puddles).

## Checks

- `t1469-reflets.test.ts` in vitest: the glass lies on the image's facades, water stays on one side of a kerb, shader anchors, the ray's arithmetic, nothing without the flag.
