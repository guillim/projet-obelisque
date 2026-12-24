# Domain: zones beyond the square

Read in full before editing `client/src/zones/`, `client/src/jeu/zones.ts`, `shared/zones.ts`, `client/public/zones/` or `tools/map/zones.py`. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

**State on 24 Dec (T190): built, with a rough rue Royale as the pilot.** The square starts exactly as before; the street up to the Madeleine loads when the player heads for its gate and can be walked and driven. Its finished look is T191; the Tuileries garden is the next zone (T192). Nothing of this was seen on a real iPhone.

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
- **Traffic, pedestrians and crowds of the square are never paused** (they are shared, deterministic and cheap in simulation).

## What a zone is made of

`ZoneCat` (catalogue): `nom`, `version`, `octetsMax` (2 MB), `porte` (index in `GATES`), gate point `x, y` and outward normal `nx, ny`, `aire` (boxes `[x, y, hw, hh]`), `remplace` (names of hub meshes hidden while the zone is shown).

Pack `ZON1`: base64 text (the artifact host refuses binaries) of `u32 decoded size + zlib(ZON1 + u32 JSON length + JSON + arrays)`. JSON: `{ v, nom, version, source, sim: { aire, solides, trottoirs }, vie: { gens, garees, mobilier }, mailles: [{ nom, mat, pos, nor, col, idx, tri }] }`. Meshes are baked offline in the render frame with a normal and a linear 3-component colour per vertex. `lirePaquet` refuses a damaged pack, another zone's or another version's, and `zones.test.mjs` fails if the pack's play area differs from the catalogue's.

**Slot for life (built empty, filled by T191).** `vie.gens` `[x, y, heading]` (standing or strolling people), `vie.garees` `[x, y, heading, model, colour]` (parked cars), `vie.mobilier` `[kind, x, y, heading]` (lamps, bollards, benches, trees). The pack carries the lists; the pilot's are empty and nothing draws them yet. How T191 fills them, and what it costs against the zone's 40 draw calls:
- People: the ambient crowd's instanced renderer takes any position (`CrowdMesh.add`, between `begin()` and `end()` in `client/src/concert.ts`), so zone people add **no draw call and no program**, only instances (capacity about 350, shared with the square: the square's far crowd gives up the places a zone uses). Their simulation is new: `shared/ambiance.ts` is hard-wired to `WORLD`, so zone walkers need their own small step (paths from the pack). Trap: people and their blob shadows sample the square's baked shadow map by world position and read out of range beyond the square; the shader needs a "no baked shadow here" switch (uniform, no new program).
- Parked cars: the fleet's instance capacity is fixed at load (`buildFleet`); reserve spare slots there, parked at 4,000 m until a zone uses them: **no draw call more**. Their ground cache and baked contact shadow are computed at load and must be redone when a slot moves; the damage protocol ranks parked cars by `PARKED.length`, so zone cars stay out of it (no damage) unless the server learns them.
- Furniture and trees: `mobilierFixe` is merged once at load and cannot grow. The generic builder needs one addition: instanced copies of a hub object named in the pack (its geometry and material, so no new program): **one draw call per kind and level of detail**, about 4 to 8 for a street.

## Life cycle (`client/src/zones/cycle.ts`, pure, tested)

`repos → charge → chantier → ouverte ↔ dedans → fermeture → repos`, and `echec`.

| State | What exists | Leaves when |
|---|---|---|
| `repos` | nothing | approach rule, if loading is allowed |
| `charge` | the request (Cache API first, 20 s limit) | pack read → `chantier`; error → `echec`; forbidden → `repos` |
| `chantier` | meshes built in 4 ms slices, hidden | all drawn once at zero size → `ouverte` |
| `ouverte` | meshes shown, hub pieces of `remplace` hidden, solids and area registered, gate held up | 30 m past the gate → `dedans`; 20 s beyond 230 m from the gate with no approach → `fermeture` |
| `dedans` | same; `zoneVeille()` is true | back within 27.5 m of the gate → `ouverte` |
| `fermeture` | arms coming down | arms down → freed, `repos`; player heading back → `ouverte` |
| `echec` | nothing, exit closed | retry after 30 s; after 3 failures no more until reload |

Approach rule: within 60 m of the gate, or the gate less than 6 s away at the current speed within 260 m (the race motorbike does 62 m/s). Never closed with the player beyond the square's edge, whatever asks for it. Thresholds are stepped ±0.2 m in `zones-cycle.test.ts`.

