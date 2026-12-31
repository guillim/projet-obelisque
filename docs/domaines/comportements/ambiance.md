# Ambient crowd: placement, walkers, worlds; pigeons (`shared/ambiance.ts`, `shared/pigeons.ts`, `client/src/densite.ts`, `client/src/pigeons-dessin.ts`, `ecarterFoule` in `client/src/jeu/foule.ts`)

Where the 200 ambient people stand and walk, what reserves ground from them, who leaves at night and at Christmas, and the pigeon flocks. Their bodies: `foule-corps.md`. Distance levels and shadows: `foule-niveaux.md`. Stances, phones, talk: `foule-poses.md`. Reactions of standing people: `concert.md`. How pigeons, scooters and ground wear are drawn: `decor.md`.

## Rules in force

- **The ambient crowd is part of the concert `Crowd` (T39).** Its 200 people are appended (indices from `n0`), drawn by the same instanced crowd meshes (no draw call of their own), and a person acted on becomes a pedestrian through the concert's promotion path (`concert.md`). `stepCrowd` buckets them in 2 m cells. Placement is the same on every phone; clocks and walkers' positions are local.
- **Placement is checked once, at creation:** off the road, 3 m from any lane, clear of statics, props, spawns, concert, truck, work sites. Also reserved: 6 m each side of the start line, 6 m around each zone gate, the night cube plus 2 m, festival pieces plus 0.75 m by day as by night (T114, B232, `cerclesFestival()`: nobody moves on arrival).
- **The square is lived in (T292; `addAmbient`, `VUE0`, `VUE1`, `VUE`, `VUE3`, `SEULS`, `LIEUX`, `TRAJETS`, `TAILLES`, `MARCHEURS`).** 138 stand, 62 walk; one rejection sampling on one exclusion grid, five passes:
  1. **First frame** of start places 0 to 3: teams, groups and lone people given in camera coordinates (`CAM` = 6 m behind the start place), jittered until allowed; the way straight ahead of each start place stays free of standing people (bit 16 of the grid, walkers may cross).
  2. **People alone** (`SEULS`, the first three 6 m from everyone): the phones and selfies of T241 need them.
  3. **Places where people stop** (`LIEUX`, each with its share): fountain rims, obelisk railing, middle of the walking half, way to the obelisk, truck, behind the audience, lamp feet, north kerb, palace pavement, river side. A group is a talking circle, a rank facing the view, or a photo; neighbours 0.6 to 1.1 m apart, groups more than 1.3 m apart.
  4. **Walkers:** hand-placed ones, then alone, two or three abreast on 12 to 45 m of fifteen lines (`TRAJETS`); corridors are exclusive.
  5. **The rest** fills up to 200.
- **Free ways (T433; `DEVANT`).** Nobody stands between the player and the obelisk, the car, the race car or the motorbike at the start. In front of the first car nobody stands for 95 m: the first 45 m are a reserve of the draw, further on a group already drawn is moved sideways whole, so the others' draw does not change. Nobody stops where the late festival pieces rise at night (`tard` circles, bit 16).
- **The seed is chosen, not the bounds moved.** The default seed is 6070 (T433). The draw is a rejection chain: any change of a reserve or a share redraws everyone, and about a dozen crowd tests depend on the draw (ski course and elephant track counts, neighbour reads per step, phone holders, pigeon landing, walkers long enough). After a change to `addAmbient`, search a seed that satisfies them (many seeds in one process) rather than touching the tests' bounds. **Trap:** the reach of a speaker's arm (`t350.test.ts`) fails on about 4 % of talking circles, so on more than half of the draws: test that one first.
- **A festival piece added later does not redraw the day crowd (T64c).** A `Piece` of `shared/festival.ts` may say `tard: n`: its last n circles stay out of the draw grid, and `horsPieces` keeps of each walker's segment the longest stretch 0.75 m clear of them. Someone standing is not moved: if a later piece lands on a standing person, the B232 test of `foule-humeur.test.ts` fails and the piece moves or is reserved in the draw.
- **Walkers (T39; `stepAmbient`).** They follow a pre-checked segment and look 3.2 m ahead along it (same circles as those that push the crowd): sidestep up to 1.8 m at constant total speed (the step cycle always matches the ground covered), absorb a push into their place on the segment instead of sliding back, wait then turn around when there is no way through.
  - Caught up from behind (T114, B109): a walker sidesteps a body coming at up to 2.2 m/s; a body squarely behind does not count as "to one side".
  - A witness's author is passed wider (`Ambient.large`, `actions.md`).
