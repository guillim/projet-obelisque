# Domain: zones beyond the square

Read in full before editing the paths that the table of `CLAUDE.md` sends here. A zone also touches the world (`decor.md`), the warm-up and budgets (`performance.md`), traffic (`voitures.md`) and the relay (`reseau.md`): read those for the paths you touch. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

> **State on 24 Dec: design only (T180, phase A).** Nothing below is built yet. Each section says "planned" where it describes code to come; figures marked "from the code" were read on `origin/main` at b5737758, nothing here was measured. Phase B replaces this note by what is in the game, with its measurements and limits.

## What the owner asked (24 Dec)

"People are asking to expand the map in the game to go beyond only the square of obelisk. We need a way to keep the game smooth and light. The initialization should stay on the actual current game. But if a player comes very close to a street going out of the square, then he should be able to switch into a new map that would load only at that time. This way we can add many more Paris streets, squares, and other locations without damaging the fluidity and the loading time of the game." Pilot: the rue Royale up to the Madeleine, rough in T180 (plain volumes), finished look in T181.

Agreed with him:

1. Start-up unchanged: same square, same page start, same load time. Nothing of a zone is downloaded, built or compiled before play starts.
2. Heading for an exit starts the load early; the zone is prepared in small slices, programs compiled ahead, no frame hitch.
3. The street is the airlock: one drives or walks in, no black screen. A zone that is not ready (slow network, failure, no pack) leaves the exit closed by what closes it today, and the game whole on the square.
4. A fixed budget per zone, so that twenty places run as one. A later zone is mostly data.

This overturns "a larger map" in the non-goals of `CLAUDE.md` §1 (changed in the same commit).

## Decisions

