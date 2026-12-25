# Projet Obélisque — project memory

Read this first. With `docs/domaines/`, it records what we are building, why each technical decision was made, and the rules that must keep holding. Update them whenever a decision changes. The shared task list, done and planned, is `PLAN.md`: every agent reads and updates it. Detailed technical history of each pass lives in `PROGRESS.md`.

> **Look up the rules yourself, before you edit.** This file holds only what every task needs. The decisions, budgets, traps, file map, limits and checks of each part of the game are in `docs/domaines/`. Every agent, builder, reviewer or contributor, MUST open the domain file of each path it is about to touch and read it in full first: nobody will paste those rules in the brief.
>
> 1. Find your paths in the table below and read every file named on their rows, in full, before the first edit.
> 2. Touching several domains means reading each of their files.
> 3. A rule you do not find here is in the domain file: look there (`grep -rn <word> docs/domaines/`) before assuming there is none.
> 4. A new decision, limit, file or check is written in its domain file, in the same commit as the code. This file changes only for a rule that applies to everyone.

| If you touch these paths | Read this file first, in full |
|---|---|
| `client/src/neige.ts`, `client/src/equipement.ts`, `client/src/scene.ts`, `client/src/decor/`, `client/src/facades.ts`, `client/src/lointain.ts`, `client/src/ornements.ts`, `client/src/sculpture.ts`, `client/src/pierre.ts`, `client/src/marks.ts`, `client/src/saison.ts`, `client/src/temporaire.ts`, `client/src/sol-vie.ts`, `client/src/densite.ts`, `shared/world.ts`, `shared/map-data.ts`, `shared/marks-data.ts`, `shared/furniture-data.ts`, `tools/map/`, `tools/arbres/` | `docs/domaines/decor.md` |
| `client/src/soleil.ts`, `client/src/contact.ts`, `client/src/decor/ciel.ts`, `client/src/decor/sol.ts`, `client/src/decor/sol-texture.ts`, `client/src/sol-vie.ts`, `client/src/decor/sud.ts`, `client/src/decor/nuit.ts`, `shared/nuit.ts`, `client/src/ornements.ts`, and any light, shadow, reflection, material or colour, wherever it is | `docs/domaines/lumiere.md` |
| `client/src/people.ts`, `client/src/personnages/`, `client/src/humans-data.ts`, `client/src/far-data.ts`, `client/src/anim-data.ts`, `tools/humans/`, `tools/anim/` | `docs/domaines/personnages.md` |
| `shared/maths.ts`, `shared/comportements/`, `shared/peds.ts`, `shared/but.ts`, `shared/npc.ts`, `shared/friend.ts`, `shared/crepes.ts`, `shared/camion.ts`, `shared/concert.ts`, `shared/foule-humeur.ts`, `shared/ambiance.ts`, `shared/pigeons.ts`, `client/src/concert.ts`, `client/src/concert-fond.ts`, `client/src/crepes.ts`, `client/src/crowd-data.ts`, `client/src/densite.ts`, `client/src/jeu/foule.ts`, `client/src/jeu/pnj.ts`, `client/src/personnages/` (it also draws the concert and ambient crowds), `tools/humans/foule.mjs` | `docs/domaines/comportements.md` |
| `client/src/main.ts`, `client/src/graine.ts`, `client/src/jeu/`, `shared/gisant.ts`, `client/index.html`, `client/src/input.ts`, `client/src/tuning.ts`, `client/src/audio.ts`, `client/src/audio-corps.ts`, `client/src/guet.ts`, `client/src/emotes.ts`, `client/src/balloons.ts`, `shared/actor.ts`, `shared/cibles.ts`, `shared/hug.ts`, `shared/punch.ts`, `shared/chute.ts`, `shared/kick.ts`, `shared/coups.ts`, `shared/takedown.ts`, `shared/duo.ts`, `shared/passage.ts`, `shared/noel.ts`, `shared/glisse.ts`, `shared/biathlon.ts`, `shared/mosaique.ts`, `shared/festival.ts`, `shared/playa.ts`, `shared/cube.ts`, `client/src/techno.ts`, `shared/drones.ts`, `shared/balloon.ts`, `shared/emote.ts`, `shared/names.ts`, `shared/lap.ts`, `shared/walker.ts`, `shared/escalade.ts` | `docs/domaines/jeu.md` |
| `client/src/cars.ts`, `client/src/cars-hd.ts`, `client/src/cars-f1.ts`, `client/src/cars-moto.ts`, `client/src/cars-conducteur.ts`, `client/src/cars-coque.ts`, `client/src/cars-bouts.ts`, `shared/looping.ts`, `shared/drift.ts`, `shared/cabre.ts`, `client/src/jeu/looping.ts`, `client/src/effects.ts`, `client/src/explosion.ts`, `client/src/debris.ts`, `client/src/jeu/explosions.ts`, `shared/explosion.ts`, `shared/dommages.ts`, `shared/contacts.ts`, `client/src/jeu/contacts.ts`, `client/src/battes.ts`, `client/src/jeu/batte.ts`, `client/src/jeu/voiture.ts`, `client/src/tuning.ts`, `shared/car.ts`, `shared/traffic.ts`, `shared/world.ts` (lanes, parked cars) | `docs/domaines/voitures.md` |
| `server/`, `shared/proto.ts`, `shared/instantane.ts`, `shared/diffusion.ts`, `client/src/net.ts`, `client/src/jeu/reseau.ts` | `docs/domaines/reseau.md` |
| `client/src/prechauffe.ts`, `client/src/finesse.ts`, `client/src/jeu/boucle.ts`, `client/src/blob.ts`, `client/src/ycc.ts`, `tools/blob.py`, and any new mesh, texture, material or draw call, wherever it is | `docs/domaines/performance.md` |
| `client/src/hd.ts`, `client/public/tex/`, `tools/tex/` | `docs/domaines/textures-hd.md` |
| `client/test/`, `client/package.json`, `client/package-lock.json`, `client/tsconfig.json`, `client/vitest.config.ts`, `qa/`, `docs/`, `.claude/`, and any document at the root (what `docs.mjs` enforces) | `docs/domaines/tests.md` |
| `.github/`, `.githooks/`, `deploy/`, `render.yaml`, `client/vite.config.ts`, `client/build-cdn.mjs`, `client/dist-cdn/`, publishing | `docs/domaines/livraison.md` |
| `client/src/zones/`, `client/public/zones/`, `shared/zones.ts` | `docs/domaines/zones.md` |

