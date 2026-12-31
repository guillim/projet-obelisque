# The police of the Butte (T1247)

**In the game today: nothing.** The rule, its data and its tests exist; no body, button, handcuffs or card is wired (B1659).

## Rules in force

- Spec: montmartre §6.2 and §8 (owner). The place is `butte`, there is no métro. Comic, silent-film tone; nobody hurt or insulted; no weapon, no real insignia, no real money or name (`docs/regles/strictes.md`, "Content").
- Five police, three after three arrests in a row (getting `elance` resets the count). Patrol 1.5 m/s; they see at 18 m in a 100° cone (`sightBlocked`) and hear a run at 8 m; `?` 0.8 s; chase at 7 m/s, colleagues within 25 m join; given up after 6 s unseen or beyond 30 m.
- Tackle under 1.8 m: 0.35 s wind-up (the dodge signal), then a 0.2 s dive whose aim is fixed at the end of the wind-up, with the lead of the target's speed. One tackle at a time; a miss sprawls 1.5 s. Never once `elance`, nor when not `libre`, nor while `intouchable`.
- Caught: takedown without strangle (1.4 s, standing if `takeAnchor` finds no room), handcuffs 2.5 s, fine card 2.5 s (a tap skips it), 0.6 s fade; control back within 8 s whatever happens.
- A police officer hit, kicked or taken down stays 4 s down, gets up, and all the others rush (6 s).
- Dodge: 2 m sideways in 0.35 s on the stick's side (away from the officer without stick), untouchable meanwhile, 1.5 s rest; walls and cars stop it.

## Wiring (what the next task has to do)

- **Create** `creerPolice(BUTTE_POLICE, corps, tirage, arrestations)`: `corps` are five `WalkerState` borrowed from walkers (as `engager` does); `rendrePolice(p)` puts them back where they were. `tirage` is `{ r }`, the only source of chance. `p.effectif` says how many are used.
- **Each step**: `pasEsquive(q, moi, cars, dt)` (true: the stick no longer moves the player), then `pasPolice(p, e, dt)`, without allocation. Inputs (`EntreePolice`): `cible` (never moved by the rule), `present` (false: nobody is seen or heard), `libre` (false while down, in a gesture or skiing), `intouchable` (`intouchable(q)`), `elance` (skis on, set off), `appui` (tap, skips the card), `tirage`, `cars`, `props`.
- **Outputs**: police bodies and `agents[i].etat`; `p.verrou` (control taken); `p.prise` (`phase`, `ancre` for the two bodies, `debout`, `amende`: index in `AMENDES`).
- **Events** `p.ev[0..p.n-1]` (`type`, `agent`), valid for one step: `soupcon` (`?`), `alerte` (`!`, whistle), `ramasse` (signal), `plonge`, `rate`, `abandon`, `rameute`, `saisie` (play the takedown), `menottes` (pose and rings), `carton` (card, text through `jeu/textes.ts`), `fondu`, `reprise` (under the fade: move the player to `PIED_BUTTE`, with `sauter` beyond 6 m), `annule` (target gone).
- **Also**: `frapper(p, i, moi)` when a punch, kick or takedown lands on an officer (the game animates the fall); `esquiver(q, moi, mx, my, menace)` on the ESQUIVER button, which replaces PIED; act only during the climb.
- Not sent online: each client has its own police (`sendNpc` cut for borrowed bodies).

## Limits

- Robots, 200 games each on the `butte` package: straight up the middle caught 192 (6.2 m/s) and 148 (7.8 m/s); hiding and dodging up Foyatier passes 185. Dodging is what saves: without it Foyatier is 0 passes; by the eastern paths it passes at most 45. No human has played it: balance open.
- Chosen here, not in the spec: dive 0.2 s, grab at 0.9 m, down 4 s, rush 6 s, card 2.5 s, patrol lines, `PORTILLON`.
- Cost: about 0.23 ms per step with all five chasing on the build machine (x86 Linux) (751 statics open); phone not measured.

## Files

- `police.ts` (`shared/comportements/`): the rule (patrol, suspicion, chase, tackle, arrest, dodge).
- `police-butte.ts` (`shared/comportements/`): patrol lines, `PORTILLON`, `PIED_BUTTE`, `AMENDES`, plan-to-world.

## Checks

- `client/test/police.test.ts`: synthetic arena (sight, hedge, hearing, timings, dodge window at 30, 60, 120 Hz, walls, one tackle, never once `elance`, bodies returned, no allocation).
- `client/test/police-robot.test.ts`, bench `police-banc.ts`: patrol lines clear on the real package, two robot thresholds (7/10 of 200 games).
