# Domain: fluidity, load and start-up

Read in full before editing the paths that the table of `CLAUDE.md` sends here. Applies to every new mesh, texture, material or draw call. Rule 3b (measure frame time before and after) is in `CLAUDE.md` §7. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## Page size and start

Playable solo as a single HTML page (2.54 MB on 21 Dec, 2,542,674 bytes at 641a9cf; plus the optional 1.4 MB HD texture pack, about 90 MB of GPU textures (90.1 MB reported by `charge` after T46, 89.8 MB before it) uploaded at load by the T34 warm-up, same session peak as before), published as a Claude artifact. Since T34 (19 Dec) the page warms every shader, texture and buffer and calibrates the pixel ratio behind the start screen before play starts (ready about 7–8 s after opening in emulation). Multiplayer works against a local server and passes emulated tests; no server is deployed (T9, T10 wait on the owner).

## Decisions

- `InstancedMesh` everywhere, merged static geometry with vertex colours, around 100 to 140 draw calls.
- Warm-up before play (T34, `client/src/prechauffe.ts`): after the deferred builds, the spawn view is rendered, then (next task) one frame with every object forced visible and unculled and every "empty" form lifted (instanced mesh with no instance, instanced geometry with `instanceCount` 0, zero draw range, invisible material), so the shader programs, shadow variants, textures and geometry buffers exist before the first frame of play, and every draw the game makes later repeats a render-state signature (program × target × blend × colour mask × topology × attribute layout) already drawn in the warm-up. This is what `node test/demarrage.mjs` measures in emulation; the real Metal states on iPhone are not verified, and a remote player's name label in multiplayer is still created in play (B92). The game starts only then (loading indicator if the player taps earlier; the wait is capped at 10 s and a failed deferred build does not block it) and nothing is drawn behind the start screen before that. Every path that starts the game goes through `begin()` and its gate `quandPret`. New objects must be in the scene at load, not created at first use; `demarrage.mjs` fails otherwise.
- Performance guard, in this order: lower the pixel ratio (max 2, min 0.75), then turn off the dynamic shadow (the shadow map stops being redrawn and its intensity goes to 0; `castShadow` is never changed, which would relink every lit program), then reduce the crowd to 12 (and the concert crowd to the 60 nearest the stage). Before play (T34), right after the warm-up and still behind the start screen or the loading indicator, the guard calibrates: it renders the real spawn view, measures frames per second against the same target of 50, and sets the pixel ratio directly to the finest level that holds (starting level, then the coarsest or the finest, then a search by halves; at most 6 probes of 8 frames or 300 ms). The level is kept in `localStorage` (`obelisque.finesse`) as the next visit's starting point only (T55, 20 Dec: the old cap "never finer than where the guard descended in play" is gone; an old `d` suffix is ignored). A probe ignores its longest frame only when it is an isolated hitch (the second longest stays under 1.5 × the median), so one hitch no longer fails a level but repeated hitches still do. In play the guard drops the T52 photo pack first, then descends as before, and since T55 it also climbs back: after 6 s in a row at 56 fps or more, one notch up, up to the maximum ratio; every descent from a level reached by climbing, whatever the delay, counts a failure for that level: the wait before retrying it doubles, and after 2 failures the ratio is capped below it for the rest of the session (`client/src/finesse.ts`).
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- Density. Sized by frame time, not by taste: 24, 20 then 16 AI cars, 36 parked cars and 600 people were tried and cut (rule 3b); (T39.)
- Other tricks, each with its cost, are with their domain: baked shadows and contact (`lumiere.md`), far city, façades, trees (`decor.md`), crowd levels (`comportements.md`), character levels (`personnages.md`), car levels (`voitures.md`), photo pack (`textures-hd.md`).
- **Exception to "in the scene at load": the festival night (T64b).** It is not built at load, so that nothing hints at it and a player who never opens the door pays nothing. It is built at the first passage, in slices of at most 8 ms per step while the screen fades (`preparerNuit`, `decor/nuit.ts`), with no new shader program. `node test/nuit.mjs` covers it: nothing built before the passage, ready before the world switches, no step longer than an ordinary one plus 12 ms, no new program, at most two new textures.

## Files

- `finesse.ts` (pixel-ratio guard: calibration, descent and climb)
- `prechauffe.ts` (T34 warm-up before play)
- `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`)
- `ycc.ts` (luma + chroma textures)

## Checks

- `node test/demarrage.mjs` (T34, real loop in `#boucle` mode: no new shader program, texture or geometry buffer after the tap while walking, acting, driving, at the concert and around the square; loading indicator when tapping early; guard calibration before the tap; 33 checks)
- `node test/perf.mjs` (frame time)
- `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine)
- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `chaud` (fast tier: warm-up, budgets), `shots`, `env`, `densite` and `t48` (view budgets), `hd` (guard drops the pack).
