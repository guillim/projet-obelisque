# Concert: stage, backdrop, audience, joining it, standing crowd's reactions (`shared/concert.ts`, `shared/foule-humeur.ts`, `comportements/concert-public.ts`, `client/src/concert.ts`, `concert-fond.ts`, `concert-coulisses.ts`, `decor/public-nuit.ts`)

The stage and its 150 spectators, how a spectator leaves the crowd, pedestrians who come and watch, how standing people react to a push or a fight, and the night audience of the robot stage. Crowd bodies: `foule-corps.md`; levels, shadows: `foule-niveaux.md`; stances and the way out of a crowd body: `foule-poses.md`. The ambient crowd: `ambiance.md`.

## Rules in force

- **No per-spectator mind (T24).** A spectator (or an ambient person) becomes a pedestrian only while someone acts on it, through `promote()`, in one of **six reserve pedestrian slots, not raised**; then it goes back to its place (`shared/concert.ts`: 150 places, pushing and return). Who gets a slot when they are short: `memoire.md`; three always stay for the player (`PUBLIC_RESERVE`). Spectators, crêpes and crowd reactions are local to each phone.
- **Standing crowd reacts (T114, B42, B43; `shared/foule-humeur.ts`, run after `stepAmbient` and `stepCrowd`).** For spectators and standing ambient people; walkers keep their own steering.
  - Displaced faster than 0.15 m/s (0.05 once started, held 0.25 s) a person plays the walk loop, its cycle following the ground covered (backwards when stepping back), and turns at 5 rad/s to the body in contact.
  - Around anyone staggering, down or held (pedestrian, person out of the crowd, the player; another player only when lying), only the `VU_MAX` = 15 nearest standing people within `VU_BAGARRE` = 3 m watch; troubles closer than 3 m to each other count as one. They stop after 0.1 to 0.6 s of their own, turn, and resume 2 to 3 s after it ends.
  - A full spectator dances only in the three concert loops; walking or watching it takes its own stance and `raccord.ts` fades the change (`poseSpectateur` in `personnages/foule.ts`); **a dance takes the arms back from a stance at once** (`maintiens.ts`: releasing gradually made a hand jump 47 cm in a frame). A crowd body switches loop at once, staggered by the delays.
  - `noterRepos`: a reserve place notes its rest heading and loop when a zone fills it.
- **Joining the audience (T311, T351; `comportements/concert-public.ts`).** A lone pedestrian or a whole walking group walks to free places at the edge of the audience, watches and dances 25 to 60 s, walks back and takes another goal.
  - Only with `goals.public` (set in `jeu/monde.ts`): without it the goal is never tried and draws nothing. Its draws come from their own stream (`Goals.rc`) and a leader tries it with `groupe.p` = 1: the other goals' draws and the digests do not move.
  - Places: an arc 8.75 to 9.25 m from the front of the stage, ±1.2 rad, 0.85 m apart for a group. Free = nobody of any crowd, no pedestrian, no other joiner, no player on foot (`goals.autres`) within 0.75 m. Every way stays 0.6 m from every spectator place, off the carriageway (one point per metre), clear of statics and night pieces (`barreLaNuit`), and passes the dry walk (`voie.ts`).
  - `AU_CONCERT_MAX` = 6 people with followers, `LOIN_MAX` = 3 from beyond `CONCERT_PRES` = 70 m, where a try is made 12 % of the time (`LOIN_P`). A group goes 35 % of tries, only if every member is standing, free, within 4 m and nobody's friend.
  - The leader carries the goal, followers get orders from it (`suitMeneur`, then each his place); he waits up to 25 s for one who is down or behind; the time starts once all have arrived (12 s at most); they leave together.
  - A follower who becomes the player's friend, queues or is taken elsewhere makes the group give up only on the way there or in the audience; on the way back the leader walks home with whoever can follow (T353).
  - Concert-goers are not called to the crêpe queue, on the way back either (`versLeConcert`, `jeu/pnj.ts`): the truck stands on their way.
  - Interrupted near the audience, once free he walks home around it (`rentre`, `AUTOUR`: shortest point of a wider arc); a start pushed against a spectator may only move away from him. `npcCalm` (`goals.calme`): nobody sets off, whoever is there goes home.
  - He stays an ordinary pedestrian for every hit, hug or takedown. The dance is drawn by `jeu/rendu.ts` (`auPublic`: one of the three concert loops on the music clock).
  - Whoever walks back to a seat or place from a reserve slot separates from pedestrians (`sep`, `jeu/foule.ts`).
- **Backdrop (T92; `concert-fond.ts`, `toileDeFond`).** An original poster drawn by code: sun in the bands of its glow, the obelisk in silhouette before Paris roofs, three waves. No text, logo or brand, and **never radiating rays around the disc** (the first version read as a wartime naval ensign).
  - Not a texture: flat vertex-coloured triangles in nine layers `TOILE.pas` = 14 mm apart, merged in the stage geometry: no draw call, texture or program. No two triangles of a layer overlap; the layer gap must stay above the depth precision at 305 m, the farthest point of the square (d² / (0.5 × 2²⁴) m: 11 mm); the black cloth is 4 cm behind.
  - Material class `MAT.ecran` of `vcMetal` (`lumiere.md`): emits 0.3 of its colour by day, 1.3 at night; stage light lenses and the warm strip use it. Colours stay under a linear luminance of 0.75 (test).
  - The composition is off-centre on purpose: the singer stands between sun and obelisk.