Owner: Guillim (GitHub `guillim`). He tests on his own iPhone and gives feedback in short messages, in French or English. Code comments, UI text, commit messages and docs are in French; keep that.

## 1. What we are building

A browser game in the spirit of an open-world city game, set on a faithful, small, very high quality map: the Place de la Concorde in Paris. The idea is one small place done very well rather than a big empty city.

Product goals, in priority order:

1. **Fluidity on iPhone.** This is the thing the owner praises most and it must never regress. Every visual gain has to be paid for with a trick that keeps the frame rate.
2. **Realism of the visuals**, pushed further at each pass: environment first, now characters. The owner's reference for the target level is the latest AAA open-world games. We aim at that level of believability; we do not copy them (see section 3).
3. **Mobile only, nothing to install.** One URL, played in landscape with touch controls.
4. **Multiplayer free roam by default.** Several players on the same square, on foot and in cars, with light social mechanics.
5. **Physical believability.** Nothing passes through anything "like a ghost": every contact has a visible physical consequence.

Not goals for now: desktop polish, missions or story.
## 2. Current state (23 Dec 2026)

Playable solo as a single HTML page (3.32 MB), plus two optional packs fetched after play starts, photos (buildings and sky, 1.5 MB) and people (6.0 MB), published as a Claude artifact. Multiplayer is online since 24 Dec (GitHub Pages page, Render free server: `docs/domaines/reseau.md`), never tried between real phones (T10).

