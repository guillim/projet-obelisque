# Performance: the iPhone report, the guided bench, the comparison switches (`jeu/rapport.ts`, `jeu/banc.ts`)

How a figure comes back from a real phone (T60, T113), and what the owner's phone has said so far. The load-limit page: `docs/domaines/performance/charge-iphone.md`. Frame time between two builds on a computer: `docs/domaines/performance.md`, "Measuring frame time".

## Rules in force

- **iPhone report (T60, `jeu/rapport.ts`, lines in `rapport-lignes.ts`).** Five quick taps (2.5 s; `TOUCHERS`, `TOUCHERS_MS`) in play on an invisible spot under the round buttons, top left (`#rapportZone`), or on the start screen title open a plain-text report with COPIER LE RAPPORT: build commit, device, screen, the loading (each step, seconds announced against real, chip speed, programs, lots and their ten slowest, the tap on JOUER and the first four images), calibration probes, every ratio change with time and reason, fps (mean, median, 1 % low) and worst frames of the last 30 s, draw calls, triangles, textures, pack states, page errors (addresses removed), failed programs. **Nothing is sent anywhere.** In solo the game waits while it is open. At most 4,000 characters: ratio changes in the middle are dropped first (T472). Memory is an estimate from texture sizes.
- **Guided bench (T60, `jeu/banc.ts`; path and statistics in `jeu/banc-parcours.ts`, pure).** Opened by `?bench` (starts with the game; `Math.random` then follows the test seed, `graine.ts`) or LANCER LE BANC in the report panel. Five views in this order (`VUES`), settling (`POSE` 1.2 s and 30 images at least, not measured) then 5 s measured each (`DUREE`), about 31 s: walking at eye level, a slow oblique turn around the obelisk, walking on the obelisk island, the concert crowd, a walk along the trees of the gardens (« Bord des jardins », the only view with leaf cards in range).
  - Per view: mean fps (the only fps printed), median and 1 % slowest frame time in whole ms, median draw calls and triangles, pixel ratio, pack states, a mention when shadow or crowd had been cut or when something of a pack arrived during the view.
  - **Rules of a run:** solo only, on foot and standing; it waits until everything of the packs has arrived or been dropped (`hdFini`, or `hdAttendFinesse`), and until ratio, shadow, crowd and packs have not changed for 8 s (4 s at the finest ratio), 45 s at most (said in the report); then gives the crowd places what that ratio allows (`calerPlaces`) and **holds the pixel ratio** (guard off) so that views and runs compare. The player is placed on the path, actions locked and safe from hits, and gets back position, camera heading, day or night, controls and guard at the end or on ARRÊTER; a page sent to the background restarts the current view.
  - **The secret night is never loaded, shown or named by the bench** (owner, 23 Dec); launched from there it refuses with « PAS DISPONIBLE ICI ».
  - Same path every time, written without any random draw, clear of statics, and road. Off the bench it costs two empty calls per frame and no allocation.
  - Its views on foot follow the game camera (`foot`), moved closer by T160 on 25 Dec: **compare only runs made since.**
- **Switches to time one thing on a phone, bench against bench.** Without the parameter nothing changes; the report says when one is on.
  - `?feuilles=0` (B171, T113) hides the alpha-tested leaf cards of the trees and does not create the tree pictures nor their shields; the trees keep their solid crowns, nothing else changes. Read on the « Bord des jardins » line.
  - `?lignes=0` (T122) sends each bone texture whole instead of the drawn rows (`docs/domaines/performance/personnes.md`).
  - `?lots=0` (T431) draws the people's parts one by one instead of in batches.
- **The test iPhone has "Reduce Motion" on:** any animated screen is also looked at with that setting (`reducedMotion: 'reduce'` in Playwright).

## Measured on the owner's iPhone (summary; reports in full in `histoire/rapport.md`)

- 23 Dec, build 1f921fd, artifact page in the Claude app, iOS 18_7, 667 × 297, dpr 2: bench at x2, photos, sky and five people models: four views at 60 fps mean, median 17 ms, 1 % low 18 to 20 ms, 67 to 133 draws, 234,570 to 274,410 triangles. All calibration probes read about 30 fps (hence T140).
- 26 Dec, build ed250ff, Safari, a later visit, "Reduce Motion" on: ready at 10.4 s; play 58 fps mean; calibration x1.375, back to x2 at 15.3 s; `lots` took 0.9 s (the 30 to 60 s blamed on it were not it). The 105 ms image is the tap on JOUER (T531).
- Words only: build a0bf49d "It is smooth"; night of 24 to 25 Dec, night festival online, « Parfaitement fluide ».

## Limits

- Frames follow the screen refresh: at 60 Hz a view that reads 60 i/s only says it fits in 16.7 ms, not how much margin is left. Safari rounds its clock to 1 ms: median and 1 % low are to the millisecond.
- Whether the artifact viewer passes query parameters (`?bench`, `?feuilles=0`, `?lignes=0`, `?lots=0`) is not verified; LANCER LE BANC is the only sure way.
- Passers-by, traffic and animation clocks are not reset between runs: figures vary a little with what is on screen.
- **A first visit has never been measured on a real phone.** The cause of the 105 ms image is a hypothesis (sound opening, or Metal rebuilding states ANGLE dropped): the report's `départ` line will settle it.

## Files

- `jeu/rapport.ts` (T60: report to copy from the phone)
- `jeu/banc.ts`, `jeu/banc-parcours.ts` (T60: guided bench; views and statistics in the second, pure)

## Checks

- `test/banc.test.ts` (vitest, T60: five views of about 31 s, leaf cards in range on the garden view, written path without any random draw, path clear of statics and road, mean, median and 1 % low)
- `test/banc-course.test.ts` (vitest, T60: `banc.ts` with the game mocked: settling excluded, ratio and pack waits, maximum wait, background restart, place, controls and guard given back, sound unlocked; T113: progress shown, ARRÊTER during the wait, cuts named on the view lines; refused outside the day square, night never loaded or named)
- `test/feuilles-interrupteur.test.ts` (vitest, T113: `?feuilles=0` hides the near leaf cards, creates neither pictures nor shields, and nothing else; T212: pictures and shields listed together, no far core at ground level)

History, measurements and replaced versions: `histoire/rapport.md` (search it, do not read it whole).
