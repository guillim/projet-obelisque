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

## 2. Current state (17 Dec 2026)

Playable solo as a single HTML page, published as a Claude artifact ("Projet Obélisque"). Multiplayer works against a local server and passes emulated tests, but no server is deployed.

In the game today:

- The square at its real dimensions and layout from OpenStreetMap (octagon with corner areas, island about 30 × 158 m, playable area about 213 × 344 m, long axis north–south): obelisk, two fountains with animated jets, pavilions and statues, rostral lamps, north palaces, street, river and bridge, trees, benches, kiosks, knockable bollards and traffic lights.
- Traffic scheme of today's square (T15): the east half, towards the Tuileries, is a pedestrian esplanade with no markings; AI traffic runs only on the west carriageways (two closed lanes from OpenStreetMap, never east of the island). The player can still drive anywhere and the lap still loops the island (defaults to confirm with the owner).
- On foot and by car from the same session; 6 shared cars, 12 AI traffic cars on lanes, 40 pedestrians.
- Impact physics: pedestrians, the mannequin, other players and street furniture are thrown or knocked over, then people get back up.
- Hug between two players: the hugged player is lulled for 5 seconds with hearts above the head. Offline, a "Mannequin" stands in and hugs back.
- A lap timer around the island, 14 gold coins to collect, a tag game ("chat") in multiplayer.
- 10 character profiles on real human meshes, assigned at random, with a random shirt colour per person. Pass 3 (T1, 17 Dec): stitched hems, looser clothing, skin and fabric grain, more varied faces, bob hairstyle as a closed shell.
- Cars (T8, 17 Dec): two original procedural models, a compact electric SUV and a 2000s five-door supermini, same class and proportions as the owner's references but no badge or copied body; 18 cars in 13 draw calls, near/far LOD at 55 m, wheels steer and spin, interiors.
- Takedown (T14, 17 Dec): on-foot button, 1.3 m reach, 3 s cooldown; the target falls for 3 s, the attacker slides seated and gets up after 1.2 s, 4 s immunity after; refused on anyone down, lulled or immune; server windows derive from the sim constants. Defaults chosen by the orchestrator, to confirm with the owner.
- Punch (T13, 17 Dec): on-foot button, 1.7 m reach, 1 s cooldown, 0.9 s stagger with a real step back, 2.5 s immunity on the target; a sprinting punch knocks down. Server decides the strong hit from its own speed estimate and enforces range, cooldown and immunity.
- Movement (T3, 17 Dec): turning lean above the hips, start and stop settle, a CC0 knock-back clip chained into the get-up, a real embrace for the hug.
- Pedestrians (T21, 17 Dec): a third walk in groups of 2–3 and pause to talk, 2–6 sit on benches (CC0 sit clips), one in three idle holds a phone (one instanced slab). Deterministic per-person RNG in `shared/peds.ts`, render side in `client/src/people-behaviours.ts`.
- Minimap (T20, 17 Dec): static layer cached, real island, islets, esplanade tone, the four closures.
- Hug arms (T19, 17 Dec): solved against the partner's real body and height (one arm over, one under, elbows kept outside the torso and head).
- Hug (T16, 17 Dec): the pair turns face to face and steps to 0.45 m during the first 0.3 s of the gesture, the hugger's stick is ignored for 0.9 s; the Mannequin turns towards the player once up.
- Hair (T17, 17 Dec): baked shells for the short styles with feathered edges and strand texture, a real buzz cut, the bob as a cap plus hanging rows.
- Map edges (T18, 17 Dec): the four openings end on visible, solid closures (road works on the rue Royale, chained bollards and a swing barrier at the bridge, the closed Tuileries gate, a generic bus and van across the avenue) with a few metres of street painted beyond.
- Environment pass 2 (T7, 17 Dec): fan-pattern setts on the roadway, granite slabs with kerbs elsewhere, normal-mapped ground, detailed lamps, bollards, benches, kiosks and fountains, rippling water, façade relief, grass and leaf cards. Kerbs are visual only (B10).

Known limits: benches and kiosks are placed by hand (not in the map data), the four street openings end on an invisible limit, the river is hidden; short hair is still painted on (B17), no facial expressions, no finger bones; the fall is the same clip whatever the hit direction, some foot slide on landing frames, and nobody turns to face the other during a hug (B16). Tree crowns are faceted, statues are simple.

Owner's verdict on iPhone (16 Dec): fluidity and load time good; characters and environment each at about 40 % of the ideal; cars better. T1 pass 3 and T15 await his new figure.

**Never yet verified on a real device:** the real-size square (T6), the clip-based animation (T2), the characters pass 3 (T1), the movement polish (T3), the faces (T4), the two car models (T8), the punch (T13), the takedown (T14), the lighter page (T11), the hug step-in (T16), the hair shells (T17), the closures (T18), the hug arms (T19), the minimap (T20), the pedestrian behaviours (T21), the environment pass 2 and its cheap ground path (T7), the pedestrian east half and the character frustum culling (T15), and anything multiplayer between real phones (hug, hit relay, shared props, tag).

