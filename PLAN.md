# Projet Obélisque — shared plan

Open tasks and owners. Why: `CLAUDE.md`, `docs/domaines/`. Finished: `PLAN-archive.md`.

## How to use this file

1. **Read** `CLAUDE.md`, then only your task's row: `grep -n '^| T18 ' PLAN.md`, then the `docs/domaines/` files of the paths you will touch (table in `CLAUDE.md`).
2. **Claim** a task before starting: set `Status` to `doing` and put your name in `Owner`. Commit that first.
3. **One task, one owner.** To change someone else's task, add a note under it.
4. **Finish** by setting `Status` to `review` or `blocked` (`docs.mjs` refuses a `done` row here), with `Result` in at most 600 characters (state, what remains, limits), and add a line to the top of "Log" in `PLAN-archive.md`. The detail goes to the task's section of `PROGRESS.md`.
5. When a task is merged, the orchestrator (or the merger) moves its row to "Tâches terminées" in `PLAN-archive.md` and adds one line at the top of "Done" there. A backlog row that is settled moves to "Backlog clos" there with its reason; if an idea remains, a short row keeps it here under the same ID. `node test/docs.mjs` fails above 50,000 bytes.
6. **New ideas** go in the backlog (one line, at most 200 characters) under an ID reserved for you in your brief; never pick one yourself (`CLAUDE.md` §9). None left: put the line in your report. Do not start them unless the owner or the orchestrator ordered them into "Next".
7. **Never mark `done` on trust.** `done` means the checks in `CLAUDE.md` section 7 ran and passed. If something was only checked in emulation, say so.

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`.

## Waiting on the owner

| ID | What | Since |
|---|---|---|
| H7 | The game publishes itself at https://guillim.github.io/projet-obelisque/ (live since 23 Dec): try it on his iPhone. The card on his blog's `/about` opens that address | 23 Dec |
| H8 | Render at level 14 (28 Dec); `garnier` needs 15: redeploy. Louvre, Malesherbes, Pépinière, Mathurins, Vignon: `ab` run (rues Pasquier, de Sèze)? iPhone, night, two phones | 27 Dec |

## Next (ordered)

| ID | Task | Status | Owner | Notes |
|---|---|---|---|---|
| T733 | Grand Prix on the Champs-Élysées (owner, 28–29 Dec; with T734, T735, T736b, T737b, T756) | review | builder | `jeu.md`. Left: online (B1063), render tests (B1064), frame time, which place fails on his phone |
| T759 | Grand Prix: DRS button, 232 spectators, two waving flags, « Quitter » (owner, 29 Dec) | review | builder-gameplay | `jeu.md`. DRS within 1 s behind a rival, four zones, not on lap 1. Green flag waves 8 s from the green light, chequered from the leader's last 250 m on; at rest otherwise. Not seen on an iPhone; frame time, `passage.mjs`, `noel.mjs` not run |
| T743 | HD fronts: unlit inside, same picture | todo | builder-devanture | T737 |
| T740 | `paix`: the other façades | todo | builder-visual | Textures full (`docs/lieux/paix.md`) |
| T751 | Godot no. 41, Sonnet front agent (`devantures.md`); then assemble | doing | builder-devanture-simple | T746 |
| T757 | README, CONTRIBUTING, `design.md` brought up to date for players and contributors | review | builder | Not checked: live page, server |
| T580 | Louvre follow-ups (owner, 27 Dec) | review | builder-visual | PR #319, #320 reviewed; B1070 last. What is left for a player: B1120, B1121, B1122, the rest in `louvre.md`. iPhone, frame time not verified. B876: evocations kept unless the owner says otherwise |
| T731 | Rue d'Amsterdam open again (`havre.md`) | review | builder-visual | - |
| T730 | Clichy ground (`clichy.md`) | review | builder-visual | - |
| T650 | Server beyond 2,000 m (B913): `BORNE_M` 3,500 (positions, climbs), `ZONES_PROTO` 14, the six places at `proto` 14. Server redeployed on 28 Dec. Not run: `multi`, live server | review | builder-gameplay | T710 |
| B1010 | `fayette`: bare corner wall (`angles_arrondis`) | review | | T651 |
| B1011 | Shop names of the Maubeuge places: search homonyms, replace the common ones | review | builder | T710. `fayette` v4: names searched, 12 changed; 135 of sud and `peletier` unsearched (B962). INPI not reachable. |
| B949 | Glazed office façade, plain ground floors | review | builder-visual | T651 |
| B961 | `fayette`: step 3b leftovers (`fayette.md`) | todo | | T651 |
| T616, T617 | `amsterdam.md` | doing | | |
| T729 | Opéra : B934, B935 (`garnier.md`) | review | | `garnier` v10, `opera` v12, with PR #302. Left: iPhone, frame time |
| B1035 | `fayette` v13 rebuilt differs (far views): v14 | todo | | |
| B912 | (T594) Basin rims block three faces | todo | | Owner's choice |
| B1005 | Place Vendôme, what is left: `docs/lieux/vendome.md` | todo | | Owner decides |
| T457 | **Heavy bakes off the main thread** (ground, wall, clouds, hair), same pixels | todo | builder | After T444 |
| T611–T695 (not T650–T656), T700–T705 | **Champs-Élysées jusqu'à l'Étoile** : en jeu, serveur redéployé le 28 déc. La suite, dans l'ordre : `docs/lieux/champs-reste.md` ; à faire : T612, T615 | todo | | |
| T490 (Louvre) | **The Louvre**: `docs/lieux/louvre.md` | doing | orchestrator | |
| T558 | **Notables around the square**: Rivoli front, Saint-Florentin done (T506) | doing | other session | With T504 (B876) |
| T72 | **Realistic people, then the square** (owner, 22 Dec: "pedestrians look really bad"; he likes cars, fluidity and gameplay) | doing | orchestrator | Stay on WebGL2. Limits: judged on a recent iPhone; same start, at most 25 MB loaded after play starts; crowd size stays, far detail gives way first; no character customisation; MIT files allowed if needed; reference shots never enter the repo. Now: T295 (daylight), independent look |

## Rues en cours

One row per street being built, kept by its own branch (owner, 28 Dec). Read every branch's rows before starting: `git fetch -q origin; git grep -h '^| rue:' $(git branch -r | grep -v '>') -- PLAN.md | sort -u` (the row of the branch it names is the right one). To agree with a neighbour, edit your row and comment on its PR.

| Rue | Branche | Fait | Portes (x ; y) et raccord | Touche aussi |
|---|---|---|---|---|
| rue:maubeuge (La Fayette → viaduc) | `claude/charming-gauss-d1gxvh` | 100 % | `opera` → `fayette` (411 ; 1128) → `peletier` (623 ; 1356) → `maubeuge1` (741 ; 1598) → `maubeuge2` (884 ; 1920) → `maubeuge3` (1096 ; 2220) → `maubeuge4` (1355 ; 2559) : tous faits | `haussmann` |

## Backlog (not ordered, not started)

Closed rows, each with its reason: "Backlog clos" in `PLAN-archive.md`.

| ID | Idea |
|---|---|
| B1110 | `#recharge` (index.html) gives the whole page 60 s: a slow but live network can never reload; count time without bytes, as T754 did for jumps |
| B1094 | `t715` (sign contrast) reads `LISTE` only, not the `LIGNES` of `numeros/*.py` (T747) |
| B1037 | Clichy: refuge signs, beacons, lights; small round west refuge (`details-clichy.md`) |
| B1038 | Clichy: planted bed of the west esplanade |
| B544 | Left of B365/B364 (T246): a relayed player's climb gets no kept speed, no hands along an oblique edge, no reach, no sloped top; needs the message and the server (see B248) |
| B545 | Left of B406 (T246): on pack bodies the bite and the bat in hand are measured on the bench, not looked at; phone chest margin measured against the trunk template, not the mesh; punch with the phone 0.9 cm off; vendor's arm against the hatch |
| B530 | T250: west rows of the garden, alpha-tested layers reach 0.44; crowns between 3.3 and 5 m still turn with the camera. Detail: `PLAN-archive.md` |
| B741 | After T392: give the zones' trees a chosen look (`poserAllure`) and redraw the baked tree shadows on the new outlines |
| B531 | Found in T250: the railing of the east garden gate (by the Tuileries terrace wall, another mesh than the west fence of `bords.ts`) still has fat matte-yellow pyramid tips; give it the slender gilded spearheads of T250 (`GRILLE`) |
| B283 | After T111: the loggia glass mask (1024 × 512) could be stored at half width (about −1.4 MB of GPU memory) if soft glass edges on the pavilions hold up close; each pavilion flank repeats one bay variant three times. |
| B249 | Climbing (T56c): relay the path length and the edge's normal with a gesture (the pose assumes 1.1 m; hands sit off the edge line on oblique approaches). Since 23 Dec also the post's centre and radius and the edge share of a jump down (`px`, `py`, `pr`, `b`): a relayed bollard move is drawn as the one-hand vault, not the leapfrog. |
| B492 | Server (T221, B247): gestures between two people on top. `server/index.ts`: feet within 0.35 m of each other (`memeNiveau`) instead of `low`, height carried in `take`, `npc`, `guard`; then lift the online limits (`niveauDistant`, `findTake`, `npcTarget`) and send the friend message from a top. Detail: `PLAN-archive.md` |
| B362 | After T146: within 0.3 m of a kerb the standing height is a ramp (`groundSmooth`), so soles float or sink by 2.5 to 7 cm there; seen in close-up only. Fix: a step up in time or a height per foot. Detail: `PLAN-archive.md` |
| B2 | Battle-royale style mode, the owner's second gameplay option after free roam |
| B10 | Kerbs: the island and the 8 corner areas are flat paint, cars drive over them freely; decide whether kerbs should slow or block cars |
| B14 | (T119: add each clip with the feature that plays it) The pack also has `Consume`, `Interact`, `PickUp_Table`, `Sitting_*`, `Idle_TalkingPhone_Loop` (B4) and `Driving_Loop` (driver visible in the car, B19). Add them to `CLIPS` in `tools/anim/retarget.py`, about 3 to 6 KB each |
| B25 | Details of the real square not built or approximate: furniture, signs, kerbs, event layer; list (full text: `PLAN-archive.md`) |
| B28 | Pedestrians' answers to emotes are decided on each phone and not relayed, so two players can see the same pedestrian answer differently (the gestures themselves were done in T119) |
| B31 | After T21: **same rules for everyone**: pedestrians should also stop an AI car by standing in its way, take it, drive off and leave it. Looked at in T121, not started: needs a driving mind for NPCs and a server that knows them. Detail: `PLAN-archive.md` |
| B54 | Performance lead (T7 review): opaque objects are sorted by material before depth, so the ground shader runs under most things. `ground.renderOrder` tried twice (1, then 0.5) without a gain: no third try without a measured frame time. Detail: `PLAN-archive.md` |
| B68 | (after B307; detail: PLAN-archive.md, « B68 ») Statues, Marly horses and fountain figures have no faces, hands or drapery: sculpt them offline if the owner wants |
| B77 | After T8, cars: metallic flake in the paint; tint of the far-side windows; draw the supermini at the collision length or give each model its own collision length in `shared/car.ts` (a sim change, needs the owner's agreement); send a brake flag so other players' brake lights do not rely on an estimate |
| B72 | (T130 did the fall forward and the prone get-up) Still open: a real pivot clip, start/stop clips. Neither pack has them: write them with `Body` of `tools/anim/prise.py` (PROGRESS, T129). A forward fall must still raise `tilt` (T116 reads it in `guet.ts`). |
| B102 | (T123: not reached) T40: lay the far blocks out from OpenStreetMap building footprints (today hand-laid from the real plan), and bend the Seine west of the bridge as in reality once T38 shows the water (the pylon bridge sits on a straight river). |
| B100 | T38: car paint reflections are soft because the env map has 128 px cube faces (512 × 256 source; read from the PMREM code, not measured); a 1024 × 512 source would sharpen cloud edges on hoods for about +4.7 MB of GPU memory (estimate, not measured) and a longer PMREM at load: measure on an iPhone before deciding. |
| B110 | T49: tyre smoke and wheel dust (`effects.ts`) cross walls and cars. Scene light and floor fade done by T396. |
| B533 | T251: crash smoke still cuts on walls, posts and other cars (flat squares; the soft alpha only hides part of it): a clip plane per puff, written at birth from the nearest static, would fade it (3 floats per vertex). Puffs take no cast shadow. |
| B112 | T49: baked crown shadows stay still while the crowns sway. T115 tried a shimmer in the ground shader and took it out (it cannot tell tree shade from lamp-post shadows); ways to tell them apart, none nearly free: `PLAN-archive.md`. `sol.test.ts` fails if the ground shader modulates the baked shade. |
| B109 | (T114: fine up to 2.2 m/s) Open: a body coming straight from behind at 2.5 m/s or more still shoves an ambient walker; walkers ignore each other (their segments are disjoint by construction). |
| B117 | T46 follow-up: sharp specks (butts, caps, leaves, grit) and hairline cracks near the camera need about 20 scalar operations per ground pixel (one speck per 1.2 × 0.6 m cell, from the slab hash). Also terraces and lawn shade. Detail: `PLAN-archive.md` | todo | builder-visual | |
| B108 | (hull done in T112) The east half of the square has roadway only in the north-east, so no parked car stands elsewhere there. |
| B284 | T112: outline of parked cars at the 75/80 m switch; the hull could also serve AI and shared cars beyond 120 m; needs the frame-time run. Whole text in `PLAN-archive.md` |
| B323 | T129: the river side of the south pavement is no quay spot: a walking zone on the promenade (full text: `PLAN-archive.md`) | todo |
| B424 | T184: 47 players in view give 356,994 triangles (over 350,000); crowd body for far players, fewer name labels | todo |
| B425 | T184: a change of detail level is still a pop per person (the dissolve of `matFondu` only serves a change of body); give level changes caused by the load the same screen-door dissolve (per-instance `trame`, both levels drawn 0.3 s), and look at the passage frame by frame in a browser | todo |
| B130 | `t5` needs ~20–25 min (renders every frame on purpose; cap 40 min): make it cheaper |
| B259 | T99: check fists, feet, hug arms and bat still land since the body turns at 20 rad/s (browser steps not rerun) |
| B260 | T99: ceilings to set in `test/marche-seuils.json` after a run of `marche` and `anim` (full text: `PLAN-archive.md`) |
| B163 | People pack (T74 review, point 5; hair and skin part done in T100): h3 still has no hair variant and f1 keeps light streaks at the temple under a dark tint; the frame-by-frame look at the level switches (13 m, 30 m), at the swap in view beyond 22 m and at car entry and exit with pack models is not done |
| B172 | Shadows beyond the ground and kerbs (T81): lawns, gardens, far ground, cars, people and barriers do not receive the dynamic shadow; none is nearly free (T115). Whole text in `PLAN-archive.md` |
| B291 | T115: the bands of a pedestrian crossing on the dark south-west asphalt read soft and ragged at the game camera (11 cm per texel, paint sharpening of D-2), seen on the T115 captures at (−97, −22); drawing the bands in the ground shader like the large slabs' joints would need a mask channel |
| B402 | (found in T171) Lying face down, the legs are the clip's and the same for everyone (mirror apart): one knee drawn up for some; the hand beside the head rests on its half-open fingers (needs T313) |
| B644 | T313: no closed fist on the ten fallback profiles (their simplified fingers turn inside out); needs a hand with more rings baked in `tools/humans/` |
| B645 | T313: fist close up is lumpy, half-closed hand makes a ring in a run, held things not gripped, shadow keeps the open hand; worth it only with a closer camera (T160) |
| B756 | T398: the 36 pedestrians (`PLACES`) and the crowd dress without looking at each other, and `PLACES` still counts dark hair colours as different; to redo together (`SOSIES=1`) |
| B775 | T160: from the stage's edge facing the concert audience, up to 460,000 triangles (448,000 before T160; limit 350,000) |
| B778 | T421: back to the church, cornice undersides beyond the player's plane float at the top left; same before T160 |
| B777 | T426: a façade corner hides half of him at (387.9; 1107.3), heading 246–258; at (−104.8; 15.2), heading 36, T396's opened object swaps in one frame |
| B779 | T425: ground under an opened building is one flat colour; zone generators still write the T284 screens; church gate posts (±5, 492) have no solid |
| B237 | Crowd hair is still a helmet beside a full person (PROGRESS T96). T97 dropped by the owner (23 Dec); code kept on `origin/t97-cheveux-foule` (562efb25), not merged. |
| B341 | T64d: from the cabins' door the cube is small: a path of light, or a festival-goer climbing it (full text: `PLAN-archive.md`) | later |
| B343 | T64d: judge on the iPhone the camera that enters the cube, and the 0.18 s the top hides the player (full text: `PLAN-archive.md`) | later |
| B352 | Far-tree pictures (T141): never timed; atlas (+97 KB) to the optional pack if the page must shrink; lamp light on them at night; full text in `PLAN-archive.md` | backlog | — | — |
| B353 | Far-tree pictures (T141): a tree shows the same outline from every side (pictures every 45° would end it); between 38 and 68 m the brightened solid crown is flatter than its picture (a closer hand-over, or the pictures' relief on the far core, would hide it) | backlog | — | — |
| B297 | A person standing in the 2 m shadow of the concert deck is not shaded: the deck is painted after the people's shadow map, so that the singer on it stays in the sun (T118) | backlog | — | — |
| B321 | Driver's bust and car cabin (T128, T177): sleeves and jacket colour, head top, legs, AI driver out at first bat hit, SUV wheel, race suit |
| B464 | T211: in a crowd where all strike, every gesture is a top priority for the detailed bodies and ties among them go past `NEAR_MAX` and the charge ceiling (`personnages/rendu.ts`, `lim` = -1 with `<=`; read in the code, not measured) |
| B412 | Cars at the 32–37 m switch: what is left needs mid-level geometry (tyre and spokes, cabin behind the glass); set aside for fluidity unless the owner finds the switch disturbing. Figures in `voitures.md` |
| B413 | After T177 (AI cars shrink out at street ends): bring the far ends nearer than 130 m to put more of the 14 cars on the square; changes the traffic, needs the owner's go |
| B370 | After T155: concert spectators are 110-triangle skinned bodies at any distance (16,500 triangles from across the square); far ones could take the far silhouettes of `personnages/silhouettes.ts` if raised arms and dance can be hinted. Detail: `PLAN-archive.md` |
| B377 | T155: far silhouette still differs from the crowd body by stance and colour at the hand-over |
| B422 | T183: paint wear on asphalt is the asphalt grain at one scale (a soft speckle); real paint there cracks and lifts in plates of 5 to 20 cm. Needs a low-frequency signal the paint shader does not have without a fourth texture read (`decor/peinture.ts`, `USURE.enrobe`) |
| B423 | T183: measure the paint's shimmer in motion, which nobody has: a short sequence at the game camera walking and driving over a crossing, each frame compared with the next after shifting it by the camera's motion, before and after (`t81.mjs` does it for the far ground band). A rendering test: needs the owner's yes |
| B444 | (T193) 28 draw calls of the square's scenery draw 355 triangles in all (palace, quay and far-ground pieces of under 40 triangles each, seen in the look-back view from the rue Royale): merge them by material; saves the same calls on the square itself |
| B445 | T193: from a zone, cull the square outside the gate's sight corridor (104 to 115 calls looking back) (full text: `PLAN-archive.md`) |
| B442 | (T191) Opening a zone: upload and mipmaps of rue Royale's 1,024 × 2,048 façade atlas are one build step of 182 to 270 ms in the software renderer (limit 30 ms; iPhone unknown). Ways: mipmaps made off the frame, one level per slice, or a narrower atlas. iPhone first |
| B443 | T191: rue Royale look still to do (façades, windows, church, trees, kiosks, steps, night sheet) |
| B549 | (T191, T196) The finished street's five textures are uploaded one per build step; since T192 each waits for a frame without `envoi`, 120 frames at most: never timed on the default page with the 0.99 MB pack. Measure `zones.mjs --parts=defaut` (owner's yes needed), then maybe upload in bands like the packs (also B442) |
| B570 | (T192) At night a zone keeps the day sheets and textures of its own pack (only the square's materials darken): seen nowhere yet, look at both zones at night |
| B572 | (T192) The painted horizon now follows the camera outside the square (`decalagePanorama`, `lointain.ts`): looked at from the east end of the garden only; look at it from the rue Royale and the Madeleine, and from the balloon drifting past the edge |
| B573 | (T192) The garden has no people: `vie.gens` of both zones is empty; strollers on the Grande Allée and people on the chairs round the basin would do most for its life |
| B590 | (T272) Fallback profiles: no painted volume, wash nor sneakers |
| B591 | (T272) Stance: asymmetric feet, a step at each leg change; bake in `retarget.py` |
| B592 | (T272) Women of the crowd stand at 33 cm between 14 and 30 m (`attitudes.ts`) and at 27 cm on the pack bodies inside 14 m: give the crowd the per-body spacing (`ecartDe`) and look at the swap |
| B593 | (T272) After a hug both people take two small steps back to their spread: sample every frame in a browser, and look at standing pedestrians close under several profiles (one seen) |
| B441 | (T190) Standby of the square by distance: from the street looking back, the whole square is drawn. Fade out by distance what cannot be read from 150 m (people, small furniture), never a switch at a line; needed before a zone that uses its 40 draw calls (T192) |
| B449 | (T195) Forced closing (passage, bench) leaves a pedestrian in the street to the square's clamp (found at the gate, out of view); the walkers' grid does not cover a zone west or south of the square |
| B496 | (T230) Winged groups of the garden gate: the rider is hidden between wing and neck and does not read as a person from the square, and the wing reads as a blade, not as feathers; remodel both (rider higher and clear of the wing, feathered edge), within the T230 triangle budget |
| B497 | (T230) Seen from outside a pair at about 35° off its pedestal's axis, a horse group is head-on and reads as a narrow column; give the head-on view a silhouette (forelegs spread sideways, croup and shoulders at different yaws) |
| B490 | T220: the crowd body's coarse level starts at 16 m and shows on people who stand (full text: `PLAN-archive.md`) |
| B491 | After T155 and T220 (rest of B391): at pixel ratio 0.75 the far silhouettes are 3 px blobs whose area varies twofold from image to image for about a third of them |
| B542 | Night left-overs of T255: lamps do not light `t48-relief` nor the kerbs and shine through columns; lit windows pale from 30 to 60 m; far blocks and west gardens too light. Whole text in `PLAN-archive.md` |
| B543 | Found in T255: the night view of the obelisk at 30 m draws 371,821 triangles (364,372 on main before T255; watch level 350,000): find what to drop at night (festival objects, crowd detail) or lower `LAMPE_PIERRE.triangles` and `LOIN.max` |
| B561 | Left of PR #95 (T64c): no test that a lamp the lamplighters keep dark lights no wall pool nor stone; the lamplighters and their lamps not looked at after the merge; the booth reads as a black block from behind |
| B547 | Review of 24 Dec: the coach at the avenue closure is a box with painted windows (with B535). | todo | builder-visual | |
| B754 | Found in T397: the horses' far level (`LOIN`) loses the hind legs and floats; T397 only pushed it from 120 to 200 m. Decimate the near mesh instead | todo | builder-visual | |
| B551 | Left from T257 (review of 24 Dec, rank 10): the south bank seen from (0, −120, −N) is a dark band: a scatter of lit windows (`fenetresLoin` only takes façades facing the obelisk within 460 m) and a few quay lamps with their streak in the Seine, as quads in `nuit-flaques`. | todo | builder-visual | |
| B553 | T258: baked self-shade missing on pack bodies at levels 2 and 3; refit colour bands at the 14 m swap (full text: `PLAN-archive.md`) |
| B557 | After T262: at the 14 m swap a plain top becomes checked in one image (older); the far contrast is 32 % in at the 16 m give-back, not measured (`t83`) |
| B576 | T270, narrowed by T300: a zone parked car still in its place cannot be dented or climbed (once taken it can); needs the server to know their ranks |
| B577 | T270: nobody sits in a zone (no seated pose in the crowd); a seated clip and the packs' benches would give gardens their chairs |
| B584 | (T271) Tuileries basins: people, chairs and the jet are not reflected in the water; the arch stays pale beyond 400 m (fog of the square) |
| B651 | (T302) Behind the Madeleine: the lane crosses the slab's kerb without a dropped kerb; the service way's boom is at its mouth, not at the surveyed lift gate (-31.6, 630.0) |
| B652 | (T302) Flowers and road-side roofs done in pack 17. Left: the City kiosk set is not parsed into real stall and kiosk footprints |
| B656 | (T302) Place de la Madeleine: the slab's north kerb is straight at y = 648 where the survey has it askew (y 642 in the west to 652 in the east); moving it moves the north road, its two crossings, lamps and the cycle track's end |
| B657 | (T302) Flower cards: a bunch is 64 texels of the leaf sheet (soft under 2 m), one-sided (nothing from behind), no row of buckets on the ground before the stalls (the stall's solid would grow 0.3 m); the parapets of the car-park trough are plain boxes |
| B638 | T302: garden statues from scans: threedscans.com has them but shows no licence text; Sketchfab CC BY needs an account |
| B609 | T285: hub lawns beyond x = 600 are flat green planes seen from the garden's east end (`lointain.ts`) |
| B611 | (T293) Former lanes on the palace setts read as pale parallel bands; north raised area (58, 128) plain, 11 levels lighter. |
| B606 | T284: `inst[].large` and `teinte` of tree lots are used by no pack: remove them or use them |
| B607 | T284: at the gate swap far walls show no windows, zone roof line fuller |
| B615 | T288: square's south edge looking north, rue Royale still open: 147 to 154 calls, 370,915 triangles |
| B616 | T288: nothing ties `ZoneCat.ecran` to the pack's real walls (pixel probe not in the suite) |
| B610 | T286: the camera rule reads an overhead-only solid as a column from the ground (`decor/devant.ts`), so a sight line under a canopy also dithers |
| B617 | T294: `vcMetal` ties gloss to metalness: dark paint cannot shine; a glossy non-metal class |
| B618 | T294: truck's baked ground shadow is its old box; awning and sign cast none |
| B613 | T287: tan pack block floats on the south gate pier's back (108.3, -15.6) |
| B614 | T287: hub's far pavilions (`tuileries-loin`) still the old boxes |
| B621 | (T295) The painted skyline does not take the haze's warm bearing. |
| B626 | (T295 look) After a parked car is taken (T300), two small dark blotches stay at the kerb where its nose stood, seen at (−91.5, −56.1) in tree shade; not compared with `main` without T295. |
| B660 | T299: bag straps are one rigid shape for five bodies (worst vertex 3.7 cm off f2's chest, 4.0 cm off f1's back): a fit per body (shear, or strap points moved per model) or straps that follow the clavicles. Lenses are decagons at 1 m: a 12-sided fan without the degenerate centre triangles fits the 90 triangles. |
| B661 | T299: a lighter bag shape beyond about 12 m (needs its own instanced mesh: one draw call per kind, to weigh against the triangles saved per bag); a tote or handbag as a third kind (needs an arm pose). |
| B624 | T296: time the Christmas fir on a phone (alpha-tested palms fill the screen at 5 m); add the view to `test/ab.mjs`. |
| B619 | T297: digger cab panes are dark mirrors (seat seen from the front only); coach and van glazing shows nothing inside |
| B640 | T340: at the game camera only the speaker's moving arm reads; lever left: a closer or lower camera by a group |
| B500 | T231, Christmas world: the greenery on the Tuileries wall (`verdureMur`, `lointain.ts`) reads as teal faceted crystals beside the white trees (east side); use the frost tone |
| B504 | T233, T250: soft leaves within 11 m: 1024 px atlas or fine leaf grain, measured (full text: `PLAN-archive.md`) |
| B537 | Found in T253: Christmas world, game camera at (36, 14) facing north: a flat dark green triangle fills mid-frame, before and after T253 (`planches/T253/4-nuit-noel-avant-apres.jpg`, last row). | todo | builder-visual | |
| B554 | T263: the plain grey strip behind the Tuileries wall when the camera is in the garden (gravel or planted border, nearly free), and the wall's top floating like a slab seen from a balloon at (118, 45), 12 m up | later |
| B555 | T263: a parked car hides the player behind it (28 % at (−92.9, −49.1, π)); should parked cars follow `decor/devant.ts`? (dark stage and mosaic: done, T290) | later |
| B600 | T281: AI lanes stop at y = 302. |
| B646 | T341: a rim sitter who cannot get down straight ahead still drifts down; a rim pair seemed to hug while seated (seen once, not reproduced) |
| B692 | T351 : la foule ambiante ne danse pas au concert ; il faut une boucle de danse sur l'horloge musicale dans `concert.ts` (corps de foule et personnes entières, téléphones, attitudes, sortie de foule) |
| B694 | T352: without the people pack, crowd and full bodies differ when getting up or sitting down |
| B630 | T300: the server should keep which parked place a spare slot holds (snapshot `src`, its own return rule), so late joiners never see a duplicate and abandoned square cars go home online; needs a republished server |
| B631 | T300: only 4 spare slots for taken AI and parked cars; raising it changes `CAR_SLOTS`, so server and page together |
| B634 | T301: no sitting on the square's bus shelter benches nor the garden's low armchairs (baked, no position in the pack): add rows to `SIEGES_PLACE`, pack positions for the armchairs |
| B635 | T301: the pack does not say which garden bench is stone (no backrest): the rule treats all as backed (no climbing from behind); record it at the next pack rebuild |
| B662 | T303: h4's sleeves, f3's top hem: one tint too few (`pack.py`) |
| B671 | T325, close up: spoked wheels, brake discs, cables, levers, see-through screen (a transparent draw call), lamps at night, far boxes closer to the near outline; erase a knocked-over one's baked shadow; a few more on the north and west pavements |
| B653 | T320: the garden's low armchairs are in the pack (`fauteuil` rows) but not offered: the upright sitting pose hovers above their tilted seat; they need a reclined pose |
| B654 | T320: garden figures: blank faces, mitten hands, marble grain too faint; the 34 m switch was not sampled frame by frame |
| B655 | T320: far lawn beds east of x = 600 are our own rectangles, not the surveyed outlines; the look changes at x = 612 where the pack's flowers stop |
| B667 | T321: bins, racks, camera masts, gate posts untouched |
| B668 | T321: stairwell: nobody walks down; snow to the bottom. Red night walls and dotted lid fixed 25 Dec, not reviewed |

- B648 (T298) Second visit: the player's model files, read from the Cache API within 0.4 s (`ATTENTE_MS`), fell back to the network in a loaded emulated run (1.2 MB again): patient or earlier read, never holding the start.
- B649 (T298) A tap before the game is ready starts with two people models; all five would add about 0.3 s (95 ms measured per model): left as is (orchestrator, 25 Dec). Not looked at: the first seconds at night, at Christmas and on return from another world.
| B672 | T326: the relay should hold the scooters' places (late joiners, two phones disagreeing) and take a rider's hit on another player | later |
| B673 | T326: selfie camera and emote gestures while riding (the camera can turn round a stopped rider with no phone); pedestrians do not ride | later |
| B676 | T325: parked scooters and motorbikes in the rue Royale (placed by the zone's pack; `DEUX_ROUES` and `decor/deux-roues.ts` are square only) |
| B712 | Caméra à pied sans collision (T361) | todo |
| B713 | Triangles des Tuileries presque au plafond (T361) | todo |
| B762 | (T431) Near people cost four calls per model: body and hair, each also in the shadow map (16 of the 28 people calls at the start) | later |
| B743 | `festival-tentacules` and `festival-feux` (35,858 triangles, rewritten each frame) are sent whole: sort their parts by view | todo |
| B744 | Crowd bodies in the shade by day: dark tops about twice too light (linear) against the full person (T391) | todo |
| B639 | T303: no truly fat body yet | later |
| B737 | T382 : sol de Tronchet à 37 cm par texel en travers (46 avant T384), budget des textures à 88 % | todo |
| B746 | Christmas without the people pack: the ten fallback bodies keep bare arms and legs (T393) | todo |
| B798 | T436: at Christmas the chequered lap start line (`casesDepart`) shows through the ice by the fir like a paving fault: frost it over | todo |
| B802 | (T438) Far gables: one shared painting | todo |
| B803 | (T438) Lit palace doors dim at night (`fenetres-nuit.ts`) | todo |
| B740 | T384 : Tronchet, bossages du n° 7 peu lisibles à l'ombre, branches hautes encore claires | todo |
| B785 | T402 : aux portes des rues en chaîne, voitures garées, passants et passages peints de la rue voisine n'apparaissent qu'à l'ouverture (sauf le passage de la porte du Havre) | todo |
| B788 | T442 : troncs à quatre pans dans la vue lointaine de `royale` et les vues de retour (`troncs_proches`) | todo |
| B789 | Points noirs sur la chaussée à (300 ; 1106) cap 284 (rendu logiciel) | todo |
| B790 | (T432) Inside the concert audience, (72, −72) at 90° and 135°: 368,000 to 408,000 triangles, some 175,000 of them people. Idea: far shapes for `ornements` |
| B748 | T402 : `haussmann` à 40 appels sur 40 et 97 % des triangles : réunir des feuilles de peinture avant tout ajout | todo |
| B714 | Église, terrasses à massifs et semis de statues encore hors de la bibliothèque des lieux (T363) | todo |
| B716 | T363 : avant un lieu au sud, découper le lointain rive gauche (`lointain-ville`, `t210-massifs`) en pièces remplaçables | todo |
| B717 | T363 : brouillon `rue` autour d'une place à monument : façades et voitures manquent derrière | todo |
| B722 | T371: re-bake the 300-triangle crowd bodies: their switch shows (h4) | todo |
| B816 | (T444) `hd.mjs` décrit encore l'ancien départ ; finesse au minimum, les photos lient 19 programmes en jeu | todo |
| B824 | (T474) Eight programs differ only by one instance: share them (−5 % of shader code) | todo |
| B825 | (T474) Original materials of the photos: 17 programs, 10 %, only if photos are withdrawn | todo |
| B839 | (T531) `lieu`: 1.2 s waits for a barrier nobody sees | todo |
| B840 | (T531) Open the sound before JOUER's tap | todo |
| B856 | (T555) Notables to draw first: Assumption (`royale`) | todo |
| B857 | (T555) Then the rank 2 ones marked B857 in `tools/lieux/*/notables.json`: belfry, theatres, statues | todo |
| B896 | (T568) Ferns round the bronze tree | todo |
| B864 | (T561) `champs`, first: Grand Palais porch, gilded bridge, Coq gate, Marigny (false block there), Clemenceau, de Gaulle | todo |
| B866 | (T563) Parent and child packs read each other: a new version needs a copy first | todo |
| B867 | (T563) Racks show before bikes behind a barrier | todo |
| B865 | (T561) `champs`, then: four garden pavilions, Jean Moulin (1,000 triangles left) | todo |
| B904 | (T572) `champs`: climb the palace steps (flat world: raised floor or gesture) | todo |
| B906 | (T573) `champs`: Petit Palais porch, (-481 ; -140) heading 225: the raised camera sees sky through missing faces of the pack | todo |
| B1062 | (T581) `havre`: mansards with round windows south of it; free 1,500 triangles first | todo |
| B870 | (T490) notables marked B870 (`notables.json`): Olympic cauldron, Mort de Laïs, caryatids, pediments | todo |

## For later: multiplayer and server deployment

Owner, 23 Dec: everything about multiplayer and the server deployment is for later. Nobody starts a row of this section until he says so. Actions already relayed must not be broken by other work, but nothing new is built or tested for them.

| ID | What | Status |
|---|---|---|
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones. Needs T156 | later |
| B205 | Server trusts too much (PR #11): `obst` (a driver at rest can wreck a distant free car), `coup` does not tie the hit point to the player's side, `batte` relays its gesture with no range check. | later |
| B372 | Wake-up time of the Render server seen from an iPhone (asleep after 15 min; about a minute announced). The rest of this row was checked on 24 Dec (`reseau.md`). | later |
| B233 | Before a deployment: the 26 night solids exist on the night player's phone only, others are seen going through them (T64c). | later |
| B116 | Multiplayer: since T54 the online lap board (top 5) and the player count show only with `?debug`; bring back a discreet, player-facing version when a server is deployed (T9). | later |
| B6 | Lap leaderboard kept on the server | later |
| B7 | Install as a home-screen app (manifest, icons) once hosted on a real URL | later |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `client/src/jeu/rendu.ts`) is no longer read by the animation, which measures distance itself; remove it when the protocol is next touched | later |
| B41 | T24: spectators taken out of the concert crowd are local to each phone; relay if the owner wants it (full text: `PLAN-archive.md`) | later |
| B74 | Shared crowd: pedestrians are simulated on each phone, so in multiplayer nobody sees the same pedestrian at the same place (punch, takedown and hug on a … (suite: PLAN-archive.md) | later |
| B81 | After T28: a player taking down a pedestrian online (or a pedestrian taking down a player) is not shown as a ground takedown on the other phones: they see the old standing gesture (`npc` relay). Relay the duo for pedestrians too | later |
| B82 | After T28: online, the attacker starts the takedown at once and the others start it when the relay arrives (no clock sync, no blend from main's `net.local`/lunge): the two bodies can be off by the network delay; port main's clock if it shows | later |
| B83 | After T28: a friend (T22) defending me against another player kicks instead of taking down (a pedestrian ground takedown on a remote player is not relayed) | later |
| B84 | After T28: an AI car hitting a ground takedown is judged on each phone from the shared anchor; a player's car hitting a remote pair ends it only on the driver's and the hit player's phones | later |
| B86 | On a phone, a pedestrian can stand inside a remote player: remote players don't push local pedestrians (from the T24 builder) | later |
| B90 | Pseudo (T35): no bad-word filter on typed names; decide with the owner before a public server (T9, T10) | later |
| B92 | Multiplayer: a remote player's name label texture (256×64) is created when they join, a first-use upload in play (T34 covers solo only): pool the labels or use one atlas | later |
| B105 | Running hug between two players: the goal is frozen on the other's delayed position, so under load they can stop farther apart than planned (0.84 m seen; end of gesture at 0.60 m once in three runs). `multi.mjs` tolerates it, the cause remains | later |
| B106 | T39 review: AI traffic is server-owned, so one idle player standing under a lifted gate holds a whole lane for everyone (the gate stays up). Needs a rule: the car goes around, or the gate ignores an idle player. | later |
| B111 | T49: another player's car smoke is deduced from its position only (state carries no speed); add a `multi` check with a sliding remote car seen from the second client. | later |
| B179 | Un serveur qui répond à une demande de voiture après 1,5 s : la réponse est ignorée par le client, la voiture reste au nom du joueur (déjà sur main). | later |
| B202 | `multi.mjs` hung for 20 min on 22 Dec, cause not found (T86 stopped optimising it). Before T9: bound every wait with a message saying what was awaited. | later |
| B248 | Climbing online (review of T56b): a relayed short step-over is cut (`client/src/jeu/escalade.ts`, `onGrimpe`), the server does not limit end messages (`server/index.ts`, `grimpe`), heights above 2.3 m are refused (night cube), a relayed run loses its speed (T246); `multi` never run with climbing. Detail: `PLAN-archive.md` | later |
| B466 | (T212) `test/t80.mjs` still checks the T88 fringes, which no longer exist (lines 97–128, 155–156, 219–221 read `t88-franges`; line 221 throws; its start-fill check was already stale since T141): rewrite these checks for the pictures and shields when a rendering run is agreed |
| B467 | T212: from the balloon the gardens read as separate pale crowns; far masses cost 0.31 layer (full text: `PLAN-archive.md`) |
| B375 | Public-repo guard (T157): the content of old file versions was read for `origin/main` only (`--historique`, 217 s, nothing found); the other remote branches (126 on 23 Dec) were checked for commit addresses and messages, not for file content |
| B378 | Carried things in a hug or a hold (T158): they fade out for both people instead of being avoided; make the partner's hands land on the backpack (the hug's trunk template of `calin.ts` grown by the bag) so the bag can stay |
| B379 | Patterns and carried things on the ten fallback profiles (T158: pack bodies only; without the pack nobody has a pattern or an object, nor the player his jersey) |
| B382 | Server: joining and leaving in a loop starves it: a cadence on `bonjour`, or props in one message (full text: `PLAN-archive.md`) | T156 review, 24 Dec |
| B383 | Server: the 24 h traffic guard counts HTTP answers too, so a `GET /health` loop can lock players out: count sockets only (full text: `PLAN-archive.md`) | T156 review, 24 Dec |
| B627 | T316: reserve passers-by of a zone and seated people who saw a blow do not step away | later |
| B664 | A person who talks, at the 14/16 m body swap: a hand moves up to 11 cm in the swap frame at some instants of the talk loop (same on the base without T304; bench, two people) | later |
| B690 | T350: zone passers-by given loop 4 (`vie-zones.ts`) keep one frozen image beyond 14 m: give them a turn of talk |
| B691 | T350: listeners turn only the head, never step or turn the body to the new speaker |
| B697 | T353 : suiveur collé à son meneur (< 0,3 m) jusqu'à 20 s ; empreintes à refaire |
| B776 | Scuffles differ between phones if started at once | later |
| B771 | Walkers cross a scuffling pair | later |
| B770 | No strike or hug on a kick scooter rider (`meBody.lock`, T413) | later |
| B772 | T194: hide the rue Royale lane end from the crossing and the last 45 m of the street too (deeper cross street: move the separators, extend the area) | todo |
| B773 | File 1 stays away while a car is left in the corner exit: another way back | todo |
| B780 | T410: passers-by walk through the crêpe queue | later |
| B702 | Scenery look of 25 Dec, the rest: blind gables; leaf bits in the sky, rue Royale planes | later |
| B751 | (T395, T430: cars cut the beam) Headlamps: trees, hedges, thin fences and signs stay dark; people do not stop the beam | later |
| B784 | T412: zone strollers only use the seats of those seated at load (28, 8), other chairs stay empty; no walker spawns near the Madeleine, so the same sitters return in a long session | later |
| B786 | Rue du Havre is asked for only once the gate of rue Tronchet is out of sight: up to 7 s of wait at its barrier | todo |
| B792 | MONTER shows for half a second when sprinting past a car (T433) | later |
| B380 | After T159: the pediments' tympana are flat triangles with a baked shadow; the real ones carry sculpted groups. About ten pixels high at the game camera: try a relief painted in a small texture or vertex colours, judged at 30 m; no new draw call. |
| B381 | After T159: the greenery drapes on the Tuileries wall (`verdureMur`) and the garden masses right behind it keep polygonal outlines at 25 m. A leaf fringe on their outline as for the first tree rows (T88) would soften them; alpha-tested, so to be timed on the wall view (`t111-mur`) first. |
| B386 | `check --fast` under 1 min: computation, imports, shards (full text: `PLAN-archive.md`) | |
| B541 | `camion-porte.test.ts` takes 40 s, fails under load: shorten or split its runs, do not raise the limit (full text: `PLAN-archive.md`) |
| B512 | After T241: phone in hand for the player (pose and box exist, `Pose.tel`); only the button and when it is put away are missing |
| B522 | Found in T243: `test/lien.test.mjs` failed twice in three `--fast` runs on a loaded Mac, on two different tests (`/health` answered « not found », SIGTERM closed with 1006); 19 of 19 twice alone and green on the next run | later |
| B574 | Found in T260: the rue Royale zone was judged on single software captures. Frame time on the views it fills most (street at y 230, flower market, back from mid-street; 80 tree copies, 206 solids) and a night look are not done: ask the owner |
| B575 | Found in T260, tree part done by T271 (narrow copies): windows in relief north of the crossing (after B580) |
| B595 | Zones: rue Royale railing at x 27.4 (y 560–600) and lamp at (−60.2, 596) said to cross the hero; not reproduced (T290, captures) | later |
| B819 | (T510) Christmas with the people pack not measured (400k triangles); hatched rink snow bank; grey stadium side walls; biathlon knock-down while aiming not handled | todo |
| B900 | (T570) Shops left out: Café Grenat, rue Auber, works at s 110–165 | todo |
| B908 | (T575) Sit on the six `Salon` seats | todo |
| B901 | (T570) `caches.py` for other full packs (`champs` done) | todo |
| B923 | (T715) `fayette` first box must turn 31° from `opera`'s gate; Le Peletier photos missing | todo |
| B898 | (T569) `brouillon.py`: shop on a wall under 7 m opens a hole (`vides` stale), fixed for `commerces_est` only | todo |
| B914 | T710: no way to jump to a far place; ask the owner whether a menu "go to" is wanted (2.2 km from `opera`'s gate to the end of rue de Maubeuge) | todo |
| B1021 | T710: between `opera` and `garnier`, seen from (415 ; 1055) towards 40°, a dark façade slab whose foot is cut on the slant stands in front of the corner building (already there before the merge) | todo |
| B1027 | T720b: 10 joins of 30 blocked (`PROGRESS.md`): `pepiniere` (-351 ; 1025) a car sticks; `haussmann`, `augustin`, `havre`, `opera`/`garnier`, `louvre` with `rohan`, `carrousel` | todo |
| B1098 | (B1070) mâts du pont du Carrousel (`pylone`, `quais.py`) : plus sombres que le vert-de-gris des photos ; `galerie` puis `louvre` à rebâtir | todo |
| B1120 | (T580) Night at the Louvre: never looked at (courtyard, shop windows, quays) | todo |
| B1121 | (T580) Cour Carrée: caryatids illegible, three identical pediments | todo |
| B1122 | (T580) Louvre quays: lower walkers stand still; no bus stops or terraces | todo |
| B1057 | Godot south of Sèze: nos. 1–4 out of reach, bare corner (`vignon.md`) | todo |
| B1058 | Godot shops misplaced, Grainette (`vignon.md`) | todo |
| B1059 | Beside Godot no. 8: nos. 6, 10 and its door unlike the photo (`vignon.md`) | todo |
| B1028 | `havre`→`amsterdam`: far façades at 7–14 m; `pepiniere-sol` (-154 ; 1162): not seen | todo |
| B1031 | T715: walls of a neighbour inside an open place, 28 pairs named in `t715-murs`; worst: `rohan`→`tuileries`, `royale`→`malesherbes`, `rivoli`→`carrousel`, `augustin`→`havre` | todo |
| B1032 | T726: 151 draw calls at (58 ; 659), one pass for shop glass would save about 3; rebuild `havre` (18 old vertices, `t402`); bare horizon at the end of rue Saint-Lazare while `havre` is not loaded; a tight car turn out of rue Tronchet hits the lamp-post (8.1 ; 889) | todo |
| B921 | (T714) Maubeuge y 2540–2950: no recent street photo (none at 2540–2650, 2020 after); redo shop fronts when some exist | todo |
| B1078 | (T710) `havre` v21 and `haussmann` v21: rebuilding them with unchanged tools gives another pack (neighbour views and some posts older than the tools; `haussmann` also has `opera` v14 to pick up): rebuild both with `--tours`, bump, compare | todo |
| B1112 | (B1101) Loose leaf tufts, small trees: shared model, 19 packs | todo |
| B1113 | (B1101) Façade piece drawn twice, 8 cm apart, `maubeuge3` (-58; 417) | todo |
| B1085 | (T738) Ouvrir `paix` : raccord avec `vendome` (`docs/lieux/paix.md`), bras Capucines/Casanova et hôtels d'angle | todo |
| B925 | T650: a place added after a server redeploy at `ZONES_PROTO` 12 opens on a server that lacks it: redeploy after all six, or raise the level | todo |
| B1063 | (T733) Grand Prix online | todo |
| B1064 | (T733) browser test of it | todo |
