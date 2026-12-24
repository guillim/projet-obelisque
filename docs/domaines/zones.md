# Domain: zones beyond the square

Read in full before editing `client/src/zones/`, `client/src/jeu/zones.ts`, `client/src/jeu/place-loin.ts`, `shared/zones.ts`, `client/public/zones/` or `tools/map/zones.py`. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

**State on 24 Dec (T190): built, with a rough rue Royale as the pilot.** The square starts exactly as before; the street up to the Madeleine loads when the player heads for its gate and can be walked and driven. Its finished look is T191; the Tuileries garden is the next zone (T192). Since T193 the square seen from a zone loses by distance what can no longer be read (people, small furniture, coins). Nothing of this was seen on a real iPhone. **T195 (24 Dec)** fixed what the review of T190 found: nothing movable is left in a zone that closes, closing no longer waits for the gate arms, the server recalls a car only out of view, the walkers' grid covers the open zone.

## What the owner asked (24 Dec)

"People are asking to expand the map in the game to go beyond only the square of obelisk. We need a way to keep the game smooth and light. The initialization should stay on the actual current game. But if a player comes very close to a street going out of the square, then he should be able to switch into a new map that would load only at that time. This way we can add many more Paris streets, squares, and other locations without damaging the fluidity and the loading time of the game." Then: start with the architecture and the rue Royale up to the Madeleine, measure the loading times.

Agreed with him the same day: start-up unchanged; loading starts early when the player heads for an exit, in small slices; the street is the airlock, no black screen, and an exit whose zone is not ready stays closed by today's barrier; a fixed budget per zone. Also agreed (24 Dec, "je suis d'accord avec tous ces points"): the AI lane ends behind the rue Saint-Honoré corner unless the square loses more than 5 % of passes (tried in T194: it loses more, not shipped, see Limits); a shared car left in a zone goes home after 60 s when nobody is in that zone; no zone opens on a phone at minimum sharpness; no zone during the night festival.

## Decisions

- **One coordinate space.** A zone is more ground in the same frame as the square (origin = obelisk). `WORLD` stays the square (113 reading lines of 36 files keep their meaning); the play area is the square plus the boxes of the open zones (`AIRES`, `shared/zones.ts`).
- **The square is the hub; one zone at a time.** A zone hangs on one exit of the square. While a zone is loading or open, no other may load.
- **Catalogue in the page, content in a pack.** `ZONES` (`shared/zones.ts`) is read by the page and by the server: name, version, byte ceiling, gate, play-area boxes, hub pieces it replaces. Everything else (meshes, solids, pavements, life) is in `client/public/zones/<nom>-v<n>.txt`, fetched on approach. The page grew by 12,653 bytes for the whole mechanism (3,279,027 → 3,291,680); a further zone costs its catalogue entry.
- **Building walls are not solids.** The play-area boxes are the walls: a body or a wheel circle is brought back to the nearest point of the union of boxes (`versAire`). A narrower box overlaps its wider neighbour by 3 m so no seam catches anything. Solids are only for what stands inside (the church, the separators closing side streets).
- **Materials are the square's.** A pack names its materials; the engine finds each one by name on a plain mesh already in the scene (`vcFlat` today), so a zone links no program and creates no texture. A zone that needs another material adds its name in the hub first (`material.name`), where the start-up warm-up compiles it.
- **AI lanes are global, not zone data.** The rue Royale lanes already run to y = 302 in page and server; the zone only makes the street real around them.
- **Traffic and pedestrians of the square are never paused** (they are shared, deterministic and cheap in simulation). The concert and ambient crowds, which each phone steps for itself, sleep once the player is more than 160 m beyond the square (T193, below).

## What a zone is made of

`ZoneCat` (catalogue): `nom`, `version`, `octetsMax` (2 MB), `porte` (index in `GATES`), gate point `x, y` and outward normal `nx, ny`, `aire` (boxes `[x, y, hw, hh]`), `remplace` (names of hub meshes hidden while the zone is shown).

Pack `ZON1`: base64 text (the artifact host refuses binaries) of `u32 decoded size + zlib(ZON1 + u32 JSON length + JSON + arrays)`. JSON: `{ v, nom, version, source, sim: { aire, solides, trottoirs }, vie: { gens, garees, mobilier }, mailles: [{ nom, mat, pos, nor, col, idx, tri }] }`. Meshes are baked offline in the render frame with a normal and a linear 3-component colour per vertex. `lirePaquet` refuses a damaged pack, another zone's or another version's, and `zones.test.mjs` fails if the pack's play area differs from the catalogue's.