## 3. Hard rules

**Legal and assets**

- This is an original game "inspired by" a genre. No names, logos, characters, UI or assets from GTA, Fortnite, Counter-Strike, Rockstar, Epic, Valve or Take-Two. Characters are original creations.
- No real car brands, shop signs or advertising. Cars may follow the class and proportions of real models the owner names as references, but carry no badge or name and are not exact replicas of a real body.
- Never extract geometry from Google Maps or Google Photorealistic 3D Tiles.
- Assets are either generated by code in this repo or CC0. The one exception is map layout derived from OpenStreetMap (ODbL): the credit "© OpenStreetMap contributors" must stay in `README.md` and on the start screen, and the raw download is never committed or bundled.
- Current third-party data: MakeHuman / MPFB2 base mesh, morph targets and "game_engine" rig and weights, and the Quaternius Universal Animation Library clips, all CC0. Raw packs are never committed or bundled.

**Content**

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
- Environment map generated from the painted sky; detail texture injected with `onBeforeCompile`.
- Page weight (T11, 17 Dec): 2.48 MB; body maps 768 px, normals recomputed at load, expression deltas in a float texture read by vertex id (12 of 16 attribute slots used), only the player's profile decoded before the start screen, the rest in idle callbacks.
- Three people detail levels: near, far, and a 1.2k-triangle level beyond 30 m; cars switch to the far model at 45 m.
- Characters: people outside the camera frustum beyond 14 m are not drawn, and at most the 10 closest use the near detail level (added 17 Dec to pay for 40 walkers; worst scene 410k → 320k triangles).
- Performance guard, in this order: lower the pixel ratio (max 2, min 0.75), then turn off the dynamic shadow, then switch the ground to its cheap path (no normal maps, 3 texture reads per pixel instead of 6; `__game.groundDetail`), then reduce the crowd to 12.

**Characters: real human meshes, baked offline.** The first two character systems (boxes, then articulated primitives with painted faces) read as dolls. The owner asked for real faces and fluid limbs. Decision:

- Source the body from MakeHuman's CC0 base mesh and morph targets, fetched from the MPFB2 GitHub repo. This gives real anatomy, faces and hands with clean licensing.
- Bake 10 profiles offline in `tools/humans/bake.py`: morphology, clothes made by inflating and smoothing the body surface, shoes from the convex hull of the foot, hair, glasses, and textures painted by code in the 3D space of the base mesh (body 1024 px, face 512 px on a second cylindrical UV set).
- Simplify once, shared by all profiles, with meshoptimizer: about 11,700 triangles near, 3,700 far.
- Render with instanced skinning: 22 bones, bone matrices stored in a small float texture (one row per person), one draw call per profile and detail level.
- Animate from authored clips: the Quaternius Universal Animation Library (CC0, fetched from opengameart.org) is retargeted offline to the 22 bones by `tools/anim/` into `client/src/anim-data.ts`. Idle (three variants), walk, jog, sprint, lying and get-up come from clips, blended on speed, with the step cycle driven by distance travelled. Arms for walk and run and the legs' knee tracking are authored in the retarget step because the source clips read badly on our bodies. Still computed: the hug arms and the fall itself.
- Fingers are not bones: a relaxed, slightly curled hand is baked into every profile.
- Faces (T4, 17 Dec): four MakeHuman CC0 expression deltas (eyelids, smile, mouth open, brows up) baked once for the 943 face vertices of the near mesh and applied in the skinning shader through three interleaved attributes plus a per-instance weight. Blink, smile on hug, "oh" on punch and fall. Since T11 the deltas live in a float texture: 12 of 16 vertex attribute slots used.

**Delivery.** The page is published with the artifact tool. The repo was pushed to GitHub on 16 Dec 2026. A deployment script for a small Ubuntu droplet with Caddy exists in `deploy/setup.sh`; it is on hold by the owner's choice.

## 5. Repository map

- `shared/` — deterministic simulation and protocol: `world.ts` (map, statics, lanes, props), `car.ts`, `walker.ts`, `lap.ts`, `traffic.ts`, `peds.ts`, `proto.ts` (constants, spawns, coins).
- `client/src/` — `main.ts` (loop, modes, hug, impacts, coins, tag, minimap, perf guards, `window.__game` test hooks), `scene.ts` (the square and vehicles), `people.ts` (character renderer and animation), `humans-data.ts` (generated, do not edit), `net.ts`, `input.ts`, `audio.ts`, `effects.ts`, `tuning.ts`.
- `client/test/` — `sim.test.ts` (vitest), `shots.mjs`, `cast.mjs`, `multi.mjs` (Playwright).
- `server/` — `index.ts` (HTTP static + `ws` relay), `bots.mjs` (load test).
- `tools/humans/` — `mh.py`, `bake.py`, `decim.mjs`, `pack.py`, `profiles.json`.
- `tools/anim/` — retargeting of the CC0 clips to our skeleton → `client/src/anim-data.ts` (generated); raw pack in a git-ignored folder.
- `tools/map/` — `extract.py` (OpenStreetMap → `shared/map-data.ts`); the raw download in `tools/map/data/` is git-ignored.
- `PLAN.md` (shared task list), `locks/` (one file per task in progress, see its README), `PROGRESS.md` (technical log), `.claude/agents/` (builder and fresh-context reviewer), `deploy/`, `docs/design.md`, `README.md`.

