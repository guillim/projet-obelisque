# Inventory: rue Royale, place de la Madeleine, Tuileries garden (T259, 24 Dec 2026)

What the real places look like, for the agents who model them (T191, T192 and the detail passes). Same role as `docs/details-concorde.md` for the square. Rules and budgets of a zone: `docs/domaines/zones.md`.

**How sure each fact is.** `[O]` measured in OpenStreetMap; `[V]` measured in the City of Paris open data; `[P]` read on a photo (heights scaled on people, 1.7 m: ± 15 %; colours: median of a sunlit patch, sRGB, before the game's own light and grade); `[A]` assumed. Coordinates are the game's: metres, origin = obelisk, x towards the garden, y towards the Madeleine. "±y" = both sides of the axis.

**The full plan is data, not prose.** `python3 tools/map/releves.py tuileries|royale --dossier <folder outside the repo> --fetch` downloads both sources and writes `<place>.json`: every tree, lamp, bench, wall, hedge, step, lawn, statue, basin, building, in game coordinates, sorted by kind with counts. Read positions from it; the lists below give only what decides the drawing. Sources: © OpenStreetMap contributors (ODbL); Ville de Paris, opendata.paris.fr (ODbL). Photos looked at: Wikimedia Commons, for proportions and colours only; no pixel of them enters the repository or the game.

**Limits on content.** No shop name, sign or poster: they exist in the street and must be left out. Old statues (17th–19th century) may be evoked as original simplified figures; the garden's modern works (after about 1900) are under copyright: put a neutral original shape there, or nothing.

## 1. Tuileries garden

The garden runs from the gate (x 108) to the Carrousel (x 800), 690 m; the arch is at x 960. Width 320 m, y -160 to 169 `[O]`. Everything is symmetrical about y = 0 to within 1 to 2 m, except where said.

### 1.1 What the far scenery has wrong today (`client/src/lointain.ts`, east part)

| Hub today | Real `[O]` |
|---|---|
| First basin: disc at x 186, radius 30 | **Octagon at x 245**, 63 m across: (276.7, ±13) (258.2, ±31.5) (232, ±31.5) (213.6, ±13) |
| Round basin at x 672, r 20 | x 665.6, r 19.7 |
| Triumphal arch at x 850 | x 960, 10 m deep, 18 m wide, 18 m high |
| Palace front closing the view at x 968 | Nothing: open view through the arch to the Louvre court. Pavilions stand only at the ends of the wings: x 826–850, y 134–165 (north) and y -162 to -133 (south) |
| Groves x 232–540 only | Groves x 268–585, from y ±14 to ±112, with rectangular clearings |

A zone that opens on this scenery must hide or realign these pieces, or the basin jumps by 59 m at the gate.

### 1.2 Sequence seen by a walker from the gate

| x | What | Measures |
|---|---|---|
| 108 | **Gate** between two stone piers | piers centred (108.3, -15.6) and (109.1, 16.3): opening 32 m `[O]`. Pier 2.6 × 2.6 m, 4.4 m high, moulded cap, cream stone `#efe3d4`; winged horse with rider on top, 3.2 m more, `#e3dcd5` `[P]`. Terrace wall flush behind |
| 108–120 | Threshold | granite setts `#b8b9b8` with flag strips and quarter-circle iron rails of the gate leaves, then gravel `[P]` |
| 108–137 | Corridor between the terraces, 30 m wide | walls y ±14.7 `[O]`, 3 m high `[A]`; two lamps at x 140, two at x 180, y ±13 `[O]`; a kiosk with a striped grey and white awning against each wall `[P]` |
| 137–197 | **Horseshoe ramps** (section 1.3) | |
| 186 | River groups on plinths at the ramp ends | (186.1, ±16.1); two more, reclining, at (204.3, ±33.7) `[O]`. White marble on a low stone plinth: about 1.4 m plinth, 2.2 m figure `[P]` |
| 214–277 | **Octagonal basin** | rim 0.1 m above the gravel, flat pale stone edge about 0.8 m wide `[O]` `[P]`; water green-brown, no permanent jet `[P]` |
| 200–232 | Two clipped-hedge gardens beside it | section 1.5 |
| 265–302 | Statues on the slanted edge of the groves | (265.6, ±53.8) (273.6, 42.1) (282.9, ±32.4) (289.6, -25.5) (301.6, ±12.7) `[O]` |
| 302–585 | **Grande Allée** through the groves | 27 m wide between the first grove trunks (y ±14 to 16) `[O]` |
| 585 | End of the groves: straight line of ten statues, y ±13, ±60, ±72, ±116 `[O]` | the garden opens at once: lawns, sky, Louvre |
| 588–786 | **Flower squares** round the round basin | section 1.6 |
| 778–797 | Railing and terrace, steps up (12) to the Carrousel at (788–793, 0) `[O]` | gate at (777.9, 0.7) |
| 960 | Pink and cream arch, 18 m | bronze horses on top, green `#33a192`; columns pink `#eb91af` tone down to `#c9a49a` `[O]` colours, `[A]` toning |

### 1.3 Gate, walls, terraces, ramps

- **Gate** `[P]`: bars 4.0 m high, `#2b3533` blue-black, 12 cm apart, gilt spear tips; two horizontal bands of gilt rings and rosettes, at 1.0–1.3 m and 3.2–3.5 m; square openwork pillars 0.9 m wide, full of gilt scrolls `#d9a93a`, 4.4 m plus a gilt crown (4.9 m). Four such pillars divide the front into a fixed centre panel, two pairs of leaves and two side panels. Seen from the square, the gilt band along the top is what reads at 80 m. In the daytime side leaves stand open.
- **Terraces** `[O]`: north (Jeu de Paume) x 111–270, y 15–169; south (Orangerie) x 105–257, y -155 to -15. Flat gravel, about 3 m above the garden and 2.5 m above the square: 15 to 17 steps from the square, 14 steps down to the garden (two flights of 7) `[O]` step counts, 16 cm a step `[A]`. Parapet about 0.9 m `[P]`.
- **Terrace wall towards the garden** `[O]`: from the corridor (137, ±15) curved round to the ramp, then a **straight diagonal** from (142, ±46) to (207, ±91), then along y ±91 to x 256, then north or south at x 256. Cream ashlar with slight courses, flat coping, `#b0a899` in half shade `[P]`.
- **Horseshoe ramps** `[O]`: between two walls, each side: inner wall (137, ±23) (147, ±29) (156, ±30) (168, ±28.6) (182, ±20.5); outer wall (142, ±46) (156, ±48.6) (168, ±47.7) (187, ±41) (197, ±37). The ramp is thus about 18 m wide, gravel, starts on the terrace at x 140 and lands at x 190. Low stone walls sinking with the ramp, white groups at the ends.
- **Stairs garden to terrace** `[O]`: (244.5, 95) and (245.5, -95): a stone block 17 m wide (x 236–254), double flight with a landing.
- **Riverside terrace** (Bord de l'Eau) `[O]`: y -157 to -131, x 257 to 795, broken by the footbridge entrance at x 401–426 (steps 17, 18, 24); wall along the garden the whole way, 3 m; centre stairs at (665, -132), two flights of 18.
- **Feuillants side** (rue de Rivoli) `[O]`: no wall inside: a flat gravel esplanade y 113–159, x 271–785, then a strip 1 m higher `[A]` with one tree row and a railing at y 166–169.

### 1.4 Trees: the garden's main mass

Totals `[O]`: 1,427 single trees plus 131 rows without single trees (6.2 km, about 1,100 trees at 5.7 m); about 2,500 trees in all. Few species are tagged; from photos the groves are **horse chestnut** with some maple, elm and mulberry, the terraces clipped lime and chestnut `[P]`.

| Rows | Position `[O]` | Look |
|---|---|---|
| **Grande Allée** | y 8.5 and -7.6, 46 trees each side, x 310–572, every 5.75 m | planted a few years ago: thin trunks 2.2 m, light oval crowns 3 m wide, 6–7 m high `[A]`. They stand inside the alley, in front of the old mass |
| **Groves** | columns and rows every 5.5–6 m; first rows y 16, 20, 24 north, -15 south; big paths left open at y ±60 to 68, x 357–363, 397–420, 493–503, 575–585 | old chestnuts: trunk bare to 3 m, then a **continuous flat-bottomed, flat-sided block** of leaves up to 12–14 m. Bark `#4a4238`; leaf `#63743d` in light, near black `#232b17` inside. Ground beneath: bare beige soil, always in shade |
| Feuillants | y 117 and 127, x 275–779, every 5.8 m (172 trees); y 160, 82 trees | clipped boxes on trunks, 8–9 m `[P]` |
| Riverside terrace | y -138 and -152, x 263–787, every 5.2 m (196 trees) | clipped limes: green wall 4 m tall on 2.5 m trunks, visible from everywhere on the south side `[P]` |
| West terraces | y ±141, ±152, x 134–262 every 5 m; three rows along the square at x 114–133 `[O]` | same clipped boxes; this is the green line seen above the wall from the square |
| Flower squares | about 40 free trees, no grid `[O]` | round dark crowns 10–15 m: chestnut, black pine, judas tree, nettle tree. They break the lines and hide the pavilions |

The clipped shape is the signature: flat undersides at 2.5–3 m and flat sides facing the paths. One textured box with a leafy edge per row, on instanced trunks, reads better and costs less than single crowns. From above or 80 m only the blocks and the gaps between them are read.

### 1.5 Hedges, lawns, tubs

- **Two rose gardens** beside the octagon `[O]`: north polygon (176, 57) (210, 80) (226, 80) (226, 52) (211, 42), south its mirror; clipped box hedge all round, 0.8 m high and 0.9 m thick `[P]`, `#3a4420`; inside, lavender in curved lines `#7e764b`, grass, and a round hedge drum at (214, ±66), r 2.5; roses along the hedge.
- **Tubs** `[P]` (not in OSM): orange trees and similar in square green wooden boxes, about 1.2 m, `#5a7c55`, four corner posts with a ball; clipped round head 1.6 m wide, 3.2 m in all, leaf `#4f5939`. In summer one line on each side from the gate and arcs around the octagon, every 4–5 m; about 40 in view. One instanced mesh, large effect.
- **Clearings** in the groves are lawns `[O]`: (306–342, 25–49 and -55 to -25), (377–396, 25–50 and -54 to -26), (431–482, 26–50 and -54 to -25), (515–554, -111 to -85): bright grass `#93c75e` framed by the dark trunks, usually one sculpture in the middle.
- **Semicircular pools** `[O]`: (520–557, ±30 to ±45), pond 37 × 14 m, rim 5 cm, curved stone seat at the west end with one white statue (518.8, ±37.4) and two more in front (550, ±33 and ±41.7); tall plants on the banks `[P]`.

### 1.6 Flower squares and round basin

- **Round basin** `[O]`: centre (665.6, 0), r 19.7; stone rim 0.4 m high, about 0.7 m wide, rounded, `#cfc4b2` `[P]`. Centre: stone bowl on a foot, 2 m above the water, one jet of 5–6 m `[P]`. Water pale green `#8fa294` under the sky. Gravel ring out to r 32. Two small basins, r 11.7, at (738, 64.3) and (738.1, -67.8), rim 0.4 m `[O]`.
- **Lawns** `[O]`: x 588–656 and 675–786, y 12–61 and 68–115 (mirrored), cut by the axis (24 m), the cross path (x 656–675) and two paths at y ±65 (7 m). Beds: strips 3–6 m wide just inside the edges, two diagonal bands around the ring. Summer planting 0.6–1.2 m, mixed pink, white, violet and yellow over green `[P]`. Low iron hoop edging, 0.3 m.
- **Clipped yew cones or domes** `[O]`: 20 along the axis, y -6.3 and 7.3, x 588–616 and 713–757, every 7–10 m.
- **Statues round the ring** `[O]`: (620.9, ±12.8) (633.1, ±33.5) (654.7, ±42) (675.8, ±42) (697.6, ±32.5) (709.5, ±12.8); vases on plinths between them (613.7, ±13.9) (622.9, ±19.3) (646.4, ±42.3) (684, ±42) (707, ±19) (716.7, ±13.8). Marble `#c9c0b2` in light, plinth 1.6 m, figure 2.2 m `[P]`. Two bronze animal groups at (756.5, -68 and 65).

### 1.7 Ground

- **Pale compacted gravel is the garden's colour**: `#ece8e5` in full sun near the gate, `#dbc6aa` in softer light `[P]`; a warm off-white about 15 % lighter than the square's paving. Fine grain, faint wheel and rain marks, no kerbs. Dust, not pebbles.
- Granite strips and slabs only at the gate, around the octagon rim, at the east end (x > 786).
- Grass meets gravel with a 5 cm edge or the iron hoops.

### 1.8 Furniture

| Object | Count and position | Look `[P]` |
|---|---|---|
| **Green metal chairs** | about 3,000 in the garden `[A]`, none in OSM; thick rings around both basins (facing the water, 1–2 rows, a gap every few chairs), loose groups on the paths | two models: upright with arms, and low reclined; seat of slats, round tube legs; `#4a7a33` in sun, `#2f4a2a` in shade; 0.85 m high. 60–100 instances round the octagon make the place recognisable at once |
| Benches | 192 single `[O]`; 41 in a row at y ±116 (Feuillants) | green slats with back; stone blocks without back in the groves |
| **Lamps** | about 130 inside `[O]`: along y ±20, ±56, ±72, ±110, 130 at x 274, 304, 352, 370, 407, 419, 453, 488, 503, 566; along the terraces | cast iron post, dark green-grey `#3b4a47`, octagonal foot, one round-topped lantern; 4.5 m in the groves `[A]`, 7 m on the Carrousel axis |
| Bins | 53 `[O]` | round, dark green slats |
| Refreshment kiosks | two at (566.5, ±52), 6.4 × 6.5 m; one at (351, 37), one at (351, -39) `[O]` | dark green wood, zinc roof, red or white parasols, 20 tables in the shade |
| Carousel | (386, 91), round roof 10.6 m `[O]` | striped canvas, lights |
| Playground | (433–479, 79–103), hedge around `[O]` | wood and ropes |
| Statues | about 90 works listed `[O]` | see the JSON, kind `oeuvres` |

### 1.9 Buildings around

- **Jeu de Paume** x 137–220, y 120.5–135; **Orangerie** x 132.5–236, y -130.6 to -115 `[O]`. Twins: one tall storey, cream stone, large round-arched bays between pilasters, low hipped grey roof, pedimented short ends; about 8 m to the cornice, 11 m to the ridge `[A]`. The Orangerie's garden side is glazed.
- **Rue de Rivoli front** y 188, x 115–1010 `[O]`: one uninterrupted façade: arcade with one lamp per bay, every 3.6 m `[O]`, three stone floors with a long balcony, then a **tall curved zinc roof with two rows of dormers**; about 22 m in all `[A]`. Stone `#d8cdb8`, roof `#7d8a94`. Seen above the trees for the whole length of the garden: one repeated strip.
- **Louvre pavilions** x 826–850 at both ends: 2 stone storeys and an attic under a very high slate roof with chimneys, 38–40 m `[A]`; long wings behind.
- Westward: gate, obelisk on the axis, avenue, great arch.
- South, above the riverside trees: the old station with two clocks and glass vault, x 529–717, y -423 to -342, 35 m `[O]`.

### 1.10 Not found or not modelled

A summer funfair fills the Feuillants esplanade from late June to late August, with a big wheel; a balloon-borne cauldron has flown above the round basin in recent summers `[P]`. Both are temporary and leave the garden's identity unchanged: leave them out. No tree heights or species in the groves; no chair or tub positions; terrace height derived from step counts.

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
| 8 | Lawns, flower beds, box hedges, yew domes | east half, colour | sheet plus instanced tufts |
| 9 | Lamps, benches, bins, kiosks | life at walking height | instanced, from the square where possible |

If the garden is cut in two (`docs/domaines/zones.md`), the natural cut is x ≈ 357 or x ≈ 585: a cross path with the groves closing the view on both sides.
