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

## 2. Current state (19 Dec 2026)

Playable solo as a single HTML page (2.40 MB, about 88 MB of GPU textures (87.9 MB reported by `charge` after T36) uploaded at load by the T34 warm-up, same session peak as before), published as a Claude artifact. Since T34 (19 Dec) the page warms every shader, texture and buffer and calibrates the pixel ratio behind the start screen before play starts (ready about 7–8 s after opening in emulation). Multiplayer works against a local server and passes emulated tests; no server is deployed (T9, T10 wait on the owner).

In the game today:

- **The square** at real size and layout (OpenStreetMap + Ville de Paris open data; playable area about 213 × 344 m): obelisk with carved signs, fountains with jets and sculpted figures, pavilions and statues, rostral columns, lamps, palaces, quay and bridge; real road markings and kerbs; knockable street furniture; a clear summer afternoon since T36 (blue sky with cumulus, warm sun at 30°, sharp long shadows, leafy trees, dry ground with weeds and dust), patina on the stone, flags; the 2026 work sites and the south tunnel trench.
- **Moving:** on foot or by car (joystick only); 6 shared cars, 16 AI cars on the real lanes (T39; 12 before), any car can be taken; two original unbadged car models. 36 pedestrians, a Mannequin.
- **Density (T39, 19 Dec):** 10 parked cars along the kerbs (solid, cannot be taken), an ambient crowd of 200 cheap people off the roads, a third of them in the heart of the square (groups talking, people looking at monuments, walkers going back and forth; same rules as concert spectators), wear painted into the ground texture (patches, cracks, tyre marks, stains, manholes), parked scooters, pigeon flocks that fly off when approached. Sized by frame time, not by taste: 24 AI cars, 36 parked cars and 600 people were tried and cut (rule 3b).
- **Actions between people, same rules for everyone** (player, other player, pedestrian, Mannequin): hug (lull 5 s; a hugged pedestrian becomes a friend who follows and defends you 2 min), punch, kick, ground takedown for two with a hold, car hits. Pedestrians answer only when provoked, sometimes as a group. Non-graphic: everyone gets back up.
- **Social:** eight emotes in bubbles, tag game. Start screen (T35, 19 Dec): JOUER starts solo at once with no pseudo and no connection; SE CONNECTER asks for a typed pseudo (owner's choice, replacing the 18 Dec generated-names-only rule: 2–16 characters, letters with accents, digits, space, hyphen, apostrophe; one sanitiser `cleanName` for client and server; no bad-word filter, to decide before any public server), then joins, with a clear message and a solo fallback when no server answers.
- **Places:** a small concert (stage, singer, 150-spectator light crowd, procedural music), a crêpe truck with vendor and queue, heart helium balloons that lift you to 10 m; lap timer and 14 coins.
- **Characters:** 10 profiles on MakeHuman meshes, CC0 clips, blinking, gaze and a few expressions.

Known limits: the four street openings are closed by solid obstacles (T33a), but under a rue Royale barrier raised for an AI car a player can still nose in up to the invisible limit 1.7 m behind it, and is pushed back when it lowers; the Seine is shown (T38) but from the square it is only a thin band beyond the quay parapet; kerbs are visual only; no turn or start/stop clips, some foot slide; concert spectators, crêpes and the crowd's reactions are local to each phone (not relayed); see the backlog for the rest.

Owner's verdict on iPhone (16 Dec, before tonight): fluidity and load time good; characters and environment each about 40 % of the ideal; cars better.

**Never verified on a real device:** the summer light, sky, trees, baked shadows and grade of T36–T37 (19 Dec); the real-size square (T6) and the clips (T2); everything added in the night of 17–18 Dec (characters, faces, cars, details pass, punch, kick, takedowns, friend, emotes, names, concert, crêpes, balloon, joystick driving, lighter page); multiplayer between real phones; WebP textures and the blob decoder on iOS Safari; the music and sounds on iOS; the concert crowd's frame cost on an iPhone.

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
- Ground shadows baked for the summer sun (T36: west-south-west, 30° high, `SH` in `soleil.ts`): painted opaque at half resolution then laid once at 70 % in a dark, nearly neutral tint (statics, lamps, the 380 trees with sun flecks, crêpe truck), so overlaps never darken twice; one single 1024 px dynamic shadow follows the player (people, cars, traffic lights, Vauban barriers; not the many small posts). Whoever has no dynamic shadow (cars and people outside their near level or out of its reach, the concert front rows, everyone when the perf guard cuts it) stretches its blob shadow away from the sun instead.
- Silhouette billboards for distant monuments, point clouds for glows (lamps are off in daylight since T36: only the concert stage projectors glow).
- One shared `vcMetal` material for all metalwork: the vertex-colour alpha carries metalness/roughness (1 = gold, 2 = lit glass), so gilding costs no draw call; lamps and rostral columns have near/far instanced LODs (45 m), reassigned when the player moves 4 m.
- Sky painted on a 2048 × 512 canvas that covers the upper hemisphere only (the sphere repeats the horizon row below); environment map generated from it; detail texture injected with `onBeforeCompile`.
- Sky reflections without any extra pass (T38). In Three.js 0.187 a material's `envMapIntensity` is ignored unless the material holds the env map itself (otherwise the scene's intensity, 0.6, applies): the materials that must reflect (`vcMetal`, car glass, fountain water) get `scene.environment` as their own `envMap`. Car paint keeps its pre-T38 standard base at all three detail levels (no hue jump at the switch) and gets a cheap clear coat added on top in the shader (`vernis` in `cars.ts`): the env sample already read for the base, re-weighted by a coat Fresnel, plus a sharp sun lobe, with no extra texture read (`MeshPhysicalMaterial` clearcoat was tried and rejected: +5–7 % with the bonnet filling the frame, washed-out hue). Car glass is a tinted mirror (metal, vertex colour = facing reflectance); the far car levels use a baked sky tint for glass. Palace and street windows: the env reflection is boosted only where the ORM mask says glass, and their normal is tilted up so they return sky rather than the horizon band. Gold gets one broad sun lobe (a dot product) in `vcMetal`. The Seine is one unlit fragment shader kept as cheap as flat ground (two slope reads with per-vertex coordinates, first-order reflection, the sky read from a small stereographic "dome" image built once at load instead of atan/asin per pixel, quay-wall reflection without division, capped Fresnel and sun glint by repeated squaring, fog); the far ground is split along the banks so the water shows.
- Summer trees (T36): one instanced trunk mesh and opaque leaf crowns in two detail levels (5 lobes, 400 triangles within 36 m; 48 beyond), no alpha cards.
- Grade (T37) without any full-screen pass: Neutral tone mapping at exposure 1.08 (ACES and AgX compared on sheets), warm sun 2.7, sky fill 0.5, environment 0.6, warmer ground paints.
- Concert crowd (T24): one instanced mesh per crowd profile and detail level (3 × 4, up to +12 draw calls), from the far LOD re-simplified by `tools/humans/foule.mjs`: ~560 triangles under 9 m from the camera, ~300 to 16 m, ~110 beyond, chosen per person each frame and drawn nearest first. Poses come from one bone texture with a row per profile × dance loop × frame (4 × 3 × 24), shared by everyone; each instance only picks its row. Cheap material: unlit `MeshBasicMaterial`, lighting per vertex, two bones per vertex, no shadow cast or received, opaque. Only the 2 spectators nearest the camera within 6 m become full characters (within the near cap). No per-spectator AI: a spectator becomes a pedestrian only while someone acts on it (6 reserve pedestrian slots).
- Warm-up before play (T34, `client/src/prechauffe.ts`): after the deferred builds, the spawn view is rendered, then (next task) one frame with every object forced visible and unculled and every "empty" form lifted (instanced mesh with no instance, instanced geometry with `instanceCount` 0, zero draw range, invisible material), so the shader programs, shadow variants, textures and geometry buffers exist before the first frame of play, and every draw the game makes later repeats a render-state signature (program × target × blend × colour mask × topology × attribute layout) already drawn in the warm-up. This is what `node test/demarrage.mjs` measures in emulation; the real Metal states on iPhone are not verified, and a remote player's name label in multiplayer is still created in play (B92). The game starts only then (loading indicator if the player taps earlier; the wait is capped at 10 s and a failed deferred build does not block it) and nothing is drawn behind the start screen before that. Every path that starts the game goes through `begin()` and its gate `quandPret`. New objects must be in the scene at load, not created at first use; `demarrage.mjs` fails otherwise.
- Ambient crowd (T39): the 200 ambient people are appended to the concert `Crowd` (`shared/ambiance.ts`, indices from `n0`) and drawn by the same 12 instanced crowd meshes (no new draw call), up to 55 m from the camera, levels at 7 and 12 m, sun-stretched blob shadow in the same instanced draw. They never take the concert's two full-character slots: two full characters almost always active cost 9–14 % of frame time (measured with `ab.mjs`). The bone texture gains three loops (idle, talk, walk: 4 × 6 × 24 rows). Placement is checked once at creation (off the road, 3 m from any lane, clear of statics, props, spawns, concert, truck, work sites); walkers follow a pre-checked segment, so there is no per-person AI or collision. A person acted on becomes a pedestrian through the concert's promotion path. `stepCrowd` buckets ambient people in 2 m cells so pushers do not scan all of them. Local to each phone, like the concert. The performance guard's last stage also thins the ambient crowd to a third.
- Parked cars (T39) are extra entries of the instanced car fleet (no new draw call); their ground pose is computed once, they have no lamp halos, the detailed model only within 14 m and the far model beyond 26 m. Ground wear is painted into the existing ground texture (`paintBreakup`, no extra texel). Scooters are one merged mesh (no shadow cast, contact shadow painted), pigeons one instanced mesh of 24-triangle birds where only flocks within 70 m and in view are drawn (2 draw calls in all). No kiosk: none exists on the real square (T16 D-3 stands).
- Performance guard, in this order: lower the pixel ratio (max 2, min 0.75), then turn off the dynamic shadow (the shadow map stops being redrawn and its intensity goes to 0; `castShadow` is never changed, which would relink every lit program), then reduce the crowd to 12 (and the concert crowd to the 60 nearest the stage). Before play (T34), right after the warm-up and still behind the start screen or the loading indicator, the guard calibrates: it renders the real spawn view, measures frames per second against the same target of 50, and sets the pixel ratio directly to the finest level that holds (starting level, then the coarsest or the finest, then a search by halves; at most 6 probes of 8 frames or 300 ms). The level is kept in `localStorage` (`obelisque.finesse`) as the next visit's starting point; if the guard had descended to it in play, the next calibration does not search finer than it. In play the guard works as before.

