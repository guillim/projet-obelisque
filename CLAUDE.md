# Projet Obélisque — project memory

Read this first. It records what we are building, why each technical decision was made, and the rules that must keep holding. Update it whenever a decision changes. The shared task list is `PLAN.md` (open tasks only, kept under 15 KB): every agent reads its own row and updates it. Finished tasks and old log entries are in `PLAN-archive.md`. Detailed technical history of each pass lives in `PROGRESS.md`.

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

Playable solo as a single HTML page, published as a Claude artifact ("Projet Obélisque"). Multiplayer works against a local server and passes emulated tests, but no server is deployed.

In the game today:

- The square at its real dimensions and layout from OpenStreetMap (octagon with corner areas, island about 30 × 158 m, playable area about 213 × 344 m, long axis north–south): obelisk, two fountains with animated jets, pavilions and statues, rostral lamps, north palaces, street, river and bridge, trees, benches, kiosks, knockable bollards and traffic lights.
- On foot and by car from the same session; 6 shared cars, 12 AI traffic cars on lanes, 36 pedestrians. Two original unbadged car models (compact electric SUV, 2000s supermini) with glass, interior, steering and spinning wheels, brake lights. The supermini is drawn 21 cm shorter at each end than the shared 4.5 × 2 m collision shape.
- Impact physics: pedestrians, the mannequin, other players and street furniture are thrown or knocked over, then people get back up.
- Hug on anyone within reach — players, the Mannequin and pedestrians: the hugged person is lulled for 5 seconds with hearts above the head and hugs back. The street buttons (CÂLIN, PIED, POING, PLAQUER) appear only when a person is within about 1.45 m and in sight. In multiplayer each phone simulates its own crowd, so other players see the gesture but not the pedestrian's reaction.
- Punch (« POING » button on foot): the target staggers one step and recovers, nobody falls; works on pedestrians, the Mannequin and players (server check: range, line of sight, cooldown, 4 s protection for the target).
- Kick (« PIED » button on foot, above CÂLIN): an authored front push kick, right leg. The player is eased to 1.25 m facing the target (the kick is refused if there is no room to step back), and at 0.35 s the target is pushed back about 0.9 m through collisions, staggers and recovers; nobody falls. The push only lands if the target is in reach and in front. Server checks as for the punch (`KICK_*` in `shared/proto.ts`); the Mannequin kicks back once. Offline there is no 4 s protection between kicks (B33).
- Takedown (« PLAQUER » button on foot). Offline, against the Mannequin and pedestrians: an MMA-style two-person sequence — tackle to the legs, both go down, the attacker across the chest; the button becomes « ÉTRANGLER » for 2 s; pressed, a 3 s hold with a close low camera, the target slaps the ground three times (with sound), release, both get up; not pressed, the attacker gets up. Refused when there is no room (`shared/duo.ts`); the pair is untouchable during the sequence. Against players online (merged 17 Dec) it is the same sequence, validated by the server (`duo`, `choke`, `duoend`, `duono`): the attacker lunges at once on the press, then blends into the server's sequence, or ends as a miss if refused; a car hitting the pair, a disconnection or the natural end frees both; no tag transfer during a hold. Tested only with emulated phones and a 150 ms simulated round trip. 8 s immunity, 6 s cooldown (`TAKE_*`, `CHOKE_*` in `shared/proto.ts`).
- Real traffic scheme: AI traffic only on the west carriageways; the east half is a pedestrian plaza with bollard rows at its entrances.
- A lap timer around the island, 14 gold coins to collect, a tag game ("chat") in multiplayer.
- 10 character profiles on real human meshes, assigned at random, with a random shirt colour per person.

Known limits: benches and kiosks are placed by hand (not in the map data), the four street openings end on an invisible limit, the river is hidden; characters have stylised hair (two alpha-tested layers on the 3 nearest people, a flat shell beyond; rigid, jagged fringes up close); faces blink, smile in a hug and show surprise on impact, but only on the 3 nearest people and too small to read at the normal game camera, no teeth; turn lean, start/stop and the car-hit fall are authored blends or reused clips, feet still slide in turns and running starts, control returns about 0.7 s after the ground time ends, and the hug gesture is still two arms held forward (both people now face each other).

Owner's later verdict on iPhone (16 Dec, build with real traffic scheme, punch, takedown, character passes 3 and 4): still extremely fluid, graphics going in the right direction. Earlier verdict the same day: fluidity and load time good; characters and environment each at about 40 % of the ideal; cars better.

**Never yet verified on a real device:** the real-size square (T6), the clip-based animation (T2), and anything multiplayer between real phones (hug, hit relay, shared props, tag).

## 3. Hard rules

**Legal and assets**

