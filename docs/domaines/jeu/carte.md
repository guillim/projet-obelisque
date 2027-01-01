# Game: city map, secret teleport, solo resume (`jeu/carte*.ts`, `jeu/teleport*.ts`, `jeu/lieu-memoire.ts`, `jeu/souvenir.ts`, `jeu/attente-lieu.ts`)

The full-screen map, the long-press jump from it, and the place solo starts from. Zone engine, loading and closing: `zones.md`, `docs/lieux/moteur.md`. Loading waits and the report: `performance.md`. Reload card and versions: `livraison.md`.

## Rules in force

**Map (T471, T533; owner, 26 Dec: « pour pouvoir s'y retrouver »)**

- `#plan` (48 px, right of `#emote`, on foot and in a car; key M) opens a full-screen map over the running game; the same icon or the cross closes it. No button in other worlds, the passage or on fairground rides, and an open map closes at the next frame (`body.ailleurs`, set by `changerMonde`; `passage`; `manege`).
- **What it shows:** the places in colour under one ink outline with their French names; Paris in grey (limit, Seine and canals, avenues, parks, blocks around the places), a few grey landmarks; my arrow, the other players with colour and name; landmarks: concert, crêpe truck, loops, funfair. North is up (`versNord` turns the game frame by `ROT_DEG`, `versAngle` the heading).
- **Five activities, « ? » until found (T1289, owner; keeps the entrances on the map, owner, 28 Dec):** « Concorde Playa », « Concorde on Ice », « Grand Prix » and the pigeon game (T1323, rue de Maubeuge) at their cabin doors (`ENTREES`) and « Base jump » at the foot of the Arc's climb (a `parachute` entry in the Étoile place's `carte.reperes`, so the map code names no zone and the mark exists only where that place is open). Not found: an ink circle with « ? », no name, no colour, the same for the four (`nomsCarte`); it takes no room for text and moves no other badge or name. Found: own sign, colour (`TEINTES`) and name, always written, on this phone for good; an open map redraws at once. **Never anything else of the secret:** the mosaic, the cube, the Butte's skis, what is in the other worlds (`carte.test.ts`).
- **Found = entered once** (`jeu/activites.ts`): the world change (`changerMonde`, any path) for the cabins, the first climb start (`prendre`, `arc-vue.ts`) for the Arc. Kept in `localStorage` `obelisque.activites`, nothing sent; `#test` and `?bench` neither read nor write; blocked storage: the session's memory. **Players from before:** deduced once from what the phone already keeps (Arc: wall help read or Arc record; on Ice: a winter time, speed skating included, kept or waiting to be sent; Grand Prix: only a time still waiting to be sent, on this track or an earlier one, it has no local record; Playa: no trace). The others see « ? » until their next visit.
- **It grows by itself:** areas come from `ZONES`, names and landmarks from `catalogue.carte` of the place's file (`docs/lieux/fiche.md`), required by `lieu.py` and by the type. **The code of the map names no zone.** Online, a zone above the server's level stays grey. Without rerunning `tools/map/carte.py` a place outside the present surroundings has no grey blocks, only avenues.
- **Two scales:** TOUT PARIS / LES LIEUX flies between them (0.48 s; at once with reduced motion), one finger pans, two pinch (up to 2.4 px per metre); a street in several places is written once at city scale (T652). Turning the phone keeps the centre and scale chosen by finger, else reframes (`vue` is the very object `pres` or `tout` until a finger lands).
- **Opening view (T694, `ouvrir`):** the whole plan when every name fits; otherwise closer and closer, centred on me and stopped at the plan's edges, until every name whose point is on screen fits. Only names of the opening screen are kept inside it and off the buttons (`champLibre`). Computed at opening and on rotation only. A place without a street (T1241, `sansRue`) stays out of this frame (`aCadrer`), alone in it when I am there.
- **Names (`placer`):** the side that hides the fewest places, never two names touching; the side is kept with a margin (8 px to change, T825) so nothing flips while pinching. A name with no free side goes to the end of a line (T693, T669); a landmark always keeps its badge (beside its point at the end of a line, 16 directions, at worst without its name); a name erased by a badge is placed after the badges (T788; `e` in `Choix`). Far out (`serrer`) the names stand in two columns with lines and there are no badges. Players near me are moved to the edge of my arrow (`ecarter`).
- **Touches:** the map lies above the joystick and look zones, which receive nothing; a thumb already on the joystick keeps it and frees it when lifted; closing forgets the fingers on the map.
- **Cost:** closed, nothing runs (no frame asked, `display:none`, canvas of 1 px). Open, the 2D canvas (2 px per point at most) is repainted only when the view changes or someone has moved 4 px; arrow and players are elements moved by `transform`. No WebGL object. Data 12.5 kB in the page.
- **Data and credit:** city limit, Luxembourg and Jardin des Plantes from OpenStreetMap; streets, water, parks and blocks from the City of Paris (ODbL); credit written on the map and in `README.md`. Raw downloads stay in `tools/map/data/` (ignored).

