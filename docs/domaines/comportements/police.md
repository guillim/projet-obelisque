# The police of the Butte (T1247, wired by T1252)

**In the game:** the police come with the snow of the Butte (`brancherNeige` in `jeu/actions/esquiver.ts`) and go with it. Five walkers lend their bodies (dark habit, cap, `POLICE` on the back, no insignia, no weapon), `?` and `!` above the head, ESQUIVER (key N) replaces PIED, takedown without strangle, handcuffs, fine card, fade, back to the foot of the hill. PUNCH and PLAQUER still work on an officer. Nothing of it is sent online (`setNpcMuet`, T1254).

## Rules in force

- Spec: montmartre §6.2 and §8 (owner). The place is `butte`, there is no métro. Comic, silent-film tone; nobody hurt or insulted; no weapon, no real insignia, no real money or name (`docs/regles/strictes.md`, "Content").
- Five police, three after three arrests in a row (getting `elance` resets the count). Patrol 1.5 m/s; they see at 18 m in a 100° cone (`sightBlocked`) and hear a run at 8 m; `?` 0.8 s; chase at 7 m/s, colleagues within 25 m join; given up after 6 s unseen or beyond 30 m.
- Tackle under 1.8 m: 0.35 s wind-up (the dodge signal), then a 0.2 s dive whose aim is fixed at the end of the wind-up, with the lead of the target's speed. One tackle at a time; a miss sprawls 1.5 s. Never once `elance`, nor when not `libre`, nor while `intouchable`.
- Caught: takedown without strangle (1.4 s, standing if `takeAnchor` finds no room), handcuffs 2.5 s, fine card 2.5 s (a tap skips it), 0.6 s fade; control back within 8 s whatever happens.
- A police officer hit, kicked or taken down stays 4 s down, gets up, and all the others rush (6 s).
- Dodge: 2 m sideways in 0.35 s on the stick's side (away from the officer without stick), untouchable meanwhile, 1.5 s rest; walls and cars stop it.

## Interface (used by the ski, T1253)

`client/src/jeu/police.ts`; nothing to call to make them appear or leave with the snow.

- **The skier sets off:** by default `mettreSurEpaule(false)` (`jeu/neige-butte.ts`); the ski passes `skiLance` instead, since the skis leave the shoulder at CHAUSSER, still tackleable. The police stop where they are, no tackle, the nearest one standing claps. ESQUIVER is hidden, PIED is back. An arrest already under way goes on.
- **Replay without police:** `arreterPolice()`: bodies returned at once; nothing brings them back before the next winter. `demarrerPolice()` brings them back (false: no walker to borrow).
- Putting the skis back on the shoulder ends the applause and sends the police back to their rounds.
- `demarrerPolice(enSkis?)` accepts another test of "has set off"; `policeActive()` says whether they are there.

## Wiring

- `police-chasse.ts` (pure): borrows the bodies, runs the rule (`pasEsquive` then `pasPolice`), turns its events into calls on a `Hote`; `police.ts` is that host. A hit, kicked, taken down or car-struck officer goes through `frapper`; a knock on the player during the hold cancels it without standing him up.
- The patrol lines never cross the ski run (solid for walkers in winter): three west of it under the portillon, on the terrace at v 48 and on Foyatier, two more on the west terrace under the big wall and east at the bottom. A chase cannot cross it either: the officer is given up and walks back.
- The takedown camera now adds the ground height under the pair (`duoCamPlace`, every takedown): it went underground on the hill.
- Handcuffs: layer `personnages/menottes.ts`, order 117.5 (after the other arm layers, which overrode it).

## Limits

- Robots under snow, 60 games each while choosing the patrol lines: along the west flank of the run caught 60 (6.2 m/s) and 44 (7.8 m/s); hiding and dodging up Foyatier passes 57. The test holds both thresholds on 200 games. The eastern climb is not measured under snow and no east route is in the bench (B1668). The earlier summer figures (dodging does everything) were not remeasured. No human has played it: balance open.
- Chosen here, not in the spec: dive 0.2 s, grab at 0.9 m, down 4 s, rush 6 s, card 2.5 s, patrol lines, `PORTILLON`.
- Cost: about 0.23 ms per step with all five chasing on the build machine (x86 Linux) (T1247, not remeasured; the view computation was not spread over steps, B1667); phone not measured.
- With police, a phone has no PIED button (key V still kicks). Walkers lent to the police are hidden if the crowd guard cuts them; the dark habit needs the person pack and is put on only out of view (seen with the pack in T1253's captures): an officer on screen when the police start keeps civilian clothes until he leaves it. The first snow build creates five `InstancedMesh` (back, cap, `?`, `!`, rings) sharing one `MeshBasicMaterial`, hidden until the police are drawn; their draw calls, triangles, programs and frame time not measured with the police. Whistle and sounds not heard.

## Files

- `police.ts` (`shared/comportements/`): the rule (patrol, suspicion, chase, tackle, arrest, dodge).
- `bousculade-pnj.ts` (`shared/comportements/`): running officers pay their bumps (T1318, rule in `jeu/a-pied.md`).
- `police-butte.ts` (`shared/comportements/`): patrol lines, `PORTILLON`, `PIED_BUTTE`, `AMENDES`, plan-to-world.
- `client/src/jeu/`: `police.ts` (host, the calls), `police-chasse.ts` (bodies, events, applause), `police-habits.ts` (cap, back, marks, rings, card, fade), `actions/esquiver.ts` (button, key, snow).
- `client/src/personnages/menottes.ts`: hands behind the back.

## Checks

- `client/test/police.test.ts`: synthetic arena (sight, hedge, hearing, timings, dodge window at 30, 60, 120 Hz, walls, one tackle, never once `elance`, bodies returned, no allocation).
- `client/test/police-robot.test.ts`, bench `police-banc.ts`: patrol lines clear on the real package, two robot thresholds (7/10 of 200 games).
- `client/test/police-jeu.test.ts`: the host side with a fake game (bodies returned, 8 s arrest, knocks during it, leaving, applause, no allocation).
- The robot bench runs under snow (solid run); one test keeps every chase out of the run.
