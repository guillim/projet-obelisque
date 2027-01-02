# L'Assaut des Invalides

> Map, weapons, rounds, bots, rendering and network of the two-team shooting mode. Files: `shared/assaut/`, `client/src/jeu/assaut/`, `client/src/jeu/actions/assaut.ts`, `server/assaut.ts`. Domain: `docs/domaines/jeu.md`.

## Owner's decisions (1 Jan 2027)

- A mini round-based shooting game in a simplified copy of the cour d'honneur of the Invalides, good alone (bots) and online, with very good graphics. Any open question is settled by the usual rules of the genre: first person, two teams, rounds, purchases, a charge to plant or defuse.
- **The only place in the game with real weapons, blood and deaths.** Nothing of it leaves this world: no weapon, blood stain, sound or dead body in Paris or in another world. No dismemberment. The dead are soldiers of the two teams, never pedestrians, never a real person.
- No name, logo, skin, sound, map or interface of an existing game. Weapons carry generic names (fusil d'assaut, carabine…), never a maker or a model. The teams are fictional, without flag, religion, real army or real police.
- The church, the Dôme and the tombs stay closed: a backdrop, never a target or an objective.

## Entrance

Public toilets of the Invalides (T1464, owner; before, rank 0 of the Concorde row), north façade, 14.5 m left of the porch: hosted cabin `ASSAUT` of `TOUTES_CABINES` (`shared/passage.ts`, `rue`), a small gold dome on the door. Rules of `nuit.md`; world `assaut`, `direct`. From the map too: same toilets, in and out. `invalides` stays mounted during the passage (`GEL.ailleurs`, `garderZones`). Closing the page inside resumes at the door (`souvenir.ts`, `abri`).

## A world apart

- Its own `THREE.Scene` and its own first-person camera, with the game's renderer. While inside, the simulation and drawing of Paris are stopped: the whole iPhone budget goes to this scene. Everything is released or hidden on the way out, and Paris resumes exactly where it was.
- Loaded only at the door (during the black screen), never at start.
- Budget, all included (map, 8 soldiers, weapon in hand, effects): **90 calls, 150 000 triangles, 32 MiB of textures, 2 MiB downloaded**. One real-time shadow map at most, none is better (baked light + blob shadow). No allocation per frame, no shader compiled during a round.

## Frame and map

Metres, `x` right, `y` forward (towards the Dôme), `z` up; origin at the centre of the court, on the ground; drawn at `(x, z, -y)`; heading 0 = +x, anticlockwise. Everything solid is an axis-aligned box `{x0,y0,z0,x1,y1,z1}` in `shared/assaut/carte.ts`, which is the **single source**: drawing follows it, never the reverse. Step-up 0.45 m, so a staircase is a row of boxes.

| Zone | Extent | Role |
|---|---|---|
| Forecourt and porch | x −12…12, y −58…−47; passage x −3…3 to y −41, plus one corridor to each side gallery | attackers' spawn |
| Court | x ±26, y ±36 | three lanes between two solid islands |
| Galleries | side x 26…31, north and south y 36…41 deep | arcades every 3.85 m, two crate stacks each |
| Atelier (west island) | x −15…−7, y −22…−2, 4 m | wooden hut walked through: north, south and west doors, window onto mid; thin walls |
| Dépôt (east island) | x 7…14, y −24…0, 3.6 m | two stone masses with a 3 m passage |
| Mid | x ±7 | statue crate off centre (x −3…3.6, y 1…6) leaves one sniper line, x −7…−3 |
| Brèche | wall x 7…8.2, y 7…34, open y 18…22 | connector mid → A |
| Scaffold | deck z 3, x −18…−12, y 7…15, two stairs | watches mid and the way to A, exposed to the west gallery |
| Site **A** | x 10…20, y 19…30 | two cannons, tall double crate, low stone row; entered from the east gallery, the long lane and the Brèche |
| Site **B** | west yard x −31…−13, y 45…69; site x −27…−17, y 52…61 | small deck, crates; entered from the west gallery, the south gallery and the Dôme side |
| East yard | x 13…31, y 45…69 | defenders' way to A, flank for the attackers |
| Church | x ±13, y 41…69 | solid, closed |
| Foot of the Dôme | x ±31, y 70…83 | defenders' spawn; the Dôme rises behind, out of reach |

Measured at 5.2 m/s (T1431): attackers reach A in 13.4–14 s and B in 20.2–20.8 s, defenders A in 10.1–10.7 s and B in 7.1–7.9 s. The sniper line sees up to 78 m; elsewhere 0.47 % of the pairs of walkable points (one every 2 m) see each other over 60 m, 98 m at most. Spawns never see each other.

Layout rule: few big readable masses, no isolated screens; at most 55 pieces of loose cover, each in a cluster with a purpose; between two obstacles, they touch or leave 1.6 m.

## Rules

- 4 against 4, bots fill every empty seat. First to 7 rounds, sides swapped after 6, 6–6 is a draw.
- Round: 10 s of purchase without moving, 1 min 45, charge 40 s, planting 3.2 s, defusing 10 s (5 s with the kit). Attackers win by the explosion or by eliminating; defenders by time, defusal or eliminating. The charge falls with its carrier. A dead player watches a team mate until the next round.
- Money: 800 at the start and after the swap, 16 000 at most; round won 3 250, lost 1 400 then +500 per loss in a row up to 3 400; kill 300 (knife 1 500, shotgun 900, sniper 100), plant 300. Survivors keep their weapons.
- 100 health, armour, helmet. Damage by zone: head ×4, stomach ×1.25, legs ×0.75; falls off with distance; recoil pattern per weapon, spread that grows when moving or jumping; walking slowly makes no noise.
- Weapons: couteau, pistolet, pistolet lourd, pistolet-mitrailleur, fusil à pompe, fusil d'assaut (attackers), carabine (defenders), fusil de précision; grenades: explosive, fumigène, aveuglante. Figures in `shared/assaut/armes.ts` only.
- Team fire does no damage. Three bot levels: facile, normal, difficile. Start and pause panels show the three buttons only, no written label (`aria-label`).

## Partie and bots (T1432)

- Choices made where the rules above are silent: purchases only during the 10 s phase and in one's spawn zone; dropped weapons are picked up by walking over them (into an empty slot only); footsteps are heard above 60 % of the run speed; bodies push each other softly outside the purchase phase.
- `Partie(options, monde?)`: `pas(Map<id, Commande>)`, `etat`, `evenements` (of the last step), `achatPossible`, `prendre(id)`/`rendre(id)` (a human takes a bot's soldier and gives it back), `imposer(id, pos, yaw, pitch, accroupi)` (online position; damage stays the Partie's), `eliminer(id)`, `exporter()`/`importer()` (whole state, late joiners).
- The camera adds `Soldat.reculYaw`/`reculPitch` to the view; `dispersion` is the cone for the crosshair.
- Bots: field of view and reaction time, hearing, memory of the last seen place, aim that overshoots then settles, bursts, cover to reload, team plan per round, rotation on information or on a defender's death, retake, defusal, save when alone against three, grenades at `POINTS`. Figures per level in `bots-cerveau.ts` (`NIVEAUX`). At most one path search per step.
- A bot standing still is quicker on target, defenders more than attackers (factors 0.35 and 0.7, against 1.35 while moving): without it the grouped attack won 70 to 80 % of the rounds.
- Measured, bots only, 30 matches per level: attack wins 55 % (facile), 61 % (normal), 63 % (difficile); time for a bot to kill a still man facing it at 14 m: 5.4, 2.4, 1.1 s. Step cost, 20 matches: 0.016–0.03 ms mean, 1.5–2.4 ms at the 99.9th centile; after warm-up worst 5.9 ms on 20 normal matches (9999th: 2.9 ms), first matches of a cold process up to 100 ms (one run), so the 3 ms worst case is not held.

## Code and network

- `shared/assaut/` is deterministic (1/60 s, seeded random, no rendering import) and holds the whole game: a `Partie` receives one `Commande` per actor and step, and gives a readable state plus a list of events (shot, impact, hit, death, purchase, plant…). Drawing, sound and HUD only read them.
- Alone, the phone runs the `Partie`. Online, the **server** runs the same `Partie` with its bots; each phone moves its own soldier (client-authoritative, as everywhere), sends position, aim and shots, and draws the others with a delay. The server checks cadence, ammunition and line of sight, and alone decides damage, deaths, money and rounds.
- Online level `ASSAUT_PROTO`, announced in `welcome`, apart from `PROTO`: an older server or page stays playable, the mode is then alone with bots.
- Online as built (T1436): « Seul » / « Jouer en ligne · n en ligne » before the match (button only if `welcome.as` >= 1; whatever sets `display` on a button must yield to `[hidden]`, `assaut-style.test.ts`). Rooms of 8 (`SALLES_MAX` 3, the fullest first, the team with fewer humans); the first player sets the bot level. Joining a running round: watch, play from the next one. Leaving, cut or 10 s silent: the bot takes over; empty room destroyed, no clock. Finished match: a new one after 12 s. Humans without a bot are « Joueur n ». A room that throws closes alone.
- Traffic (T1463; Render strips compression): state in binary frames (`shared/assaut/trame.ts`, asked with `entre.b`; else JSON as before). Measured uncompressed by `test/assaut-trafic` (« salle pleine sur dix minutes »: 8 phones, normal bots, 600 s), per phone: 643 B/s in combat (19 MB/h a room), 501 B/s over all phases; JSON 5,782 and 5,356 B/s (167 MB/h). Own 24 h cap, `relais.md`.
- Messages `{t:'as'}` (`shared/assaut/enligne.ts`, every field checked): phone 15/s (pose, epoch, shots with the step it displayed, requests); server 15/s (positions, changed sections, events), one body per room, deltas; a newcomer gets a full frame. The page refuses a frame over 16,384 bytes (`TRAME_AS_MAX`), 256 grenades or smokes, 64 weapons on the ground, 400 events or any inconsistency: the match is lost (link kept) and the next entry asks for JSON. At most 64 weapons on the ground (`ARMES_SOL_MAX`): the oldest goes, never the charge. The server refuses an unreachable pose (speed, height, wall) by raising the epoch; a shot is judged against targets where the shooter saw them, at most 250 ms back (`Partie.compenser`).
- Phone (`jeu/assaut/enligne.ts`): own movement and weapon predicted with the shared rules, own shots shown at once, others about 120 ms behind. Lost link: message, then a new match alone.
- Warm-up: at the first count or join, path grid and a bot match run in slices. Measured on the dev machine, one full room: 0.4 kB/s down (frozen humans) and 1.0 up per phone (uncompressed), server process 6 % of a core, warm-up 1 s with relay ping at worst 64–124 ms (the latter with other tests running).
- End of the match: the common result card (`client/src/jeu/carte-resultat.ts`) with the personal record.

## Files

- `shared/assaut/types.ts`: boxes, `Commande`, `Soldat`, `EtatPartie`, `Evenement`, `InterfacePartie` (class `Partie`: T1432).
- `shared/assaut/carte.ts`: `BOITES` (shell = complement of the free areas), `DEPARTS`, `SITES`, `POSES` (default plant spots), `ACHAT`, `ZONES`/`zoneDe`, `COULOIR_TIREUR`. The ground is the plane z = 0, not a box; `toit` and `facade` boxes above 2.5 m are overhead.
- `shared/assaut/collision.ts`: body (half-width 0.35, 1.8 or 1.3 m), `piloter`, `bouger`, `rayon` (`fines` false: bullets cross thin boxes), `visible`, `chevauche`. Crouching in the air lifts the feet (1.1 m jump).
- `shared/assaut/partie.ts` (`Partie`), `manches.ts` (phases, charge, score), `armement.ts` (purchases, weapons, damage), `armes.ts` (all figures), `tir.ts` (zones, thin boxes, smoke, recoil), `grenades.ts`, `jeu.ts`, `alea.ts`; `bots.ts` with `bots-cerveau`, `bots-plan`, `bots-marche`, `bots-combat`.
- `shared/assaut/chemins.ts`: `navigation()` (0.5 m nodes, stairs and decks, no jumps), `chemin`, `droit`. `points.ts`: `POINTS`.
- `client/src/assaut/acteurs/` and `client/src/assaut/sons.ts`: see "Actors and sounds".

## Client (T1435)

- `jeu/assaut/`: `mode.ts` (scene, fixed 1/60 loop, load behind the black screen: scenery and fog first, then actors, `compileAsync`), `source.ts` (`SourcePartie`; `enligne.ts` replaces the local one), `vue.ts` (first-person camera, death then team mates), `commandes.ts` + `gestes.ts` (floating stick, drag to aim with acceleration, keys by `code`), `visee.ts` (aim assist, off at difficile), `hud.ts`, `radar.ts`, `ecrans.ts` (one panel: before, purchases in four shelves, pause, scores), `pictos.ts` (own SVG silhouettes; the word stays in `aria-label`), `fin.ts`, `conseil.ts`, `reglages.ts`, `style.ts`.
- Money in €. Purchases: « Conseillé » buys and closes, a tap outside closes, Escape closes. Each round start calls `vider()`.
- While inside, Paris is not simulated nor drawn and the player is sent as gone. Test hooks: `window.__game.allerAssaut()`, `assaut()`, `assautEssai()`.
- Software (not an iPhone), court with 8 bots against the Paris start square: 83 against 150 ms a frame, 28 calls, 117,000 triangles. Page with scenery and actors: +273.9 kB (105 gzip).

## Actors, weapons, effects, sounds (T1434, T1462)

`client/src/assaut/acteurs/` draws soldiers, weapons and effects and plays the sounds, from `EtatPartie` and the events only: see `docs/domaines/jeu/assaut-acteurs.md`.

## Scenery (T1433)

`client/src/assaut/decor/` draws the court from `BOITES`, baked by `tools/assaut/`: see `docs/domaines/jeu/assaut-decor.md`. After any change of `carte.ts`, bake again.

## Checks

- `test/assaut-acteurs.test.ts`: see `assaut-acteurs.md`.
- `test/assaut-carte.test.ts`: airtight shell, box and cover budgets, no gap under 1.6 m, spawns, travel times, headroom, long sight lines (with a control without the big masses).
- `test/assaut-parcours.test.ts`: collisions, rays, each tactical point walked along its path, determinism, cost (logged).

- `test/assaut-partie.test.ts`: money, purchases, damage by zone, armour, thin boxes, smoke, recoil, explosive, plant, defusal, drops, half-time, determinism, export/import, human in and out, reaction by level.
- `server/assaut.ts` (rooms), `shared/assaut/enligne.ts` (messages), `trame.ts` (binary state, T1463), `client/src/jeu/assaut/enligne.ts` (the phone's source).
- `test/assaut-enligne.test.ts`: server and phone source end to end, commanded clock (join, buy, move, refused pose, lag compensation with its control, kill, plant, late join, leave, silence, forged messages, room cap). `test/assaut-serveur.test.mjs`: real server, full room (bytes, CPU, old page); « ici » keeps a still player, a frozen position is cut. `test/assaut-trafic.test.mjs` (no subprocess): « ici » cadence, traffic cap, faulty room; binary frames equal the JSON over a whole bot match and rematch, byte budget (under 1 kB/s in combat), hostile frames.
- `test/assaut-bots.test.ts`: 20 matches between bots (no one stuck 5 s, both sites, attack 35–65 %, cost logged).

Limits: not played by a person; sounds checked by figures and not by ear; whether facile is beatable with a thumb is not verified; flash and smoke effects on bots have no test of their own; `imposer` not tried with a server. Online: every position is sent to every phone (a modified page could see through walls); hits by a phone are trusted within the 250 ms; not tried with real latency or on a phone.