**What forbids loading and forces closing** (`droits`, `cycle.ts`; game side in `jeu/zones.ts`):
- **Weak phones:** nothing loads while the pixel ratio is at its minimum or the photo and people packs are still waiting or arriving. On such a phone the exit simply stays closed; the report line says `en attente : finesse au minimum`. `?zones=1` skips this (tests), `?zones=0` turns zones off.
- **Night festival and other worlds:** no zone loads or stays open during a passage or outside the day world (`GEL.ailleurs`, written by `jeu/passage.ts`); the passage doors are on the square and `pret` also requires the player on the square, so a passage cannot start from a zone. The bench refuses to start from a zone and freezes zones while it runs.
- **Online with a server that does not know zones:** see "Server and multiplayer".

## The gate

The rue Royale exit is `GATES[0]` (arms at y = 170.3, square edge at 172). `PORTE_MIN[porte]` holds the arms: 1 while the zone is open (the arm boxes are then removed from the simulation), 0 otherwise.
- **Cue while loading:** in `charge` and `chantier` the arms beat between 0.06 and 0.22 of their lift, about once every 1.3 s, with no new object or draw call (seen moving in `zones.mjs` on a pack delayed by 4 s). They still stop a walker and a car at 16 m/s (`zones.test.mjs`). "Closed for good" (`echec`, or forbidden) is the still, lowered arm.
- An AI car still lifts the arms as before; with the zone closed the player is then stopped at the square's edge, as today.

## The far scenery hands over

The hub's far street was a straight corridor at ±11.4 m up to y = 475; the real street (OpenStreetMap) widens to 13.9/14.4 m at y = 199.5, crosses the rue Saint-Honoré at 347.5–365.5 and is 21.4 m wide on each side up to 455.5. A zone on the real layout in front of the old corridor would have jumped by 15 to 32 pixels at the gate when it appeared. **Decision (a departure from the phase A design, which left the far level untouched):** the hub's far walls, roofs and roadway were realigned on the survey (`ROYALE_MURS`, `shared/zones.ts`; `decor/palais.ts`, `lointain.ts`), same number of draw calls, and the far roadway is one mesh named `royale-chaussee` that the zone replaces. So in the pilot the street's building volumes are the hub's far boxes, at the right planes, and the pack brings ground, pavements, kerbs, closures and solids. The far temple at (0, 546) stays the pilot's church and is made solid by the pack.

Frame cost of the realignment (A/B, software renderer, 16 pairs, parent `96831e60` against this branch): see `PROGRESS.md`, T190.

**No pop at the standby line (measured).** `dedans` hides nothing: the visible objects of the scene are the same on both sides of the line (`zones.mjs`). Looking back from the street the whole square is in view, which costs about what the square seen from its own north end costs today: 124 to 140 draw calls and 309,000 to 322,000 triangles at the line over five samples (they move with the traffic), 117 ms a frame in the emulator, against 124 draw calls, 317,000 triangles and 117 ms for the square from its north end without any zone (one sample). The zone's own share is 1 draw call. Hiding what is too far to read (pedestrians, crowd, small furniture beyond about 150 m) is the next saving if a phone needs it: it must be a fade by distance, not a switch at the line (B441).

## Simulation (`shared/`)

- `borner`, `bornerCorps`, `horsAire`, `margeAire`, `dansAire`, `versAire` replace the direct clamps on `WORLD` in the walker, the car, knocked bodies, contacts, climbing, the duo moves, the takedown camera, parking a car, selfies and debris. With no zone open they run the old arithmetic, bit for bit (`zones.test.mjs`, 4,000 random points; every recorded digest of the suite is unchanged).
- `ouvrirZone(sim, porte)` / `fermerZone(nom, porte)` (`shared/world.ts`): register and remove area, solids (in `STATICS` and `SOLIDS`) and pavements; `surfaceAt` answers `walk` on a zone pavement. After closing, `STATICS` holds the same objects in the same order.
- Pedestrians of the square may now walk or flee through an open gate into the street; nothing sends them there on purpose.

## Server and multiplayer

- **The protocol number does not move (`PROTO` = 1).** The deployed server is redeployed by hand only (`livraison.md`), so the published page is newer than the server for an unknown time. A server that knows zones says so in `welcome` (`z: ZONES_PROTO`). The four pairs, tested in `zones-cycle.test.ts` and `relais.test.mjs`:
  - solo: zones work, nothing depends on the server;
  - new page, old server (no `z`): connection accepted, the square plays as today, every exit stays closed and nothing is fetched; the report says `serveur sans zones`;
  - new page, new server: zones open;
  - old page, new server: it ignores `z` and plays on the square; it sees a newer page's player or car far in the street.
- The relay keeps no zone state. A position is accepted as sent on the square or in any catalogue zone's play area (`admettre`), otherwise brought back onto the square.
- **A shared car left free in a zone** returns to its slot 60 s after the last player left that zone's play area, never while someone is in it, and only if its slot is free (`rappelerVoitures`, `server/index.ts`; `RAPPEL_MS`).
- Each phone loads its own zones: a player on the square sees a player in the street as a figure in the far scenery (no zone ground under him until his own zone opens).

