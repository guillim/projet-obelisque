# Delivery: how the page is built and how it reloads (`client/vite.config.ts`, `client/build-cdn.mjs`, `#maj`, `#recharge`)

The single-file build, the version it carries, and the two small scripts at the top of `client/index.html` that get a phone off a stale copy. Loading screen: `docs/domaines/performance/ecran-charge.md`. Which files go with the page: `docs/domaines/livraison/copies.md`.

## Rules in force

- **Single self-contained page** (`vite-plugin-singlefile`, ES2020). The build writes the short commit into the page (iPhone report; `?` without Git) and into `version.txt` beside it (`versionPubliee`, `client/vite.config.ts`). `publication.mjs` refuses a `version.txt` missing or different from the page.
- **Script after the page (T94).** `scriptApresLaPage` moves the inlined game script from `<head>` to the end of `<body>` so the loading screen is painted while the page arrives; the build fails if it cannot. `client/build-cdn.mjs` goes through the same step (import map, then `#charge`, then the script). `publication.mjs` refuses a page whose `#charge` does not come before the game's script; CI runs it on every PR.
- **Small scripts are shortened (T458):** `scriptsCourts` publishes the scripts written in `index.html` without comments or spaces (`esbuild`); comments there cost the player nothing, do not abridge them. Only `<script>` and `<script id="…">` are taken, never the game's script.
- **A stale page reloads itself (T317; `#maj`, first in `client/index.html`, read before the game).** GitHub Pages sends `cache-control: max-age=600` with no setting, and Safari can bring a tab back from memory. The script asks `version.txt?t=…` without cache; if the version differs, `location.replace` to the same address with `v=<published version>` (other parameters and anchor kept). Same check on return to the tab (`pageshow` persisted, `visibilitychange`).
  - **Never a reload after JOUER or SE CONNECTER.**
  - **No loop, no storage:** an address that already carries the published version is not reloaded.
  - File missing, offline, an answer that is not 7 to 40 hex digits, version `?`, page opened from `file:`: nothing changes and nothing waits.
  - Packs `tex/` and `zones/` carry their version in their name: not concerned.
- **Twenty taps top right: reload without the cache (T752, T754, T755; `#recharge`, outside the game so it works while loading, in play and after a crash).** Twenty taps in a row in `#coin` (72 px plus safe margins; a tap = finger up in under 0.5 s without sliding 30 px; 0.8 s at most between two; other fingers do not count) open the card `#frais`: version up to date, newer or unknown, ANNULER or RECHARGER.
  - RECHARGER asks the page without `v` and `neuf` with `cache: 'reload'`, checks it is the game, empties the `obelisque-*` caches, then `location.replace` with `neuf=<time>` and `v=<published version>` (one of each; `v` spares a second reload by `#maj`, and `cache: 'reload'` also renews the bookmark's cache).
  - **`localStorage` is never touched; no service worker in the project.** ANNULER before the caches are emptied erases nothing.
  - Offline, HTTP error, another page (Wi-Fi portal), no answer in 60 s, `file:`: nothing is reloaded and the card gives the reason (a failure shown says why).
  - The game opens the same card with its reason (event `obelisque-recharger`: teleport to a pack that is gone, or a new version); once the page is received, `version.txt` holds the reload for 5 s only.
  - **Nothing touchable top right in play:** `#tag` and the biathlon board do not take the finger; taps there are not counted in `look.tapes`; with the map open the first tap closes it. No hint anywhere else.

## Limits

- Pages already in cache have neither script: one last fresh load is needed.
- The address without `v=` (a bookmark) may serve the old page again and redirect once per visit; a player in a game keeps his version until the next load.
- RECHARGER downloads the page twice (about 2.3 MB compressed each).
- Never tried on an iPhone nor inside the artifact's isolated frame; Safari's tab return is only checked by vitest.

## Files

- `client/vite.config.ts` (single-file build; writes the commit from `git rev-parse --short HEAD` into the page for the iPhone report, `?` without Git), `client/build-cdn.mjs`.

## Checks

- `client/test/maj.test.mjs` (T317, vitest: the reload of a stale page, the tab return, no loop).
- `client/test/recharger.test.mjs` (T752, vitest: the twenty taps and the reload without the cache).
- `node deploy/publication.mjs` after a build: `version.txt` equal to the page, `#charge` before the game's script (also run by CI on every PR).

History, measurements and replaced versions: `histoire/page.md` (search it, do not read it whole).
