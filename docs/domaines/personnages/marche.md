# Characters: walk, run, turns and stops (`personnages/locomotion.ts`, `marche-data.ts`, `cap.ts`, `freinage.ts`, `pieds.ts`, `jambe-tenue.ts`, `pas-de-chacun.ts`; `tools/anim/marche.mjs`, `retarget.py`)

Pose only: the simulated movement (`shared/walker.ts`, `docs/domaines/jeu.md`) is never changed by these layers. Standing still: `debout.md`. The crowd's baked walk and its stops: `foule.md`, `docs/domaines/comportements.md`.

## Rules in force

- **Gait written offline** (T77; `tools/anim/retarget.py`, `demarche`, table `ALLURES`): upright walk, shorter steps, heel first, written yaw, roll and nod per trunk bone, arms as a pendulum with three delays (shoulder, elbow, wrist) and a spread that widens as the hand passes the hip. Jog and sprint keep the clip's pelvis and legs (`lacet=None`): rewritten, the foot skimmed the ground and the slide tripled. This walk is what crowd bodies play and what a hug's approach uses.
- **Captured walk** (T1121, owner's go for this source only; `tools/anim/marche.mjs` → `marche-data.ts`): strides mixed from Rocketbox walk captures (MIT, notice in `tools/humans/proches/`), legs solved again on our proportions, three strides of 26 images per sex in one loop (`CLIPS.marche_h`, `marche_f`, `MARCHES`, `FOULEES`, recipe `RECETTE`; the man's arms brought in by a third, `bras`). For the player, relayed players and detailed pedestrians.
  - Foot landing is set 0.02 stride late (`DECALE`), where the old walk had it: **step sounds (`guet.ts`) and stops rely on it.**
  - `vr` is the share of the captured walk: 0 for a crowd person (`Pose.propre`), rising in 0.25 s when he leaves the crowd, and 0 in a hug. Under its own speed the stride shortens (`COURT`).
- **Turning at a walk** (T1121; step `VIRAGE` and a step just after `APLOMB`): `PLI`, `TOURNE` on three spine bones, `OUVRE` and `LARGE` through `Ctx.ouvG`, `ouvD`, `ecart`, applied by `pieds.ts` only while a foot is in the air. Fades out between 2.4 and 4 rad/s (a half-turn on the spot is not a bend) and changes by at most `VL` per second.
- **Right arm of the run** (T1220): the source clips twist it (forearm 20°, hand 40° more than the left all along the stride); on `trot` and `course`, `brasDroit` gives it the left arm's keys, mirrored, half a stride later. Walks are untouched.
- **Carried by something that moves** (T1221; `Pose.porteX`, `porteY`): `x`, `y` are the place on board, where stride, foot lock and heading are computed; the renderer adds the carrier's displacement. Never add a vehicle's metres to `x`, `y` of someone walking inside.
- **A gait per person** (T77; step `DEMARCHE`): six stable draws (`dem`): step length ±5 % at a walk, arm swing, shoulder twist, trunk roll, lean, arms spread **outwards only** (inwards the hand entered the hip). A new person starts at a drawn place in the stride (`libre`; `debug()` pins it for tests). Speeding up, the mix does not change gait in less than `ALLURE_T`. Ambient walkers: build and stride offset in `pas-de-chacun.ts` (T304, `comportements.md`).
- **Rendered heading** (T99, B159; `cap.ts`, registered after `locomotion.ts`). The drawn root turns by what the simulation just turned and closes its lag at a bounded speed; two regimes: free (14 rad/s at a walk, 18 at a run) and gesture (20 rad/s, so the body faces its target before contact). No heading of its own (fall `tilt`, balloon `hang`, new person, a person moved more than 1.5 m in one image): the simulation's heading as is.
  - **Any new gesture layer must be added to one of the two lists in `cap.ts`:** `geste` when hands or feet aim at a point of the world or the game imposes the root at a rising weight, `exact` when the body has no heading of its own from the first image. A field left out gets the free regime and a strike started while turning lands late.
  - The two-person hold (`ax`) is in the gesture regime (T124, B263): its imposed root (`Pose.ah`) replaces the heading at the clip's weight.
  - It publishes `Ctx.rh` at `LISSAGE`. **A layer that converts between the body and the world uses `c.rh`, never `q.h`** (`pieds.ts`, `chute.ts`, `calin.ts`). The game reads it with `people.cap(i)`: anything held in a hand is oriented with it (`jeu/batte.ts`).
