# Characters: falls, lying and getting up (`personnages/chute.ts`, `ventre.ts`; clips from `tools/anim/chute.py`)

How a thrown body is drawn. Which side it falls and when it gets up is the rule of `shared/chute.ts` (`docs/domaines/jeu.md`): the same for the player, relayed players and pedestrians. Strikes on someone on the ground: `contacts.md` (`sol.ts`). Layer contract: `rendu.md`.

## Rules in force

- **One heading for drawing, collisions and gestures** (T130, B72). The side is decided once in `shared/chute.ts` (`coteChute`, `Ped.av`) and carried by the simulated heading itself: thrown from behind (within 60° of where the body faces), the body keeps its back to the hit. `Pose.avant` only picks the clips. Flipping the drawing while the simulation faced the hit was dropped at the review (a relayed player fell the wrong way).
- **The drawn body starts from the heading on screen and joins the simulated one at `TOUR`** (10 rad/s), forward and backward falls alike (T171, B332; step `CAP`): no step at the first image, no pivot at the get-up. Once laid down (after `POSE`), a second hit turns it at `TOUR_SOL` (1 rad/s) only: for up to about 3 s the drawn body is off its simulated capsule. The simulation is unchanged.
- **Forward clips are written by key poses** (`tools/anim/chute.py`, `Body` of `prise.py`): `chute_av` (played at speed 1) and `releve_av` (driven by `tilt` like `releve`); knees stay where they land until the end of the get-up, hands while they carry. `gestes.ts` skips `ACT_FALL` on a forward fall; `sol.ts` arches the back instead of lifting the bust.
- **A relayed player's side** is read by `coteVu` (`shared/chute.ts`) from the first tilted image: the rise of `tilt` during the image says what share of the movement comes after the hit; the walk from before the hit is taken out and the rest is judged like `coteChute`. The layer accepts a change of side during the first `COTE_T` (0.15 s) of a fall.
- **Knocked again while getting up:** the get-up is played backwards from where it was, at `RETOUR` (1.8 per second); the fall clip never restarts from its standing image.
- **First seen already on the ground** (T220, B403): a first pose with `tilt` full is laid down in that frame, with the simulated heading at once; first posed while getting up, it is at that point of the get-up; first posed standing, nothing is left of an interrupted get-up.
- **Relaxed prone pose** (T171, B326; `ventre.ts`, a helper of `chute.ts`, not a layer; one step at `ORDRE.APPUI + 1`): computed on the drawn body, nothing baked. Per model, measured once at load (`preparer`: the ten profiles when the renderer is built, a pack model when it arrives), a few front-most vertices per bone; **no body mesh is read during a fall.** The belly gives the ground level; chest, head, thighs, shins and feet are turned until they touch it (vertices nearer than 8 cm from the pivot do not count); hands laid by their own lowest vertex.
  - Weight: starts `POSE` (0.74 s) after the fall begins, rises at `MOU`, leaves at `RAMASSE` through a smooth step, so the hands are back where the clip pushes on them when the get-up starts. The prone get-up waits `ATTENTE` and catches up before `RATTRAPE`, so the steps at the end keep their pace (a uniform delay failed the foot bounds).
  - During a strike received on the ground the trunk and neck angles are held.
  - **Mirror:** `miroirVentre(cle)` and `etaleVentre(cle)` draw from `Pose.cle` (network id of a player, else the render slot) with `alea` of `maintiens.ts`; mirrored clips from `miroir` (`squelette.ts`).
- The fist stays open on the ground (`contacts.md`); the standing stance, braking and gaze are off while `tilt` is set.

## Limits

- Forward fall: looked at in emulation only. Lying, the head bone is up to 4 cm past the end of the simulated capsule (the skull further, not measured on the mesh), as in the backward fall. A fall on the spot and a player first seen already down are drawn backward. A relayed player who changes speed within the last snapshot interval before the hit, or late snapshots, can give the wrong side for that interval. A punch almost never gives a forward fall: the first two punches turn the target to face the attacker (B327). Hands slide up to 3.3 cm on pack bodies while they carry, the planted knee up to 4.6 cm (clip written on profile 0).
- Prone pose: the ground level comes from the belly alone, so across a kerb the chest and head sink a little into the higher side. Grounding reads about 60 vertices per segment, not the skinned mesh: a vertex can be about 2 cm under the ground. The hand keeps its baked half-open shape and rests on its edge; legs are the clip's, the same for everyone apart from the mirror (B402). Cloth, hair cards, a bag or a hat are not avoided.
- A back fall after a side hit turns up to 120° in 0.21 s while the feet are still near the ground: not looked at close. The bound on a relayed backward fall's heading was not measured on a relayed stream.
- Not looked at: the settling in motion, a relayed player in the game, night. No rendering test run (`anim`, `punch`, `kick`, `ausol`, `casse`, `t5`, `npc`). Never on an iPhone.

## Files

- `personnages/` (T59b):
  - `chute.ts` fall and get-up
- `personnages/ventre.ts` (T171: relaxed prone pose and its mirror draw; a helper of `chute.ts`, not a layer)
- `tools/anim/` — `marche.mjs` (T1121: captured walks → `client/src/personnages/marche-data.ts`; run from `client/` with a folder of `.fbx` files kept outside the repo), `retarget.py` (CC0 clips → `client/src/anim-data.ts`), `prise.py` (two-person takedown clips by code), `chute.py` (T130: forward fall and prone get-up by code), `glb.py`, `mesure.py`, `preview.py`; raw pack in a git-ignored folder.

## Checks

One line per test; what each proves in full: `histoire/chutes.md`, "Checks".

- `npx vitest run test/chute-avant.test.ts` (T130, no browser, about 5 s; `T130_MESURE=1` prints the worst figures without judging). Rule: from behind forward with the heading along the throw, front and side backward facing the hit; the 60° threshold stepped by 0.2° (one change); position, height, `tilt` and `down` equal step by step for two bodies thrown alike, one from behind and one from the front … Also: `net.ts`, `test/banc-pose.ts`, `main-tenue.test.ts`.
- `npx vitest run test/ventre.test.ts` (T171, B326, no browser, about 1 s; `T171_MESURE=1` prints the figures): no body mesh is read during a fall (all measured at load); the fall played by the simulation on the bench, the ten profiles and the five pack bodies, 120 and 60 Hz, clock shifted by ±2 ms; the rest mesh of the drawn body (`people.maillage`) is skinned in the test with its four bones per vertex. Lying … Also: `chute-avant.test.ts`.
- `t220-corps.test.ts` in vitest (T220): someone first seen on the ground lies there from the first frame, on the back and face down; first seen at 20, 50 and 80 % of the get-up, within 5 cm of a witness who fell for real, then no jump; the four bodies' shade reads, taken out of the composed shaders and run, inside, at the edge and outside the square.

History, measurements and replaced versions: `histoire/chutes.md` (search it, do not read it whole).