In the game: the real square in summer afternoon light with the city around it, walking and driving (8 shared vehicles, one a single-seater race car and one a race motorbike, two loop-the-loops in a row, a handbrake to drift, 14 AI cars; cars that hit each other explode and end up as wrecks), 36 pedestrians with goals, an ambient crowd of 200, a concert with 150 spectators, a crêpe truck, a secret passage to a night festival with a climbable rainbow cube and its techno, pigeons, heart balloons, climbing over barriers and bollards and onto cars and the stage, hugs, punches, kicks and ground takedowns between any two people, emotes, lap timer and 14 coins. What exists in detail, and its known limits, is at the top of each domain file.

Owner's verdict on iPhone: 16 Dec, characters and environment each about 40 % of the ideal; 23 Dec, "environment looks good"; 25 Dec, rue Royale and Tuileries by day "hyper fluide et assez réaliste".

Measured on his iPhone on 23 Dec (build 1f921fd, `docs/domaines/performance.md`): both packs load inside the game, and it holds 60 fps at x2 with the new light and at the concert with its detailed people. Build a0bf49d (far trees as pictures, T141): "It is smooth" (owner, no report pasted).

**Never verified on a real device** (undated: 23 Dec)**:** T94's loading screen; T210's and T230–T233's horizon, trees, wall greenery; T155's far people; the night's rainbow cube, its climb, lights and techno, which nobody has heard (T64d); T100's hair, ears and renamed people pack `p2`; climbing and its moves (T56); T99's half-turns, sprint stops, last steps and bat hand; T98's contacts (a car against someone lying down or a pushed car); T91's sunlight, contrast and ground, T95's pale palace stone and dark glass, T92's glowing concert poster, T93's glass buttons; the double loop, race motorbike, handbrake button, roll and drift on the spot, night elephants and fireworks, the Christmas world and its biathlon; T88's opaque canvas and trees; the looks of detailed people near the camera and the palace façades of T83, T84, T89; the baseball bat, damage from obstacles and strikes on someone lying down (PR #11, T87); the trees, photo sky, closed hug and new ground of T80, T76, T81; the new people, their poses, walk, crowds and night (T73, T74, T77, T78) and the ground-hold camera (T82); T67's graded crashes and T69's effects (and their frame cost; 22 Dec); T49's motion pass (and its fill cost; 20 Dec); T36–T37's summer light, sky, trees, baked shadows and grade (19 Dec); the real-size square (T6), the clips (T2); everything added in the night of 17–18 Dec; multiplayer between real phones; WebP textures and the blob decoder on iOS Safari; all sound on iOS.

## 3. Hard rules

**Legal and assets**

- This is an original game "inspired by" a genre. No names, logos, characters, UI or assets from any existing commercial game, studio or publisher. Characters are original creations.
- **Never name the reference game or its studio anywhere in the repo** (owner, 20 Dec): not in code, comments, docs, PLAN, PROGRESS, commit messages, branch names, PR text or test names. GitHub may take down repositories that look like pirate or clone projects. Say "AAA open-world reference" or "the owner's reference shots" instead.
- No real car brands, shop signs or advertising. Cars may follow the class and proportions of real models the owner names as references, but carry no badge or name and are not exact replicas of a real body.
- Never extract geometry from Google Maps or Google Photorealistic 3D Tiles.
- Assets are either generated by code in this repo or CC0. Since 22 Dec (owner: "fine if we need it"), free files whose licence only asks to keep a notice (MIT, for example the Microsoft Rocketbox people) are allowed when needed: keep the notice in the repo and in the game. Nothing whose licence forbids storing the files in a public repository. Files that only need a visible credit (CC BY, City of Paris open data) are allowed without asking (owner, 25 Dec): credit them in `README.md` and on the start screen; share-alike or non-commercial files: ask first. Map layout from OpenStreetMap (ODbL): the credit "© OpenStreetMap contributors" must stay in `README.md` and on the start screen, and the raw download is never committed or bundled.
- Current third-party data: MakeHuman / MPFB2 base mesh, morph targets and "game_engine" rig and weights, the Quaternius Universal Animation Library clips, and the HD texture pack's photos (T52, buildings only since T55: Poly Haven "Beige Wall 002", ambientCG "Tiles143"), all CC0; and the near people of T74, five adults of the Microsoft Rocketbox library (MIT, © Microsoft; notice in `tools/humans/proches/LICENCE-Rocketbox-MIT.md` and shipped with the pack as `tex/LICENCE-Rocketbox-MIT.txt`). Raw packs are never committed or bundled; only the encoded packs (`client/public/tex/`) are committed.

