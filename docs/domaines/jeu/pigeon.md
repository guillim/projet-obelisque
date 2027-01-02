# Game: the pigeon of the rue de Maubeuge (`shared/pigeon.ts`, `jeu/pigeon-vue.ts`)

Asked by the owner on 1 January (T1323): a site cabin beside a tree; inside, one is a pigeon on a branch above the pavement and drops on the heads of passers-by. Cabin, door sequence and way back: `docs/domaines/jeu/nuit.md`, `gp.md`.

## Rules in force

- **Anticipation is the game.** No reticle, no predicted impact: a soft shadow plumb under the pigeon is the only help. Never add one.
- **Frame of the street** (`versRue`): `s` metres from the trunk towards the façade (the branch), `d` metres along the pavement, positive in front of the pigeon, origin at the plane tree `ARBRE` (765.2, 1706.4) of `maubeuge1`. Branch top at 6.1 m, the pigeon moves between `BUTEE` 0.7 and 3.25 m.
- **The dropping:** 0.5 s of squat with the pigeon held still, then real gravity: about 1.5 s from the press to a head. Three shots in the belly, one refilled every 1.7 s. A drop in the air when the 60 s end finishes its fall and counts.
- **Passers-by:** twelve bodies at most, seeded (`tirer`), five lanes, both directions; one enters every 2.5 s, every 1.15 s from the 45th second. Walkers, joggers (always from the front, so that they can be seen coming), people who stop 3 to 6 s, umbrellas. They step round each other.
- **Hit test swept in time** (`passe`): closest approach of the drop and the moving body while the drop crosses the height band, whatever the step. Head 100 walking, 250 running, 50 standing still; shoulder 25; a head already served 10; ground and umbrella 0. Heads in a row multiply by up to 5; the ground or an umbrella resets.
- **Reaction** (`REACTION`): start, hand to the hair, turns to the tree and shakes a fist, walks on; 2.9 s. Comic, no injury, small white and grey splat.
- **The round is local:** no message during play; a finished round's score and input film go to the shared board (T1370, `reseau/classement.md`; `trace/jeux.ts`); the others see my body as for anyone inside a cabin. The record (`obelisque.pigeon`: score, heads, streak, help already read, a round finished) stays on the phone. End of round: the common card (`cartes-resultat.md`).
- **The bodies are lent.** The passers use twelve stroller places from `PREMIERE` 18 (`pigeon-etat.ts`; the strollers belong to the square, out of sight); their looks are put back on the way out. **Never places 3 to 17** (T1331): they are the crêpe seller and the characters (`RANGS`), whom `allures.ts` dresses again at every frame. The phones and crêpes of `crepes.ts` stop before `PREMIERE` during the game (`objetsDe`), otherwise a passer would hold those of the stroller whose body it borrows. The ambient passers of the street near the tree are hidden meanwhile (`cacherPassants`).
- **Built behind the black screen at the door, dropped on the way out:** branch, pigeon, leaves, drops, splats, umbrellas, and the DOM at the first entrance. Outside the game only the cabin exists. Common materials only (`vcSmooth`), no new texture. **No colour per instance** (T1331): on `vcSmooth` it is one more program, which was born at the first umbrella, in the middle of a round (133 programs at the end of the black screen, 134 then). One mesh per umbrella tint, the tint in its vertices, always visible even with no instance so that its buffers leave behind the black screen.
- **The step is led by the passage** (`jeu/passage.ts`), which holds the lock and the shelter: the game never leaves without it, so control always comes back. QUITTER works at any moment; the picture then stays on the last step until black (`figerPigeon`). Arriving on the branch, `finir()` keeps lock and shelter: not one step without them.
- **Camera** (`OEIL`): behind and above the pigeon, pitched about 70° down, one setting for portrait and one for landscape, blended on the screen ratio. The game is the only one that stays playable in portrait (the « turn your phone » panel is hidden during it).
- **Passers keep to the far levels** (`Pose.loin`): with the detailed bodies the view cost 15 to 32 % more than the street on foot; with the far ones it costs less, and they still cast a shadow. Never set `near` on them.
- **Cost** (software rendering, landscape, 6 pairs a view, same street on foot as reference, limit +5 %): −16, −6 and −5 % at the start, the middle and the end of a round; 50 to 53 draw calls, 121,000 to 133,000 triangles. In the street: the cabin, 2 draw calls, 648 triangles. Page 5,278.8 → 5,318.7 kB (gzip 2,640.1 → 2,657.5). Umbrellas: one draw per tint in view, 5 at most; one single draw would need a colour per instance, so one more program (T1360, left as is).
- **Difficulty** (24 seeded rounds, `pigeon.test.ts`): whoever presses when the head is plumb below scores 50 on average (0.6 head of 16 shots); with the right lead give or take 0.28 s, 1,844; with the right lead, 4,117 (11.2 heads). Keep the first under a tenth of the last.
- **No foliage over the aimed pavement:** held upright, no leaf may pass in front of it from any place on the branch (`pigeon-modele.test.ts`).
- **The cabin stands behind the line of kerb bollards:** nearer the gutter, a car hugging the kerb clipped it (`t652-portes`, `t652-rue-vite`, `t654-portes`).
- **On-screen counter:** `restant` never goes under 0 while the last drop falls after the end.
- **Hosted cabin:** a cabin outside the square carries its `hote` in `shared/passage.ts` (place, colour, emergency exit: on the square, never in the place that may be missing); drawing, solid, waiting and map read it. A new one is one more entry of `TOUTES_CABINES`. Solid: `solidesCabine` (a circle; `rue`, street toilets: a box and two round ends). Client only: the server reads the row (`CABINES`) alone.

## Limits

- Solo, first version: no traffic on the pavement from other players.
- Played by a script with real touches in a software browser, portrait and landscape; never by a person, never on an iPhone. Sounds not heard. Frame time not measured with the photo people pack.
- In portrait the street before and after needs the phone in landscape, as everywhere else; only the game itself plays in portrait.
- A passer on the lane next to the trunk walks over the tree grille, close to the bark.

- Emergency exit (−105 ; 20), west pavement of the square, shared with the Grand Prix. Put down there because the street did not come back, one still reads « RUE DE MAUBEUGE » on the card.
- A passer who stops to look at the phone has the gesture, not the phone.

## Files

- `pigeon.ts` (in `shared/`): place, passers, drop, points, round, local record. Pure and seeded.
- `client/src/jeu/`: `pigeon-vue.ts` (screen, camera, step, drawing), `pigeon-etat.ts` (flag read by the crowds), `actions/pigeon.ts` (registration).
- `pigeon-modele.ts`: bird, branch, leaves, drop, splat, umbrella. `audio-pigeon.ts`: coo, squeeze, splat, grumble, made in code.

## Checks

- `pigeon-jeu.test.ts` (whole game without a browser: door, branch, round, QUITTER, way out; no program born in play, lent bodies, lock and shelter, still picture, emergency exit).
- `pigeon.test.ts` (rule, aim, difficulty), `pigeon-lieu.test.ts` (cabin, lanes, languages), `pigeon-modele.test.ts` (faces outward, feet on the bark).
