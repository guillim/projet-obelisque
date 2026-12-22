# Domain: game loop, actions between people, interface, social

Read in full before editing the paths that the table of `CLAUDE.md` sends here. Server side of the actions: `reseau.md`. Drawing of a gesture: `personnages.md`. New decisions, limits, files and checks of this domain are written here, in the same commit as the code.

## What is in the game

- **Actions between people, same rules for everyone** (player, other player, pedestrian): hug (lull 5 s; a hugged pedestrian becomes a friend who follows and defends you 2 min), punch, kick, ground takedown for two with a hold (the 5 s takedown cooldown counts from the end of the hold, B131), car hits. Punches and kicks vary (T44, `shared/coups.ts`): five punches (jab, cross, lead hook, uppercut, body shot) and three kicks (front, roundhouse, low), never the same twice in a row, chained into combos when pressed within 1.3 s, each with its own hit reaction (head back, head left or right, chin up, doubled over, knee buckling); reach, cooldown and effects do not change, the variant is the `c` field of the `punch`, `kick`, `npc` and `guard` messages. Pedestrians answer only when provoked, sometimes as a group. Non-graphic: everyone gets back up. Hug and fall poses checked close up (T5, 21 Dec: hug arms by IK, the lying body keeps its fall heading, no jump at fall end or get-up start).
- **Social:** eight emotes in bubbles, tag game. Start screen (T35, 19 Dec; T54, 20 Dec: no instruction cards, two very large buttons, credits line thanks Guillaume Lancrenon; no ⚙ or settings panel for players, the fps/network/lap-board readouts show with `?debug` in the URL): JOUER starts solo at once with no pseudo and no connection; SE CONNECTER asks for a typed pseudo (owner's choice, replacing the 18 Dec generated-names-only rule: 2–16 characters, letters with accents, digits, space, hyphen, apostrophe; one sanitiser `cleanName` for client and server; no bad-word filter, to decide before any public server), then joins, with a clear message and a solo fallback when no server answers.
- **Places:** a small concert (stage, singer, 150-spectator light crowd, procedural music), a crêpe truck with vendor and queue, heart helium balloons that lift you to 10 m; lap timer and 14 coins.

## Decisions

- **Punch (T13):** button on foot, reach 1.4 m in front, cooldown 0.8 s; the target staggers and is pushed back about 1.1 m (was 1.5 m), and a third punch within 3 s of the first of the series knocks it down (sit-and-roll fall, same get-up as a car hit). The attacker steps in (up to 0.8 m) toward a target slightly out of reach, so a standing attacker who only turns can chain three punches. A player lulled by a hug is immune to punch and takedown. Clips from the CC0 pack (`Punch_Jab`, `Punch_Cross`, `Hit_*`, B14). Server checks range, cooldown, ±80° cone, lull and takedown immunity.
- **Takedown (T14):** different from the hug: the target is on the ground for 3 s (hug lull is 5 s standing), then gets up; after getting up it is immune to punch and takedown for 1 s (owner, 17 Dec; was 6 s). Range 1.3 m, cooldown 5 s, both bodies turn to face each other. Non-graphic. (Since B131 the 5 s count from the end of the hold; since T28 the takedown is a ground hold for two.)
- **Kick (T20):** its own button, PIED (owner, 17 Dec). Same cone as the punch, reach 1.6 m (`KICK_REACH`) plus a step in of up to 0.5 m, contact 0.3 s after the press, the attacker is held 0.7 s, cooldown 1.2 s, separate from the punch's. The target is pushed back 1.8 m and staggers; a target already staggering (from a punch or a kick) falls; otherwise the kick counts in the same series as punches, and the third hit within 3 s floors. Values in `shared/kick.ts`.
- **Strikes on someone on the ground (22 Dec, asked by Paul, no task number yet).** The nearest person in front may be lying down: the kick then stamps downwards and the punch goes down on one knee (`K_SOL`, `P_SOL`, never drawn at random: the target decides), aimed at the nearest point between chest and legs, never the head. Before, they passed over. The person slides a few centimetres and starts; they get up at the same moment as without the strike, and it counts in no series, so nobody can be kept on the ground. Held or just-released people stay protected. Same functions for any body (`beginSol`, `solLands`, `auSol`); pedestrians do not choose a lying target by themselves. Online the server relays it as `k` 3. Computed poses in `personnages/sol.ts`; check `node test/ausol.mjs` (sheet `qa/ausol/`, outside Git; 7 checks) and `ausol.test.ts`.
- **10 s rule (T19):** after an action a pedestrian waits at least 10 s, plus a random 0 to 6 s, before its next one (`NPC_CD`, `NPC_CD_RND` in `shared/comportements/esprit.ts`), and two strangers never attack the same target at once (`attacked`; only a provoked group may, three at most). Details in `comportements.md`.
- **Emotes, never text chat** (owner, 17 Dec, T23: "Using emotes instead of text chat. This removes most of the moderation burden."): eight fixed emoji, shown 3 s, at most one per second and per person, checked by the server too. The typed pseudo (T35) is the only free text others see.
- **Heart balloon (owner, 17 Dec, T25):** lifts to 10 m, about 8 s of drift at walking speed, then a slow automatic descent (1 m/s) onto the feet; the post gets a new balloon after 60 s; a hit makes you let go; no car can be entered while flying; never over the façades or out of the map. Pedestrians may take one too.
- **Buttons:** POING and PIED at the right edge, PLAQUER and CÂLIN in the next column, MONTER and BALLON in a third (T53), so the order follows the body (owner, 17 Dec, T29). The joystick and look zones never take a touch that starts on a button (T27, seen on the owner's iPhone).
- **Adding a player action.** Adding a player action (T59e; climbing, T56, is the first to use it): one file in `client/src/jeu/actions/` calling `action({ boutons, touches, fait, pas, pose, hud, crochets })` from `jeu/actions.ts`, plus one `import` line in `jeu/actions/index.ts`; the gesture itself stays in its domain module, actor-agnostic. The registry creates a button declared with `cree` (content, aria label, CSS for its place and its display classes; inserted before `#joy`), wires it (`pointerdown` with `preventDefault`, or `click`), reads the key codes (`KeyboardEvent.code`) on the rising edge at the end of each step in registration order, runs `pas` every simulation step (before the keys, no allocation), lets `pose` adjust the pose request for my character each frame (the drawing of a new gesture is a pose layer in `personnages/`, one file plus one line in its registry), calls `hud` with the HUD refresh and merges `crochets` into `window.__game` (a hook name declared twice throws at load). The seven first actions keep their hand-laid buttons in `index.html` (identical layout); a button that is neither declared with `cree` nor in the page logs a clear error and is skipped. Only my own character goes through `pose`; giving the gesture to pedestrians or other players (same rules for everyone) still goes through their domain code. `jeu/` is layered and imports only go down (`client/test/jeu-domaines.test.ts`): `etat` (per-step shared values: clock, shake, camera heading, what is in reach) < `monde` < the `actions` registry < the domains (`voiture`, `calins`, `coups`, `plaquage`, `pnj`, `emoticones`, `reseau`, `foule`, which call each other: gestures between bodies) < `actions/*` < `pas` < `rendu`, `hud` < `boucle` < `accueil` < `crochets`; so `monde` evaluates first and Three.js objects are created in the old order (emotes before the hearts of `rendu`).
- The split itself (T59) moved code without changing behaviour: same pixels, same simulation for the same seed, same page within a few hundred bytes.
- Motion (T49), camera. Speed field of view: the same law as before T49 (speed squared × `fovBoost`: the owner dropped framing changes), only eased over 0.3 s. Impact shake: a damped 4–6 Hz wave with a little roll that starts at its peak on impact, over in 0.45 s at most (about 3 cm for a landed punch, 7 cm for a car against a prop, 11 cm for a crash).

## Files

- actions, same rules for everyone: `hug.ts` (hug at the real distance, face to face), `punch.ts`, `kick.ts`, `coups.ts` (T44 punch and kick variants and combos), `takedown.ts` (reach, cooldown, rise, immunity), `duo.ts` (ground takedown for two and hold: anchor, room check, timing; client and server), `actor.ts` (attacker side shared by every body), `cibles.ts` (T62a: who can receive a gesture, a pedestrian's aim and takedown check, shared by `jeu/` and the test arena), `npc.ts` and `friend.ts` (entry points of the pedestrian decisions and the friend, now in `comportements/`);
- social and places: `emote.ts`, `names.ts` (suggested names and the pseudo sanitiser `cleanName`, shared by client and server), `balloon.ts`, `crepes.ts` (truck, vendor, queue; entry point of `camion.ts` and `comportements/file-crepes.ts`), `concert.ts` (stage, 150 places, pushing and return).
- `main.ts` (entry point only: imports `jeu/crochets`)
- `jeu/` (T59a: the former `main.ts` split by domain; T59e: layered, imports only go down, see "Adding a player action" above; a shared `let` written from another module goes through a `set…` setter): `jeu/etat.ts` (per-step shared values: clock, `started`, shake, camera heading and foot yaw, `near…` reach)
- `jeu/monde.ts` (renderer, camera, cars, people, pedestrians, crowd and the displayed counts, coins, balloons, me)
- `jeu/actions.ts` (registry of player actions)
- `jeu/actions/` (one file per player action: `voiture`, `poing`, `plaquage`, `pied`, `ballon`, `calin`, `emote`; `index.ts` lists them in key-reading order)
- `jeu/voiture.ts` (foot/car modes, entering and leaving cars)
- `jeu/calins.ts` (other players, hugs, friends, balloon grab)
- `jeu/coups.ts` (punches, kicks, impacts)
- `jeu/plaquage.ts` (ground takedown for two, hold, its camera)
- `jeu/pnj.ts` (pedestrian decisions)
- `jeu/emoticones.ts` (emote bubbles, pedestrian reactions, relay)
- `jeu/reseau.ts` (remote players sampled, remote-held cars, `simulated`)
- `jeu/foule.ts` (concert and ambient crowd pushing, spectator promotion)
- `jeu/explosions.ts` (car-to-car crashes, obstacles, bat hits, see `voitures.md`)
- `jeu/batte.ts` (baseball bat on cars, see `voitures.md`); its button takes the balloon button's place and hides when a balloon is within reach
- `jeu/pas.ts` (simulation step, coins, network send)
- `jeu/hud.ts` (in-game readouts)
- `jeu/rendu.ts` (frame render, camera, hearts, remote players, field of view, shake decay)
- `jeu/boucle.ts` (perf guard, frame loop, warm-up, calibration, `begin`)
- `jeu/accueil.ts` (start screen)
- `jeu/remise.ts` (T63: `__game.remise()`, reset between the scenes of the warm-browser check)
- `jeu/crochets.ts` (`window.__game` test hooks, one key per line, plus each action's hooks, and start-up)
- `balloons.ts`
- `emotes.ts` (emote atlas, bubbles, wheel)
- `audio.ts` (synthesised sound and concert music)
- `input.ts`
- `tuning.ts`
- `shared/walker.ts` (movement on foot) and `shared/lap.ts` (lap timer) are listed with the world in `decor.md`.

## Checks

- `node test/punch.mjs` (three punches on a pedestrian held still by the test, game camera, varied punches and their matched reactions both ways (T44), 8 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/kick.mjs` (kick on a pedestrian held still, at belly height, kick on a staggering target floors it and it gets up in frame, a pedestrian kicks the player, the real 10 s rule, varied kicks and their reactions, a kick right after a punch goes low or round (T44), 10 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/takedown.mjs` (ground takedown for two, T28: on a pedestrian without and with the ÉTRANGLER hold, three taps, close camera, refused in the crêpe truck, a pedestrian taking the player down; contact sheets `qa/t-seq-*.jpg`; 16 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/emote.mjs` (generated name and reroll on the start screen, emote wheel, bubbles on their owner's head, close bubbles never overlap, rate limit, one draw call, 27 checks)
- `node test/ballon.mjs` (heart balloon: grab, rise to 10 m, drift, descent, landing, respawn, a pedestrian flying, no crossing of the pavilion or obelisk in descent, server-owned posts, grab after a stepped punch, 20 checks before lot 7 (21 Dec), fewer since: rules moved to vitest)
- `node test/hud.mjs` (iPhone landscape touch: every button reachable, 50 checks)
- `node test/accueil.mjs` (T35 start screen: JOUER solo without WebSocket, SE CONNECTER with typed pseudo, refusals, no-server message and solo fallback, layout from 568 × 320 to 932 × 430, 26 checks)
- Also: `t44` (varied strikes), `calin`, and in vitest `actions.test.ts` on `arene.ts`, `jeu-domaines.test.ts`, `coups`, `hug`, `kick`, `emote`, `names`, `balloon`.
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `npc`, `ami`, `concert`, `densite`, `crepes` (gestures on pedestrians and spectators), `t5` (hug and fall poses), `voitures` (MONTER), `mouvement` (speed field of view, impact shake), `ouvertures`, `demarrage` (every way to start), `multi`.