- This is an original game "inspired by" a genre. No names, logos, characters, UI or assets from GTA, Fortnite, Counter-Strike, Rockstar, Epic, Valve or Take-Two. Characters are original creations.
- No real car brands, shop signs or advertising. Cars may follow the class and proportions of real models the owner names as references, but carry no badge or name and are not exact replicas of a real body.
- Never extract geometry from Google Maps or Google Photorealistic 3D Tiles.
- Assets are either generated by code in this repo or CC0. The one exception is map layout derived from OpenStreetMap (ODbL): the credit "© OpenStreetMap contributors" must stay in `README.md` and on the start screen, and the raw download is never committed or bundled.
- Current third-party data: MakeHuman / MPFB2 base mesh, morph targets and "game_engine" rig and weights, and the Quaternius Universal Animation Library clips, all CC0. Raw packs are never committed or bundled.

**Content**

- Impacts are non-graphic. Nobody is hurt; people always get back up. This covers car hits and the street actions (punch, kick, takedown, choke hold): no blood, no injury, no weapons. A hold always ends with the target tapping out and being released; nobody passes out.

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
- Environment map generated from the painted sky; detail texture injected with `onBeforeCompile`.
- Performance guard, in this order: lower the pixel ratio (max 2, min 0.75), then turn off the dynamic shadow, then reduce the crowd to 12.

**Characters: real human meshes, baked offline.** The first two character systems (boxes, then articulated primitives with painted faces) read as dolls. The owner asked for real faces and fluid limbs. Decision:

- Source the body from MakeHuman's CC0 base mesh and morph targets, fetched from the MPFB2 GitHub repo. This gives real anatomy, faces and hands with clean licensing.
- Bake 10 profiles offline in `tools/humans/bake.py`: morphology, clothes made by inflating and smoothing the body surface, shoes from the convex hull of the foot, hair, glasses, and textures painted by code in the 3D space of the base mesh (body 1024 px, face 512 px on a second cylindrical UV set).
- Simplify once, shared by all profiles, with meshoptimizer: about 11,700 triangles near, 3,700 far.
- Render with instanced skinning: 22 bones, bone matrices stored in a small float texture (one row per person), one draw call per profile and detail level.
- Animate from authored clips: the Quaternius Universal Animation Library (CC0, fetched from opengameart.org) is retargeted offline to the 22 bones by `tools/anim/` into `client/src/anim-data.ts`. Idle (three variants), walk, jog, sprint, lying and get-up come from clips, blended on speed, with the step cycle driven by distance travelled. Arms for walk and run and the legs' knee tracking are authored in the retarget step because the source clips read badly on our bodies. Still computed: the hug arms and the fall itself.
- Fingers are not bones: a relaxed, slightly curled hand is baked into every profile.

**Delivery.** The page is published with the artifact tool. The repo was pushed to GitHub on 16 Dec 2026. A deployment script for a small Ubuntu droplet with Caddy exists in `deploy/setup.sh`; it is on hold by the owner's choice.

## 5. Repository map

