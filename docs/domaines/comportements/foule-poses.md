# Crowd poses: stances, stride, attitudes, phones, talk, stopping, leaving the crowd (`client/src/concert.ts`, `personnages/attitudes.ts`, `foule-telephone.ts`, `foule-parole.ts`, `foule-marche.ts`, `personnages/foule.ts`)

What a crowd person's body does, and how a pose carries on when the person changes body (crowd body ↔ full person) or is taken out of the crowd by an action. When the body changes and the levels: `foule-niveaux.md`. The bodies: `foule-corps.md`. Pose layers of full people (`maintiens.ts`, `raccord.ts`, `aplomb.ts`): `docs/domaines/personnages.md`. Who stands where, groups, walkers: `ambiance.md`.

## Rules in force

- **Everything here is a pure function of the rank and the clock, `shared/` untouched:** who holds a phone, who has an attitude, who talks. The simulation and its golden digests do not move, and every phone with the same clock shows the same thing.
- **Stances (T78).** Standing ambient people take one of seven stances (plain, weight on either leg, hand on hip, hand at the pocket, hands behind the back, hands on hips), baked as loops in the crowd's bone texture; walkers keep the plain one. A full person from the crowd stands in the stance of its crowd body (`maintienDe`).
- **A stance carries on across the body change (T120).** `concert.ts` gives the full person the place in the loop that the crowd body plays (`Pose.maintienT`, 0 to 1: `crowd.ph` for a standing ambient person, the 6.5 s waiting loop for a spectator who is not dancing; nothing while walking or dancing); `maintiens.ts` plays the imposed stance there, and the crowd body takes over at the same place. When the stance changes, the loop being left stays where it was for the passage, so hands do not jump. `promote` (`jeu/foule.ts`) hands the stride to the pedestrian place (`people.entree(…, concertView.pas(i))`).
- **Ambient walkers step at their body's length (T120).** The simulation advances every walker's cycle by one common length (`STRIDE`, 1.43 m) but the crowd bodies' legs cover less: `concert.ts` keeps a drawn cycle per walker (`rf`), advanced by the simulated progress times `STRIDE` over the body's own length (`fouleeFoule` in `personnages/foule.ts`, from the build). The simulation is untouched; the full person starts from the drawn cycle and hands its own back. Standing people who step when pushed keep the simulation's cycle.
- **Outlines that read from 14 to 30 m (T262; `personnages/attitudes.ts`).** Four levers:
  1. **Feet apart:** people whose stance is the weight on one leg stand with the spread of their own body (`ecartDe`, `aplomb.ts`: 33 cm between the ankles, 27 for the pack's women), all the time and on both bodies, so no foot ever moves for it.
  2. **Attitudes** (five, `ATTITUDES`: hands on hips, arms off the body, crossed arms, phone at the ear, hand at the chin): time slots of 16 to 30 s per person, 12 % without; taken and left in 0.9 s (`PASSAGE_ATT`). **The elbow stays under the shoulder line and near the body:** on the 110-triangle body a raised upper arm pulled a wing of trunk out with the elbow; the visor hand, hand behind the neck, pointing and calling arms were removed for it. Nobody changes body during a passage (`enPassage`). Beyond 36 m the arms come back down, none from 44 m. Rows per model: `ATT_BOUCLES`.
  3. **Far contrast** in the crowd vertex shader (`CONTRASTE_LOIN`): from 14.5 to 18.5 m, nothing under 14.5 m (the body about to be swapped at 14 m is unchanged): self-shade to the power 3, sky light away from the sun at 40 %, bottoms and shoes darkened; never on skin and hair, nor on walkers (T1232).
  4. **Heights** 0.925 to 1.075, the same number on both bodies and the far silhouette. **The build stays 0.96 to 1.04:** it sets the walkers' step (`foule-foulee.test.ts` fails if widened).
- **The talk goes round (T350; `personnages/foule-parole.ts`).** `A_TALK` (loop 4) given by `shared/ambiance.ts` to one person of a group marks the group as a conversation; `parolesFoule` says who has the floor. Rules and figures: `personnages.md`.
- **Phones and selfies (T241; `personnages/foule-telephone.ts`).** 11 of the 200 people look at a phone; three of them raise the arm for an 8 s selfie every 31 s. All stand alone: nobody standing within 2.5 m, never a walker nor a talker; a selfie only with 0.7 m free around the raised hand.
  - Four baked loops (phone on either leg, selfie held, arm rising; lowering plays the rise backwards) **made with the very functions that pose the full person** (`poserTel`, `poserSelfie`), on the same clock; nobody changes body while the arm rises or lowers.
  - The box shrinks from 24 to 32 m and lives in the crêpe mesh: no added draw call.
- **A walker finishes its step (T220).** `stepAmbient` changes a walker's loop to standing in mid-stride; the crowd body goes to feet together the nearest way (a step under `RECUL` = 0.2 of a cycle is taken back, otherwise finished), settles in 0.3 s and sets off from there, through two baked blends (`POSE_PAS`); a frozen or jumping clock shows the simulated state at once. A person is not swapped within 1 s of stopping or 0.4 s of setting off, up to 3 m farther than usual.
- **Whoever is taken out of a crowd starts from the stance the crowd showed (T241, T242; `concertView.sortir`, one line in `jeu/foule.ts`).** Ambient people and spectators, every stance, talkers, walkers and the three dances, for a hug, punch, kick, takedown or car: the pedestrian place is posed once as the crowd body stood and the gesture starts from there. A phone holder's arm goes into the gesture, the box shrinks in the drawn hand in 0.3 s and comes back only once the person is back in the crowd and out of view.
- **Taken out in the middle of a step (T245; `people.reprend`, called by `sortir`).** When the person holds a detail place, the pedestrian place receives everything the renderer keeps about him from one image to the next (every pose layer's arrays and the core's, copied in place, no allocation). **A new pose layer that keeps state between images must be carried by `reprend`.** Without a detail place there is nothing to carry: the pedestrian place is first posed exactly as a crowd body plays (whole walk whatever the speed, no phone while stepping).

## Limits

- A stance never changes during the session; an ambient walker who stops takes the plain one; someone struck while standing leaves in a pedestrian's own stance and takes his back on return (only stride and loop place are carried).
- A crowd body has no foot lock: its feet slide 29 to 31 cm on average in the 0.5 s of a stop.
- Taken out as a crowd body (T245): first image up to 2.7 cm at the pelvis, 6.9 at a hand, 6.1 at a foot, 8.3 for a phone holder's hand. Without the people pack the fallback body has other bones: 12 to 13 cm even standing.
- Attitudes (T262): looked at on stills and one walking strip, not in motion at 60 fps. The rise on a crowd body is 9 steps in 0.9 s; under 12 m a crowd body shows partly undone arms. Talkers, walkers, phone holders and the audience keep their stances; a standing person who is pushed or watches a fight leaves the wide stance at once on the crowd body (feet 7 cm each). Far silhouettes were fitted on the narrow stances.
- Phones (T241): frame time not measured; nothing seen on an iPhone.

## Files

- `client/src/personnages/attitudes.ts` and `personnages/foule-attitudes.ts` (T262: attitudes of the standing ambient crowd, their baked rows, and who takes which when; layer and limits in `personnages.md`; test `t262.test.ts`) T310: the neighbours' rule and the talkers' wide loop.
- Also named in the rules above: `client/src/personnages/locomotion.ts`.

## Checks

One line per test; what each proves in full: `histoire/foule-poses.md`, "Checks".

- `foule-foulee.test.ts` in vitest (T120, B196): the concert view is built without a page and the real ambient simulation runs 10 s; for the 23 walkers that never stop, metres per drawn cycle equal the body's step length within 1 % (0.01 % measured; 14.8 % with the common length, tried), more than four distinct lengths; the formula is checked against a full person walking on the bench (1.388 m against 1.393) …
- `foule-reprise.test.ts` in vitest (T120, B197, on the pose bench): a talking person entering at two pose-clock instants with the same loop place has the same hands (under 0.1 mm; 7.2 cm apart without the loop place, the control); entering mid-loop equals having been there for 3 s (under 5 mm) …
- `t220-bascule.test.ts` in vitest (T220; concert view without a page, with the people pack, bones read from what is drawn): hands and feet at the swap against ordinary walking frames, standing people, blob shadow length, step length on both sides, walkers that stop, foot slide on the ground while walking and stopping, stride handed back after a stop and a new start … Also: `t220-garde.test.ts`.
- Also (what each proves: history): `t245-corps-foule.test.ts`, `t245-reprise.test.ts`, `t262.test.ts`.

History, measurements and replaced versions: `histoire/foule-poses.md` (search it, do not read it whole).