**This repository is public (owner, 23 Dec)**

- Anyone can read every file, every commit of every branch, PR texts and CI logs, for good: a deleted line stays in the history. Never write there a key, token, password or `.env` file, an e-mail address, a phone number or postal address, a private host, IP or account ID, or anything about the owner's work or other projects. Keys live only in the settings of the service that uses them (Render, GitHub secrets). Commit with a `noreply` address. A leak is reported to the owner at once and the key revoked: removing the line is not enough. Test pages, captures and logs obey the same rule.

**Content**

- **Same rules for everyone (owner, 17 Dec).** Every action between people (hug, punch, takedown, kick, car hit) works the same whoever does it and whoever receives it: player, other player, pedestrian (PNJ). Pedestrians can do to the player everything the player can do to them, and the player receives exactly the same effects (stagger, fall, get-up, lull). Code actions once, actor-agnostic, in `shared/`.
- Impacts are non-graphic. Nobody is hurt; people always get back up. This covers car hits and the planned punch and takedown actions: no blood, no injury, no weapons. One exception (owner, 23 Dec): a baseball bat, used on cars only and never in hand during an action with a person (`docs/domaines/voitures.md`). Second one, proposed, valid once the owner merges it: the biathlon rifle of the Christmas world, which never leaves the range and only hits its plates (`docs/domaines/jeu.md`).

**Engineering**

