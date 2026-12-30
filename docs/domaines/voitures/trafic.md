# Cars: AI traffic — lanes, street ends, bridge U-turn, braking for people, taking an AI car (`shared/traffic.ts`, `shared/demi-tour.ts`, `cars-bouts.ts`, lanes of `shared/world.ts`)

The 14 AI cars. Parked cars and spare slots: `docs/domaines/voitures/garees.md`. Their levels of detail: `docs/domaines/voitures/modeles.md`. Their drivers: `docs/domaines/voitures/conducteur.md`. Online (`followAi`, `claimAi`, `vo`): `reseau.md`. The Grand Prix borrows 7 AI slots: `docs/domaines/voitures/bolides.md`.

## Rules in force

- **14 AI cars on the real lanes (T39), kept as is (owner, 23 Dec: "let's try as is"): no car added.** Lane 0 (10 cars): rue Royale, north side, west roadway, avenue; avenue, west roadway, south side, bridge; bridge, along the island, rue Royale. Lane 1 (4 cars): rue Royale down and back (its turn across at avenue height stays). 10/4 shares the traffic loss of T121 equally.
- **AI cars keep to the surveyed carriageways (owner, 16 Dec, T15):** never on the pedestrian east half, which the player may drive on (B18).
- **Through traffic (T121, B17): no U-turn at the street ends.** Each lane stays one closed abscissa (`LANES`, `shared/world.ts`) made of open pieces that end `LANE_END` = 130 m beyond the play area; from the end of one piece the car jumps sideways to the start of the next (`saut`, at most 11 m). Server, protocol and replacements are unchanged: nothing is created, no new message. Cars keep their ordinary speeds out there (a speed-up was tried and removed: it read as racing). Online, `followAi` keeps the corrected abscissa inside [0, L[.
- **Rue Royale end (T194):** the lanes turn at the Saint-Honoré crossing instead of 130 m out (`moteur.md`, Limits; old page/server pairs through `vo`).
- **A jump is the same car:** same generation, so same driver, colour, dents and bat mark; only a replacement comes back clean (`retireAi` then `restoreAi`, damage cleared by `neuve` or `prendDegats`).
- **Street ends are hidden by a shrink (T177, B303; `fonduBout`, `cars-bouts.ts`, `Fleet.fond`):** an AI car shrinks to nothing over the last 14 m before a jump and grows back after it, from its lane abscissa: scale of the instance, of its ground patches and of its lamp halos (which close in and dim by the same factor), no fade, no shader change; at zero it is not drawn. Nothing is scaled nearer than 114.7 m beyond the play area. At the rue Royale corner the shrink is 4 m (`BOUT_COIN`, T194), at x = ±22.5. `jeu/rendu.ts` calls `fleet.fond` in the AI loop (read by `voitures-t177.test.ts`).
- **U-turn on the bridge (T788, B1175; `shared/demi-tour.ts`).** The jump of lane 0 (y ≈ −302) falls in the middle of the bridge, where people walk once the place `bourbon` is open. Gate open (`pontOuvert`), the lane turns there on a half circle of about 5 m radius at 4 m/s; gate closed, it shrinks and jumps as before. `LANES` and `AI_CARS` do not change: the half circle has exactly the length of the street ends it replaces, so every abscissa keeps its meaning between a page and a server, whichever turns. A car changes path (`AiCar.tour`) only more than 20 m from the turn, so opening or closing moves none. The server always turns (it does not know who opened the place).
- **Every reader of a car's path takes `voieDe(c)`, never `LANES[c.lane]`.**
- **On the bridge an AI car cannot be taken** (`surPont`; page and `claimAi`): the place is for walkers.
- **Any car can be taken, AI traffic included (owner, 17 Dec, T21).** An AI car brakes for a person within 1.8 m of its path (`PERSON_CLEAR`; the knock-down of `jeu/pas.ts` reaches 1.79 m from the car's centre: at 1.4 m, until T420, it ran people over; `PERSON_CLEAR_AVANT` keeps the old value) up to 26 m ahead, never runs anyone over on purpose, stays stopped while someone is within 3.4 m (`STAY_R`) then waits 1.2 s; once stopped it can be entered within 3.2 m (`AI_TAKE_R`). No carjacking, no violence; a replacement joins the traffic later (after a wreck: 20 s later, through rue Royale).
- **AI cars use the far model from 45 m (`MID_AI`; shared cars 60 m),** which pays for the two cars added by T39. Levels: `docs/domaines/voitures/modeles.md`.
- **Lifting barriers** open the bridge and the avenue too (same instanced mesh, 6 arms: 1 draw call, 1,056 triangles, drawn from every view); a car under a lowering arm is pushed back at the three openings despite `deloge` (`trafic.test.ts`). The bridge deck (`sud.ts`) is at road height (B302, closed by T146).
- **AI cars never enter the loop.** They mark, smoke and crash like any car (`docs/domaines/voitures/effets.md`, `docs/domaines/voitures/accidents.md`).

## Limits

- T121 cost in traffic (30 simulated minutes): cars inside the play area 10.65 → 8.74; both lanes lose about 23 % of their passes. Less than 10 % cannot be had with 14 cars and ends this far.
- T177: 90 m of lane 0 and 30 m of lane 1 are hidden (cars there are not drawn). Bringing the ends closer: B413. B303 never seen in a browser (no test hook places an AI car at a street end: vitest only).
- T788: page and server not turning alike differ by 2.35 m of abscissa at most; 2.6 % fewer passages on lane 0 over 30 min.
- An AI car hit with the bat still sounds its horn although nobody is drawn in it (`docs/domaines/voitures/conducteur.md`).
- Frame time of T177 not measured; nothing here seen on an iPhone.

## Files

- `cars-bouts.ts` (T177: AI cars shrink out at the far ends of their streets)
- `shared/traffic.ts` (AI cars on the lanes), `demi-tour.ts` (`shared/`, T788: their U-turn on the bridge)
- `jeu/voiture.ts` (entering and leaving); parked cars and lanes are in `shared/world.ts`.

## Checks

One line per test; what each proves in full: `histoire/trafic.md`, "Checks".

- `node test/voitures.mjs` (taking an AI car, replacement, a free car against a post, 9 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `t788-pont.test.ts` in vitest (T788: the U-turn open and closed, 30 minutes, someone in the turn, opening midway, page and server unlike); `t788-niveau.test.ts` (server at level 15: bridge closed, nothing asked).
- `trafic.test.ts` in vitest (T121: jumps far out, no U-turn, lanes 2.5 m apart, a car on its lane touches no static, prop or parked car, 30 simulated minutes with no overlap, no lowered arm hit and no stop over 10 s, a person barring the street as control; since the merge with T117 and T128, turned solids read through `staticGap`, a car under a lowering arm is pushed back at the three openings despite `deloge`) …
- `voitures-t177.test.ts` in vitest (T177: flank normal tilt equal at the near, mid and far levels, 10.3° apart before; nothing of the greenhouse under the deck's crown on the axis at the three levels; the profile table equals `tools/humans/profiles.json` and each profile gets its nearest hair and skin; the race car's bust identical at the near and mid levels, the one-piece program folds and colours it) … Also: `cars.ts`, `jeu/rendu.ts`.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/trafic.md` (search it, do not read it whole).
