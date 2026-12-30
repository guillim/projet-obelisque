# Crêpe truck: queue, vendor, serving, the van (`shared/crepes.ts`, `shared/camion.ts`, `comportements/file-crepes.ts`, `file-places.ts`, `client/src/crepes.ts`)

The queue at the truck, who is called, how the vendor serves, the player in the line or in the truck, and the drawn van. Walking, the dry walk and the way out of what stops a walker: `marche.md`. Poses (holding out, taking, eating): `personnages.md`. The van's body file `decor/camion-caisse.ts` is mapped in `decor.md`.

## Rules in force

- **The queue is local to each phone** (crêpes, bite, vendor's gesture: nothing relayed) and deterministic from its seed.
- **Places (T410, B639; `file-places.ts`).** Each person keeps their own gap (1.35 ± 0.15 m centre to centre), side offset (± 0.18 m) and heading (± 0.3 rad), from an integer hash of the queue's seed and their rank: same on every phone, **nothing drawn from `q.r`**. The first stands exactly at the counter. The line curves 0.03 k² (keeps it 3.5 m from the night cube). When someone leaves, those behind move up one after the other (`react`: 0.5 s + 0.55 s per rank + up to 0.3 s); arrived, they stop within 8 cm and do not restart under 20 cm. Followers wait on both sides of their leader's place (0.85 to 1.05 m, slightly behind).
- **A group queues together (T242, B457; `accompagne`).** Followers get an order while their leader is in the line: beside him, then facing the counter. Left behind without coming closer for 8 s, one stops trying for 90 s. At most `GENS_MAX` = 8 people in the line with followers: beyond, no group is called. Only the queue takes followers off their zone.
- **Who is called (T242, B520; `serviAvant`, `sosieGroupe` and `distincts` in `personnages/sosies.ts`).** Someone whose body is already in the line is called only when that person will have been served by the time he arrives (straight line at his pace, `CROISE` = 6 s of overlap) **and** neither hair nor top is alike. The vendor's body, and the player's when he queues or stands within 5 m of the counter, are never doubled. Concert-goers are not called (`versLeConcert`). Before a call the way is walked dry, per group member, with the truck's `detour` read at each step (`marche.md`); at night nobody whose straight way crosses the cube or a festival piece (`barreLaNuit`).
- **On the way to the queue (T202, T242):** not 0.5 m closer to the counter for `BUTE` = 8 s, he gives up (`REJOIN_CD`); stopped for 1.5 s he sidesteps (70° to his left, 3 s, `pasDeCote`). No path search.
- **Passers-by go round the line (T1026):** `PedGo.lien` ties each arrived person to the one ahead and `contourneBlocs` (`peds.ts`) makes a walker slide to the nearer end instead of passing between two tied people (`blocs.test.ts`). An end with less than 1 m free beyond it is not a way round.
- **The player in the line.**
  - Joins by walking to the tail; standing behind their place (up to 2.5 m), those behind wait behind them (`recul`); `ME_LEAVE` = 3.2 m, `DROP` = 5 m.
  - Served within `ME_SERVI` = 2.1 m of the counter (pedestrians: `SERVI` = 1.3 m), hand reaching from there (`preneur`). Farther when due, he is waited for `SERT_ATTENTE` = 4 s, then dropped, and may queue again after `ME_PASSE` = 8 s (T410 follow-up).
  - Walkers go round me (T856d, `contourneMoi`): queued, arrived, under 1.5 m/s, at my place or within `ME_SERVI`, a walker heading at me from under 1.2 m sidesteps. Left alone: queue members and followers, whoever is under another decider's orders, followers of a friend, the vendor, the characters, anyone inside the truck.
- **The vendor.**
  - His serving gesture is read from the queue, not written in it (T125, B38; `serviceTendu`): 1 while the crêpe is held out, from `SERT_AVANT` = 0.7 s before the scheduled time and at most `SERT_ATTENTE` more when the customer is late; 2 for `SERT_APRES` = 0.35 s after; 0 otherwise and whenever he is not serving (knocked down, pushed, out of the truck: the `q.open` line). A pure function: the simulation and its digests do not move.
  - He stops and faces the customer (T125 review, `stepCrepes`): from `SERT_PRET` = 1.2 s before the crêpe is held out to the end of the gesture he no longer strolls and turns at 8/s to the customer's place. This one is in the simulation.
  - The crêpe passes from hand to hand (B313, T173): hands stay 0.77 to 0.91 m apart, so the served customer stands `PRENDRE` = 0.5 s and `crepes.ts` carries the drawn crêpe across, pedestrian or player alike. Group mates get theirs at once.
- **Inside the truck (T186, T202, T240).** A pedestrian on foot stops at the threshold, the vendor excepted; the way out is `sortieCamion` (`shared/camion.ts`: back wall, then the door); while the vendor walks back within `CEDE` = 4 m of the door, whoever is inside waits against the wall opposite the counter. A follower whose leader is inside steps aside east of the door (`devantPorte`, T221, B458).
  - **The player in the way (T240, B493; `jeGene`, `seFraie`, `bouscule` in `jeu/coups.ts`).** Whoever wants out and has not moved 0.3 m for `POUSSE_T` = 3 s within 1.3 m of the player shoves him towards the exit: a 0.9 m stagger with the chest reaction, not a strike (no series, no fall). Then he goes past: until he is out, `PASSE_T` = 6 s at most, contact between the two moves the player only (`sepFromPeople`), and the vendor gives up the north end of his post. Both in the truck, or the player in line with the open door (0.9 m), nothing solid between (`sightBlocked`). Never if the player is numb, down or in a gesture. Two people at the corner: the one farther from the door waits (`laissePasser`).
- **The van (T294; `decor/camion-caisse.ts`, drawn by `crepes.ts`).** An invented forward-control van of the 1950s–60s kind: no brand, no existing body, a fantasy plate « CRÊPES ». **Nothing in `shared/` follows the drawing:** footprint, solids, door, floor, counter, vendor post and queue are those of `shared/camion.ts`; the truck is not climbable.
  - Two detail levels in one geometry: `crepes.ts` only changes the drawn range, far beyond 37 m, near again under 33 m (`NIVEAU`, `niveauLoin`). Budget kept: 2 draw calls, material `vcMetal` and the atlas, no program or texture added, 8 fixed transparent quads.
  - The transparent mesh (lettering, sign, slates, plates, laid shadow, steam, crêpes in hand) follows the camera's opening rule (`userData.devant = true`, T296; rule in `decor.md`), so what is painted on the truck is cut with it.
  - Snow settles on roof, awning, sign and ribs through the existing snow variant.

## Limits

- The queue serves about 10 % fewer crêpes than before T242; a person of the player's body already in the line when the player comes within 5 m stays there. The floor between two bodies is still 0.5 m (T22) while someone walks through or catches up.
- Truck (T240): with two or three people inside a few cases need three to five shoves; three people coming out onto a player beside the door can jam; the walker's legs move on the spot during the 3 s and he has no arm gesture.
- Hand-over: seen on one emulated case; for a player served from 2.1 m the crêpe crosses a longer gap (not looked at).
- Van (T294): no cab interior, no tyre tread; the baked ground shadow is still the 2.75 m box of `decor/sol-texture.ts`; the level change is a swap, not a fade (judged on stills only); draw calls and frame time not measured in a browser; never seen on an iPhone.

## Files

- `comportements/` (T59c, pedestrian behaviours, one file each): `file-places.ts` (T410: where each stands in the crêpe queue, gap, offset, heading), `etat.ts` (goal state, `makeGoals`, the `But` interface), `registre.ts` (the goal registry `BUTS` and `stepGoals`), `traverser.ts` (crossing at the 3 crossings), `regarder.ts` (looking at a monument or the concert), `selfie.ts` (T43, alone or in a group), `trottoir.ts` (back to the pavement, dropping a goal)
- `file-crepes.ts` (the crêpe truck queue)
- `telephone.ts` (T125: when a pedestrian takes a phone out; pure, outside the simulation step); `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts` are entry points keeping their old exports
- `camion.ts` holds the crêpe truck's footprint, vendor post and counter;
- `crepes.ts` (crêpe truck: atlas, transparent mesh of signs, crêpes, phones and steam, detail-level switch of the body `NIVEAU`); the body itself is `decor/camion-caisse.ts` (T294, map in `decor.md`)
- Entry points and places in `shared/`: `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts`, `camion.ts`, `concert.ts` (stage, 150 places, pushing and return).
- Also named in the rules above: `shared/comportements/file-places.ts`.

## Checks

One line per test; what each proves in full: `histoire/crepes.md`, "Checks".

- vitest `t242.test.ts` (T242, 6 s: the dry walk, the queue's call, day and night life on four seeds, a trio in the queue, a leader's half-turn at two and three; last pass: goals taken only where one arrives, the way round the truck for a follower, the 8 s give-up, `GENS_MAX`, the return into the zone on foot; each of these fails when its rule is removed, tried one by one) … Also: `t242-pnj.test.ts`, `jeu/pnj.ts`, `sosies.test.ts`, `t242-sortie.test.ts`.
- vitest `chemin.test.ts` (T145: the reported case and the sixteen corners of the eight pavilions; T186: a stroller and a follower held by the obelisk or two bollards, the east stairwell, searches equal in any order) and `camion-sortie.test.ts` (T186: the real `jeu/pnj.ts` then `stepPeds`, in the order of `jeu/pas.ts`: out of the truck from any place whatever the vendor's, never through him, nobody walks in but him) …
- `file-ecarts.test.ts` (T410, vitest): gaps, side offsets and headings of the standing queue with their groups, same places for the same seed and clear of statics, props and road at their widest, staggered move-up, no one glued to a player standing back.
- `node test/crepes.mjs` (crêpe truck: the queue forms, a pedestrian leaves crêpe in hand, the player queues and is served, the vendor punched over the counter, the vendor hugged stays in the truck, 6 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- vitest `t294.test.ts` (T294, the built truck body read without a browser, both levels: every vertex under the declared height `STATIC_Z.truck` and inside the footprint of `shared/camion.ts` to 3.5 cm, mirrors, worktop and awning apart; nothing under 1.7 m reaches the first customer's body at `COUNTER`; hatch and rear door open, with a control window on solid skin; the vendor's post free) …
- `densite-vie`, `selfie`, `npc`, `friend`, `crepes`, `concert`.
- Also (what each proves: history): `camion-porte.test.ts`, `crepe-remise.test.ts`, `crepes.test.ts`, `file-joueur.test.ts`, `t296.test.ts`.

History, measurements and replaced versions: `histoire/crepes.md` (search it, do not read it whole).