## Budgets per zone, and the pilot against them

| | Budget | Rue Royale pilot (measured 24 Dec, software renderer) |
|---|---|---|
| Start-up | unchanged | game mounted 6,519 → 6,465 ms, ready 27.8 → 26.6 s (medians of 4 loads each, spread ±1.5 s): no measurable change; no zone request before or during 5 s of play at the spawn |
| Download | ≤ 2 MB | 41,612 bytes (298,072 decoded) |
| Approach to open | before the motorbike arrives (4.2 s from 260 m) | 456 ms cold, 427 ms cached; at 10 Mbit/s with 40 ms latency 521 ms cold (pack 82 ms), 399 ms cached; the motorbike covers 25 to 32 m of the 260 m. The build is counted in frames (4 to 5): 264–295 ms at the emulator's 15 frames a second |
| Longest build slice | < 30 ms | 4 ms; worst frame while loading 83 ms against a median of 67 (one refresh step) |
| Draw calls | 40 of 140 | 1; in the street 17 to 40 in all, looking back at the square 124 to 135 |
| Triangles | 60,000 of 350,000 | 3,804; in the street 54,000 to 134,000 in all, looking back 308,000 to 334,000 |
| GPU textures, programs | 24 MB, none new for the pilot | 0 textures, 0 programs (126 and 96 before and after), 1 geometry, about 0.3 MB of buffers |
| After closing | nothing left | solids, geometries, far roadway and arms as before (`zones.mjs`) |

## The next zone: the Tuileries garden (T192), checked against this design

