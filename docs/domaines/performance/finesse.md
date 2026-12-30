# Performance: the guard of fluidity, pixel ratio, shadow, crowd, packs (`finesse.ts`)

Fluidity comes before sharpness (T34, T52, T55, T75, T89, T113, T140). The decisions are pure functions in `client/src/finesse.ts`, applied by `jeu/boucle.ts`. Packs it hides or waits for: `textures-hd.md`. Crowd places and levels: `comportements/foule-niveaux.md`. The report that shows its decisions: `docs/domaines/performance/rapport.md`.

## Rules in force

- **Calibration before play:** real spawn view with everything in place, pixel ratio 0.75 to 2 by notches of 0.125 (`CRAN`), probes of 8 frames or 300 ms (`CAL_IMAGES`, `CAL_MS`), no `finish()` in the counted frames (only in the 2 skipped frames after a size change, `CAL_SAUTS`), 4 s at most (`CAL_MAX_MS`). Stored level first (`localStorage` `obelisque.finesse`, a starting point only), then the coarsest or the finest, search by halves; before settling below the finest level, the finest is probed again (a cold phone is slow in the first probes only). One isolated hitch is not counted (T55), repeated ones are.
- **Capped rate (T140, `bridee`).** When nothing holds 50 fps (`IPS_CIBLE`), both ends read at least 24 fps (`IPS_BRIDE`) and the coarsest is not at least 1.15 times faster than the finest (`GAIN_BRIDE`), sharpness is not the limit: play starts at the level held at the last visit (the finest if none) instead of the coarsest. The report says `cadence bridée`. Below 24 fps at either end nothing changes.
- **The capped start is a bet, settled quickly (`parier`, `PARI_S` 2).** If the first 2 play seconds are both under 50 fps: back to the coarsest level in one step (`cadence bridée, pari perdu`), with a fresh guard (no failed climb, no cap). A lost bet hides the photos with the ratio (`photos: false`, `hdMasquer` in `hd.ts`: the original materials, linked in the warm-up, take their place, so nothing is linked) and they fade back 8 s after the ratio has left the minimum (`RETOUR_MS`).
- **In play, one decision per second, target 50 fps (`seconde`).** After 2 slow seconds one notch down; photo pack removed after 4 slow seconds in a row (`ATTENTE_HD`; a passing 2 s keeps it), for the session; at the coarsest level, after 3, the dynamic shadow, then the crowd (12, concert 60; the ambient crowd's third is reached a few people at a time, out of view first, in 0.8 s). Climb after 6 s at 56 fps (`HAUT_S`, `IPS_HAUT`); 2 failures cap a level (`ECHECS_MAX`, T55).
- **First 30 s (T75, `RAPIDE_S`):** two notches after each good second; the first fast climb that does not hold is undone after 1 s (`remontée non tenue`) and the slow climb takes over.
- **Useless descent (26 Dec, `baisse inutile`, `TREVE_S` 30).** If, at the coarsest level with shadow and crowd already lightened, the rate is not 1.15 times what it was before the descent (and is at least 24 fps), pixels were not the limit: the former level comes back and is held 30 s, twice as long each time, as long as the rate stays the same.
- **Packs and the minimum ratio:** at the minimum ratio the photo and people packs are not loaded but wait for 4 s in a row above it (`STABLE_MS` in `hd.ts`); the pack is requested once the ratio is above 0.75.
- **Crowd people drawn as full people follow the pixel ratio (T89, `placesFoule`):** 24 within 2 notches of the screen's finest ratio, 12 from 3 notches below it, 6 from 6, back up at 4 and at 1 notch. The drop is applied the same second; each higher number only once the ratio has allowed it 6 seconds in a row (T113, `placesSeconde`, `PLACES_S`); the places in excess are given back one every 6 images, out of the picture and farthest first, within 2 s even inside the audience (`placeARendre`).
- **Full-screen layers of the page** (`.vent`, `.duel` of the stadium) **are out of the page while invisible:** a full-screen CSS mask was composed again at every frame (the biathlon blur, 26 Dec).
- **Tests of the guard:** the simulated phones of `test/finesse.test.ts` (a frame-by-frame grid of 232 phones against the pre-T75 guard: none spends more than 5 s more under 50 fps over 10 minutes) and through the real loop in `test/garde-boucle.test.ts` (calibration, bet, packs, crowd places).

## Limits

- **iOS Low Power Mode is not handled in play (B152):** the page capped at 30 fps is read as a slow phone; the ratio goes to 0.75, then pack, shadow and crowd go, and the low level is stored. Deducing a cap from the frame rate in the guard could leave slow phones under 50 fps for the whole session: tried and dropped.
- The cause of the capped rate is **not proven on the owner's phone** (likely WebKit capping `requestAnimationFrame` at 30 per second in a cross-origin frame never touched, and in Low Power Mode).
- A phone held by its screen refresh at the same rate at every level (30 fps at 60 Hz, 40 at 120 Hz) cannot be told from a capped page in calibration: it loses the bet and ends up 2 s later than before T140 on each visit where its stored level is above the coarsest.
- A calibration too low gets its 12 crowd places back at the 8th second of play and its 24 at the 10th (computed, not timed on a phone).
- Reviewer's 500 random simulated phones: 15 were more than 5 s worse than the old guard over 10 minutes (worst 48 s).
- The cause of the blur on Paul's phone was not measured.

## Files

- `finesse.ts` (pixel-ratio guard: calibration and in-play decisions, pure)

## Checks

- `test/garde-boucle.test.ts` (vitest, T113: the real loop `jeu/boucle.ts` with the game mocked and simulated frame durations: the places given to the concert follow the pixel ratio down the same second, and a start climb that is undone does not move them; the bench settles them before freezing the guard)

History, measurements and replaced versions: `histoire/finesse.md` (search it, do not read it whole).
