# Game: the camera (`client/src/tuning.ts` `cadrePied`, `cadreAuto`; `jeu/regard.ts`, `jeu/rendu.ts`, `jeu/selfie-vue.ts`, `jeu/selfie.ts`, `jeu/voisinage.ts`, `jeu/camera-mur.ts`, `jeu/allure-vue.ts`)

Framing on foot and in a car, the gaze, the selfie view, field of view and shake. Scenery that dissolves before the camera: `docs/domaines/decor/camera.md`. Camera in a zone against façades: `docs/lieux/moteur.md`. Hold camera: `docs/domaines/jeu/gestes.md`; cube camera: `docs/domaines/jeu/nuit.md`; records sheet zoom: `docs/domaines/jeu/interface.md`.

## Rules in force

- **`cadrePied` and `cadreAuto` (`client/src/tuning.ts`) are the only place where the ordinary camera's distances live (T160):** the frame, the bench and the tests read them; a test that needs the game camera imports `foot` or `cam`, never a number.
- **On foot, camera at the shoulder (T1120, owner, 30 Dec, replaces T160's framing on foot):** 2.6 m behind, 1.92 m up, 0.3 m to the right, aiming 1.07 m high 2 m ahead (10.5° down): the whole body in frame, feet included, the horizon just above his head. **Shoulder (`epaule`, `jeu/regard.ts`):** right; centred, then left, when a wall over 1.7 m or the area's edge is within 0.45 m of the camera, back once 0.7 m is free; centred when nothing is free. The walking direction stays `footYaw`: camera and target shift together. Against façades the camera may come to 1.6 m (`PRES_MIN`).
- **The distance on foot follows what the hero does (T1260, trial asked by the owner, 31 Dec; `jeu/allure-vue.ts`, `CAM_PRES`, `CAM_SPRINT`):** walking is T1120's frame, exactly. Standing for 0.8 s: 2 m behind, 1.55 m up, 0.7 m to the right (at 0.3 m he hides the person he faces). Sprinting: 3 m behind, 2 m up. Same 10.5° tilt in the three, so the thumb's gaze keeps its range. One number (−1, 0, 1) on a spring solved exactly: same path at 30, 60 or 120 frames per second; 90 % of the approach in 1.6 s, of the return in 0.6 s. Under 0.25 m/s he is standing, over 0.6 m/s he has left; in between nothing changes.
- **When it does not come nearer (T1260):** a wall already shortens the setback, or a car (shared, traffic, parked) is within 3 × 1.75 m of the near camera's place, whose body the low camera would cut open; it then waits for the hero's next step, so it never goes back and forth. Nor during a gesture, a fall, a flight, seated, on a slope, in the wide view, with a balloon or in a hold. `glisseMur` receives the real setback: never under `PRES_MIN`.
- **Gaze (T1120):** the right thumb also turns the view vertically (finger down = eyes down, as on the rides), 37° above the horizon to 30° below. The camera orbits the shoulder, comes nearer (never under 1 m) rather than below 0.35 m from the ground or snow, and turns in place when something blocks behind. Thumb lifted, it stays; walking, it eases back to the horizon (0.8 s to start, then 1.4 × `autoTurn`); thumb down, nothing pulls it. What the thumb slides in a car or on a ride is thrown away.
- **Wide view kept (`CAM_LARGE`, 4.7 m back, 2.35 m up, centred; T160's foot framing)** where the camera has its own job: scooter and rides (plus 1.3 m at speed for the scooter), train, Christmas world, passage, cube; the change of view is a fade.
- **In the car (T1260, trial; T160 before: 7.2 / 2.95, aim 1.1):** 6.3 m back, 2.6 m up, aiming 0.6 m high (`vise`: the lower aim keeps the car off the speed readout), no sideways offset. Kept as before on purpose: motorbike and snowmobile (`CAM_MOTO`, 5.16 / 2.44), held balloon (`CAM_BALLON`: 12.2 m back and 13.9 m up at the top), hold camera, selfie, loop, rifle sight. Levels of detail are measured from the camera: nothing to retune when it moves.
- **The speed readout** sits 4 px from the top (60 % of the safe area), smaller under 350 px of height (28 px instead of 38, T421), so that it stays off the car.
- **Motion (T49):** speed field of view = speed squared × `fovBoost`, eased over 0.3 s (the owner dropped framing changes); sprint adds 7°. Impact shake: a damped 4–6 Hz wave with a little roll that starts at its peak, over in 0.45 s at most (about 3 cm for a landed punch, 7 cm for a car against a prop, 11 cm for a crash). The driving camera's speed setback follows at most its whole range in 1 s (`suivreVite`, B1128; `pentes.md`).
- **The camera never moves to avoid scenery:** the scenery dissolves or opens (`decor/camera.md`). Exceptions with their own rule: the cube (`cameraCube`), zone façades (`jeu/camera-mur.ts`, T281, T573), the hold, the selfie, the sheet zoom, the bench (`imposerVue` of `jeu/rendu.ts`).
- **Selfie camera (B322, T173; `jeu/selfie-vue.ts`, `jeu/selfie.ts`):** only for the person taking it. In 0.7 s the foot camera turns around them, to 2 m, to a point in front of the face on the phone's side, 0.3 m under the top of the head; within −1 to +0.55 rad of the heading it picks the angle that puts the obelisk behind. From 2.15 s of the gesture it returns in 0.6 s. Moving (over 0.3 m/s), the stick, the look thumb, a hit, a balloon, the passage or a hold return it in 0.3 s and it does not come back for that gesture; body, heading and controls are never touched. Started while walking: no move. At the wheel the view is dropped at every image (`oublierSelfie`). Tapped again before the return: it goes forward again from where it is.
- **Selfie against solids:** arc and sight line are tested against statics, props, cars, map edge and people (people only under 2.1 m of camera height). Back close to a monument: no continuous path leaves a solid, so the camera cuts in one image to the first free point with the face in sight, and cuts back the same way; no free point: no move. Whatever comes into the camera's place later cuts straight back to the game view.
- **The path chosen is the path followed (T201, B407):** one rule (`passe`: place free, face in sight over the last 5 %) judges both the choice and every frame; the path is tried every 1 %.
- **What is around me is listed once a frame (T201; `jeu/voisinage.ts`):** `autourDe` gives centre and reach, the first question of the frame scans statics, standing props, cars and people once, `solidePres` and `quelquunPres` then read that list; nothing kept from one frame to the next, no object created. **A new kind of solid goes in both `solidClear` and `voisinage.ts`** (`selfie-cout.test.ts` compares the two place by place).
- **Selfie in other modes:** on skates and skis once stopped, never on the snow scooter, and shouldering the rifle stops it for good (`couperSelfie`, `docs/domaines/jeu/noel.md`).

## Limits

- T1260: once a car or a wall has sent the camera back, it stays at the walking distance until the hero walks, even if the car leaves. Beside parked cars it therefore often stays as before. Coming nearer costs up to 17,000 more triangles in one view of the square (253,700 against 236,800) and at most 2 calls; frame time not measured.
- Someone right behind the player fades entirely (only the shadow stays); two narrow gaps in the ground at a façade's foot show (B1551). A car behind him still hides him (B555).
- Facing the concert audience from the stage's edge the test page draws up to 460,000 triangles (over the 350,000 limit already before T160).
- The selfie camera can still move round a stopped scooter rider, without a phone in hand (B673). Selfie looked at on one emulated sequence; the night cube case is in vitest only; its first frame was never timed on a phone.
- Frame time not measured; nothing here on an iPhone.

## Files

- `jeu/selfie-vue.ts` (B322: the selfie camera's move, no rendering) and `jeu/selfie.ts` (what interrupts it, what is free around me)
- `jeu/regard.ts` (T1120: shoulder and vertical gaze on foot, rules only)
- `jeu/allure-vue.ts` (T1260: standing, walking, sprinting; rules only) and `jeu/camera-voiture.ts` (T1260: is a car against the near camera's place)
- `jeu/camera-mur.ts` (T281: on foot in a zone, the camera slides off façades; T573: against the garden's walls and the palaces it slides along them and rises, the player always in the picture; rules in `docs/lieux/moteur.md`; check `t573.test.mjs`)
- `jeu/voisinage.ts` (T201: solids and people around me, listed once a frame, for the selfie camera)
- `jeu/rendu.ts` (frame render, camera, hearts, remote players, field of view, shake decay)
- `tuning.ts`

## Checks

One line per test; what each proves in full: `histoire/camera.md`, "Checks".

- `node test/takedown.mjs` (ground takedown for two, T28: on a pedestrian without and with the ÉTRANGLER hold, three taps, hold camera (T82: angle to the leg axis at least 55°, 35 to 55° downward, camera at least 1.8 m high, measured on the real camera over the whole hold in both roles, and on a sweep of positions, props, cars and 8 headings), refused in the crêpe truck, a pedestrian taking the player down) …
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `npc`, `ami`, `concert`, `densite`, `crepes` (gestures on pedestrians and spectators), `t5` (hug and fall poses), `voitures` (MONTER), `mouvement` (speed field of view, impact shake), `t160-camera.test.ts` (T160), `ouvertures`, `demarrage` (every way to start), `multi`.
- `t1260-allure.test.ts` (T1260: states, transitions, no back and forth, walls, cars, unchanged views).
- `t1120-regard.test.ts` (T1120: shoulder, gaze) and `t160-camera.test.ts` (T160: size on screen, readout, special views; fails on the old distances).
- `selfie-cout.test.ts` (distances computed, not time), `selfie-vue.test.ts`, `selfie-monument.test.ts`, `selfie-colle.test.ts` (B322, T173, T201); `t573.test.mjs` (camera against zone walls).

History, measurements and replaced versions: `histoire/camera.md` (search it, do not read it whole).
