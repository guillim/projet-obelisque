# Domain: the game — loop, actions, interface, worlds

**How to read this domain (T1126).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/jeu/histoire/<topic>.md` holds the trials, measurements and replaced versions, moved as they were: never read whole, searched (`grep -n T756 docs/domaines/jeu/histoire/*.md`). Cars: `voitures.md`. Pedestrians' goals and crowds: `comportements.md`. Drawing of bodies and poses: `personnages.md`. Online: `reseau.md`. Frame cost: `performance.md`. Places: `zones.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes or one that this file does not name. How the split was made: `docs/domaines/METHODE.md`, plan `tools/docs/plan-jeu.txt`.

## What is in the game

On foot the stick alone walks, runs or sprints; the player climbs barriers, bollards, cars, the stage and the night's cube with no button, sits on benches and fountain rims, flies under a heart balloon. Between any two people (player, other player, pedestrian), the same for all: hug, punch with a three-hit combo, kick, ground takedown with a hold, strikes on someone lying down; nine emotes, one a selfie with its own camera. Rides: kick scooters, park rides, every street bike, parked scooters and motorbikes. The Louvre pyramids are walked, driven and jumped. A full-screen city map with a secret long-press teleport; solo resumes where it stopped; ten interface languages. Three secret worlds behind site cabins: a night festival (rainbow cube, techno, elephants, fireworks), a Christmas world (skates, skis, rink, sleigh, biathlon), a Grand Prix (8 single-seaters, DRS, slipstream, online races). Lap timer, 14 coins, sounds of bodies. Start screen with two buttons. Almost none of it was verified on an iPhone: see each topic's "Limits".

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `main.ts`, `graine.ts`, `jeu/etat.ts`, `monde.ts`, `actions.ts`, `actions/index.ts`, `pas.ts`, `rendu.ts`, `boucle.ts`, `crochets.ts`, `poses.ts`, `records.ts`; a new player action or button; layers of `jeu/`; the gesture lock; the map of every other `jeu/` file | `docs/domaines/jeu/boucle.md` |
| `shared/hug.ts`, `punch.ts`, `kick.ts`, `coups.ts`, `takedown.ts`, `chute.ts`, `gisant.ts`, `duo.ts`, `cibles.ts`, `actor.ts`, `jeu/calins.ts`, `coups.ts`, `plaquage.ts`; reach, cooldowns, falls, who can be reached | `docs/domaines/jeu/gestes.md` |
| `shared/escalade.ts`, `jeu/escalade.ts`; climbing, standing on things, jumping down, strikes up there | `docs/domaines/jeu/escalade.md` |
| foot, ride and selfie cameras, `jeu/camera*.ts`, `jeu/selfie.ts`, camera constants of `tuning.ts` | `docs/domaines/jeu/camera.md` |
| `client/index.html`, `input.ts`, `jeu/icones.ts`, `hud.ts`, `accueil.ts`, `emotes.ts`, `shared/emote.ts`, `names.ts`, `lap.ts`; buttons, glass, start screen, zoom guard, records sheets | `docs/domaines/jeu/interface.md` |
| `jeu/textes.ts`, `langue.ts`, `vite-textes.ts`; any text the player reads | `docs/domaines/jeu/langues.md` |
| `jeu/carte-resultat.ts`; the result card at the end of a mini-game | `docs/domaines/jeu/cartes-resultat.md` |
| `jeu/carte*.ts`, `teleport*.ts`, `lieu-memoire.ts`, `attente-lieu.ts`; map, teleport, solo resume | `docs/domaines/jeu/carte.md` |
| `shared/sprint.ts`, `contourne.ts`, `walker.ts`, `siege.ts`, `balloon.ts`, `bousculade.ts`, `jeu/sprint.ts`, `siege.ts`, `balloons.ts`, `bousculade.ts`; pace, bumping into people, basins, seats, heart balloons | `docs/domaines/jeu/a-pied.md` |
| `shared/trottinette.ts`, `montures.ts`, `jeu/trottinette*.ts`, `montures-geo.ts`; anything ridden that is not a car | `docs/domaines/jeu/montures.md` |
| `shared/pentes.ts`, `jeu/relief.ts`, `assiette.ts`; slopes, jumps, the pyramids | `docs/domaines/jeu/pentes.md` |
| `shared/bosses.ts`; the mogul ski descent of the Butte | `docs/domaines/jeu/bosses.md` |
| `shared/arc.ts`, `jeu/arc*.ts`; the climb of the Arc de Triomphe and the BASE jump | `docs/domaines/jeu/arc.md` |
| `shared/levriers.ts`, `jeu/levriers*.ts`, `decor/levrier*.ts`; the greyhound races and bets of the Invalides | `docs/domaines/jeu/levriers.md` |
| `shared/pigeon.ts`, `jeu/pigeon*.ts`, `actions/pigeon.ts`, `pigeon-modele.ts`, `audio-pigeon.ts`; the pigeon of the rue de Maubeuge | `docs/domaines/jeu/pigeon.md` |
| `jeu/neige-butte.ts`, `actions/neige-butte.ts`, `decor/neige-butte*.ts`; the hidden snow of the Butte, the skis | `docs/domaines/jeu/neige-butte.md` |
| `shared/gp*.ts`, `drs.ts`, `jeu/gp*.ts`, `actions/drs.ts`, `decor/gp*.ts`; the race | `docs/domaines/jeu/gp.md` |
| `shared/match*.ts`, `jeu/match-*.ts`, `actions/match.ts`, `match/`, `decor/parc*.ts`, `audio-match.ts`; the football match at the Parc des Princes | `docs/domaines/jeu/match.md`; detailed heads (`match/tetes*.ts`, `match/programmes.ts`): `docs/domaines/jeu/match-tetes.md` too |
| `shared/passage.ts`, `mosaique.ts`, `cube.ts`, `playa.ts`, `festival.ts`, `drones.ts`, `jeu/passage.ts`, `cube.ts`, `elephants.ts`, `techno.ts`; cabins, a new world's entrance, the night | `docs/domaines/jeu/nuit.md` |
| `shared/glisse.ts`, `noel.ts`, `biathlon.ts`, `stade.ts`, `vitesse.ts`, `jeu/noel.ts`, `patinoire.ts`, `traineau.ts`, `biathlon.ts`, `stade.ts`; the Christmas world, the rifle | `docs/domaines/jeu/noel.md` |
| `audio.ts`, `audio-corps.ts`, `guet.ts`, `jeu/sons.ts`; footsteps, falls, murmur | `docs/domaines/jeu/sons.md` |

## Rules in force for the whole domain

- **Same rules for everyone** (`docs/regles/strictes.md`): an action between people is coded once, actor-agnostic, in `shared/`; pedestrians do to the player what he does to them. Nobody is hurt, everybody gets up.
- **The biathlon rifle** is the second exception to "no weapons": the Christmas world's range only, its plates only, never in hand elsewhere and never towards a person. Its scope in the code: `docs/domaines/jeu/noel.md`.
- **Interface texts are translated, French is the source** (ten languages, all in `jeu/textes.ts`, no text in `index.html` outside `data-t`/`data-ta`; `shared/` never reads the browser): `docs/domaines/jeu/langues.md`. Code comments, commits and docs stay French or as they are.
- **A new parallel world is entered through a portable toilet** (owner, 28 Dec, strongly recommended) and shows « RETOUR À PARIS » on the way back: `docs/domaines/jeu/nuit.md`.
- **A new action is one file in `jeu/actions/` plus one line in its index**, the gesture in its domain module; another use of MONTER goes through `ajouterUsageMonter`, no new button or key; imports in `jeu/` only go down: `docs/domaines/jeu/boucle.md`.
- **Every receiver of a gesture reads `abri`; every sequence that drives my body sets `verrou`.** Control always comes back in a bounded time.
- **Nothing allocated per frame or per player:** reused `Pose` (`posee(i)`), `hypot` of `shared/maths.ts` instead of `Math.hypot`, objects in the scene at load (`performance.md`).
- **A move of more than 6 m in one step during a race or a lap calls `sauter`** (records and traces, `reseau.md`).
- **`shared/` stays deterministic**, with no rendering import and no server change slipped in: heights and states ride on existing fields (`fy`, `cz`, `cp`), an older page must still draw something sensible.
- **A failure shown to the player says why** (owner, 29 Dec), and no control is ever locked by a view.
- **No emoji in a button, never `backdrop-filter`, no animation that repaints continuously**; a new round label is measured in the ten languages.
- **Secret things stay secret:** no hint of the passage, the teleport or the other worlds in the start screen, the HUD or `README.md`; only the map shows the activities (the three entrances and the Arc), « ? » without name until found (`jeu/carte.md`).

## Traps (symptom: rule)

- A button dead on iPhone after a double tap: the zoom script cancels `touchend`; an element waiting for `click` other than `button`, `summary`, `a` must be added to it (`interface.md`).
- A body stuck in a fountain or thrown across it: a caller that moves a body passes its previous position to `collideStatics`; `pousserHors` is for probing only (`a-pied.md`).
- A hook name declared twice throws at load; a test page whose random differs: `graine.ts` (`boucle.md`).
- A gesture lands on someone inside a cabin sequence or under the teleport's black: the receiver forgot `abri` (`boucle.md`).
- A Grand Prix mesh vanishes deep in a zone: it lacks `userData.mobile` (`gp.md`); the cabin's door stays shut: a test for "on the square" came back before ENTRER (`gp.md`).
- A sitter's contact shadow floats: height is `lift`, never `floor` (`a-pied.md`).
- Arabic numbers or names in the wrong order: values built outside `t()` need `bloc()` (`langues.md`).
- A selfie or a climb at the cube behaves unlike elsewhere: the `cube` family has its own approach rule (`nuit.md`, `escalade.md`).

## Known limits

- Nearly everything here was only seen in an emulated or software-rendered browser: no gesture, camera, ride, world, sound or language was verified on a real iPhone, and nobody has listened to the sounds and musics.
- Online: the server knows neither the gesture lock nor where rides were left; other worlds are local to each phone; an online race was never run between two real phones.
- No bad-word filter on pseudos: to decide before any public server.
- Rules replaced by later ones are only in the history files (for instance T160's foot framing, the SPRINT button, "no teleport", « PARTEZ », the square's small biathlon, generated names).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/jeu/*.md`); `node test/docs.mjs` reads them all. The files of `client/src/jeu/` whose rules belong to another domain are listed with that domain's name in `docs/domaines/jeu/boucle.md`. The police of the Butte (`police.ts`, `police-chasse.ts`, `police-habits.ts`, `actions/esquiver.ts`) belong to `docs/domaines/comportements/police.md`.

Football match, simulation (T1396; decisions in the topic file of the match): `match.ts` (entry point), `match-types.ts` (contract), `match-effectif.ts` (squads), `match-balle.ts` (ball, goals), `match-trait.ts` (reading strokes), `match-ia.ts` (players, `IA`), `match-regles.ts` (rules, contacts, `REGLES`). Tests: `match.test.ts`, `match-lot1` to `match-lot4`, `alloc-match-pas.test.ts`.

## Checks

Each topic file lists its tests under "Checks". For any change: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`. Browser steps (`hud.mjs`, `emote.mjs`, `passage.mjs`, `mosaique.mjs`, `ballon.mjs`, `noel.mjs`, `parc`, `multi`) only after the owner's yes (`CLAUDE.md` §7); `multi` is recommended for anything between players.