- **Stage back, front and underside (T443; `concert-coulisses.ts`, called at the end of `stageGeo`).** Everything is in the stage's merged mesh. **Nothing goes outside the solid footprint** (test): it is the box that opens as one piece in front of the player (`OBJETS`, `decor/devant.ts`). The black cloth stays whole: `cachee` hides the audience behind it. No band name or logo.
- **The singer follows an opening (T296):** when the stage opens entirely in front of the player she is hidden, not posed (`emporte`, `decor/devant.ts`), and comes back with the stage.
- **Audience of the robot stage (T443; `decor/public-nuit.ts`).** `ajouterPublic` adds the 24 dancers to the concert crowd's own meshes, between `begin()` and `end()` in `concert.ts`, only while `PUBLIC.on`. **Draw calls are the constraint:** each body model in view costs one, plus one for its hair at the fine level, so they use four models (h1, f1, f2, h5) and only h1 and f1 may be fine. Levels by distance and rank (`niveauPublic`, 1 m margins), silhouettes beyond 72 m; thinned by the guard like the concert audience. Hands go through `PUBLIC.mains` to the light sticks of `decor/festival.ts`. They cannot be hit, hugged or drawn out (solid circle).
- **Hidden behind the screen (T391):** spectators and passers-by behind the concert screen are not drawn but go on living; a test that looks for a drawn person must not put its camera behind the screen.

## Limits

- Joining (T311, T351): the 200 ambient people never join or dance (B692); pedestrians across a road never come; a follower at the edge may brush the last row; local to each phone (B41); frame time not measured; not seen on an iPhone.
- Reactions (T114): the cap of 15 holds for a trouble that stays put; one that travels has up to 30 people looking at once; two troubles about 3 m apart make some watchers turn back and forth. Another player's stagger is not seen (only lying). Transitions of full people are bounded in vitest only; a crowd body's loop change is a cut.
- Backdrop (T92): it does not move (a brightness pulse with the music was refused by the owner, B227); it glows at night but adds no light, so singer and front rows stay in silhouette. The hanging speakers have no baked ground shadow.
- Singer (T296): she leaves in one frame, at mid-fade.

## Files

- `shared/comportements/concert-public.ts` (T311, T351: the goal of joining the audience, alone or in a group, and the way around it) and `comportements/public-spontane.ts` (T311: spontaneous hugs with spectators).
- `concert.ts` (stage, singer, concert crowd); `concert-coulisses.ts` (T443: back, underside and front depth of the stage)
- `decor/public-nuit.ts` (T443: audience of the robot stage, soft shadows of the festival's elephants and cyclists)
- `foule-humeur.ts` (T114: steps and turn of a pushed person, watching a fight nearby)
- `concert-fond.ts` (T92: the stage backdrop, a poster in vertex-coloured triangles)
- Entry points and places in `shared/`: `peds.ts`, `but.ts`, `npc.ts`, `friend.ts`, `crepes.ts`, `camion.ts`, `concert.ts` (stage, 150 places, pushing and return).
- Also named in the rules above: `client/src/concert-coulisses.ts`, `client/src/decor/public-nuit.ts`, `client/src/ornements.ts`.

## Checks

One line per test; what each proves in full: `histoire/concert.md`, "Checks".

- vitest `t311-cas-banc.ts` and `t311-groupes.test.ts` (T311, T351, the real `jeu/pnj.ts` and `jeu/foule.ts`, `T311_LONG=1` for the five seeds of 20 minutes, `--disableConsoleIntercept` to read the figures): arrivals and departures, six at most, groups go, nobody stuck or through anybody; no free place; place taken on the way; coming from the side; hit, hugged, taken down, knocked by a car … Also: `noel-foule.test.ts`.
- `concert-fond.test.ts` in vitest (T92, 6 tests: the banner stays in its frame, in layers `TOILE.pas` apart and that gap is larger than the depth precision at 305 m; every triangle faces the audience and carries `MAT.ecran`; the glow covers the whole banner, corners included; inside each of the nine layers no triangle overlaps another, on a 1 cm grid; the nine layers are there and the waves run edge to edge) … Also: `jeu/monde.ts`, `decor/nuit.ts`.
- `node test/concert.mjs` (concert: stage, singer, crowd views within the triangle and draw-call budgets, the crowd opening and closing around the player, punch, kick, takedown and hug on spectators who then return, a pedestrian and a car pushing, the perf guard thinning the crowd, the far crowd mesh, 21 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `densite-vie`, `selfie`, `npc`, `friend`, `crepes`, `concert`.
- `t443.test.ts` in vitest (T443): rays shot at the stage and the mosaic from behind meet pale, uneven surfaces and no hole; nothing of the stage outside its solid footprint; the festival audience inside its circle, shadow on the ground while hopping, four models at most and two fine ones, no change of level within ± 0.2 m of a threshold; a cyclist seen end-on has shoulders and a body; sticks at the hands.
- `foule-humeur.test.ts` in vitest (T114: a pushed spectator steps and turns then returns; neighbours of a fight stop, look and resume, not all on the same image; a group leader on the road leaves; nobody inside a festival piece; a walker caught up from behind; each group fails without its fix)
- Also (what each proves: history): `foule-raccord.test.ts`, `t296.test.ts`, `t391.test.ts`.

History, measurements and replaced versions: `histoire/concert.md` (search it, do not read it whole).
