# Projet Obélisque — project memory

Read this first. It records what we are building, why each technical decision was made, and the rules that must keep holding. Update it whenever a decision changes. The shared task list, done and planned, is `PLAN.md`: every agent reads and updates it. Detailed technical history of each pass lives in `PROGRESS.md`.

Owner: Guillim (GitHub `guillim`). He tests on his own iPhone and gives feedback in short messages, in French or English. Code comments, UI text, commit messages and docs are in French; keep that.

## 1. What we are building

A browser game in the spirit of an open-world city game, set on a faithful, small, very high quality map: the Place de la Concorde in Paris. The idea is one small place done very well rather than a big empty city.

Product goals, in priority order:

1. **Fluidity on iPhone.** This is the thing the owner praises most and it must never regress. Every visual gain has to be paid for with a trick that keeps the frame rate.
2. **Realism of the visuals**, pushed further at each pass: environment first, now characters. The owner's reference for the target level is the latest AAA open-world games. We aim at that level of believability; we do not copy them (see section 3).
3. **Mobile only, nothing to install.** One URL, played in landscape with touch controls.
4. **Multiplayer free roam by default.** Several players on the same square, on foot and in cars, with light social mechanics.
5. **Physical believability.** Nothing passes through anything "like a ghost": every contact has a visible physical consequence.

Not goals for now: desktop polish, missions or story, a larger map, public deployment. The owner wants "a much better version" before the multiplayer server is deployed.

## 2. Current state (16 Dec 2026)

Playable solo as a single HTML page, published as a Claude artifact ("Projet Obélisque"). Page size 2.31 MB and about 78 MB of GPU textures since T11 (18 Dec; were 3.63 MB and 131 MB). Multiplayer works against a local server and passes emulated tests, but no server is deployed.

In the game today:

- The square at its real dimensions and layout from OpenStreetMap (octagon with corner areas, island about 30 × 158 m, playable area about 213 × 344 m, long axis north–south): obelisk, two fountains with animated jets, pavilions and statues, rostral lamps, north palaces, street, river and bridge, trees, benches, kiosks, knockable bollards and traffic lights.
- On foot and by car from the same session; 6 shared cars, 12 AI traffic cars on lanes, 36 pedestrians.
- Impact physics: pedestrians, the mannequin, other players and street furniture are thrown or knocked over, then people get back up.
- Hug between two players: the hugged player is lulled for 5 seconds with hearts above the head. Offline, a "Mannequin" stands in and hugs back.
- Punch (T13): reach 1.4 m, cooldown 0.8 s; the target staggers back 1.5 m, the third punch within 3 s knocks it down, then it gets up. Rules in `shared/punch.ts`, checked and relayed by the server.
- Ground takedown for two (T28, from the `main` branch, merged 18 Dec): `PLAQUER` (reach 1.3 m, cooldown 5 s) grabs the target and both go to the ground (authored clips `prise_a`/`prise_b`, close low camera); during the 2 s on the ground a second press, `ÉTRANGLER`, starts a 3 s hold: the held person taps the ground three times and is released. Then both get up, the target is immune 1 s. Refused without room (scenery, cars, map edge, crêpe truck). Sequence in `shared/duo.ts`, same for everyone; between players the attacker's anchor is checked and relayed by the server.
- Kick (T20): own `PIED` button, reach 1.6 m (+0.5 m step), cooldown 1.2 s; the target recoils 1.8 m, or falls if it is still staggering. Rules in `shared/kick.ts`, same for everyone, checked and relayed by the server; pedestrians kick back sometimes when provoked.
- A lap timer around the island, 14 gold coins to collect, a tag game ("chat") in multiplayer.
- A small concert (T24) in the south-east of the pedestrian half: a stage with truss and lights, a singer at the mic, 150 spectators packed in front (a separate light crowd: three detail levels by distance, shared pre-baked dance loops, per-vertex lighting), an original procedural music loop heard within 60 m. Anyone walking or driving in pushes them (the crowd opens, then closes); a punch, kick, takedown or hug turns a spectator into an ordinary pedestrian until it is over, then it walks back to its place.
- 10 character profiles on real human meshes, assigned at random, with a random shirt colour per person.