It fits the catalogue, the pack, the life cycle, the approach rule and the union of boxes as they are (an exit along x works: the square-edge depth is read from the catalogue, `bordPlace`). Four things would have to change, none made now:
1. **The closure.** `porte` is an index in `GATES` (lifting arms). The Tuileries gate is a fixed grille (`CLOSURE_BOXES`): the catalogue needs a closure kind (arms, or a grille whose boxes are removed and whose mesh swings or hides), and the loading cue another sign than beating arms.
2. **On foot only.** Play-area boxes admit cars. A zone needs a `pietons` flag that `horsAire`/`versAire` ignore for cars (the car is stopped at the square's edge, the walker is not).
3. **Trees and basins.** The builder makes plain meshes only; the garden needs the instanced copies of hub objects described under "Slot for life" (the hub's trees, one draw call per kind and level). With that, 40 draw calls is realistic; 60,000 triangles is tight for a garden of 700 m and is the reason to cut it in two.
4. **Two zones in a chain.** Today a zone hangs on the square and the square is always in the play area and always drawn. A second garden zone entered from the first needs a `parent` in the catalogue, the rule "two neighbouring areas at a time" instead of "hub plus one", and a real standby of the hub by distance (the look-back view above is already at 135 draw calls with a one-draw-call zone: a 40-draw-call garden looking back at the square would pass 140 without it).

## How to add a zone

1. Survey: `python3 tools/map/zones.py <nom> --fetch` (OpenStreetMap, never committed), then a builder function in `zones.py` that writes the pack (play-area boxes, pavements, solids, meshes, life lists).
2. Catalogue entry in `shared/zones.ts` with the boxes the tool prints; a new version number whenever the pack changes.
3. Align the hub's far scenery with the survey where the zone meets it, and name the hub meshes the zone replaces.
4. `zones.test.mjs` and `zones.mjs` on the new zone; `deploy/publication.mjs` lists the pack by itself.

## Limits

- **Never seen on a real iPhone**: loading on approach, the hand-over, the cue at the gate, the frame rate in the street and looking back. On a phone at minimum sharpness the exit never opens (by design).
- **The AI lane still ends in mid-street (y = 302), in plain view of a player standing there** (cars shrink out and grow back over 14 m, T177). Moving the end behind the Saint-Honoré corner was tried and reverted (T194, 24 Dec), by the agreed rule (more than 5 % of passes lost). Trial: a 7 m radius turn from y = 345, piece ends at x = ±22.5 (rear of the car past the building line, front 1 m short of the separators). 30 simulated minutes, 14 cars, nobody on the road, before → trial: lane 0 (10 cars; north, west and south sides) 3.05 → 2.81 passes a minute (−8 %), lane 1 (4 cars; inner lane) 2.88 → 2.37 (−18 %), total 5.93 → 5.18 (−13 %), cars in the play area 8.74 → 7.74. Lap lengths 1625 → 1754 m and 654 → 793 m: lane 1's loss is its extra length alone (654 / 793 = 0.825), and it has no other hidden end to shorten. Also tried: cruise speed × 1.2 on both lanes still loses 11 % on lane 1; moving cars between lanes only moves the loss (10/4 → 8/6 would keep the total within 2 % but take 26 % off lane 0, computed from the trial's rates). What would hold every side of the square is one more car on each lane (16, computed: lane 0 +1 %, lane 1 +3 %), which is a protocol and fleet change (below).
- **Whoever changes a lane's length or `AI_CARS` must handle the other age of page and server.** The server sends each AI car as its abscissa along the lane (`a`, `jeu/pas.ts` `followAi`): a different lap length on one side puts every AI car of the square at a wrong place (in the trial the common part was shifted by 65 m on lane 0 and 70 m on lane 1, and the laps differed), so a lane change needs the server to say which lanes it runs (a field of `welcome`) and to send old pages an abscissa of the old lanes. A different `AI_CARS` also shifts the ranks of the parked cars in `boom`, `batte` and `coup` (shared, then AI, then parked).
- The pilot is rough on purpose: flat asphalt and pavements, no façade detail beyond the hub's far boxes, no people, parked cars, lamps or trees, side streets closed by red and white separators 12 m in, the church a plain solid. From inside the street the far buildings are seen close up and are as coarse as they were designed to be from the square.
- Seen in the captures of 24 Dec: when the zone opens, its pale pavements replace the far roadway's uniform grey, a visible change from within about 60 m of the gate (nothing moves from the obelisk); around the church the hub's brown far ground shows beside the zone's grey; the pale far city shows at street level behind the separators. All three are for T191.
- A player standing on the roadway of the street is hit by the AI traffic as on the square.
- People and blob shadows in the street sample the square's baked shadow map out of range (not looked at closely; fixed with the life slot).
- Looking back at the square from the street is the game's most expensive kind of view (up to 140 draw calls and 338,000 triangles in the emulator, the ceiling of the budget), close to the square seen from its north end today (124 and 317,000, one sample).
- Online against a server that does not know zones, every exit stays closed. A player who opened a zone solo, stands in it and then joins such a server stays where he is on his phone; that server relays him on the square's edge.
- A shared car driven into the zone by a new page is seen by an old page beyond its world.
- **Not measured: the zone opening while the player approaches fast.** The opening is timed with the player standing still (worst frame 83 ms against a 67 ms median); the crossing at 62 m/s is timed with the zone already open, and in the software renderer its control (the same run stopped before the gate) varies from 133 to 1,433 ms a frame because of the camera jumps, so that check cannot see a hitch smaller than that. Only a phone can settle it.
- The build is counted in frames: on a phone running at a few frames a second it takes that many frames longer.

## Files

- `zones.ts` in `shared/` (catalogue `ZONES`, `ROYALE_MURS`, play-area registry and queries, `admettre`/`zoneEn` for the server); `shared/world.ts` (`ouvrirZone`, `fermerZone`, `PORTE_MIN`, `porteBaissee`); `shared/proto.ts` (`ZONES_PROTO`, `serveurSaitZones`).
- `client/src/zones/paquet.ts` (pack reader), `client/src/zones/cycle.ts` (life cycle, `droits`, `GEL`), `client/src/zones/zones.ts` (fetch and cache, sliced build, execution of the cycle's orders, gate cue, measurements).
- `client/src/jeu/zones.ts` (game side: what forbids and what closes, report line, `window.__game.zones()`).
- `client/public/zones/royale-v1.txt` (generated pack), `tools/map/zones.py` (survey and pack builder; raw download in `tools/map/data/`, git-ignored).
- `server/index.ts` (`lieu`, `rappelerVoitures`), `deploy/publication.mjs` (pack in the list of files to publish).

## Checks

- `client/test/zones.test.mjs` (vitest): pack against catalogue and budgets; old arithmetic with no zone; gate closed, cue, open, closed again, each with its control; the whole street on foot with no step over 0.25 m; walls, crossing, church with a control without its solid; pavements; lanes inside the area.
- `client/test/zones-cycle.test.ts` (vitest): approach rule and every threshold at ±0.2 m, failure and retry, passage, never closed under the player, the four page and server pairs.
- `client/test/relais.test.mjs` (vitest, real server): `welcome` carries `z` at the same `PROTO`; a position in the street relayed as sent, outside any area brought back; the car recall with its control (player still in the zone) and its 60 s.
- `client/test/zones.mjs` (browser probe, software renderer, not in `npm run check`; run alone under the measurement lock, only when the owner agreed to a rendering measurement): `node test/zones.mjs [--avant=<parent dist>] [--parts=depart,charge,porte,vues,fermeture]`. Start-up before and after, no request at start, approach to open cold and cached with and without throttling, gate cue, missing pack, hand-over views, crossing at 62 m/s, standby line, street views, closing. Captures in `qa/t190/`.
