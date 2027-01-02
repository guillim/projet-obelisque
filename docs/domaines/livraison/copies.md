# Delivery: the published copies and their files (`deploy/publication.mjs`, artifact, `tex/`, `zones/`)

What is sent where, by hand, and what must travel with `index.html`. The automatic GitHub Pages page: `docs/domaines/livraison/ci.md`. How the page is built and reloads itself: `docs/domaines/livraison/page.md`. The multiplayer server: `docs/domaines/livraison/serveur.md`.

## Rules in force

- **Two kinds of copy.** GitHub Pages publishes `main` by itself (`ci.md`). The Claude artifact is updated by hand with the artifact tool; its host blocks WebSocket, so it is solo only. **The blog copy is gone (owner, 1 Jan 2027):** `guillim.github.io/products/obelisque/` answers 404 and its procedure is deleted; never recreate it. The blog's card opens the GitHub Pages page.
- **Which artifact:** it depends on the session (an artifact of another session answers "not found"). Update the one your tool reaches and say which, with the build, in the "Log" at the top of `PLAN-archive.md`. Earlier deliveries, builds and identifiers: `histoire/copies.md`.
- **Publish from a file inside the main checkout** (the tool refuses files of other worktrees): copy the checked `client/dist/index.html` there first.
- **What to publish:** after `npx vite build`, `node deploy/publication.mjs` prints every file from `client/dist/`: `index.html`, `version.txt`, the page to share and its picture (`jouer.html`, `partage-v1.jpg`, T1261, `page.md`), the photo pack, the photo sky, the fine leaves, the players' cloth outfits (`tex/t1-h1-tenue.txt`, `t1-f1-tenue.txt`, T1161), the sculpted heads (shapes `tex/v2-h1-tete.txt`, `tex/v4-gens-tete.txt`; maps `tex/v1-h1-tete-*.ktx2.txt`, `tex/v3-gens-tete-n.ktx2.txt`, one `tex/v3-<face>-tete-c.ktx2.txt` per person and `LICENCE-ICT-FaceKit-MIT.txt`, T1230, T1231, T1233, T1357), the people pack's manifest and files, `tex/LICENCE-Rocketbox-MIT.txt`, the zone packs, and the match files in `match/` (the stadium, the detailed heads). It fails if a file named by the code is missing, or if `dist/tex/`, `zones/` or `match/` holds a file nobody asks for. Pack names carry their version (`HD_VERSION`, `CIEL_VERSION`, `PROCHES_VERSION`, `<nom>-v<n>.txt`): **when a name changes, send the new files with `index.html` and remove the old ones** (`mode: replace`). `index.html` alone is enough only when no pack changed; the artifact needs the `zones/` folder once, then again whenever a zone's version changes.
- **`index.html` sent alone when a pack changed fails silently:** the built-in textures and bodies stay, an exit stays closed (`paquet absent (404)`), no page error; only the iPhone report says so.
- **A new file in `client/public/tex/` is declared in `deploy/publication.mjs`** (`FORMES` and `liste`), or the "Construction" check fails and nothing is published (T1070). Zone packs (T190, T362): `client/public/zones/<nom>-v<n>.txt`, one per place, listed the same way.
- **Match files (T1501):** `match/parc-v1.txt` always. Heads `match/tete-*`: none is allowed while the game plays without them; as soon as one is there, all must be (the table `tete-joueurs` covers the 22 ranks and every file it names exists). Once they are committed, make them required: losing them all would still pass.
- **`version.txt` goes with `index.html`, or not at all** (T317): an old one beside a new page costs a useless reload at each visit.
- **Cookie trap (23 Dec, iPhone):** on the artifact, `tex/` files answer HTTP 403 to a request without the page's cookie. Every `fetch` of a pack uses `credentials: 'same-origin'`, never `'omit'`. `client/test/hd.mjs` and `proches.mjs` set an HttpOnly cookie and refuse `tex/` without it. On the phone, COPIER LE RAPPORT shows it (« ignore réseau : HTTP 403 »).
- **Before sending a build,** play it over http behind a server that refuses `tex/` without the page's cookie, at the owner's size, with `#boucle`, `garde(false)` and `finesse(2)`: at the emulator's lowest sharpness the packs wait, so an ordinary run shows neither the new people nor a missing file.
- **Weight after the page (owner, 26 Dec):** no total ceiling, since each place loads on approach; one limit per place (`zones.md`, Budgets).
- **Credits are read on GitHub (`README.md`) only** (owner, 27 Dec), never on the start screen, and no « Crédits » link on the map: do not propose it again. The map keeps « © OpenStreetMap contributors ; Ville de Paris ». The Rocketbox MIT text ships with the pack and as a comment in the page.
- **Load-test page (T1100, 30 Dec): an artifact of its own, never the game's files.** `npm run charge` (from `client/`) writes `client/charge/dist/` (outside Git); send it whole to the same private artifact when the `tex/` packs change name, else `index.html` alone. GitHub Pages does not publish it. It lives in `main` to follow the game, but the artifact does not update itself: before each measurement, `npm run charge`, then send it. What it measures: `docs/domaines/performance/charge-iphone.md`.

## Limits

- Whether the artifact host streams the page to the phone is not known.
- Each manual delivery was opened once in an emulated browser at best; what the owner saw on his iPhone is dated in the history.

## Files

- `deploy/publication.mjs` (the list of files to publish).

## Checks

- `node deploy/publication.mjs` after `npx vite build`: prints the list, fails on a missing or unasked file (job `construction` of CI).
- `client/test/publication-tetes.test.mjs` (T1231, no build): the head files published are those the game asks for (`fichiersTetes`); a new form of name, a version or a constant changed on one side only is refused. T1501: the stadium, and the match heads none or all (fabricated files).
- `client/test/hd.mjs`, `client/test/proches.mjs` (browser steps, after the owner's yes only): the packs load behind a server that refuses `tex/` without the page's cookie.

History, measurements and replaced versions: `histoire/copies.md` (search it, do not read it whole).