Known limits: the four street openings end on an invisible limit, the river is hidden; characters have simple hair, no facial expressions, slightly irregular sleeve hems up close; no turn, start/stop or fall clips, some foot slide on landing frames, and nobody turns to face the other during a hug.

Owner's verdict on iPhone (16 Dec): fluidity and load time good; characters and environment each at about 40 % of the ideal; cars better.

**Never yet verified on a real device:** the real-size square (T6), the clip-based animation (T2), and anything multiplayer between real phones (hug, hit relay, shared props, tag).

## 3. Hard rules

**Legal and assets**

- This is an original game "inspired by" a genre. No names, logos, characters, UI or assets from GTA, Fortnite, Counter-Strike, Rockstar, Epic, Valve or Take-Two. Characters are original creations.
- No real car brands, shop signs or advertising. Cars may follow the class and proportions of real models the owner names as references, but carry no badge or name and are not exact replicas of a real body.
- Never extract geometry from Google Maps or Google Photorealistic 3D Tiles.
- Assets are either generated by code in this repo or CC0. The one exception is map layout derived from OpenStreetMap (ODbL): the credit "© OpenStreetMap contributors" must stay in `README.md` and on the start screen, and the raw download is never committed or bundled.
- Current third-party data: MakeHuman / MPFB2 base mesh, morph targets and "game_engine" rig and weights, and the Quaternius Universal Animation Library clips, all CC0. Raw packs are never committed or bundled.

**Content**

- **Same rules for everyone (owner, 17 Dec).** Every action between people (hug, punch, takedown, kick, car hit) works the same whoever does it and whoever receives it: player, other player, pedestrian (PNJ) or Mannequin. Pedestrians and the Mannequin can do to the player everything the player can do to them, and the player receives exactly the same effects (stagger, fall, get-up, lull). Code actions once, actor-agnostic, in `shared/`.
- Impacts are non-graphic. Nobody is hurt; people always get back up. This covers car hits and the planned punch and takedown actions: no blood, no injury, no weapons.

**Engineering**

- Three.js is pinned to `0.187.0`. Do not bump it casually.
- Keep the game a single self-contained HTML file (`vite-plugin-singlefile`). The artifact host blocks WebSocket, so the published page is solo only.
- Simulation code in `shared/` must stay deterministic and free of rendering imports; client and server both use it.
- Before saying something works, run the checks in section 7 and say plainly what was not verified on a real iPhone.

## 4. Technical decisions and why

**Browser, not a native engine.** The owner wanted mobile-only with zero install. A URL is the simplest possible install on iPhone.

**Three.js `WebGLRenderer`, Vite, TypeScript strict.** Chosen after two research passes (`reports/` in the first session). WebGL2 is the dependable path on iOS; WebGPU was kept out because support and performance on iPhone were not reliable enough to bet fluidity on. Three.js is also the library an AI writes most reliably, which matters because Claude writes all the code.

**No Rust/WASM, no physics engine.** Considered and rejected. The cost is in the GPU, not in game logic, so Rust would add build complexity for no visible gain. The world is flat, so a hand-written 2D simulation is enough.

**2D deterministic simulation rendered in 3D.** Sim coordinates: origin = the obelisk, y along the square's long axis (towards the rue Royale), x across it; the frame is rotated 25.8° from true north. Layout constants come from `shared/map-data.ts`, generated by `tools/map/extract.py` from OpenStreetMap. Rendered at `(x, 0, -y)`. Heading `h` is 0 = east, counter-clockwise; meshes are built facing +x and use `rotation.y = h`. Fixed step of 1/60 s with render interpolation. This keeps the logic small, testable in vitest, and identical on client and server.