**Characters: real human meshes, baked offline.** The first two character systems (boxes, then articulated primitives with painted faces) read as dolls. The owner asked for real faces and fluid limbs. Decision:

- Source the body from MakeHuman's CC0 base mesh and morph targets, fetched from the MPFB2 GitHub repo. This gives real anatomy, faces and hands with clean licensing.
- Bake 10 profiles offline in `tools/humans/bake.py`: morphology, clothes made by inflating and smoothing the body surface, shoes from the convex hull of the foot, hair, glasses, and textures painted by code in the 3D space of the base mesh (body 1024 px, face 512 px on a second cylindrical UV set).
- Simplify once, shared by all profiles, with meshoptimizer: about 11,700 triangles near, 3,700 far, plus a third level of about 1,100–1,500 triangles beyond 30 m from the camera (back to the far level at 27 m, per person), built from the far level by `tools/humans/loin.mjs` (T33d). The three levels of a profile share one set of vertex attributes and differ only by index list, so the third level costs no extra vertex memory.
- Render with instanced skinning: 22 bones, bone matrices stored in a small float texture (one row per person), one draw call per profile and detail level.
- Animate from authored clips: the Quaternius Universal Animation Library (CC0, fetched from opengameart.org) is retargeted offline to the 22 bones by `tools/anim/` into `client/src/anim-data.ts`. Idle (three variants), walk, jog, sprint, lying and get-up come from clips, blended on speed, with the step cycle driven by distance travelled. Arms for walk and run and the legs' knee tracking are authored in the retarget step because the source clips read badly on our bodies. Still computed: the hug arms and the fall itself.
- Fingers are not bones: a relaxed, slightly curled hand is baked into every profile.
- Embedded compactly (T11): geometry and clips go through `tools/blob.py` (reversible per-segment transforms, deflate, base64), decoded synchronously by `client/src/blob.ts` (a small inflate written in the repo; CRC checked in vitest). Body and face textures are stored as Y + half-resolution Cb/Cr planes in one greyscale WebP per map, split at load into R8 + RG8 textures (`client/src/ycc.ts`). WebP needs iOS 14 or later.
- Ground colour (T11): luminance and the yellow–blue chroma axis at full resolution (RG8), the remaining chroma and wetness at half resolution (RG8). Plain half-resolution chroma was tried and rejected: it washed out the thin yellow markings, which only colour draws.

