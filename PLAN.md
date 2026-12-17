# Projet Obélisque — shared plan

The single place where every agent working on this project reads what is done, what is next, and who is on what. `CLAUDE.md` explains why; this file says what and who. `PROGRESS.md` keeps the detailed technical log of each pass.

## How to use this file

1. **Read** `CLAUDE.md`, then this file, before touching anything.
2. **Claim with a lock, then push, before any work.** See `locks/README.md`. In order:
   - `git pull --rebase` on the shared branch, so you see the current locks;
   - check `locks/`: if a lock for your task exists, or another active lock lists a file you will edit, stop and report `blocked`;
   - create `locks/<ID>.md` (agent, session, start time, the exact files you will touch), set `Status` to `doing` and `Owner` to your name in this file;
   - commit only those two files (`Verrou <ID>`) and **push immediately**. If the push is rejected, pull again and re-check the locks: another agent may have claimed first. The lock is only valid once pushed.
3. **One task, one owner, only the locked files.** Edit only the files your lock lists, plus your own row here, your own appended lines in `PROGRESS.md`, and captures in `qa/` named with your task ID. Stage by path (`git add <files>`), never `git add -A` or `git stash`, because another agent may be working in the same checkout. If you need a file someone else has locked, add a note under their task instead of editing it.
4. **Checks run one agent at a time.** Before `shots`, `cast`, `anim` or `multi`, create `locks/checks.md` (not committed); wait while it exists and is younger than 20 min; delete it when the suite is done. `tsc` and `vitest` need no lock.
5. **Finish** by setting `Status` to `done` or `blocked`, filling `Result` in one or two lines (what changed, what was verified, what was not), adding a line to the log at the bottom, **deleting your lock file in the same commit**, and pushing.
6. **New ideas** go in the backlog with the next free ID. Do not start them unless the owner or the orchestrator has ordered them into "Next".
7. **Never mark `done` on trust.** `done` means the checks in `CLAUDE.md` section 7 ran and passed. If something could only be checked in emulation, say so in `Result`.

