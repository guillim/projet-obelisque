# Characters: gestures between two people, the bat and the fists (`personnages/calin.ts`, `gestes.ts`, `plaquage.ts`, `sol.ts`, `batte.ts`, `poing.ts`)

How the hug, strikes, takedown, bat and closed hands are drawn. Their rules (who, when, contact instants, same for everyone) are in `docs/domaines/jeu.md` and `shared/`; falls in `chutes.md`; the layer contract, the blend-out of cut gestures and `people.hand()` in `rendu.md`; the heading during a gesture in `marche.md`.

## Rules in force

- **The pose never decides a hit:** the simulation's contact (place, instant) does not read the pose. Keys and contact times stay (punch 0.2 s, bat 0.24 s, kick 0.3 s); a polish changes the pace between keys, never a key.
- **Strikes and reactions are clips** written in `tools/anim/retarget.py` (`gestes.ts`, `ACT_*`); two-person takedown clips by `tools/anim/prise.py` (`plaquage.ts`); stamp and kneeling punch on someone on the ground in `sol.ts` (per-body tables through `parProfil`).
- **Standing, every strike, hit and takedown is identical to the bit to the witness** `test/temoin-gestes.ts` (T241). After a run, trunk and arms enter the kick over up to 0.18 s (`BRAS_S`, B308); the entry weight is kept in 64 bits (in 32 bits every standing gesture moved by a rounding error).
- **The hug knows the partner** (T76, `calin.ts`): `Pose.avec` gives the render slot of the person hugged (`hugSlot` in `jeu/calins.ts`); each writes a record of its posed trunk and head, the other reads it (this frame's or the previous one's). Per shown model, measured once from its rest mesh: two trunk sections, chest front, shoulder tops, head, palm distance. With no partner known the arms stay down.
  - Roles fixed at the start from the two shoulder heights: within 7 cm, left arm over and right arm under; beyond, both over for the taller, both around the waist for the smaller.
  - The arm step (`ORDRE.ETREINTE`) runs after the feet and the heading, from the shoulder as drawn; it starts from `Ctx.rh`. When the hug stops the targets freeze in the body frame.
  - **The hug stands upright** (second pass): `shared/hug.ts` brings the two to 0.33 m along their axis and 0.1 m aside; pelvis at most 4.5 cm forward or 3 cm back, trunk lean at most 0.14 rad (`PENCHE_MAX`); when the partner could not come to its place the ceilings go back towards 0.3 rad and 7 cm. Over hand on the near shoulder blade, elbow about 6 cm above its own shoulder; under arm's elbow down and back along the ribs.
  - **Elbow ceiling in the pose** (`PLI`: over arm 133°, under arm 143°): the wrist stops on the line to its place rather than straightening the arm. Swapping the arms' sides was tried and is worse.
  - During the hug each foot stands at least 0.1 m from the body's midline (`Ctx.large`, applied by `pieds.ts`) so the feet interleave; the standing stance asks for no spread there (`debout.md`).
  - **Forearm out of the clothes** (T241, B188; `PAQUET` / `ANCIENS`): settings for two pack bodies; pairs with an old body keep the previous values (a forearm crossed a face). Do not trade the closeness of the embrace for depth: a deeper setting opened the hug and was dropped.
  - **Feet down before the hug closes** (T245, B513): braking step once `Ctx.calin` passes 0.93, `MOVE_CALIN`, `HUG_RATE` 2.8 (`marche.md`).
- **During an embrace only `stepHugs` moves the couple** (T1222; `tenirEtreintes`, just before `stepPeds`; `sepFromPeople`): a hugged pedestrian has no go order and no speed left; someone too close yields the whole gap instead of pushing me. Two rules sending the couple back and forth each step made it shake (`t1220-passe.test.ts`).
- **Bat** (`batte.ts`; `axeBatte` gives the bat's direction to `jeu/batte.ts`; the only weapon-like object, cars only, never in hand during an action with a person: `docs/domaines/voitures.md`).
  - Release (T99, B207): a timed ease with zero speed at both ends, `LACHE` (0.3 s), or `LACHE_COUP` (0.18 s) when a strike makes it drop, so the arm is free at the punch's contact.
  - Swing start (T124, B316): the left hand joins the handle over `MAIN_G` (0.1 s; 0.06 s in the overhead swing, T241, B309), and key directions are turned at a regular angular speed along their arc, not mixed and normalised. An even-speed wind-up was tried and removed.
- **Closed hands without finger bones** (T313, `poing.ts`): the hand closes in the vertex shader of the pack's **near body material only** (not hair cards, far variant, crowd or fallback profiles). `mesurerPoing` reads the rest hand when a model arrives; hinges are 48 `vec4` uniforms per model (`uPoing`).
  - **No attribute was free** (the near dissolve uses 16 of 16): a finger vertex has three bone indices of weight zero, the second holds its finger and the third its share of the hinges. **Any code that skins with these arrays must skip a zero weight rather than multiply by it.**
  - The per-person value is two floats written after the bones in the person's row (the texel that carries the gaze, `ajouter` in `rendu.ts`), times the distance fade of the expressions (`EX_FADE`), so the change of body changes no hand.
  - **Who closes what:** `viserPoing`, one rule for everybody, in a layer that moves no bone (order `TENUE + 3`; value in the core, copied by `people.reprend`). Targets `FERME`: punch 1, bat 0.85, kick and run 0.5; the right hand that holds something stays at 0; hug, lull, fall and lying, hold for two, balloon, climbing and its reach force 0. It follows its target at `VITESSE` (7 per second) both ways; a new person takes the target at once. Half closing on a crêpe or phone was dropped.
  - The shader has a JavaScript twin (`fermerPoing`), which is what vitest measures; the warm-up compiles the program with null hinges. The cast shadow keeps the open hand.

- **Feet are down before the embrace** when a hug takes someone out of the crowd: `t245-etreinte.test.ts`.

## Limits

- Hug: `t5` and `etreinte.mjs` share one trunk (`test/tronc.mjs`) and one elbow bound (under 145°, over 135°); on pack models 138 to 141° remain on the worst pairs and the forearm's skin enters the partner's clothes by up to 4.4 cm. `t5` fixes the player's body to the worst profiles (the player's body is drawn at random at each load) and was not rerun since. The trunk is two elliptical sections per model, not the mesh. Toes can still touch; pack feet slide up to 5 cm sideways in the first third of a second. With a big height difference the chests stay apart. The partner's pose is one frame late for the person posed first. A hug across a kerb was not looked at. The browser step `calin --paquet` was not run after T241.
- Kick after a sprint half-turn: 11.6 cm per 60 Hz image, not as low as standing (the body still turns).
- Fists: fallback profiles, far levels and crowds keep the baked hand (B644 for the profiles: their simplified fingers turn inside out); beyond the detailed cap the level change also changes the hand in one image. At the game camera people look the same before and after. Close up the fist is lumpy (B645). The punching fist is not turned. Lying face down the hand rests on its baked fingers (B402). The GLSL was compiled by ANGLE on SwiftShader only, never by WebKit.
- Fingers never grip a held thing. Nothing here was seen on an iPhone; frame time not measured.

