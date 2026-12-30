# Characters, the common part: ranks and posts, common step, state, adding one, shared tools, posts in a zone (`shared/comportements/caracteres/`: `postes.ts`, `pas.ts`, `etat.ts`, `registre.ts`, `places.ts`, `detour.ts`, `velo.ts`, `assis.ts`, `pigeons.ts`; `client/src/jeu/caracteres-pas.ts`)

A few named people with a conduct of their own (offended waiter, lost tourist, taxi driver, two boules players, valet, concierge, lady on the bench, bouquiniste, chair attendant, angry cyclist, whistling officer, influencer, pigeon lady). Design sheet: `docs/personnages-memorables.md`. What each one does: `conduites.md`. Their look (outfit, gestures, props, bubble, sound): `docs/domaines/personnages.md`, "Look of a character". The drawing side only reads the state.

## Rules in force

- **One rank per character, for the whole game (T932; owner: « Mieux vaut 5 personnages mémorables que 36 un peu bavards »).** `POSTES` (`postes.ts`) is the table of characters, `RANGS` the pedestrian each one plays, by character number: 3, 6, 7, 4, 5, 11, 12 (zone), 9, 15 (zone), 16 (zone), 10, 13, 17 (zone), 14. The ten square characters stand at their post from the first step; nothing changes hands, so nothing appears or disappears on the square. (Before, ten characters shared six places that moved while hidden: 50 arrivals out of 108 found nobody.)
  - **Decision: keep the 36 walkers and give each character a rank**: no walker and no draw call more. **Price accepted:** the square keeps 21 ordinary walkers out of 36 (vendor, 10 square characters, 4 zone ranks), only 3 in the last fluidity mode (`FOULE_REDUITE` = 18 in `finesse.ts`, so that all characters stay drawn), fewer groups, temperaments 5 cowards and 5 fighters, a shorter crêpe queue.
  - To keep the queue manned: a served walker may come back after 30 s (`APRES_CREPE_CD`), the crêpe lasts that long (`HOLD_T` = 30 s; T980: nobody queues or follows the queue with a crêpe in hand, player included), and a head of queue held out of reach of the counter gives up after 8 s (`BLOQUE_TETE`). Detail of the queue: `crepes.md`.
  - Ranks 30 (south quay east) and 26 (crossing zone) were reassigned, else the quay lost its only resident and crossings dropped.
  - Left as is: the four zone ranks stay empty on the square while their zone is closed.
- **Ordinary walkers go round the characters** (`peds.ts`, `AU_LARGE` 1.4 m, only for a walker under no order): two walking together used to push a character 10 to 30 m from his post.
- **The others' draw is unchanged.** `makePeds` places the characters after its random draw. `GOLD` (`comportements.test.ts`) and `TRACES` (`grimpe.test.ts`) were recorded on the first six posts with empty conducts: **moving one of the first six posts changes them.**
- **Common step** (`stepCaracteres`, `pas.ts`, after every other decider): holds or regains the post (side steps when blocked); memory 0 to 3 forgotten after 120 s; 8 s between two lines of one character, the same line not again for 60 s (`REDITE`); a reply to the player's wave, horn or hit on the parked car (`repondre`) only waits for the bubble to end (3 s); one speaker at a time (ordinary pedestrians within 10 m keep their emotes); nothing beyond 30 m (32 to leave).
  - Hug, punch, kick, takedown and cars act as on anyone, through `peds.ts`; the step only notes them for `APRES` (what he does once up, or hugged; the hug also resets memory, step and counter).
  - They neither hit back nor follow: `epingle(i)` keeps them out of goals, queue, friends, phones, spontaneous hugs, brawls and stadium.
- **State read by the drawing** (`Caractere` in `etat.ts`): `qui`, `rang`, `geste` and its age `tg` (numbers in `G`), `phrase` and its age `tp` (`P`, texts in `PHRASES`, -1 silent), `face` (wanted heading; the body turns at `pivot` rad/s at most), `temps` (0 to 3), `pres`, `loin`, `marche`. For the conduct: `e` step (0: calm, where a hug sends back), `te` its age, `n` counter, `allure`.
- **What a conduct may read** (`Entree`): player's position, heading, speed, vehicle (`V_PIED`…), car rank and its impacts, emote and horn since the last step, impacts of the taxi's parked car and whether it is there, camera, his seat (`siege`), bat in hand, `court`, `cycle`, `sol` (roadway, pavement, painted crossing: `sol.ts`), the pigeon flocks (`vols`). Filled in one place, `client/src/jeu/caracteres-pas.ts`. **`caracteres.ts` imports nothing from `decor/`:** half the loop imports it, the whole decor would be built at import and break `garde-boucle.test.ts`; Christmas is plugged in through `noel.actif`.
- **Local to each phone,** like the crowd: another player's emotes are not in `Entree`.
- **Add a character.** A conduct gets `(s, c, p, e, dt, tous)`, `tous` being every walker, for who stands in the way.
  1. One line at the end of `POSTES`: free of statics, cars, doors, lanes (`caracteres-postes.test.ts`). `itinerant`: no post to keep, its conduct runs at any distance and moves it with `va` and `allure`; `lieu`: the post is in a zone (`caracteres-zones.test.ts`). Add his rank at the same index in `RANGS`: **it costs one ordinary walker**, under `FOULE_REDUITE`.
  2. One file `caracteres/<nom>.ts` exporting a `Conduite`: read `e`, call `geste`, `dire`, `cran`, `etape`, `va`, `chezLui`; before acting set `c.face` and wait for `tourne`; **chance only through `alea(c)`; no allocation, no `Math.sin`.**
  3. One line in `CONDUITES` (`registre.ts`), same order.
  4. If he speaks or has his own gestures, numbers at the end of `G`, `P` and `PHRASES`, and `APRES` if his reaction is not the ordinary one.
  5. A test like the waiter's in `caracteres.test.ts`. Nothing else, and no hash to record again.