- **One coordinate space, no second world.** A zone is a region of the simulation frame of the square (origin = obelisk, +y towards the rue Royale). No teleport and no world object passed around: `WORLD.halfW` / `halfH` are read on 113 lines of 36 files (from the code), and `STATICS` in 25 files. `WORLD` stays the square for ever (its grids, pedestrians, crowd, pigeons and balloon are sized on it at load). What grows is the **play area**: the square plus the boxes of the zones that are open.
- **The square is the hub and stays in memory.** Hub plus one zone at a time. Opening a second zone first closes and frees the first. Unloading the hub is not planned; it would only come if the GPU memory measured with a zone loaded demands it.
- **The page holds the catalogue, the network holds the zone.** The catalogue (`shared/zones.ts`, planned) is a few numbers per zone: its name, its gate (which opening of the square, or of another zone later), the boxes of its play area, its pack name and version, and the far-scenery pieces it replaces. It is in the page and in the server, because the server must accept a player there without ever loading a pack, and because the game must know where to start loading from. Everything else (footprints, pavements, kerbs, markings, furniture, geometry and textures of T181) is in a pack fetched on approach, same origin, versioned name, kept in the Cache API like the photo pack (`textures-hd.md`). The artifact copy has no packs: its exits stay closed.
- **A zone is data; the page holds one generic builder.** The page must not grow with each place, or twenty zones would cost the start. A landmark (a church, a column) is geometry baked offline into its pack, or the call of a generator the page already has (`temple` of `lointain.ts` for the pilot's church); a landmark that needs new code in the page needs the orchestrator's agreement and its page-size delta.
- **Lanes are not zone data.** AI traffic is owned by the server and every phone must agree on it whether its zone is loaded or not, so `LANES` stays whole in the page and in the server, zones or not. This is where this design leaves the first direction ("lanes registered at run time").
- **`shared/world.ts` keeps every exported name.** Its queries learn the play area; with no zone open they run the same arithmetic as today, so the golden digests of `comportements.test.ts`, `grimpe.test.ts` and the others do not move (checked by the tests of phase B, not assumed).

## Life cycle (planned: `client/src/zones/cycle.ts`, a pure state machine tested in vitest)

| State | What happens | Leaves when |
|---|---|---|
| `repos` | Nothing of the zone exists: no data, no mesh, no solid. Exit closed as today | the approach rule fires |
| `charge` | Pack fetched (Cache API first), size checked against the budget, decoded. Abortable | bytes decoded; failure → `echec` |
| `chantier` | Built in slices of 4 ms per frame (the rule of the night's `preparerNuit`): geometry, textures uploaded, programs requested with `compileAsync`, each mesh drawn once at zero size at its place so that buffers and render states exist before it shows | last slice done |
| `prete` | Everything on the GPU, hidden. Still nothing in the simulation | the same frame |
| `ouverte` | In one frame: the hub's far pieces this zone replaces are hidden, the zone's meshes shown, its solids, surfaces and play-area boxes registered in `shared/`. The gate arms rise (0.5 s, `GATE.lever`) and stay up | player beyond the standby line → `dedans`; closing rule → `fermeture` |
| `dedans` | Player inside the zone: the hub is in standby (below) | player back across the line (2.5 m of hysteresis) |
| `fermeture` | Only with my player and my car on the square: arms come down (at least 0.8 s, pushing back towards the square whoever stands under them, today's rule), then solids and boxes unregistered, zone hidden, far pieces shown | arms down |
| back to `repos` | Geometries, textures and materials of the zone disposed; the pack stays in the Cache API | |
| `echec` | Exit closed. A line in the iPhone report. New attempt after 30 s if the approach rule still fires; three failures: no more attempts in this page | |

- **Approach rule.** Load when my player is within 60 m of the gate, or would reach it within 6 s at the speed he is closing at, inside 260 m. The race motorbike does 62 m/s (from the code: 223 km/h) and the obelisk is 170 m from the rue Royale gate, so a player who starts north of the obelisk and heads north already loads it. A gate reached before `ouverte` is simply closed: he brakes or hits today's barrier. Never while the guided bench runs, never while the pixel ratio is at its minimum (the rule of the photo and people packs), and after those packs have arrived or been dropped (`hdFini`), so the zone never competes with them.
- **Closing rule.** My player on the square, more than 230 m from the gate (or anywhere on it for 60 s when another zone is asked for), for 20 s. Thresholds have 20 m and 20 s of margin against the approach rule so the zone cannot flicker; a test steps ±0.2 m around each.
- **Standby line.** 30 m beyond the gate. Past it, what belongs to the hub and is local to this phone is neither stepped nor drawn: the 36 pedestrians, the ambient crowd, the concert and its music, the pigeons, the crêpe queue, knockable props and the fixed-furniture mesh. Not paused: AI traffic (server-owned online, and it drives into the street), shared cars, other players. The monuments, ground, palaces, lamps and far city stay drawn: they are what one sees looking back down the street. What goes is decided by the draw calls and frame time measured on that view, not by this list.

## The gate

Today (from the code, `shared/world.ts`): the rue Royale opening is closed at y = 170.3 by two work-site boxes on the pavements, an islet, and two lifting arms from 0.3 to 6.5 m either side of the axis that rise only for AI cars; the play area ends at y = 172. Planned: each catalogue zone names its gate; while the zone is `ouverte` or `dedans` the two arms are held up for everyone and their collision box is gone; the work-site boxes stay, so one enters by the roadway. Closed, nothing differs from today. The state is local to each phone (a phone whose pack failed keeps its gate down).

## The far scenery hands over

The hub already draws the street from the square (from the code): two textured boxes 280 m long and 24 m high and a roadway to y = 472 (`decor/palais.ts`), roofs (`lointain-royale`), a temple with columns at (0, 546), 43 × 104 m, and asphalt around it (`lointain.ts`). Rules:

- The hub's far level is not changed by T180 (start unchanged). Each piece a zone replaces must be hideable without a draw call more on the square (its own existing mesh, or a range at the end of a merged one, as T48 does).
- The zone's own far level reproduces what it hides: same wall planes, heights, materials and haze, so the frame before `ouverte` and the frame after are the same picture from the square. Measured by the probe from the gate and from the obelisk; the difference must stay under what two renders of the same view differ by anyway (the rule of `t80`'s level switch).
- Pilot: the street walls, roofs and roadway are replaced by the zone's volumes; the far temple is kept as the church (it already has columns and a pediment) and only becomes solid. T181 replaces it.

## Simulation (`shared/`, planned)

- `shared/zones.ts`: the catalogue; the registry of open zones; `dansAire(x, y, m)` (square or an open zone's box) and `borner(s, r)` (push a body back into the union of the square and the open boxes, cancelling the speed that leaves it). A zone's play area is a short list of boxes, turned or not (`BoxShape`, with the helpers of T117), so a later street at an angle needs nothing new.
- Movement bounds that become `borner`: walker (`walker.ts`), car (`car.ts`, both places), a lying body pushed by a car (`contacts.ts`), climbing (`escalade.ts`, landing spot and relayed gesture). Every other reader of `WORLD` is triaged one by one in phase B; those that size the square's own grids and spawns stay as they are: pedestrians, the ambient crowd, pigeons, the balloon, path-finding, the duo takedown's room check.
- `surfaceAt` / `groundAt`: outside the square, an open zone answers from its pavement polygons (raised, `walk`) and roadway. Inside the square nothing changes.
- `STATICS` / `SOLIDS`: a zone's solids are pushed on opening and removed on closing, as the night's cube and festival already do. The walkers' grid of fixed objects (4 m cells, sized on the square plus 40 m) is rebuilt over the play area when `STATICS` changes.
- Deterministic and render-free as before: opening and closing are calls made by the client with data it has decoded; the simulation never fetches.

## Server and multiplayer (planned)

- The relay clamps positions to the square in ten places (`server/index.ts`, from the code). They become "inside the square or a catalogue zone", whether anyone has that zone loaded or not. `PROTO` is raised: a new page on an old server would see its player and its released car pulled back to the gate.
- The compact snapshot needs nothing (variable-length integers, from the code). The speed check is unchanged.
- **Covered:** a player in a zone is seen by the others where he is (on their far street if their own zone is not loaded), on foot or in a car; actions between players work there as on the square.
- **Not covered:** pedestrians, crowd and friends do not leave the square (a friend stops at the gate); the gate state is per phone; a shared car left in a zone stays there, out of reach of a player whose zone does not load (proposed: the server sends a free car left outside the square for 60 s back to its spawn; to decide); AI traffic, see below.

## Traffic at the gate

AI cars already drive 130 m up the rue Royale (`LANE_END`, y = 302) and jump sideways to the lane that comes back (T121). From the square that jump is far (B303); from inside the street it would be in plain view. Two ways, to be chosen with the orchestrator:

- **A.** Leave `LANES` alone in T180. Limit: inside the street, AI cars appear and vanish at y = 302.
- **B (recommended, as the last and separable step).** Move that end, for everyone and at load, to a place the street hides: the crossing with the rue Saint-Honoré, where the car turns the corner and jumps behind the block. Costs: `LANES` change (server and page together, already forced by `PROTO`), traffic digests recorded again, and the passes per minute on the square measured again with T121's method (30 simulated minutes); more than 5 % lost means back to A.

Either way the player's car meets AI cars in the street by today's rules (crashes, wrecks, taking one).

## Budgets per zone (starting values; phase B measures the pilot against them)

| What | Limit |
|---|---|
| Download | 2 MB per zone, refused above (size checked before decoding) |
| Page | 0 bytes of page per zone beyond its catalogue entry (about 200 bytes) |
| Draw calls, any view | 140 as everywhere, of which at most 40 for the zone itself, hub in standby |
| Triangles, any view | 350,000 as everywhere, of which at most 60,000 for the zone |
| GPU textures | 24 MB per zone (the hub is about 98 MB with the photo pack, `performance.md`); the pilot adds none |
| Shader programs | none new for the pilot; later, all requested before `prete`, none linked after |
| Longest step while loading | under 30 ms (the night's limit, `nuit.mjs`) |
| Start-up | no byte fetched, no object created, no program linked before the approach rule fires |

## Pilot: rue Royale (T180, rough)

Roadway, raised pavements, plain building volumes on both sides from the palaces to the place de la Madeleine with their real gaps at the side streets, each side street closed after a few metres by a visible solid barrier (a later exit), the place, the church as the far temple made solid, and an end one cannot pass. Layout from OpenStreetMap through `tools/map/` (ODbL: credit already on the start screen and in `README.md`; the raw download is never committed). No people, no furniture, no façade detail: T181.

## How to add a zone (planned; checked on the pilot)

1. Run the extractor on the place (`tools/map/`, one command, pack written to `client/public/zones/<name>-v<n>.txt`).
2. Add its catalogue entry in `shared/zones.ts`: gate, play-area boxes, pack, far pieces replaced.
3. If its gate is a new kind of closure, add the closure to `shared/world.ts` like today's four.
4. Run the zone tests (they loop over the catalogue) and the probe; write its figures here.

## Risks

- A reader of `WORLD` missed in the triage pulls a body back to the square's edge (a visible teleport). Guard: a test walks and drives the whole zone and fails on any jump.
- Buffers drawn "at zero size" may not create the same Metal states as a real draw on an iPhone: only the owner's phone can tell (the report will give the worst frame around the opening).
- GPU memory with hub and zone on an iPhone is unknown; `charge` gives the emulated figure only.
- The extractor needs a network download of OpenStreetMap; if the build machine cannot reach it, phase B stops there and says so.
- `shared/world.ts` is open in T163 and T176: only additions, no moved export.
- `CLAUDE.md` is at its size limit (30,000 bytes, `docs.mjs`): its row for this file names no path yet; the paths of phase B need about 60 bytes that something else must give up, which the orchestrator decides.

## What phase B measures (owner's yes of 24 Dec for these, for this task)

Start-up load time before and after; zone download, build and compile time; worst frame during the crossing; frame time in the street and looking back at the square; one `ab` on the departure view, parent commit against the branch; draw calls, triangles and GPU texture memory with the zone loaded; page-size delta; the picture before and after the hand-over. Not agreed and not run: the full suite, `regression`, `multi`, `--impact`, `--profond`.

## Files

Planned, none exists yet: `shared/zones.ts`; `client/src/zones/` (cycle, loader, generic builder, hub standby); `client/public/zones/`; the extractor in `tools/map/`.

## Checks

Planned: vitest for the simulation with a zone opened and closed (bounds, gate, solids with a control, digests unchanged without a zone), for the cycle (thresholds stepped by 0.2 m, failure, never closed with the player inside), for the server (a position in a zone accepted, outside refused), for the pack (budget, no lane point inside a solid); `node test/zones.mjs`, the probe of the measurements above.