Parallel work is allowed only between tasks whose locks list disjoint files. The orchestrator checks this before launching two builders at once; when the file sets might overlap, it runs them one after the other.

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`.

## Waiting on the owner

| ID | What | Since |
|---|---|---|
| H1 | Test the latest build on iPhone: fluidity with the real-size square; driving room on the narrower south road; how people now walk, run, stand and get up (T2), and a new percentage for characters versus the earlier 40 % | 16 Dec |
| H4 | Say when to deploy the multiplayer server (T9). On hold: he wants a much better version first | 16 Dec |
| H5 | His time on the 14 coins and his view on the course length | earlier |

## Next (ordered)

The owner's current direction: push realism further, characters first, without losing fluidity.

**Owner's verdict on the 16 Dec build (iPhone):** fluidity good, load time good. Characters look and move better but are at about **40 % of the ideal**. Textures and objects of the environment: same feeling, about 40 %. Cars are better. Treat "40 %" as the baseline: each pass on T1, T3 and T7 should state what it moved and ask him for a new figure.

| ID | Task | Status | Owner | Notes |
|---|---|---|---|---|
| T1 | Characters, visual pass 3 (owner rates them 40 % of the ideal): cleaner sleeve and trouser hems, real hair volume (short styles look painted on), more varied and more detailed faces, skin and fabric detail, less skin-tight clothing on some profiles | done | builder-T1 | Pass 3 done 17 Dec: stitched hems with a real step, loose clothing (Taubin smoothing, per-profile `loose`), pores and weave grain, nostrils, freckles, lip lines, brow hairs, hand-picked face features per profile, hairline shadow and more scalp volume. Same triangle count; page +0.5 MB (textures). Verified in emulation only (`qa/t1-*.jpg`). Short hair still reads flat up close: next pass needs a real hair shell (B17) |
| T2 | Authored animation clips in place of the computed gait | done | builder | **Result (after the review fixes of 16 Dec):** people move on CC0 clips from Quaternius' Universal Animation Library 1 and 2, retargeted offline to the 22-bone rig (`tools/anim/retarget.py` → `client/src/anim-data.ts`) and blended per person in `client/src/people.ts`. What comes from the clips: the three idles (`Idle_Loop`, `Idle_FoldArms_Loop`, `Idle_Talking_Loop`), the lying pose and get-up (`LayToIdle`), the lulled slump (`Zombie_Idle_Loop` at 30 %), and for walk and run the torso, pelvis, timing and foot paths (`Walk_Loop`, `Sprint_Loop`). What the tool rewrites: **arms of walk, jog and sprint are authored in the tool** (elbow about 15–40° walking, 80–112° running, the hand goes from beside the hip to the sternum, one arm behind the torso while the other is in front), phase-locked to the clip; **legs of walk, jog and sprint are re-solved by inverse kinematics** from the clip's ankle paths (knee over the foot, less knee lift, higher pelvis, planted foot moving at one constant speed); the forward lean is cut (sprint 41° → 12°, pelvis 23° → 7°). Three gaits blended on speed: walk up to about 1.7 m/s, **jog** about 2.7–4.4 m/s, sprint above about 5.4 m/s. The jog is derived from `Sprint_Loop` (shorter stride, half the lift), not from `Jog_Fwd_Loop`, whose cadence is too slow (129 steps/min at its speed). **Hands:** `tools/humans/bake.py` now poses the fingers with the full MakeHuman rig before their weights are merged (fingers together, light curl, thumb in, hand in line with the forearm) for all 10 profiles; wrist twist is shared with the forearm and wrist bend capped at 22°. Folded-arms idle lowered to mid-chest; lying arms and hands rest on the ground. Still computed in the client: the two arms of the hug (forearms now turned inward), and the fall itself (0.17 s blend to the lying pose). Foot slide, measured in the page for speeds 1 to 6.2 m/s (`test/anim.mjs`): mean 0.08–0.23 m/s while a foot carries weight, worst mean 0.23 m/s at 6.2 m/s; single frames at landing and toe-off reach 0.6–1.45 m/s (95th percentile). Page 3,241,047 → 3,249,670 bytes (+8.6 KB). Cost about 0.2 ms for 50 poses (desktop Chrome, emulation). Checks: tsc clean, 22 unit tests, shots + cast + `test/anim.mjs` no page errors (44–125 draw calls, 290–353k triangles), multi 17/17. **Not seen on an iPhone.** Limits: no finger bones, so the hand shape is the same in every pose (a loose half-closed hand, not a fist when running); standing idle hands hang with palms turned slightly back; lying legs still sit a little above the ground; the walk↔jog blend (1.7–2.7 m/s) is not a real clip; the get-up keeps playing about 0.4 s after the simulation frees the person (B15); no turn lean, no start/stop clips, no fall clip. Images: `qa/p-seq-*.jpg` (walk, jog, sprint: side, front, back; each figure is turned relative to the camera), `qa/p-mains.jpg`, `qa/p-au-sol.jpg`, `qa/p-seq-releve.jpg`, `qa/v2-calin-profil.jpg` and `qa/v2-calin.jpg` (in-game hug with the Mannequin), `qa/v2-course-dos.jpg` (player running, game camera) |
| T3 | Movement polish on top of the T2 clips. **Covered by T2 and its review fixes (16 Dec):** arms when running (needs the owner's verdict on iPhone), relaxed hands baked in the mesh, a jog between walk and sprint, idle variety (3 idle clips). **Still open:** turning lean, start and stop, a fall clip, fingers that close into a fist when running (needs one extra bone per hand) | todo | — | `tools/anim/retarget.py` (per-clip options `balancier:`, `pas:`, `dos:`, `bras:`, `paume:`), `tools/anim/mesure.py` (numbers per frame) and `client/src/people.ts`, `pose()`. Judge on `qa/p-seq-*.jpg`, never on one still |
| T4 | Faces: blinking and a few expressions (smile on hug, surprise on impact) | todo | — | Needs extra bones or morph deltas in the bake; measure the cost first |
| T5 | Verify the hug pose and the knocked-down pose with the new skeleton, from close up | todo | — | Only seen from far in captures so far. T2 added close captures (`qa/p-calin.jpg`, `qa/p-calin-face.jpg`, `qa/p-au-sol.jpg`, `qa/p-seq-releve.jpg`): lying and get-up now come from a clip; the hug is still computed (forearms turned inward since the T2 review fixes); in-game captures `qa/v2-calin.jpg` and `qa/v2-calin-profil.jpg` now show it with the Mannequin |
| T6 | Real dimensions and layout of the square from open data | done | builder | **Result:** layout rebuilt from OpenStreetMap (`tools/map/extract.py` → `shared/map-data.ts`). Playable area 360 × 210 m → 213 × 344 m (the long axis is north-south; frame rotated 25.8° from true north); island 68 × 156 → 30 × 158 m; fountains ±52 → ±64 m; the 8 corner areas, pavilions, balustrades, rostral columns (10 surveyed + 2 mirrored on the west side), street lamps, signals, trees, façade line, rue Royale, quay and bridge at surveyed positions. Street lamps: 204 surveyed, **185 solid on the playable area** (none on roadway), 15 kept as scenery without collision behind the west fence, 4 dropped (3 inside the east terrace wall, 1 on a tunnel ramp). After the review fixes (16 Dec): south kerb at the surveyed y = −144 (everything beyond is promenade, the real quay road is in a tunnel), east kerb at x = 101.2 along the lamp row, 3 surveyed islets painted; 12 signals moved from the carriageway axis to the nearest kerb; 70 bollards on the real island outline; benches flush against the balustrades; lamp shadows drawn thin. Checks: tsc clean, 22 unit tests, shots + cast no page errors (44–126 draw calls, 290–349k triangles), multi 17/17. Emulation only, not seen on an iPhone. Approximations: benches and kiosks are not in the data (kept for gameplay); the full traffic ring is kept although the east half is mapped as pedestrian today; east horses mirrored from the west ones; perimeter kerbs are straight lines (the real east kerb slants by about 1°); north and west kerbs not surveyed |
| T15 | Real traffic scheme of today's square (owner's decision, 16 Dec): the east half is pedestrian, as mapped in OpenStreetMap since 2024. AI traffic drives only on the real carriageways; the pedestrian half gets its real surface, more pedestrians, and no lane markings | doing | builder-T15 | Start after T2 (same checkout). Defaults chosen by the orchestrator, to confirm with the owner on the build: the player can still drive anywhere (free roam), and the lap timer stays a loop around the island. Keep coins, spawns and all tests valid; `tools/map/extract.py` already has the data |
| T7 | Environment realism pass 2 (owner rates textures and objects 40 % of the ideal; pass 1 was "better but needs more work"): higher-quality textures on ground, stone, metal and water; more detailed objects (lamps, fountains, statues, benches, kiosks, bollards); façade relief; vegetation | todo | — | Keep the draw-call budget (≤ ~140). Expect several passes |
| T8 | Cars: two realistic models in place of the current bodies. Owner's references: a compact electric SUV in the style of a Tesla Model Y, and a 2000s French supermini in the style of a Renault Clio 3. Realistic proportions, glass, lights, wheels that steer and spin visibly, simple interior | todo | — | Original designs in those two categories: same class and proportions, **no badges, names or exact replica of the real bodies** (`CLAUDE.md` section 3). Player cars and AI traffic both use the two models, with colour variants |
| T9 | Deploy the multiplayer server on a small DigitalOcean droplet from the GitHub repo | blocked | — | Needs H4. Script ready in `deploy/setup.sh` |
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones | blocked | — | Needs T9 |
| T11 | Load time: lighter page (texture compression, smaller character data, lazy decode) | todo | — | Page went from 0.7 MB to 3.2 MB with the new characters |
| T13 | New action: **punch** (coup de poing). Button on foot, short reach, animation, the target staggers or is knocked back and recovers. Works on pedestrians, the mannequin and other players (relayed by the server like the car hit) | todo | — | Non-graphic: no blood, no injury, people always get back up. Needs a cooldown and a server-side range check, like the hug |
| T14 | New action: **takedown**. Close-range move that brings the target to the ground for a few seconds, with a two-person animation, then both get back up | todo | — | Same rules as T13. Build after T13 and reuse its relay. Decide with the owner how it differs from the hug's 5 s lull (duration, immunity) |
| T12 | Refresh `README.md` and `docs/design.md` to match the code (they still mention early choices such as Colyseus) | todo | — | Small |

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
| B12 | After the T6 review fixes: the mini-map and the lap still use the simplified stadium for the island and do not show the 3 islets or the wider south promenade; north kerb is at y = 164 while the surveyed sidewalk starts near 168; east kerb is straight while the real one slants by about 1° |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `main.ts`) is no longer read by the animation, which measures distance itself; remove it when the protocol is next touched |
| B14 | After T2: the pack also has `Punch_Jab`, `Punch_Cross`, `Melee_Hook`, `Hit_Chest`, `Hit_Head`, `Hit_Knockback` (useful for T13/T14), `Sitting_*` and `Idle_TalkingPhone_Loop` (B4), `Driving_Loop` (driver visible in the car). Add them to `CLIPS` in `tools/anim/retarget.py`, about 3 to 6 KB each |
| B15 | After T2: the get-up lasts about 1 s but the simulation frees the person after 0.6 s (`tilt` decay 2.6 rad/s in `main.ts` and `shared/peds.ts`); align the two if the owner finds the slide visible |
| B16 | After the T2 review fixes: the Mannequin keeps the heading it had when it was knocked down (`dummy.h` is only copied while it is down), and nobody turns to face the other during a hug, so two players can hug side by side or back to front; turn both towards each other for the 0.9 s of the gesture |
| B17 | Hair as a real shell: a second scalp surface offset by 2–4 cm with a jagged hairline and a fringe, strand cards for bobs and long hair, so short styles stop reading as paint; the tee's centre texture seam (faint vertical line on the chest in `p-mains`) | todo | — | From T1 pass 3. Budget: about +600 triangles per profile at most |

## Done

| ID | Task | When | Result |
|---|---|---|---|
| D1 | Research: how to get an AI to build a browser game from prompts | Dec | Report and prompt skeleton written in the first session (not in this repo) |
| D2 | Research: best stack for rendering and performance | Dec | Three.js 0.187 on WebGL2, Vite, TypeScript. Reasons in `CLAUDE.md` |
| D3 | Critical review of the plan before building | Dec | Plan v3: small map, 2D simulation, on foot and car from v1 |
| D4 | v1: one car on the square, touch controls, lap timer | Dec | Owner on iPhone: fluidity and handling "incroyable" |
| D5 | On foot and car in the same session, enter and exit | Dec | Owner confirmed |
| D6 | Multiplayer relay server and client (rooms of 12, shared cars, reconnect) | Dec | 17 emulated checks pass. Never run between real phones |
| D7 | Environment pass: palaces, fountains with jets, lamps, river, bridge, trees, street furniture, sky, baked shadows | Dec | Owner: fluidity still perfect |
| D8 | Hug: 5 s lull with hearts, offline mannequin that hugs back | Dec | Emulated only for two real players |
| D9 | AI traffic on lanes, pedestrians, minimap, sounds, tyre smoke and skid marks | Dec | — |
| D10 | Impact physics: people thrown and getting back up, knockable bollards and signals, shared knocked props | Dec | Owner: "C'est très bien" |
| D11 | Gold coins challenge, tag game, anti-teleport fix on the server | Dec | 17 checks pass |
| D12 | Characters v1: articulated primitives, painted faces, 10 profiles | 16 Dec | Superseded by D13 |
| D13 | Characters v2: real human meshes (MakeHuman CC0), offline bake, instanced skinning, two detail levels | 16 Dec | Tests pass. Owner on iPhone: better, about 40 % of the ideal |
| D14 | Resolution: pixel-ratio cap raised from 1.5 to 2, dynamic guard kept | 16 Dec | Owner on iPhone: fluidity good, load time good |
| D15 | Repo pushed to GitHub, `CLAUDE.md` and this plan written | 16 Dec | — |

## Log

Newest first. One line per finished task or decision: date, who, what.

- 17 Dec — builder-T1 — T1 done: hems (geometric step + stitched band + skin shadow), loose clothing by Taubin smoothing (`loose` per profile), skin pores and fabric weave in texture space, face features chosen per profile plus 22 random targets, nostrils, freckles, lip lines, brow hairs, hairline shadow, scalp volume up to 3.7 cm; `cast.mjs` gains `p-tetes-1..5` head close-ups. Triangles unchanged (11.7–12.8k near), page 3.24 → 3.74 MB. tsc, 22 tests, shots, cast, anim, multi 17/17 in a clean worktree at HEAD (the shared checkout had T15's work in progress, which raised a NaN bounding-sphere warning unrelated to T1). Not seen on an iPhone. B17 added.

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
