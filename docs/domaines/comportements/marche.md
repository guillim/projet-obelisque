# Pedestrians: walking, zones, groups, climbing, never stuck (`shared/peds.ts`, `comportements/groupe.ts`, `grimpe.ts`, `chemin.ts`, `voie.ts`, `shared/maths.ts`)

How the 36 walkers move, stay in their zone, follow a leader and get out of what stops them. Their goals: `buts.md`. What they do to people: `actions.md`. The crêpe queue's own orders: `crepes.md`. The climbing rule itself (`shared/escalade.ts`): `jeu.md`.

## Rules in force

- **Deterministic maths (T85, B150; `shared/maths.ts`).** In all of `shared/`: `import * as det from './maths'` for `sin`, `cos`, `atan`, `atan2`, `exp`, `tan`, `asin`, `hypot`, never `Math.`; no `**` other than `** 2` (no `**=`). V8 and Safari give other last bits per platform, and the pedestrian simulation diverged between machines. `maths.test.ts` fails on it.
- **Golden digests (`GOLD` in `comportements.test.ts`, `TRACES` in `grimpe.test.ts`)** pin the walkers' simulation. A change of steering moves them: record again on purpose, say which seeds moved and why, after checking that removing your change brings the old ones back. They were recorded with the first six character posts (`caracteres.md`).
- **`stepPeds` takes the climbing state as an optional last argument.** Absent: no climbing, no way home, digests unchanged. The game always passes it; a bench that calls `stepPeds` alone does not run the game's orders (T186: the truck bug hid that way).
- **Lying or getting up (T98, B124):** while `tilt > 0` a pedestrian neither steers, walks nor turns, whatever its goal, order or a player nearby.
- **Climbing (T56b, `grimpe.ts`).** Who flees or chases to strike (`grimpant` in `esprit.ts`), and a friend who follows, climbs what stops him. Who walks away calmly, goes to hug or is on an errand walks round.
  - A calm pedestrian outside his zone comes back without climbing onto anything (`Grimpe.calme`): way round first (4 m to the side then 3 m ahead, `contourne`), else steps over something thin (balustrade, Heras, barrier), else looks 12 m to the side; stopped obliquely with no way round, straight for the zone for 3 s.
  - On top he keeps his direction to the edge (another after each second stopped, drops to the nearest free spot after 12 s). Only a friend waiting beside the person followed (1.6 m, same height) stays up.
  - Concert spectators, promoted ones included, and the ambient crowd do not climb. Characters neither.
  - Cost rule: the question is asked only under 60 % of the wanted speed, with 0.5 s of silence after a refusal; `jeu/escalade.ts` `majEntour` once per step.
  - T246: fleeing or following at 3.5 m/s or more, he looks ahead every `GUET` = 8 steps and takes a crossable obstacle in his stride (a chase at 2.6 m/s still stops first).
- **Zone edge (T202, `peds.ts`).** Held at the edge (own zone for a follower, `keep` for a goal) a pedestrian loses the outward part of his velocity: the legs and the goals' 6 s stuck rule read it, so a goal is dropped and a follower stands, turned to his leader, instead of walking on the spot. The wanted speed towards the edge is capped by the distance left (`versBord`, `FREIN` = 6 m/s², under the body's 7): he arrives at rest; sliding along the edge is not slowed; coming back in keeps its speed. The owner judged this braking "perfectly balanced".
- **Back into the zone on foot (T242, `auBord`):** let go inside the 0.5 m margin, he walks in at `RENTRE` = 1.2 m/s, never placed on the edge in one step.
- **Out of another body without a jump (T245, B511; `ECART`, `solidFrom`).** Under a `sep` order (friend, queue) he comes out at 5 cm per step at most, plus his own pace, plus the speed at which the other body comes at him (without that term a runner went through someone waiting). A thrown or lying body does not count.
- **Walkers go round a character** from `AU_LARGE` = 1.4 m, only when under no order (`caracteres.md`).
- **Nobody stays stuck away from home (T145, B319; `chemin.ts`, `surveille` in `grimpe.ts`).** Calm, outside his zone (a follower: away from his leader), not 0.5 m closer for `CALE` = 8 s: breadth-first path on a 0.5 m grid (fixed scenery cached and counted at load, standing furniture added each time, cars ignored), reduced to its corners, followed by `capRetour`. A failed search doubles the wait (16 to 128 s); a goal, being home, the next pause or arrival resets it.
  - **A search's result never depends on the searches before it** (`chemin.test.ts`, 200 searches in both orders). The way home ignores the carriageway on purpose (B360: avoiding it gained nothing and cost 51.6 ms against 13.1 on the slowest step).
  - Inside his own zone (T186): a stroller not closer to his destination for `CALE` takes another (`pietine`); a follower more than `SEPARE` = 3 m from a leader in the same zone is watched like someone away from home.
- **Nobody is sent where he would stay stuck (T242, B433; `voie.ts`).** Before a call to the queue, a goal (look, selfie, crossing, concert) or a stroll, `marcheLibre` walks the way dry with the pushes of scenery and standing furniture (steps of 35 cm, 10 cm against an object; stopped = 3 m walked inside a 0.5 m circle): destination refused, another caller, another goal, up to eight draws for a stroll. No path search, one walk per destination (per group member for the queue). It does not see moving cars or bodies.
- **At night (T178, B340; `barreLaNuit` in `groupe.ts`)** a strolling target inside or straight behind the cube or a festival piece is redrawn (eight times at most); tags `cube` and `festival` only, the list is remade when `STATICS` changes length or last object. A friend whose person is on the cube takes the stair (`parLEscalier`, `ami.ts`). `flane`'s counter belongs to one simulation (B324).
- **Groups (`groupe.ts`).**
  - A leader does not chat on the roadway (T114, B125): a pause longer than `TAKE_RISE` is cut to it there (`quitteChaussee`); a follower on the road whose leader is not aims for the edge of its zone, even if its slot is off the road.
  - A follower's speed is his leader's plus what brings him to his place (`suitMeneur`, T242, T202): no stop-and-go switch; beside a still leader he finishes arriving (12 cm) and does not set off again for less than 35 cm. When the leader turns back the follower keeps the side he is on (`duBonCote`), two followers swap.
  - Not left glued (T1026): leader stopped and the place inside scenery, the other side if free; leader in the zone and the place outside it, he stands behind.
  - Only the crêpe queue takes followers off their zone (`crepes.md`); a leader hit, chasing or following the player does not.
