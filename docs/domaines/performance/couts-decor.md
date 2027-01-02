# Performance: what scenery, light, ground, trees and cars cost, task by task

The patterns that kept a visual gain cheap, and where each cost record is. The records themselves (draw calls, triangles, page bytes, operations per pixel of each task) are in `histoire/couts-decor.md`: `grep -n T397 docs/domaines/performance/histoire/couts-decor.md`. The rules of the scenery itself: `decor.md`, `lumiere.md`, `voitures.md`. People: `docs/domaines/performance/personnes.md`. Budgets: `docs/domaines/performance/budgets.md`.

## Rules in force

- **Every rendering task writes its cost** in its history file here, in the same commit: draw calls, triangles, programs, textures and page bytes before and after (builds of the parent commit and of the branch), operations added per pixel or per vertex, what was measured and what was not, and **the view where the change fills the screen most**, for whoever measures frame time later.
- **Many things for one read.** Cloud shadows are one read of a 128 × 128 one-channel image per ground pixel and one per vertex elsewhere (T436, `decor/nuages.ts`); reflections of any number of lamps are painted by the processor into a 96 × 40 image in the camera's ground frame and read once per pixel, never a loop over lights (T395, `decor/sol-nuit.ts`); stars, clouds, moon and aurora are texels of the night dome's one texture (T430, `decor/ciel-nuit.ts`: never paint a star wider than a texel). Car varnish is computed, not read (T439).
- **The ground is the largest surface on the screen and the dearest material:** count every operation added per ground pixel (T291, T295, T370), and **draw it after what hides it** (T993: ground mesh after the buildings, order 0.5, plain volumes first, −0.5). Only the pixels a drift or water covers are drawn a second time (T399).
- **A large painted piece added late (T930, funfair):** give its opaque pieces a `renderOrder` before the town, or everything behind them is shaded first; read the sheet only on painted pixels; one box silhouette as the only shadow caster; single pieces as instanced meshes of one, to share the program of the repeated ones. Detail: `docs/lieux/tuileries-foire.md`.
- **Geometry joins a mesh that exists** (T252, T297, T321): no draw call, material or program more. The price: a mesh that spans the square is always drawn and its triangles always submitted (+1 draw call in every view for a new one: T163, T210, T321).
- **Two levels in one geometry, switched by a draw range** (crêpe truck T294, fixed vehicles T297): nothing is created in play, one distance per frame or per move.
- **Per-instance looks ride in what exists:** the free last row of the instance matrices (T392), a vertex-shader rotation (DRS, closed hands), a uniform array looked up per vertex (trees in front of the player, `decor/ouvre.ts`, B874, B1051: decided on the processor once per frame, 16 `vec3`, no fragment line, no `discard`).
- **Trees are judged in alpha-tested layers per screen pixel** (T212, T233, T250, T392): an opaque shell, shield or vault in front of the pictures lowers it. Worst ground view known: 3 m from the row looking into the garden at a slant, 0.408 (B530). Site fences use alpha to coverage, no blending (T323).
- **A switch by distance is a sink, a shrink or a fade, never a pop** (T193: outside the square, people beyond 150 m, small furniture beyond their range stop being drawn; nothing changes on the square).
- **Variants compile at load or in a world's dark,** never at first use: the screen-door variants of near lamps and traffic lights (T251), the patterned twins (T263), snowy variants (`docs/domaines/performance/mondes.md`).
- **Colours baked again rather than a shader line** (the city at Christmas, T435: baked at the first visit, in the dark); night stone is scalar operations, no texture read (T254).
- **Every per-frame array is reused** (T244). Street two-wheelers taken away move to a third mesh, `t325-emmenes`, which zones never hide: one draw call while at least one is away (T594).
- **Embedded image data counts in the page:** the bark tile (`decor/ecorce-data.ts`, T302) cost 27,587 bytes.

## Views recommended for a frame-time measurement, never run

`ab.mjs` after the owner's yes: obelisk, river and driving views (T436 cloud shadows: vertex reads on trees and cars); obelisk, rue Royale and driving at night (T395); `t163-passage`, `t163-dalles`, `t200-traces` (road paint, tyre marks); the terrace wall from 5 m and the ivy (T394); 5 m from a horse pedestal (T397 marble); walking along a fence, (18, −57) heading north (T323); facing the coach from 3 m and the bridge closure (T297); a puddle or a drift filling the foreground (T399); the ground anywhere (T370).

## Experiment: the "compiled place" (T1443), off by default

`?compile` in the address (before the `#`) redoes at zone opening what an offline place compiler would do: the plain opaque single-material meshes named `zone-…` are grouped by parent, material, render order, layers, shadow flags and vertex layout, merged, and each source becomes a part of the block window of `decor/fenetre.ts` (the zone engine still decides every frame which sources show; `compiler` hides them just before `tracer`, `decompiler` puts them back). `?compile=z` also sorts all opaque draws front to back; it changes pixels and is not kept.

- **Census first** (PROGRESS.md, T1443): the fixed scenery is 48 to 62 of the 95 to 109 draw calls of a view and 19 to 41 programs; merging without rewriting anything can save 6 to 13 calls, per-vertex uniforms 1 to 9 more, a texture atlas 10 to 14 more; only 8 to 14 % of the fixed triangles sent have a pixel.
- **Measured with the flag on**, rue Royale: 7 merged lots from 14 sources, 95 → 88 calls, 2,625 to 6,635 triangles fewer, no program fewer, no JavaScript time gained (under 0.1 ms, software renderer on a desktop), fixed-scenery overdraw up 1 to 11 % (the window reorders triangles), 0 / 0 / 9 / 0 pixels differ at the four views. Nothing merges on the square: it is already merged and windowed by hand.
- **Flag off:** both functions return on their first line; page + 4,406 bytes (5,540,792 → 5,545,198).
- **Not mergeable here:** transparent, alpha-to-coverage or alpha-tested materials (triangle order shows), meshes with `userData.vus`, `secteurs`, `portee`, `haut`, `mobile`, `tue`, `loin`, a draw range or their own `onBeforeRender`. A source the game rewrites (matrix, vertices, draw range) is re-merged twice, then left alone.
- Not done: texture atlas, unified material, cells and precomputed visibility, any other place, anything on an iPhone.

## Limits

- **Almost none of these tasks had its frame time measured:** the records are counts in software rendering and operation counts read in the code.
- Fixed vehicles (T297) went over the 10 KB of page the task allowed (B620).
- Measured: the square seen from a zone (T193, 133 → 100 ms a frame, software renderer); `notredame` after T993 (parvis −2.5 %, south flank −16.3 %, `cite-nord` +3.6 %).

## Files

- no source file of its own: every file named above is mapped in `decor.md`, `lumiere.md` or `voitures.md`
- T1443: `compile.ts` (flag `COMPILE`, `fusible`, `cle`, `fondre`, `grouper`, `compiler`, `decompiler`, `basculerCompile`); `window.__game.compile(on, z)` and `compilePose(on)` for tools

## Checks

- `compile.test.ts` in vitest: what merges and what does not, the merged geometry, sources hidden during the render and restored after, a rewritten or moved source dropped after three changes
- `t263.test.ts` reads the render line: `compiler(renderer, scene); tracer(renderer, scene, camera); decompiler();`

History, measurements and replaced versions: `histoire/couts-decor.md` (search it, do not read it whole).
