# Game: screen, buttons, start screen, emotes (`client/index.html`, `input.ts`, `emotes.ts`, `jeu/icones.ts`, `jeu/hud.ts`, `jeu/accueil.ts`, `jeu/emoticones.ts`, `jeu/feuilles*.ts`)

What the player touches and reads. Texts and languages: `docs/domaines/jeu/langues.md`. How a button is declared and wired: `docs/domaines/jeu/boucle.md`. Loading screen: `performance.md`. Online and the server's side of pseudos and emotes: `reseau.md`.

## Rules in force

- **Layout follows the body (owner, 17 Dec, T29, T53):** POING and PIED at the right edge, PLAQUER and CÂLIN in the next column, MONTER and BALLON in a third. The joystick and look zones never take a touch that starts on a button (T27, seen on the owner's iPhone). BATTE takes the balloon button's place and hides when a balloon is in reach (`voitures.md`).
- **Quiet buttons (T93, owner's yes on the mock-up):** every action button, the emote button, the coin counter, the lap timer and the speed readout share one dark translucent glass (`--verre`, `--fil` in `index.html`); icons are thin white line drawings on a 24 grid, all in `jeu/icones.ts` (**no emoji in a button**), with a small white label. The action's colour (`--c`) shows only under the finger (class `appui`, set by one listener in `jeu/actions.ts` for any `.pedal`), during a held state (`.on`) or a running hold (`#take.choke`); it fades back in 0.3 s. Cooling down or unavailable (`.cd`): icon and label at 38 %.
- **The button element keeps its size and place: it is the touch area, transparent; only the glass disc drawn in it (`--d`, 46 to 64 px) is smaller.** Touch sizes never below those before T93 (`icones.test.ts`).
- **Never `backdrop-filter`** (blurring a moving WebGL canvas is costly on an iPhone) **and no animation that repaints continuously.**
- **Labels:** 10.5 px where the word fits its disc, 10 px for PLAQUER, 9.5 px for SORTIR, 9 px for FREIN À MAIN, ÉTRANGLER and QUITTER, never less. A new round label is measured against its disc in the ten languages (`langues.md`).
- **Lap timer only in a car** (`body.foot #lap{display:none}`; its messages and the record are only updated in a car). The end of a lap and of the 14 coins shows the short result card (`cartes-resultat.md`, `suivreCarte` in `jeu/hud.ts`). 14 coins; lap segment `START_LINE`, `shared/lap.ts`.
- **Joystick:** hint ring a faint 1 px circle until the first touch; under the thumb a clear white ring on dark glass. **Driving hint (T110, B23; `indiceConduite` in `input.ts`):** the first time the player takes the wheel in a page load, ▲ ▼ ◀ ▶ on the ring; gone on leaving the car or after 7 s; from 2 s on a joystick touch removes it.
- **Tag line (T110, B201):** in a car « Tu es le chat » sits at the very top right (8 px), above SORTIR; on foot it keeps its place. Hug and hit effects are quiet (B229): light edge tints, the hug message in the common glass.
- **No page zoom (T450, owner, 26 Dec):** the inline script `zoom` in the head of `index.html` (active during loading too) cancels every `touchend` that follows another by less than 500 ms, and pinches (iOS ignores `user-scalable=no`; WebKit bug 218015). Cancelling removes the native `click`: the script gives it back to the `button`, `summary` or `a` under the finger; **any other element that waits for `click` must be added there.** Text fields are left to the browser. A scrolling panel carries its own `touch-action` (`pan-y`). Class `loupe` lets two fingers shrink an already zoomed page.
- **Start screen (T35, T54):** no instruction cards, two very large buttons, a credits line; no ⚙ or settings panel for players (fps, network and lap-board readouts show with `?debug`). JOUER starts solo at once, with no pseudo and no connection. SE CONNECTER asks for a typed pseudo (owner's choice: 2–16 characters, letters with accents, digits, space, hyphen, apostrophe; one sanitiser `cleanName` in `shared/names.ts` for client and server), then joins, with a clear message and a solo fallback when no server answers. **No bad-word filter: to decide before any public server.**
- **PSEUDO page (owner, 1 Jan, T1410):** under the two big buttons, a discreet PSEUDO button with the current name; hidden where no server is possible (`envois.possible`), where SE CONNECTER is greyed instead. It opens step `nom` (`#sNom`): change the name, the code of the current name in large type with Copier, « J'ai un code ». It is painted when opened, nothing is asked of the server. B1820: « J'ai un code » sends only a full code (8 signs; Arabic, Persian, Devanagari digits and look-alike Cyrillic letters are read), proposes the one this phone already holds, and what the server announces meanwhile waits until the card closes. « Copié » shows only after a copy that succeeded; refused, the code is selected and the page says to copy by hand. With no code on this phone it never claims the name is free or taken: the phone cannot know. Two columns in landscape, name field at the top, above the keyboard. In portrait on a phone the "turn your phone" screen covers it, like the rest of the start screen.
- **SE CONNECTER is disabled where no server can answer (T131, owner: "do not hide but disable it"):** greyed, same size, « bientôt disponible », `disabled` in the HTML so it never flashes active; active only when `serveurPossible` (`net.ts`, `reseau.md`) says so.
- **Before the start screen** a loading screen builds a drawn square with the progress (T94, T444, T458, `performance.md`); a page kept in cache reloads itself to the published version before JOUER or SE CONNECTER (T317, `docs/domaines/livraison/page.md`). A new action worth a tip goes in the `astuce` line of `index.html`.
- **A real image of the game behind the start screen (T433; `client/src/jeu/accueil.jpg`, `#start`):** 960 × 427, slightly blurred, under a veil of the loading screen's tint. **It does not follow the square: retake it when the start view changes a lot.**
- **The first image (T433; `DEPARTS`, `spawnPoint` in `shared/proto.ts`):** the first place (27.8, −58), heading 1.83, looks at the obelisk with the two palaces behind; the path ahead is free for 14 m and passes 2.8 m left of the car's centre. Same rule for the eight groups of places (one per shared vehicle), three abreast at 0.9 m, a second row 1.6 m behind. Its people are placed by hand (`VUE0`, `comportements.md`). MONTER is not shown while sprinting (`voitureProposee`, T1026; key E still works).
- **Emotes, never text chat (owner, 17 Dec, T23):** nine fixed emoji, shown 3 s (`EMOTE_MS`), at most one per second and per person (`EMOTE_GAP_MS`), checked by the server too. The typed pseudo is the only free text others see. "bonjour" and "danse" come with a body gesture, the same for every body (T119, B28; `poseEmote` in `jeu/emoticones.ts`; drawing in `personnages.md`), with no new message.
- **Ninth emote, the selfie (T129, B120; `E_SELFIE`, rank 8):** the eight first keep their place on the ring, the ninth is a disc of the same size right of the ring (left when there is no room). The gesture holds standing or walking up to 2.4 m/s; above, or when the body is not drawn for a quarter of a second, it stops for good and only the bubble stays. While the arm is up the bubble sits 0.4 m higher. The server accepts rank 8 through the shared `emoteId`; a pedestrian answers it like any emote, never by a selfie. Its camera: `docs/domaines/jeu/camera.md`.
- **Reading a records sheet (T775, owner, 29 Dec; `jeu/feuilles-plan.ts`, `jeu/feuilles.ts`, `jeu/actions/feuilles.ts`, key L):** the sheets on the back of the Grand Prix and Christmas cabins show the board the phone has (`envois.meilleurs`). On foot within 2.4 m of the back and turned towards it, REGARDER shows above POING; the camera glides in 0.6 s to 0.63 m from the sheet; the same spot shows DÉZOOMER and the other pedals hide. DÉZOOMER or pushing the stick glides back (a stick still held at the press must first be let go). Blow, fall, hug, action, emote, ride or teleport end it by the same glide; car, passage or another world at once. **No control is ever locked.** Being offered widens the place (0.3 m, 0.25 m aside) so the button does not flicker. Anyone within 0.8 m of the camera or between it and the sheet is not drawn on my screen only. Camera step between two frames below 0.35 m, interruptions included (tested).
- **Other worlds' entrances stay secret:** nothing in the start screen, the HUD or `README.md` hints at the passage (`docs/domaines/jeu/nuit.md`).

## Limits

- The look and label sizes of T93 and the fixes of T110 are judged on emulated captures only. `hud.mjs` was adapted to T93 but not run (4 checks added); `emote.mjs` still describes the generated names of before T35.
- No zoom guard inside a text field; the zoom script was never tried on iOS.
- Someone who never lets go of a full stick sprints past the first car (sprint after 0.25 s).
- The records sheet zoom was never verified on a real device.
- **Card « J'ai un code », known and left as they are (B1820, B1821; `apresSaisie`, `jeu/fiche-pseudo.ts`):**
  - what the server announces while a code is typed waits until the card is closed, and the wait survives « Retour »: back on the pseudo question, it lasts until that card closes too (on the PSEUDO page « Retour » closes the card, so the first announcement shows there);
  - a pseudo question waiting in that queue is dropped only when a code is accepted: after « Valider » on the pseudo card it can open again. Very rare: the same question is never asked twice, so the pseudo must have changed outside the card meanwhile;
  - the card fills in the code this phone holds for the name and replaces it only while it is untouched: to paste another code, erase the field first.

## Files

- social and places: `emote.ts`, `names.ts` (suggested names and the pseudo sanitiser `cleanName`, shared by client and server), `balloon.ts`, `crepes.ts` (truck, vendor, queue; entry point of `camion.ts` and `comportements/file-crepes.ts`), `concert.ts` (stage, 150 places, pushing and return).
- PSEUDO page: `jeu/page-pseudo.ts` (its card « J'ai un code » is `demanderCode` of `jeu/fiche-pseudo.ts`).
- `jeu/icones.ts` (T93: the buttons' line icons, default icon; no DOM, lowest layer)
- `jeu/emoticones.ts` (emote bubbles, pedestrian reactions, relay)
- `jeu/feuilles-plan.ts` (T775: what each records sheet says, when it is drawn, where REGARDER is offered, the camera's progress; no rendering), `jeu/feuilles.ts` (wired to the board, the camera and the people in the way) and `jeu/actions/feuilles.ts` (the button)
- `jeu/hud.ts` (in-game readouts)
- `jeu/accueil.ts` (start screen)
- `emotes.ts` (emote atlas, bubbles, wheel)
- `input.ts`

## Checks

One line per test; what each proves in full: `histoire/interface.md`, "Checks".

- `t775.test.ts` (sheets, REGARDER only behind the cabin, zoom, return and each forced exit, passer-by not drawn; see `decor.md`) and `t775-dos.test.mjs` in vitest (T775: walking from the door round to the back of both cabins, real solids and real zone engine, control without the cabin)
- `zoom.test.ts` in vitest (T450: the real script of `index.html` on a fake page: second tap cancelled, click given back once, slide, fields, pinch, zoomed page, scrolling panels)
- `depart.test.ts` in vitest (T433): the obelisk is in the first image of the 48 places, beside the player and not behind; free path and vehicles, see `voitures.md`.
- `node test/emote.mjs` (generated name and reroll on the start screen, emote wheel, bubbles on their owner's head, close bubbles never overlap, rate limit, one draw call, 27 checks)
- `node test/hud.mjs` (iPhone landscape touch: every button reachable; T93: one glass at rest, visible disc smaller than the touch area, label inside the disc, colour only under the finger, timer only in a car; 50 checks before T93, 4 added and not run yet) and `icones.test.ts` in vitest (T93: icon set and fallback, every icon named in the page or by an action exists, no emoji in a button, timer hidden on foot) …
- `node test/accueil.mjs` (T35 start screen: JOUER solo without WebSocket, SE CONNECTER with typed pseudo, refusals, no-server message and solo fallback, layout from 568 × 320 to 932 × 430, 26 checks)
- `test/b1820.test.mjs` (B1820, no browser): the five points above and the selection kept when copying fails.
- `test/t1410.test.mjs` (T1410, no browser): PSEUDO page hidden without a server, name change, copy accepted and refused, « J'ai un code » (the codes themselves: `reseau/classement.md`)
- `interface-t110.test.ts` in vitest: the tag line's height in a car against SORTIR, the driving hint shown once
- Also: `t44` (varied strikes), `calin`, and in vitest `actions.test.ts` on `arene.ts`, `jeu-domaines.test.ts`, `coups`, `hug`, `kick`, `emote`, `names`, `balloon`, `serveur.test.ts` (T131: which pages enable SE CONNECTER, no socket opened elsewhere, HTML disabled at load).
- `icones.test.ts` (T93: touch sizes, no emoji in a button).

History, measurements and replaced versions: `histoire/interface.md` (search it, do not read it whole).
