# Performance: the load, its order and its announced time (`jeu/chargement.ts`, `jeu/avancement.ts`, `jeu/attente-lieu.ts`)

One honest wait, everything ready before the start screen (T444, T472, T531). The warm-up itself: `docs/domaines/performance/prechauffe.md`. The drawing and phrases: `docs/domaines/performance/ecran-charge.md`. Packs: `textures-hd.md`. Sharpness calibration: `docs/domaines/performance/finesse.md`.

## Rules in force

- **Quality before load time (owner, 26 Dec, T444):** « Je préfère avoir un temps de chargement initial un peu plus long avec une loading page cohérente avec le temps estimé plutôt que de perdre en qualité ou en qualité de jeu. » Nothing is put off into play to start sooner (no object that appears late, no program linked in play); the loading page tells the truth about progress and time left; load time is won only by work that gives the same picture (parallel, sliced, baked, not done twice).
- **Order:** page received, scene built, crowd and faces, programs, textures, lots, packs (photos, sky, people), a second warm-up for what the packs changed, sharpness calibrated with everything in place, start screen. JOUER starts play in the same frame; no loading screen comes back. If the stored sharpness is the coarsest, calibration runs first and the packs come only if it leaves it (`ecarterPaquets`: they are not waited for in the announcement either).
- **Built in slices.** `monde.ts` awaits at top level (`await derouler(monterScene(renderer))`, then one `await etape('…')` per part): same creation order, same draws, same picture, and the browser paints between parts. Needs `target: 'es2022'`. A scenery piece may be a generator (`Piece` in `decor/contexte.ts`): `yield` gives the hand back, `yield <promise>` waits for work done elsewhere. On `#test` pages everything is built in one block.
- **A new scenery piece or step needs its line in `UNITES`** (`jeu/chargement.ts`; `test/avancement.test.ts` fails otherwise). A long step lists several `themes` so that no phrase theme holds more than an eighth of the wait (T472).
- **Progress (`jeu/avancement.ts`, pure).** Each step has a weight in ms measured in advance, corrected by three speeds that cannot be deduced from one another: **processor** (what is built, against its weight), **graphics chip** (a real trial right after sky and ground exist, `essayerGraphique`, on their own programs; then every finished lot; priced in ms per thousand characters of program text; the build waits for the trial 150 ms at most), **network** (bytes of the packs received, beside the rest: the end is the later of the two, never their sum). `ESSAI_*`, `LIEN_MS` in `chargement.ts` are a fast chip's emulation figures.
- **What is said.** Nothing until processor and chip are both measured, on every visit. Then the seconds never go up, with one exception, once per load: an estimate clearly longer than what was said (20 % and 1.2 s, for a quarter of a second) is admitted (`plusLong`), with a tenth of margin and never under 7 s; a second time, the number is withheld until true again. The bar never goes back nor reaches 1 before the end.
- **Kept between visits** (`localStorage`, `obelisque.charge`): proportions between processor steps and how far the lots were from the trial. **Never a speed:** a slow first visit cannot spoil a fast second one.
- **On a later visit (T531, `jeu/attente-lieu.ts`)** two waits follow none of the three speeds: `lieu`, the zones reopened for the remembered place, foreseen from the first second out of `obelisque.lieu` (`zonesDuLieu`; 620 ms a zone, 1.2 s of margin when the parent zone opens too, packs' bytes when the phone no longer has them); `reglage`, the calibration, expected at the last visit's duration (`retenue`, 4.5 s at most).
- **While the page arrives,** the inline script `recu` of `index.html` reads how much of the game's script is in the document against its length written by the build (`vite.config.ts`) and leaves its share on `#charge` (`data-part`); no seconds yet.
- **Packs before the start,** laid without a fade; added wait bounded to 15 s (`PLAFOND_RESEAU_MS`), then the game starts without them and they arrive in play. `hdRetenirPose` holds the photos until the original materials are linked too, so the guard can remove them later without linking anything in play.
- **People models before the tap (T298):** the other models of the people pack download from the opening of the page (after the player's, one at a time, low priority) and are posed behind the start screen; before the start the upload queue sends 256 KB a frame instead of 64 (`OCTETS_ACCUEIL` in `hd.ts`). The start waits for the player's model and, when its files are there, the other-sex model.
- **Real blocking only:** lost WebGL context at once, an error that stops the build after 8 s, or nothing finished for 60 s with the page in view (`ERREUR_MS`, `BLOQUE_MS`): the screen offers RECHARGER. There is no forced start.
- **The tap on JOUER creates nothing (T531):** no program, texture, buffer or state; what it costs the main thread is opening the sound (`unlockAudio`). The report's `départ` line records it.

## Limits

- Figures of T444 are emulation only (`PROGRESS.md`, T444). **A first visit has never been measured on a real phone.**
- A calibration that differs from the last visit's is not foreseen; at the coarsest sharpness the zones do not load and the wait announced for them is not spent.
- `recu` was seen in Chrome only; on iOS Safari at worst nothing shows until the script runs.
- Not done: creating the sound context during the load and only resuming it in the tap (B840): could leave an iPhone silent, cannot be checked here.
- Not verified that T298's early downloads cost nothing before the calibration.
- To record the loads again after a change of steps (`charge-traces.json`): `PROGRESS.md`, T472.

## Files

- `prechauffe.ts` (T34 warm-up before play, in slices since T444; T94: the loading screen's fade, the element itself is in `client/index.html`), `jeu/chargement.ts` (T444: steps, their weights, kept durations, blocking guard), `jeu/avancement.ts` (T444: share and seconds left), `jeu/attente-lieu.ts` (T531: what reopening the last place will cost), `jeu/ecran-charge.ts` (T458: what the engine tells the screen; drawing, phrases and tips are in `client/index.html`)

## Checks

- `test/avancement.test.ts` (T444, T472, vitest: 192 simulated phones, first and second visit: bar never back, seconds up at most once and said; nothing announced before the chip is measured; "a few seconds" never said with more than 9 s left; a visit never spoils the next; packs and lots not counted twice; five loads recorded in the real page, `charge-traces.json`, replayed: ±30 % at a third, ±25 % or 2 s at two thirds, and the slow-chip ones fail when neither trial nor lots are measured; T531: the iPhone's later visit, rebuilt from its report, with and without a place to reopen, with packs from the network; every piece and step has its weight; warm-up lots against the single frame; the blocking guard). To record the loads again after a change of steps: `PROGRESS.md`, T472. `test/garde-boucle.test.ts` plays the real start: packs asked once, start screen after them, 15 s bound, start in the same frame

History, measurements and replaced versions: `histoire/chargement.md` (search it, do not read it whole).
