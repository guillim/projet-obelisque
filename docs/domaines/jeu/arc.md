# Game: climb the Arc de Triomphe, then BASE jump (T1281 to T1284)

Owner, 31 Dec: on foot at the foot of the Arc, climb it as in a climbing video game; at the top a parachute is always there, to be put on after the climb; jump, and **open the parachute as late as possible**. Look and gameplay are left to us. This file is the contract between the four tasks, then the topic's rule file: each task corrects here what it changes.

## The loop

1. **Foot.** On foot, within 2.5 m of an outer face of the Arc (or of a group's pedestal), facing it: the shared use button reads ESCALADER (`ajouterUsageMonter`, no new button). It works from the four sides.
2. **Climb**, 45 to 75 s for a first success, 30 s for a good player.
3. **Top.** Free walk on the terrace. The parachute stand is always there: S'ÉQUIPER (1 s). Stairs (as in the real one) bring back to the foot: DESCENDRE, a short fade. Never trapped up there.
4. **Jump.** Parachute on, within 3 m of an edge: SAUTER, three steps of run-up and the leap.
5. **Fall**, about 4 s. OUVRIR: a big button, and any tap outside the stick opens too (a reaction game). The score is the height at that instant: the lower the better.
6. **Canopy**, steered with the stick, soft landing. **Card**: height in metres to 0.1, medal, record, climb time; REMONTER (fade, back beside the stand; offered once the climb was done in this session) and QUITTER.

## Climb rule

- **Holds, hand over hand.** The stick chooses the next hold in its direction within arm's reach (about 1.5 m); held, the climb flows on. SAUTER throws to a far hold (up to 3.2 m) and opens the shortcuts. Two or three lines per face: a safe one, longer, and a quick one with leaps.
- **Real architecture**, heights in `tools/lieux/commun/arc_etoile.py` (the T683 values win over `docs/details-arc.md`). Great faces: pedestal (rest at 5.9) → sculpted group → plain wall → impost band (rest at 22.25) → bas-relief 25.4 to 29.3 → architrave 33.3 → frieze 34.9 to 37.1 → **cornice, 1.5 m overhang** (hang by the arms, a leap to the lip, pull up; rest at 41, a real ledge) → attic and its shields to 48 → crest, pull up onto the terrace at 49.54. Small faces: courses of the wall instead of the group.
- **Breath gauge**: drains while hanging and at each leap, refills in 2 s on a ledge. Empty: the hands slip. A few crumbling holds (lighter, dust) give way after 1.5 s.
- **A fall costs time, not the climb**: back to the last ledge reached (to the ground from the first stage), on the existing non-graphic fall. Going down by the stick works; LÂCHER is allowed on the first stage.

## Jump rule

- Gravity 9.81 with drag, top speed about 16 m/s: about 4.2 s from 49.54 m. Below 14 m, time stretches for my body only (about 0.6): 0.1 s is then worth 1 m. The stick steers a little.
- **Valid from 4.0 m** (`H_MIN`). Between 4 and 6 m the landing is a roll. Under 4 m or never: « TROP TARD », the card says at what height and why; the canopy wraps the jumper in a ball of cloth that wriggles, then they get up. No blood, no injury.
- Medals: bronze ≤ 20 m, silver ≤ 12, gold ≤ 8, and the top one ≤ 5.
- The flight stays outside the Arc's box and inside the place; the landing is on a free, walkable spot.
- Record in the device: `obelisque.arc.1` (lowest valid height, best climb time), bounds checked when read. No world board yet (B1673).

## Interface

`shared/arc.ts` (T1281), pure, deterministic, fixed substeps, no allocation per step:

- `ARC` (centre, half sides, heights), `FACES`, `VOIES` (holds: `s` along the face, `z`, `d` out of the wall, kind `main`, `rebord`, `friable`), `voieSous(x, y, h)`: the line under the player or -1.
- `Grimpeur`: `voie`, current and next hold, `k` (0 to 1 of the move), `geste` (`tient`, `main`, `saut`, `retablit`, `repos`, `glisse`), `souffle` 0 to 1, last ledge, clock, `evts`. `stepGrimpe(g, { x, y, saut }, dt)`; `ouGrimpe(g, k, out)`: body position, heading, height, both hands and both feet in game coordinates.
- `Saut`: `etape` (`elan`, `chute`, `ouvre`, `voile`, `roule`, `boule`, `fini`), position, speed, heading, `ouvert` (height at opening, -1 before), `evts`. `stepSaut(s, { x, y, ouvrir }, dt)`; `noterSaut(s, out)`.
- `surTerrasse(x, y)`, walkable rectangle and obstacles of the terrace, place of the stand (`SAC`) and of the stairs (`ESCALIER`), on the north-south axis. T1283 draws them exactly there.

**Positions of the terrace (game coordinates, m; in `shared/arc.ts`, first commit of T1281).** `TERRASSE`: walkable rectangle centred on `ARC` (-2124.7 ; -3.5), half sides 10.605 (x) and 21.91 (y), at 49.54. `SAC`: stand at (-2124.7 ; 2.5), 1.2 × 0.8 m, 1.5 high. `ESCALIER`: stair hut at (-2124.7 ; -15.5), 3 × 4 m, 2.4 high, door to the north. Nothing else over 0.3 m (parapet included: the run-up crosses the edge on any side) unless it is added to `OBSTACLES`.

**Holes to close (T1283), measured on pack `etoile` v12:** the mesh has no upward face on the ledges where the climber stands and looks down, so one sees through the stone from above: tops of the four pedestals (5.9), of the impost (22.25, 0.42 deep), of the architrave (34.9), of the cornice (40.75 to 41, from +1.25 back to -0.35) and of the crown moulding (49.0, +0.25 to -0.45).

Drawing (T1282) reads plain numbers, never the rule: the climber's pose from hands, feet, gesture and progress; the fall and the canopy from step, speed and time. T1284 fills them.

**Seen by the others:** height rides on `fy`; the server clamps it to `H_PIEDS_MAX`, so it lets 52 m through on the Arc's footprint plus 60 m around it only (T1281). One optional field carries the step (climb, terrace, fall, canopy) so that the others see the pose; an older page or server shows a walker, never an error.

## Tasks

| Task | What | Files |
|---|---|---|
| T1281 | the rule, its robots, the server's height | `shared/`, `server/` |
| T1282 | poses, parachute, holds, sounds | `personnages/`, one drawing file in `jeu/`, one `audio-` file |
| T1283 | the terrace and Paris seen from 50 m | `tools/lieux/`, pack `etoile`, `zones/` |
| T1284 | steps, buttons, cameras, gauge, altimeter, card, texts; whole loop played once | `client/src/jeu/` |

## Budgets

- On the ground nothing changes: what belongs to the climb and the top is created at load, hidden, and shown only near or above. No full-screen pass, no new light.
- At the top: at most 60,000 triangles and 150 draw calls in the worst direction, the city beyond included; at most 1 extra texture of 512.
- Cost on the wall: at most 4 extra calls.