- **Braking step** (T99, B160; `pieds.ts`, `locomotion.ts`): the gait weights do not fall faster than `ALLURE_BAS`; when the simulated speed is under `V_ARRET` while the smoothed speed is still above `V_FREIN`, each foot in the air takes a step of `T_FREIN` from where it is drawn to its place, laid flat (`fA`); a planted foot stays held and joins by the small step. It ends once standing with both feet down, or at once above `V_REPART` (margin against flutter). A sprint cut to a walk never triggers it.
- **The body brakes too** (T411, was B628; `freinage.ts`, settings `FREINAGE`, order `APLOMB`, registered after `aplomb`, before the feet). Everything comes from `Pose.speed`, so one rule serves player, pedestrians and relayed players. Strength from the speed lost (`oubli`): nothing after a walk, about half after the run, all after a sprint. Three states (`et`): braking, calm, free; each quantity follows a spring without overshoot, integrated exactly (same path at 60 and 120 Hz). The layer only moves the clip's ankles before `pieds.ts`.
  - Given back when the speed rises again, when it stops falling without a stop, or when anything takes the body: **a new gesture field goes in the list `pris`.** A right hand that holds something keeps its arm.
  - A foot laid flat by the braking step is held by its ankle, not its toes (it slid back while planted).
- **Last step of a walking stop** (T99, B169): the cycle's catch-up runs at `RATT` while the walk dominates, and the walk's share (`Ctx.move`) does not fall in less than `MOVE_BAS` (0.45 s). Stopped, the stride stays at feet side by side (T124, B310): the position is kept in double precision; `people.foulee(i)` of a stopped person reads 0.25 or 0.75.
- **Feet down before the hug closes** (T245, B513): once the two have come together (`Ctx.calin` above 0.93) the feet take the braking step and the walk's share fades in `MOVE_CALIN` (0.2 s); arms close at `HUG_RATE` 2.8. `t241-calin.test.ts` requires every check of `etreinte.mjs`.
- **Feet are locked in world metres** (T220, B300): the lock is scaled by the body's build (`c.ex`).
- **An ankle that stays while the pelvis moves** is `jambe-tenue.ts` (T858b), shared by `freinage.ts` and the named characters' leaning (`caracteres.md`).

## Limits

- No turn or start/stop clips, some foot slide; the knee lift of the sprint is the clip's.
- Captured walk (T1121): adopted by the owner on video, never seen on a phone. The woman's three strides differ less than the man's. In a walking half-turn the hands move about 20 % faster. Bounds were widened for it in `arrets`, `t411-freinage`, `t272-aplomb`, `t245-etreinte`, `t246-corps`, `escalade-finitions`, `etreinte-seuils.json`; the browser thresholds of `marche.mjs`, `anim.mjs`, `postures.mjs` were not rerun.
- T99 was measured on bones in vitest only. The drawn body is behind the simulation while it turns (with the stick flipped every 0.25 s it never finishes a turn). A gesture started while the body still turns is absorbed at 20 rad/s and moves the hands more than standing (B308, B259: contact tests in the browser not rerun). The 95th centile of foot slide through a sprint stop went up. A run stopped by a wall is as before.
- `marche.mjs`'s scripted bench gives twice the player's real figures at 120 Hz; `test/banc-pose.ts` interpolates like `jeu/rendu.ts` unless `brut`. Its hand clearance is a silhouette measure, with no margin for held objects.
- Braking (T411): at the game camera the sprint stop reads, the run stop is a slight dip. Someone stopped dead by a wall brakes the same way; arms are not kept off walls or neighbours. A sprint cut to a walk and a half-turn lean back for a moment.
- With the pack, the foot-slide check of `anim.mjs` fails on two cases (straight walk 3, sprint start) and passes without it: not corrected, `anim` is not in `check --paquet`.

## Files

- `personnages/` (T59b):
  - one pose layer per file: `locomotion.ts` idle, walk, run, per-person gait, turn lean
  - `pieds.ts` foot planting
