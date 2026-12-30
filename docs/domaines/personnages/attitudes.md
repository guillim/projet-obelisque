# Characters: attitudes and talk of the standing crowd (`personnages/attitudes.ts`, `foule-attitudes.ts`, `foule-parole.ts`; filled by `client/src/concert.ts`)

What the standing ambient people do with their arms, feet and head, on their crowd body far away and on their full body up close. Who stands where, groups and loops: `docs/domaines/comportements.md`. Drawing of crowd bodies: `foule.md`. Stances of the player and pedestrians: `debout.md` (their draw, `GESTES` of `maintiens.ts`, is separate and must not be changed from here: `regard.test.ts` and `t241-calin.test.ts` are tuned on it).

## Rules in force

- **One pose function for both bodies** (T262): `poserAttitude` sets both arms by two directions each (table `ATTITUDES`, mirrored by the side of the weight leg) and turns neck and head; the same function bakes the crowd rows and poses the full body, so the swap at 14 m shows the same pose. Computed, no clip.
- **`Pose` fields, filled by `concert.ts` for a full crowd person only:** `attitudeE` (feet apart: `Ctx.large` gets `ecartDe` × the build, constant while the person stands, so a foot never slides), `attitude` (rank × 2 + side), `attitudeW` (wanted arm weight), `attitudeVers` (yaw to the talker), `attitudePas`, `parole`.
- **Weights:** arms follow at `SUIT` (4/s) and are taken back at `COUPE` (6.5/s) by a gesture, hold, climb, fall, balloon, selfie, phone, held thing, bat, concert loop or a walk. **A hug takes the arms back at `SUIT`, not `COUPE`** (T310: undone at 6.5/s under the hug's arms a hand moved up to 11 cm in one image). A fresh pose takes the target at once. Not in `cap.ts`'s lists. Per-person state declared for `people.reprend` (`rendu.md`).
- **Kept up close** (T310): `fonduAttitude(d, a)` undoes only attitudes flagged `loin` (phone at the ear, arms off the body) from 12 to 8.5 m; the others hold to the camera.
- **Shares** (`part`): hips 1, arms off 2, crossed 3, ear 2, chin 2, `dos` 2, `bretelle` 4; `bretelle` (flag `sac`) only for carriers of a backpack or bag (`porte` of `accessoires.ts` on the outfit's seed).
- **Neighbours differ** (T310; `attitudesFoule`, pure): each person removes from its slot every attitude a lower-ranked neighbour within `RAYON` (1.7 m) holds at any time of that slot; decided for the whole slot, so nothing changes while a pose is held; memoised, no allocation per image.
- **Arm directions are in the chest's frame** (T340; `lacetBuste`): the weight stance turns the shoulders about 17° against the pelvis; in the body frame forearms entered the chest. Checked on the skinned mesh of the pack bodies (`t340-surface.test.ts`).
- **Hips rule** (`hanchesEnTrop`, `sansHanches` in `foule-attitudes.ts`): no pair side by side with hands on hips.
- **Hanging arms** (T350; `decollerBras`): 0.1 rad outwards, 0.2 rad of elbow, on the crowd rows and on the crowds' full bodies; whoever leaves the crowd gives them back while `aplomb.ts` takes over.
- **The elbow stays under the shoulder line** (T262's rule: longest trunk or upper-arm edge of the crowd bodies at most 1.5 times the plain stance; a wider set made wings).
- **Talk goes round** (T350; `foule-parole.ts`, `parolesFoule`, pure): from the group's rank, the person's rank and the clock; nothing is written into the simulation, whose loop 4 only says which groups talk. A group's turn ends sit on its own grid; a turn never repeats the same person and needs no history.
  - **Gestures are paths, not loops:** an axis (`EXPLIQUE`, `OUVRE`, `MONTRE`) from 0 (arms hanging) through 1 to 2; the crowd body bakes only the segments (`SEGMENTS`), played forwards and backwards at any speed (`imageParole`, `poserParole`). Every turn starts and ends on the weight stance, so nothing jumps.
  - A speaker leaves his attitude from 0.6 s before his turn to 0.3 s after its start (`bras`); no body swap meanwhile. Interrupted (`dispo`), the arms fall at 4/s and the schedule is taken up again at zero weight.
  - **A place in the loop never jumps under a gesture** (T340): when the simulation moves `crowd.ph`, the layer keeps the old place, lets the arms fall and takes the new place at zero weight.
  - **Who has the floor** (T353): turns go to those still in the crowd; the speaker is chosen the first time the turn is asked for, among those present; nothing resumes in the middle of a turn. A standing person within 0.9 m on one side of a speaker (`gestesGenes`) takes away the gestures on that side; with one on both sides he is not a speaker when two others can be.
- **Heads:** slow wander of two sines (`lacetLent`) and, for listeners, the yaw to the talker (`Pose.attitudeVers`, filled by `concert.ts` from the schedule), followed at `VERS` (2.5 rad/s) up to `VERS_MAX` (0.7 rad); the listener keeps `ECOUTE` (0.6) of its wander, the talker's is `ORATEUR` (1.5) times wider. T340's constant `ECOUTE_D` (nearest talker within 2.6 m) is no longer in the code; also on people who keep a fixed stance (T350). Full body only: the crowd body beyond 14 m does not play it.
- **Swap at 14 m:** between 12 and 13.5 m (`PAROLE_D`) the full body's place joins the middle of the image the crowd body plays.
- **Stopped walkers** play the weight stance of the side they stop on (`MarcheFoule.cote`); on the full body the feet reach their width in the air or by a small step (`Pose.attitudePas`, T272's rule), never through `Ctx.large` alone (they slid 21 to 28 cm). **Calm spectators:** `CALME` in `concert.ts`; they use the ambient crowd's rows and never take the near level.
- **Rows are a budget:** every baked attitude, talk segment or stance adds rows to the crowd bone texture (GPU memory); count them before and after (`comportements.md`, `performance.md`).

## Limits

- Arm poses are directions written by eye (B641); the surface test covers forearms and hands against trunk, head and legs, not one arm against the other nor the upper arm, and counts open clothes as solid (crossed forearms 5.0 cm in h3's open jacket). Hands are not shaped; the strap is rigid (the hand is near the shoulder, not on the drawn strap).
- **At the game camera, 4.5 m from a group, people are 40 to 50 px tall: stances and the speaker's arm barely read; they read within about 4 m.** Beyond 14 m the talk advances by baked steps of up to 10.5 cm of hand.
- Listeners never step nor turn the body (B691); zone passers-by with the talk loop stay frozen beyond 14 m (B690). The laugh is a head tilt and a shake of the chest: faces do not move. Two walkers of one team who stop on the same side take the same stance.
- The neighbours' rule covers attitudes only: two neighbours can both stand plain. A person taken out of the crowd while a crowd body shows an attitude starts from the plain stance (beyond 14 m only). The player, the pedestrians and the concert audience have no attitude.
- Looked at on stills and short strips in software rendering; not at night or Christmas, no swap on screen, no punch against someone in an attitude. Frame time not measured, never on an iPhone.

## Files

- `personnages/attitudes.ts` (T262: the attitudes table, the pose function shared by the crowd rows and the full body, the full body's layer) and `personnages/foule-attitudes.ts` (who takes what and when, pure) T310: flags `sac` and `loin`, `ATT_PARLE`, `lacetLent`, the neighbours' rule in `foule-attitudes.ts`. T340, T350: `GESTES`, `SEGMENTS`, `poserParole`, `imageParole`, `lacetBuste`, `decollerBras` in `attitudes.ts`; `hanchesEnTrop`, `sansHanches` in `foule-attitudes.ts`. T350: `personnages/foule-parole.ts` (who speaks, when, with which gestures, pure).

## Checks

One line per test; what each proves in full: `histoire/attitudes.md`, "Checks".

- `npx vitest run test/t350.test.ts` (T350, no browser; `T350_MESURE=1` prints the figures): on 600 s and every group, one speaker at a time, never twice in a row, 2.5 to 14 s, irregular, groups out of step, everyone of the turn speaks; 168 turns start and end with arms hanging and differ; ten handovers frame by frame at 60 and 120 Hz, clock 2 ms late; share and ankles of the calm spectators …
- `npx vitest run test/t262.test.ts test/t340-surface.test.ts` (T340, no browser; `T262_MESURE=1` and `T340_MESURE=1` print the figures). Third block of `t262.test.ts`, on the same concert view: a hand of a talker goes farther from its shoulder than anyone standing does and travels more than ten times a fixed stance's hand, on both bodies; full-body gesture slower per image than 0.6 of a baked step … Also: `t340-surface.test.ts`.
- `npx vitest run test/t262.test.ts` (T262, no browser, about 10 s with the committed pack; `T262_MESURE=1` prints the figures): the concert view built on the bench, bones read from what is drawn. Close pairs in the same outline under half of what the fixed stances alone give in the same scene (0.066 against 0.207), every attitude seen …

History, measurements and replaced versions: `histoire/attitudes.md` (search it, do not read it whole).
