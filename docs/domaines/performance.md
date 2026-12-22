# Domain: fluidity, load and start-up

Read in full before editing the paths that the table of `CLAUDE.md` sends here. Applies to every new mesh, texture, material or draw call. Rule 3b (measure frame time before and after) is in `CLAUDE.md` §7. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## Page size and start

Playable solo as a single HTML page (2.54 MB on 21 Dec, 2,542,674 bytes at 641a9cf; plus the optional 1.4 MB HD texture pack, about 90 MB of GPU textures (90.1 MB reported by `charge` after T46, 89.8 MB before it) uploaded at load by the T34 warm-up, same session peak as before), published as a Claude artifact. Since T34 (19 Dec) the page warms every shader, texture and buffer and calibrates the pixel ratio behind the start screen before play starts (ready about 7–8 s after opening in emulation). Multiplayer works against a local server and passes emulated tests; no server is deployed (T9, T10 wait on the owner).

## Decisions

- `InstancedMesh` everywhere, merged static geometry with vertex colours, around 100 to 140 draw calls.
- Warm-up before play (T34, `client/src/prechauffe.ts`): after the deferred builds, the spawn view is rendered, then (next task) one frame with every object forced visible and unculled and every "empty" form lifted (instanced mesh with no instance, instanced geometry with `instanceCount` 0, zero draw range, invisible material), so the shader programs, shadow variants, textures and geometry buffers exist before the first frame of play, and every draw the game makes later repeats a render-state signature (program × target × blend × colour mask × topology × attribute layout) already drawn in the warm-up. This is what `node test/demarrage.mjs` measures in emulation; the real Metal states on iPhone are not verified, and a remote player's name label in multiplayer is still created in play (B92). The game starts only then (loading indicator if the player taps earlier; the wait is capped at 10 s and a failed deferred build does not block it) and nothing is drawn behind the start screen before that. Every path that starts the game goes through `begin()` and its gate `quandPret`. New objects must be in the scene at load, not created at first use; `demarrage.mjs` fails otherwise.
- Performance guard (T34, rebuilt in T75 after the owner's first iPhone report, 22 Dec; all decisions are pure functions in `client/src/finesse.ts`, tested with simulated phones in `test/finesse.test.ts`). **One rule: the pixel ratio is lowered only if that gains something.** If the coarsest level is not 12 % faster than the finest (Low Power Mode caps iOS at 30 fps, or the phone is CPU-bound), the image stays sharp; at a 26 to 31.5 fps cap the target drops to 85 % of the cap.
  - Calibration before play: real spawn view, pixel ratio 0.75 to 2, probes of 8 frames or 300 ms, no `finish()` in the counted frames (only in the 2 skipped frames after a size change; with it CPU and GPU ran end to end and every level looked slow), at most 4 s. Stored level first (`localStorage` `obelisque.finesse`, a starting point only), then the coarsest or the finest, search by halves; before settling below the finest level, the finest is probed again (a cold phone is slow in the first probes only). One isolated hitch is not counted (T55), repeated ones are.
  - In play, one decision per second, target 50 fps: after 2 slow seconds one notch down (two under 40 fps); if the ratio reaches 70 % of where the descent started without a 12 % gain, it is given back. Climb after 6 s at 56 fps, and during the first 30 s by two notches after 1 good second; a climb that does not hold is undone after 1 s and counts a failure (2 failures cap the level, T55).
  - What does not come back is removed only after slowness that lasts: photo pack after 10 slow seconds in a row (a passing 8 s does not remove it), dynamic shadow after 12 s, crowd (12, concert 60) after 15 s. At the coarsest level the photo pack is not even requested (it waits for the ratio to climb).
  - Cost: a phone that is truly slow may see up to 4 slow seconds in its first minute (climbs tried then undone), a mid-game switch to Low Power Mode up to 8 s of lower sharpness, once. Not verified on an iPhone.
- **iPhone report (T60)**: a 1 s press on the coin counter (in play) or on the start screen title opens a plain-text report with a COPIER LE RAPPORT button (`client/src/jeu/rapport.ts`): build commit, device, screen, calibration probes and verdict, every ratio change with time and reason, fps (mean, median, 1 % low) and worst frames of the last 30 s, draw calls, triangles, textures (memory is an estimate from texture sizes), photo pack state, load times, page errors. Under 6 KB, nothing is sent anywhere. The guided bench (`?bench`) is not done.
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- Density. Sized by frame time, not by taste: 24, 20 then 16 AI cars, 36 parked cars and 600 people were tried and cut (rule 3b); (T39.)
- Other tricks, each with its cost, are with their domain: baked shadows and contact (`lumiere.md`), far city, façades, trees (`decor.md`), crowd levels (`comportements.md`), character levels (`personnages.md`), car levels (`voitures.md`), photo pack (`textures-hd.md`).

## Files

- `finesse.ts` (pixel-ratio guard: calibration and in-play decisions, pure)
- `jeu/rapport.ts` (T60: report to copy from the phone)
- `prechauffe.ts` (T34 warm-up before play)
- `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`)
- `ycc.ts` (luma + chroma textures)

## Checks

- `node test/demarrage.mjs` (T34, real loop in `#boucle` mode: no new shader program, texture or geometry buffer after the tap while walking, acting, driving, at the concert and around the square; loading indicator when tapping early; guard calibration before the tap, simulated clock: cold start and 30 fps cap, iPhone report; 39 checks)
- `node test/perf.mjs` (frame time)
- `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine)
- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `chaud` (fast tier: warm-up, budgets), `shots`, `env`, `densite` and `t48` (view budgets), `hd` (guard drops the pack).