- Three.js is pinned to `0.187.0`. Do not bump it casually.
- Keep the game a single self-contained HTML file (`vite-plugin-singlefile`) that starts and plays on its own. Since 20 Dec (owner's go on T52) it may be followed by an optional HD texture pack fetched after play starts (same origin, versioned names; the game stays on its built-in textures if the pack is missing, slow or unsupported). The artifact host blocks WebSocket, so the published page is solo only.
- Simulation code in `shared/` must stay deterministic and free of rendering imports; client and server both use it.
- Before saying something works, run the checks in section 7 and say plainly what was not verified on a real iPhone.

## 4. Technical decisions and why

Only the decisions every task needs. All the others, with their reasons and costs, are in `docs/domaines/` (table above).

**Browser, not a native engine.** The owner wanted mobile-only with zero install. A URL is the simplest possible install on iPhone.

**Three.js `WebGLRenderer`, Vite, TypeScript strict.** Chosen after two research passes (`reports/` in the first session). WebGL2 is the dependable path on iOS; WebGPU was kept out because support and performance on iPhone were not reliable enough to bet fluidity on. Three.js is also the library an AI writes most reliably, which matters because Claude writes all the code.

**No Rust/WASM, no physics engine.** Considered and rejected. The cost is in the GPU, not in game logic, so Rust would add build complexity for no visible gain. The world is flat, so a hand-written 2D simulation is enough.

**2D deterministic simulation rendered in 3D.** Sim coordinates: origin = the obelisk, y along the square's long axis (towards the rue Royale), x across it; the frame is rotated 25.8° from true north. Layout constants come from `shared/map-data.ts`, generated by `tools/map/extract.py` from OpenStreetMap. Rendered at `(x, 0, -y)`. Heading `h` is 0 = east, counter-clockwise; meshes are built facing +x and use `rotation.y = h`. Fixed step of 1/60 s with render interpolation. This keeps the logic small, testable in vitest, and identical on client and server.

**Client-authoritative networking with a tiny relay.** Each phone simulates its own player; a small `ws` server relays snapshots, only sanity-checks movement and owns shared state (`docs/domaines/reseau.md`).

**Everything procedural.** Textures, geometry and baked shadows are made by code, except the optional photo pack.

**Fluidity is paid for.** Around 100 to 150 draw calls, no full-screen pass, and rule 3b (§7) for any rendering change. New objects must be in the scene at load, not created at first use (`docs/domaines/performance.md`).

**Code by domains that evolve in parallel (owner, 21 Dec).** Many new behaviours and objects are coming (people above all), so the code is split into domains that separate agents can change at the same time without conflicts. Rules: one domain per folder (`client/src/jeu/` the game loop and modes, `client/src/personnages/` the character renderer and its pose layers, `client/src/decor/` the square's static scenery, `shared/comportements/` pedestrian goals and behaviours); a new behaviour, pose layer or scenery piece is a new file plus one registration line in its domain's registry, not an edit of a long shared file; the old entry files (`main.ts`, `people.ts`, `scene.ts`, `peds.ts`, `but.ts`) stay as thin entry points that keep their exported names, so other domains' imports do not move; a file over ~500 lines is split along its domain. How to add a pedestrian goal: `docs/domaines/comportements.md`; a player action: `docs/domaines/jeu.md`; a pose: `docs/domaines/personnages.md`.

## 5. Repository map

The detailed map is the "Files" section of each domain file.

- `shared/`: deterministic simulation and protocol, no rendering imports (`shared/comportements/`: pedestrian behaviours).
- `client/src/`: the game (`jeu/` loop, actions, interface; `personnages/`; `decor/`; one file per other subject). `client/test/`: vitest and Playwright checks.
- `server/`: HTTP static, `ws` relay and checks. `tools/`: offline generators (`humans/`, `anim/`, `tex/`, `map/`, `blob.py`).
- `docs/domaines/`: rules, map and checks by domain. `docs/design.md` (technical overview), `docs/details-concorde.md` (the square), `docs/details-royale-tuileries.md` (zones).
- `PLAN.md` (open tasks, backlog), `PLAN-archive.md` (finished tasks, one-line Done list, log, closed backlog, ID map of the 18 Dec merge of `main`), `PROGRESS.md` (technical log), `.claude/agents/` (builder, builder-visual, builder-gameplay, checker-merger, fresh-context reviewer), `deploy/`, `README.md`, `CONTRIBUTING.md` (what a contributor or their agent runs before a PR).

## 6. Commands

```
# client
cd client && npx tsc --noEmit && npx vitest run && npx vite build     # → client/dist/index.html

# server
cd server && npm run build                                            # → dist/server.mjs

# characters (needs a clone of makehumancommunity/mpfb2; path set in tools/humans/mh.py)
cd tools/humans && python3 bake.py && python3 pack.py                 # → client/src/humans-data.ts
cd tools/humans && node loin.mjs                                       # → client/src/far-data.ts (always after pack.py)
```

## 7. Checks before reporting

All from `client/`, with `MULTI_PORT=<free port>`; one command runs the checks and prints a short summary (logs in `qa/.logs/`). Options and harness: `docs/domaines/tests.md`; what each script proves: "Checks" in its domain file.

| When | Command |
|---|---|
| As you go, before handing back, at a merge, before a PR | `npm run check -- --fast` (tsc, vitest, build, docs; under a minute) |
| Only after the owner's yes | rendering tests: any step that opens a browser (`npm run check` alone, `--impact`, `--profond`, `--only=<browser step>`, `regression`, `multi`, `ab`, `perf`) |
| After a failure | `npm run check -- --resume` (same code only) |

**Merges take minutes (owner, 23 Dec: PR #11 took over 6 hours, nearly all of it tests).**
- **Merge first, fix after (owner, 23 Dec: "I prefer you bring fixes post merge"):** once the owner has agreed to a merge, the task goes to `main` as soon as `--fast` and CI are green and its builder has looked at it in the game. The review and any agreed rendering test then run on `main`; fixes go in a follow-up PR. Only a game that does not start, a page error or a broken basic action holds a merge.
- **No rendering test by default,** at any stage, for any agent: not at a merge, not once a day, not for a contributor's PR. One runs only if the owner asks for it, or if an agent strongly recommends it and he agrees.
- **Ask before launching:** an agent that thinks one is really needed does not start it. It reports which steps, why, and the expected time; the orchestrator asks the owner to confirm the wait (the full suite is about 2 hours with reruns). No answer means no run, and the merge does not wait for it.
- **Say what was skipped:** every report names the rendering tests not run. Accepted risk: a visual, frame-rate or multiplayer defect can reach `main` and be seen later.
- A builder may still open the game to look at its own change (one short probe or capture, about a minute): that is looking, not a test suite.

1. `npx tsc --noEmit` clean and `npx vitest run` green.
2. When rendering tests were agreed: no page errors, and look at the images they write in `qa/` (outside Git, absent from a fresh clone), do not trust numbers alone. Watch draw calls (≤ ~150) and triangles (≈ 290–350k).
3. Networking or actions between players: recommend `multi` to the owner (required before a deployment, T9): `MULTI_PORT=<free port> node test/multi.mjs` with a timeout. The test starts and stops its own server; never kill `server.mjs` processes globally (other worktrees run theirs), only one you started yourself, by its PID.
3b. Any change to rendering (shaders, textures, geometry, characters): give the page size, and recommend the frame-time measurement when the change can cost frames. Once the owner agrees, measure whole-frame time before and after, same SwiftShader setup, at least two runs, on the eye-level, oblique and island views, and give the page-size delta from a build of the parent commit. Fluidity is goal 1: a frame-time rise above ~5 % needs a compensating saving or the orchestrator's agreement.
4. Publish `client/dist/index.html` to the artifact, commit, push. A push to `main` also publishes by itself to GitHub Pages once the checks pass (T101).
5. Report in a few lines: what changed, what was verified in emulation, what still needs his iPhone.

Never wrap the whole check in `flock`: it takes the measurement lock itself, around its timed steps only. A lone `ab.mjs` or `perf.mjs` runs under `flock /tmp/obelisque-mesure.lock`.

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
- **Who runs what** (owner, 23 Dec): everyone runs `npm run check -- --fast`, mergers included. Rendering tests run only after the owner's yes (§7): agents recommend them in their report, the orchestrator asks him.
- **Keep the start-up small** (from main): `PLAN.md` holds open tasks only; when a task is merged, its row moves to `PLAN-archive.md` and one line goes to "Done" at the top of `PLAN-archive.md` (the log is there too). `CLAUDE.md` holds only what everyone needs, the rest is in `docs/domaines/` (T68, 22 Dec); `docs.mjs` fails if either file grows back. Agents read their row (`grep -n '^| T7 ' PLAN.md`) their domain files and their section of `PROGRESS.md`, not whole files. `PLAN.md`, `PROGRESS.md` and `PLAN-archive.md` merge as unions (`.gitattributes`).
- **Briefs are short (20 Dec).** The agent files hold the standard procedure (branch, push, checks, self-check, report). A brief gives only: the task ID, the owner's words, the base and branch to push, what to avoid touching because of parallel work, and the deliverables if unusual. Never ask an agent for rendering tests without the owner's yes (§7), and say so in the brief when he gave it. The merger pushes the integration branch; `main` moves by pull request.
- **The orchestrator gives out the IDs (owner, 22 Dec).** On 21 Dec three parallel branches each took B126. Every brief names the task ID and reserves two backlog IDs for what the builder finds on the way (e.g. "backlog IDs B133, B134"); builders, reviewers and mergers never pick an ID themselves. Before reserving, look at every remote branch, not only `main`, because other contributors number tasks too: `git fetch -q origin; git grep -hoE '\b[BT][0-9]{2,3}\b' $(git branch -r | grep -v '>') -- PLAN.md PLAN-archive.md PROGRESS.md | sort -Vu`, then take the numbers after the highest one, also skipping those reserved in briefs still running. An unused reserved ID is simply lost.
- **Briefs are self-contained.** A subagent starts with no memory of the conversation, so the brief names the task ID, the goal in the owner's words, the files to start from, the constraints that apply, and what "done" looks like. If the brief needs more than that, the missing knowledge belongs in its domain file, `CLAUDE.md` or `PLAN.md` first.
- **Agents carry only the tools they use (owner, 22 Dec).** The five agent files remove the connectors and the skills (`disallowedTools: mcp__*, Skill`): they were two thirds of an agent's 83,000-token start and almost never called. It is a list of what is removed, not of what is allowed, so nothing else can go missing by oversight. An agent that lacks a tool pushes its work and names it; the orchestrator, which keeps every tool, does that step itself or relaunches from the branch with the built-in `general-purpose` agent. A wide search where only the conclusion matters goes to the built-in `Explore` agent.
- **Reports are short.** Builders answer in at most 12 lines and write the detail into `PLAN.md` and `PROGRESS.md`. The orchestrator reads the report and one or two images, not the logs.
- **Captures are never committed (T70, owner, 22 Dec).** `qa/` was 96 % of the repository. Builders copy their evidence sheets to `<session scratchpad>/planches/<task>/`, outside their worktree, and give the paths; the reviewer reads them there and makes a missing one again with its test. That folder ends with the session: a figure or finding worth keeping is written in `PROGRESS.md`. `node test/docs.mjs` fails on any tracked capture and prints the command that removes it.
- **Fresh-eyes review, after the merge (§7).** After a builder reports `done` on anything the owner will see, a `goldfish-reviewer` subagent (`.claude/agents/goldfish-reviewer.md`) checks it from the repo alone; say what is merged but not reviewed. Its findings go back to a builder, not into the orchestrator's hands.
- **The files are the memory.** A decision that is only in the conversation is lost when the thread closes. Write decisions to their domain file (to `CLAUDE.md` only when they apply to everyone), tasks and results to `PLAN.md`, before ending a turn.
- **Two sessions at once (owner, 17 Dec).** Whichever finishes last merges the other's work into its own, fixes conflicts and keeps the best version of each part.
- **The orchestrator owns three things itself:** talking with the owner, ordering `PLAN.md`, and the final publish and push.
- **Backup to `main` through a pull request.** The owner wants integrated work on `main` at least once an hour (18 Dec). Since 24 Dec a GitHub rule asks for a pull request: push the integration branch, open or update its PR, merge it once the checks are green; no direct push, even where the account may bypass the rule. If `main` moved, merge it into the branch first. Never force-push `main`.

**Worktrees and the integration branch (19 Dec incident).** Builders and mergers work on their own local branch name and push with `git push origin HEAD:<branch>`; they never check out, reset or `branch -f` the local integration branch, because worktrees share refs and the orchestrator's checkout would silently go stale (on 19 Dec plan commits made from a stale checkout reverted T38; fixed by 7e1283c). The orchestrator runs `git pull --ff-only` and checks `git status` shows a clean tree before each commit. Every agent works in its own worktree, never in the main checkout `/home/user/projet-obelisque` (20 Dec incident: two builders edited there and one switched its branch, so an orchestrator plan commit swept unreviewed T51 code onto `main`). The orchestrator checks `git branch --show-current` is the integration branch and commits named files only (`git commit <files>`), never `-a`.

Exception: a change of a few lines to a document, or a one-line answer to the owner, does not need a subagent.

Starting a new session: read `CLAUDE.md`, read `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

## 10. Open items

See `PLAN.md`: "Waiting on the owner" and "Next".