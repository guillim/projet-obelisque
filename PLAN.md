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
| T9 | Deploy the multiplayer server on a small DigitalOcean droplet from the GitHub repo | blocked | — | Needs H4. Script ready in `deploy/setup.sh` |
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones | blocked | — | Needs T9 |
| T11 | Load time: lighter page (texture compression, smaller character data, lazy decode) | todo | — | Page went from 0.7 MB to 3.2 MB with the new characters |
| T18 | Takedown reworked as an MMA takedown (owner, 16 Dec): the attacker goes to the ground with the target, can then apply a jiu-jitsu choke hold, the target taps the ground by itself after 3 s, the attacker releases, both get up | doing | builder-gameplay | **Part 1 merged 17 Dec** (offline, vs Mannequin and pedestrians; clips `prise_*`, `Duo` in `main.ts`, `shared/duo.ts`, ÉTRANGLER, `duo.mjs`). Limits: reads as a head-and-arm pin; sound never heard. **Part 2 (17 Dec, emulation only): player vs player online** (server `duo`/`choke`/`duoend`). **Review fixes 17 Dec**: server recomputes the anchor from its own positions (walking and running targets accepted at 75 ms each way); local lunge at the press, blended into the server sequence over 200 ms, miss on `duono` or 600 ms; target glide bounded; reconnect ends every sequence; forged `duoend` ignored; no 600 ms grace; `duo` refused with a granted car claim; tag frozen in a hold; multi.mjs has a latency section. **Jump fixed 17 Dec**: the 0.78 m step was the target's body seen from the attacker's phone (clip time carried the lunge offset `dct`, so the root weight was already 1 at arrival); now 0.139 m/frame, tag-in-hold test added. Check 'aucun saut' now measures the drawn pelvis (people.probe) as speed: limit 14 m/s, 0.3 m/frame; it fails about 1 run in 3 on a REAL defect: attacker's own drawn pelvis jumps 0.9-1.1 m when the server reply replaces the local lunge (cause not found; see PROGRESS.md 'métrique du corps dessiné'). Old-bug revert (dct on all bodies) NOT caught by this metric. Not verified: iPhone, real network. PROGRESS.md T18 part 2 review fixes. |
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

## Done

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
