# Performance: what is built after the load, secret worlds, Grand Prix, HD shop fronts

The agreed exceptions to "in the scene at load", and what each must still guarantee. The worlds themselves: `docs/domaines/jeu/nuit.md`, `docs/domaines/jeu/noel.md`, `docs/domaines/jeu/gp.md`. Shop fronts: `docs/lieux/devantures-hd.md`. Zones: `zones.md`. The rule they are exceptions to: `docs/domaines/performance/prechauffe.md`.

## Rules in force

- **A secret world is built at its first passage, in the dark, never at load** (T64b: nothing hints at it, a player who never opens the door pays nothing). Built in slices of 4 ms per step plus the piece already started while the screen fades (`preparerNuit(4)` in `decor/nuit.ts`, `preparerNoel` in `decor/noel.ts`, called by `jeu/passage.ts`). **Ready before the world switches; nothing linked after the dark.**
- **The festival night adds no shader program** (T64b). `node test/nuit.mjs`: nothing built before the passage, ready before the switch, longest step under 30 ms (median of three fresh pages), no new program, at most two new textures; night views at most +9 draw calls and +67,000 triangles over the day, and the hard limits of 150 calls and 350,000 triangles on every view. Elephants and fireworks are written into two meshes the night already had.
- **The Christmas world compiles its snowy variants in its dark** (`preparerNeige`, `neige.ts`: one object per slice; 46 programs in the test); the Christmas primers and the twins of T263 too. **Paris and the festival keep programs without a line of snow** (checked in `noel.mjs` on the shader sources).
- **No object created per frame or per step in a world's update** (`alloc-nuit.test.ts`, T118, B234; `alloc-noel.test.ts`, T170): results written into reused objects; **loops run on an index** (`for…of` creates one object per element when V8 does not inline it); **distances use `hypot` of `shared/maths.ts`** (`Math.hypot` creates an array at each call in Node 22, the version GitHub runs, not in Node 24: the test passed on a Mac and failed there). A mesh never culled does not recompute its bounding sphere; points rewritten each frame are sent whole rather than through an update range that Three.js rebuilds.
- **Christmas views keep the limits of the budget with the built-in people;** with the people pack the heaviest view is 370,000 triangles, under the 400,000 of `proches.mjs`. What keeps it there: skates stop at 22 m, one detailed skater, scooter shadow within 14 m.
- **Grand Prix: everything in the scene at load, hidden outside the race.** The public is one still mesh on the crowd's material (one draw call, no program, nothing per frame; T737b, T759). The two flag wavers are one mesh of their own with its own vertex shader, compiled in the warm-up, `userData.devant = false` (no dithered twin), no allocation per step (`decor/gp-drapeaux.ts`). The ribbon (`gp-ruban`) is three quads per 2 m strip (T762). The DRS flap is a rotation in the vertex shader of the cars' trim and far meshes (`VOLET_SOMMET`): no mesh, material, attribute or draw call; the damage buffer is sent only during the 0.15 s of the movement; the button writes to the page only when its state changes.
- **HD shop fronts near the player (T736, `PRES` in `shared/zones.ts`):** built when the player comes within 30 m (`CHARGE`), one texture upload per frame, drawn twice at zero size before being shown, freed beyond 45 m (`LIBERE`) and, one thing per frame, after 20 s of struggle at minimum sharpness (T744, T749). At most three shown (`MONTREES`). Memory of all fronts and trades capped at 24 MiB, textures, geometry and the arriving front's decoded images counted (`PRES.MEMOIRE`).
  - **Their materials are the square's variants: no program is linked.** A trade's inside that the sun does not reach is drawn unlit on the program of the far façades (`lointain-plat`, linked at load; T743). **Changing a parameter of that shared material (attribute size, fog, side, map) links a program in play.**
  - The room of a front without a trade is baked in its own mesh, by an early exit of the common façade material (T767): the exit costs ordinary façades about 1 % at worst.
- **A mesh created at the first night** (car lights, T257: no program, no texture) follows the same rule: nothing compiled when it appears.

## Limits

- Night festival, second part (T64c, PR #95) was merged at the owner's request with its overrun: +13,080 night triangles on each view (B560); the owner found the night « Parfaitement fluide » and it is not lightened for now.
- Rink and stadium (T510): Christmas world at most 118 calls and 336,000 triangles **measured without the people pack**; with it not measured (B819).
- The Christmas fir's alpha-tested palms can fill the screen at 5 m: layers per pixel and frame time not measured (B624).
- Frame time on an iPhone was measured for none of these; the Grand Prix's memory of five kept places is not measured either.
- HD fronts: frame time measured in software rendering only (×0.84 to ×0.87 with one shop filling the screen since T767).

## Files

- no source file of its own: the worlds' files are mapped in `decor.md` and `docs/domaines/jeu/nuit.md`, `docs/domaines/jeu/noel.md`, `docs/domaines/jeu/gp.md`, the shop fronts' in `zones.md`

## Checks

- `node test/nuit.mjs` (rendering test, T64b: nothing built before the passage, ready before the world switches, longest step under 30 ms, no new program, at most two new textures, night budget over the day and hard limits on every view)
- `node test/noel.mjs` (rendering test: Paris and the festival keep programs without a line of snow)
- `test/alloc-nuit.test.ts`, `test/alloc-festival.test.ts` (vitest, T118, B234: the festival's per-frame update creates no array or object)
- `test/alloc-noel.test.ts` (vitest, T170: the Christmas world creates no object per frame or per step)

History, measurements and replaced versions: `histoire/mondes.md` (search it, do not read it whole).
