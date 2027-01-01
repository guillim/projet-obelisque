# L'Assaut des Invalides

> Map, weapons, rounds, bots, rendering and network of the two-team shooting mode. Files: `shared/assaut/`, `client/src/jeu/assaut/`, `client/src/jeu/actions/assaut.ts`, `server/assaut.ts`. Domain: `docs/domaines/jeu.md`.

## Owner's decisions (1 Jan 2027)

- A mini round-based shooting game in a simplified copy of the cour d'honneur of the Invalides, good alone (bots) and online, with very good graphics. Any open question is settled by the usual rules of the genre: first person, two teams, rounds, purchases, a charge to plant or defuse.
- **The only place in the game with real weapons, blood and deaths.** Nothing of it leaves this world: no weapon, blood stain, sound or dead body in Paris or in another world. No dismemberment. The dead are soldiers of the two teams, never pedestrians, never a real person.
- No name, logo, skin, sound, map or interface of an existing game. Weapons carry generic names (fusil d'assaut, carabine…), never a maker or a model. The teams are fictional, without flag, religion, real army or real police.
- The church, the Dôme and the tombs stay closed: a backdrop, never a target or an objective.

## Entrance

Portable toilet, free cabin of rank 0 of the row (`shared/passage.ts`), one discreet mark of its own on its door; rules of `nuit.md` (same cabin back, « RETOUR À PARIS », entry on the map, nothing in the start screen, HUD or README). World `assaut`, `direct`.

## A world apart

- Its own `THREE.Scene` and its own first-person camera, with the game's renderer. While inside, the simulation and drawing of Paris are stopped: the whole iPhone budget goes to this scene. Everything is released or hidden on the way out, and Paris resumes exactly where it was.
- Loaded only at the door (during the black screen), never at start.
- Budget, all included (map, 8 soldiers, weapon in hand, effects): **90 calls, 150 000 triangles, 32 MiB of textures, 2 MiB downloaded**. One real-time shadow map at most, none is better (baked light + blob shadow). No allocation per frame, no shader compiled during a round.

## Frame and map

Metres, `x` right, `y` forward (towards the Dôme), `z` up; origin at the centre of the court, on the ground; drawn at `(x, z, -y)`; heading 0 = +x, anticlockwise. Everything solid is an axis-aligned box `{x0,y0,z0,x1,y1,z1}` in `shared/assaut/carte.ts`, which is the **single source**: drawing follows it, never the reverse. Step-up 0.45 m, so a staircase is a row of boxes.

| Zone | Extent | Role |
|---|---|---|
| Forecourt and porch | x −14…14, y −78…−62; passage x −3.2…3.2 to y −50, plus a side door to each gallery | attackers' spawn |
| Court (`MILIEU`) | x ±32, y ±50 | open, cut by cover; scaffold with a deck at z 3 on the west side, two stairs |
| Galleries (`OUEST`, `EST`) | x 32…37 and −37…−32, y ±50; north and south galleries 5 m deep | arcades every 3.85 m, pillars as cover, sight cut at least every 25 m |
| Site **A** | court, south-east quarter, about (19, 32), 10 × 10 m | cannons, stone blocks, crates |
| Site **B** | west yard, x −37…−15, y 55…82, centre about (−27, 69) | scaffold, crates, walls; entered from the west gallery, the south gallery and the Dôme side |
| East yard | x 15…37, y 55…82 | defenders' way to A, flank for the attackers |
| Church | x ±14, y 55…82 | solid, closed |
| Foot of the Dôme | x ±37, y 82…97 | defenders' spawn; the Dôme rises behind, out of reach |

Measured at 5.2 m/s (T1431): attackers reach A in 19.5–20 s and B in 28 s, defenders A in 11–14 s and B in 8.5–11 s (the targets 16–20 and 7–11 s cannot all be met with these extents: B is at least 125 m from the porch). Sight over 60 m: the sniper lane (x −10…−6, up to 106 m), elsewhere 0.017 % of the pairs of walkable points, 92 m at most. Spawns never see each other.

## Rules

- 4 against 4, bots fill every empty seat. First to 7 rounds, sides swapped after 6, 6–6 is a draw.
- Round: 10 s of purchase without moving, 1 min 45, charge 40 s, planting 3.2 s, defusing 10 s (5 s with the kit). Attackers win by the explosion or by eliminating; defenders by time, defusal or eliminating. The charge falls with its carrier. A dead player watches a team mate until the next round.
- Money: 800 at the start and after the swap, 16 000 at most; round won 3 250, lost 1 400 then +500 per loss in a row up to 3 400; kill 300 (knife 1 500, shotgun 900, sniper 100), plant 300. Survivors keep their weapons.
- 100 health, armour, helmet. Damage by zone: head ×4, stomach ×1.25, legs ×0.75; falls off with distance; recoil pattern per weapon, spread that grows when moving or jumping; walking slowly makes no noise.
- Weapons: couteau, pistolet, pistolet lourd, pistolet-mitrailleur, fusil à pompe, fusil d'assaut (attackers), carabine (defenders), fusil de précision; grenades: explosive, fumigène, aveuglante. Figures in `shared/assaut/armes.ts` only.
- Team fire does no damage. Three bot levels: facile, normal, difficile.

## Code and network

- `shared/assaut/` is deterministic (1/60 s, seeded random, no rendering import) and holds the whole game: a `Partie` receives one `Commande` per actor and step, and gives a readable state plus a list of events (shot, impact, hit, death, purchase, plant…). Drawing, sound and HUD only read them.
- Alone, the phone runs the `Partie`. Online, the **server** runs the same `Partie` with its bots; each phone moves its own soldier (client-authoritative, as everywhere), sends position, aim and shots, and draws the others with a delay. The server checks cadence, ammunition and line of sight, and alone decides damage, deaths, money and rounds.
- Online level `ASSAUT_PROTO`, announced in `welcome`, apart from `PROTO`: an older server or page stays playable, the mode is then alone with bots.
- End of the match: the common result card (`client/src/jeu/carte-resultat.ts`) with the personal record.

## Files

- `shared/assaut/types.ts`: boxes, `Commande`, `Soldat`, `EtatPartie`, `Evenement`, `InterfacePartie` (class `Partie`: T1432).
- `shared/assaut/carte.ts`: `BOITES` (shell = complement of the free areas), `DEPARTS`, `SITES`, `ACHAT`, `ZONES`/`zoneDe`, `COULOIR_TIREUR`. The ground is the plane z = 0, not a box; `toit` and `facade` boxes above 2.5 m are overhead.
- `shared/assaut/collision.ts`: body (half-width 0.35, 1.8 or 1.3 m), `piloter`, `bouger`, `rayon` (`fines` false: bullets cross thin boxes), `visible`, `chevauche`. Crouching in the air lifts the feet (1.1 m jump).
- `shared/assaut/chemins.ts`: `navigation()` (0.5 m nodes, stairs and decks, no jumps), `chemin`, `droit`. `points.ts`: `POINTS`.
- `client/src/assaut/acteurs/` and `client/src/assaut/sons.ts`: see "Actors and sounds".

## Actors and sounds (T1434)

- API: `creerActeurs(renderer)` (`acteurs/index.ts`) gives `groupe` (scene), `enMain` (camera), `pas`, `vider`, `liberer`; `creerSons(ctx, sortie)` gives `jouer`, `liberer`. They only read `EtatPartie` and the events.
- Soldiers: `corps.ts` (two sewn bodies, near and far), `os.ts`, `pose.ts` (feet planted in the world, legs and arms by inverse kinematics, deaths from the game's own fall clips), `soldats.ts` (four meshes: team × detail; near detail within 13–15 m, for 4 soldiers at most), `ombres.ts` (one silhouette image for all the shadows).
- Weapons: `mailleur.ts`, `armes.ts`, `armes-petites.ts`, `gants.ts`; `objets.ts` draws every held, dropped or flying object in one call; `main.ts` and `flamme.ts` are the first-person view, with its own field of view and depth.
- Effects: `effets.ts` turns events into `particules.ts` (ring of 420), `marques.ts` (ring of 180 decals), `douilles.ts` (24), `fumee.ts` (6 clouds, 3 slices each, thickness computed); `atlas.ts` holds their images, `chauffe.ts` compiles everything.
- Sounds: `sons-synthese.ts` (66 sounds, 6.34 MiB in memory, computed 5 ms at a time), `sons.ts` (24 voices, distance, walls, pan). `rangBip` drives both the beep and the light of the charge.
- Cost, measured with 8 soldiers firing, one cloud, one explosion and the weapon in hand, shadow image included: 13 calls, 59 496 triangles, 12 programs; textures about 2.8 MiB (computed).
- Traps: the scene must have a `THREE.Fog` and the final tone mapping before `creerActeurs`, otherwise programs compile again in play; the scenery takes its sun from `SOLEIL` (`acteurs/lumiere.ts`); no `...` spread in per-frame code (it allocates); never call `clearUpdateRanges` before a draw (two steps without a draw would lose particles); `vider()` at each round start; `moi` is hidden from the scene and drawn by `enMain`.

## Checks

- `test/assaut-acteurs.test.ts`: triangles, planted feet (bone drawn, 1.5 to 5 m/s), detail margin, allocations, finite values for every weapon and material, sounds (level, end, one colour per weapon, beep).

- `test/assaut-carte.test.ts`: airtight shell, spawns, travel times, headroom, long sight lines (with a control without the tall screens).
- `test/assaut-parcours.test.ts`: collisions, rays, each tactical point walked along its path, determinism, cost (logged).

Limits: not played yet; frame time of the actors not measured, sounds checked by figures and not by ear; at 5 m/s sideways a planted foot slips up to 12 mm per frame; gaps of 0.5–1.4 m remain behind some cover (none is the only way through).
