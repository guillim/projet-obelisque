# Pedestrians acting on people: provoked attacks, hugs, friend, scuffles, witnesses (`shared/npc.ts`, `friend.ts`, `comportements/esprit.ts`, `riposte.ts`, `riposte-groupe.ts`, `spontane.ts`, `ami.ts`, `rixe.ts`, `temoins.ts`)

When a pedestrian strikes, hugs, follows or steps away. The gestures themselves (reach, timings, falls) and "same rules for everyone": `jeu.md`. Temperaments, memory and group brawls: `memoire.md`.

## Rules in force

- **Provoked only (owner, 17 Dec; T19).** Pedestrians attack a player only when provoked; if the one attacked is in a group, the group may react together (`riposte-groupe.ts`). The only unprovoked attacks are the rare scuffles between passers-by (T401), never on a player.
- **10 s rule (T19):** at least 10 s plus a random 0 to 6 s between two actions of one pedestrian (`NPC_CD`, `NPC_CD_RND`); never two strangers on the same target at once (`attacked`), three at most for a provoked group; a brawl of fighters (T400, `memoire.md`) takes them all.
- **Spontaneous hugs on the player:** allowed but rare (about once per 3 minutes at most; `spontane.ts`). A pedestrian who hugged waits the gesture plus the parting before walking off (`HUG_GESTURE_S + HUG_PART_S`, T76).
- **Spontaneous hugs with spectators (T311; `public-spontane.ts`).** Own rate (`PUBLIC_RATE`, one try per 30 s), between two neighbours of the audience or with a pedestrian or me within 7 m of it, only along a clear way (`voieNette`). The spectator leaves the crowd by the same `promote()` as for my gestures, waits at its place while someone comes (`vise`), then goes back. Three reserve places always stay for the player (`PUBLIC_RESERVE`; two neighbours need five free ones, T341). None while pedestrians are calmed (`npcCalm`; a calmed reserve mind stays calm), none at Christmas, none when the fluidity guard thins pedestrians, never on me online (the others would not see it).
- **Friend (owner, 17 Dec; T22; `ami.ts`).** A pedestrian hugged by a player follows for 2 min (`FRIEND_T`; a new hug restarts it), three friends at most, 1.7 m behind, never pushes, runs up to 10.6 m/s (`FRIEND_TOP`) to keep up with a sprint. He defends only a victim, never someone who struck the attacker in the last 8 s, one friend at most per attacker. Hugging another player makes no friend. He climbs after the person followed (`marche.md`).
- **Lying or getting up (T98, B124):** while `tilt > 0` a pedestrian neither steers, walks nor turns, whatever its goal, friend order or a player nearby (`contacts.test.ts`).
- **Thrown from behind (T130; `coteChute` in `shared/chute.ts`):** a pedestrian thrown within 60° of his heading keeps a heading along the throw, falls forward and walks off from it; otherwise `knockPed` turns him to face the hit. Places on the ground, durations and `down` are the same.
- **Rare scuffles between passers-by (T401; `rixe.ts`, `jeu/rixe.ts`, `jeu/emus.ts`).** Owner: a good idea "mais assez rare dans le jeu".
  - *Who:* one is a pedestrian, the other a pedestrian of another group or a standing ambient person, who leaves the crowd as for any gesture (`promote`, weakest motive, three reserve slots left to the player) and goes home after.
  - *Excluded:* friends, calmed, vendor, crêpe queue (or a leader in it), crêpe in hand, lulled, protected, on a top, on a goal, within 10 s of their last action, within 20 s (`CALME_MS`) of a hug or an emote bubble (`marquer`), on or across the carriageway, within 12 m of the concert audience, Christmas world. Spectators and seated people never take part.
  - *When:* not before 120 s of play, then 120 s plus up to 100 s after the last one; first pair within 7 m of each other, 8 to 45 m from me, within 1.4 rad of my heading, nothing of 1.6 m or more in between, no body between the two; tried once a second, one at a time. Target rate: one every 5 to 8 min (`T401_MESURE=1`).
  - *What:* they walk up (group mates stop and watch), face each other 0.8 s, one to three blows in turns by the common `strike` and `kickBy`, the last floors in 30 % of cases, they part for 3 s; 25 s at most.
  - *Given up without anger* as soon as a body is between them (T422) or after 2.5 s without getting closer (`RIXE_FIGE`). Anything else (blow, hug, takedown, car, friendship, calm, change of world, fluidity guard) ends it at once and the blow in the air does not land.
  - *No amplification:* a scripted blow calls no `onPunched`, no group `rally`, leaves no memory; witnesses and watchers react as for any blow.
  - *Online* (`rixe` message, `reseau.md`): the starter sends the two people, their places and a seed; the others play the same blows with theirs, and skip it when one of them is busy. Old server or page: ignored.