- `shared/` — deterministic simulation and protocol: `world.ts` (map, statics, lanes, props), `car.ts`, `walker.ts`, `lap.ts`, `traffic.ts`, `peds.ts`, `proto.ts` (constants, spawns, coins).
- `client/src/` — `main.ts` (loop, modes, hug, impacts, coins, tag, minimap, perf guards, `window.__game` test hooks), `scene.ts` (the square), `cars.ts` (the two car models, instanced, two detail levels), `people.ts` (character renderer and animation), `humans-data.ts` (generated, do not edit), `net.ts`, `input.ts`, `audio.ts`, `effects.ts`, `tuning.ts`.
- `client/test/` — `sim.test.ts` (vitest), `shots.mjs`, `cast.mjs`, `multi.mjs` (Playwright).
- `server/` — `index.ts` (HTTP static + `ws` relay), `bots.mjs` (load test).
- `tools/humans/` — `mh.py`, `bake.py`, `decim.mjs`, `pack.py`, `profiles.json`.
- `tools/anim/` — retargeting of the CC0 clips to our skeleton → `client/src/anim-data.ts` (generated); raw pack in a git-ignored folder.
- `tools/map/` — `extract.py` (OpenStreetMap → `shared/map-data.ts`); the raw download in `tools/map/data/` is git-ignored.
- `PLAN.md` (open tasks), `PLAN-archive.md` (finished tasks), `PROGRESS.md` (technical log, one section per task; read by section, never whole), `.claude/agents/` (builder and fresh-context reviewer), `deploy/`, `docs/design.md`, `docs/details-concorde.md` (inventory of the real square's small details, autumn–winter 2026, with the D-1…D-6 sub-passes of T24), `tools/map/data-details/` (derived positions, OSM + Paris open data), `README.md`.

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

One command runs the whole list below and prints a short summary (logs in `qa/.logs/`): `cd client && npm run check` (about 33 minutes; the `anim` step alone runs close to its 20-minute limit and timed out once on 17 Dec: if it does, run it in parts with `--only=anim --seq=`; the animation sequences being the slow part; `--fast` for tsc, tests and build in 15 s; `--only=`, `--skip=`, `--seq=<anim sequences>`, `--keep=<glob of qa images to keep>`, `--par`). To look at captures, build one small sheet instead of opening full-size images: `node test/sheet.mjs ../qa/a.jpg ../qa/b.jpg`, `--crop x,y,w,h --zoom 2`, `--diff <rev> ../qa/x.jpg` (output in `qa/.sheets/`).

Who runs what: builders and reviewers run `--fast` plus only the steps they touched or doubt; the full check runs once per task, at merge, by `checker-merger`. Waiting on a full check inside a builder cost more than half of the agents' time on 16 Dec.

1. `npx tsc --noEmit` clean and `npx vitest run` green (39 tests, including one that fails if any solid street furniture stands on drivable road or outside the map).
2. `node test/shots.mjs`, `node test/cast.mjs`, `node test/looks.mjs` (character close-ups), `node test/env.mjs` (environment at player height, `qa/e-*.jpg`), `node test/cars.mjs` (cars, `qa/c-*.jpg`) and `node test/anim.mjs` (frame sequences of walk, run, idle, get-up): no page errors; look at the images in `qa/`, do not trust numbers alone. Watch draw calls (≤ ~140; 39–131 today) and triangles (≈ 260–350k in ordinary views; the hug and crowd views reach about 375k).
3. `node test/multi.mjs` (it picks a free port and stops only its own server; never `pkill`): 104 checks expected (two are flaky, B36 and B37 in `PLAN.md`).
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
- **It delegates every task** to a subagent from `.claude/agents/`, one task ID from `PLAN.md` per subagent, each with a pinned model and effort: `builder-visual` (top model, high effort: bake, scene, vehicles, animation), `builder-gameplay` (Sonnet, medium: actions, server, simulation, tests, tooling), `checker-merger` (Haiku, low: merges and runs the checks), `goldfish-reviewer` (top model, high), and the generic `builder` as a fallback.
- **Keep agents small** (audit of 16 Dec: 92 % of tokens were context re-read on each tool call). One task is about 50 tool calls; split larger ones (for example ground / trees / sculpture, not "environment"). Review fixes go to a fresh agent with the reviewer's findings, not to the builder that already carries a full context. Merges go to `checker-merger`. Independent tasks can run in parallel; tasks touching the same files run one after another.
- **Builders check themselves before handing back.** The list is in the builder agent files (game camera, edge cases run, collisions, tests that can fail, neighbours, cost, claims backed by numbers). It comes from the reviews of 16 Dec, where 10 of 11 came back "fix first" on the same kinds of finding. When a review finds a new recurring kind, add it to that list.
- **Keep the start-up small.** `PLAN.md` holds open tasks only: when a task is merged, the orchestrator moves its row to `PLAN-archive.md` and leaves one line in "Done". Agents read their row and their section of `PROGRESS.md`, and outline source files with `grep -n` instead of dumping them. A `tools:` allowlist in the agent files was tried on 16 Dec and changed nothing here (about 82k tokens at start either way), so it is not used.
- **Briefs are self-contained.** A subagent starts with no memory of the conversation, so the brief names the task ID, the goal in the owner's words, the files to start from, the constraints that apply, and what "done" looks like. A review brief also names the commit, the check command the builder ran green and the paths of its evidence sheets, so the reviewer probes instead of redoing. If the brief needs more than that, the missing knowledge belongs in `CLAUDE.md` or `PLAN.md` first.
- **Reports are short.** Builders answer in at most 12 lines and write the detail into `PLAN.md` and `PROGRESS.md`. The orchestrator reads the report and one or two images, not the logs.
- **Fresh-eyes review before telling the owner.** After a builder reports `done` on anything the owner will see, a `goldfish-reviewer` subagent (`.claude/agents/goldfish-reviewer.md`) checks it from the repo alone. Its findings go back to a builder, not into the orchestrator's hands.
- **The files are the memory.** A decision that is only in the conversation is lost when the thread closes. Write decisions to `CLAUDE.md`, tasks and results to `PLAN.md`, before ending a turn.
- **The orchestrator owns three things itself:** talking with the owner, ordering `PLAN.md`, and the final publish and push.

Exception: a change of a few lines to a document, or a one-line answer to the owner, does not need a subagent.

Starting a new session: read `CLAUDE.md`, read `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

## 10. Open items

See `PLAN.md`: "Waiting on the owner" and "Next".