- `personnages/jambe-tenue.ts` (T858b: an ankle that stays while the pelvis moves)
- `personnages/freinage.ts` (T411: the body absorbs its speed after a run; settings `FREINAGE`)
- `personnages/cap.ts` (T99: rendered heading, turns at a bounded speed; publishes `Ctx.rh` for `pieds.ts` and `chute.ts`)
- Generated, do not edit: `humans-data.ts`, `anim-data.ts`, `personnages/marche-data.ts` (T1121, by `tools/anim/marche.mjs`), `far-data.ts` (and `crowd-data.ts`, `foule-fin-data.ts`, see `comportements.md`).
- `personnages/pas-de-chacun.ts` (T304: build, hence step length, and stride offset of the ambient walkers; decision and figures in `comportements.md`)
- `tools/anim/` — `marche.mjs` (T1121: captured walks → `client/src/personnages/marche-data.ts`; run from `client/` with a folder of `.fbx` files kept outside the repo), `retarget.py` (CC0 clips → `client/src/anim-data.ts`), `prise.py` (two-person takedown clips by code), `chute.py` (T130: forward fall and prone get-up by code), `glb.py`, `mesure.py`, `preview.py`; raw pack in a git-ignored folder.

## Checks

One line per test; what each proves in full: `histoire/marche.md`, "Checks".

- `node test/anim.mjs` (frame sequences of walk, run, idle, get-up, punch)
- `node test/marche.mjs` (T77, step `marche`; thresholds in `test/marche-seuils.json`, each placed between the measure of the page before T77 and this one; a page given as argument is measured instead, the page before T77 fails; `--vues=<old page>` writes before/after strips, real-play sheets with a seeded game and, with `--film`, frames for a film in `qa/marche/`): on bone positions over one stride …
- `npx vitest run test/corps.test.ts` (T124, no browser, about 1 s; `T124_MESURE=1` prints every figure; same bench as `arrets`): B310, 60 people stopped at drawn places and headings, standing from the start or after 3 s of walking: the stride phase reads one value, 0.25 or 0.75, from 10 to 14 s (39 of 60 still turned before). B263, at 120 and 60 Hz …
- `npx vitest run test/arrets.test.ts` (T99, no browser, about 2 s; `T99_MESURE=1` prints every figure): the renderer is built without a page by `test/banc-pose.ts` (fake image and canvas, nothing drawn) and posed like `marche.mjs` and `anim.mjs`, at 120 and 60 Hz with the clock shifted by ±2 ms, heading interpolated between simulation steps as the game does … Also: `corps.test.ts`, `shared/walker.ts`.
- `npx vitest run test/t411-freinage.test.ts` (T411, no browser, about 7 s; `T411_MESURE=<file>` writes the figures without judging): control is the same scene with the layer's threshold out of reach. Walk identical to the bit; run and sprint: lean, hips, start, moves per image against the control and the run itself, slide of planted feet, same final stance; pedestrian and other player … Also: `pieds.ts`.
- `npx vitest run test/t245` (T245, no browser). `t245-reprise`: a person's state follows from one slot to another; `t245-corps-foule`: taken out of the crowd mid-step from a crowd body; `t245-etreinte`: feet down before the embrace; `t245-ombre-public`: shadows of the concert audience; `t245-ecart`: out of a passer-by without a jump, and nobody run through. `T245_MESURE=1` prints the figures.
- `npx vitest run test/t1220-passe.test.ts` (T1220–T1223): right arm against the mirrored left, bones on a 80 km/h train equal to those on still ground (control: metres added to `x`), my place kept in a hug beside a third person, scooter U-turn without jerks.
- Also: `looks`, `visages` (expressions), `t5` and `calin` (hug and fall poses), `blob.test.ts` (generated data in step). Foot slide is measured by `anim` (12 cases with ceilings). `node test/t50.mjs <old page> [new page]` is not a check step: it only writes before/after sheets of starts, stops and the half-turn (`qa/t50/`).
- `npx vitest run test/t1121-marche.test.ts` (T1121, no browser, about 8 s; `T1121_MESURE=1` prints the figures): the control is the same body with `propre: 1`, the old walk. Shoulders, trunk, arm spread and left/right difference seen on bones, consecutive strides differ and the fourth equals the first, hands and forearms out of the body skin, trunk turned and leaned into a bend on both sides, foot slide …

History, measurements and replaced versions: `histoire/marche.md` (search it, do not read it whole).
