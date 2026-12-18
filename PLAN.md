# Projet Obélisque — shared plan

The single place where every agent working on this project reads what is done, what is next, and who is on what. `CLAUDE.md` explains why; this file says what and who. `PROGRESS.md` keeps the detailed technical log of each pass.

## How to use this file

1. **Read** `CLAUDE.md`, then only your task's row: `grep -n '^| T18 ' PLAN.md`. Do not read the whole file.
2. **Claim** a task before starting: set `Status` to `doing` and put your name in `Owner`. Commit that change first, so two agents never take the same task.
3. **One task, one owner.** If you need a piece of someone else's task, add a note under it instead of editing their work.
4. **Finish** by setting `Status` to `done` or `blocked`, with `Result` in at most 600 characters (state, what remains, limits), and add a line to the log. Never paste long results in a row: the detail goes to the task's section of `PROGRESS.md`.
5. When a task is merged, the orchestrator moves its row to `PLAN-archive.md` and leaves one line in "Done".
6. **New ideas** go in the backlog with the next free ID (one line, at most 200 characters). Do not start them unless the owner or the orchestrator ordered them into "Next".
7. **Never mark `done` on trust.** `done` means the checks in `CLAUDE.md` section 7 ran and passed. If something was only checked in emulation, say so.

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`.

## Waiting on the owner

| ID | What | Since |
|---|---|---|
| H1 | Test on iPhone: the T7 environment pass and T3/T4 once published; a new percentage for characters and environment versus the earlier 40 %; his view on the lap crossing the pedestrian half | 16 Dec |
| H4 | Say when to deploy the multiplayer server (T9). On hold: he wants a much better version first | 16 Dec |
| H5 | His time on the 14 coins and his view on the course length | earlier |

## Next (ordered)

The owner's current direction: push realism further, characters first, without losing fluidity.

**Owner's verdict on the 16 Dec build (iPhone):** fluidity good, load time good. Characters look and move better but are at about **40 % of the ideal**. Textures and objects of the environment: same feeling, about 40 %. Cars are better. Treat "40 %" as the baseline: each pass on T1, T3 and T7 should state what it moved and ask him for a new figure.

| ID | Task | Status | Owner | Notes |
|---|---|---|---|---|
| T5 | Verify the hug pose and the knocked-down pose with the new skeleton, from close up | todo | — | Only seen from far in captures so far. T2 added close captures (`qa/p-calin.jpg`, `qa/p-calin-face.jpg`, `qa/p-au-sol.jpg`, `qa/p-seq-releve.jpg`): lying and get-up now come from a clip; the hug is still computed (forearms turned inward since the T2 review fixes); in-game captures `qa/v2-calin.jpg` and `qa/v2-calin-profil.jpg` now show it with the Mannequin |
| T6 | Real dimensions and layout of the square from open data | done | builder | **Result:** layout rebuilt from OpenStreetMap (`tools/map/extract.py` → `shared/map-data.ts`). Playable area 360 × 210 m → 213 × 344 m (the long axis is north-south; frame rotated 25.8° from true north); island 68 × 156 → 30 × 158 m; fountains ±52 → ±64 m; the 8 corner areas, pavilions, balustrades, rostral columns (10 surveyed + 2 mirrored on the west side), street lamps, signals, trees, façade line, rue Royale, quay and bridge at surveyed positions. Street lamps: 204 surveyed, **185 solid on the playable area** (none on roadway), 15 kept as scenery without collision behind the west fence, 4 dropped (3 inside the east terrace wall, 1 on a tunnel ramp). After the review fixes (16 Dec): south kerb at the surveyed y = −144 (everything beyond is promenade, the real quay road is in a tunnel), east kerb at x = 101.2 along the lamp row, 3 surveyed islets painted; 12 signals moved from the carriageway axis to the nearest kerb; 70 bollards on the real island outline; benches flush against the balustrades; lamp shadows drawn thin. Checks: tsc clean, 22 unit tests, shots + cast no page errors (44–126 draw calls, 290–349k triangles), multi 17/17. Emulation only, not seen on an iPhone. Approximations: benches and kiosks are not in the data (kept for gameplay); the full traffic ring is kept although the east half is mapped as pedestrian today; east horses mirrored from the west ones; perimeter kerbs are straight lines (the real east kerb slants by about 1°); north and west kerbs not surveyed |
| T15 | Real traffic scheme of today's square (owner's decision, 16 Dec): the east half is pedestrian, as mapped in OpenStreetMap since 2024. AI traffic drives only on the real carriageways; the pedestrian half gets its real surface, more pedestrians, and no lane markings | todo | — | Start after T2 (same checkout). Defaults chosen by the orchestrator, to confirm with the owner on the build: the player can still drive anywhere (free roam), and the lap timer stays a loop around the island. Keep coins, spawns and all tests valid; `tools/map/extract.py` already has the data |
| T7 | Environment realism pass 2 (owner rates textures and objects 40 % of the ideal; pass 1 was "better but needs more work"): higher-quality textures on ground, stone, metal and water; more detailed objects (lamps, fountains, statues, benches, kiosks, bollards); façade relief; vegetation | todo | — | Keep the draw-call budget (≤ ~140). Expect several passes |
| T24 | Details pass: make the square look like the real Place de la Concorde of autumn–winter 2026 (owner's request, 17 Dec). Research done from press, Ville de Paris open data, OpenStreetMap, Panoramax and Wikimedia Commons; full inventory with positions, sources, confidence, cost and payoff in `docs/details-concorde.md`. Six builder-sized sub-passes, in order: D-1 ground (3 materials: fan setts, granite slabs, asphalt; patches, polished lanes, gravel promenade, wear baked into the ground texture) → D-2 markings and kerbs (23 real zebra polygons, dashes, bus-lane double yellow, yellow box hatching, 28 tactile drops, granite kerbs) → D-3 street furniture (replace the 70-bollard ring by low white posts + ~200 real black bollards, bins, bike racks, bus poles and one shelter, 3 metro stairs, Morris columns, cameras, richer signal heads; remove invented kiosks and benches) → D-4 lighting and gilding (fluted single-lantern posts, 3-lantern candelabra, rostral column pedestals with green marble panels, gold pyramidion and tip, gilded railing, fountain colours brown-green + gold, basin wall with pilasters) → D-5 wear and season (2 clean vs 6 soot-black guérites, streaked balustrades with missing sections, weeds, tags, bare trees, dead leaves, puddles, overcast sky, flags, crane and Ferris-wheel silhouettes) → D-6 temporary layer (Heras fences at the 5 Ville de Paris work sites until May 2027, Vauban barriers left askew, abandoned mesh panel, south tunnel trench) | todo | — | One sub-pass per builder, D-1 before D-2 (same texture). Budget per pass: draw calls ≤ ~140 total, triangles ≈ 290–350k, say the delta. East-half items (surface, planter line, white posts) wait for T15; D-4/D-5 overlap T7 (lamps, fountains, statues, balustrades) — whichever starts first takes sections 6–8 of the doc as its brief. Positions in `tools/map/data-details/*.csv` (OSM ODbL + Paris Licence Ouverte: add the "Ville de Paris" credit line to `README.md` when first used). Photos were used for notes only; nothing copied, no brands |
| T25 | Car controls on the joystick alone (owner's decision, 17 Dec): stick forward = throttle (proportional), stick back = brake then reverse, sideways = steering; remove the gas, brake and handbrake buttons and the handbrake itself from touch play. One thumb drives | done | Joystick seul en voiture : avant = gaz proportionnel (zone morte 0,15), arrière = frein puis marche arrière via `brake` de la sim, côtés = braquage inchangé. Boutons ▲ ▼ DRIFT retirés (HTML, CSS, `input.ts`) ; frein à main tactile supprimé, clavier (flèches / ZQSD / WASD, Espace) gardé pour le debug ; fumée de dérapage sur le glissement seul ; texte d'accueil mis à jour ; aucun réglage de `shared/car.ts` touché. Vérifié en émulation : tsc, 22 tests, shots, cast, anim sans erreur de page, multi 17/17 ; capture `qa/v2-derapage.jpg` sans boutons, HUD intact. Pas essayé sur iPhone (zone morte et dosage du pouce à juger par le propriétaire). Pas publié | `client/src/input.ts` (`readCarInput`), the three pedal elements in `client/index.html` and their CSS, `main.ts` lines that read `handbrake` for tyre smoke. Keep keyboard keys for debug. Small forward dead zone so steering at rest does not creep. The owner judged the handling very good: `shared/car.ts` tuning must not change. Check `shots.mjs`/`multi.mjs` still pass (they drive through `window.__game`) |
| T8 | Cars: two realistic models in place of the current bodies. Owner's references: a compact electric SUV in the style of a Tesla Model Y, and a 2000s French supermini in the style of a Renault Clio 3. Realistic proportions, glass, lights, wheels that steer and spin visibly, simple interior | todo | — | Original designs in those two categories: same class and proportions, **no badges, names or exact replica of the real bodies** (`CLAUDE.md` section 3). Player cars and AI traffic both use the two models, with colour variants |
| T9 | Deploy the multiplayer server on a small DigitalOcean droplet from the GitHub repo | blocked | — | Needs H4. Script ready in `deploy/setup.sh` |
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones | blocked | — | Needs T9 |
| T11 | Load time: lighter page (texture compression, smaller character data, lazy decode) | todo | — | Page went from 0.7 MB to 3.2 MB with the new characters |
| T22 | Réordonner les boutons de rue selon le corps humain (propriétaire, 17 déc) : POING en haut, PLAQUER au milieu, PIED en bas, CÂLIN au milieu vers la droite ; tout reste dans la partie droite de l'écran, comme aujourd'hui, et n'apparaît que près d'une personne | todo | — | À faire après la fusion de T18 (mêmes fichiers : `client/index.html`, `client/src/input.ts`, `main.ts`). Vérifier : pas de chevauchement en 844×390 ni avec MONTER, le bouton ÉTRANGLER garde la place de PLAQUER, capture du HUD avec et sans cible. |
| T23 | Riposte des non-joueurs (propriétaire, 17 déc) : un piéton ou le Mannequin qui reçoit un coup de poing, un coup de pied ou un plaquage peut répondre par la même action, avec une chance sur deux d'y parvenir | todo | — | À préciser par défaut : une riposte au plus par agression, après que la personne s'est remise ; une fois sur deux elle réussit (le joueur subit l'action comme une cible), sinon elle rate ou n'ose pas. Tirage déterministe dans `shared/peds.ts`. Non graphique, tout le monde se relève. Le Mannequin riposte déjà une fois (poing, pied, bousculade) : unifier. En ligne la foule est simulée par téléphone (B32). |

## Backlog (not ordered, not started)

| ID | Idea |
|---|---|
| B1 | Sounds for footsteps, crowd, impacts on people |
| B2 | Battle-royale style mode, the owner's second gameplay option after free roam |
| B3 | Player customisation: choose profile and shirt colour on the start screen |
| B4 | More pedestrians behaviours: groups, sitting on benches, phone in hand |
| B5 | Emoji reactions between players |
| B8 | Sounds and screen feedback for punch and takedown |
| B6 | Lap leaderboard kept on the server |
| B7 | Install as a home-screen app (manifest, icons) once hosted on a real URL |
| B9 | Map edges: the four openings (rue Royale, bridge, Tuileries gate, avenue) end on an invisible limit; add a visible barrier or extend the playable area |
| B10 | Kerbs: the island and the 8 corner areas are flat paint, cars drive over them freely; decide whether kerbs should slow or block cars |
| B11 | The river plane is hidden under the large sand-coloured far plane (already the case before T6); cut the far plane so the Seine shows from the quay |
| B12 | After the T6 review fixes: the mini-map and the lap still use the simplified stadium for the island and do not show the 3 islets or the wider south promenade; … (suite: PLAN-archive.md) |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `main.ts`) is no longer read by the animation, which measures distance itself; remove it … (suite: PLAN-archive.md) |
| B14 | After T2: the pack also has `Punch_Jab`, `Punch_Cross`, `Melee_Hook`, `Hit_Chest`, `Hit_Head`, `Hit_Knockback` (useful for T13/T14), `Sitting_*` and … (suite: PLAN-archive.md) |
| B25 | After T7: if the iPhone shows a drop in fluidity or a longer load, cut in this order in `client/src/scene.ts`: leaf cards (`TREE_CARDS` 10 → 6, far trees 4 → 0), … (suite: PLAN-archive.md) |
| B26 | After T7: statues, Marly horses and fountain figures are smooth swept forms but still schematic (no faces, hands or drapery); sculpt them properly offline (baked … (suite: PLAN-archive.md) |
| B27 | After T7: environment pass 3 candidates: raised kerbs and steps (with B10), wet or worn variation of the setts by zone, pediment reliefs and window depth on the … (suite: PLAN-archive.md) |
| B20 | After T1: hair strands on the silhouette (a few alpha-tested or opaque cards over the shell, or a second ragged shell), per-profile hairlines and cuts; a real … (suite: PLAN-archive.md) |
| B21 | After T1: a shared tiling normal/detail map for fabric and skin (one small texture for all profiles), roughness split skin/cloth through the mask's free blue … (suite: PLAN-archive.md) |
| B22 | After T1: `CLAUDE.md` still says "about 11,700 triangles near, 3,700 far" and does not list `client/test/looks.mjs`; update section 4 (clothes are draped, … (suite: PLAN-archive.md) |
| B33 | Offline, a target hit by a punch or a kick has no 4 s protection (the server has it online): a chain of kicks on the Mannequin or a pedestrian is possible. Source: T19 review |
| B32 | Shared crowd: pedestrians are simulated on each phone, so in multiplayer nobody sees the same pedestrian at the same place (punch, takedown and hug on a … (suite: PLAN-archive.md) |
| B23 | After T1: the game's shirt palette (`SHIRTS` in `client/src/main.ts`) still contains the peach `0xd28a6a`, which reads as a bare torso on light skin; replace it … (suite: PLAN-archive.md) |
| B24 | After T16: (a) drop the scalp triangles hidden under the hair per profile (about 600–900 near triangles) and spend part of them on more hair rows (smoother … (suite: PLAN-archive.md) |
| B28 | After T4: (a) head turns a little towards the person looked at (pose code in `people.ts`, to do with the movement work); (b) upper teeth as a small strip inside … (suite: PLAN-archive.md) |
| B17 | Closed fist for the punch (T13): fingers are not bones and every profile has one baked relaxed hand. Options: bake a second hand shape (fist) per profile as a … (suite: PLAN-archive.md) |
| B18 | After T14: a person thrown by a car still flies through statics and parked cars (`stepKnocked` ballistic branch has no collisions) and cars drive over people … (suite: PLAN-archive.md) |
| B29 | After T3: in the sprint and jog clips the right foot comes in low before landing (heel within 1 cm of the ground for about 3 frames while still moving forward at … (suite: PLAN-archive.md) |
| B30 | After T3: foot locking in the client (two-bone IK on the stance foot) for turns, starts and turning on the spot, and a real pivot clip; a fall-forward clip and … (suite: PLAN-archive.md) |
| B31 | After the T3 review: `face()` in `client/src/people.ts` (T4) decides « falling » by comparing `tilt` with the previous frame (`fTilt`), the weakness fixed for … (suite: PLAN-archive.md) |
| B34 | After T8: a visible driver. The glass is now transparent and the seats are empty: seat the player's character (and a pedestrian profile in each traffic car) with … (suite: PLAN-archive.md) |
| B35 | After T8, car detail pass on the owner's verdict: rounder seats and door cards, dials and wipers, modelled lamp units, real spoke sections, tint of the far-side … (suite: PLAN-archive.md) |
| B36 | `multi.mjs` kick section: 'Bob a repris ses esprits' reads `stun` one sim step too early (0.017 s left); failed 1 run in 5 on 17 Dec. Wait for it with a bound. |
| B37 | `multi.mjs` latency section: 'refus du serveur' got no lunge (`start: null`) once in 5 runs on 17 Dec; cause not looked at (crowd in the way, cooldown?). |
| B12 | After the T6 review fixes: the mini-map and the lap still use the simplified stadium for the island and do not show the 3 islets or the wider south promenade; north kerb is at y = 164 while the surveyed sidewalk starts near 168; east kerb is straight while the real one slants by about 1° |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `main.ts`) is no longer read by the animation, which measures distance itself; remove it when the protocol is next touched |
| B14 | After T2: the pack also has `Punch_Jab`, `Punch_Cross`, `Melee_Hook`, `Hit_Chest`, `Hit_Head`, `Hit_Knockback` (useful for T13/T14), `Sitting_*` and `Idle_TalkingPhone_Loop` (B4), `Driving_Loop` (driver visible in the car). Add them to `CLIPS` in `tools/anim/retarget.py`, about 3 to 6 KB each |
| B15 | After T2: the get-up lasts about 1 s but the simulation frees the person after 0.6 s (`tilt` decay 2.6 rad/s in `main.ts` and `shared/peds.ts`); align the two if the owner finds the slide visible |
| B16 | After the T2 review fixes: the Mannequin keeps the heading it had when it was knocked down (`dummy.h` is only copied while it is down), and nobody turns to face the other during a hug, so two players can hug side by side or back to front; turn both towards each other for the 0.9 s of the gesture |
| B38 | After T25: the joystick hint (`#joyhint`) shows only ◀ ▶ and disappears after the first touch on foot, so the car's forward/back axis is never hinted on screen; add a ▲ ▼ hint the first time the player drives |

## Done

- T18 (17 déc) : plaquage MMA et étranglement, hors ligne puis entre joueurs en ligne (séquence validée par le serveur). Contrôle complet OK sauf anim hors délai en un bloc (20 min), repassée en 3 parties OK ; vitest 39, multi 104. Trois dernières corrections sans relecture neuve. Ligne complète dans `PLAN-archive.md`.
Détails de chaque tâche terminée dans `PLAN-archive.md` (`grep -n '^| T7 ' PLAN-archive.md`).

- D1 — Research: building a browser game from prompts
- D2 — Research: best stack for rendering and performance
- D3 — Critical review of the plan before building
- D4 — v1: one car, touch controls, lap timer
- D5 — On foot and by car in one session
- D6 — Multiplayer relay server and client
- D7 — Environment pass 1: palaces, fountains, lamps, bridge, trees
- D8 — Hug with 5 s lull and offline mannequin
- D9 — AI traffic, pedestrians, minimap, sounds, tyre marks
- D10 — Impact physics: people thrown, props knocked
- D11 — Gold coins, tag game, anti-teleport fix
- D12 — Characters v1: articulated primitives, 10 profiles
- D13 — Characters v2: real human meshes, instanced skinning
- D14 — Pixel-ratio cap raised to 2 with dynamic guard
- D15 — Repo pushed to GitHub, CLAUDE.md and plan written
- T1 — Characters visual pass 3: clothes, shoes, hair
- T16 — Characters visual pass 4: hair strands
- T2 — Authored animation clips instead of computed gait
- T3 — Movement polish: turning, start/stop, car-hit fall, get-up
- T4 — Faces: blinking and expressions
- T6 — Real square dimensions and layout from OpenStreetMap
- T15 — Real traffic scheme, east half pedestrian
- T7 — Environment realism pass 2
- T8 — Cars: two original realistic models
- T13 — Punch action
- T14 — Takedown action (standing shove)
- T17 — Hug on pedestrians too
- T19 — Kick action
- T20 — Tooling: one-command check, contact-sheet tool
- T12 — README and design doc refreshed

## Log

Newest first. One line per finished task or decision: date, who, what.
- 16 Dec — builder-process — T21: `PLAN.md` split (finished rows, old Done, closed backlog and all but the last 8 log entries moved verbatim to `PLAN-archive.md`; rows shortened). B30 and B31 were each used twice: the later ones are now B34 and B35. **Warning:** when the branch `worktree-agent-a2a8e45370416b554` is merged, the union merge of `PLAN.md` will bring back long rows (T18, T19...): keep the short T18 row updated by hand and make sure no finished row returns.
- 16 Dec — builder-visual — T19 part 1: kick clip `pied` authored by code (front push kick, right leg, 0.75 s, contact at 350 ms, reach 1.25 m), playable with `ACT_KICK`, two strips and a planted-foot check in `anim.mjs`; no button, no hit logic yet (wiring agent next).
- 16 Dec — builder-gameplay — T19 part 3: review fixes (heading and slide during the ease, moving targets, refusal against an obstacle, range, shared cooldown, Mannequin kick reply, stronger tests, re-framed captures).
- 16 Dec — builder-gameplay — T19 part 2: PIED button, `kick()`, server relay, push-back 0.9 m, tests (vitest 32, multi 57).
- 16 Dec — builder-gameplay — T19 blocked (earlier, superseded by part 1): neither CC0 animation pack (UAL1, UAL2) has a kick clip; nothing implemented, decision needed (procedural kick by builder-visual, or another CC0 pack).
- 16 Dec — builder-gameplay — T17 done in emulation: hug on pedestrians (they stop, hug back, lulled 5 s, then walk on); CÂLIN / POING / PLAQUER only shown near someone standing in sight (with hysteresis, reserved places); in multiplayer pedestrians are per phone, so others only see the gesture (B32); multi 49/49, vitest 29.
- 16 Dec — builder-C2 — T3 review fixes (6 points): takedown fall no longer replayed as a car-hit landing; get-up without one-frame pops (state with hysteresis, new two-frames-per-step check); joystick back at 65 % of the rise (683 ms after the ground time, was 1,067); displayed heading = simulation heading while moving (90° at a run 283 ms, was 383; U-turn 350, was 533), lean kept; slide in turns back to the pre-T3 level; main branch merged (T7, T16, T4), backlog renumbered B29/B30, B31 added; all checks green in emulation, multi 38/38.
- 16 Dec — builder-C — T3 done (with B15, B16): progressive turns with a bank into the turn and stepping in place, pitch on start and a settling step on stop, a real fall for car hits (`Hit_Knockback`, backwards, twisting if hit from behind), get-up tied to the simulation (1 s, nobody moves before standing), hug face to face with a step-in; page +12.4 KB, 50 poses 0.20–0.27 ms; tsc, 26 tests, shots, cast, looks, anim, multi 38/38 in emulation. Found: T2's foot-slide figure skipped the right foot (B29).
- 16 Dec, pause demandée par le propriétaire. T18 partie 1 : construite, corrigée après revue (robustesse puis lisibilité : caméra rapprochée, trois tapes avec son, prise animée), **non fusionnée et non poussée** : branche locale `worktree-agent-a2a8e45370416b554`, commit e9a3c25 (contient déjà T19). Reste : second regard `goldfish-reviewer`, contrôle complet, fusion, mise à jour de l'artefact ; puis partie 2 (joueur contre joueur). Attention : cette branche n'existe que dans le conteneur de la session.

- 17 Dec — orchestrator — T25 built, reviewed (two minor notes, B38 added), artifact updated and pushed to main. Not seen on an iPhone.
- 17 Dec — builder — T25 done: joystick-only driving (forward dead zone 0.15, proportional throttle, stick back = brake then reverse), pedal and handbrake buttons removed, keyboard kept for debug, skid smoke from slip alone, start-screen text updated; tsc, 22 tests, shots, cast, anim, multi 17/17 in emulation; not seen on an iPhone, not published.
- 17 Dec — owner — Car controls: joystick alone, no pedals, no handbrake (T25). The joystick's vertical axis was unused in car mode.
- 17 Dec — orchestrator — T24 planned: real-state inventory of the square (press, Paris open data, OSM, Panoramax, Commons; no on-square photo after Sept 2026 found) written to `docs/details-concorde.md` with sub-passes D-1…D-6; derived position CSVs committed in `tools/map/data-details/`. Nothing built, nothing published.
- 16 Dec — orchestrator — T2 built, reviewed (hands, running arms, walk, knees found wanting), fixed by a second builder, checked on the run and walk sequences by the orchestrator, published and pushed. `CLAUDE.md` updated.
- 16 Dec — builder — T2 review fixes: relaxed hands baked for the 10 profiles, running and walking arms authored (one arm behind the torso), legs re-solved by IK (knees over feet, less crouch, planted feet), jog gait added between walk and sprint, upright posture, folded arms lowered, lying arms on the ground; captures now show the in-game hug and the player running from behind; test clock hook `__game.clock`; foot slide measured (mean ≤ 0.23 m/s); page +8.6 KB; tsc, 22 tests, shots, cast, anim, multi 17/17 in emulation; not seen on an iPhone. B16 added.
- 16 Dec — builder — T2 done: Quaternius CC0 clips (idle ×3, walk, sprint, get-up, lulled) retargeted offline to the 22 bones and blended in `people.ts`; hug arms and the fall blend stay computed; page +39 KB; tsc, 22 tests, shots, cast, multi 17/17 in emulation; not seen on an iPhone. T3 narrowed to what is left (hands, turning, start/stop, jog); B13–B15 added.
- 16 Dec — owner — Traffic scheme: match today's real square (east half pedestrian). Now T15, queued after T2.
- 16 Dec — orchestrator — Owner allowed opengameart.org; pack reachable. T2 started.
- 16 Dec — orchestrator — T6 built, reviewed by a fresh-context reviewer (street furniture on the road found), fixed by a second builder, published to the artifact and pushed. `CLAUDE.md` updated for the real layout, 22 tests and the OpenStreetMap credit.
- 16 Dec — builder — T6 review fixes (8 points): kerbs from data (south, east, 3 islets), no solid furniture on roadway or outside the playable area (185 solid lamps, 15 scenery, 4 dropped), signals snapped to kerbs, bollards on the real island outline, benches flush, lamp shadows thinned (the `v2-fosse` streaks were lamp shadows smeared by the quarter-resolution shadow layer; the remaining faint grid is the slab joints). 3 unit tests added (22 total). `CLAUDE.md` section 7 still says 16 tests and 325–360k triangles: orchestrator to update (22 tests, 290–349k). Not published, not pushed.
- 16 Dec — builder — T6 done: square rebuilt at real dimensions from OpenStreetMap (213 × 344 m, long axis north-south). Tests whose coordinates were hard-coded were moved: `sim.test.ts` (plus 3 new map tests, 19 total), `shots.mjs`, `shot1.mjs`, `cast.mjs`, `multi.mjs`. `CLAUDE.md` sections 2, 4 (frame), 5 and 7 (16 → 19 tests, OSM credit) are now stale: orchestrator to update. Not published, not pushed.
- 16 Dec — orchestrator — Owner allowed quaternius.com and open-data hosts. OpenStreetMap API reachable (T6 started); Overpass still unreachable, not needed. Quaternius files are behind itch.io, so T2 now waits on opengameart.org (H2).
- 16 Dec — owner — iPhone verdict on the 16 Dec build: fluidity and load time good; characters and environment at about 40 % of the ideal; cars better. New requests added: running arms first in T3, punch (T13), takedown (T14), two realistic car models (T8).
- 16 Dec — orchestrator — Plan file created; old `docs/plan.md` removed. Orchestrator and fresh-context reviewer rules added to `CLAUDE.md`.
- 16 Dec — orchestrator — D13, D14 published to the artifact and pushed.
- 16 Dec — owner — Deployment postponed until the game is much better (H4).
