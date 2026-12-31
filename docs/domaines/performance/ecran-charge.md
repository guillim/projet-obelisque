# Performance: the loading screen (`client/index.html`, `jeu/ecran-charge.ts`)

What the player watches while the game loads (T94, T458, T473, T760). What it is told (share done, step, seconds left): `docs/domaines/performance/chargement.md`. Texts and languages: `docs/domaines/jeu/langues.md`. Publishing of the inline scripts: `livraison.md`.

## Rules in force

- **Painted from the first bytes (T94).** `scriptEnFin` (a post step of the build, `client/vite.config.ts`) moves the game's inlined script to the end of `<body>`; `#charge` is the first element of `<body>`, its rules in the first `<style>`, nothing to download. On `#test` pages it is removed at once. When all is ready (`finir`) it fades in 0.35 s onto the start screen, which lies under it on the same background and takes touches from the start of the fade; the fade ends by its own `transitionend`.
- **Never without a way out.** A page that finished loading without the game mounted shows « Le jeu n'a pas pu démarrer sur cet appareil. » and RECHARGER, at once if an error was seen, 3 s later otherwise; an error alone decides nothing (it may come from the host page); after 45 s without the game RECHARGER is offered under the bar. The rotate-your-phone screen has the same light background.
- **Contract (T458).** The loading engine calls `avancer(part, etape, resteS)` and `finir()`; the drawing, the phrases and the page's first seconds are in the inline script `place`, which runs before the game's script (`recu` feeds bar and pieces while the page arrives). **Phrases may invent; the bar and the time left may not:** the bar never goes back, the time only when the engine says so (`plusLong`), and then the sentence admits it. Tips are checked in the code and never hint at the secret passage.
- **A phrase changes every 2 s (a tip, 3.2 s) whatever the stage does** (T473; owner: the one stage that lasts looked like a freeze). All themes share one pool, a stage only brings two of its own forward: never rely on the stage key for variety.
- **The street of the drawing is the bar (T760; owner: "reuse the street above instead of adding a second bar").** `.rue` spans the screen; `--p` (0 to 1), set by `ecran-charge.ts` and by `recu`, moves the dark tarmac and the red car together by one `transform`. Start and flag are counted from the screen's edges and safe areas, never in units of the drawing. No other car on this street, nothing drawn below it (the phrases are there). `panne` keeps the bare street. The roadway (`.chau`) is laid before the golden veil `.soir`; `.rue` has no background.
- **One phrase at a time, never a cut letter (T760).** The phrase fades out (180 ms), the strip changes line while its opacity is 0 (40 ms), the next fades in (180 ms), in one single animation. **The strip must never move while visible** (tested). Reduced motion gets the same fades.
- **Ten languages:** the window always holds `--l` lines (2, 3 in portrait); a vitest estimates every phrase in every language at 320 px in portrait and 568 px in landscape. A phrase it refuses is too long: shorten it.
- **Everything that moves is an HTML element animated by `transform` or `opacity`; never the inside of an `<svg>`** (WebKit does not composite it). The phrases are one strip of twelve lines moved by a single Web Animation, so they go on while the main thread is blocked, and with reduced motion too. The script only rewrites a line already seen, or one due in more than 3 s.
- **Symbols read by `<use>` stay inside `<defs>`** (WebKit 27.2 drew them in a heap at the top left). **Look at this screen in WebKit as well as Chrome.**
- **The test iPhone has "Reduce Motion" on:** any animated screen is also looked at with that setting (`reducedMotion: 'reduce'` in Playwright); it is what the owner sees.
- Fixed pieces share one layer (`#fix`); what moves for ever lies before or behind it. Loops have different lengths (0.17 to 48 s). Vehicles are drawn facing right; one that rolls left (`animation-direction:reverse`) is mirrored by the stylesheet.
- **No `animationiteration` listener on this page** (a single one makes Chrome run a main-thread frame at every refresh). A piece's animation starts only once the piece is there.
- After a call to `avancer`, give the browser one frame, not more often than needed (a main-thread frame costs about 3.3 ms in software rendering).
- **No touch interaction:** the main thread is often blocked for a second or more.

## Limits

- Never seen on an iPhone; T94's early paint while the script streams in and the bar moving during the build are not verified in any WebKit. A host that delivers the page in one piece, or what it shows before our first byte, is out of reach.
- Replaced, history only: T94's indeterminate bar without percentage, T458's sliding strip of phrases (two halves showed for 320 ms), a second bar under the drawing.

## Files

- `prechauffe.ts` (T34 warm-up before play, in slices since T444; T94: the loading screen's fade, the element itself is in `client/index.html`), `jeu/chargement.ts` (T444: steps, their weights, kept durations, blocking guard), `jeu/avancement.ts` (T444: share and seconds left), `jeu/attente-lieu.ts` (T531: what reopening the last place will cost), `jeu/ecran-charge.ts` (T458: what the engine tells the screen; drawing, phrases and tips are in `client/index.html`)

## Checks

- `test/ecran-charge.test.mjs` (T458, T473, T760, vitest, no browser: a single bar, the street, with no other car on it; the strip of phrases moves only while invisible; every phrase of the ten languages fits its window; the roadway lies under the golden veil; the page's script and `ecran-charge.ts` on a fake page: phrases unique and present for each stage, one stage lasting 90 s gives a new phrase every 2 s and none twice, also with the thread blocked by 3 s slices or 20 s at once and with reduced motion, no line rewritten less than 3 s ahead, new pieces every 2 s from 20 to 90 % in 60 s, bar, pieces and time left never going back, unknown stage and null, only `transform` and `opacity` animated, no animation listener, the shortened scripts still work)
- `test/chargement.test.mjs` (T94, vitest, no browser: `#charge` first in `<body>` and before the game's script, nothing to download, only a transform animated, same background as the start screen, the failure and 45 s paths of the page's guard script run on a fake page (a foreign error before the game mounts shows nothing), `scriptEnFin` on a page shaped like the build and its place among the build's steps (after the script is inlined), the style rules of each state, the fade, ended by its own `transitionend` so that a busy main thread cannot cut it (review of T94), and its cancelling by an early tap, `chauffer()` started by `jeu/crochets.ts`; 12 mutations tried on 24 Dec, each one red)

History, measurements and replaced versions: `histoire/ecran-charge.md` (search it, do not read it whole).