- **Witnesses of a blow (T316; `temoins.ts`, glue `jeu/temoins.ts`: `coupVu`, `temoinsPas`).** Whoever stands within 10 m of a blow or takedown that lands, with nothing fixed of 1.6 m or more in between, keeps away from its author for 60 s: 3 m for one victim, 1.5 m more per different victim in 120 s, 6 m at most. No facing test.
  - Hitting back (or for an ally: same group, friend, same crowd group) is no aggression and makes no witness. The author's friends, whoever comes to hit him back, and the crowd fighters of a group he struck (T315) stay; the victim is not moved.
  - Pedestrians and groups take a walking order (1.5 m/s) after a delay of 0.2 to 0.8 s of their own, inside their zone, then face him; someone he only runs past does not start.
  - The standing crowd steps to an offset from its place (`Crowd.ecart`, back at 0.7 m/s); a target that is taken, on the roadway or behind an obstacle is refused. Ambient walkers pass at 1.7 m instead of 1 m (`Ambient.large`).
  - **Cost (T345):** nothing is computed until someone has struck; the author's part once per step; the crowd reviewed a quarter at a time (decisions every 4 steps, 3 places searched per step at most), so a reaction may come up to about 1 s late. Local to each phone.

## Limits

- Scuffles (T401): with N players each phone runs its own clock (more frequent with more players); two started at the same instant differ; no gesture before the first blow; frame time not measured; never seen on an iPhone or with two real phones.
- Witnesses (T316): reserve passers-by of a zone, seated people and anyone out of the crowd in a reserve slot do not step away (B627); car hits make no witness; never seen on an iPhone.
- Spectators' spontaneous hugs and the crowd's reactions are local to each phone.

## Files

- `shared/comportements/temoins.ts` (T316, witnesses of a blow; glue in `client/src/jeu/temoins.ts`: `coupVu` where a blow lands, `temoinsPas` in `pnj.ts`).
- `shared/comportements/rixe.ts`, `client/src/jeu/rixe.ts` and `client/src/jeu/emus.ts` (T401: the rare scuffles; who was just hugged). Check: `client/test/t401.test.ts`.
- `esprit.ts` (pedestrian mind: modes, chase, decision step), `riposte.ts` (reactions when hit, taken down or hugged), `riposte-groupe.ts` (the group answers with the victim), `spontane.ts` (rare friendly initiatives), `ami.ts` (T22 friend: follows and defends)
- `telephone.ts` (T125: when a pedestrian takes a phone out; pure, outside the simulation step); `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts` are entry points keeping their old exports
- Entry points and places in `shared/`: `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts`, `camion.ts`, `concert.ts` (stage, 150 places, pushing and return).

## Checks

One line per test; what each proves in full: `histoire/actions.md`, "Checks".

- vitest `t401.test.ts` (T401, the real game loop; `T401_MESURE=1` with `--disableConsoleIntercept` plays 240 minutes instead of 24, about 4 min, checks the rate of 5 to 8 min and prints the figures): blows in turns, fall, parting, no chain; every exclusion with its control; one at a time; interrupted by my punch, a hug, a car, Christmas; same blows on another phone, not forced on someone busy there … Also: `relais.test.mjs`.
- vitest `temoins.test.ts` (T316: wall and 10 m, radius by victims, hit back, pedestrians' delay, speed and release at 60 s, a runner through, walls of a zone, roadway and a barrier, thresholds at ±0.2 m, standing crowd and concert without piling or shaking and back home, a walker passing wider, cost per step).
- `node test/npc.mjs` (pedestrians acting on the player and on each other, a hugged pedestrian hugging back, 13 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/ami.mjs` (a hug makes a friend: follows without walking through anyone, defends a victim only and fast, 3 max, car wait, 2 min, 16 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `grimpe.test.ts` (T56b: who climbs, the Heras line with its controls, the stage, a friend beside me on top, knocked mid-gesture, the remote gesture, three seeds of 5 minutes), `comportements.test.ts` (golden hashes, see `tests/vitest.md`)
- `densite-vie`, `selfie`, `npc`, `friend`, `crepes`, `concert`.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ballon` (a pedestrian flying), `calin`, `t5`, `takedown`, `punch`, `kick`, `t44` (a pedestrian strikes), `voitures` (AI cars stop for people), `ouvertures`, `demarrage`, `multi`.

History, measurements and replaced versions: `histoire/actions.md` (search it, do not read it whole).