- **Crêpe truck (T186, T202; `sortieCamion` in `shared/camion.ts`, `detour` in `file-crepes.ts`).** A pedestrian on foot stops at the threshold, except the vendor; someone thrown in walks out along the back wall then the door; the player may enter. `detour` takes the corner on the destination's side. While the vendor walks back within `CEDE` = 4 m of the door, whoever is inside waits against the wall opposite the counter, at his own height (argument `attend` of `sortieCamion`).
- `world.ts` keeps street furniture 0.95 m from balustrades (B245); the east metro stairwell was moved 28 cm so a body passes (T186).

## Limits

- A follower still waits at the edge of its zone when its leader is out of it for another reason than the queue (T242). Leader inside the truck, follower at the threshold: he steps aside east of the door (T221, B458, `devantPorte`).
- The dry walk misses cars and bodies: under an order a few stays of more than 5 s against something remain; without an order a stroller or follower is held more than 5 s about once per run (T242). Goals other than strolling walk straight and rely on the stuck rule.
- A walker who gives up the queue gets no way round: another may be caught at the same object.
- Climbing (T56b): going back behind the concert stage is refused (singer on top), he slides round slowly; nobody climbs on purpose to strike someone on a top. Not looked at in the game, no frame time measured.
- The queue serves about 10 % fewer crêpes than before T242 (`crepes.md`).

## Files

- `shared/comportements/chemin.ts` (T145: the way home of a stuck pedestrian).
- `maths.ts` (T85, B150): `sin`, `cos`, `atan`, `atan2`, `exp`, `tan`, `asin`, `hypot` with the same bits on every machine and engine. **Rule for all of `shared/`: import it (`import * as det from './maths'`), never call these on `Math`, and no `**` with another exponent than `** 2`** (not `**=`, no fractional or variable exponent: V8 and JavaScriptCore give other bits for `x ** 3`) (`test/maths.test.ts` fails on it). Why: V8 compiles `Math.sin`, `cos`, `atan2`, `exp` per platform (on arm64 multiply-add is fused, last bit differs) and Safari is free to differ, so the pedestrian simulation diverged between a Mac and Linux. The port is fdlibm in JavaScript and returns what x86-64 V8 returns (the golden hashes recorded on Linux pass unchanged on macOS arm64).
- `groupe.ts` (strolling, walking groups and their chat pauses; T1202: a follower's place is asked to `fixeContre`, `world.ts`, the grid, checked by `t1202-voisins.test.mjs`)
- `grimpe.ts` (T56b: climbing for pedestrians and friends); `voie.ts` (T242: the dry walk before each destination)
- Entry points and places in `shared/`: `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts`, `camion.ts`, `concert.ts` (stage, 150 places, pushing and return).
- Also named in the rules above: `shared/comportements/grimpe.ts`, `shared/comportements/voie.ts`.

## Checks

One line per test; what each proves in full: `histoire/marche.md`, "Checks".

- vitest `t242.test.ts` (T242, 6 s: the dry walk, the queue's call, day and night life on four seeds, a trio in the queue, a leader's half-turn at two and three; last pass: goals taken only where one arrives, the way round the truck for a follower, the 8 s give-up, `GENS_MAX`, the return into the zone on foot; each of these fails when its rule is removed, tried one by one) … Also: `t242-pnj.test.ts`, `jeu/pnj.ts`, `sosies.test.ts`, `t242-sortie.test.ts`.
- vitest `t202.test.ts` (T202: held at a zone's edge, goal dropped, follower standing and leaving again, queue walker giving up and its controls, night call, vendor coming back; second pass: no step loses more speed than the body's own braking on the way to an edge, at four speeds, nor on the way back in; a follower never stops behind a leader at 0.3, 0.5 or 1.3 m/s; two people in the truck).
- vitest `chemin.test.ts` (T145: the reported case and the sixteen corners of the eight pavilions; T186: a stroller and a follower held by the obelisk or two bollards, the east stairwell, searches equal in any order) and `camion-sortie.test.ts` (T186: the real `jeu/pnj.ts` then `stepPeds`, in the order of `jeu/pas.ts`: out of the truck from any place whatever the vendor's, never through him, nobody walks in but him) …
- `grimpe.test.ts` (T56b: who climbs, the Heras line with its controls, the stage, a friend beside me on top, knocked mid-gesture, the remote gesture, three seeds of 5 minutes), `comportements.test.ts` (golden hashes, see `tests/vitest.md`)
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ballon` (a pedestrian flying), `calin`, `t5`, `takedown`, `punch`, `kick`, `t44` (a pedestrian strikes), `voitures` (AI cars stop for people), `ouvertures`, `demarrage`, `multi`.
- Also (what each proves: history): `colle.test.ts`, `t178.test.ts`, `t245-ecart.test.ts`.

History, measurements and replaced versions: `histoire/marche.md` (search it, do not read it whole).
