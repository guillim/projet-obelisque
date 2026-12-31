# Characters: the player's cloth outfit and hair strands (`personnages/tenue-heros.ts`, `tenue-fichier.ts`, `coiffe-heros.ts`, `tools/humans/tenue/`)

T1161, adopted by the owner on 30 Dec on video (« Yes merge it », cost over the limit with six players accepted), pack bodies h1 and f1 only. The painted twin and every other garment: `tenues.md`; the pack: `paquet.md`; delivery of `tex/`: `docs/domaines/textures-hd.md`. Measurements: `PROGRESS.md`, "tenue et cheveux du héros".

## Rules in force

- **What is worn:** a loose off-white sweatshirt that stops at the hip, pushed-up sleeves, ribbed hem, round neckline (under the man's shirt collar, the only collar), straight grey-blue trousers. The player's colour is on the cuffs and the emblem only: no band at the neck.
- **Real geometry, no cloth simulated in play.** One separate mesh per player body, cut and draped offline in six poses (standing, both extremes of the walk and of the run, arms raised for the top or seated for the trousers). The vertex shader blends the six fold sets; weights come from bone directions, once per person on the CPU, left and right sides apart (`poidsTenue`).
- **Inertia** (`INERTIE`, 0.09 s, two passes, `suivrePoids`): folds follow the pose with a delay. Without it they jumped in one frame.
- **The body under the cloth** shrinks near the cloth's edges and, away from them, collapses onto elbow, knee and chest (`rentrer`): its hidden triangles have no surface left to light. A band at the crotch is not collapsed, otherwise a dark slab joins the knees. The cloth is drawn first, front faces only.
- **Who wears it** (`HABIT` in `rendu.ts`): the player the camera follows and the nearest other one within 8 m, lost at 9.5 m. The cloth comes out of the painted body, or goes back in, in 0.5 s; the body collapses only once the cloth is out. The share worn travels as sixteenths above the pattern code in `aShirt.w` (the fraction of that code is the Christmas hat's: never use it). Without a known subject the nearest player stands in for the followed one. Everybody else sees `tenueJoueur`; its trousers are tinted by `JEAN_PEINT` so that both outfits give the same colour on screen.
- **Hair strands:** curved cards planted on the scalp, in the same cut-out list as `duvet`, no draw call, no texture; UVs beyond the atlas mark them. They take their colour at the root, cast no shadow, and are left out of the draw range when no player of that body wears them. Christmas hats cover them. They are off on a body that has a sculpted head (h1, T1230, `tete.md`).
- **Cost is in the pixels**, not in the vertices: look there first. At most two draw calls more, 4,000 triangles per person dressed. Measured against `main` (30 Dec): +2.6 % at the game framing, +5.1 % close, +5.7 and +6.0 % with six players together, just over the 5 % limit.
- **A published file changes name** (`TENUE_VERSION` and `livrer.py`), is declared in `deploy/publication.mjs`, and missing blocks nothing: the painted outfit stays.

## Limits

- Not checked: every frame of a gesture, the change of level at 13 m frame by frame, climbing, scooter with its board, driver in a car, bat in hand, a bag over the top, an iPhone.
- The cloth casts no shadow of its own: the ground shadow is the body's.
- During the half second of the changeover, the sleeves of the other player look patchy when seen enlarged; the folds of the back are softer walking than standing.
- Hair stays cards on a skull, no long moving strands; the front hairline shows separate tufts in close-up (B1590).

## Files

- `client/src/personnages/tenue-fichier.ts` (reads the outfit file, no rendering import), `client/src/personnages/tenue-heros.ts` (mesh, weights, inertia, material, `RENTRER_GLSL`), `client/src/personnages/coiffe-heros.ts` (hair strands).
- `tools/humans/tenue/` (offline cutting, simulation, delivery: `LISEZMOI.md`); `client/test/tenue-commitee.ts` (reads the shipped files).

## Checks

- `npx vitest run test/tenue-heros.test.ts` (no browser; `T1161_MESURE=1` prints the figures): shipped files sound and within the triangle ceiling; a simulated pose keeps its own folds; start, turn, stop, run and U-turn at 120 Hz, no fold moves by itself more than 8 mm in a frame; strands held by the head and drawn only when worn; the nearest player only, taken and lost once when the distance shakes by 0.2 m.
- `test/tenue-poses.test.ts` only writes the poses for the offline tools (`TENUE_POSES=<folder>`). `test/t298-chargement.test.ts`: a missing outfit file holds nothing back.
- Frame time: views `t1161-dos`, `t1161-pres`, `t1161-six` of `ab.mjs`, run with `node --import ./test/avec-paquet.mjs`.