- **Own pace, step and foot (T304; `allure`, `personnages/pas-de-chacun.ts`, `marcheFoule`).** Each walking team has its own speed, 0.9 to 1.5 m/s (30 % under 1.05, 25 % above 1.275, teams 1.35 at most), drawn from its starting point **without touching the placement draw**; a team keeps one speed and stays abreast. A crowd body's step length is that of its legs, so walkers draw a wider build (0.93 to 1.065; 0.96 to 1.04 for the others), teammates never the same one; each has a stride offset (teammates half and a quarter of a cycle apart) and restarts from its own foot after a stop. No rule for the 36 pedestrians' starting foot (tried: it broke footstep sounds and feet on car roofs).
- **Never two full-character slots for ambient people by default:** the cost rule and the 24 places are in `foule-niveaux.md`. The performance guard's last stage thins the ambient crowd to a third, a few people at a time.
- **Night and Christmas (T170; `ecarterFoule`, `surTrajet`).** At the change of world, screen dark, everyone whose place or whole walk (full width of side steps and pushes, 2.5 m each way) crosses the ski course and the range, or the elephants' track, is out for the stay (`crowd.out`) and returns on leaving. Someone of these already out of the crowd (a friend) strolls like a pedestrian until the return and keeps his reserve place. The concert audience is out of the elephants' reach (tested).
- **Elephants and people (23 Dec).** Same rules for me and every pedestrian: a standing person met by an elephant falls away from it, a person on the ground is slid sideways (three circles along the body, `rondSurCorps` in `shared/contacts.ts`), and any two-person gesture ends.
- **Pigeons (T39, T62b; `shared/pigeons.ts`, the client only draws).** `FLOCKS` = 6 flocks (78 birds), local to each phone. They fly off in a staggered burst, with a synthesised wing sound, when the player, another player, a pedestrian or an ambient person comes close, from farther the faster they move (owner, 20 Dec: `FLEE_R` = 4.2 m at a walk, up to 10.2 m at a sprint for the player, `fleeBonus`; `FLEE_P` = 3.5 to 9.5 m for the others), and ahead of any car that would reach them within a second (`CAR_R`, `CAR_T`). They never land within 2 m of someone (`pigeonFree`). `Flock.envols`, `par`, `px`, `py` and `suivre` serve the pigeon lady (`caracteres.md`).
- **How a pigeon moves is drawing only (T1226, `client/src/pigeons-dessin.ts`).** On the ground: short arcs facing the way they walk, pauses, pecks. In flight: each leaves from where its steps left it and lands where they resume; wings flap at 6.5 Hz and glide a little midway. Nothing of it feeds the simulation; `pigeons-dessin.test.ts` and `caracteres-allure-t870.test.ts` bound the jumps.
- **End of a follow (T1226).** A bird already fluttering leaves at once, wings open, from its own height; the others wait their turn on the ground. A flock disturbed again as it lands leaves from where it landed (`parti`), not from its old place beside the player. The upload ranges of the birds are set once and kept (`plage`): emptying the list, as three does after each upload, allocates at the next frame.
- **Figures are comparable only on the same draw:** frame-time and triangle figures taken on views with ambient people before T114, then before T292, then before T433 are not comparable with later ones.

## Limits

- From 2.5 m/s a body straight behind a walker still shoves it (the walker sees 1.5 m behind and not the other's speed); with no room on either side it is shoved too.
- Start places 4 and 5 (multiplayer fifth and sixth) have no hand-placed people. No benches on the square; seated people only on the fountain rims (`vie-zones.md`). No phone or pointing arm inside a group.
- Ambient people never join or dance at the concert (B692, `concert.md`); walkers do not stop to watch a fight.
- A crowd body's planted foot drifts and jitters more away from 1.15 m/s (T304: 0.062 / 0.085 / 0.123 m/s of drift at 0.9 / 1.15 / 1.5 m/s), visible from 16 m.
- T292, T433: frame time not measured, nothing seen on an iPhone.

## Files

- pigeons (T39, moved from `client/src/densite.ts` by T62b with identical behaviour): `pigeons.ts` (flock placement, take-off and landing rules; the client only draws them);
- density (T39): `ambiance.ts` (ambient crowd: placement, walkers' segments and look-ahead steering, step; placement is the same on every phone, clocks and walkers' positions are local); parked cars and scooters are in `world.ts` (`PARKED`, `SCOOTERS`);
- Also named in the rules above: `client/src/personnages/locomotion.ts`, `tools/humans/foule.mjs`.

## Checks

One line per test; what each proves in full: `histoire/ambiance.md`, "Checks".

- vitest `t292.test.ts` (T292, 8 tests on the real crowd: from start places 0 to 3, at least 12, 9, 9, 9 people between 6 and 20 m in the field of the first frame (seen red before the hand-placed groups), two walking teams passing there, nobody standing on the way ahead, at least 22 standing with nobody standing within 2.5 m; 200 people and the same draw twice; over 75 % of standing people linked at 1.2 m) …
- `node test/densite.mjs` (T39 density: game-camera views within the budgets, ambient crowd thinned by the guard, a walker's speed, a walker steering around the standing player, an ambient person punched then returning, pushed aside then returning, a parked car solid on foot, pigeons flying off from the player and from a pedestrian and landing away from people, taking off at 8 m from a runner but not from a walker) …
- `alloc-pigeons` (T1226: the birds' drawing creates no object per frame), `densite-vie`, `pigeons-dessin`, `selfie`, `npc`, `friend`, `crepes`, `concert`.
- `noel-foule.test.ts` in vitest (T170, the real `jeu/noel.ts`, `jeu/elephants.ts` and `jeu/foule.ts` on `monde-factice.ts`: 150 s of Christmas with nobody of the crowd on the rink or in an object while the strollers skate there, someone drawn out of the crowd not coming back onto the rink, the crowd checked through `changerMonde` at each door, the full width of walkers' side steps, everyone back in place in Paris) …
- Also (what each proves: history): `t304.test.ts`.

History, measurements and replaced versions: `histoire/ambiance.md` (search it, do not read it whole).
