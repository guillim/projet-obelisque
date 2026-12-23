# Domain: fluidity, load and start-up

Read in full before editing the paths that the table of `CLAUDE.md` sends here. Applies to every new mesh, texture, material or draw call. Rule 3b (measure frame time before and after) is in `CLAUDE.md` §7. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## Page size and start

Playable solo as a single HTML page (2.54 MB on 21 Dec, 2,542,674 bytes at 641a9cf; plus the optional HD texture pack, 1.4 MB for the buildings and, since T80 (22 Dec), 0.14 MB for the photo sky, about 90 MB of GPU textures (90.1 MB reported by `charge` after T46, 89.8 MB before it) uploaded at load by the T34 warm-up, same session peak as before), published as a Claude artifact. Since T34 (19 Dec) the page warms every shader, texture and buffer and calibrates the pixel ratio behind the start screen before play starts (ready about 7–8 s after opening in emulation). Multiplayer works against a local server and passes emulated tests; no server is deployed (T9, T10 wait on the owner).

## Decisions

- `InstancedMesh` everywhere, merged static geometry with vertex colours, around 100 to 140 draw calls.
- Warm-up before play (T34, `client/src/prechauffe.ts`): after the deferred builds, the spawn view is rendered, then (next task) one frame with every object forced visible and unculled and every "empty" form lifted (instanced mesh with no instance, instanced geometry with `instanceCount` 0, zero draw range, invisible material), so the shader programs, shadow variants, textures and geometry buffers exist before the first frame of play, and every draw the game makes later repeats a render-state signature (program × target × blend × colour mask × topology × attribute layout) already drawn in the warm-up. This is what `node test/demarrage.mjs` measures in emulation; the real Metal states on iPhone are not verified, and a remote player's name label in multiplayer is still created in play (B92). The game starts only then (loading indicator if the player taps earlier; the wait is capped at 10 s and a failed deferred build does not block it) and nothing is drawn behind the start screen before that. Every path that starts the game goes through `begin()` and its gate `quandPret`. New objects must be in the scene at load, not created at first use; `demarrage.mjs` fails otherwise.
- Performance guard (T34, T52, T55, T75; decisions are pure functions in `client/src/finesse.ts`). Fluidity comes before sharpness.
  - Calibration before play: real spawn view, pixel ratio 0.75 to 2, probes of 8 frames or 300 ms, no `finish()` in the counted frames (only in the 2 skipped frames after a size change), 4 s at most. Stored level first (`localStorage` `obelisque.finesse`, a starting point only), then the coarsest or the finest, search by halves; before settling below the finest level, the finest is probed again (a cold phone is slow in the first probes only). One isolated hitch is not counted (T55), repeated ones are.
  - In play, one decision per second, target 50 fps: after 2 slow seconds one notch down; at the coarsest level, after 3, the dynamic shadow, then the crowd (12, concert 60). Photo pack removed after 4 slow seconds in a row (a passing 2 s keeps it), for the session. At the minimum ratio the photo and people packs are not loaded but wait for 4 s in a row above it (`textures-hd.md`). Climb after 6 s at 56 fps; 2 failures cap a level (T55).
  - T75: during the first 30 s, two notches after each good second (a wrong start is caught in about 5 s); the first fast climb that does not hold is undone after 1 s and the slow climb takes over. The pack is requested once the ratio is above 0.75.
  - Test (`test/finesse.test.ts`): a frame-by-frame grid of 232 simulated phones against the pre-T75 guard; none spends more than 5 s more under 50 fps over 10 minutes. Reviewer's measured limits on 500 random simulated phones: 15 were more than 5 s worse than the old guard over 10 minutes (worst 48 s), 10 more than 5 s better, mean +0.4 s, one ends more than 3 fps lower; a 1 to 3 s freeze during the climb brings the return to x2 to 37–46 s, against 62 s before.
  - **Not handled (B152): iOS Low Power Mode** (page capped at 30 fps) is read as a slow phone: the ratio goes to 0.75, then pack, shadow and crowd go, as before T75. A first attempt to deduce a cap from the frame rate could leave slow phones under 50 fps for the whole session, so it was dropped.
- **iPhone report (T60)**: five quick taps (2.5 s) on the coin counter (in play) or on the start screen title open a plain-text report with a COPIER LE RAPPORT button (`client/src/jeu/rapport.ts`): build commit, device, screen, calibration probes (kept after the 10 s forced start), every ratio change with time and reason, fps (mean, median, 1 % low) and worst frames of the last 30 s, draw calls, triangles, textures (memory is an estimate from texture sizes), photo pack and people pack state (including `attente (finesse au minimum)` while they wait for the ratio to leave the minimum), load times, page errors (addresses removed). In solo the game waits while it is open. Nothing is sent anywhere. The guided bench (`?bench`) is not done.
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- Density. Sized by frame time, not by taste: 24, 20 then 16 AI cars, 36 parked cars and 600 people were tried and cut (rule 3b); (T39.)
- Other tricks, each with its cost, are with their domain: baked shadows and contact (`lumiere.md`), far city, façades, trees (`decor.md`), crowd levels (`comportements.md`), character levels (`personnages.md`), car levels (`voitures.md`), photo pack (`textures-hd.md`).
- **Exception to "in the scene at load": the festival night (T64b).** It is not built at load, so that nothing hints at it and a player who never opens the door pays nothing. It is built at the first passage, in slices of at most 8 ms per step while the screen fades (`preparerNuit`, `decor/nuit.ts`), with no new shader program. `node test/nuit.mjs` covers it: nothing built before the passage, ready before the world switches, no step longer than an ordinary one plus 12 ms, no new program, at most two new textures.

## Files

- `finesse.ts` (pixel-ratio guard: calibration and in-play decisions, pure)
- `jeu/rapport.ts` (T60: report to copy from the phone)
- `prechauffe.ts` (T34 warm-up before play)
- `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`)
- `ycc.ts` (luma + chroma textures)

## Checks

- `node test/demarrage.mjs` (T34, real loop in `#boucle` mode: no new shader program, texture or geometry buffer after the tap while walking, acting, driving, at the concert and around the square; loading indicator when tapping early; guard calibration before the tap, simulated clock, iPhone report)
- `node test/perf.mjs` (frame time)
- `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine)
- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `chaud` (fast tier: warm-up, budgets), `shots`, `env`, `densite` and `t48` (view budgets), `hd` (guard drops the pack).
