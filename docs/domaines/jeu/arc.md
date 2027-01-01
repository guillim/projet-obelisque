# Game: climb the Arc de Triomphe, then BASE jump (T1281 to T1284)

Owner, 31 Dec: on foot at the foot of the Arc, climb it as in a climbing video game; at the top a parachute is always there, to be put on after the climb; jump, and **open the parachute as late as possible**. Look and gameplay are left to us.

## The loop

1. **Foot.** On foot, within 2.5 m of an outer face of the Arc (or of a group's pedestal), facing it: the shared use button reads ESCALADER (`ajouterUsageMonter`, no new button). It works from the four sides.
2. **Climb**, 39 to 75 s for a first success, about 26 s for a good player (robots, T1281).
3. **Top.** Free walk on the terrace. The parachute stand is always there: S'ÉQUIPER (1 s). Stairs (as in the real one) bring back to the foot: DESCENDRE, a short fade. Never trapped up there.
4. **Jump.** Parachute on, within 3 m of an edge: SAUTER, three steps of run-up and the leap.
5. **Fall**, about 4 s. OUVRIR: a big button, and any tap outside the stick opens too (a reaction game). The score is the height at that instant: the lower the better.
6. **Canopy**, steered with the stick, soft landing. **Card**: height in metres to 0.1, medal, record, climb time; QUITTER only (owner, 31 Dec): no way back up from the card, a new jump needs a new climb.

## Climb rule

- **Holds, hand over hand.** The stick chooses the next hold in its direction within arm's reach (about 1.5 m); held, the climb flows on. SAUTER throws to a far hold (up to 3.2 m) and opens the shortcuts. Three lines per stage: safe (zigzag, on one side), straight up the middle (every second hold crumbles), quick (holds 2.75 m apart, leaps only, on the other side). The sides swap from stage to stage, so the good line has to be read. Two climbs per face, eight in all: on the four piles' groups of the great faces, and two on each small face.
- **Leap**: 0.2 of the breath, 0.11 with momentum (pressed within 0.15 s of the hand's arrival; mashing does not count). Nothing in reach with the stick held: the climb goes on, nothing is lost.
- **Help for the beginner**: after 0.35 s with no hold in the stick's direction, the hand takes the safe way up (or down); at the cornice, it pulls up without a leap after 0.8 s, slowly. Each fall since the last new ledge makes effort 20 % lighter, down to 40 %.
- **On a ledge** the stick sideways walks along five holds (`repos` with `vers` >= 0), to choose the next line.
- **Real architecture**, heights in `tools/lieux/commun/arc_etoile.py` (the T683 values win over `docs/details-arc.md`). Great faces: pedestal (rest at 5.9) → sculpted group → plain wall → impost band (rest at 22.25) → bas-relief 25.4 to 29.3 → architrave 33.3 → frieze 34.9 to 37.1 → **cornice, 1.5 m overhang** (hang by the arms, a leap to the lip, pull up; rest at 41, a real ledge) → attic and its shields to 48 → crest, pull up onto the terrace at 49.54. Small faces: courses of the wall instead of the group.
- **Breath gauge**: drains while hanging and at each leap, refills in 2 s on a ledge. Empty: the hands slip. Hanging still from full lasts 25 to 35 s. Crumbling holds (lighter, dust) give way after 1.5 s (`craque` 0.5 s before); the climber catches a hold below for 0.25 of the breath, or falls without it.
- **A fall costs time, not the climb**: back to the last ledge reached (to the ground from the first stage), on the existing non-graphic fall. Going down by the stick works; LÂCHER (`lacher`) is allowed on the first stage, below 6 m.

## Jump rule

- Gravity 9.81 with drag, top speed about 16 m/s: about 4.2 s from 49.54 m. Below 14 m, time stretches for my body only (about 0.6): 0.1 s is then worth 0.94 m (1.5 m at 20 m). The stick steers a little.
- **Valid from 4.0 m** (`H_MIN`). Between 4 and 6 m the landing is a roll. Under 4 m or never: « TROP TARD », the card says at what height and why; the canopy wraps the jumper in a ball of cloth that wriggles, then they get up. No blood, no injury.
- Medals: bronze ≤ 20 m, silver ≤ 12, gold ≤ 8, and the top one ≤ 5.
- The flight stays outside the Arc's box and within 30 m of its centre (inside the ring of bollards), so the landing is always on a free, walkable spot.
- Record in the device: `obelisque.arc.1` (lowest valid height, best climb time), bounds checked when read. No world board yet (B1700).

## Interface

`shared/arc.ts` (T1281), pure, deterministic, fixed substeps, no allocation per step:

- `H` (step, 1/120 s), `ARC` (centre, half sides, heights), `FACES`, `VOIES` (holds: `s` along the face, `z`, `d` out of the wall, kind `main`, `rebord`, `friable`), `voieSous(x, y, h)`: the line under the player or -1.
- `Grimpeur`: `voie`, current and next hold, `k` (0 to 1 of the move), `geste` (`approche` from the ground to the first hold, `tient`, `main`, `saut`, `retablit`, `repos`, `glisse`, `tombe`), `souffle` 0 to 1, last ledge, clock, `chutes`, `casse` (broken holds, by `Prise.bit`), `issue` ('' running, 'sol' back on the ground: put the walker at `piedVoie(g, out)`, 'haut' on the terrace), `evts` (`EVT_GRIMPE`). `nouveauGrimpeur(voie, x, y)`; `stepGrimpe(g, { x, y, saut, lacher }, dt)`; `ouGrimpe(g, k, out)`: body position, heading, height, both hands and both feet in game coordinates (`nouvelOu()` makes `out` once).
- `Saut`: `etape` (`elan`, `chute`, `ouvre`, `voile`, `roule`, `boule`, `fini`), position, speed, heading, `ouvert` (height at opening, -1 before), `evts`. `bordSaut(x, y, h)`: the face to jump from, or -1; `nouveauSaut(x, y, face)`; `stepSaut(s, { x, y, ouvrir }, dt)`; `noterSaut(s, out)`; `EVT_SAUT`, `MEDAILLES`. Record: `CLE_RECORD_ARC`, `lireRecordArc(text)`, `mieuxArc(record, height, time)`.
- `evts` lasts one call: read it after each step. Buttons count on the press, not while held.
- `surTerrasse(x, y)`, walkable rectangle and obstacles of the terrace, place of the stand (`SAC`) and of the stairs (`ESCALIER`), on the north-south axis. T1283 draws them exactly there. `tenirTerrasse(p, r)` keeps a walker inside; `ESCALIER.bx, by` is the free exit on the ground.

**Positions of the terrace (game coordinates, m; in `shared/arc.ts`, first commit of T1281).** `TERRASSE`: walkable rectangle centred on `ARC` (-2124.7 ; -3.5), half sides 10.605 (x) and 21.91 (y), at 49.54. `SAC`: stand at (-2124.7 ; 2.5), 1.2 × 0.8 m, 1.5 high. `ESCALIER`: stair hut at (-2124.7 ; -15.5), 3 × 4 m, 2.4 high, door to the north. Nothing else over 0.3 m (parapet included: the run-up crosses the edge on any side) unless it is added to `OBSTACLES`.

**Holes closed (T1283, pack `etoile` v13):** tops of the four pedestals (5.9), of the impost (22.25), of the architrave (34.9), of the cornice (40.75 to 41) and of the crown moulding (49.0), drawn above a camera height of 5.5 m. The terrace, the roofs and the city show by themselves with the camera's height (`haut`, `docs/lieux/moteur.md`): the game calls nothing.

Drawing (T1282) reads plain numbers, never the rule: see "Drawing" below. `arc-vue.ts` fills them.

**In the client (T1284).** `jeu/arc.ts`: pure steps `non`, `grimpe`, `terrasse`, `equipe`, `saut`, `pose`, `note`, `fondu`. `jeu/arc-vue.ts`: buttons, cameras, gauge, altimeter, card, sounds, my place at each step (no walker collision up there). While the game holds, the player is sheltered and locked (`setAbri`, `setVerrou`), vertical drag is consumed at every frame (T1285), and the coins, the rides and the vehicle button are off.
- **Every way out ends in `sortir()`**, on the ground, outside the stone, buttons back: LÂCHER or a fall (the ordinary fall of the game, away from the wall), DESCENDRE on a ledge or at the stairs, QUITTER, map teleport (`quitterArc` in `teleport.ts`), moved more than 3 m by someone else, no longer on foot, laid down or caught in spite of the shelter, page hidden a second time in the air. `sortie()` resets field, camera and ESCALADER (T1292).
- **Page hidden** in the run-up or the fall: once per climb (T1292), back at the edge, bag on (a call received); the next time, `sortir()` to the foot, no card or record. Under the canopy, on the wall and on the terrace the game waits.
- **Cameras:** `filmer()`, relative to the body. It rises with the climber at the last pull-up and slows for the change to the terrace one. The height thresholds of the pack (5.5, 12, 42 m) are each crossed once going up and once coming down. The entry starts from the last picture before the button (the ordinary camera, pushed by the wall, would otherwise step back 2.3 m in one frame); 0.45 s back to the ordinary camera on leaving. Fall: +12° of field.
- **Map opened, tab asleep or server lost on the wall:** the climb waits or goes on, same hold, buttons there; the bag stays on its stand after S'ÉQUIPER (the worn one is orange).
- **Phones play in landscape** (`#rotate` covers portrait): the portrait branches exist, nobody sees them on a phone.

**Seen by the others:** height rides on `fy`; the server clamps it to `H_PIEDS_MAX`, 52 m only for a step it admits. One optional field, `st.ar` (`ETAPE_ARC`: 1 climb, 2 terrace, 3 fall, 4 canopy, 5 `boule`: rolled in the cloth on the ground), carries the step; the server returns it in the snapshot in the place of `cp`, which nobody reads for a walker, so nothing grows for anyone else and `PROTO` does not move.
- **Old page:** sends no `ar`, stays on the ground; it draws a player of the Arc as an ordinary walker at the right height. **Old server:** ignores `ar`, clamps the height to 2.3 m; the others see a walker at the foot of the wall.
- **Nobody on the ground touches a player of the Arc, nor the other way round** (punch, kick, hug, takedown, car, traffic, tag): the server refuses as soon as `ar` is not 0, so from the first hold. **`etapeAdmise` (T1285)** turns `ar` into 0 where the step is impossible: climb within reach of the stone, terrace at its height, the rest inside the jump's circle and above 3 m, or 4 s after. Between two players on the terrace only the tag game works.
- **Wired (T1284):** `jeu/pas.ts` sends `ar` and `fy`; `jeu/rendu.ts` reads the step in `r.cp` when `r.m` is 0; `meBody.fly.alt` holds the player's height and `sur` is 0, so punch, takedown and cars leave the player alone. Only the first three remote jumpers get a bag and canopy; no step received: an ordinary walker.

## Drawing

Metres, radians, seconds. **Two height references:** in `VueArc`, heights (`mains`, `pieds`, `vz`) are above the same drawn ground as `Pose.lift` (which is the height of the feet); in `arc-objets.ts` (`prises`, `sol`, dust) they are world heights.

- **Body** (`grimpeur.ts`): one `VueArc` per person (`creerVueArc()`), rewritten each frame and passed as `Pose.arc`; none = walker. `Pose.h` faces the wall. Inputs: `geste`, `k` 0 to 1, `t` seconds since the step began (on the wall, any steady clock), `souffle` (arms tremble under 0.35), `bouge` (moving hand: 0 none, 1 left, 2 right, 3 both), `pend` 1 when the feet hang (cornice), `vire` -1 left to 1 right, `vx vy vz` and `voit` (next hold looked at), `mains` and `pieds` (left xyz, then right xyz).
- **Gestures:** wall `ARC_TIENT`, `MAIN`, `SAUT`, `RETABLIT`, `REPOS`, `GLISSE`; jump `ARC_SAC` (k over 1 s), `ELAN`, `CHUTE` (reads `t`), `POIGNEE` (0.25 s), `OUVRE` (0.7 s), `VOILE`, `POSE` (0.8 s), `ROULE` (1.3 s), `BOULE` (4 s, the person is standing again at the end).
- **Objects** (`arc-objets.ts`): `creerObjetsArc(scene, people)` once at load. `prises(n, xyz, normale, sorte)` once; `montrer(debut, n)` the face in use; `viser(i, t)` halo on the next hold, -1 none; `cedee`, `eclater` for a crumbling hold. After `people.pose`: `equiper(place, rank, vue or null, sac, sol, t)`, place 0 for the player and 1 to 3 for the others; `ranger(place)`; then `maj(t)` once per frame. `poussiereArc(effects, x, y, z, force, nowMs)` reuses the existing puff.
- **Remote player:** `vueDeLoin(vue, pas, depuis, x, y, haut, h, t)` with `LOIN_MUR` 1, `LOIN_TERRASSE` 2, `LOIN_CHUTE` 3, `LOIN_VOILE` 4, `LOIN_BOULE` 5; `depuis`: seconds since this page saw the step begin. False: draw a walker. Hands go from point to point of a fixed grid of the wall, not to the real holds.
- **Sounds** (`audio-arc.ts`): each frame `sonArc(speed, height, voile 0 to 1)` and `coeurArc(height, t)` (falling only, under 14 m); one-shots `mainPierre`, `elanArc`, `glisseArc`, `pierreFriable(avant)`, `enfileSac`, `claqueVoile`, `touchArc`, `tasDeToile`; `finSonArc()` on leaving.
- **Cost:** 3 meshes at most: marks 1 call (43 triangles per hold shown), halo 1 (120), bags, canopies and cloth of all four people 1 (one person: bag 276, canopy 804, cloth heap 1,200, stone shards included). No new shader program at load (`test/elague.test.ts`): marks and bags are instanced meshes of ONE copy (`seul`), since the scenery has its smooth vertex-colour program in instances only; a plain mesh linked three more. The bag and canopy material also carries the scenery's ordinary key (`|devant`, same text) but is never registered for the dither, which would pierce them. Marks are one merged geometry: three shapes in one call.

## Tasks

| Task | What | Files |
|---|---|---|
| T1281 | the rule, its robots, the server's height | `shared/`, `server/` |
| T1282 | poses, parachute, holds, sounds | `personnages/`, one drawing file in `jeu/`, one `audio-` file |
| T1283 | the terrace and Paris seen from 50 m | `tools/lieux/`, pack `etoile`, `zones/` |
| T1284 | steps, buttons, cameras, gauge, altimeter, card, texts; whole loop played once | `client/src/jeu/` |

## Budgets

- On the ground nothing changes: what belongs to the climb and the top is created at load, hidden, and shown only near or above. No full-screen pass, no new light.
- From the foot to the top: at most 60,000 triangles for the place in the worst direction, the city included (T1285, `docs/lieux/moteur.md`; player and sky come on top), and 150 draw calls; at most 1 extra texture of 512.
- Cost on the wall: at most 4 extra calls.

## Limits

- If the groups of the Arc are redrawn, `arc-relief.ts` must be redone: the mesh check fails first.
- Played by a script through the real buttons, at 844 × 390 (T1284), never by hand or on a phone.
- Sounds not heard. In the landing roll the seated frame floats slightly above the ground.
- The lines vanish when the jumper rolls or is under the cloth; the canopy does not collide with trees or walls.
- **Tag game kept as is (owner, 31 Dec):** a « chat » up there cannot touch the ground players; no rule passes the role after a delay.

## Files

- In `shared/`: `arc.ts` (rule), `arc-relief.ts` (relief depth of the four groups, 29 × 53 values each, generated from `tools/lieux/commun/figures/arc-etoile-groupes.png`), `server/index.ts` (`st`, `low`, `chatSepare`), `client/src/net.ts` (the step is not interpolated).
- In `client/src/jeu/`: `arc.ts` (steps), `arc-vue.ts` (everything shown), `actions/arc.ts` (its button).
- `grimpeur.ts` (climber and jumper, in `client/src/personnages/`), `arc-objets.ts` (bag, canopy, cloth, holds, in `client/src/jeu/`), `audio-arc.ts` (sounds).

## Checks

- `client/test/arc.test.ts` with the robots of `arc-robot.ts`: hands and feet within 8 cm of the mesh of the pack, climbs, falls, limbs without a jump between frames, jumps from the four sides, 30/60/120 images, no allocation, record.
- `client/test/arc-vue.test.ts` (no browser, the real rule under a fake page): the whole loop by the buttons, record stored and read back, too late and never opened, four families of exits at eight moments, 40 random games.
- `client/test/arc-serveur.test.ts`: the real server, height and step, every gesture between the ground and the wall.
- `test/arc-dessin.test.ts` (no browser): hands within 3 cm of reachable holds, out-of-reach targets, a gesture cut by another at 120 Hz, remote steps, lines at the shoulders, calls, no allocation.
- `test/arc-sons.test.ts` (no browser): wind, heartbeat, loops made once and stopped.
- `classes-body.test.ts` (T1288): no `<body>` class is bare in `index.html` (`.vol` faded the jump).
