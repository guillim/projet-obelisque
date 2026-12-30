# Tests: browser scripts, warm bench, regression, captures (`client/test/navigateur.mjs`, `chaud.mjs`, `regression.mjs`, `sheet.mjs`)

Everything that opens Chrome. **All of it is a rendering test: it runs only after the owner's yes** (`CLAUDE.md` §7), except the mini-measurement of a big visual overhaul (`performance.md`, "Measuring frame time") and one short look by a builder at its own change. What each domain's script proves is under "Checks" in that domain; here is the common harness.

## Rules in force

- **Every Playwright script starts Chrome through `test/navigateur.mjs`** (`lancer()`, T71/T79; a new script does the same), mostly in `#test` mode (no animation loop; drive it with `window.__game`). Chrome path per OS, `CHROME_PATH` for another. The renderer is read from the page and printed; a mismatch fails the launch.
- **GPU or software.** On a Mac the default is the machine's GPU (ANGLE Metal, headless); Linux stays on SwiftShader; `GPU=0/1` forces a mode. **A script that measures time, or waits for the machine to be slow, asks for software** (`lancer({ logiciel: true })`): `perf`, `ab`, `charge`, `env`, `anim`, `hd`, `multi` (B154) and the others that `grep -l 'logiciel: true' client/test/*.mjs` lists. The frame budget of `CLAUDE.md` §7 3b is a SwiftShader figure. `chaud`, `passage`, `nuit` (T86) and `demarrage` (T85) use the Mac GPU; `nuit` keeps a second, software browser for what it times and is a `timed` step, `hd` a second, GPU browser for its 1 s fade (A5).
- **Page loads get 180 s** (`DELAI_PAGE` of `navigateur.mjs`, set on every context; B165): a page that never loads still fails.
- **Under `#test` the page's `Math.random` is a fixed sequence** (`src/graine.ts`, B219): same player body and colour at every load, `?graine=<n>` for another.
- **Frames are counted by rAF timestamp** (`window.__images`, `images()` of `gl-compte.mjs`), never by callbacks: a waiting test adds callbacks of its own (B123).
- **A test never waits for a slow machine: it makes one.** `window.__lent` (hook of `gl-compte.mjs`) makes every frame last at least the given time, so `chaud` and `demarrage` provoke the shadow guard themselves (B164).
- **A frame-time comparison is judged only when its controls agree:** `nuit` measures each view by day, by night and by day again, judges when the two day runs agree within 1 %, and fails as inconclusive after four attempts. Timed steps hold the measurement lock (`docs/domaines/tests/commande.md`).
- **Never hide the scene while a pack loads** (`hd`: A10/A11 turn red, the variants are no longer compiled before the tour); it is hidden only during the short rise of the pixel ratio (E1b).
- **Read two states of the page in one call** (`accueil.mjs` reads "started" and "loading indicator shown" together): read one after the other, a start given in between fails the check with no fault of the game.
- **A server started by a test goes through `test/port.mjs`** (B155): a taken port is an error. The multiplayer test must not depend on join order.
- **The warm bench, `node test/chaud.mjs` (T63):** one warm browser, two page loads and a reset hook between scenes (`window.__game.remise()`, `client/src/jeu/remise.ts`), at a low pixel ratio: the start screen (all of `accueil.mjs`), the warm-up checks of `demarrage` on the real loop (nothing new on the GPU after the tap through every gesture and place of `gl-compte.mjs`, shadow cut by the guard and restored), `hud.mjs`, and the game-camera view budgets of `densite` and `t48`: ≤ 150 calls, ≤ 350,000 triangles. Captures only with `--vues` (`qa/chaud/`). Timing checks (first 5 s, hitches), the early tap and the simulated-clock calibration stay in `demarrage` (deep).
- **Visual regression, `node test/regression.mjs` (T58):** six fixed game-camera views rendered with the HD pack by the current page and a reference (`--base=<index.html>` or `--base-ref=<git ref>`, built once in a temp worktree outside the repo and cached by commit in `$REGRESSION_CACHE`, the 5 latest kept; default: `git merge-base HEAD origin/main`; free port unless `REG_PORT`). Seeded random, frozen clock, measured on a second image without people or moving cars. It fails on a zone sharpness loss over 8 %, a mean channel shift over 1.5 or a luminance shift over 1.0 on 0–255 (`PERTE_NETTETE`, `ECART_CANAL`, `ECART_LUMA`); a page against itself measures 0. Sheet `qa/regression/planche.jpg` (before, after, difference ×8, measured zones tinted): look at it. `--accept="reason"` records an intended change in `qa/regression/accepte.json`, the only tracked file of `qa/`.
- **For every script: no page errors, and look at the images** it writes in `qa/`, do not trust numbers alone. Watch draw calls (≤ ~150) and triangles (≈ 290–350k).
- **Captures are outside Git (T70, owner, 22 Dec).** Every script still writes in `qa/`, which a fresh clone does not have: a script that writes there with `fs` calls `fs.mkdirSync(…, { recursive: true })` first (Playwright's `path:` creates its folders). Before and after: run the script on both builds and give the two files to `sheet.mjs` (`sheet.mjs --diff <ref>` only finds captures in commits up to 0a56d97). Evidence sheets go to `<session scratchpad>/planches/<task>/`, or into the PR for a contributor. `node test/docs.mjs` refuses a tracked capture (`docs/domaines/tests/depot.md`).
- **Foot slide in `test/anim.mjs` (T78):** a point of the foot counts as planted within 1.2 cm of its planted height, the lowest it reaches in the sequence, not of its rest height.
- **On an unchanged `main` a Mac must be green:** a red there is a real problem, not the machine.

## Limits

- Linux containers render in software (SwiftShader): timings there are not an iPhone's, and nothing here says anything of a real device.
- The regression measures six views of the square by day; a change elsewhere (a zone, the night) is not seen by it.
- `sheet.mjs --diff` cannot read captures after 0a56d97 (they left Git).
- One foot-slide case stays hard on pack bodies, the foot tipping as it lands (B176, closed by T246).
- `shots.mjs` (`node test/shots.mjs`) only takes captures: it judges nothing.

## Files

- `client/test/` — `navigateur.mjs` (T71/T79: common Chrome launch, GPU or software)
- `client/test/` — `chaud.mjs` (T63 warm-browser harness: start screen, warm-up, HUD, view budgets), `tronc.mjs` (T76: measured trunk of each model, shared by `etreinte.mjs` and `t5.mjs`), `gl-compte.mjs` (GPU counters and gestures shared by `chaud` and `demarrage`), `sheet.mjs` (contact sheets), `navigateur.mjs` (T71: shared Chrome launch, path and renderer)
- `client/test/` — Playwright scripts (`shots`, `cast`, `looks`, `env`, `cars`, `anim`, `postures`, `marche` (T77, thresholds in `marche-seuils.json`), `t84` (T84, façades), `foules` (T78, crowd bodies), `t83` (T83, crowd people near the camera; port `T83_PORT`, `MULTI_PORT` + 300), `visages`, `punch`, `kick`, `takedown`, `npc`, `emote`, `voitures`, `ballon`, `ami`, `proches` (T74, deep step), `crepes`, `concert`, `densite`, `sol`, `mobilier`, `dorures`, `saison`, `contact`, `mouvement`, `lointain`, `reflets`, `hud`, `perf`, `charge`, `multi`).
- `client/test/` — `regression.mjs` (T58), `shots.mjs`, `accueil.mjs`, `demarrage.mjs`, `anim.mjs` (T78: foot slide), `port.mjs` (B155); `client/src/jeu/remise.ts` and `client/src/graine.ts` (hooks of the test pages, mapped in `docs/domaines/jeu/boucle.md`).

## Checks

No test of the harness itself: each script is a check of its own domain (see that domain's "Checks"). All are rendering tests (`CLAUDE.md` §7).

- `node test/chaud.mjs` (T63; fast tier): start screen, warm-up on the real loop, HUD, view budgets ≤ 150 calls and ≤ 350,000 triangles.
- `node test/regression.mjs --base-ref=origin/main` (T58; fast tier): six views against the reference, sheet `qa/regression/planche.jpg`; the real blur of 20 Dec (T52 pack v2 against T55) fails on three views.
- `node test/shots.mjs`: captures to look at.
- `graine.test.ts` (vitest, B219): the fixed random sequence under `#test`.

History, measurements and replaced versions: `histoire/navigateur.md` (search it, do not read it whole).
