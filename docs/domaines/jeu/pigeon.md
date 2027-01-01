# Game: the pigeon of the rue de Maubeuge (`shared/pigeon.ts`, `jeu/pigeon-vue.ts`)

Asked by the owner on 1 January (T1315): a site cabin beside a tree; inside, one is a pigeon on a branch above the pavement and drops on the heads of passers-by. Cabin, door sequence and way back: `docs/domaines/jeu/nuit.md`, `gp.md`.

## Rules in force

- **Anticipation is the game.** No reticle, no predicted impact: a soft shadow plumb under the pigeon is the only help. Never add one.
- **Frame of the street** (`versRue`): `s` metres from the trunk towards the façade (the branch), `d` metres along the pavement, positive in front of the pigeon, origin at the plane tree `ARBRE` (765.2, 1706.4) of `maubeuge1`. Branch top at 6.1 m, the pigeon moves between `BUTEE` 0.7 and 3.25 m.
- **The dropping:** 0.5 s of squat with the pigeon held still, then real gravity: about 1.5 s from the press to a head. Three shots in the belly, one refilled every 1.7 s. A drop in the air when the 60 s end finishes its fall and counts.
- **Passers-by:** twelve bodies at most, seeded (`tirer`), five lanes, both directions; one enters every 2.5 s, every 1.15 s from the 45th second. Walkers, joggers (always from the front, so that they can be seen coming), people who stop 3 to 6 s, umbrellas. They step round each other.
- **Hit test swept in time** (`passe`): closest approach of the drop and the moving body while the drop crosses the height band, whatever the step. Head 100 walking, 250 running, 50 standing still; shoulder 25; a head already served 10; ground and umbrella 0. Heads in a row multiply by up to 5; the ground or an umbrella resets.
- **Reaction** (`REACTION`): start, hand to the hair, turns to the tree and shakes a fist, walks on; 2.9 s. Comic, no injury, small white and grey splat.
- **Everything is local:** no message, no leaderboard; the others see my body as for anyone inside a cabin. The record (`obelisque.pigeon`: score, heads, streak, help already read) stays on the phone.
- **The bodies are lent.** The passers use the first twelve stroller places (`EMPRUNTES`, `pigeon-etat.ts`; the strollers belong to the square, out of sight); their looks are put back on the way out. The ambient passers of the street near the tree are hidden meanwhile (`cacherPassants`).
- **Built behind the black screen at the door, dropped on the way out:** branch, pigeon, leaves, drops, splats, umbrellas, and the DOM at the first entrance. Outside the game only the cabin exists. Common materials only (`vcSmooth`): no new program or texture.
- **The step is led by the passage** (`jeu/passage.ts`), which holds the lock and the shelter: the game never leaves without it, so control always comes back. QUITTER works at any moment.
- **Camera** (`OEIL`): behind and above the pigeon, pitched about 70° down, one setting for portrait and one for landscape, blended on the screen ratio. The game is the only one that stays playable in portrait (the « turn your phone » panel is hidden during it).
- **Hosted cabin:** a cabin outside the square carries its `hote` in `shared/passage.ts` (place, colour, emergency exit); drawing, solid, waiting and map read it. A new one is one more entry of `TOUTES_CABINES`.

## Limits

- Solo, first version: no leaderboard, no traffic on the pavement from other players.
- Coming back takes the same black screen as the other cabins.

## Files

- `shared/pigeon.ts`: place, passers, drop, points, round, local record. Pure and seeded; names of the twelve bodies are not in it.
- `client/src/jeu/`: `pigeon-vue.ts` (screen, camera, step, drawing), `pigeon-etat.ts` (flag read by the crowds), `actions/pigeon.ts` (registration).
- `client/src/pigeon-modele.ts`: bird, branch, leaves, drop, splat, umbrella. `client/src/audio-pigeon.ts`: coo, squeeze, splat, grumble, made in code.

## Checks

- `pigeon.test.ts` (rule, aim, difficulty), `pigeon-lieu.test.ts` (cabin, lanes, languages), `pigeon-modele.test.ts` (faces outward, feet on the bark).