## Files

- `personnages/` (T59b):
  - `gestes.ts` strikes and hit reactions (`ACT_*`)
  - `plaquage.ts` ground takedown for two
  - `calin.ts` hug for two (T76: reads the partner's body and pose) and lull
- `personnages/sol.ts` (stamp and kneeling punch on someone on the ground, start of that person; like the bat layer, its per-body tables go through `parProfil`: a table built once at creation misses the bodies of the pack and stops the drawing; the `ausol` and `casse` steps therefore run twice, with and without the pack)
- `personnages/batte.ts` (baseball bat: held on the shoulder, flat or overhead swing, computed keys; `axeBatte` gives the bat's direction to `jeu/batte.ts`)
- `personnages/poing.ts` (T313: closed hands of the pack bodies: measure of the rest hand, hinge uniforms, shader text and its JavaScript twin, `viserPoing` and the pose layer that decides how closed each hand is)
- `tools/anim/` — `marche.mjs` (T1121: captured walks → `client/src/personnages/marche-data.ts`; run from `client/` with a folder of `.fbx` files kept outside the repo), `retarget.py` (CC0 clips → `client/src/anim-data.ts`), `prise.py` (two-person takedown clips by code), `chute.py` (T130: forward fall and prone get-up by code), `glb.py`, `mesure.py`, `preview.py`; raw pack in a git-ignored folder.

## Checks

One line per test; what each proves in full: `histoire/contacts.md`, "Checks".

- `node test/calin.mjs` ends with the hug frame by frame (T76, `test/etreinte.mjs`, bounds in `test/etreinte-seuils.json`): every ordered pair of the shown models (the 10 profiles, or the 5 pack models with `npm run check -- --only=calin --paquet`), posed at 60 and 120 Hz with the clock shifted by ±2 ms through approach, hold, release, and a hug cut at 0.25 s with the partner thrown 1.1 m … Also: `calin.mjs`.
- `npx vitest run test/t241` (T241, no browser, a few seconds). `t241-pied`: every strike, hit and takedown standing equals the witness `temoin-gestes.ts` to the bit, and the kick after a half-turn; `t241-batte`: left hand and contact time; `t241-calin` (`peau-calin.ts`): depth of the forearm's skin in the clothes on the 25 pack pairs, closeness of the embrace, and the arm and face checks of `etreinte.mjs` …
- `npx vitest run test/t245` (T245, no browser). `t245-reprise`: a person's state follows from one slot to another; `t245-corps-foule`: taken out of the crowd mid-step from a crowd body; `t245-etreinte`: feet down before the embrace; `t245-ombre-public`: shadows of the concert audience; `t245-ecart`: out of a passer-by without a jump, and nobody run through. `T245_MESURE=1` prints the figures.
- Also: `looks`, `visages` (expressions), `t5` and `calin` (hug and fall poses), `blob.test.ts` (generated data in step). Foot slide is measured by `anim` (12 cases with ceilings). `node test/t50.mjs <old page> [new page]` is not a check step: it only writes before/after sheets of starts, stops and the half-turn (`qa/t50/`).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `punch`, `kick`, `takedown`, `t44` (strikes and reactions), `ballon` (hanging pose), `crepes` and `t43` (crêpe, phone, selfie arm), `concert` and `densite` (crowd levels), `npc`, `ami`, `emote` (bubbles on heads), `demarrage`, `perf`, `charge`, `shots`, `regression`.
- `npx vitest run test/poing.test.ts` (T313, no browser, about 4 s with the committed pack; `T313_MESURE=1` prints the figures): the five pack models have five fingers per hand (30 vertices at least each, over 300 per hand), data only in bone indices of weight zero, every hinge angle above 0.2 rad, the measure run again gives the same hinges; the ten profiles carry none; closing 0 moves nothing … Also: `test/banc-pose.ts`.

History, measurements and replaced versions: `histoire/contacts.md` (search it, do not read it whole).