- **Shared tools,** all optional (unused, a comparison per step). A character has a go of his own, so `PED_ZONES` does not hold him: a bike lane or a crossing outside them is fine.
  - *Bicycle* (`velo.ts`): every step, `rouler(c, p, x, y)` (4.5 m/s on the lane `PISTE`, stops and pivots when the goal is behind), `freiner(c, p)` (sharp stop, about 1.5 m) or `pousser(c, x, y)` (on foot). The drawing reads `c.velo` (`SANS_VELO`, `EN_SELLE`, `POUSSE`), pedals from `p.phase` and `p.amp`. Taken, he is off the saddle.
  - *Sitting* (`caracteres/assis.ts`): `asseoir(c, siege)` / `lever(c)`, the durations of everybody (`siege.ts`). **The simulation keeps him standing in front of the seat,** so every contact acts as on a walker; only the drawing puts him back on it from `c.assis` (0 to 1). Sent elsewhere he stands first; taken, he leaves in `DUREE_CHUTE`. The crowd never sits within `RESERVE` (1.2 m) of the bench lady's post (`comportements/assis.ts`: an ambient person sat inside her).
  - *Flocks* (`shared/pigeons.ts`, local to each phone): `Flock.envols` counts take-offs, `par`, `px`, `py` say who caused the last one; `suivre(f, 30)` makes it follow the player (6 m/s at most, 1.5 m short, scared by nothing, home when time is up or beyond 30 m).
- **A post in a zone (T856c, `lieu`).**
  - He exists only while the zone is open. Before that his rank is `absent` (`peds.ts`: not simulated, parked at `AILLEURS`, not `shown`). Only zone characters go through `places.ts`.
  - He appears like the zone's passers: off screen, at once, over 20 m from the player (`DOS`); in view, only over 45 m from the camera (`LOIN_VUE`), rising out of the ground in 1.2 s (`Caractere.paru`). Closer and in view he waits. **At the very step the zone opens** he appears with the decor, already standing, however close (only not within 2 m of the player, `SUR_LUI`): the whole zone pops at that step, and it can open at its door (T980: the 20 m rule left the bench empty). After a cut (`noteCoupe`: travel, resumed game, back from Christmas) all places are redone at once.
  - He never holds a zone open (`deZone`, `zones-mobiles.ts`): when it closes he gives his place back at once. Pushed onto the square meanwhile, he waits there and leaves only when nobody can see him.
  - Coming back: `detour.ts` finds the way around fixed scenery, standing props and the edges of the play area (0.5 m cells, tested only when reached, window of 12 m around the trip, 80 m at most). **Searched when he sets off and when stopped for 1 s, never each step.** Moving things are not in it: side steps. If nothing passes, he reappears at his post only when both ends are hidden.
  - `fouleDort` does not concern him: it stops the concert and the ambient crowd only; pedestrians are always stepped.
  - `lieu` is the name of the zone that **contains** the post (`dansAire`), not the nearest one: the quay in front of the Grande Galerie is `galerie`, not `quai`.
- **The waiter's table and chair** (`TABLE`, `CHAISE`, solid) stand to his left when he faces the square, so he serves in profile and the cup is seen.

## Limits

- Characters do not climb or follow `hauteurPlateau` (no raised post).
- A character without a look of his own looks like a walker, but his lines show in the bubble.
- Multiplayer: another player's hug disarms a character, while their wave and horn are ignored; the tourist's next place is chosen by the local camera, so two phones may not see him at the same place.
- `detour.ts`: 1.2 ms on a build machine around the chairs of the Tuileries, 5.7 ms at worst (walled in).

## Files

- `shared/comportements/caracteres/` (T856a, "Caractères" above): `postes.ts` (who, where, each character's rank), `places.ts` (zone characters: who appears, when), `detour.ts` (way back in a zone), `etat.ts` (state, inputs, tools), `textes.ts` (gestures and lines), `pas.ts` (common step), `registre.ts` (conducts), `serveur.ts`, `touriste.ts`, `taxi.ts`, `boulistes.ts`, `voiturier.ts` (`touriste` T857a, `boulistes` T859a). Checks: `caracteres*.test.ts` (`caracteres-arrivees.test.ts`, T932: from a real start, walking to every post in six orders finds nobody missing), `caractere-taxi.test.ts`, `caractere-voiturier.test.ts`, `caractere-touriste.test.ts`, `caractere-boulistes.test.ts`, `caracteres-boutons.test.ts` (T856e: the real 👋 wheel and horn button reach `Entree`). Glue: `client/src/jeu/caracteres.ts` and `caracteres-pas.ts`. Tools of T865: `velo.ts`, `assis.ts`, `sol.ts`, `dame.ts`; one file per character.
- Also named in the rules above: `client/src/jeu/allures.ts`.

## Checks

One line per test; what each proves in full: `histoire/caracteres.md`, "Checks".

- vitest `caracteres-socle.test.ts` (T865: bicycle on the painted lane, sitting on the real bench of the Champs package, following flock and culprit, ground under the player).
- vitest `caracteres.test.ts` (T856a: common rules, every beat of the waiter, back turned at 1.5 and 6.2 m/s, hug, punch, takedown, car at four moments), `caracteres-places.test.ts` (fourteen trial characters: at most six held, no jump in sight, memory kept, pair, moving one, open and closed zone), `caracteres-postes.test.ts` (posts free, others' draw unchanged), `caracteres-zones.test.ts` (T856c, on the real packs) … Also: `caracteres-jeu.test.ts`.

History, measurements and replaced versions: `histoire/caracteres.md` (search it, do not read it whole).
