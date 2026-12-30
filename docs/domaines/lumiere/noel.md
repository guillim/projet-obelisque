# Light: the Christmas evening — far city, snow, windows, ice (`decor/hiver-loin.ts`, `neige.ts`, `decor/ciel-nuit.ts`, `decor/fenetres-nuit.ts`, `decor/sol-nuit.ts`, `personnages/lampes.ts`)

What the Christmas world changes in the light. It is built on the festival night's machinery: read `nuit.md` (world switch, night stone, windows, skies) and `nuit-sol.md` (ground strip, beams) for anything shared. The game of that world (skates, sleigh, biathlon): `docs/domaines/jeu/noel.md`. Snow on scenery: `docs/domaines/decor/mondes.md`.

## Rules in force

- **Christmas is told from day and festival by the exposure (0.74) and by `#ifdef NEIGE`:** whatever is special to snow and ice lives inside `#ifdef NEIGE`, so nothing changes by day and no program is added in play. It keeps `TONS.froid` / `chaud` (a share of them), the old smoothstep fog and the old ground lifts (`jour.md`, `ciel.md`, `ombres.md`): tuning the day must not move it (`t1090.test.ts`).
- **`LUMIERE_NOEL` (`decor/hiver-loin.ts`) is the single source of the moon and sky that light the palaces and of what is baked for the far city;** `NOEL` spreads it.
- **The whole city in the Christmas evening: bake again, no shader (T435, closes B755 and the Christmas part of B542; `cuireHiver`).** The far city, the rue Royale roofs and the garden gate carry the day's sun baked in vertex colours on unlit materials. In the dark of the passage `cuireHiver` gives each far mesh a second colour attribute, built at the first visit: the vertex's own colour (`Maille.m`, kept without the sun) times `LUMIERE_NOEL`. `HIVER.pierre` takes walls from blond to blue-grey, a little darker than the palaces so they step back; what looks up is snow. The temple keeps `TEMPLE_NOEL`, foliage and ground keep `NOEL.lointain`, `MUR_LOIN` stays neutral. Day and festival colours come back to the bit in the same buffer.
- **Trap: `lointainNuit` tells the festival temple from the Christmas one by the presence of `mur`: do not add `mur` to `NOEL.lointain`.**
- **Thin snow is repainted on the city's texture (`peindreHiver`):** flat roofs, ridges, gutters, dormer hats, cornice, balconies, sills; same texture and mipmaps, so it fades with distance and cannot shimmer more than the façade. Day and festival repaint the day's picture exactly.
- **Same treatment for** work sites, barriers and garden gate (`cuireHiverChantier`), the rue Royale walls (4th argument of `renvoyer`, read at Christmas only) and the palaces' roof front (slate half under snow).
- **Windows.** Palaces: the festival's bays with `FEN_NOEL`, weaker and more orange because the exposure is higher. Far blocks and rue Royale: `fenetresLoin` with `FENETRES_NOEL` (15 % at most, a cap of 640, fading over 450 m so they add less flicker than at the festival), a soft spill under half of the windows within 220 m, a third of the rue Royale arches as open shops with their light on the snow, a halo on the stone round the lantern of each palace arch. **All appended to `noel-lueurs`: no draw call.**
- **Lit doors of the palaces (T1021; `decor/portes.ts`, `portesAllumees`, `PORTES_FORCE`, 0 by day):** the arcade material adds the doors' own colour on the warm pixels of the door band only, no texture read, no program. The obelisk shares that program (`CLE_ARCADES`) and takes the same line with a zero of its own: **any new user of this key must call `portesAllumees` too.**
- **Ice and snow, two exceptions (T1021; `neige.ts`, `decor/mobilier-pres.ts`):** the ice hides the chequered start line (`GIVRE_DEPART`); snow fades out down the metro stairs (`NEIGE_TREMIE`).
- **Christmas ice reflects (T430, B750; `solDeNuit( 'nuit' | 'noel' | null )` in `decor/sol-nuit.ts`):** the same strip as the festival's carries the lamps, the fir at three heights and the chalets (`lampesDeGlace`), and the headlamps; the ice takes the reflections, the snow (`gNe`) 6 % of them, both take the beam. No light map there (`x` = 0): the snow keeps its additive glows. `pharesDeNuit` is on in both worlds: one more draw call at Christmas when a car is lit.
- **The Christmas sky** comes from the same generator as the festival's, `peindreCiel( CIEL_NOEL )` (T430, `decor/ciel-nuit.ts`; rules in `nuit.md`).
- **People (T398; `lampesNoel`, `GENS_NEIGE`):** lamps and headlamps light them (force 5, under `FETE_DES`), their ambient is the hemisphere times `GENS_NEIGE` (`gens.md`). Trees: frost and vault (`arbres.md`). Tuileries wall keeps 40 % of its sun shadows, marble a quarter (`pierre.md`). Coins glow at 1 (`NOEL.piece`). Car paint: its line in `VERNIS` (`reflets.md`).
- **Nothing is built by day and nothing allocated per frame** (`alloc-noel.test.ts`: under one object per frame; `noel.mjs`: no new shader program).