**Arcade "bicycle" car model, written by hand.** Tunable live from an in-game panel (saved to localStorage, copyable as JSON). The owner judged the handling very good; change it only on request.

**Client-authoritative networking with a tiny relay.** Each phone simulates its own player; a small `ws` server relays snapshots at 15 Hz, clients interpolate 130 ms behind. The server only sanity-checks movement and owns shared state: cars, AI traffic, tag game, hug, hit relay, knocked props. We deviated from the original plan (Colyseus) because free roam with at most 12 players does not need it, and this is simpler and cheaper to host. Fine for friends; it is not cheat-proof.

**Everything procedural.** Textures are painted on canvas, geometry is built and merged in code, shadows on the ground are baked into the ground texture. Reasons: clean licensing, a tiny download, and no dependency on asset hosts the sandbox cannot reach.

**Fluidity tricks, all still in force**

- `InstancedMesh` everywhere, merged static geometry with vertex colours, around 100 to 140 draw calls.
- Ground shadows baked; one single 1024 px dynamic shadow that follows the player.
- Silhouette billboards for distant monuments, point clouds for lamp glows.
- One shared `vcMetal` material for all metalwork: the vertex-colour alpha carries metalness/roughness (1 = gold, 2 = lit glass), so gilding costs no draw call; lamps and rostral columns have near/far instanced LODs (45 m), reassigned when the player moves 4 m.
- Environment map generated from the painted sky; detail texture injected with `onBeforeCompile`.
- Concert crowd (T24): one instanced mesh per crowd profile and detail level (3 × 4, up to +12 draw calls), from the far LOD re-simplified by `tools/humans/foule.mjs`: ~560 triangles under 9 m from the camera, ~300 to 16 m, ~110 beyond, chosen per person each frame and drawn nearest first. Poses come from one bone texture with a row per profile × dance loop × frame (4 × 3 × 24), shared by everyone; each instance only picks its row. Cheap material: unlit `MeshBasicMaterial`, lighting per vertex, two bones per vertex, no shadow cast or received, opaque. Only the 2 spectators nearest the camera within 6 m become full characters (within the near cap). No per-spectator AI: a spectator becomes a pedestrian only while someone acts on it (6 reserve pedestrian slots).
- Performance guard, in this order: lower the pixel ratio (max 2, min 0.75), then turn off the dynamic shadow, then reduce the crowd to 12 (and the concert crowd to the 60 nearest the stage).

**Characters: real human meshes, baked offline.** The first two character systems (boxes, then articulated primitives with painted faces) read as dolls. The owner asked for real faces and fluid limbs. Decision:

- Source the body from MakeHuman's CC0 base mesh and morph targets, fetched from the MPFB2 GitHub repo. This gives real anatomy, faces and hands with clean licensing.
- Bake 10 profiles offline in `tools/humans/bake.py`: morphology, clothes made by inflating and smoothing the body surface, shoes from the convex hull of the foot, hair, glasses, and textures painted by code in the 3D space of the base mesh (body 1024 px, face 512 px on a second cylindrical UV set).
- Simplify once, shared by all profiles, with meshoptimizer: about 11,700 triangles near, 3,700 far.
- Render with instanced skinning: 22 bones, bone matrices stored in a small float texture (one row per person), one draw call per profile and detail level.
- Animate from authored clips: the Quaternius Universal Animation Library (CC0, fetched from opengameart.org) is retargeted offline to the 22 bones by `tools/anim/` into `client/src/anim-data.ts`. Idle (three variants), walk, jog, sprint, lying and get-up come from clips, blended on speed, with the step cycle driven by distance travelled. Arms for walk and run and the legs' knee tracking are authored in the retarget step because the source clips read badly on our bodies. Still computed: the hug arms and the fall itself.
- Fingers are not bones: a relaxed, slightly curled hand is baked into every profile.
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- Ground colour (T11): luminance and the yellow–blue chroma axis at full resolution (RG8), the remaining chroma and wetness at half resolution (RG8). Plain half-resolution chroma was tried and rejected: it washed out the thin yellow markings, which only colour draws.

