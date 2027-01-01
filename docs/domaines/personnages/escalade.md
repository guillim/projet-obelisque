# Characters: climbing, sliding, rides and seats (`personnages/escalade.ts`, `glisse.ts`, `trottinette.ts`, `selle.ts`, `assis.ts`, `foule-assis.ts`, `deux-os.ts`)

Whole-body moves written in the world rather than played from a clip. What can be climbed and when a move starts is the rule of `shared/escalade.ts` (`docs/domaines/jeu.md`), the same for the player, pedestrians and relayed players; rides and the Christmas world also in `jeu.md`. Layer contract and `cap.ts` lists: `rendu.md`, `marche.md`.

## Rules in force

- **Climbing is computed, not a clip** (T56c; `escalade.ts`, one step at `ORDRE.ESCALADE`, after the feet and the heading). The pose is written in a frame of the gesture (along it from the touched edge, to its right, above the start), converted to the model with the root as it will be drawn. Pelvis path, trunk, ankles and planted hands are functions of `Pose.grimpe.t`, given at the drawn instant by `vueGrimpe` (two images per simulation step differ); legs and arms are solved with two bones (`deuxOs`), the knee side is part of the pose. Reads `Pose.grimpe`, filled by `vueDe` in `jeu/escalade.ts`. Same bones at every level, nothing new to draw.
  - **A planted hand is a fixed world point** 4.5 cm above the edge; when the arm is too short the whole body comes to the hold, and a hand out of reach lets go by itself. For a crossing the hands aim at the middle of the obstacle (the rule gives the edge of the ground footprint).
  - A foot going onto something rises before it advances; a foot crossing something is held in front until above the top and comes down by its place along the gesture, not by time.
  - **Leapfrog** (`Pose.grimpe.pr > 0`): everything follows the body's place relative to the post, not time; arms stay stretched towards the head before it is in reach (`TEND`). **Jump down:** crouch and flight follow the rule's `b`.
  - End of a gesture: the last pose is kept in the model frame and undone in 0.25 to 0.45 s with a knee dip scaled on the drop; the root's height step is compensated; a gesture that follows another fades the remainder under it (`resteB` for the arms).
  - `jeu/rendu.ts` gives the height of a body standing on an obstacle as `floor`, not `lift`, so `pieds.ts` plants the feet up there.
