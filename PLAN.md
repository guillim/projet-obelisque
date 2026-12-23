# Projet Obélisque — shared plan

The single place where every agent working on this project reads what is done, what is next, and who is on what. `CLAUDE.md` and `docs/domaines/` explain why; this file says what is open and who is on it. What is finished (done list, log, closed backlog, past decisions) is in `PLAN-archive.md`. `PROGRESS.md` keeps the detailed technical log of each pass.

## How to use this file

1. **Read** `CLAUDE.md`, then only your task's row: `grep -n '^| T18 ' PLAN.md`, then the `docs/domaines/` files of the paths you will touch (table in `CLAUDE.md`). Do not read the whole file.
2. **Claim** a task before starting: set `Status` to `doing` and put your name in `Owner`. Commit that change first, so two agents never take the same task.
3. **One task, one owner.** If you need a piece of someone else's task, add a note under it instead of editing their work.
4. **Finish** by setting `Status` to `review` or `blocked` (`docs.mjs` refuses a `done` row here), with `Result` in at most 600 characters (state, what remains, limits), and add a line to the top of "Log" in `PLAN-archive.md` (never here). Never paste long results in a row: the detail goes to the task's section of `PROGRESS.md`.
5. When a task is merged, the orchestrator (or the merger) moves its row to "Tâches terminées" in `PLAN-archive.md` and adds one line at the top of "Done" there; nothing about it stays in this file. A backlog row that is settled moves to "Backlog clos" there with its reason; if an idea remains, a short row keeps it here under the same ID. `node test/docs.mjs` fails above 50,000 bytes.
6. **New ideas** go in the backlog (one line, at most 200 characters) under an ID reserved for you in your brief; never pick one yourself (the orchestrator gives them out, `CLAUDE.md` §9). No reserved ID left: put the line in your report instead. Do not start them unless the owner or the orchestrator ordered them into "Next".
7. **Never mark `done` on trust.** `done` means the checks in `CLAUDE.md` section 7 ran and passed. If something was only checked in emulation, say so.

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`.

## Waiting on the owner

| ID | What | Since |
|---|---|---|
| H1 | Play the latest build on iPhone and give new percentages for characters and environment (about 40 % each on 16 Dec). What he has not tried yet: `CLAUDE.md` §2 | 16 Dec |
| H6 | T98: hitting a pedestrian at 45 to 60 km/h now slows the car by about 13 km/h more, one second later, than before (`shared/contacts.ts`, braking on the body). Too heavy, or right? | 23 Dec |
| H7 | T101: set Settings → Pages → Source to "GitHub Actions", once (until then "publier" fails on each push to `main`); then have the blog's link updated to https://guillim.github.io/projet-obelisque/ when you want it | 23 Dec |
| H5 | His time on the 14 coins and his view on the course length | earlier |

## Next (ordered)

The owner's current direction (22 Dec): realistic people first, then the square (T72), without losing fluidity or page lightness.

| ID | Task | Status | Owner | Notes |
|---|---|---|---|---|
| T72 | **Realistic people, then the square** (owner, 22 Dec: "pedestrians, for instance, look really bad. Even the main character looks pretty bad"; cars, fluidity and gameplay are what he likes) | doing | orchestrator | Adjust, no rewrite, stay on WebGL2. Owner's limits: judged on a recent iPhone; same start, at most 15 MB loaded after play starts; crowd size stays, far detail gives way first; no character customisation; MIT files allowed if needed; reference shots never enter the repo. Done: people (T73–T78, T83, T89), trees and sky (T80, T88), ground (T81), façades (T84). Second look, 23 Dec, what cheapens the picture most: flat light, ground, buttons, tree outlines, palace stone and glass → T91, T92, T93, then trees as flat pictures past 30 m and paler palace stone. First notes: `PLAN-archive.md`, "T72, premières notes" |
| T113 | **Quality guard and phone bench lot** (backlog, owner 23 Dec: "the whole backlog tackled during the night, one PR after the other"): B224, B223, B261, B171. | review | builder | Branch `t113-garde`. Places rise only after 6 s at a ratio that allows it (drop unchanged); bench settles them before freezing and has a sixth view at the gardens; guard-to-places wiring tested on the real loop; bench: progress, cuts on view lines, no 45 s wait with photos set aside and ratio at minimum, ARRÊTER tested; `?feuilles=0` hides the leaf cards. No rendering test run; nothing seen in a browser or on a phone. |
| T100 | **Hair and ears of the detailed people** (step of T72, picked 23 Dec by the orchestrator; absorbs the hair and skin part of B163): white or greenish ears, wrong-colour patches in the hair, blocky curls on the full bodies. Must show at the game camera (T97 was dropped by the owner because it barely did), no frame cost, pack at most +1 MB | doing | builder-visual | branch `t100-cheveux-oreilles`; backlog IDs B270, B271 |
| T101 | **Publish by itself** (owner, 23 Dec: this repository as a GitHub page, deployed after each commit, quick tests in CI, `main` unprotected, blog untouched). `.github/workflows/publication.yml`: tsc, vitest, build on PRs and `main`; `main` publishes to `guillim.github.io/projet-obelisque/`; docs check apart, never holds it. File list checked on PRs too. PR 16, first run on GitHub green. `actionlint` clean. Left: merge, H7. Not verified: publication and the page online. No browser test: a visual defect can go live | review | builder-gameplay | branch `claude/trusting-albattani-2kqu7b` |
| T110 | **Interface and cleanup lot from the backlog** (owner, 23 Dec: the whole backlog tackled during the night, one PR after the other): B18, B23, B35, B122, B127, B201, B229 | review | builder | branch `t110-interface`: B18, B23, B122, B127, B201, B229 done, B35 already settled. Rendering tests not run (`hud`, `t48`); interface seen on emulated 568×320 and 667×375 only |
| T116 | **Sounds of bodies** (B1): footsteps, crowd murmur, falls. Done: my steps and those of the 2 nearest walkers in time with the drawn feet (17 ms at worst in vitest), tone by ground, soft thump of anyone falling, murmur by people within 14 m; no new node per sound. Punch/kick sounds unchanged. Never listened to (levels and tones to judge by ear); no rendering test; detail `docs/domaines/jeu.md` | review | builder | branch `t116-sons` |
| T111 | **Façades and stone lot from the backlog** (owner, 23 Dec, "the whole backlog tackled during the night"): B101, B236, B198, B199, B235, B53 | review | builder-visual | branch `t111-facades`. Done: loggia windows centred on their columns, four bay variants read by UVs, unsettled bond on the east wall, quay and bridge in pale stone with joints, T95 sun tint baked on far blocks. No draw call more, +1 shader program (+2 with the photo pack), page +1,802 bytes, about +4.2 MB GPU (computed). Not run: rendering tests, frame time (`ab` views `f-t111-quai`, `t111-mur` added). Limits in `decor.md`; B282, B283 |
| T64d | **Climbable rainbow cube and techno** (T64, after T64c). A huge cube with rainbow lights that the player can climb with the moves of T56, techno music around it. | todo | — | T56 is merged (23 Dec): ready to start. Procedural music like the concert's. |

## Backlog (not ordered, not started)

Closed rows, each with its reason: "Backlog clos" in `PLAN-archive.md`.

| ID | Idea |
|---|---|
| B229 | (done in T110: lighter tints, hug message in the dark glass; owner to judge.) `#lull` (pink vignette) and `#hitfx` are the last loud interface elements after T93. |
| B229 | `#lull` (pink vignette) and `#hitfx` are the last loud interface elements after T93. |
| B292 | Punch, kick and takedown sounds are not attenuated by distance when neither side is me (`jeu/coups.ts`, `jeu/plaquage.ts`). |
| B293 | The ambient crowd's walkers have no footsteps (T116): they are drawn as crowd, without a stride phase to read. |
| B222 | Frame time, draw calls and triangles never measured with the looping (its mesh casts shadows) and the ridden motorbike in view (T90, rule 3b). Rendering test: only after the owner's yes. |
| B231 | Night festival frame time not proven (T64c): 1.066–1.085 × day, limit 1.05; `nuit.mjs` limit raised by the PR, not confirmed by the owner. The same code read 1.087 then 1.021 depending on load: count GPU work instead of time. Savings listed in PROGRESS T64c. Measure only after his yes |
| B232 | Ambient crowd ignores the festival pieces: 2 people inside the robot stage on arrival at night (simulation, T64c). |
| B234 | Per-frame allocations of the festival and the drone dragon (PROGRESS T64c). |
| B235 | (done in T111) After T95: quay and bridge (`sud.ts`) take the stone's sun tint but keep sandy vertex colours; the far blocks' tile and skyline stone were paled by constants only (`lointain.ts`), their baked sun is untouched. |
| B236 | (done in T111) After T95: every loggia bay is one texture, so curtains and bright panes repeat 13 times; vary them per bay (wider texture or a per-bay term in the shader). |
| B282 | After T111: the far temple, the far monuments and the far-bank palace keep sandy or beige tints (`CLAIR`, `RIVE` in `lointain.ts`), and the far city's baked light is still at T36's levels (sun 2.7, old shadow share) while the square is at T91's. |
| B283 | After T111: the loggia glass mask (1024 × 512) could be stored at half width (about −1.4 MB of GPU memory) if soft glass edges on the pavilions hold up close; each pavilion flank repeats one bay variant three times. |
| B245 | North balustrade and the bus shelter at about (-27, 121) leave 0.79 m: a walker is squeezed 5 cm into the balustrade (found by the T56a sweep, older than T56). |
| B246 | Climbing (T56a; narrowed by T56c on 23 Dec: cars fitted to the meshes, balustrade rail set to its drawn 1.08 m where hands were 16.5 cm above it, post 0.67 m, none re-measured after): hands 9–12 cm below the Heras fence top; toes 5–8 cm into the stage deck at the end of the climb; the city car's bonnet hard to reach from front and rear (its standing strip is 0.3 m long); toes up to about 5 cm above the sloped bonnet; feet on cars not re-measured standing; stone blocks not checked; island ground adds 0.1 m that the rule ignores (bollard heads read 0.88 to 0.905 m above it). |
| B249 | Climbing (T56c): relay the path length and the edge's normal with a gesture (a relayed player's pose assumes 1.1 m; hands are set along the perpendicular of the gesture, off the edge line on oblique approaches). Since 23 Dec also the post's centre and radius and the edge share of a jump down (`px`, `py`, `pr`, `b`): a relayed player's bollard move is drawn as the one-hand vault, not the leapfrog. |
| B250 | Climbing poses (T56c): a hand moves 17.6 cm per 120 Hz image at the start of a running vault (15.6 for an ordinary stop), hands and feet 12 cm at the start of a running leapfrog (bench with the running clip; 6 cm for the clip alone); the leapfrog is stiff (ankles 0.9 m apart, trunk hunched until the hands let go, arms back to the clip at once); arms during the jump down, hand orientation on the edge; vault, bonnet and block sheets not judged close up on several profiles. |
| B247 | Climbing (T56b): two people at nearly the same height (both on the stage) cannot punch, kick, hug or be knocked off; every gesture is locked on top. |
| B280 | Drawn ground against where bodies stand (seen by rays in T56c, 23 Dec, not looked at): the surface reads 0.03 m beside the parked cars and on parts of the plaza, 0.13 m on the pavement at bollard 73, while bodies stand at 0 and 0.1 m: are soles 3 cm in the ground there? |
| B235 | After T95: quay and bridge (`sud.ts`) take the stone's sun tint but keep sandy vertex colours; the far blocks' tile and skyline stone were paled by constants only (`lointain.ts`), their baked sun is untouched. |
| B236 | After T95: every loggia bay is one texture, so curtains and bright panes repeat 13 times; vary them per bay (wider texture or a per-bay term in the shader). |
| B1 | (done in T116) Sounds for footsteps, crowd, impacts on people |
| B2 | Battle-royale style mode, the owner's second gameplay option after free roam |
| B4 | More pedestrians behaviours: phone in hand, sitting somewhere (the real square has no benches) |
| B28 | After T23: body gesture with the emote (wave for "bonjour", a few dance steps for "danse") from the CC0 pack, through `tools/anim/retarget.py` (left out to avoid a conflict with T20's retarget work). Pedestrians' emote answers are decided on each phone and not relayed, so two players can see a pedestrian answer differently |
| B10 | Kerbs: the island and the 8 corner areas are flat paint, cars drive over them freely; decide whether kerbs should slow or block cars |
| B14 | After T2: the pack also has `Sitting_*`, `Idle_TalkingPhone_Loop` (B4) and `Driving_Loop` (driver visible in the car, B19). Add them to `CLIPS` in `tools/anim/retarget.py`, about 3 to 6 KB each |
| B17 | After T15: AI cars U-turn in rue Royale about 60–85 m north of the square (seen far off through the street); they never enter from or leave by the bridge or the Champs-Élysées. A spawn/despawn scheme off-screen would allow real through-traffic (bridge ↔ rue Royale) |
| B18 | (done in T110: comment rewritten (coins no longer tied to lanes).) Comment of `COINS` in `shared/proto.ts` still says "sur l'anneau entre les deux files", from before the T15 traffic scheme: correct it |
| B19 | A visible driver behind the transparent glass: seat the player's character, and a pedestrian profile in each traffic car, with a sitting pose (`Driving_Loop`, B14; needs the movement side). Also: remove the small ledge between the rear glass and the tail deck on both models |
| B25 | Details of the real square not built, or only approximate: small furniture, signal boxes, lane separators, planters, plaques, stickers, LED masts, lowered kerbs, kerb line, event layer. Lists: rows B12, B24, B25, B29, B30, B32, B36 of "Triage of 23 Dec" in `PLAN-archive.md` |
| B23 | (done in T110: driving hint added.) (numbered B17 on `main`) After T17: the joystick hint (`#joyhint`) shows only ◀ ▶ and disappears after the first touch on foot, so the car's forward/back axis is never hinted on screen; add a ▲ ▼ hint the first time the player drives |
| B26 | Closed fist when punching or running: every body has one relaxed hand baked in. Needs a finger bone or a second hand shape in `tools/humans/proches/` |
| B31 | After T21 (review): **same rules for everyone** — pedestrians should also be able to stop an AI car by standing in its way and take it (and drive off, then leave it), like the player. Needs a driving mind for NPCs and, online, a server that knows the pedestrians (today they are client-side, so server traffic stops only for players) |
| B33 | After the T25 review fixes: the pavilions' solid footprint is an axis-aligned 3.5 m box while the mesh is turned towards the obelisk (−45° to −61°), so its corners stick out about 1 m beyond the footprint on foot and in flight; use oriented boxes in `STATICS` |
| B34 | After the T25 review fixes: below 1.2 m a descending body ignores cars and other people (it lands and is then pushed out at ground level like a walker); the balloon string stays vertical |
| B35 | (done in T110: already settled by T93: `.pedal` has no `font:` shorthand any more.) `.pedal` in `client/index.html` uses `inherit` inside the `font:` shorthand, which is invalid and drops the whole declaration |
| B38 | After T26: no bite of the crêpe, no serving gesture by the vendor; queue and crêpes are local to each phone like the pedestrians, and other players' crêpes are not shown (not relayed) |
| B42 | Concert spectators slide when pushed: no step, no turn towards who pushes |
| B43 | After T24, behaviour: pedestrians never join the concert crowd itself, spontaneous NPC hugs and fights never involve spectators, the crowd keeps dancing during a fight next to it |
| B53 | (done in T111) Bridge, quays and piers are still flat stone with no joints (`vcFlat` in `client/src/decor/sud.ts`) |
| B54 | Performance lead (found in the T7 review): three.js sorts opaque objects by material id before depth, so every material created after `groundMat` (`client/src/decor/sol.ts`) is drawn after the ground and the ground shader (the costliest) runs under it. Creating the basin material before the ground removed a +15 % on a basin close-up. Audit the big occluders (pavilions, palaces, trees, people, cars): create their materials before `groundMat`. Setting `ground.renderOrder = 1` globally was tried: no clear gain, noisy |
| B51 | After T11: load time not reduced. Convert the ground canvas to its two textures on the GPU (one render pass from the uploaded canvas) instead of `getImageData` + a JS loop (~150 ms in emulation), and defer textures not seen in the first view (as the T7 figures are) to idle frames |
| B68 | Statues, Marly horses and fountain figures are smooth forms with no faces, hands or drapery; from far they read as hooded blobs. Sculpt them offline (baked meshes, like the characters) if the owner wants monuments at close range |
| B70 | The head turns a little towards the person looked at: the eyes of the pack people do not move, so nothing shows who they look at (pose layer in `client/src/personnages/`) |
| B72 | After T3: a real pivot clip; a fall-forward clip and prone get-up for people hit from behind; start/stop clips if a CC0 pack with them is found |
| B77 | After T8, cars: metallic flake in the paint; tint of the far-side windows; draw the supermini at the collision length or give each model its own collision length in `shared/car.ts` (a sim change, needs the owner's agreement); send a brake flag so other players' brake lights do not rely on an estimate |
| B85 | After T28: main's kick steps back first when the target is too close (`pied` clip with a back-off); ours does not. Worth trying on the shared kick (`shared/kick.ts`) |
| B87 | From T33d: every active people mesh re-uploads its whole bone texture each frame (one row per slot, used or not); uploading only the used rows would cut the cost of the extra meshes |
| B93 | T34 warm-up: two blocking tasks (the spawn view, which links most programs, then the forced frame); spread the first with `compileAsync` if the loading indicator looks frozen on iPhone (its ring is a CSS animation, expected to keep turning) |
| B98 | T36: the concert stage and speakers cast no baked shadow |
| B102 | T40: lay the far blocks out from OpenStreetMap building footprints (today hand-laid from the real plan), and bend the Seine west of the bridge as in reality once T38 shows the water (the pylon bridge sits on a straight river). |
| B100 | T38: car paint reflections are soft because the env map has 128 px cube faces (512 × 256 source; read from the PMREM code, not measured); a 1024 × 512 source would sharpen cloud edges on hoods for about +4.7 MB of GPU memory (estimate, not measured) and a longer PMREM at load: measure on an iPhone before deciding. |
| B101 | (done in T111) T38: the palace windows all return the same patch of sky (one bay texture repeated); a per-window tint or a few curtained windows in the texture would break the uniformity |
| B135 | T47: at the default driving camera (`cam.dist` 8.6 m in `tuning.ts`) the player's car is about 70 px wide on an iPhone, so most of the detailed model is only seen on foot or in close-ups; a slightly closer or lower chase camera would show it. Owner's call. |
| B136 | Cars: the front amber indicators are in the brake-light mask (red-dominant colour), so they brighten when braking; seen from the front only. Pre-dates T47. |
| B137 | T47: interiors are hard to read through the side glass at eye level because the T38 mirror glass reflects the palaces strongly; a lower face reflectance on side windows only would show the seats. |
| B110 | T49: smoke puffs are unlit, cross walls and cars, and meet the ground on a hard line; a depth fade needs a depth texture (cost to measure on iPhone first). |
| B112 | T49: the baked crown shadows and sun flecks on the ground stay still while the crowns sway; a slow shimmer in the ground shader would tie them together. |
| B114 | T42: the fountain basin water still reads as a blue mosaic of sky reflections up close (envMapIntensity lowered 1.5 → 1.1, colour greener); a greener, less mirror-like water would match the photo better. |
| B139 | Hôtel de la Marine: the clock lantern on the roof is not built |
| B108 | T39: parked cars are not drawn beyond 75 m (a far car is ~850 triangles; about 30 px long at that distance). A 40-triangle hull as a fourth level would let them stay. Also: the east half of the square has roadway only in the north-east, so no parked car elsewhere there. |
| B109 | T39: an ambient walker sidesteps a body catching it up from behind, tested only in vitest for bodies ahead; behind-case not verified in the page. Walkers also ignore each other and standing ambient people (their segments are disjoint by construction). |
| B138 | Occlusion per vertex for sculpted figures and fountain statues; a softer cast shape for far cars (today a hard-edged stretched ellipse) |
| B133 | T47: at the 16 m detailed→near switch the trim still changes (chrome window surround, roof rails, grille and bumper inserts of the detailed level vs plain black near trim; `qa/t47/revue-bascule-roues.jpg`). Wheels fixed in the 20 Dec review; a light chrome surround on the near level would hide the rest. |
| B117 | T46 follow-up: sharp close-range ground debris (butts, caps, leaves, grit) and hairline cracks need per-pixel procedural specks in the ground shader (hash per 0.6 m cell, faded by fwidth); the bake (11 cm/texel) cannot hold them. Also east Tuileries terraces and lawn shade under the garden trees. Measure frame cost on the island and plaza views. | todo | builder-visual | |
| B120 | T43 follow-ups: selfies in the ambient crowd (needs a raised-arm loop in the crowd bone texture, `tools/humans/foule.mjs`); the player taking a selfie (emote wheel); a selfie spot on the quay facing the Seine. | todo |
| B122 | (done in T110: `t48.mjs` reads `__game.hd.n`; not run.) `client/test/t48.mjs` waits for 4 HD pack files while pack v3 has fewer, so each run spends 120 s timing out — read the expected count from `hd.ts` |
| B130 | `t5` needs ~20–25 min (renders every frame on purpose; cap 40 min since T57): make it cheaper (the 30 s page-load limit was fixed by T85) |
| B259 | T99 turns the drawn body to a heading set by a gesture (strike, hit reaction, hug, bat swing) at 20 rad/s instead of in one image; in vitest the body is on target before contact, but no browser step was rerun: check that fists, feet, hug arms and the bat still land (`punch`, `kick`, `t44`, `calin`, `t5`, `casse`, `batte-personnes`), and look at a staggered person turning to face the attacker (found in T99) |
| B260 | After a browser run of `marche` and `anim` on T99: give « demi-tour » a ceiling in `test/marche-seuils.json`, lower « arret sprint pieds » (0.22) and « arret marche pieds » (0.08) to the new measures, and look at « depart sprint mains » from each standing arm stance (9.0 cm on the vitest bench against a 9.5 ceiling) (found in T99) |
| B263 | Drawn heading (T99), low: a ground takedown started during a half-turn still snaps, as before (`ax` in the `exact` list of `client/src/personnages/cap.ts`); a teleported person turns for 0.23 s on arrival; docs give 0.209 m as the largest hand move, the review measured up to 0.30 m; PR #15's `q.grimpe` must be added to `exact` at its merge (found in T99) |
| B125 | Group leader in a chat pause can stand on the roadway 8 s or more (`shared/peds.ts`: chat-pause branch runs before "go back to your zone"); seen at (101.5, −3.4) in a car-free sim, older than T43. |
| B127 | (done in T110: removed, with `LEGER`.) `buildWalker`, `buildCrowd` and their helpers (`walkerGeo`, `blobShadow`, `LEGER`) in `client/src/scene.ts` are exported but used nowhere (found in T59d); remove them or move them to the people domain. (`LEGER` is now in `client/src/decor/outils.ts`.) |
| B157 | People pack: no Cache API copy, unlike the photo pack |
| B163 | People pack (T74 review, point 5, not done): a stray grey triangle at f1's temple and h3's afro cards reading as blocky shards close up; and h3's face is missed by the skin rule (the flood seed on the nose is not skin-coloured for him), so he has no hair variant and patchy skin shading. Also the frame-by-frame look at the level switches (13 m, 30 m), at the swap in view beyond 22 m and at car entry and exit with pack models |
| B176 | Walk on pack bodies, 3 m/s and above: forefoot lands 1–2 cm behind the pinned heel, one image per step (PROGRESS T78) |
| B166 | Crowd bodies (T78): trousers a third darker than as a full person; h3's T-shirt stays dark under a tinted jacket |
| B140 | T67: a wheel that really leaves a wrecked car. Needs the wheel hidden at every car level: the mid and far models have their wheels merged in the body (a per-vertex wheel index and a shader collapse, or a wreck model), and the wreck resting on its hub. Today a hubcap rolls away instead. |
| B141 | T67: debris ignore the baked ground shadows (lit as in the sun) and pass through cars, people and props in flight; only their resting place is checked against statics, so they can also come to rest beyond a thin wall they flew through (22 Dec review: 543 of 1,442 resting places next to a 0.6 m static were on its far side). A person or car pushing resting debris aside would add weight. |
| B143 | T69: the cabin fire of a wreck comes out at the window line but is not seen through the glass (car glass is an opaque mirror); break or remove the wreck's glass at every car level, and let the fire tint the wreck's own body and nearby people (no light today, by choice). Smoke and fire particles are not sorted by depth. |
| B152 | iOS Low Power Mode (30 fps cap) is read as a slow phone: ratio to 0.75, then photos, shadow and crowd removed. A cap must be proven (rAF cadence with nothing drawn, on the start screen and by skipping frames in play), with an expiry, never deduced from the frame rate; calibration and climb must handle it on leaving the mode. To do with a real iPhone report first (T60) |
| B171 | (done in T113) A switch the owner can flip on his iPhone to time the leaf halos of T80 (for example `?feuilles=0`, read by the T60 report): SwiftShader cannot tell what alpha test costs on an iPhone GPU |
| B186 | Photo sky (T80): sharp reflections (car glass, windows) still show the painted sky, the environment map is not rebuilt |
| B172 | Shadows beyond the ground and kerbs (T81): lawns, gardens, far ground, cars and people do not receive the dynamic shadow, Vauban barriers still get the old blue one, and a car standing in a baked shadow stays sunlit |
| B173 | Shadows on dark ground (T81): the foot of the tone curve makes them darker and bluer on dark asphalt and on setts under the trees (regression, garden view: −4.8 luminance of 51 against T80) |
| B190 | Small slabs of the island and pavements: per-slab tint with no distance fade (`decor/sol.ts`), unlike the large slabs of T81; far shimmer not measured |
| B191 | Gum and small stains gathered where people stop (benches, lamp feet, crossings) instead of specks spread evenly (`paintBreakup`); asked in T81, not done |
| B196 | Crowd walkers (ambient 200): all share one step length whatever the body, seen on pack bodies near the camera (T83) |
| B197 | A crowd person who gets a full body near the camera restarts their stance from the beginning (T83) |
| B198 | (done in T111) Marine and twin palace: windows not centred between the columns (T84) |
| B199 | (done in T111) East wall: block pattern still repeats, only softened (T84) |
| B257 | A body exactly centred between a car under throttle and the obelisk's wall ends 0.45 m inside the wall while getting up (same end state before T98; seen in the second T98 review) |
| B188 | Hug, people pack: the forearm sinks into the partner's clothes (up to 4.9 cm at the skin on pack bodies, T76; the over-arm bound is 140° there, see `client/test/etreinte-seuils.json`) |
| B181 | Look-alikes left by the T78 review: the crêpe queue and passing pedestrians are not sorted (only fixed crowd places and pedestrian groups are); a group of four may hold the player's model, with other hair |
| B201 | (done in T110: tag line moved to the top in a car.) In car mode at 568×320 and 667×375, the SORTIR button covers the chat line (found in T85's review: `hud.mjs` tests long texts on foot only) |
| B237 | Crowd hair is still a helmet beside a full person (PROGRESS T96). T97 dropped by the owner (23 Dec); code kept on `origin/t97-cheveux-foule` (562efb25), not merged. |
| B238 | Dark cloth changes colour at the 14 m body swap: the crowd shader's constant sky terms (PROGRESS T96). |
| B261 | Bench (T60), low: waits 45 s for nothing when the photo pack is dropped and the ratio stays at the minimum (`complets()` in `client/src/jeu/banc.ts`); no progress shown during the wait; view lines do not say when the shadow or crowd was cut; no test for ARRÊTER during the wait. | backlog | — | — |
| B272 | CI (T101), low: `docs.mjs` asks `git merge-base HEAD origin/claude/great-faraday-lhth7x` and crashes if that branch is deleted from GitHub; fall back to `origin/main` | — | — | — |
| B261 | (done in T113) Bench (T60), low: waits 45 s for nothing when the photo pack is dropped and the ratio stays at the minimum (`complets()` in `client/src/jeu/banc.ts`); no progress shown during the wait; view lines do not say when the shadow or crowd was cut; no test for ARRÊTER during the wait. | backlog | — | — |
| B216 | At night the far garden masses of `lointain.ts` stay olive behind the blue crowns (T88, 23 Dec) | backlog | — | — |
| B227 | T92 banner: no movement (PROGRESS T92) | backlog | — | — |
| B228 | T92 banner: ground shadow not rebaked | backlog | — | — |
| B217 | The 45 m lamp level turns the lantern from pale to dark (T88, 23 Dec) | backlog | — | — |
| B224 | (done in T113) Garde qualité et places du public (reste de la revue T89 ; les places qui ne descendaient pas à 6 et les échanges bloqués sont corrigés par 2ef1e9a) : dans les 30 premières secondes, un téléphone lent peut aller 24→12→24→12 (jusqu'à 5 changements). | backlog | — | — |
| B223 | (done in T113) Aucun test ne couvre le câblage du garde vers les places (`client/src/jeu/boucle.ts:66`) ; `finesse.ts` n'est tiré que par `demarrage` et `perf` dans `impact.mjs`. | backlog | — | — |

## For later: multiplayer and server deployment

Owner, 23 Dec: everything about multiplayer and the server deployment is for later. Nobody starts a row of this section until he says so. Actions already relayed must not be broken by other work, but nothing new is built or tested for them.

| ID | What | Status |
|---|---|---|
| H4 | Say when to deploy the multiplayer server (T9). On hold: he wants a much better version first | later |
| T9 | Deploy the multiplayer server on a small DigitalOcean droplet from the GitHub repo. Needs H4. Script ready in `deploy/setup.sh`. Before deploying, `npm run check -- --only=multi` must pass on the deployed commit; failures accumulated while it was out of merges (T86) are fixed first | later |
| T10 | Real-phone multiplayer test: hug, hit relay, shared props, tag between two iPhones. Needs T9 | later |
| B204 | Server, already on main, to fix before any deployment: the 4-byte message `null` kills it (`server/index.ts`: `JSON.parse` succeeds, then `msg.t` throws). | later |
| B205 | Server trusts too much (PR #11): `obst` (a driver at rest can wreck a distant free car), `coup` does not tie the hit point to the player's side, `batte` relays its gesture with no range check. | later |
| B206 | Test servers have fixed default ports (`ausol` 2596, `casse-serveur` 2598, `epave-serveur` 2597, `batte-personnes` 2595), not derived from `MULTI_PORT` in `check.mjs`: two checks at once on one Mac now fail clearly. | later |
| B221 | Someone on foot under the looping is pushed by another player's car passing up to 16 m overhead: `client/src/jeu/pas.ts` gives every car to `stepWalker` with no height test (review of T90, read, not reproduced). | later |
| B233 | Before a deployment: the 26 night solids exist on the night player's phone only, others are seen going through them (T64c). | later |
| B116 | Multiplayer: since T54 the online lap board (top 5) and the player count show only with `?debug`; bring back a discreet, player-facing version when a server is deployed (T9). | later |
| B6 | Lap leaderboard kept on the server | later |
| B7 | Install as a home-screen app (manifest, icons) once hosted on a real URL | later |
| B13 | After T2: `Pose.phase` (and `phase` in `shared/peds.ts`, `walkPhase` in `client/src/jeu/rendu.ts`) is no longer read by the animation, which measures distance itself; remove it when the protocol is next touched | later |
| B41 | After T24: spectators taken out of the concert crowd (punch, kick, takedown, hug, car) are local to each phone, not relayed: another player sees the spectator stay in place, and a remote player's punch on a spectator does nothing on my phone. Relay through the npc path with reserve slots keyed by spectator index if the owner wants it | later |
| B74 | Shared crowd: pedestrians are simulated on each phone, so in multiplayer nobody sees the same pedestrian at the same place (punch, takedown and hug on a … (suite: PLAN-archive.md) | later |
| B81 | After T28: a player taking down a pedestrian online (or a pedestrian taking down a player) is not shown as a ground takedown on the other phones: they see the old standing gesture (`npc` relay). Relay the duo for pedestrians too | later |
| B82 | After T28: online, the attacker starts the takedown at once and the others start it when the relay arrives (no clock sync, no blend from main's `net.local`/lunge): the two bodies can be off by the network delay; port main's clock if it shows | later |
| B83 | After T28: a friend (T22) defending me against another player kicks instead of taking down (a pedestrian ground takedown on a remote player is not relayed) | later |
| B84 | After T28: an AI car hitting a ground takedown is judged on each phone from the shared anchor; a player's car hitting a remote pair ends it only on the driver's and the hit player's phones | later |
| B86 | On a phone, a pedestrian can stand inside a remote player: remote players don't push local pedestrians (from the T24 builder) | later |
| B89 | `multi.mjs`: an uncaught error leaves its server running and `check.mjs` waiting; stop the server in a `finally` (seen in T35) | later |
| B90 | Pseudo (T35): no bad-word filter on typed names; decide with the owner before a public server (T9, T10) | later |
| B92 | Multiplayer: a remote player's name label texture (256×64) is created when they join, a first-use upload in play (T34 covers solo only): pool the labels or use one atlas | later |
| B105 | Running hug between two players: the goal is frozen on the other's delayed position, so under load they can stop farther apart than planned (0.84 m seen; end of gesture at 0.60 m once in three runs). `multi.mjs` tolerates it, the cause remains | later |
| B106 | T39 review: AI traffic is server-owned, so one idle player standing under a lifted gate holds a whole lane for everyone (the car behind waits for the walker, the gate stays up). Needs a rule: the car goes around, or the gate ignores a player idle for more than a few seconds. | later |
| B111 | T49: another player's car smoke is deduced from its position only (state carries no speed); add a `multi` check with a sliding remote car seen from the second client. | later |
| B132 | `client/test/mutants-monde.mjs` leaves `server/dist/server.mjs` built from its last mutation (lot 7: multi failed on taking a traffic car until the server was rebuilt). Rebuild the server in a `finally` when it ends, and refuse to run while a `multi` or `relais` run uses the same `server/dist`. | later |
| B179 | Un serveur qui répond à une demande de voiture après 1,5 s : la réponse est ignorée par le client, la voiture reste au nom du joueur (déjà sur main). | later |
| B202 | `multi.mjs` hung for 20 min on 22 Dec, cause not found (T86 stopped optimising it). Before T9: bound every wait with a message saying what was awaited. | later |
| B248 | Climbing online (review of T56b, 23 Dec): a relayed move is shown 130 ms late but ended on arrival, so a short step-over is cut (`client/src/jeu/escalade.ts`, `onGrimpe`, no test); the server limits start messages only, not end ones (`server/index.ts`, `grimpe`: 20,000 from one client were all relayed); `multi` never run with climbing, in particular a strike landing while the target rises through 1.2 m. | later |