**Delivery.** The page is published with the artifact tool. The repo was pushed to GitHub on 16 Dec 2026. A deployment script for a small Ubuntu droplet with Caddy exists in `deploy/setup.sh`; it is on hold by the owner's choice.

## 5. Repository map

- `shared/` — deterministic simulation and protocol: `world.ts` (map, statics, lanes, props), `car.ts`, `walker.ts`, `lap.ts`, `traffic.ts`, `peds.ts`, `proto.ts` (constants, spawns, coins), `punch.ts` (punch rules), `duo.ts` (ground takedown for two: anchor, room check, sequence timing and positions, shared by client and server), `balloon.ts` (heart helium balloon: flight height, collisions in the air against `SOLIDS` from `world.ts`, respawn; posts `BALLOON_SPOTS` live in `world.ts`), `crepes.ts` (crêpe truck footprint, vendor, the queue: deterministic), `concert.ts` (stage footprint, the 150 spectator places from a seed, pushing and return).
- `client/src/` — `main.ts` (loop, modes, hug, impacts, coins, tag, minimap, perf guards, `window.__game` test hooks), `scene.ts` (the square and vehicles), `ornements.ts` (lamps, rostral columns, obelisk gilding, fountains, statues; the shared `vcMetal` material), `people.ts` (character renderer and animation), `balloons.ts` (heart balloons and posts, one instanced draw call), `sculpture.ts` (sculpted figures: signed-distance primitives polygonised by surface nets, built after load, near LOD), `pierre.ts` (obelisk carved-stone texture), `crepes.ts` (the crêpe truck: body on `vcMetal`, sign, steam and crêpes in hand on one atlas mesh), `concert.ts` (stage geometry on `vcMetal`, singer and concert crowd drawing), `crowd-data.ts` (generated by `tools/humans/foule.mjs`, do not edit), `humans-data.ts` (generated, do not edit), `net.ts`, `input.ts`, `audio.ts`, `effects.ts`, `tuning.ts`.
- `client/test/` — `check.mjs` (`npm run check`: the whole §7 list in one command, logs in `qa/.logs/`), `sheet.mjs` (contact sheets and crops of captures), `looks.mjs` (character close-ups), `sim.test.ts` (vitest), `shots.mjs`, `cast.mjs`, `anim.mjs`, `punch.mjs`, `takedown.mjs`, `sol.mjs`, `cars.mjs`, `multi.mjs` (Playwright).
- `server/` — `index.ts` (HTTP static + `ws` relay), `bots.mjs` (load test).
- `tools/humans/` — `mh.py`, `bake.py`, `decim.mjs`, `pack.py`, `profiles.json`, `foule.mjs` (concert crowd LOD → `client/src/crowd-data.ts`).
- `tools/anim/` — retargeting of the CC0 clips to our skeleton → `client/src/anim-data.ts` (generated); `prise.py` writes the two-person ground takedown clips by code (T28); raw pack in a git-ignored folder.
- `tools/map/` — `extract.py` (OpenStreetMap → `shared/map-data.ts`); the raw download in `tools/map/data/` is git-ignored.
- `PLAN.md` (open tasks, backlog, short log), `PLAN-archive.md` (finished tasks with their full results, old log, and the ID map of the 18 Dec merge of `main`), `PROGRESS.md` (technical log), `.claude/agents/` (builder, builder-visual, builder-gameplay, checker-merger, fresh-context reviewer), `deploy/`, `docs/design.md`, `docs/details-concorde.md` (inventory of the real square's small details, autumn–winter 2026, with the D-1…D-6 sub-passes of T16), `tools/map/data-details/` (derived positions, OSM + Paris open data), `README.md`.

## 6. Commands

```
# client
cd client && npx tsc --noEmit && npx vitest run && npx vite build     # → client/dist/index.html

# server
cd server && npm run build                                            # → dist/server.mjs

# characters (needs a clone of makehumancommunity/mpfb2; path set in tools/humans/mh.py)
cd tools/humans && python3 bake.py && python3 pack.py                 # → client/src/humans-data.ts
```

## 7. Checks before reporting

One command runs the whole list below and prints a short summary (logs in `qa/.logs/`): `cd client && MULTI_PORT=<free port> npm run check` (about 50 minutes on 18 Dec); `--fast` for tsc, tests and build; `--only=a,b`, `--skip=a,b`. Who runs what: see §9.

1. `npx tsc --noEmit` clean and `npx vitest run` green (133 tests on 18 Dec after the merge of `main`, the count grows with each task; including one that fails if any solid street furniture stands on drivable road or outside the map).
2. `node test/shots.mjs`, `node test/cast.mjs` (exits non-zero if a character close-up draws nobody), `node test/anim.mjs` (frame sequences of walk, run, idle, get-up, punch), `node test/punch.mjs` (three punches on the Mannequin and one on a pedestrian, game camera, 6 checks), `node test/kick.mjs` (kick on the Mannequin at belly height, kick on a staggering target floors it and it gets up in frame, a pedestrian kicks the player, the real 10 s rule, 7 checks), `node test/takedown.mjs` (ground takedown for two, T28: on the Mannequin without and with the ÉTRANGLER hold, three taps, close camera, a pedestrian, refused in the crêpe truck, the Mannequin taking the player down; contact sheets `qa/t-seq-*.jpg`; 17 checks), `node test/npc.mjs` (pedestrians and the Mannequin acting on the player and on each other, 13 checks), `node test/ami.mjs` (a hug makes a friend: follows without walking through anyone, defends a victim only and fast, 3 max, car wait, 2 min, 16 checks), `node test/emote.mjs` (generated name and reroll on the start screen, emote wheel, bubbles on their owner's head, close bubbles never overlap, rate limit, one draw call, 27 checks), `node test/voitures.mjs` (taking an AI car, replacement, a free car against a post, 9 checks), `node test/sol.mjs` (ground close-ups) and `node test/cars.mjs` (car close-ups, brake lights), `node test/mobilier.mjs`, `node test/env.mjs` (T7 close-ups of figures, obelisk, palaces and pavilions, plus frame time on 5 cameras; `perf` as 4th argument), `node test/ballon.mjs` (heart balloon: grab, rise to 10 m, drift, descent, landing, respawn, a pedestrian flying, no crossing of the pavilion or obelisk in descent, server-owned posts, grab after a stepped punch, 20 checks), `node test/crepes.mjs` (crêpe truck: the queue forms, a pedestrian leaves crêpe in hand, the player queues and is served, the vendor punched over the counter, the vendor hugged stays in the truck, 6 checks), `node test/concert.mjs` (concert: stage, singer, crowd views within the triangle and draw-call budgets, the crowd opening and closing around the player, punch, kick, takedown and hug on spectators who then return, a pedestrian and a car pushing, the perf guard thinning the crowd, the far crowd mesh, 21 checks), `node test/hud.mjs` (iPhone landscape touch: every button reachable, 24 checks), `node test/perf.mjs` (frame time), `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine) and `node test/charge.mjs` (load stages and GPU texture memory, one line per texture): no page errors; look at the images in `qa/`, do not trust numbers alone. Watch draw calls (≤ ~140) and triangles (≈ 290–350k).
3. `MULTI_PORT=<free port> node test/multi.mjs` with a timeout (port defaults to 2599; builders in parallel worktrees each pick their own): 50 checks expected (with the ground takedown between players, its hold relayed and a refused takedown cancelled on the attacker's phone). The test starts and stops its own server; never kill `server.mjs` processes globally (other worktrees run theirs), only one you started yourself, by its PID.
3b. Any change to rendering (shaders, textures, geometry, characters): measure whole-frame time before and after, same SwiftShader setup, at least two runs, on the eye-level, oblique and island views, and give the page-size delta from a build of the parent commit. Fluidity is goal 1: a frame-time rise above ~5 % needs a compensating saving or the orchestrator's agreement.
4. Publish `client/dist/index.html` to the artifact, commit, push.
5. Report in a few lines: what changed, what was verified in emulation, what still needs his iPhone.

Test notes: Playwright runs system Chrome with `--use-angle=swiftshader` in `#test` mode (no animation loop; drive it with `window.__game`). The multiplayer test must not depend on join order.

## 8. How to work with the owner

- He wants long autonomous stretches of work, not questions. If a choice truly changes the outcome, ask one A/B question; otherwise pick the sensible default and say so in one line.
- Replies are read on a phone: lead with the result, keep it short.
- Be honest about limits. Say what is not photoreal, what is untested, what is blocked.
- Do not leave abandoned code or infrastructure behind.

## 9. Working mode: one orchestrator, many short-lived workers

The main session is an **orchestrator**. It must keep its own context small, because a long session that reads code and build output fills up and then forgets the project's reasons. This follows the Elephant-Goldfish idea: one agent keeps the long memory, and fresh agents that see only the written documents do the work and the reviews.

Rules for the orchestrator:

- **It does not implement.** No editing source files, no running builds, bakes or test suites, no reading large files or tool output in the main context. Its tools are `CLAUDE.md`, `PLAN.md`, short git commands, and subagents.
- **It delegates every task** to a `builder` subagent (`.claude/agents/builder.md`), one task ID from `PLAN.md` per subagent. Independent tasks can run in parallel; tasks touching the same files run one after another.
- **Builders check themselves before handing back** (from main, 16 Dec): the self-check list is in the builder agent files (game camera, edge cases run, collisions, tests that can fail, neighbours, cost, claims backed by numbers). When a review finds a new recurring kind of finding, add it there.
- **Who runs what** (from main): builders and reviewers run `cd client && npm run check -- --fast` plus only the steps they touched; the full `npm run check` runs once per task, at merge (`checker-merger` or the merging builder).
- **Keep the start-up small** (from main): `PLAN.md` holds open tasks only; when a task is merged, its row moves to `PLAN-archive.md` and one line stays in "Done". Agents read their row (`grep -n '^| T7 ' PLAN.md`) and their section of `PROGRESS.md`, not whole files. `PLAN.md`, `PROGRESS.md` and `PLAN-archive.md` merge as unions (`.gitattributes`).
- **Briefs are self-contained.** A subagent starts with no memory of the conversation, so the brief names the task ID, the goal in the owner's words, the files to start from, the constraints that apply, and what "done" looks like. If the brief needs more than that, the missing knowledge belongs in `CLAUDE.md` or `PLAN.md` first.
- **Reports are short.** Builders answer in at most 12 lines and write the detail into `PLAN.md` and `PROGRESS.md`. The orchestrator reads the report and one or two images, not the logs.
- **Fresh-eyes review before telling the owner.** After a builder reports `done` on anything the owner will see, a `goldfish-reviewer` subagent (`.claude/agents/goldfish-reviewer.md`) checks it from the repo alone. Its findings go back to a builder, not into the orchestrator's hands.
- **The files are the memory.** A decision that is only in the conversation is lost when the thread closes. Write decisions to `CLAUDE.md`, tasks and results to `PLAN.md`, before ending a turn.
- **The orchestrator owns three things itself:** talking with the owner, ordering `PLAN.md`, and the final publish and push.
- **Hourly backup to `main` (owner, 18 Dec).** At least once an hour, the orchestrator pushes the integrated work to `main`, so nothing is lost if the session stops. Only merged, integrated work (the integration branch), fast-forward only: if `main` has commits the branch lacks, merge `main` into the integration branch first. Never force-push `main`.

Exception: a change of a few lines to a document, or a one-line answer to the owner, does not need a subagent.

Starting a new session: read `CLAUDE.md`, read `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

## 10. Open items

See `PLAN.md`: "Waiting on the owner" and "Next".
