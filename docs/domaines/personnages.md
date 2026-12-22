# Domain: characters, rendering and animation

Read in full before editing the paths that the table of `CLAUDE.md` sends here. How pedestrians decide, and also how the concert and ambient crowds are drawn (levels, bone-texture rows, full-character slots, in `rendu.ts` and `materiaux.ts`), is in `comportements.md`: read it too before touching those files; gestures and their rules in `jeu.md`. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## What is in the game

- **Characters:** 10 profiles on MakeHuman meshes, CC0 clips, blinking, gaze and a few expressions.

## Decisions

**Characters: real human meshes, baked offline.** The first two character systems (boxes, then articulated primitives with painted faces) read as dolls. The owner asked for real faces and fluid limbs. Decision:
- Source the body from MakeHuman's CC0 base mesh and morph targets, fetched from the MPFB2 GitHub repo. This gives real anatomy, faces and hands with clean licensing.
- Bake 10 profiles offline in `tools/humans/bake.py`: morphology, clothes made by inflating and smoothing the body surface, shoes from the convex hull of the foot, hair, glasses, and textures painted by code in the 3D space of the base mesh (body 1024 px, face 512 px on a second cylindrical UV set).
- Simplify once, shared by all profiles, with meshoptimizer: about 11,700 triangles near, 3,700 far, plus a third level of about 1,100–1,500 triangles beyond 30 m from the camera (back to the far level at 27 m, per person), built from the far level by `tools/humans/loin.mjs` (T33d). The three levels of a profile share one set of vertex attributes and differ only by index list, so the third level costs no extra vertex memory.
- Render with instanced skinning: 22 bones, bone matrices stored in a small float texture (one row per person), one draw call per profile and detail level.
- Animate from authored clips: the Quaternius Universal Animation Library (CC0, fetched from opengameart.org) is retargeted offline to the 22 bones by `tools/anim/` into `client/src/anim-data.ts`. Idle (three variants), walk, jog, sprint, lying and get-up come from clips, blended on speed, with the step cycle driven by distance travelled. Arms for walk and run and the legs' knee tracking are authored in the retarget step because the source clips read badly on our bodies. The pack has no hook, uppercut, body shot or kick: those strikes and their matched hit reactions are written in `retarget.py` on top of pack clips (T44: the striking hand follows a keyed path by inverse kinematics timed on the clip's own punch; added head, spine and knee curves for the reactions; `Melee_Hook` of pack 2 was rejected, it strikes towards the ground). Still computed: the hug arms and the fall itself.
- Pose layers (T59b, `client/src/personnages/`): `pose()` runs a fixed list of steps sorted once by `ORDRE` (`couche.ts`); each layer file returns its own per-person state and its steps, and publishes what later steps read in the shared context (`Ctx`: speed, fall, hug weight, takedown weight…). To add a pose (e.g. climbing, T56): one new file exporting a `FabriqueCouche`, one line in `registre.ts`, and if needed a new `Pose` field and an `ORDRE` slot; a layer that publishes a new value for later steps also adds the field to `Ctx` (`couche.ts`), its initial value in the `ctx` literal of `rendu.ts`, and, if it must be reset at each pose, one assignment in `pose()` next to `x.dw = 0`; never edit another layer's file for it. The split was checked bone-for-bone (bone textures, expression weights and blob shadows hashed over 3,220 scripted and played frames: identical).
- Fingers are not bones: a relaxed, slightly curled hand is baked into every profile.

## Known limits

- No turn or start/stop clips, some foot slide.

## Files

- `people.ts` (entry point of the characters, re-exports `personnages/`)
- `personnages/` (T59b: `rendu.ts` renderer core: instanced skinning, levels of detail, bone texture, concert crowd, the core pose steps; `materiaux.ts` skinning and crowd materials; `squelette.ts` bones, clips, clip mixing; `couche.ts` `Pose`, layer contract and step order `ORDRE`; `registre.ts` the list of pose layers; one pose layer per file: `locomotion.ts` idle, walk, run, turn lean; `pieds.ts` foot planting; `chute.ts` fall and get-up; `gestes.ts` strikes and hit reactions (`ACT_*`); `plaquage.ts` ground takedown for two; `calin.ts` hug and lull; `selfie.ts` held crêpe or phone, selfie arm, huddle; `ballon.ts` hanging from a balloon; `visage.ts` blinks, expressions, gaze)
- `personnages/sol.ts` (stamp and kneeling punch on someone on the ground, start of that person)
- `personnages/batte.ts` (baseball bat: held on the shoulder, flat or overhead swing, computed keys; `axeBatte` gives the bat's direction to `jeu/batte.ts`)
- Generated, do not edit: `humans-data.ts`, `anim-data.ts`, `far-data.ts` (and `crowd-data.ts`, see `comportements.md`).
- `tools/humans/` — `mh.py`, `bake.py`, `decim.mjs`, `pack.py`, `profiles.json`, `foule.mjs` (concert crowd LOD → `client/src/crowd-data.ts`), `loin.mjs` (third detail level → `client/src/far-data.ts`, carries the CRC of the `humans-data.ts` block it comes from; `blob.test.ts` fails if they differ).
- `tools/anim/` — `retarget.py` (CC0 clips → `client/src/anim-data.ts`), `prise.py` (two-person takedown clips by code), `glb.py`, `mesure.py`, `preview.py`; raw pack in a git-ignored folder.

## Commands

The bake commands are in `CLAUDE.md` §6. `loin.mjs` always runs after `pack.py`.

## Checks

- `node test/cast.mjs` (exits non-zero if a character close-up draws nobody)
- `node test/anim.mjs` (frame sequences of walk, run, idle, get-up, punch)
- Also: `looks`, `visages` (expressions), `t5` and `calin` (hug and fall poses), `t50` (feet), `blob.test.ts` (generated data in step).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `punch`, `kick`, `takedown`, `t44` (strikes and reactions), `ballon` (hanging pose), `crepes` and `t43` (crêpe, phone, selfie arm), `concert` and `densite` (crowd levels), `npc`, `ami`, `emote` (bubbles on heads), `demarrage`, `perf`, `charge`, `shots`, `regression`.