**Slot for life (built empty, filled by T191).** `vie.gens` `[x, y, heading]` (standing or strolling people), `vie.garees` `[x, y, heading, model, colour]` (parked cars), `vie.mobilier` `[kind, x, y, heading]` (lamps, bollards, benches, trees). The pack carries the lists; the pilot's are empty and nothing draws them yet. How T191 fills them, and what it costs against the zone's 40 draw calls:
- People: the ambient crowd's instanced renderer takes any position (`CrowdMesh.add`, between `begin()` and `end()` in `client/src/concert.ts`), so zone people add **no draw call and no program**, only instances (capacity about 350, shared with the square: the square's far crowd gives up the places a zone uses). Their simulation is new: `shared/ambiance.ts` is hard-wired to `WORLD`, so zone walkers need their own small step (paths from the pack). Trap: people and their blob shadows sample the square's baked shadow map by world position and read out of range beyond the square; the shader needs a "no baked shadow here" switch (uniform, no new program).
- Parked cars: the fleet's instance capacity is fixed at load (`buildFleet`); reserve spare slots there, parked at 4,000 m until a zone uses them: **no draw call more**. Their ground cache and baked contact shadow are computed at load and must be redone when a slot moves; the damage protocol ranks parked cars by `PARKED.length`, so zone cars stay out of it (no damage) unless the server learns them.
- Furniture and trees: `mobilierFixe` is merged once at load and cannot grow. The generic builder needs one addition: instanced copies of a hub object named in the pack (its geometry and material, so no new program): **one draw call per kind and level of detail**, about 4 to 8 for a street.

## Life cycle (`client/src/zones/cycle.ts`, pure, tested)

`repos → charge → chantier → ouverte ↔ dedans`, `ouverte → repos`, and `echec`.

| State | What exists | Leaves when |
|---|---|---|
| `repos` | nothing | approach rule, if loading is allowed |
| `charge` | the request (Cache API first, 20 s limit) | pack read → `chantier`; error → `echec`; forbidden → `repos` |
| `chantier` | meshes built in 4 ms slices, hidden | all drawn once at zero size → `ouverte` |
| `ouverte` | meshes shown, hub pieces of `remplace` hidden, solids and area registered, gate held up | 30 m past the gate → `dedans`; 20 s beyond 230 m from the gate with no approach and nothing movable in the zone → freed, `repos`; forced closing with the player on the square → freed in the same step, `repos` |
| `dedans` | same; `zoneVeille()` is true | back within 27.5 m of the gate → `ouverte` |
| `echec` | nothing, exit closed | retry after 30 s; after 3 failures no more until reload |

Approach rule: within 60 m of the gate, or the gate less than 6 s away at the current speed within 260 m (the race motorbike does 62 m/s). Never closed with the player beyond the square's edge, whatever asks for it. Thresholds are stepped ±0.2 m in `zones-cycle.test.ts`.

**Closing does not wait for the gate arms (T195).** T190 lowered the arms first and freed the zone once both were down; with the solo traffic an AI car holds a rue Royale arm up more than half of the time (review of 24 Dec: 54.6 %, worst wait 22.9 s), so area, solids and meshes outlived a passage, and a player running under a raised arm re-opened the zone during it. Now the zone is freed in the step that decides it (area, solids, meshes, far roadway back), `PORTE_MIN` goes to 0 and the arms come down by themselves as they do behind an AI car. The state `fermeture` and the orders `baisser` and `relever` are gone.