## Limits

- Blind gables are one flat tone, as by day; chimney pots keep red sides; rue Royale's side arches have no lit lantern.
- `ECRAN` at Christmas is whatever the world sets (seen lit on one capture).
- Phone and frame time not verified; `noel.mjs` is a browser step (owner's yes).

## Files

- `decor/fenetres-nuit.ts` (T255: lit windows; table `FENETRES`, attribute `aFen` with `poserFen` and `poserFenPavillon`, hook `fenetreShader`, uniforms `FEN` and `fenetresDeNuit`, mask `lueurMasque`, distance gain `FEN_LOIN`, far windows `fenetresLoin` and `LOIN`), `decor/lampes-pierre.ts` (T255: lamp light on stone; `LAMPE_PIERRE`, `lueurPierre`, `decalquesLampes`).
- `decor/hiver-loin.ts` (T435: `LUMIERE_NOEL`, `HIVER`; Christmas colours of the far city `cuireHiver` and of the work sites and gate `cuireHiverChantier`; snow on the city texture `peindreHiver`).
- `decor/ciel-nuit.ts` (T430: the festival and Christmas skies: `CIEL_NUIT`, `CIEL_NOEL`, `LUNE`, `peindreCiel`)
- `temporaire.ts` (`cuireHiverChantier`: work sites and barriers baked for Christmas), `decor/portes.ts` (T1021: lit doors), `neige.ts` (`GIVRE_DEPART`, `NEIGE_TREMIE`).

## Checks

One line per test; what each proves in full: `histoire/noel.md`, "Checks".

- `t435.test.ts` in vitest (T435, the real far city, work sites and gate through the real world switch: façades, roofs and gables blue at Christmas, everything that looks up at the snow's value, day and festival colours back to the bit in the same buffer; the texture is the day's plus the snow; lit windows a warm minority under the cap, fewer than at the festival; one lantern per palace arch) …
- `npx vitest run test/t430.test.ts` (T430, no browser): both skies read back as sent to the graphics card: stars one or two texels wide, most faint, rare near the horizon, warm and cold ones, no flat run in the dark, no seam; the beam's pool, edge, cut and right side; a car ahead cuts it; the ice's strokes; both faces of the banner
- `alloc-noel.test.ts` in vitest (T170: same gauge, `jauge-alloc.ts`, on the Christmas world: scenery, animals, equipment, game step, sleigh ride; under one object per frame)
- `node test/noel.mjs` (Christmas world: nothing built by day, passage through the snowflake cabin, no new shader program, skates, skaters, cars held by the ice, snowmobile, shooting practice at the stadium, animals of the rink, a ride in the sleigh, cost, clean return; pictures `qa/noel-*.jpg`), `patinoire.test.ts` in vitest (animals and sleigh ride without a browser) and `noel.test.ts` in vitest (rules)
- `t398.test.ts`, `t1021.test.ts` in vitest: found by task number in `client/test/` on 30 Dec (T1131); the old document did not describe them, read the test's header.

History, measurements and replaced versions: `histoire/noel.md` (search it, do not read it whole).