- **Reach before the move** (T147, B246; `Pose.elan`, `elanGrimpe` of `shared/escalade.ts`): only when the move would start (the rule's dry run); one weight per arm; **the right hand that holds something keeps its pose**, only the left reaches; a strike, bat swing, hug, fall, balloon or hold takes both arms back before a punch's contact.
- **Hands that let go trail** (`traine`) to a point beside the hip instead of giving the arm back to the running clip at once.
- **The layer owns the foot** (T147, T246): a crossing foot's height starts from where the foot was when the move began; attitude at the layer's own weight (`ASSIETTE`); the feet belong to the move from its first image (`TENU`); the forefoot follows the foot.
- **Sloped top** (`Pose.pente`, from `penteDe`): on a bonnet, pelvis, ankles and feet follow the plane of the metal.
- **The layer follows the rule's path** (T246; `coursGeste`), not a constant speed; the pose underneath stays at the starting height while it fades (`monte`). A planted hand lies flat on the top (`aPlat`, slots `PLAT`, `VERS`); on an oblique approach each hand slides so that both are on the edge; a hand coming to an edge never passes above it from below (`RETENUE`). Tests: `t246-mains.test.ts`, `t246-avant-pied.test.ts`.
- **Climbing is in `cap.ts`'s `geste` list** (`marche.md`); it forces the fist open and blocks stance, braking, gaze, phone and emote gestures.
- **Skating, skiing, riding** (Christmas world; `glisse.ts`, fed by `glisse`, `gPhase`, `gPousse` of `Pose`): skates and skis share a skating stride (`balancier()`, applied to the pose, never to the simulation), both poles at each push on skis (`batons()`). **No bounce** (owner: "we are not on Super Nintendo"): the running clip is muted, hips keep their height, every track is a smoothed closed curve (`courbe()`), the displayed phase follows the simulation like a damped spring (`suivre()` in `jeu/noel.ts`); the body pitch of the run is cancelled so blades and skis stay flat. `Pose.schuss` is the downhill tuck. Equipment follows the bones through `people.os()`. `test/noel.mjs` holds the head within 8 cm.
- **Kick scooter** (T326, `trottinette.ts`): feet and hands by `deuxOs`, shared with `escalade.ts`. **Saddle** (`selle.ts`): seated on a bicycle, rosalie, motocross or quad; it lets go of the handlebar by the share a named character's gesture takes (`caracteres.md`). **Hands follow the steered bar** (T1315, `trottBraq`, `avecGuidon` of `guidon.ts`): the shoulders turn with it, and on the saddle the trunk leans by what the arms lack (`manque`, 0.5 rad at most).
- **Seated** (T280): `foule-assis.ts` is the seated pose of crowd bodies, baked as one more loop (used by the zones' seated people); `assis.ts` is the same pose as a layer of the detailed bodies.

## Limits

- Climbing moves are authored by eye. The leapfrog's trunk is still laid 55 to 60° forward while the hands hold. The vault's legs move 8 to 9 cm per 120 Hz image at the start, the fence scramble 9.2 cm. Hands lie flat but do not close on the rail (no finger bones).
- A single false reach of 0.2 s is left where the rule's answer changes during the approach, never two in a row; a move that follows a refusal by less than 0.8 s starts without reach.
- A relayed player gets no reach, no sloped top and still the one-hand vault for a bollard (B249); its move has no path length (1.1 m assumed).
- Knee and foot clearance is checked against footprints and tops, not the drawn meshes; remaining depths at a run askew: calf 4.0 cm in a stone block, 9.2 in the stage, wrist 2.0 (`t246-corps.test.ts`). Feet on a bonnet or roof are within 2.5 cm of the drawn mesh.
- Looked at on sheets only (built-in and pack bodies), not on the night cube; T147's second pass not looked at in the game. Never on an iPhone.

## Files

- `client/src/personnages/trottinette.ts` (T326: standing on a kick scooter, IK of feet and hands through `deux-os.ts` `deuxOs`, shared with `escalade.ts`; `jeu.md`)
- `client/src/personnages/selle.ts` (25 Dec: seated on a bicycle, rosalie, motocross or quad; `jeu.md`, "Park rides")
- `client/src/personnages/foule-assis.ts` (T280: seated pose of crowd bodies, baked as one more loop; used by the zones' seated people) and `assis.ts` (the same pose as a layer of the detailed characters, weight `Pose.assise`, no kept state).
- `personnages/glisse.ts` (Christmas world: skating, cross-country skiing and sitting astride the snowmobile; cancels the body pitch of the run so that blades and skis stay flat)
- `personnages/escalade.ts` (T56c: drawn climbing moves, one step after the feet; reads `Pose.grimpe`, filled by `vueDe` in `jeu/escalade.ts` for the player, `grimpeurs.g[i]` and `grimpeDistante(id)`; T147: also `Pose.elan` and `Pose.pente`, from `elanDe` and `penteDe` there, player and pedestrians)

## Checks

One line per test; what each proves in full: `histoire/escalade.md`, "Checks".

- `escalade-jeu.test.ts` (T56c, vitest, no browser): the whole character renderer (`banc-pose.ts`, layer registry included) poses a body that the rule sends over a real bollard: both hands on its head for at least 8 images at 120 Hz on three profiles, none without the pose request; it fails when the `escalade` line is removed from `registre.ts` (tried) … Also: `jeu/rendu.ts`.
- `escalade-finitions.test.ts` (T147, vitest, no browser, about 1 s; `T147_MESURE=1` prints the figures without judging): the whole renderer on `test/banc-pose.ts`, the rule playing real obstacles, two images per step with the clock shifted by ±2 ms, the pose requests filled as `jeu/rendu.ts` does. Vault and leapfrog at a run on three profiles …
- `escalade-pose.test.ts` (T56c, vitest, no browser): the rule plays eight real obstacles of the map (2 m fence, balustrade, bollard at a run, at a walk and met 0.17 m off its axis, stone block, stage, parked car roof, with the jumps down); leapfrog on the ten profiles: both hands within 8 cm of the post's axis and 3 to 6 cm above its head for at least 8 images, pelvis 0.15 to 0.4 m above it …

History, measurements and replaced versions: `histoire/escalade.md` (search it, do not read it whole).