**Nothing movable is left in a zone that closes (T195; owner's rule: nothing teleports or vanishes in view).** A closed zone hands whatever it held back to the square's clamp: a car at y = 300 jumped to 167.95 and a walker at y = 260 moved 88 m in one step (`zones.test.mjs` keeps that as the control). So:
- **A zone does not close by the distance rule while anything movable of this phone's world is in it**, beyond the square's edge: a shared car (free or driven by someone else), one of the 36 pedestrians, another player (`zoneOccupee`, `client/src/jeu/zones-mobiles.ts`; `occupee` in the cycle). The 20 s count restarts from zero when the zone empties. AI cars are not counted: their lane runs to y = 302 with or without the zone.
- **Solo, a free shared car left in the zone goes home by the server's rule**: 60 s after my player left the zone's area, its slot free (no car within 5 m, no player within 4 m), and only at a moment when the player can see neither the car nor its slot (`enVue`, `shared/zones.ts`). Then the zone, empty, closes 20 s later. Online the server does it (below) and the page never moves a car by itself.
- **"In view" (`enVue`, `VUE_M` = 150 m)**: closer than 150 m (a 4.5 m car is then 1.7° wide) and with a straight line that stays on the square or inside the catalogue's boxes, whose edges are the building walls: from the gate one sees up the street's axis, from a corner of the square one does not. It is a rule on the map, not a test of the camera's direction: a player with his back turned still counts as seeing.
- **Forced closing** (passage, another world, bench; the player is on the square and no longer looks at the day square): free shared cars in the zone go home in the same step if their slot is free. What cannot (slot taken, a pedestrian in the street) is left to the square's clamp and is found at the gate on return: accepted, out of view.

**What forbids loading and forces closing** (`droits`, `cycle.ts`; game side in `jeu/zones.ts`):
- **Weak phones:** nothing loads while the pixel ratio is at its minimum or the photo and people packs are still waiting or arriving. On such a phone the exit simply stays closed; the report line says `en attente : finesse au minimum`. `?zones=1` skips this (tests), `?zones=0` turns zones off.
- **Night festival and other worlds:** no zone loads or stays open during a passage or outside the day world (`GEL.ailleurs`, written by `jeu/passage.ts`): it is freed in the step where the passage starts, whatever the arms do, and nothing re-opens it while the passage lasts (`zones-cycle.test.ts`); the passage doors are on the square and `pret` also requires the player on the square, so a passage cannot start from a zone. The bench refuses to start from a zone and freezes zones while it runs.
- **Online with a server that does not know zones:** see "Server and multiplayer".

## The gate

The rue Royale exit is `GATES[0]` (arms at y = 170.3, square edge at 172). `PORTE_MIN[porte]` holds the arms: 1 while the zone is open (the arm boxes are then removed from the simulation), 0 otherwise.
- **Cue while loading:** in `charge` and `chantier` the arms beat between 0.06 and 0.22 of their lift, about once every 1.3 s, with no new object or draw call (seen moving in `zones.mjs` on a pack delayed by 4 s). They still stop a walker and a car at 16 m/s (`zones.test.mjs`). "Closed for good" (`echec`, or forbidden) is the still, lowered arm.
- An AI car still lifts the arms as before; with the zone closed the player is then stopped at the square's edge, as today.
- After the zone is freed the arms come down at their usual speed, later if an AI car is passing.

## The far scenery hands over

The hub's far street was a straight corridor at ±11.4 m up to y = 475; the real street (OpenStreetMap) widens to 13.9/14.4 m at y = 199.5, crosses the rue Saint-Honoré at 347.5–365.5 and is 21.4 m wide on each side up to 455.5. A zone on the real layout in front of the old corridor would have jumped by 15 to 32 pixels at the gate when it appeared. **Decision (a departure from the phase A design, which left the far level untouched):** the hub's far walls, roofs and roadway were realigned on the survey (`ROYALE_MURS`, `shared/zones.ts`; `decor/palais.ts`, `lointain.ts`), same number of draw calls, and the far roadway is one mesh named `royale-chaussee` that the zone replaces. So in the pilot the street's building volumes are the hub's far boxes, at the right planes, and the pack brings ground, pavements, kerbs, closures and solids. The far temple at (0, 546) stays the pilot's church and is made solid by the pack.

Frame cost of the realignment (A/B, software renderer, 16 pairs, parent `96831e60` against this branch): see `PROGRESS.md`, T190.

**No pop at the standby line (measured).** `dedans` hides nothing: the visible objects of the scene are the same on both sides of the line (`zones.mjs`). What the square costs from the street is decided by distance, not by the line: next section.

## The square seen from a zone (T193, 24 Dec)

Looking back from the street the whole square is in the picture: before T193 that view cost 124 to 140 draw calls and 309,000 to 338,000 triangles, the ceiling of the budget, for a zone of 1 draw call. Now each kind of thing that belongs to the square stops being drawn beyond the distance where it can no longer be read at the game camera. **On the square nothing changes**: the rule is tied to how far the player stands outside the square's rectangle (`VUE.recul`, 0 on the square and in the other worlds), so with no zone open, or with a zone open and the player still on the square, every array, count and position is the one its domain built (`place-loin.test.ts`).

**The rule (`client/src/zones/recul.ts`, pure).**
- A thing has a range R: `porteeDe(size)` = 85.7 m per metre of its largest dimension, never under 80 m. That is the screen height of a person at 150 m (1.75 m: 3.9 px of the 390 of an iPhone in landscape, field of view 60°), the range the plan row asked for people.
- **No switch at a line.** At the square's edge the applied range is 520 m, whose fade band starts beyond the longest sight line of the square (405 m of diagonal plus the camera's 8.6 m), so crossing the edge removes nothing. It then comes down linearly to R over the first 25 m outside the square (the standby line is at 27 m): what goes is always the farthest thing, already beyond R, so smaller than 4 px.
- **A fade, not a pop.** Over the last 20 % of the applied range (120 to 150 m for a person) a person sinks into the ground by up to 2.2 m and a piece of furniture shrinks towards its foot; only then is it left out. One 0.2 m step of the player or of the thing changes its visible share by less than a quarter (tested against the same rule written as a threshold, which jumps by 1).