**Secret teleport (T721, owner, 28 Dec; overturns T471's "no teleport")**

- **One exception, not a secret (T1400, owner, 1 Jan 2027):** « Parc des Princes » (`PARC`, `carte-plan.ts`), at its true place, always shown and named, also in TOUT PARIS; a plain tap (`ToucherBref`) opens the confirmation card, and the jump leads to the match (`match.md`). Elsewhere a tap still does nothing.
- **Secret: no hint, label or help text anywhere.** Map open, one finger still 0.55 s (9 px); a second finger, a slide, a lift or a cancelled pointer aborts; pan and pinch unchanged; same with the mouse.
- **Target:** any open place or the square; a point off the boxes is brought in within 20 px of the finger (16 to 150 m); grey city or a place closed online: nothing. A pin, then « S'y téléporter ? » ANNULER / ALLER on the side away from the finger. A press on an activity badge or its name goes in front of that door (for the Arc: foot of the climb, facing the wall, ESCALADER offered), ENTRER offered; not found, the box says « ? », never the name.
- **Going:** black screen; if the destination's zones are not all open (or a jump over 150 m onto the square) every zone closes first (`allerZones` in `jeu/zones.ts`, engine fed with the target), then `chargerZonesDe`; arrival on free ground (`placeLibre`), heading with the most room. Car, scooter, ride or seat are left first; arrival on foot. Under black: controls locked, sheltered (`abri`).
- **Refused** (`motifRefus`, first true state wins, checked at the press and again at ALLER): hit, fall, takedown, gesture, lull, hug, balloon, climb, loop, roll, jump, passage, funfair, boarding a car.
- **Fairness:** a successful jump cancels the lap and the coin run in progress; friends are dropped where they are; witnesses calm down.
- **Sharpness and retry (T753):** a jump loads under the black screen even at minimum sharpness (`saut` in `jeu/zones.ts`); `?zones=0`, a server without the place and the bench still forbid; a zone in failure is asked again at once (`oublierEchecs`). After 0.8 s of black, « Chargement du lieu… ».
- **Slow networks (T754, T755; `patience`, `jeu/attente-lieu.ts`):** a jump waits as long as something arrives: 15 s without a byte or a state change, 90 s in all, only time with the page visible; received Ko show. A cut connection asks the pack again after 1, 2, then every 4 s within the same budget; never offline, never for a 403/404/410 or an unreadable pack. Page hidden: nothing is asked, errors do not count. The resume at start and the neighbour zone keep the 15 s.
- **A failure shown to the player says why (owner, 29 Dec; every new message too; `jeu/teleport-panne.ts`):** « Téléportation impossible : » and the reason (no connection, network silent or too weak, phone too slow, place not found, new version of the game, server without the place, no room to arrive, technical error in 40 characters), shown 5 s; the technical reason goes in the copied report (`noterSaut`). Pack gone or new version: T752's card opens with the reason (event `obelisque-recharger`), nothing reloads without RECHARGER; a 404 with the published version equal to the page's opens no card.
- **Failure:** the starting zone is reopened and the player stays there; if even that fails, the usual start (« Retour au départ. »), never an unloaded zone. A failed jump from a car leaves you on foot beside it.
- **Online: no server change.** The relay ignores the jump four times and takes it at the fifth state (`relais.test.mjs`); other phones snap (over 12 m nothing is interpolated, `net.ts`).

**Solo resumes where it stopped (T481, owner, 26 Dec)**

- **Only the place is kept** (position and heading, `localStorage` `obelisque.lieu`, nothing sent). `#test` and `?bench` neither read nor write. Only solo places the player there and writes (every 3 s of play, on `pagehide` or background; nothing before JOUER); online the start is the usual one, but the remembered zone is still loaded behind the loading screen (the choice is not known yet). Blocked storage: usual start.
- **The player comes back on foot:** the ground position is cleared to the nearest point 0.42 m from every solid and car, inside the square or an open zone, within 16 m; none: usual start. **Free means far from every solid, not "not pushed"** (overlapping boxes give the push a fixed point inside them). In the passage and other worlds nothing is noted.
- **Zone:** behind the loading screen, after calibration (`chargerZonesDe`, `viserZones`, unit `lieu`), the place's zone loads first, then its parent if its gate is in sight; slices of 50 ms (4 ms in play), 15 s at most, the wait announced (T531). JOUER then reads "seul, là où tu étais". Zone not available (`?zones=0`, `file:`, minimum sharpness, failure): usual start, and the memory is replaced only once the player has gone more than 30 m from it.

## Limits

- Map: the river stops at the city limit; a player's name can cover a place's name; one name may miss under 340 px of height; tout Paris has no badges (a press there picks ground only).
- Teleport: for a zone not yet loaded the pin is the point brought into its boxes, its solids only known once loaded; other phones' snap was read in the code, never seen between two phones.
- Resume: what was open or happening is not kept (cars, coins, time of day).
- Never on an iPhone (long press, rotation, storage).

## Files

- teleport (T721): `jeu/teleport.ts` (page, sequence host; hook `__game.saut`), `jeu/teleport-plan.ts` (pure: press, target, arrival, refusals, sequence), `jeu/teleport-panne.ts` (pure: why it failed, in words), `allerZones` in `jeu/zones.ts`
- resume (T481): `jeu/lieu-memoire.ts` (pure: encoding, free point, when to write), `jeu/souvenir.ts` (storage, start)
- `jeu/activites.ts` (T1289: which activities were found, storage, deductions)
- `jeu/carte.ts` (T471: city map, drawing and touches), `jeu/carte-plan.ts` (same: places, names, views, no DOM), `jeu/carte-data.ts` (generated grey background), `jeu/actions/carte.ts` (key M, hooks `carte`, `basculerCarte`)

## Checks

One line per test; what each proves in full: `histoire/carte.md`, "Checks".

- `teleport.test.ts` in vitest (T721: long press against slide, pinch and lift; snap onto free ground; grey city and closed place; each door within ENTRER's reach; failed or broken load; refused states and their reason; cancelled lap), `teleport-panne.test.mjs` (each failure and its words), `teleport-zones.test.mjs` (T753: real zone engine, jump at minimum sharpness, retry at once, server without the place; T754) … Also: `relais.test.mjs`.
- `zones-chaine.test.mjs`, block « reprise au dernier lieu » (T481: `preparerLieu` and `reprendreLieu` on the test chain, order child then parent, next door nearby, parent out of sight, damaged pack, walking afterwards)
- `souvenir.test.ts` in vitest (T481: damaged values, obstacles, car, map edge, closed zone, Tuileries basins with the real pack, spaced writes, other worlds, fallback)
- `activites.test.ts` (T1289: nameless « ? », each discovery alone, Étoile closed, other badges unmoved at five sizes, the press, damaged and blocked storage, deductions; T1292: waiting times read from the queue `envois.ts` writes); the climb start in `arc-vue.test.ts`
- `carte.test.ts` (T471 and after: streets against the City's blocks, names at five screen sizes, a place added to the catalogue, nothing secret, sides stable, badges clear of my arrow, columns, near players, turned screen, reduced motion, fingers, closed map asks no frame).

History, measurements and replaced versions: `histoire/carte.md` (search it, do not read it whole).
