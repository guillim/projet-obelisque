# Characters: standing, stances and weight shift (`personnages/maintiens.ts`, `aplomb.ts`, the standing part of `pieds.ts`; stances written in `tools/anim/retarget.py`)

How a full body stands still: player, relayed players, detailed pedestrians. The standing ambient crowd (attitudes, talk) is in `attitudes.md`; steps, stops and foot planting while moving in `marche.md`; the layer contract in `rendu.md`.

## Rules in force

- **Nobody holds the clip pack's guard** (T73): a standing person puts the weight on one leg, arms hanging close with a soft elbow, changes leg now and then, and after a few seconds may take an arm stance (hand on hip, both hands on hips, hand at the pocket, hands behind the back, arms crossed). Stance, timing and side are drawn per person so neighbours differ.
- **Stances are clips written offline** (`tools/anim/retarget.py`, `posture`, table `POSTURES`, on the profile 0 skeleton): `pose_appui`, `pose_hanche`, `pose_hanches`, `pose_poche`, `pose_dos`, the passing pose `pose_passe`, and the three idles rewritten the same way (`idle` is also the ambient crowd's idle row). The feet are the same in every stance and its mirror (`ECART`, `OUVERT`): **changing stance never moves a foot.** Mirrored copies are made by the client (`miroir`, `squelette.ts`). The raw clip pack is not on the machine: `retarget.py` cannot be rerun here, later work is computed on the pose (`aplomb.ts`).
- **Who stands how** (`maintiens.ts`, a helper of `locomotion.ts`, not a layer): one stance at a time from the person's key and a time slot; the weight stance swaps leg every 9 to 16 s; arm stances last 17 to 27 s (`GESTES`; −1 keeps the weight stance). On 70 % of the stops (`TOT`) the arm stance comes as the person stops, otherwise after `IDLE_WAIT`; a player (`Pose.sobre`) appears in the plain weight stance and waits `SOBRE_WAIT`. Everything is a weight in the clip mix, so gestures, hug, held objects and falls play over it.
- **Arms let go in `LACHE` s at the first step** (step `BRAS`): mixed with the walk they dropped in a tenth of a second.
- **`Pose.maintien` forces a stance** by rank through the same passage; `Pose.maintienT` (T120, B197) gives the place in the forced stance's loop, the one the crowd body plays (`docs/domaines/comportements.md`). An imposed place goes on by itself when no longer imposed and catches up at `RATTRAPE` (0.3 per second) when it comes back (T241).
- **A change of stance is a passage, never a plain blend** (T73 review): per person from, to, progress. A change that touches "hands behind the back" passes by `pose_passe` (`DETOUR`); stances with the hands in front of the chest (crossed arms, talking) are entered and left only through the plain weight stance (`relais`), in two passages. Checked on every ordered pair by `test/postures.mjs`.
- **Same stance on every phone for a player:** the draw uses the network id and the shared clock (`Pose.cle`, `Pose.heure`, set in `jeu/rendu.ts` online; `concertClock`); offline and for pedestrians the local slot and the pose clock.
- **Both feet flat when standing** (`pieds.ts`, `fG`, `dyF`): each ankle is brought to its rest height by the leg solver; a foot lifted more than 8 cm (small step, kick) is left free.
- **Standing stance computed on the pose** (T272, `aplomb.ts`, order `APLOMB`: after the grounding, before the feet). Three shares, given back separately.
  - **Feet:** the layer only asks (`Ctx.ecart`, `ouvG`, `ouvD`); `pieds.ts` adds an outward shift `fE` and a turn-out `fV` and changes them **only while the foot is in the air**, at the start of a small or braking step, or on a new person. A held foot keeps both: neither the coming nor the going of the stance slides or pivots a foot.
  - Half-spacing per body is `ecartDe`: 0.79 of the shoulder half-width, capped by `APLOMB.ecart` (0.165 m); the crowd's attitudes use the same function (T1023). Wider on the women's bodies read as gunslingers.
  - A foot more than `APLOMB.pas` (1.5 cm) short of its place steps there after 0.5 s standing (`attente`, `Ctx.pas`); a short step never lifts under 3 cm (`LEVE_MIN`: lower, it read and measured as a slide). The ordinary small step triggers at 12 cm.
  - **Body:** the supporting side is read on the pose and followed at a bounded speed; a stance whose pelvis is centred gets a fixed side per person. No leg longer than 0.998 of its length.
  - Given back fast to a gesture that takes the body (`act`, dance, bat swing, huddle; hug and lull at their own pace through `Ctx.calin`, `Ctx.berce`) and returned at `RETOUR` (0.8 per second: faster, the pelvis ran under the feet). Nothing is given to a gesture on someone who falls, hangs or climbs (`ACT_FALL` must not change a forward fall).
  - **Chest and arms** (tilt, breathing, sway, hanging arm off the body) are also given back to one-arm gestures (wave, selfie, phone, serving arm).
  - **In a hug** the layer asks for no spread and no turn-out (`Ctx.large` of `calin.ts` rules): feet interleave only at one common width with straight feet. One spread for all bodies inside the hug was tried and dropped.
  - Off on a blocker (fall, hold, balloon, sliding, climbing, standing on a car, concert loop, feet off the ground), above a movement share of 0.6, and for `Pose.loin`.
- **A gesture that cuts in** (T241): the glance ahead of the phone is limited to 4 per second (`VIF`, `telephone.ts`); the selfie arm comes down in 0.25 s for a hug or a received gesture, 0.17 s for a strike given (`selfie.ts`); detail in `gestes.md`.
- Members of a walking group that stopped to chat talk with their hands (`Pose.parle`, set in `jeu/rendu.ts`).
- **No closure and no `for…of` in a layer step** (T1431): each creates an object per image until V8 has optimised the code, and a warm allocation test does not see it; loop by index, and measure with the optimiser off (`maintiens-alloc.test.ts`).

## Limits

- Hands are not shaped per stance: the hand at the pocket rests on the thigh, hands behind the back overlap; hand positions come from profile 0 and can float or sink by about a centimetre on other bodies (not measured). The penetration test's body is an ellipse from the skeleton, not the mesh. T73's stances were not checked on the pack bodies.
- Pedestrians are simulated on each phone: two players see them in different stances; two phones whose clocks differ by seconds can show a player in different stances for a moment.
- T272 was looked at on stills and strips in software rendering, not every frame; that no planted foot slides is known from the bench only. After a hug each takes two small steps back to the spread (kept, T1023). A foot keeps the turn-out it landed with until its next step (B591). A creeping walk keeps part of the spread. The fallback profiles get the stance but not the painted volume nor the sneakers (B590, `tenues.md`).
- No phone-in-hand stance. Frame time not measured; never on an iPhone.

## Files

- `personnages/` (T59b):
  - `maintiens.ts` its helper, not a layer (T73: standing stances, who takes which, the passage from one to another)
- `personnages/aplomb.ts` (T272: the standing stance computed on the mixed pose: weight shift, arms off the body, breathing; asks `pieds.ts` for the feet's spread and turn-out through `Ctx.ecart`, `ouvG`, `ouvD` and for the settling step through `Ctx.pas`; `ecartDe` gives a body's half-spacing)

## Checks

One line per test; what each proves in full: `histoire/debout.md`, "Checks".

- `npx vitest run test/maintiens-alloc.test.ts` (T1431): letting a stance go at the first step creates no iterator (optimiser off).
- `node test/postures.mjs` (T73; `--vues` writes `qa/postures/`; a page given as argument is measured instead: the pre-T73 page fails 6 checks, the first T73 commit e722919 fails 4): 36 standing people at five instants (share of neighbours in the same stance, number of distinct stances), wrist under the shoulder on the 10 profiles; 12 people through standing 20 s, start, stop, interrupted start, punch, cut punch …
- `npx vitest run test/corps.test.ts` (T124, no browser, about 1 s; `T124_MESURE=1` prints every figure; same bench as `arrets`): B310, 60 people stopped at drawn places and headings, standing from the start or after 3 s of walking: the stride phase reads one value, 0.25 or 0.75, from 10 to 14 s (39 of 60 still turned before). B263, at 120 and 60 Hz …
- `npx vitest run test/t241` (T241, no browser, a few seconds). `t241-pied`: every strike, hit and takedown standing equals the witness `temoin-gestes.ts` to the bit, and the kick after a half-turn; `t241-batte`: left hand and contact time; `t241-calin` (`peau-calin.ts`): depth of the forearm's skin in the clothes on the 25 pack pairs, closeness of the embrace, and the arm and face checks of `etreinte.mjs` …
- `npx vitest run test/t272-aplomb.test.ts` (T272, no browser, about 3 s; `T272_MESURE=<file>` writes the figures instead of judging). On `test/banc-pose.ts`, the control is the same person with `loin` (the layer does not apply), so every bound comes from the same run: profiles 0, 2, 7 and the five pack bodies, both sides …

History, measurements and replaced versions: `histoire/debout.md` (search it, do not read it whole).