**Delivery.** The page is published with the artifact tool. Since 19 Dec the artifact updated is "Projet Obélisque", slug `672c47ec-74f3-4210-96e4-f6a427537f5c` (https://claude.ai/artifact/DjwAQv4n46GV5s4NW45wAB), the one this session's artifact tool can reach; the 18 Dec artifact `3b23d199-02f1-4c0a-9b2c-0ee677dbd734` (https://claude.ai/artifact/8JZnVKf5pkPS2itRdaURsy) answers "not found" here and is no longer updated. Publish from a file inside the main checkout (the tool refuses files in other worktrees): copy the checked `client/dist/index.html` into `/home/user/projet-obelisque/client/dist/` first. The game is also hosted as a manual copy on the owner's site, https://guillim.github.io/products/obelisque/ (repo `guillim/guillim.github.io`, procedure and rules in its `_obelisque/README.md`: copy byte for byte, source archive, checks by hand, no CI); refreshed on 18 Dec to `95359a3` (T33a, b, d, e) at the owner's request, merged and live. The repo was pushed to GitHub on 16 Dec 2026. A deployment script for a small Ubuntu droplet with Caddy exists in `deploy/setup.sh`; it is on hold by the owner's choice.

**Look: summer sun like GTA (owner, 19 Dec).** Comparing our captures with GTA VI shots, the gap is light, colour and reflections, not missing effects: grey overcast light, no visible shadows, grey on grey. The owner chose a clear summer afternoon (blue sky, clouds, strong warm sun, crisp long baked shadows, leafy trees, saturated grade) over winter sun, which ends the December look of 17 Dec. Reach it with baking, colours and env-map reflections, not with extra full-screen passes; WebGPU stays out.

## 5. Repository map

- `shared/` — deterministic simulation and protocol, no rendering imports:
  - world and movement: `world.ts` (map, statics, lanes, props, work sites, balloon posts), `map-data.ts`, `marks-data.ts`, `furniture-data.ts` (generated, do not edit), `walker.ts`, `car.ts`, `traffic.ts`, `peds.ts`, `lap.ts`, `proto.ts` (constants, spawns, coins);
  - actions, same rules for everyone: `punch.ts`, `kick.ts`, `takedown.ts` (reach, cooldown, rise, immunity), `duo.ts` (ground takedown for two and hold: anchor, room check, timing; client and server), `actor.ts` (attacker side shared by every body), `npc.ts` (pedestrian and Mannequin decisions), `friend.ts` (a hug makes a friend);
  - density (T39): `ambiance.ts` (ambient crowd: placement, walkers' segments, step); parked cars and scooters are in `world.ts` (`PARKED`, `SCOOTERS`);
  - social and places: `emote.ts`, `names.ts` (suggested names and the pseudo sanitiser `cleanName`, shared by client and server), `balloon.ts`, `crepes.ts` (truck, vendor, queue), `concert.ts` (stage, 150 places, pushing and return).
- `client/src/` — `main.ts` (loop, modes, actions, impacts, coins, tag, minimap, perf guards, `window.__game` test hooks), `scene.ts` (the square), `cars.ts` (the two car models), `ornements.ts` (lamps, rostral columns, gilding, fountains, statues; the shared `vcMetal` material), `sculpture.ts` (SDF figures by surface nets, built after load), `pierre.ts` (obelisk carved stone), `marks.ts` (markings, kerbs), `saison.ts` (wear, summer trees, flags, horizon), `soleil.ts` (sun direction, shadow tint, state of the dynamic shadow), `temporaire.ts` (work sites, Heras, trench, Vauban), `people.ts` (character renderer, animation, faces), `densite.ts` (T39: ground wear painting, scooters, pigeons), `concert.ts` (stage, singer, concert crowd), `crepes.ts` (crêpe truck), `balloons.ts`, `emotes.ts` (emote atlas, bubbles, wheel), `blob.ts` (synchronous decoder of the compact data blocks written by `tools/blob.py`), `ycc.ts` (luma + chroma textures), `audio.ts` (synthesised sound and concert music), `effects.ts`, `net.ts`, `input.ts`, `tuning.ts`; generated, do not edit: `humans-data.ts`, `anim-data.ts`, `crowd-data.ts`, `far-data.ts`.
- `client/test/` — `check.mjs` (`npm run check`: the whole §7 list, logs in `qa/.logs/`), `sheet.mjs` (contact sheets), vitest files (`sim`, `densite`, `kick`, `npc`, `friend`, `emote`, `names`, `balloon`, `concert`, `crepes`, `voitures`, `blob`), Playwright scripts (`shots`, `cast`, `looks`, `env`, `cars`, `anim`, `visages`, `punch`, `kick`, `takedown`, `npc`, `emote`, `voitures`, `ballon`, `ami`, `crepes`, `concert`, `densite`, `sol`, `mobilier`, `dorures`, `saison`, `reflets`, `hud`, `perf`, `charge`, `multi`).
- `server/` — `index.ts` (HTTP static + `ws` relay and checks), `bots.mjs` (load test).
- `tools/humans/` — `mh.py`, `bake.py`, `decim.mjs`, `pack.py`, `profiles.json`, `foule.mjs` (concert crowd LOD → `client/src/crowd-data.ts`), `loin.mjs` (third detail level → `client/src/far-data.ts`, carries the CRC of the `humans-data.ts` block it comes from; `blob.test.ts` fails if they differ).
- `tools/anim/` — `retarget.py` (CC0 clips → `client/src/anim-data.ts`), `prise.py` (two-person takedown clips by code), `glb.py`, `mesure.py`, `preview.py`; raw pack in a git-ignored folder.
- `tools/map/` — `extract.py` (OpenStreetMap → `shared/map-data.ts`), `marks.py` (→ `marks-data.ts`), `furniture.py` (→ `furniture-data.ts`), `data-details/` (derived positions, OSM + Paris open data); raw downloads git-ignored. `tools/blob.py` packs the compact data blocks.
- `PLAN.md` (open tasks, backlog, short log), `PLAN-archive.md` (finished tasks, old log, ID map of the 18 Dec merge of `main`), `PROGRESS.md` (technical log), `.claude/agents/` (builder, builder-visual, builder-gameplay, checker-merger, fresh-context reviewer), `deploy/`, `docs/design.md`, `docs/details-concorde.md` (inventory of the real square's details, D-1…D-6 of T16), `README.md`.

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

One command runs the whole list below and prints a short summary (logs in `qa/.logs/`): `cd client && MULTI_PORT=<free port> npm run check` (about 50 minutes on 18 Dec); `--fast` for tsc, tests and build; `--only=a,b`, `--skip=a,b`. Who runs what: see §9.

1. `npx tsc --noEmit` clean and `npx vitest run` green (151 tests on 18 Dec on branch `t33a`, the count grows with each task; including one that fails if any solid street furniture stands on drivable road or outside the map).
2. `node test/shots.mjs`, `node test/cast.mjs` (exits non-zero if a character close-up draws nobody), `node test/anim.mjs` (frame sequences of walk, run, idle, get-up, punch), `node test/punch.mjs` (three punches on the Mannequin and one on a pedestrian, game camera, 6 checks), `node test/kick.mjs` (kick on the Mannequin at belly height, kick on a staggering target floors it and it gets up in frame, a pedestrian kicks the player, the real 10 s rule, 7 checks), `node test/takedown.mjs` (ground takedown for two, T28: on the Mannequin without and with the ÉTRANGLER hold, three taps, close camera, a pedestrian, refused in the crêpe truck, the Mannequin taking the player down; contact sheets `qa/t-seq-*.jpg`; 17 checks), `node test/npc.mjs` (pedestrians and the Mannequin acting on the player and on each other, 13 checks), `node test/ami.mjs` (a hug makes a friend: follows without walking through anyone, defends a victim only and fast, 3 max, car wait, 2 min, 16 checks), `node test/emote.mjs` (generated name and reroll on the start screen, emote wheel, bubbles on their owner's head, close bubbles never overlap, rate limit, one draw call, 27 checks), `node test/voitures.mjs` (taking an AI car, replacement, a free car against a post, 9 checks), `node test/sol.mjs` (ground close-ups) and `node test/cars.mjs` (car close-ups, brake lights), `node test/ouvertures.mjs` (T33a: the four street openings closed by solid visible obstacles; a car at 16 m/s and a walker stop on each, the barrier lowered and raised by AI cars, a walker pushed back when it lowers; 20 checks; contact sheets `qa/ouv-*.jpg`), `node test/mobilier.mjs`, `node test/env.mjs` (T7 close-ups of figures, obelisk, palaces and pavilions, plus frame time on 5 cameras; `perf` as 4th argument), `node test/ballon.mjs` (heart balloon: grab, rise to 10 m, drift, descent, landing, respawn, a pedestrian flying, no crossing of the pavilion or obelisk in descent, server-owned posts, grab after a stepped punch, 20 checks), `node test/crepes.mjs` (crêpe truck: the queue forms, a pedestrian leaves crêpe in hand, the player queues and is served, the vendor punched over the counter, the vendor hugged stays in the truck, 6 checks), `node test/densite.mjs` (T39 density: game-camera views within the budgets, ambient crowd thinned by the guard, a walker's speed, an ambient person punched then returning, pushed aside then returning, a parked car solid on foot, pigeons flying off, 17 checks; `node test/densite.mjs <page> avant` only captures), `node test/concert.mjs` (concert: stage, singer, crowd views within the triangle and draw-call budgets, the crowd opening and closing around the player, punch, kick, takedown and hug on spectators who then return, a pedestrian and a car pushing, the perf guard thinning the crowd, the far crowd mesh, 21 checks), `node test/reflets.mjs` (T38 sky reflections: the Seine visible, turquoise and moving, palace windows, car clear coat and glass, no hue jump of the car paint between 31 and 38 m, fountain curtains still falling, gilded pyramidion in the sun, budgets; 15 checks), `node test/hud.mjs` (iPhone landscape touch: every button reachable, 31 checks), `node test/accueil.mjs` (T35 start screen: JOUER solo without WebSocket, SE CONNECTER with typed pseudo, refusals, no-server message and solo fallback, layout from 568 × 320 to 932 × 430, 26 checks), `node test/demarrage.mjs` (T34, real loop in `#boucle` mode: no new shader program, texture or geometry buffer after the tap while walking, acting, driving, at the concert and around the square; loading indicator when tapping early; guard calibration before the tap; 33 checks), `node test/perf.mjs` (frame time), `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine) and `node test/charge.mjs` (load stages and GPU texture memory, one line per texture): no page errors; look at the images in `qa/`, do not trust numbers alone. Watch draw calls (≤ ~140) and triangles (≈ 290–350k).
3. `MULTI_PORT=<free port> node test/multi.mjs` with a timeout (port defaults to 2599; builders in parallel worktrees each pick their own): 64 checks expected (all phones join through the start screen) (with the ground takedown between players, its hold relayed and a refused takedown cancelled on the attacker's phone). The test starts and stops its own server; never kill `server.mjs` processes globally (other worktrees run theirs), only one you started yourself, by its PID.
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

**Worktrees and the integration branch (19 Dec incident).** Builders and mergers work on their own local branch name and push with `git push origin HEAD:<branch>`; they never check out, reset or `branch -f` the local integration branch, because worktrees share refs and the orchestrator's checkout would silently go stale (on 19 Dec plan commits made from a stale checkout reverted T38; fixed by 7e1283c). The orchestrator runs `git pull --ff-only` and checks `git status` shows a clean tree before each commit.

Exception: a change of a few lines to a document, or a one-line answer to the owner, does not need a subagent.

Starting a new session: read `CLAUDE.md`, read `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

## 10. Open items

See `PLAN.md`: "Waiting on the owner" and "Next".
