# Pedestrians: goals, selfies, phone in hand (`shared/but.ts`, `comportements/registre.ts`, `etat.ts`, `traverser.ts`, `regarder.ts`, `selfie.ts`, `trottoir.ts`, `telephone.ts`)

What a lone walker or a group leader decides to do between two strolls. How he walks there and gets unstuck: `marche.md`. The goal of joining the concert audience: `concert.md`. The poses (phone, selfie, huddle): `personnages.md`.

## Rules in force

- **What the goals are (T51).** The 36 walkers have goals, local to each phone: cross at the 3 crossings that join two walking zones once no car is on or near the line (wait at the kerb, hurry, stop in front of any car); go and face a monument, the concert or the river for a while; take a selfie (T43: lone pedestrians and group leaders, back to a monument, the stage or the truck, mates huddle in); join the concert audience (T311, `concert.md`). A hit, hug, fall, push or being taken elsewhere drops the goal. Pedestrians collide with every car, stopped or moving (`stepPeds` gets the car states).
- **Adding a goal (T59c).** One file in `shared/comportements/` exporting a `But` (id, `quand(u)` share of the common draw, `aLaPlace` or `groupe` conditions, start, wait and walk phases), plus one line in `BUTS` (`registre.ts`) **before `REGARDER`, which takes every remaining draw**. A goal with its own per-pedestrian state adds its fields to `Goals` and `makeGoals` (`etat.ts`); a goal id the client reads gets one re-export line in `but.ts`.
- **The order of `BUTS` and the common draw are part of the simulation:** changing either moves the golden digests of `comportements.test.ts` (and the traces of `grimpe.test.ts`), to record again on purpose. A new goal that must not move them draws from a stream of its own (as `Goals.rc` for the concert goal) and a leader tries it with `groupe.p` = 1.
- **Before starting, the way is walked dry** (`marcheLibre`, `voie.ts`, T242, B433): a destination where he would stay stuck is refused and another goal is drawn (`marche.md`). A goal held at the zone's edge is dropped by the 6 s stuck rule (T202).
- **Phone in hand is not a goal (T125, B4; `telephone.ts`).** Who takes a phone out and when is a pure function of the pedestrian's rank and the clock (`telCreneau`, `telPose`, `telVu`): cases of 26 s shifted per person, 30 % of them hold one slot of 9 to 19 s starting 1 to 5 s in, integer hashes only. **Nothing is written in the simulation** (no draw, no state): `BUTS` and the digests are untouched and a goal, walk or wait goes on underneath. The client alone decides whether the body is free (`telPed` in `client/src/jeu/telephone.ts`: not the vendor, not someone out of a crowd, no gesture, talk, selfie, huddle, crêpe, fall, stagger, lull, balloon, climb, anger or hug). Local to each phone.
- **The river side (T129, B120; `QUAI` in `regarder.ts`).** A selfie is only offered in place of a possible look, so the river is a sight: six centres 12 m beyond the south limit of the map (x = ±44, ±66, ±88, clear of the bridge), with a radius that keeps the pedestrian on the pavement, 2 to 6.5 m from the map limit when he looks and 2 to 5.5 m when he poses, inside his zone and clear of fixed objects. No new goal or state: the two existing goals read these places after their own lists.
  - **It is not a spot on the quay:** the drawn parapet is at y = −182.1 (`decor/sud.ts`), so people stop 12 to 16.5 m from it. A real quay spot needs a walking zone on the promenade (B323).
  - No crossing leads there: only ranks 15 (east of the bridge) and 24 (west, one line in `makePeds`) use it; the island keeps ranks 0, 1, 2 and 16. Every other pedestrian is created as before.
- **Talking in a group (T73):** members of a walking group that stops to chat talk in turn with their hands, a new speaker every 4.2 s; render only (`jeu/rendu.ts`), nothing in the simulation.
- **Nobody sits on the square proper:** it holds no bench (T16 removed the invented ones, the real square has none). Seated people exist on the fountain rims and in the zones (`vie-zones.md`).

## Limits

- The river places were not looked at in the game (T129). No ambient-crowd selfie as a goal: the crowd's phones and selfies are a drawing rule (`foule-poses.md`).
- Goals other than strolling walk straight at their target and rely on the dry walk and the stuck rule: no path search (`marche.md`).
- Goals are local to each phone: two players do not see the same pedestrian doing the same thing unless the protocol carries it (`reseau.md`).

## Files

- `comportements/` (T59c, pedestrian behaviours, one file each): `file-places.ts` (T410: where each stands in the crêpe queue, gap, offset, heading), `etat.ts` (goal state, `makeGoals`, the `But` interface), `registre.ts` (the goal registry `BUTS` and `stepGoals`), `traverser.ts` (crossing at the 3 crossings), `regarder.ts` (looking at a monument or the concert), `selfie.ts` (T43, alone or in a group), `trottoir.ts` (back to the pavement, dropping a goal)
- `telephone.ts` (T125: when a pedestrian takes a phone out; pure, outside the simulation step); `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts` are entry points keeping their old exports
- Entry points and places in `shared/`: `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts`, `camion.ts`, `concert.ts` (stage, 150 places, pushing and return).
- Also named in the rules above: `shared/comportements/etat.ts`, `shared/comportements/regarder.ts`, `shared/comportements/telephone.ts`.

## Checks

One line per test; what each proves in full: `histoire/buts.md`, "Checks".

- Also: `but` (goals), `t43` (selfies), and
- `grimpe.test.ts` (T56b: who climbs, the Heras line with its controls, the stage, a friend beside me on top, knocked mid-gesture, the remote gesture, three seeds of 5 minutes), `comportements.test.ts` (golden hashes, see `tests/vitest.md`)
- `densite-vie`, `selfie`, `npc`, `friend`, `crepes`, `concert`.
- `but.test.ts` (T129): over 1,500 s pedestrians 15 and 24 each pose arm raised south of y = −160 for more than 5 s in all, one on each side of the bridge, inside a walking zone, 2 to 6.5 m from the map limit, heading turned away from the river, never on the road; someone waits there looking at the river; with the river places emptied nobody poses there.
- Also (what each proves: history): `client/test/comportements.test.ts`.

History, measurements and replaced versions: `histoire/buts.md` (search it, do not read it whole).