**What goes, and where** (ranges once 25 m outside the square):

| Kind | Range | How | Where |
|---|---|---|---|
| Pedestrians (36) | 150 m | sink (`Pose.floor`), then `people.hide` | `jeu/rendu.ts` |
| Ambient crowd (200: bodies and far silhouettes), concert crowd (150) | 150 m | sink (ground height given to the crowd mesh), then not added | `concert.ts` |
| Bollards and posts (165 + 56 instances) | 80 m | shrink, then compacted out of the instance array (`count` drops) | `jeu/place-loin.ts` |
| Other small ground furniture in static instances (4 to 14 instances each: ranges 108, 195, 306 and 326 m by their size) | by size | same | `jeu/place-loin.ts` |
| Coins and their glints | 106 m from the nearest coin | the whole object sinks, then `visible = false` | `jeu/place-loin.ts` |

`jeu/place-loin.ts` enrols by itself, at the first frame of play, every instanced mesh that is static (static usage, culled by Three.js), stands on the ground and whose range is shorter than the square: anything taller than about 4.8 m (lamp posts, traffic lights), fountains, trees, façades and everything rewritten each frame by its own domain (cars, people, coins) are not touched by it. While the player is outside the square it keeps a copy of the original arrays (matrix, colour, any per-instance attribute), packs the instances still in range at the head and gives everything back bit for bit on return. A post knocked over meanwhile (`decor/mobilier.ts` writes its original slot) is detected by the attribute's version and carried into the copy.

