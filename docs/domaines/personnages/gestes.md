# Characters: one-person gestures and what is held (`personnages/emote.ts`, `regard.ts`, `telephone.ts`, `crepe.ts`, `selfie.ts`, `ballon.ts`, `visage.ts`, `deux-os.ts`)

Wave, dance, head turn, phone, crêpe bite and serving arm, selfie, balloon, face. Gestures between two people (hug, strikes, bat): `contacts.md`. Who decides them: `docs/domaines/jeu.md` (emotes, selfie rule) and `docs/domaines/comportements.md` (pedestrians' phone, vendor). Layer contract: `rendu.md`.

## Rules in force

- **Same for every body:** each gesture reads `Pose` fields filled alike for the player, relayed players and pedestrians (`poseEmote` in `jeu/emoticones.ts`, `telPed` in `jeu/telephone.ts`, `jeu/rendu.ts`).
- **Every weight moves at a bounded speed and is zero before a strike's contact** (punch 0.2 s, bat 0.24 s): a slow rate to come and go, a faster one when a gesture, hold, climb, fall, balloon or hug cuts it, and `FRAPPE` (6.5/s) for a strike (phone, bite, serving arm). On a fresh pose (person hidden, in a car, posed less than twice a second) the weight jumps to its target (T129 review). The common blend-out of `raccord.ts` takes the rest.
- **None of these layers is in `cap.ts`'s lists:** they aim at nothing in the world (`marche.md`).
- **Wave and dance** (T119, B28; `emote.ts`; `Pose.emo`, `Pose.emoT`). Wave: computed (no clip), arm only, order `TENUE + 1`, on its own clock so a cut wave finishes its beat on the way down; the left arm when the right hand holds something or a phone. Dance: clip `danse`, trunk, pelvis and arms at order `GESTE`, weight × (1 − share of movement); **the legs stay with the foot planting of `pieds.ts`** (given to the clip through `Ctx.legA`, the feet slid). Rates `PENTE`, `PENTE_GESTE`. The other six emotes have no gesture.
- **Head towards the person looked at** (T119, B70; `regard.ts`, order `TENUE + 2`): same rule as the eyes of `visage.ts` (nearest visible person within 4 m in a ±75° cone, people at the near level only), half the angle, 0.6 rad at most, 40 % on the neck, about the vertical from `Ctx.rh`, 2.5 rad/s at most. Hysteresis: kept to 4.6 m and ±85°, replaced only by someone whose squared distance is under 0.75 of the current one. Off during a gesture, bat swing, climbing, hold, fall, balloon, selfie, phone or concert loop; faded by the hug and between 2.2 and 4 m/s.
- **Phone in hand** (T125, B4; `telephone.ts`, order `TENUE`, registered after `selfie.ts`; `Pose.tel`): upper arm and forearm set in the body frame (`TEL_U`, `TEL_F`), neck and head bowed, a glance ahead about every 6.5 s limited to 4 per second (`VIF`, T241). Nothing above 3.6 m/s, faded from 2.4; a running pedestrian puts it away (`TEL_COURT`, `TEL_MARCHE`).
  - The wrist is kept `GARDE` (11.5 cm) ahead of the trunk's front, measured once per model on its rest mesh, by a two-bone arm (`brasDroit`, `deux-os.ts`).
  - The box is the selfie's, drawn by `crepes.ts` in the crêpe mesh: no mesh, material or draw call; at most 12 phones, selfies included. Who in the ambient crowd holds one: `foule-telephone.ts` (T241, `foule.md`).
- **Crêpe** (T125, B38; `crepe.ts`, order `TENUE`, registered after `telephone.ts`): two constant arm poses per model by `brasDroit`. Bite: `Pose.hold` is enough, 0.95 s every 7.5 s on the pose clock, offset per render slot; nothing while running, with a phone or during a gesture. Serving: `Pose.sert`, set for the vendor from `serviceTendu`; `crepes.ts` draws the crêpe in the vendor's hand until the customer has it.
  - B313, T173: the customer reaches for it (`preneur` in `file-crepes.ts`); each bite takes 7 % off the filling, down to 20 % (`makeMorsures`); during a punch the crêpe shrinks away before the contact and comes back after (`crepeCachee`). `crepe-tenue.test.ts`.
- **Selfie from the wheel** (T129, B120; `selfie.ts`): no new pose field, `poseEmote` turns `E_SELFIE` into `Pose.selfie` from the pure rule `selfieEtape` (`shared/emote.ts`). Anything that takes the body stops it for good while the bubble stays (`selfiePris`); refused, bubble only, with a crêpe or the bat in hand. The box is drawn for the slots of `mainsSelfie`. The arm's weight goes through a smooth step, not an exponential; a selfie whose body is not posed for `SELFIE_ABSENT_MS` is over; the bubble rises 0.4 m with the arm (`bulleHaut`). The arm comes down in 0.25 s for a hug or a received gesture, 0.17 s for a strike given (T241). The bubble shader takes columns and rows from the atlas.
- **What is held is in the drawn hand:** `people.hand()` (`rendu.md`). The fingers do not hold (no finger bones).
- **Balloon** (`ballon.ts`): the hanging pose; a body that hangs has no heading of its own and blocks stance, braking, gaze and gestures.
- **Face** (`visage.ts`): blinks, expressions and gaze of the fallback profiles; eyes' angle capped at 0.32 rad for the shader. Pack bodies have no gaze or expression (`paquet.md`), except the sculpted heads, which read the six moods of `mine`, the blink, the gaze and the face at rest from here (T1230, T1340, `tete.md`). A gesture that needs the head still makes `libre` 0 there, as in `regard.ts`.

## Limits

- Phone: the player never holds one (B512). Same pose for everyone. At the game camera it reads as a bent arm and a bowed head. Not looked at: the moment the box appears or goes, a phone cut by a hit in the browser.
- Crêpe: other players' crêpes are not relayed, so neither is their bite. The phone correction measures the rest mesh against the hug's two-section trunk, not the dressed mesh. A punch thrown with the phone out or mid-bite is up to 0.9 cm off at contact at 60 Hz. No collision test of the vendor's hand against the counter. Not looked at on pack bodies: walking, the level switch, the player's bite.
- Selfie: the game camera does not turn to show the face (B322); the other hand keeps its stance. Not looked at: walking, a remote player's selfie, a selfie cut by a punch in the browser.
- Emotes: measured on bones in vitest only; the dance is a modest groove. No penetration test of the waving hand against the head. Pedestrians' answers are local to each phone. On the ten fallback profiles the eyes still turn by the full angle on top of the head.
- B313's crêpe (reach, bites, hidden in a punch) was checked frame by frame in vitest, not looked at in a browser. Nothing here on an iPhone.

## Files

- `personnages/` (T59b):
  - `selfie.ts` held crêpe or phone, selfie arm, huddle
  - `ballon.ts` hanging from a balloon
  - `visage.ts` blinks, expressions, gaze
- `personnages/telephone.ts` (T125: phone held in front of the chest, bowed head)
- `personnages/foule-telephone.ts` (T241: who in the ambient crowd holds a phone or takes selfies, when, which baked loop, and the list of phone boxes drawn by `crepes.ts`)
- `personnages/crepe.ts` (T125, B38: bite of the held crêpe, vendor's serving arm) and `personnages/deux-os.ts` (T125: `brasDroit`, right arm to a point by two bones on the rest skeleton; not a layer)
- `personnages/reaction.ts` and `personnages/empoignade.ts` (T1231, T1230: visible reactions of the body, hands gripping the other's shoulders; rules, limits and checks in `docs/domaines/comportements/reactions.md`)
- `personnages/emote.ts` (T119: wave and dance with the emotes) and `personnages/regard.ts` (T119: neck and head towards the person looked at)

## Checks

One line per test; what each proves in full: `histoire/gestes.md`, "Checks".

- `npx vitest run test/emote-geste.test.ts test/regard.test.ts` (T119, no browser, about 2 s, on `test/banc-pose.ts`, 120 and 60 Hz with the clock shifted by ±2 ms; `T119_MESURE=1` prints the figures). Emotes, 3 profiles: the waving hand rises above the head bone, the other stays down, the left one waves when the right holds a crêpe, an emote without gesture raises nothing …
- `npx vitest run test/telephone.test.ts` (T125, no browser, about 2 s, on `test/banc-pose.ts`, 3 profiles at 120 and 60 Hz with the clock shifted by ±2 ms; `T125_MESURE=1` prints the figures). Rule: pure and stable, slot inside its case, 9 to 19 s, mean share of 36 people within 30 % of the expected 5.8, never 18 at once, 33 of 36 take it out within ten minutes …
- `telephone.test.ts` also measures, on the ten profiles, the wrist against the chest front of the hug's body template, standing and walking: more than 5 cm (fails on the first pose: 6 profiles under it, 1.6 cm at worst). `npx vitest run test/telephone-jeu.test.ts` (T125): the game glue `telPed` with the real climbing state of `jeu/escalade.ts` and real pedestrians, the game world mocked …
- `npx vitest run test/main-tenue.test.ts` (T125 review, no browser): the committed pack's five models are loaded in the bench (`chargerPaquet`, in `banc-tenue.ts`: `lireGeo` and `people.modele`, as `paquet.ts` does; `test/paquet-commite.ts` gives tests the committed files at `PROCHES_VERSION`, so a new pack needs no edit there) … Also: `telephone.test.ts`, `telephone-jeu.test.ts`.
- `npx vitest run test/t241` (T241, no browser, a few seconds). `t241-pied`: every strike, hit and takedown standing equals the witness `temoin-gestes.ts` to the bit, and the kick after a half-turn; `t241-batte`: left hand and contact time; `t241-calin` (`peau-calin.ts`): depth of the forearm's skin in the clothes on the 25 pack pairs, closeness of the embrace, and the arm and face checks of `etreinte.mjs` …
- `npx vitest run test/crepe-geste.test.ts` (T125, B38, on `test/banc-pose.ts`, 3 profiles at 120 and 60 Hz, clock shifted by ±2 ms; `T125_MESURE=1` prints the figures). Bite: with a crêpe the wrist comes at least 12 cm nearer the head bone (30 cm from it, 49 to 54 cm when only holding), two or three times in 16 s, 0.6 to 1.45 s each, never without a crêpe nor at 4.5 m/s, also while walking with the walk's feet … Also: `crepes.test.ts`, `comportements.md`.
- `npx vitest run test/selfie-geste.test.ts test/selfie-jeu.test.ts` (T129, B120, no browser; `T129_MESURE=1` prints the figures). Pose on `test/banc-pose.ts`, 3 profiles at 120 and 60 Hz with the clock shifted by ±2 ms, stages from the pure rule: right hand at least 0.6 m higher than at rest and 0.24 m ahead of the pelvis, left hand where it was, back down at the end, phone in hand first …
- Also: `looks`, `visages` (expressions), `t5` and `calin` (hug and fall poses), `blob.test.ts` (generated data in step). Foot slide is measured by `anim` (12 cases with ceilings). `node test/t50.mjs <old page> [new page]` is not a check step: it only writes before/after sheets of starts, stops and the half-turn (`qa/t50/`).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `punch`, `kick`, `takedown`, `t44` (strikes and reactions), `ballon` (hanging pose), `crepes` and `t43` (crêpe, phone, selfie arm), `concert` and `densite` (crowd levels), `npc`, `ami`, `emote` (bubbles on heads), `demarrage`, `perf`, `charge`, `shots`, `regression`.

History, measurements and replaced versions: `histoire/gestes.md` (search it, do not read it whole).
