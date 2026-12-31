# Inventory: rue Royale, place de la Madeleine, Tuileries garden (T259, 24 Dec 2026)

For the agents who model them (T191, T192, detail passes). Zone rules: `docs/domaines/zones.md`.

**How sure each fact is.** `[O]` measured in OpenStreetMap; `[V]` measured in the City of Paris open data; `[P]` read on a photo (heights scaled on people, 1.7 m: ± 15 %; colours: median of a sunlit patch, sRGB, before the game's own light and grade); `[A]` assumed. Coordinates are the game's: metres, origin = obelisk, x towards the garden, y towards the Madeleine. "±y" = both sides of the axis.

**The full plan is data, not prose.** `python3 tools/map/releves.py tuileries|royale --dossier <folder outside the repo> --fetch` downloads both sources and writes `<place>.json`: every tree, lamp, bench, wall, kerb, hedge, step, lawn, statue, basin, building, in game coordinates, sorted by kind with counts. Read positions there; below is only what decides the drawing. Sources: © OpenStreetMap contributors (ODbL); Ville de Paris, opendata.paris.fr (ODbL). Photos looked at: Wikimedia Commons, for proportions and colours only; no pixel of them is kept. If City positions enter the game, credit the City in `README.md` too.

**Limits on content.** No shop name, sign or poster. Old statues (17th–19th century) may be evoked as original simplified figures; the garden's modern works (after about 1900) may be under copyright: a neutral original shape, or nothing.

## 1. Tuileries garden

The garden runs from the gate (x 108) to the Carrousel (x 800), 690 m; the arch is at x 960. Width 320 m, y -160 to 169 `[O]`. Symmetrical about y = 0 within 1 to 2 m, except where said.

### 1.1 What the far scenery has wrong today (`client/src/lointain.ts`, east part)

| Hub today | Real `[O]` |
|---|---|
| First basin: disc at x 186, radius 30 | **Octagon at x 245**, 63 m across: (276.7, ±13) (258.2, ±31.5) (232, ±31.5) (213.6, ±13) |
| Round basin at x 672, r 20 | x 665.6, r 19.7 |
| Triumphal arch at x 850 | x 960, 10 m deep, 18 m wide, 18 m high |
| Palace front closing the view at x 968 | Nothing: open view through the arch to the Louvre court. Pavilions stand only at the ends of the wings: x 826–850, y 134–165 (north) and y -162 to -133 (south) |
| Groves x 232–540 only | Groves x 268–585, from y ±14 to ±112, with rectangular clearings |

The zone must hide or realign these pieces, or the basin jumps by 59 m at the gate.

### 1.2 Sequence seen by a walker from the gate

| x | What | Measures |
|---|---|---|
| 108 | **Gate** between two stone piers | piers centred (108.3, -15.6) and (109.1, 16.3): opening 32 m `[O]`. Pier 2.6 × 2.6 m, 4.4 m high, moulded cap, cream stone `#efe3d4`; winged horse with rider on top, 3.2 m more, `#e3dcd5` `[P]`. |
| 108–120 | Threshold | granite setts `#b8b9b8` with flag strips and quarter-circle iron rails of the gate leaves, then gravel `[P]` |
| 108–137 | Corridor between the terraces, 30 m wide | walls y ±14.7 `[O]`, 3 m high `[A]`; two lamps at x 140, two at x 180, y ±13 `[O]`; a kiosk with a striped awning against each wall `[P]` |
| 186 | River groups on plinths at the ramp ends | (186.1, ±16.1); two more, reclining, at (204.3, ±33.7) `[O]`. White marble on a low stone plinth: about 1.4 m plinth, 2.2 m figure `[P]` |
| 214–277 | **Octagonal basin** | rim 0.1 m above the gravel `[O]`, flat pale stone edge about 0.8 m wide `[P]`; water a strong opaque green from above, sky colour at eye level, no jet `[P]` |
| 265–302 | Statues on the slanted edge of the groves | (265.6, ±53.8) (273.6, 42.1) (282.9, ±32.4) (289.6, -25.5) (301.6, ±12.7) `[O]` |
| 302–585 | **Grande Allée** through the groves | 27 m wide between the first grove trunks (y ±14 to 16) `[O]` |
| 585 | End of the groves: straight line of eight statues, y ±13, ±60, ±72, ±116 `[O]` | the garden opens at once: lawns, sky, Louvre |
| 588–786 | **Flower squares** round the round basin | section 1.6 |
| 778–797 | Railing and terrace, steps up (12) to the Carrousel at (788–793, 0) `[O]` | gate at (777.9, 0.7) |
| 960 | Pink and cream arch, 18 m | bronze horses on top, green `#33a192`; columns pink `#eb91af` tone down to `#c9a49a` `[O]` colours, `[A]` toning |

### 1.3 Gate, walls, terraces, ramps

- **Gate** `[P]`: bars 4.0 m high, `#2b3533` blue-black, 12 cm apart, gilt spear tips; two horizontal bands of gilt rings and rosettes, at 1.0–1.3 m and 3.2–3.5 m; square openwork pillars 0.9 m wide, full of gilt scrolls `#d9a93a`, 4.4 m plus a gilt crown (4.9 m). Four pillars: centre panel, two pairs of leaves, two side panels. At 80 m only the gilt top band reads. By day the side leaves stand open.
- **Terraces** `[O]`: north (Jeu de Paume) x 111–270, y 15–169; south (Orangerie) x 105–257, y -155 to -15. Flat gravel, about 3 m above the garden and 2.5 m above the square: 15 to 17 steps from the square, 14 steps down to the garden (two flights of 7) `[O]` step counts, 16 cm a step `[A]`. Towards the square, a stone balustrade of 0.9 m: groups of 7 pear-shaped balusters between plain piers `[P]`; stone lions on tall plinths at the two outer corners (107, -141.7) (111.3, 140.7) `[O]`.
- **Terrace wall towards the garden** `[O]`: from the corridor (137, ±15) curved round to the ramp, then a **straight diagonal** from (142, ±46) to (207, ±91), then along y ±91 to x 256, then north or south at x 256. Cream ashlar with slight courses, flat coping, `#b0a899` in half shade `[P]`.
- **Horseshoe ramps** `[O]`: between two walls, each side: inner wall (137, ±23) (147, ±29) (156, ±30) (168, ±28.6) (182, ±20.5); outer wall (142, ±46) (156, ±48.6) (168, ±47.7) (187, ±41) (197, ±37). Gravel, about 18 m wide, from the terrace at x 140 down to x 190. Low stone walls sinking with the ramp, three curved steps at the foot, white groups at the ends `[P]`.
- **Stairs garden to terrace** `[O]`: (244.5, 95) and (245.5, -95): a stone block 17 m wide (x 236–254), double flight with a landing.
- **Riverside terrace** (Bord de l'Eau) `[O]`: y -157 to -131, x 257 to 795, broken by the footbridge entrance at x 401–426 (steps 17, 18, 24); wall along the garden the whole way, 3 m, pierced by a line of round openings under the coping `[P]`; centre stairs at (665, -132), two flights of 18.
- **Feuillants side** (rue de Rivoli) `[O]`: no wall inside: a flat gravel esplanade y 113–159, x 271–785, then a gravel walk y 158–167 between two rows of tall clipped trees, a low stone wall with a black spear railing on its garden side `[P]`, and the street railing at y 166–169.

### 1.4 Trees: the garden's main mass

Totals `[O]`: 1,427 single trees plus 131 rows without single trees (6.2 km, about 1,100 trees at 5.7 m); about 2,500 trees in all. Groves: **horse chestnut** with some maple, elm and mulberry; terraces: clipped lime and chestnut `[P]`.

| Rows | Position `[O]` | Look |
|---|---|---|
| **Grande Allée** | y 8.5 and -7.6, 46 trees each side, x 310–572, every 5.75 m | planted a few years ago: thin trunks 2.2 m, light oval crowns 3 m wide, 6–7 m high, each in a 2 m square of bare earth behind a low grey wooden rail (0.5 m) `[P]`. They stand inside the alley, in front of the old mass |
| **Groves** | columns and rows every 5.5–6 m; first rows y 16, 20, 24 north, -15 south; big paths left open at y ±60 to 68, x 357–363, 397–420, 493–503, 575–585 | old chestnuts: trunk bare to 3 m, then a **continuous flat-bottomed, flat-sided block** of leaves up to 12–14 m. Bark `#4a4238`; leaf `#63743d` in light, near black `#232b17` inside. Ground beneath: bare beige soil, always in shade |
| Feuillants | y 117 and 127, x 275–779, every 5.8 m (172 trees); y 160, 82 trees | clipped boxes on trunks, 8–9 m `[P]` |
| Riverside terrace | y -138 and -152, x 263–787, every 5.2 m (196 trees) | clipped limes: green wall 4 m tall on 2.5 m trunks, visible from everywhere on the south side `[P]` |
| West terraces | y ±141, ±152, x 134–262 every 5 m; three rows along the square at x 114–133 `[O]` | same clipped boxes; this is the green line seen above the wall from the square |
| Flower squares | about 40 free trees, no grid `[O]` | round dark crowns 10–15 m: chestnut, black pine, judas tree, nettle tree. |

The clipped shape is the signature: flat undersides at 2.5–3 m and flat sides facing the paths. One textured box with a leafy edge per row, instanced trunks, costs less than single crowns.

### 1.5 Hedges, lawns, tubs

- **Two rose gardens** beside the octagon `[O]`: north polygon (176, 57) (210, 80) (226, 80) (226, 52) (211, 42), south its mirror; clipped box hedge all round, 0.8 m high and 0.9 m thick `[P]`, `#3a4420`; inside, lavender in curved lines `#7e764b`, grass, and a round hedge drum at (214, ±66), r 2.5; roses along the hedge.
- **Tubs** `[P]` (not in OSM): orange trees and similar in square green wooden boxes, about 1.2 m, `#5a7c55`, four corner posts with a ball; clipped round head 1.6 m wide, 3.2 m in all, leaf `#4f5939`. In summer, seen from above: two blocks of about 3 rows × 8 between the octagon and the groves (x 255–300, y ±35 to ±90), and lines on each side of the axis inside the gate; about 60 in all. 
- **Clearings** in the groves are lawns `[O]`: (306–342, 25–49 and -55 to -25), (377–396, 25–50 and -54 to -26), (431–482, 26–50 and -54 to -25), (515–554, -111 to -85): bright grass `#93c75e` framed by the dark trunks, usually one sculpture in the middle.
- **Semicircular pools** `[O]`: (520–557, ±30 to ±45), pond 37 × 14 m, rim 5 cm, curved stone seat at the west end with one white statue (518.8, ±37.4) and two more in front (550, ±33 and ±41.7); tall plants on the banks `[P]`.

### 1.6 Flower squares and round basin

- **Round basin** `[O]`: centre (665.6, 0), r 19.7; stone rim 0.4 m high, about 0.7 m wide, rounded, `#cfc4b2` `[P]`. Centre: stone bowl on a foot, 2 m above the water, one jet of 5–6 m `[P]`. Water pale green `#8fa294` under the sky. Gravel ring out to r 32. Two small basins, r 11.7, at (738, 64.3) and (738.1, -67.8), set in grass, one 4 m jet each `[O]` `[P]`.
- **Lawns** `[O]`: x 588–656 and 675–786, y 12–61 and 68–115 (mirrored), cut by the axis (24 m), the cross path (x 656–675) and two paths at y ±65 (7 m). Beds: strips 3–6 m wide just inside the edges, two diagonal bands around the ring. Summer planting 0.6–1.2 m, mixed pink, white, violet and yellow over green `[P]`.
- **Clipped yew cones or domes** `[O]`: 20 along the axis, y -6.3 and 7.3, x 588–616 and 713–757, every 7–10 m.
- **Statues round the ring** `[O]`: (620.9, ±12.8) (633.1, ±33.5) (654.7, ±42) (675.8, ±42) (697.6, ±32.5) (709.5, ±12.8); vases on plinths between them (613.7, ±13.9) (622.9, ±19.3) (646.4, ±42.3) (684, ±42) (707, ±19) (716.7, ±13.8). Marble `#c9c0b2` in light, plinth 1.6 m, figure 2.2 m `[P]`. Two bronze animal groups at (756.5, -68 and 65).

### 1.7 Ground

- **Pale compacted gravel is the garden's colour**: `#ece8e5` in full sun near the gate, `#dbc6aa` in softer light `[P]`, lighter than the square's paving. Fine dust, not pebbles; faint wheel and rain marks, no kerbs.
- Granite only at the gate, the octagon rim and the east end (x > 786). Lawns edged by 0.3 m iron hoops or a 5 cm lip.

### 1.8 Furniture

| Object | Count and position | Look `[P]` |
|---|---|---|
| **Green metal chairs** | about 3,000 in the garden `[A]`, none in OSM; thick rings around both basins (facing the water, 1–2 rows, a gap every few chairs), loose groups on the paths | two models: upright with arms, and low reclined with brown wooden armrests; curved slats, round tube legs; `#6f9a4a` in sun, `#2f4a2a` in shade; 0.85 m high; their striped shadow on the gravel counts as much as they do. 60–100 round the octagon are enough |
| Benches | 192 single `[O]`; 41 in a row at y ±116 (Feuillants) | green slats with back; stone blocks without back in the groves |
| **Lamps** | about 130 inside `[O]`: along y ±20, ±56, ±72, ±110, 130 at x 274, 304, 352, 370, 407, 419, 453, 488, 503, 566; along the terraces | cast iron post, dark green-grey `#3b4a47`, octagonal foot, one round-topped lantern; 4.5 m in the groves `[A]`, 7 m on the Carrousel axis |
| Refreshment kiosks | two at (566.5, ±52), 6.4 × 6.5 m; one at (351, 37), one at (351, -39) `[O]` | dark green wood, zinc roof, red or white parasols, 20 tables in the shade |

### 1.9 Buildings around

- **Jeu de Paume** x 137–220, y 120.5–135; **Orangerie** x 132.5–236, y -130.6 to -115 `[O]`. Twins: one tall storey, cream stone, a line of tall narrow round-arched bays, low hipped grey roof with skylights; short ends with a carved pediment over a great arch between two pairs of fluted Ionic columns `[P]`; about 8 m to the cornice, 11 m to the ridge `[A]`. The Orangerie's Seine side (south) is glazed, its garden side (north) is almost windowless, against the cold winds (Wikipedia, checked 25 Dec).
- **Rue de Rivoli front** y 188, x 115–1010 `[O]`: one uninterrupted façade: arcade with one lamp per bay, every 3.6 m `[O]`, three stone floors with a long balcony, then a **tall curved zinc roof with two rows of dormers**; about 22 m in all `[A]`. Stone `#d8cdb8`, roof `#7d8a94`. Seen above the trees all along: one repeated strip.
- **Louvre pavilions** x 826–850 at both ends: three stone storeys (`#dccba4` in sun), carved gable, steep slate roof between four tall chimneys, 38–40 m `[A]`; long wings behind. The north one closes the Feuillants esplanade, the south one the riverside terrace.
- South, over the trees: old station, two clocks, glass vault, x 529–717, y -423 to -342, 35 m `[O]`.

### 1.10 Left out

Temporary things `[P]`: the summer funfair and big wheel on the Feuillants esplanade, the balloon-borne cauldron over the round basin. Not found: heights and species in the groves, positions of chairs and tubs, surveyed terrace height.

### 1.11 What to build first

| # | Element | Why | Cost guide |
|---|---|---|---|
| 1 | Pale gravel ground with soft tree shade, octagon and round basin with sky reflection | fills half the picture | ground sheet, 2 water meshes |
| 2 | Clipped tree blocks and trunks: groves, terraces, riverside, with their flat undersides | the walls of the garden | boxes, 12 triangles each plus leafy edge; trunks instanced |
| 3 | Terrace walls, horseshoe ramps, stairs, balustrade ends | the first 100 m from the gate | 1 merged mesh, about 3,000 triangles |
| 4 | Gate with gilt pillars, winged-horse groups (already on the square) | the threshold | texture on 6 panels |
| 5 | Green chairs, tubs with orange trees | the two objects everyone recognises | 2 instanced meshes, about 150 instances |
| 6 | White statues on plinths, vases | rhythm at 25–80 m: a pale upright every 12–20 m | 3 original figures × 60 instances, about 300 triangles each |
| 7 | Rivoli strip, pavilions, arch | closes the view | far boxes, one façade texture |
| 8 | Lawns, beds, hedges, yew domes; then lamps, benches, kiosks | east half; walking height | sheet, instances |

If the garden is cut in two (`docs/lieux/tuileries.md`), the natural cut is x ≈ 357 or x ≈ 585: a cross path with the groves closing the view on both sides.

## 2. Rue Royale and place de la Madeleine

### 2.1 What the zone draws wrong today (`tools/map/zones_royale.py`, T191 branch, 24 Dec; and `lointain.ts`)

| Game | Real |
|---|---|
| Church centre y 546, front columns y 495.7 | Columns y 513.1 to 610.3, centre **y 561.7**; steps start at y 497.5 and end at 626 `[O]`. The church is **16 to 17 m too close** |
| Floor 4.0 m, capitals' top 23, ridge 32.4 | Floor **4.4**, top of columns **24.2**, cornice 27.8, ridge **36.2** `[O]` |
| One straight flight of 28 steps, outside y 494 | Two flights with a landing: y 497.5–502.4 (0 to 2.2 m), landing to 505.6, then to 510.2 (4.4 m); 36.6 m wide between two solid blocks `[O]`. Same behind |
| Roadway half-width 8.0 south, 10 north | Kerbs x **-8.7 and 9.3** south of the crossing, x **-13.4 and 14.4** north of it `[V]` |
| Asphalt roadway | **Granite setts laid in fans** over street and square `[P]`, `sett` `[O]`; asphalt only at the Saint-Honoré crossing and on the lanes beside the church |
| Façades 24 m to the cornice, bays 3.18 m, two running balconies everywhere | South street: cornice **about 16 m**, bays **3.83 m**, no running balcony. Running balconies: north block and square only (2.3) |
| Square closed at x ±69.5, y 607.5 | Fronts x **-64.8 and 64.5**; the church runs to y 626, the square to about 650 `[O]` |

### 2.2 Plan

- Street axis x = 0. **Palace flanks** y 174.8–199.5 at x ±11.4; **south street** y 199.5–350 at x -14.0 / 14.4; crossing y 350–365; **north block** y 365–456.6 at x -21.4 / 21.4; then the square `[O]`. Corners at the crossing are cut at 45° over 3 m.
- Pavements: 5 m south, 7–8 m north. Ground: grey granite flags 0.4 × 0.6–1 m in running bond by the palaces, `#7d7f82` on a dull day, worn and patched with asphalt farther up; granite kerb 0.3 m wide `[P]`.
- Setts: 10 cm cubes in fans about 1.3 m wide, light joints; `#9da1a4` seen towards the sun, `#545f74` in blue shade: glossy, with polished wheel tracks `[P]`. **The fan pattern is the first thing the eye reads on the ground here.** Paint: a dashed centre line, dashed lines 3 m from the kerbs, bus letters, zebra crossings at y 173, 346, 374.5, 454 and across the Saint-Honoré arms at x -16 and 21.5 `[O]`.
- Islands in the square: triangles at (±43, 476.5), five planes each `[O]`.

### 2.3 Façades

**South street, both sides: one composition, 150 m long** `[P]`, widths from carriage-door spacing `[V]`:
- Doors at y 230.4, 253.4, 276.5, 299.5 east; 238.2, 253.3, 272.5, 284.1, 299.2 west. East they are exactly 23.0 m apart = 6 bays of 3.83 m.
- Ground floor and mezzanine, 0 to 6.8 m: **a round arch every other bay** (2.6 m wide, top at 5.8 m), holding either a shop with a half-moon window above, or a tall painted double door (dark blue-green `#2c4a55`, or black); between arches a plain rectangular shopfront 2.2 m wide under a small near-square window (1 × 1 m, at 4.6 m). Smooth blocks with fine joints. A flat string course at 6.8 m.
- Noble floor 7.4–11: tall windows 1.4 × 3.1 m, small-paned, each with its own black iron railing 0.9 m and a straight cornice on two scrolls.
- Second floor 12–14.4: windows 1.3 × 2 m, moulded frame, no balcony. Dentilled cornice at 16 m.
- Roof: slate mansard 3.5 m high, blue-grey `#5d6672`, **a pedimented stone dormer on every bay**; brick and stone chimney stacks across the roof every 12–20 m, 3 m above the ridge, seen from the whole street.
- Stone `#d9c8a4` in low sun, `#a08f81` in shade; vertical grey rain streaks and pale downpipes at each party wall.
- Exception, west y 309–350: seven storeys, 1930s front.

**Palace flanks**: the square's order turns the corner: rusticated base with deep joints (6–7 m), four square openings, **four black iron lanterns on scroll brackets** at y 180.7, 184.9, 189.2, 193.4 west `[O]`, five fluted columns of the great order above, balustrade.

**North block** `[V]` `[O]`: separate houses, 10–20 m each, no common order. West, y from–to and storeys above ground: 365–397 (6), 395–415 (7), 415–427 (6), 425–433 (6), 433–443 (6), 443–457 (4). East: 365–384 (5), 384–398 (5–6), 396–411 (6–8), 411–425 (6), 425–439 (5), 439–457 (7). Cornices 18–24 m. Look: running iron balconies at the 2nd and 5th floors, zinc mansards `#8b9095` with small arched dormers, bays 3.0–3.4 m `[P]`. A pedestrian arcade opens west at y 431 `[O]`. Doors: (21.4, 390.5) (21.4, 404.8) (21.4, 417.6).

**Around the church**: west fronts x -64.8, y 563–629, 5–6 storeys, 16 m plots; east fronts x 64.5, y 562–633, 6–7 storeys `[V]`: smooth cream (`#e2cea9` in sun), arcades with red or green awnings, café terraces of 2–4 rows of tables `[P]`; doors every 13–16 m west `[V]`. South corners: a rounded domed house east, a chamfered six-storey house west.

**Shops**: dark or wooden frames, dark glass, awnings 1.2 m deep (black, burgundy, bottle green, cream). No text.

### 2.4 The Madeleine `[O]` unless noted

- **Columns**: 8 across the front, 18 along each side counting corners, 8 behind; plus 6 in a second row behind the front (y 518.9): 54 in OSM. Side columns x ±19.5, every **5.72 m**; front columns every **5.55 m** at x ±2.8, ±8.3, ±13.8, ±19.4. 19.8 m tall from floor to architrave; 2.2 m square bases, shaft about 1.9 m narrowing to 1.65 m, **about 20 deep flutes** (never smooth: at 100 m the shafts read as fine vertical lines) `[P]`. Capitals Corinthian, 2.2 m high, two rows of leaves: dark undersides, soot-grey `[P]`.
- **Entablature** 24.2–27.8: plain architrave, frieze (front: one line of carved capitals, draw as illegible marks; sides: garlands), deep cornice with lion-head spouts `[P]`. Roof gabled, 8.4 m, metal, almost never seen.
- **Pediment**: 43.6 m wide, 8.4 m high, filled with about 20 pale standing and seated figures in high relief, tallest in the middle `[P]`; `#d2d2c0`, darker field behind. A painted triangle is enough beyond 40 m.
- **Inner wall** x ±15.8, y 523–606, no window: a niche with a white statue between each pair of side columns `[P]`. Bronze double door in the front, 10 m high `[A]`, green-black, in deep shade: the front always reads as pale columns on near black.
- **Podium** x ±21.8, 4.4 m high, large blocks, moulded at top and foot, wall faces the lanes on both sides. Stone `#b7b4a8` in sun, `#9f8870` in warm light, black streaks under every ledge.
- **Steps and forecourt** `[P]`: pale beige `#d7c1ad`; on the landing white planters of red and violet flowers, people sitting; at the foot a strip y 492–497.5 inlaid with grey and beige lozenges.
- **Railing** all round at x ±26.8, y 492–631, rounded corners, gate at (0, 492): black iron spears 2.2 m on a low stone kerb.

### 2.5 Trees, furniture

- **Planes in the north block** `[V]`: x -15.0 (15 trees) and 15.8 (15), y 368–453, 4 to 12 m apart, heights 5 to 23 m, most 14–20: old and new mixed. Bark mottled yellow-grey `#a89a72`, bare trunk to 4–5 m, wide crowns joining over the pavement and hiding the façades from the 2nd floor up; leaf `#454e25` to `#7d9040` with light through it `[P]`. None south of the crossing.
- **Square** `[V]`: double rows west x -47.5 and -38, y 510–630, every 9.5 m; east x 37.8 and 46.7, y 506–630; rows at y 462.5; about 70 trees, planes with five tulip trees on the east side. Round iron grilles at their feet `[P]`.
- **Lamps** `[P]` (not in OSM or read badly): black-violet cast iron `#1b1117`, fluted post on a wide foot, about 5.5 m; three lanterns on scrolled arms, the middle one higher, each with a pierced crown on top. South street: every 25–30 m on both kerbs. Around the church the same, plus tall grey bent masts over the lanes.
- **Bollards** `[P]`: south street, both kerbs: low grey stone cylinders 0.5 m with a black ball, every 2.5–3 m; around the church, white cones 0.7 m joined by black chains; thin black posts at corners.
- **Flower market** `[V]`: east side, x 38.5–44.5, five green huts at y 540–546, 557–571, 574–581, 584–599, 601–616: 3 m high, dark green wood `#1f3a30`, pitched roof with awning towards the church; buckets of flowers in tiers in front `[A]`.
- **Benches**: very long double-sided slat benches, bottle green `#2f5a48`, white cast-iron scroll legs, at (-38, 535) and (-39.7, 519), 22 seats, about 10 m `[O]` `[P]`: a small signature of this square.
- Dark green columns with an onion dome, 5 m, near (±22, 460) `[P]`: leave blank. Metro entrance (60.7, 616–623) and (68.8, 549–554), stone-walled stairs `[O]`. Bus shelters (-59.7, 557) (59, 570) (59, 598) (-44, 482.5) `[O]`. Traffic lights at the axis: (0.1, 176.7) and (0.8, 358.8) `[O]`.
- Traffic `[P]`: two lanes each way, cars and vans parked along the north block, scooters in groups.

### 2.6 What to build first

| # | Element | Why | Cost guide |
|---|---|---|---|
| 1 | Church at its real place, height and stairs; fluted shafts by texture | the landmark is wrong by 17 m and 4 m | data change; no new triangle |
| 2 | Fan setts on the roadway, real kerb lines | half of the picture | the square already has a sett layer in its ground sheet |
| 3 | South façade module: 7.66 m (one arch, one rectangle), 16 m, dormers | makes it this street and no other | one atlas row; dormers instanced, 14 triangles, about 75 |
| 4 | Plane trees of the north block and square at their real heights | two green walls | about 110 instances of the square's tree levels |
| 5 | North block: 11 houses with different heights, tints and roof lines | breaks the single wall | same atlas, 3 rows |
| 6 | Three-lantern lamps, stone bollards | rhythm along the kerbs | instanced |
| 7 | Railing, planters, inlaid strip, seated people on the steps | the place comes alive | 1 texture strip, instances |
| 8 | Flower huts, long benches, café terraces, parked vans | eye height on the square | instanced, about 2,000 triangles |

Not found: lamp positions, colours of single north-block houses, the bronze door's reliefs. Façade heights are read against bay widths and storey counts, not surveyed.

## 3. Sources that only ask for a credit: survey (T302, 25 Dec 2026)

Rule: `CLAUDE.md` § 3 (owner, 25 Dec). Each licence below was read at the source on 25 Dec 2026; "not verified" means the page or API did not answer. Raw downloads stay outside the repo.

| Source | What | Licence read at the source | Weight in the game | Gain | Status |
|---|---|---|---|---|---|
| Poly Haven, "Bark Brown 02", Rob Tuytel, published 21 Dec 2018 (polyhaven.com/a/bark_brown_02; licence page: "Our assets are all licensed as CC0") | furrowed bark, 1 m × 1 m, colour and height | CC0 1.0 | 27.6 kB in the page | bark on every trunk of the square and both zones | **used** (`tools/arbres/ecorce.py`) |
| Poly Haven, "Bark Platanus", Dimitrios Savva, published 5 Dec 2024 | plane bark in plates | CC0 1.0 (same page) | 54 kB in the rue Royale pack (measured, version 13) | the 86 planes of the street and the place | **used** (`ecorce`, `tools/map/zones_royale_platanes.py`, pack version 13) |
| City of Paris, opendata.paris.fr: `les-arbres` (220,281 trees: species, height, girth), `arbresremarquablesparis`, `plan-de-voirie-mobiliers-urbains-jardinieres-bancs-corbeilles-de-rue`, `plan-de-voirie-mobiliers-urbains-kiosques-toilettes-publiques-panneaux-publicita…`, `plan-de-voirie-trottoirs`, `eclairage-public`, `volumesbatisparis`, `espaces_verts`, `plan-de-voirie-paves-mosaiques-du-plan-de-voirie-de-paris` | positions and attributes | **ODbL** on all nine (field `license` of the catalogue API); ten other sets did not answer (rate limit): not verified; none read was under Licence Ouverte | a few kB of positions | real species and sizes of the Madeleine's trees, real bench and kiosk positions | **allowed** since 25 Dec (owner, `CLAUDE.md` § 3: ODbL sets of the City as OpenStreetMap's); read for the place on 25 Dec, **not yet in the pack** (findings under the table). Whether the State-owned Tuileries are in `les-arbres`: not verified |
| threedscans.com | scans of statues (Louvre, the City of Paris sculpture depot: lion, Neptune, Thetis, reclining Pan, sleeping Venus, nymph), STL | **none found** on the home, info or scan pages | 300 to 600 triangles a figure once decimated | garden statues that are no longer three home-made figures | not used until its terms are found in writing (B638) |
| Smithsonian 3D (Open Access, CC0) | museum scans, Draco glb | CC0 by its programme; searched by 16 words: busts and portraits, no garden figure worth it | same | same | not used |
| Sketchfab, CC BY scans | statues, bark, stone | per model | same | same | download needs an account token: blocked here |
| Wikimedia Commons | façade photos | per file, mostly CC BY-SA (not allowed) | | façades less alike (B443) | API refused (429): not searched |
| ambientCG (CC0), data.gouv.fr, collections.louvre.fr, Paris Musées API | | | | | hosts answer, not searched; api.smk.dk did not answer |

What the City's `les-arbres` says of the place de la Madeleine (read on 25 Dec with `tools/map/releves.py royale`, game frame; nothing of it is in the pack yet): 109 trees north of y = 440, 104 planes (*Platanus x hispanica*) and 5 tulip trees; double rows on both flanks of the church at x = −50.3 to −47.0 (17 trees), −40.0 to −37.9 (16), 37.6 to 37.8 (8) and 46.5 to 48.4 (15), from y = 462 to 630, **5 to 13 m high** (the pack draws them 13 to 18 m); a taller row south of the church (y = 462 to 486, 17 to 20 m); **no tree north of y = 631**: the slab north of the church is bare in the data too. The kiosk set answers 328 outlines of class "CONCESSIONS" in the frame (not parsed). OpenStreetMap there: 2 benches at (−37.9, 534.9) and (−39.7, 519.2), a drinking fountain at (−48.1, 554.4), toilets at (58.5, 631.1), underground entrances at (60.2, 630.4), (60.8, 622.7), (68.8, 554.4).

Credits corrected (T302, second part, 25 Dec): `README.md`, the start screen and the generated headers said "Licence Ouverte" for the City of Paris data already in the game. Read again in the catalogue API (field `metas.default.license`) on 25 Dec: `plan-de-voirie-passages-pietons`, `plan-de-voirie-ilots-directionnels`, `plan-de-voirie-mobiliers-urbains-bornes-barrieres-potelets`, `signalisation-tricolore`, `eclairage-public`, and the survey sets `les-arbres`, `plan-de-voirie-mobiliers-urbains-jardinieres-bancs-corbeilles-de-rue`, the kiosk set, `plan-de-voirie-portes-cocheres`, `plan-de-voirie-murs`, `plan-de-voirie-trottoirs`, `volumesbatisparis` all answer "Open Database License (ODbL)". Every credit now says ODbL; the owner allowed the City's ODbL sets on 25 Dec (`CLAUDE.md` § 3), treated as OpenStreetMap's.


North of the church in OpenStreetMap (read 25 Dec 2026, game frame; in the pack since version 15 unless noted): street lamps at (-25.4, 651.6) and (34.4, 651.8); a signalled pedestrian crossing on the axis (x = -0.2, y 652.6 to 659.3) with a cycle crossing beside it (x = 4.1), another signalled crossing at (48.7, 654.8); bicycle stands of 6 at (-40.4, 629.3) and (-2.9, 661.8); an underground entrance at (60.8, 622.7), a lift and entrance at (60.2, 630.4), toilets at (58.5, 631.1) (not drawn). **Drawn since version 17:** the service way of the underground car park along x = -43 from y = 614.5 to 657.9 (a walled trough from y = 617 to 634, shortened for a bench of the pack, then a painted lane; its boom stands at the mouth, the survey's lift gate is at (-31.6, 630.0)); a cycle track across the slab from (4.1, 631.9) to (31.8, 652.6) (stopped at the pack's straight edge). **Not drawn:** the real north kerb, which runs askew from y = 642 in the west to 652 in the east where the pack has a straight edge at 648. No tree, bench, planter or kiosk is recorded on the slab. The City's kiosk set (580 outlines of class "CONCESSIONS" in the download, many of them a few decimetres long) was listed and not turned into footprints.

## Commerces de la rue Royale

Relevé T552, 26 décembre 2026 ; règle : `lieux/enseignes.md` ; noms, tri, budgets et ordre : `lieux/commerces.md`. Rang **P** = vitrine profonde, **E** = enseigne et teintes propres, **T** = devanture teintée. Positions au nu du mur, en mètres ; longueurs à ±2 m, déduites des points du relevé et des photos. Teintes prises sur la photo, donc salies par son jour : à éclaircir au dessin. « charte » = façade non vue, couleurs connues de la marque. Repère du jeu. **Bâti (T566, `royale` v25)** : les bornes exactes sont dans la fiche du lieu (`style.commerces`), calées sur les baies de l'ordonnance. Cherché de nouveau le 26 décembre 2026 : Panoramax n'a rien au sud de la rue après le 8 novembre 2024, sauf le carrefour Saint-Honoré (juin 2025) ; Commons refuse nos demandes. Les ouvertures récentes viennent donc des maisons et de la presse, citées en face. Sources : OpenStreetMap (ODbL, date du dernier passage), Panoramax (Ville de Paris / Immergis et nassigny, Licence Ouverte ; amicklew et benoitdd, CC BY-SA), photos regardées, aucune gardée.

| y | m | Métier | Réel | Jeu | Devanture, store, enseigne | Vitrine | Rang | Source |
|---|---|---|---|---|---|---|---|---|
| **Ouest, sud de la rue (mur x -14,4)** | | | | | | | | |
| 213–227 | 14 | restaurant | Maxim's | Maxime's | deux arcs, grand store rouge orangé `#d67e63`, écriture dorée penchée sur le lambrequin, bacs de buis taillés, lanternes | salle sombre, lampes à abat-jour | P | photo 11/24, OSM 10/26 ; façade inscrite (monumentum.fr, pa00088853) |
| 240–244 | 4 | boulangerie | Copains | Copines | pierre, petite baie blanche, papier au vantail | pains | T | OSM 04/26 |
| 244–252 | 8 | restaurant | Minim's | Minime's | boiserie et store vert bouteille `#554a3e` au soleil bas, écriture dorée fine | rideaux | E | photo 11/24, OSM 11/22 |
| 253–258 | 5 | porcelaine | J.L Coquet | J.L Coquette | panneau de pierre blanche | assiettes | T | OSM 12/25 |
| 259–269 | 10 | orfèvre | Christofle | Christophe | galerie en retrait, panneaux pâles `#cbb9af`, écriture cursive dorée éclairée par derrière `#fee7c7` | argenterie sur socles | E | photo 11/24, OSM 12/25 |
| 270–281 | 11 | cristal | Lalique | Laïque | même galerie, capitales dorées espacées, très larges | vases sur verre éclairé | P | photo 11/24, OSM 02/26 ; rouverte le 18/11/25, façade gardée (lalique.com, sbid.org) |
| 281–293 | 12 | porcelaine | Bernardaud | Bernardeau | panneaux ocre rosé, capitales de bronze à empattements, petits stores blancs au nom | table dressée | E | photo 11/24, OSM 07/24 |
| 301–311 | 10 | cristal | Saint-Louis | Saint-Loup | pierre, capitales de bronze maigres, deux stores écrus | étagères de verre très éclairées | E | photo 11/24, OSM 02/26 |
| 311–319 | 8 | mode enfant | Bonpoint | Rondpoint | porphyre rosé `#af8d73`, cursive blanche lumineuse au centre | décor rouge vif, petits mannequins | P | photo 11/24, OSM 02/26 |
| 319–331 | 12 | montres | Breitling | Breitlong | pierre, capitales dorées `#c7a975`, stores écrus, laiton aux baies | écrins, murs sombres | E | photo 11/24, OSM 02/26 |
| 332–338 | 6 | bijoux | Marli | Marlin | un arc de pierre, capitales dorées espacées | écrins clairs | T | photo 06/25, OSM 02/26 |
| 339–350 | 11 | montres | Audemars Piguet | Audemars Piquet | angle à bossages, trois baies, capitales dorées sous l'arc, stores roulés olive | lamelles de bois verticales | E | photo 06/25, OSM 02/26 |
| **Est, sud de la rue (mur x 14,4)** | | | | | | | | |
| 247–256 | 9 | médailles | Arthus-Bertrand | Arthur-Bertrand | store doré, vitrine jaune chaud, porte cochère bleu canard `#535660` | médailles sur velours | T | photo 11/24, OSM 12/26 |
| 257–269 | 12 | cristal, porcelaine | Daum & Haviland | Daim & Haviland | pierre, une cursive et des capitales de bronze l'une sur l'autre, lambrequins marine | verres colorés | E | photo 11/24, OSM 12/26 |
| 270–274 | 4 | montres | Herbelin | Herberlin | pierre, lettres fines | écrins | T | OSM 12/26, façade non vue |
| 275–288 | 13 | bijoux | Émile Léon | Émile Léon (réel) | pierre, capitales dorées `#d8c0ad`, quatre stores blancs | présentoirs clairs | E | photo 11/24, OSM 12/26 |
| 289–297 | 8 | montres | Royal Quartz | Royal Quarts | pierre, écriture dorée penchée, stores écrus | montres serrées | T | photo 11/24, OSM 12/26 |
| 299–309 | 10 | mode | Iro | Miro | pierre, glace nue, capitales blanches lumineuses très espacées | deux mannequins noirs | T | photo 11/24, OSM 12/26 |
| 313–318 | 5 | cercle de jeux | Royale Paris | Royale Paris (réel) | deux panneaux noirs étroits | aucune | T | photo 11/24, OSM 12/26 |
| 319–326 | 7 | non identifié | — | — | store arrondi écru, lettres de bronze | lampes chaudes | T | photo 11/24, à revoir |
| 331–350 | 19 | montres | Rolex | Relax | angle, chantier en 06/25 : la façade d'aujourd'hui n'est pas vue, charte de la marque : vert sombre, bronze, or | écrins verts | P | OSM 12/26 ; tenue par Bucherer, deux niveaux (coronet.org), date d'ouverture non trouvée |
| **Ouest, nord de la rue (mur x -21,6)** | | | | | | | | |
| 363–404 | 41 | mode | Gucci | Glucci | pierre `#afaba1`, petites capitales de bronze espacées, stores blancs à l'entresol, cadres sombres | mannequins en rang, fond vert sombre | P | photo 06/25, OSM 12/26 |
| 386–394 | 8 | arts de la table | Villeroy & Boch | Villeroy & Bock | bandeau clair, lettres noires maigres, vitrine jaune | vaisselle | T | photo 11/24, OSM 02/26 |
| 406–413 | 7 | mode | A.P.C. | A.B.C. | pierre, cadre sombre | intérieur orange vif | T | photo 11/24, OSM 02/26 |
| 415–430 | 15 | mode | Chanel | Chenal | façade non vue, charte : noir, blanc, capitales grasses | décor blanc, tweed | P | OSM 12/26 |
| 433–457 | 24 | mode | Dior | D'or | façade non vue, palissade blanche à l'angle en 11/24, charte : gris perle, blanc, capitales à empattements | robes claires | E | OSM 12/26, adresse confirmée (dior.com) |
| 430–433 | 3 | passage | Village Royal | Village Royal (réel) | porche ouvert dans la façade, nom doré sur l'arc, buis à l'entrée | allée claire à devantures basses | — | OSM ; notable B857 |
| **Est, nord de la rue (mur x 21,6)** | | | | | | | | |
| 363–375 | 12 | montres | Wempe | Wampe | angle de pierre et bois clair, bandeau noir, petites capitales blanches, stores rouge sombre | montres | E | photo 06/25, OSM 12/26 |
| 376–386 | 10 | salon de thé | Ladurée | Ladorée | façade non vue (un car devant), charte : boiserie vert céladon, or, filets | pyramides de macarons | P | OSM 12/26 ; rouverte en juillet 2024 après travaux (journaldespalaces.com 71185, habituallychic.luxury) |
| 386–392 | 6 | mode | Gérard Darel | Gérard Dorel | non vue | mannequins | T | OSM 04/26 |
| 392–397 | 5 | maillots | Vilebrequin | Vilebouquin | non vue, charte : bleu vif et blanc | maillots colorés | T | OSM 12/26 |
| 397–405 | 8 | mode | Marina Rinaldi | Marina Rinaldo | bandeau noir, capitales ivoire | mannequins | T | photo 11/24, OSM 12/26 |
| 405–415 | 10 | non identifié | — | — | devanture de bois presque noire à pilastres | éteinte | T | photo 11/24, à revoir |
| 425–438 | 13 | mode | Massimo Dutti | Massimo Tutti | pierre, petites capitales dorées, larges glaces basses | mannequins | E | photo 11/24, OSM 12/26 |
| 438–457 | 19 | mode | Ralph Lauren | Ralph Laurel | trois arcs de pierre, stores en corbeille bleu nuit `#302834`, lettres dorées | bois sombre, laiton, mannequins | P | photo 11/24, OSM 12/26 |

## Commerces de la place de la Madeleine

Relevé T552, 26 décembre 2026 ; règle : `lieux/enseignes.md` ; noms, tri, budgets et ordre : `lieux/commerces.md`. Rang **P** = vitrine profonde, **E** = enseigne et teintes propres, **T** = devanture teintée. Positions au nu du mur, en mètres ; longueurs à ±2 m, déduites des points du relevé et des photos. Teintes prises sur la photo, donc salies par son jour : à éclaircir au dessin. « charte » = façade non vue, couleurs connues de la marque. Repère du jeu. Côté ouest vu en juin 2024 seulement ; côté est en octobre 2026 ; nord en juin 2025 et octobre 2026. **Bâti (T566, `madeleine` v3)** ; bornes exactes dans la fiche. Corrigé le 26 décembre : la concession et le magasin de téléphones sont sur le front sud du boulevard Malesherbes, pas sur la place ; cinq commerces ajoutés ou déplacés à l'ouest et à l'est. Sources : OpenStreetMap (ODbL, date du dernier passage), Panoramax (Ville de Paris / Immergis et nassigny, Licence Ouverte ; amicklew et benoitdd, CC BY-SA), photos regardées, aucune gardée.

| y ou x | m | Métier | Réel | Jeu | Devanture, store, enseigne | Vitrine | Rang | Source |
|---|---|---|---|---|---|---|---|---|
| **Sud (mur y 455)** | | | | | | | | |
| x -58 à -48 | 10 | chocolat | Patrick Roger | Patrick Rocher | non vue | sculptures brunes | E | OSM 11/22 |
| x 48 à 58 | 10 | moutarde | Maille | Maillet | non vue, charte : noir et or | pots | E | OSM 08/25 |
| **Ouest (mur x -64,8)** | | | | | | | | |
| 457–465 | 8 | spiritueux | The Whisky Shop | The Whisky Chop | non vue | bouteilles | T | OSM 10/22 |
| 465–473 | 7 | mode homme | Slowear | Slowbear | non vue | vestes | T | OSM 2021, à revoir |
| 473–481 | 7 | montres | Louis Pion | Louis Lion | non vue | écrins | T | OSM 2024 |
| 481–493 | 12 | restaurant | Lucas Carton | Lucas Carbon | bois verni à glaces et coups de fouet, façade de 1902 | tables dressées | P | OSM 10/22 ; réouverture annoncée pour le 25/09/26, nom gardé (sortiraparis.com 351763) |
| **Boulevard Malesherbes, front sud (mètres depuis l'angle (-69,3 ; 497,2))** | | | | | | | | |
| 8–17,5 | 10 | voitures | Tesla | Testa | arcs à bossages, stores noirs arrondis, capitales blanches espacées | une voiture derrière la glace | P | photo 06/24, OSM 08/26 |
| 18–26 | 8 | téléphones | Samsung | Samsing | mêmes arcs, fond noir, lettres blanches | écrans | T | photo 06/24, OSM 08/26 |
| **Ouest, au nord du boulevard** | | | | | | | | |
| 560–576 | 16 | café | Fauchon (Grand Café) | Café Faucon | bois cuivré `#765e44` et noir, lettres fines, haies en terrasse | tables | E | photo 06/24, OSM 08/26 |
| 577–587 | 10 | épicerie fine | Fauchon | Faucon | bandeau cuivre `#8a7159`, noir, rose vif | boîtes roses et noires en rang | P | photo 06/24, OSM 12/25 |
| 583–590 | 7 | bar à vins | L'Écluse | L'Éclisse | brun noir, store jaune paille `#fcf5d7` | tonneaux | T | photo 06/24, OSM 11/23 |
| 590–598 | 8 | caviar | Prunier | Prunelier | bandeau brun noir `#594234`, capitales dorées étroites, store sombre | boîtes bleues | E | photo 06/24, OSM 08/20 |
| 598–608 | 10 | caviar | Caviar Kaspia | Caviar Kaspla | stores bleu canard aux deux étages `#838e8b`, lettres dorées en relief, plantes | tables hautes | P | photo 06/24, OSM 03/24 |
| 608–611 | 3 | thé | Mariage Frères | Mirage Frères | non vue, charte : noir et jaune paille | boîtes noires | T | OSM 08/25 |
| 611–629 | 18 | épicerie fine | Maison de la Truffe | Saison de la Truffe | long store noir, capitales crème `#e0cbb1`, lettres dorées en volume au-dessus | bocaux | E | photo 06/24, OSM 02/26 |
| 640–660 | 20 | informatique | LDLC | LDLD | devanture noire d'angle, charte : bleu et blanc | écrans | T | photo 06/25 (travaux), OSM 12/26 |
| **Nord (mur y 662)** | | | | | | | | |
| x -62 à -50 | 12 | électroménager | Darty | Darti | charte : rouge et blanc | écrans | T | OSM 09/26 |
| x -48 à -20 | 28 | bricolage | Leroy Merlin | Leroy Mage | immeuble blanc à colonnes rondes, grandes capitales noires au linteau | outils, plantes | E | photo 06/24, OSM 09/26 |
| **Est (mur x 64,8)** | | | | | | | | |
| 459–467 | 8 | café | Le Castiglione | Le Castiglione (réel) | non vue | tables | T | OSM 05/26 |
| 469–477 | 8 | mode homme | Luca Faloni | Luca Falone | non vue | mailles pliées | T | OSM |
| 490–501 | 11 | mode | Kenzo | Kenza | pierre blanche, angle arrondi | motifs vifs | T | photo 06/24, OSM 08/26 |
| 510–545 | 35 | sport | Decathlon | Décathlan | grand immeuble de verre en retrait, capitales blanches grasses penchées | mannequins sportifs, vélo | P | photo 10/26 |
| 562–580 | 18 | restaurant | Magdalena | Magdalena (réel) | long store rouge framboise `#ec4553`, capitales crème, cyprès, haies, banquettes rayées | tables | E | photo 10/26 |
| 582–600 | 18 | café | Paris London | Paris London (réel) | store rayé vert et écru, coins vert `#439184`, bandeau noir à lettres dorées | tables rondes, chaises cannées | E | photo 10/26 |
| 600–608 | 8 | mode | Marella | Marelle | glace et métal gris | mannequins clairs | T | photo 10/26 |
| 608–621 | 13 | chemises | Figaret | Figarot | vert bouteille, stores `#5c7f7b`, capitales blanches | chemises, bustes | E | photo 10/26 |
| 626–634 | 8 | banque | LCL | Banque | bleu nuit, jaune | affiches | T | photo 10/26 |
| 641–662 | 21 | lingerie | Oysho | Oyshow | panneaux gris vert `#808175` puis ardoise `#3f4142`, capitales blanches à empattements | portants, bois | E | photo 10/26 ; ouverte le 14/03/25 à la place de l'épicerie (lsa-conso.fr 459760) |