**Kept on purpose:** obelisk, fountains, palaces, lamps, trees, ground, far city, bridge, loop-the-loops, cabins, the stage and the truck (all larger than the rule's size at these distances); **cars** (AI, parked, shared): a 4.5 m car reads up to 386 m by the same rule and the traffic is what makes the square look alive from the street (35,090 triangles and 14 draw calls at the line, one frame, one of them close to the camera); other players (server-owned, few).

**Simulation.** Pedestrians and traffic keep being stepped (shared, cars hit them, goals). The concert and ambient crowds are local to each phone: their step (`stepConcert`) is skipped once the player is more than 160 m outside the square (no one of the square can then be in range), and resumes under 155 m; they stand where they were, unseen.

**Measured** (`zones.mjs --parts=vues`, software renderer, 844 × 390, `?zones=1&proches=0&hd=0`, 24 Dec). Same page, same place, rule off then on (`window.__game.placeLoin`), medians of 3 alternated readings:

| View (looking back at the square) | Draw calls | Triangles | Frame |
|---|---|---|---|
| Standby line (y = 200.7), rule off → on | 124 → 110 | 309,662 → 223,148 | 133 → 100 ms |
| Mid-street (y = 300), rule on | 115 | 225,136 | 133 ms |
| Far end (y = 440), rule on | 104 | 209,248 | 83 ms |
| Leaving: y = 171 (on the square), 173.5, 178, 184, 190, 198, 204 | 127, 128, 140, 140, 122, 112, 110 | 317k, 321k, 343k, 331k, 274k, 229k, 222k | |

Per kind at the line (Mac GPU, one frame of each build, parent → T193; 132 → 118 draw calls and 328,286 → 240,302 triangles in all): people of the square 16 → 5 draw calls and 73,318 → 9,328 triangles; small furniture in instances 11 → 11 draw calls (some instance of each kind is always near the gate) and 34,532 → 17,574 triangles; coins 5,040 → 0 triangles; cars 14 draw calls and 35,090 triangles, kept; the rest (scenery, my player and his shadow) 84 → 82 draw calls and about 178,000 triangles, of which **28 draw calls for 355 triangles in all** (palace, quay and far-ground pieces of under 40 triangles each: B444). **Target of T193: 100 draw calls and 260,000 triangles. Triangles: met (209,000 to 225,000). Draw calls: not met (104 to 115)**, because what remains is the scenery that must stay and the cars. With a zone at its full 40 draw calls the look-back view would read about 150: until B444 or B445, a zone should stay under 25 draw calls in view while looking back.

On the square, parent against T193 (`ab.mjs`, software renderer, 16 pairs, noise ±1 to 3 %): departure view −0.3 %, north view −0.2 %; the probe's obelisk view with the zone closed reads 112 draw calls as before.

`?loin=0` on the URL keeps the whole square drawn and stepped from a zone, to time the difference on a phone (not verified that the artifact viewer keeps query parameters).

## Simulation (`shared/`)

- `borner`, `bornerCorps`, `horsAire`, `margeAire`, `dansAire`, `versAire` replace the direct clamps on `WORLD` in the walker, the car, knocked bodies, contacts, climbing, the duo moves, the takedown camera, parking a car, selfies and debris. With no zone open they run the old arithmetic, bit for bit (`zones.test.mjs`, 4,000 random points; every recorded digest of the suite is unchanged).
- `ouvrirZone(sim, porte)` / `fermerZone(nom, porte)` (`shared/world.ts`): register and remove area, solids (in `STATICS` and `SOLIDS`) and pavements; `surfaceAt` answers `walk` on a zone pavement. After closing, `STATICS` holds the same objects in the same order.
- Pedestrians of the square may now walk or flee through an open gate into the street; nothing sends them there on purpose. While one is there the zone stays open.
- **The walkers' grid of fixed objects covers the open zone (T195; `fixesPres`, `shared/walker.ts`).** It stopped at y = 212: beyond, each walker step tested all 364 fixed objects (3.2 µs a step in the review). The grid now grows by rows of cells north and east of the square's, whose origin and cells do not move; a walker step costs 0.11 µs at y = 300 and at the Madeleine against 0.13 µs on the square (Node, 400,000 steps each). A zone west or south of the square would fall outside it again (every object tested, correct but slow): shift the origin then. The grid is rebuilt in the first simulation step after a zone opens or closes: 0.62 ms at opening and 0.32 ms at closing (medians of 60 in Node, worst 1.7 ms). **That rebuild is not part of the build slices**: the "longest slice" figure below is the mesh build only.
- A balloon flight cannot start in a zone or drift into one: the four posts are on the square, a flight starts within 1.5 m of a post, and `driftFlight` keeps its own clamp 2 m inside the square's edge, zone open or not (`zones.test.mjs`: three minutes of drift due north from the gate).

## Server and multiplayer

- **The protocol number does not move (`PROTO` = 1).** The deployed server is redeployed by hand only (`livraison.md`), so the published page is newer than the server for an unknown time. A server that knows zones says so in `welcome` (`z: ZONES_PROTO`). The four pairs, tested in `zones-cycle.test.ts` and `relais.test.mjs`:
  - solo: zones work, nothing depends on the server;
  - new page, old server (no `z`): connection accepted, the square plays as today, every exit stays closed and nothing is fetched; the report says `serveur sans zones`;
  - new page, new server: zones open;
  - old page, new server: it ignores `z` and plays on the square; it sees a newer page's player or car far in the street.
- The relay keeps no zone state. A position is accepted as sent on the square or in any catalogue zone's play area (`admettre`), otherwise brought back onto the square.
- **A shared car left free in a zone** returns to its slot 60 s after the last player left that zone's play area, never while someone is in it, only if its slot is free, and (T195) only at a moment when no player can see the car or its slot (`enVue` above: before, a player standing at the gate saw a car 5 to 30 m away vanish). The wait is not restarted by a player who sees it: the car goes as soon as nobody does (`rappelerVoitures`, `server/index.ts`; `RAPPEL_MS`). Cost of the rule: with a player within 150 m of the slot, which is most of the square, the car stays in the street.
- Each phone loads its own zones: a player on the square sees a player in the street as a figure in the far scenery (no zone ground under him until his own zone opens).

## Budgets per zone, and the pilot against them

| | Budget | Rue Royale pilot (measured 24 Dec, software renderer) |
|---|---|---|
| Start-up | unchanged | re-measured after T193 and T195 against the parent of T190 (`2b69cfaa`), 4 loads each on a machine shared with other measurements: game mounted 9,089 → 5,861 ms, ready 29.3 → 24.5 s (ready times 24.1 to 39.8 s before, 24.0 to 26.8 s after): no rise; page 3,289,509 → 3,310,815 bytes (T190, T193 and T195 together); no zone request before or during 5 s of play at the spawn |
| Default page, from start of play to an exit that can open (T195) | not set | with the player put 20 m from the gate at the start, nothing forbids loading 8.6 s after the start of play unthrottled and 13.5 s at 10 Mbit/s (8.2 and 11.1 s in a first run), the whole wait being the photo and people packs; the zone is open 0.4 to 0.5 s later. Guard off, pixel ratio 1: in the software renderer the guard would hold sharpness at minimum and the exit would never open. See Limits |
| Download | ≤ 2 MB | 41,612 bytes (298,072 decoded) |
| Approach to open | before the motorbike arrives (4.2 s from 260 m) | (T190's figures, not re-measured in T195) 456 ms cold, 427 ms cached; at 10 Mbit/s with 40 ms latency 521 ms cold (pack 82 ms), 399 ms cached; the motorbike covers 25 to 32 m of the 260 m. The build is counted in frames (4 to 5): 264–295 ms at the emulator's 15 frames a second |
| Longest build slice | < 30 ms | 4 ms; worst frame while loading 83 ms against a median of 67 (one refresh step) |
| Draw calls | 40 of 140 | 1; in the street 15 to 38 in all, looking back at the square 110 to 115 since T193 (124 to 135 before); T195's rerun: street 15 to 38, looking back 109 to 118 (they move with the traffic) |
| Triangles | 60,000 of 350,000 | 3,804; in the street 50,000 to 117,000 in all, looking back 209,000 to 225,000 since T193 (308,000 to 334,000 before); T195's rerun: street 52,000 to 119,000, looking back 211,000 to 240,000 |
| GPU textures, programs | 24 MB, none new for the pilot | 0 textures, 0 programs (126 and 96 before and after), 1 geometry, about 0.3 MB of buffers |
| After closing | nothing left | solids, geometries and far roadway as before, no zone mesh (`zones.mjs`); no car, pedestrian or player in it, by rule (`zones-mobiles.test.mjs`) |

## The next zone: the Tuileries garden (T192), checked against this design

It fits the catalogue, the pack, the life cycle, the approach rule and the union of boxes as they are (an exit along x works: the square-edge depth is read from the catalogue, `bordPlace`). Four things would have to change, none made now:
1. **The closure.** `porte` is an index in `GATES` (lifting arms). The Tuileries gate is a fixed grille (`CLOSURE_BOXES`): the catalogue needs a closure kind (arms, or a grille whose boxes are removed and whose mesh swings or hides), and the loading cue another sign than beating arms.
2. **On foot only.** Play-area boxes admit cars. A zone needs a `pietons` flag that `horsAire`/`versAire` ignore for cars (the car is stopped at the square's edge, the walker is not).
3. **Trees and basins.** The builder makes plain meshes only; the garden needs the instanced copies of hub objects described under "Slot for life" (the hub's trees, one draw call per kind and level). With that, 40 draw calls is realistic; 60,000 triangles is tight for a garden of 700 m and is the reason to cut it in two.
4. **Two zones in a chain.** Today a zone hangs on the square and the square is always in the play area and always drawn. A second garden zone entered from the first needs a `parent` in the catalogue, the rule "two neighbouring areas at a time" instead of "hub plus one", and room in the look-back view: since T193 it reads 104 to 115 draw calls with a one-draw-call zone, so a 40-draw-call garden looking back at the square would still pass 140 (B444, B445).

## How to add a zone

1. Survey: `python3 tools/map/zones.py <nom> --fetch` (OpenStreetMap, never committed), then a builder function in `zones.py` that writes the pack (play-area boxes, pavements, solids, meshes, life lists).
2. Catalogue entry in `shared/zones.ts` with the boxes the tool prints; a new version number whenever the pack changes.
3. Align the hub's far scenery with the survey where the zone meets it, and name the hub meshes the zone replaces.
4. `zones.test.mjs` and `zones.mjs` on the new zone; `deploy/publication.mjs` lists the pack by itself.

## Limits

- **At the start of a game the exit is shut for 8 to 14 s with no sign (T195, measured, emulator).** On the published page a zone may load only once the photo and people packs have landed or been dropped. A player who rides straight to the gate (about 210 m from the spawn, 4 to 5 s on the motorbike) finds the still, lowered arm, the same look as "closed for good", until the packs are in; then the arms beat for under half a second and open. On foot (about 40 s to the gate) nobody sees it. The zone pack is 42 KB against 7.5 MB of packs and its build is 4 ms slices, so loading it before the people pack would not compete with the start; not built, the owner decides (B448).
- **The square's picture of the street changed with T190 (T195, captures against `2b69cfaa`), not restored.** From the square near the axis (for example (±17, 0) or (-28, -120) looking through the gate along the opposite wall) the old far corridor showed one unbroken wall up to y = 475; the walls on the survey stop at the rue Saint-Honoré crossing (347.5 to 365.5) and again at 455.5 ahead of the temple front (494), and sky and the pale far city show through both gaps, a few pixels wide on a phone. From (±37, 0) facing the gate nothing differs (the sight line meets the street wall before the crossing). To close them: far walls across the side streets at the crossing and from 455.5 to 494, in the existing far meshes (`decor/palais.ts`, `lointain.ts`), with the zone pack's closures kept in front.
- **Never seen on a real iPhone**: loading on approach, the hand-over, the cue at the gate, the frame rate in the street and looking back. On a phone at minimum sharpness the exit never opens (by design).
- **The AI lane still ends in mid-street (y = 302), in plain view of a player standing there** (cars shrink out and grow back over 14 m, T177). Moving the end behind the Saint-Honoré corner was tried and reverted (T194, 24 Dec), by the agreed rule (more than 5 % of passes lost). Trial: a 7 m radius turn from y = 345, piece ends at x = ±22.5 (rear of the car past the building line, front 1 m short of the separators). 30 simulated minutes, 14 cars, nobody on the road, before → trial: lane 0 (10 cars; north, west and south sides) 3.05 → 2.81 passes a minute (−8 %), lane 1 (4 cars; inner lane) 2.88 → 2.37 (−18 %), total 5.93 → 5.18 (−13 %), cars in the play area 8.74 → 7.74. Lap lengths 1625 → 1754 m and 654 → 793 m: lane 1's loss is its extra length alone (654 / 793 = 0.825), and it has no other hidden end to shorten. Also tried: cruise speed × 1.2 on both lanes still loses 11 % on lane 1; moving cars between lanes only moves the loss (10/4 → 8/6 would keep the total within 2 % but take 26 % off lane 0, computed from the trial's rates). What would hold every side of the square is one more car on each lane (16, computed: lane 0 +1 %, lane 1 +3 %), which is a protocol and fleet change (below).
- **Whoever changes a lane's length or `AI_CARS` must handle the other age of page and server.** The server sends each AI car as its abscissa along the lane (`a`, `jeu/pas.ts` `followAi`): a different lap length on one side puts every AI car of the square at a wrong place (in the trial the common part was shifted by 65 m on lane 0 and 70 m on lane 1, and the laps differed), so a lane change needs the server to say which lanes it runs (a field of `welcome`) and to send old pages an abscissa of the old lanes. A different `AI_CARS` also shifts the ranks of the parked cars in `boom`, `batte` and `coup` (shared, then AI, then parked).
- The pilot is rough on purpose: flat asphalt and pavements, no façade detail beyond the hub's far boxes, no people, parked cars, lamps or trees, side streets closed by red and white separators 12 m in, the church a plain solid. From inside the street the far buildings are seen close up and are as coarse as they were designed to be from the square.
- Seen in the captures of 24 Dec: when the zone opens, its pale pavements replace the far roadway's uniform grey, a visible change from within about 60 m of the gate (nothing moves from the obelisk); around the church the hub's brown far ground shows beside the zone's grey; the pale far city shows at street level behind the separators. All three are for T191.
- A player standing on the roadway of the street is hit by the AI traffic as on the square.
- People in the street sample the square's baked shadow map out of range (not looked at closely; fixed with the life slot). Blob shadows and debris no longer do (T185: `SANS_LECTURE` in `contact.ts`, the guard in `debris.ts`; vitest only, not seen in a zone).
- Looking back at the square from the street: 110 to 115 draw calls and 209,000 to 225,000 triangles since T193; during the first 15 m outside the square the view is still as heavy as before (up to 140 and 343,000 at y = 178 and 184, where the range has not come down yet).
- T193, not done: the pedestrians' simulation is not paused; pigeons, scooters, balloons, the crêpe truck, the cabins and the stage are drawn at any distance; the furniture's ground shadow patches stay when their post has gone (2 triangles each, one call); from the street the palaces hide most of the square but everything inside the camera's field is still drawn (B445).
- T193, never seen on a phone, and only looked at in still captures of the software renderer (the leaving sequence, the line with and without the rule): the sinking of people between 120 and 150 m was not watched in motion, and on the race motorbike (62 m/s) the range comes down in 0.4 s.
- T193: a person or post beyond its range is absent for a player in the street but present for a player on the square (each phone draws its own view; nothing is relayed).
- Online against a server that does not know zones, every exit stays closed. A player who opened a zone solo, stands in it and then joins such a server stays where he is on his phone; that server relays him on the square's edge.
- A shared car driven into the zone by a new page is seen by an old page beyond its world.
- **Not measured: the zone opening while the player approaches fast.** The opening is timed with the player standing still (worst frame 83 ms against a 67 ms median); the crossing at 62 m/s is timed with the zone already open, and in the software renderer its control (the same run stopped before the gate) varies from 133 to 1,433 ms a frame because of the camera jumps, so that check cannot see a hitch smaller than that. Only a phone can settle it.
- The build is counted in frames: on a phone running at a few frames a second it takes that many frames longer.

## Files

- `zones.ts` in `shared/` (catalogue `ZONES`, `ROYALE_MURS`, play-area registry and queries, `admettre`/`zoneEn`/`enVue` for the server); `shared/world.ts` (`ouvrirZone`, `fermerZone`, `PORTE_MIN`); `shared/walker.ts` (grid of fixed objects over the open zones); `shared/proto.ts` (`ZONES_PROTO`, `serveurSaitZones`).
- `client/src/zones/paquet.ts` (pack reader), `client/src/zones/cycle.ts` (life cycle, `droits`, `GEL`), `client/src/zones/zones.ts` (fetch and cache, sliced build, execution of the cycle's orders, gate cue, measurements).
- `client/src/jeu/zones.ts` (game side: what forbids and what closes, report line, `window.__game.zones()`; T193: writes `VUE.recul` each step, `fouleDort`, `placeLoin` and `?loin=0`). `client/src/jeu/zones-mobiles.ts` (T195: what is movable in an open zone, solo recall of a car; `aSaPlace` and `placeLibre` are in `jeu/explosions.ts`).
- `client/src/zones/recul.ts` (T193: the distance rule, pure), `client/src/jeu/place-loin.ts` (T193: small furniture in instances and coins); the people's side of the rule is one line each in `client/src/jeu/rendu.ts` (pedestrians), `client/src/concert.ts` (crowds) and `client/src/jeu/pas.ts` (crowd step).
- `client/public/zones/royale-v1.txt` (generated pack), `tools/map/zones.py` (survey and pack builder; raw download in `tools/map/data/`, git-ignored).
- `server/index.ts` (`lieu`, `rappelerVoitures`), `deploy/publication.mjs` (pack in the list of files to publish).

## Checks

- `client/test/zones.test.mjs` (vitest): pack against catalogue and budgets; old arithmetic with no zone; gate closed, cue, open, closed again, each with its control; the whole street on foot with no step over 0.25 m; walls, crossing, church with a control without its solid; pavements; lanes inside the area; T195: the jump at closing as the control, balloon drift, the grid against a sweep of every object at 600 points, the view rule at ±0.2 m, and **the hub names a zone relies on** (every mesh of `remplace` and every material named by the pack is named in `client/src/decor/` or `lointain.ts`, read from the source: a rename fails here instead of making the hand-over skip silently).
- `client/test/zones-mobiles.test.mjs` (vitest, the game's lists replaced): a car left in the zone neither moves nor lets the zone close while its slot is in view; out of view it goes home after 60 s, not before, and the zone closes 20 s later with no jump; slot taken; my own car, another player's car, online; forced closing; a pedestrian or another player holds the zone open.
- `client/test/zones-cycle.test.ts` (vitest): approach rule and every threshold at ±0.2 m, failure and retry, passage (freed in the step, never re-opened during it), occupied zone, never closed under the player, the four page and server pairs.
- `client/test/place-loin.test.ts` (vitest, T193): nothing removed on the square (4,000 points, any distance); nothing removed when crossing the edge; no jump over a quarter per 0.2 m against a threshold control that jumps by 1; ±0.2 m around both ends of a person's fade; the range by size; the crowd's sleep and its margin; on a small scene: only ground furniture and coins enrolled, arrays untouched on the square, instances out of range packed out and given back bit for bit, no instance leaves above 3 % of its size, a post knocked over meanwhile keeps its pose (fails without the version check), coins sink and return; the four hook lines read in the source.
- `client/test/relais.test.mjs` (vitest, real server): `welcome` carries `z` at the same `PROTO`; a position in the street relayed as sent, outside any area brought back; the car recall with its control (player still in the zone), its 60 s, and (T195) not while a player at the gate sees the car, not while one sees the slot, not while the slot is taken, then done.
- `client/test/zones.mjs` (browser probe, software renderer, not in `npm run check`; run alone under the measurement lock, only when the owner agreed to a rendering measurement): `node test/zones.mjs [--avant=<parent dist>] [--parts=depart,defaut,charge,porte,vues,temple,fermeture]`. Start-up before and after, no request at start, approach to open cold and cached with and without throttling, gate cue, missing pack, hand-over views, crossing at 62 m/s, standby line, the look back with the distance rule off then on in the same page (at least 50,000 triangles and 5 draw calls fewer, at most 125 and 260,000), the leaving sequence from the square's edge to the line with one capture per step, street views, closing; T195: the default page (`defaut`), the oblique views of the temple against the parent (`temple`), a car left in the street. Captures in `qa/zones/`.