## 6. Commands

```
# client
cd client && npx tsc --noEmit && npx vitest run && npx vite build     # → client/dist/index.html

# server
cd server && npm run build                                            # → dist/server.mjs

# characters (needs a clone of makehumancommunity/mpfb2; path set in tools/humans/mh.py)
cd tools/humans && python3 bake.py && python3 pack.py                 # → client/src/humans-data.ts (pack.py needs numpy, Pillow and node for meshoptimizer)
```

## 7. Checks before reporting

1. `npx tsc --noEmit` clean and `npx vitest run` green (36 tests, including one that fails if any solid street furniture stands on drivable road or outside the map).
2. `node test/shots.mjs`, `node test/cast.mjs` and `node test/anim.mjs` (frame sequences of walk, run, idle, get-up): no page errors; look at the images in `qa/`, do not trust numbers alone. Watch draw calls (≤ ~140) and triangles (≈ 150–320k on the shot views; about 400k only with 10 people at near detail within 13 m). Characters pass 3 and the frustum culling are not yet seen on iPhone.
3. `pkill -f server.mjs` then `node test/multi.mjs` with a timeout: 30 checks expected.
4. Publish `client/dist/index.html` to the artifact, commit, push.
5. Report in a few lines: what changed, what was verified in emulation, what still needs his iPhone.

Test notes: Playwright runs system Chrome with `--use-angle=swiftshader` in `#test` mode (no animation loop; drive it with `window.__game`). The multiplayer test must not depend on join order.

## 8. How to work with the owner

- He wants long autonomous stretches of work, not questions. If a choice truly changes the outcome, ask one A/B question; otherwise pick the sensible default and say so in one line.
- **Never end a turn asking him to test on his iPhone or to confirm a default** (his words, 17 Dec: autonomous for 99 % of the cases). Publish, push, note what is unverified in `PLAN.md`, and take the next task. He will test when he wants to.
- Replies are read on a phone: lead with the result, keep it short.
- Be honest about limits. Say what is not photoreal, what is untested, what is blocked.
- Do not leave abandoned code or infrastructure behind.

## 9. Working mode: one orchestrator, many short-lived workers

The main session is an **orchestrator**. It must keep its own context small, because a long session that reads code and build output fills up and then forgets the project's reasons. This follows the Elephant-Goldfish idea: one agent keeps the long memory, and fresh agents that see only the written documents do the work and the reviews.

Rules for the orchestrator:

- **It does not implement.** No editing source files, no running builds, bakes or test suites, no reading large files or tool output in the main context. Its tools are `CLAUDE.md`, `PLAN.md`, short git commands, and subagents.
- **It delegates every task** to a `builder` subagent (`.claude/agents/builder.md`), one task ID from `PLAN.md` per subagent. Tasks run in parallel only when their locks (`locks/<ID>.md`, see `locks/README.md` and the rules at the top of `PLAN.md`) list disjoint files; otherwise one after another. The orchestrator may write the locks itself before launching the builders, in one pushed commit, so that two builders never race for the same claim.
- **Briefs are self-contained.** A subagent starts with no memory of the conversation, so the brief names the task ID, the goal in the owner's words, the files to start from, the constraints that apply, and what "done" looks like. If the brief needs more than that, the missing knowledge belongs in `CLAUDE.md` or `PLAN.md` first.
- **Reports are short.** Builders answer in at most 12 lines and write the detail into `PLAN.md` and `PROGRESS.md`. The orchestrator reads the report and one or two images, not the logs.
- **Fresh-eyes review before telling the owner.** After a builder reports `done` on anything the owner will see, a `goldfish-reviewer` subagent (`.claude/agents/goldfish-reviewer.md`) checks it from the repo alone. Its findings go back to a builder, not into the orchestrator's hands.
- **The files are the memory.** A decision that is only in the conversation is lost when the thread closes. Write decisions to `CLAUDE.md`, tasks and results to `PLAN.md`, before ending a turn.
- **The orchestrator owns three things itself:** talking with the owner, ordering `PLAN.md`, and the final publish and push.

Exception: a change of a few lines to a document, or a one-line answer to the owner, does not need a subagent.

Starting a new session: read `CLAUDE.md`, read `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

## 10. Open items

See `PLAN.md`: "Waiting on the owner" and "Next".
