# Game: loop, layers and the action registry (`main.ts`, `graine.ts`, `jeu/etat.ts`, `jeu/monde.ts`, `jeu/actions.ts`, `jeu/actions/`, `jeu/pas.ts`, `jeu/rendu.ts`, `jeu/boucle.ts`, `jeu/crochets.ts`)

How `client/src/jeu/` is organised, how to add a player action, what every step and frame must respect. Also the map of the `jeu/` files whose rules live in another domain (zones, crowd, cars, network, performance). Buttons' look: `docs/domaines/jeu/interface.md`.

## Rules in force

- **`main.ts` is an entry point only** (imports `graine`, then `jeu/crochets`). `jeu/` is the former `main.ts` split by domain (T59a) without changing behaviour: same pixels, same simulation for the same seed.
- **`jeu/` is layered and imports only go down (T59e; `client/test/jeu-domaines.test.ts`):** `etat` (per-step shared values: clock, shake, camera heading, what is in reach) < `monde` < the `actions` registry < the domains (`voiture`, `calins`, `coups`, `plaquage`, `pnj`, `emoticones`, `reseau`, `foule`, which call each other) < `actions/*` < `pas` < `rendu`, `hud` < `boucle` < `accueil` < `crochets`. So `monde` evaluates first and Three.js objects are created in the old order. A shared `let` written from another module goes through a `set…` setter. `jeu/gp-etat.ts` (`enGp`) and `jeu/icones.ts` import nothing; `jeu/partage.ts` (T510) is how the Christmas world and the rest talk without importing each other.
- **Adding a player action (T59e):** one file in `client/src/jeu/actions/` calling `action({ boutons, touches, fait, pas, pose, hud, crochets })` from `jeu/actions.ts`, plus one `import` line in `jeu/actions/index.ts` (key-reading order); the gesture itself stays in its domain module, actor-agnostic. The registry creates a button declared with `cree` (`texte`, `icone` a name of `jeu/icones.ts` or an SVG path on a 24 grid, `couleur`, aria label, CSS; default ring and common gold otherwise; inserted before `#joy`), wires it (`pointerdown` with `preventDefault`, or `click`), reads key codes (`KeyboardEvent.code`) on the rising edge at the end of each step in registration order, runs `pas` every simulation step (before the keys, no allocation), lets `pose` adjust my character's pose request each frame, calls `hud` with the HUD refresh and merges `crochets` into `window.__game` (**a hook name declared twice throws at load**). The seven first actions keep their hand-laid buttons in `index.html`; a button neither declared with `cree` nor in the page logs a clear error and is skipped.
- **Only my own character goes through `pose`:** giving the gesture to pedestrians or other players (same rules for everyone) goes through their domain code; the drawing of a new gesture is a pose layer in `personnages/` (one file plus one line in its registry). Climbing has no button and is wired in `jeu/pas.ts`.
- **Other uses of the MONTER button (T64a, T64e): no new button and no new key.** A place that borrows MONTER registers a use in `jeu/voiture.ts` (`ajouterUsageMonter({ pret, prend, libelle, aria })`); the first use that is ready gives the button its label (`actions/voiture.ts`), the first whose `prend` answers true takes the press before the car. ENTRER wins over a car within reach; a car within reach wins over REGARDER. Taking a car and the passage exclude each other (`enEntree`; `stepPassage` ends it in any mode but foot). The button's icon follows what is in reach (T564, `bouton-monter.test.ts`).
- **Gesture lock (T64a; `verrou` and `abri` in `jeu/etat.ts`):** while a sequence drives my body (the passage, 10.5 s by the step table of `shared/passage.ts`), `verrou` is set: the registry fires nothing, from buttons or keys, and the action buttons hide (`body.passage`). A hit, a fall, a takedown or a balloon before the threshold cancels the sequence and frees the lock; past it nothing reaches the player (`abri`, **read by every receiver**: punch, kick, takedown, hug, car hit, explosion). The funfair, the sleigh and the teleport use the same (`setAbri`, `setVerrou`, `setAilleurs`).
- **Poses are reused (T201, B421; `posee(i)` in `jeu/poses.ts`):** one `Pose` object per person slot, emptied at each call, filled field by field and given at once to `people.pose`: nothing may keep it, or one of its values, to the next frame. A new field of `Pose` is added to the list of `poses.ts` (tsc refuses otherwise). Loops over the other players in `pas.ts` and `renderRemotes` run on an index or a `forEach` with a fixed function: no iterator, closure or literal per player (`alloc-joueurs.test.ts`).
- **No `Math.hypot` in the game loop (T186, B411):** it may allocate an array per call. `jeu/` uses `hypot` of `shared/maths.ts`, like `shared/` (`hypot.test.ts`).
- **Anything new that moves the player by more than 6 m in one step during a race must call `sauter`** (T706; `jeu/records.ts`, `jeu/envois.ts`: each event records its trace in `pas.ts` and `stade.ts`; rules in `docs/domaines/reseau/classement.md`). The best car lap is kept in `obelisque.tour` (read in `monde.ts`, written in `pas.ts`).
- **`surMesJambes` (T744, `jeu/jambes.ts`)** is true only while my own legs move me: no car, ride, balloon, fairground ride, sleigh or fall.
- **Fixed random on test pages (B219; `graine.ts`):** `Math.random` is fixed on `#test` pages, `?graine=N` picks another sequence; the real game is untouched except under `?bench` (so the player's body and colour are fixed there too); a test that already replaced `Math.random` keeps its own.
- **Test hooks:** `jeu/crochets.ts` holds `window.__game`, one key per line, plus each action's hooks, and the start-up; `jeu/remise.ts` (`__game.remise()`, T63) resets between scenes of the warm-browser check.
- **New objects are in the scene at load** and the frame loop allocates nothing (`performance.md`: warm-up, calibration, perf guard in `jeu/boucle.ts`).
- **In the game besides the actions:** a small concert, a crêpe truck with vendor and queue, lap timer (`comportements.md`, `voitures.md`; start line redrawn in T159, `decor.md`; `START_LINE`, `shared/lap.ts`).

## Limits

- The server does not know the gesture lock: another phone may show its own gesture landing on a sheltered player.
- No recorded digest reads `jeu/`: the last bit of `hypot` may differ from `Math.hypot`.
- Many files below belong to this folder but take their rules elsewhere: read the domain named on their line before touching them.

## Files

- `client/src/jeu/emus.ts` (T401: who was just hugged or had an emote bubble, so starts no scuffle).
- `client/src/jeu/rixe.ts` (T401: rare scuffles between passers-by, never on a player; rules in `comportements.md`).
- `client/src/jeu/temoins.ts` (T316: witnesses of a blow keep their distance; rules in `comportements.md`).
- `client/src/jeu/reactions.ts` (T1227: visible reactions of passers-by to the player; rules in `comportements.md`).
- `client/src/jeu/reactions-entre.ts` (T1229: reactions between passers-by; rules in `comportements.md`).
- `client/src/jeu/reactions-foule.ts` (T1228 : les réactions des foules ; règles dans `comportements/reactions.md`).
- `jeu/garees.ts`, `jeu/sorties.ts` (T300: taking a parked car; rules in `voitures.md`)
- `main.ts` (entry point only: imports `graine`, then `jeu/crochets`)
- `graine.ts` (B219: fixed `Math.random` on `#test` pages, `?graine=N` picks another sequence; the real game is untouched except under `?bench` (measurement bench, same fixed sequence, so the player's body and colour are fixed too), and a test that already replaced `Math.random` keeps its own)
- `jeu/` (T59a: the former `main.ts` split by domain; T59e: layered, imports only go down, see "Adding a player action" above; a shared `let` written from another module goes through a `set…` setter): `jeu/etat.ts` (per-step shared values: clock, `started`, shake, camera heading and foot yaw, `near…` reach)
- `jeu/monde.ts` (renderer, camera, cars, people, pedestrians, crowd and the displayed counts, balloons, me)
- `jeu/comptage.ts` (T970 : compteur anonyme, règles dans `docs/domaines/reseau/classement.md` ; une ligne d'information `.mention` sous les boutons de l'accueil).
- `jeu/records.ts`, `jeu/envois.ts`, `jeu/fiche-pseudo.ts` (T706: absolute records and the pseudo card, rules in `docs/domaines/reseau/classement.md`; each event records its trace in `pas.ts` and `stade.ts`, so **anything new that moves the player by more than 6 m in one step during a race must call `sauter`**; the best car lap is kept in `obelisque.tour`, read in `monde.ts`, written in `pas.ts`)
- `jeu/actions.ts` (registry of player actions; T93: puts the icons in the page's buttons, pressed state)
- `jeu/actions/` (one file per player action: `voiture`, `poing`, `plaquage`, `pied`, `ballon`, `calin`, `emote`, and the test hooks of `passage` and `mosaique`; `index.ts` lists them in key-reading order)
- `jeu/voiture.ts` (foot/car modes, entering and leaving cars, other uses of the MONTER button)
- `jeu/zones.ts` (T190: the game side of the zones beyond the square: what forbids loading and what forces closing, the report line; rules in `zones.md`), `jeu/jambes.ts` (T744: `surMesJambes`, true only while my own legs move me: no car, ride, balloon, fairground ride, sleigh or fall)
- `jeu/zones-mobiles.ts` (T195: what is movable in an open zone besides my player, so that a zone never closes under a car, a pedestrian or another player; solo recall of a free car left there; rules in `zones.md`)
- `jeu/vie-zones.ts` (T270: passers-by of the open zone on the ambient crowd's reserve places, their appearance out of view, its parked cars on the fleet's reserve places; rules in `zones.md`)
- `jeu/place-loin.ts` (T193: seen from a zone, the square's small furniture in instances goes by distance; rule in `zones.md`, figures in `docs/lieux/moteur.md`)
- `jeu/caracteres.ts` (T856a: state of the named characters, my emote, horn and image cuts noted for them, `silence`, `sortie`, `deZone`) and `jeu/caracteres-pas.ts` (fills their `Entree`, runs their step after `stepNpcs`): `comportements.md`, "Caractères"
- `client/src/jeu/allures.ts` (T856b): at each frame, outfit, props, bubble and sound of the named characters, from `Caractere.rang`; recipe in `docs/domaines/personnages/caracteres.md`.
- `client/src/jeu/velo-caractere.ts` (T866b): the angry cyclist's bike, drawn with the park rides' mesh: ridden, stopped foot down, pushed, left on its stand when he is hit or hugged.
- `jeu/foire.ts`, `jeu/actions/foire.ts`, `audio-foire.ts` (funfair of the Tuileries: boarding by the MONTER button, ride camera, sounds; rules in `zones.md`)
- `jeu/horloge.ts` (T1249: `heureCommune`, the shared time of the trains and of the cable cars and carousel of `butte`)
- `jeu/train.ts`, `jeu/actions/train.ts`, `audio-train.ts` (walk-in commuter train on track 2 of `lazare`: automatic boarding on foot without a button, sliding doors, top-center departure countdown HUD, WebAudio door chimes and ambience)
- `jeu/telephone.ts` (T125: which pedestrians look at their phone this frame, and what `crepes.ts` draws in each hand; hook `__game.tels`) Checked by `telephone-jeu.test.ts` (`personnages.md`).
- `jeu/reseau.ts` (remote players sampled, remote-held cars, `simulated`)
- `jeu/rang-joueurs.ts` (T180: with many players, detailed bodies and name labels go to the nearest) and `jeu/etiquette.ts` (T211: the name label, made when first shown, freed on leave)
- `jeu/foule.ts` (concert and ambient crowd pushing, spectator promotion)
- `jeu/foule-memoire.ts` (T315: temperament and memory of the crowd, group reaction, reserve slot priority; rules in `comportements.md`)
- `jeu/flaner.ts` (T412: a sitter leaves, a passer-by walks to a free seat; rules in `comportements.md`)
- `jeu/rasseoir.ts` (T352: a person back in the crowd goes back to a seat; rules in `comportements.md`)
- `jeu/explosions.ts` (car-to-car crashes, obstacles, bat hits, see `voitures.md`)
- `jeu/looping.ts` (the loop, see `voitures.md`), `jeu/actions/frein.ts` (handbrake button, same)
- `jeu/batte.ts` (baseball bat on cars, see `voitures.md`); its button takes the balloon button's place and hides when a balloon is within reach
- `jeu/pas.ts` (simulation step, network send)
- `jeu/poses.ts` (T201: the reused pose object of each person slot)
- `jeu/contacts.ts` (T98: free car against AI car, car against someone lying down; rules in `voitures.md`)
- `jeu/rendu.ts` (frame render, camera, hearts, remote players, field of view, shake decay)
- `jeu/boucle.ts` (perf guard, frame loop, warm-up, calibration, `begin`), `jeu/chargement.ts`, `jeu/avancement.ts`, `jeu/ecran-charge.ts` (the loading before the start screen, T444: `performance.md`)
- `jeu/rapport.ts` (T60: iPhone report opened by five quick taps on `#rapportZone` (invisible, top left) or the start title; in solo the game waits behind it; rules in `performance.md`)
- `jeu/attente-lieu.ts` (T531: which zones the remembered place reopens and how long that takes, pure; rules in `performance.md`)
- `jeu/rapport-lignes.ts` (T472: loading lines of that report and its 4,000-character bound, pure)
- `jeu/banc.ts` and `jeu/banc-parcours.ts` (T60: guided measurement bench, `?bench` or from the report; rules in `performance.md`; it imposes its camera through `imposerVue` of `jeu/rendu.ts`)
- `jeu/mouvements.ts` (T1471: trial sequence of captured movements, `?mouvements`; rules in `personnages/marche.md`)
- `jeu/ecran-charge.ts` (T458: loading screen; a new action worth a tip goes in the `astuce` line of `client/index.html`; rules in `performance.md`)
- `jeu/remise.ts` (T63: `__game.remise()`, reset between the scenes of the warm-browser check)
- `jeu/crochets.ts` (`window.__game` test hooks, one key per line, plus each action's hooks, and start-up)
- `jeu/presence.ts` (T1435: a real gesture says « ici » to the relay while a mode freezes the announced position; rules in `reseau/relais.md`)

## Checks

One line per test; what each proves in full: `histoire/boucle.md`, "Checks".

- Also: `t44` (varied strikes), `calin`, and in vitest `actions.test.ts` on `arene.ts`, `jeu-domaines.test.ts`, `coups`, `hug`, `kick`, `emote`, `names`, `balloon`, `serveur.test.ts` (T131: which pages enable SE CONNECTER, no socket opened elsewhere, HTML disabled at load).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `npc`, `ami`, `concert`, `densite`, `crepes` (gestures on pedestrians and spectators), `t5` (hug and fall poses), `voitures` (MONTER), `mouvement` (speed field of view, impact shake), `t160-camera.test.ts` (T160), `ouvertures`, `demarrage` (every way to start), `multi`.
- `jeu-domaines.test.ts` (imports only go down), `alloc-joueurs.test.ts` (no allocation per player), `hypot.test.ts` (no `Math.hypot` in `jeu/`).

History, measurements and replaced versions: `histoire/boucle.md` (search it, do not read it whole).
