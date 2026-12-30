# History of `voitures`: batte

Text moved as it was from `docs/domaines/voitures.md` by `tools/docs/domaine.py`. Never read by default: search it (`grep -n <word> docs/domaines/voitures/histoire/batte.md`). The rules in force are in `docs/domaines/voitures/batte.md`; a decision replaced by a later one stays only here. New history is appended at the end.

## What is in the game (as written before the split)

- **Baseball bat (22 Dec, asked by Paul):** on foot next to a stopped car, the BATTE button (key C) hits it. Accepted by the owner on 23 Dec, for cars only (the one exception to "no weapons", `CLAUDE.md` §3): it only ever touches cars, and it is never in a hand during an action with a person, given or received, by me or by another player as drawn on this phone (T87). One rule in `jeu/batte.ts`, read on the final pose: only standing or walking fields keep the bat (`LIBRE`), so any gesture, hit reaction or hold, present or future, drops it for good; a swing not yet landed is then abandoned, and the button does nothing while my character is busy. An attack aimed at the holder drops it as soon as it starts, wind-up included, and blocks the button meanwhile (`vise` in `jeu/coups.ts`: local attackers in `impacts`; my own or my friend's strike on another player while the server has not answered). A remote player's strike has no wind-up here: the reaction arrives with it. A new pose field that must keep the bat is added to `LIBRE`. The bat is drawn at the heading of the drawn body (`people.cap`, T99), which joins the simulation's over a few images when a swing turns the player to the car; the body faces the car before contact (`personnages/marche.md`, rendered heading, `cap.ts`). First what is fragile (window, mirror, windscreen star), then the metal. 0.125 hit each: smoke at the 16th, flames from the bonnet at the 21st, explosion at the 24th (8 was far too quick, Paul, 23 Dec); the metal gives one step every other hit, the others only chip paint; the blast knocks the player over as any wreck does. Shared, AI (stopped) and parked cars alike.

## Files (as written before the split)

- `dommages.ts` (in `shared/`: what breaks on a car, obstacles, damaged driving, bat rules)
- `battes.ts` (the bat mesh, one instanced draw call while a bat is held, none otherwise), `jeu/batte.ts` (bat swing, target, relay), `jeu/actions/batte.ts` (button and key)

## Checks (as written before the split)

- `node test/casse.mjs` (obstacle at three speeds, damaged driving, bat button, 24 hits to the explosion, nobody hurt, AI car; pictures in `qa/casse/`, outside Git; 12 checks), `node test/casse-serveur.mjs` (obstacles and bat held by the real server, refusals, height of a car in the loop, roll relayed, stoppie angle relayed; 19 checks)
- `node test/batte-personnes.mjs` (T87: every action between people, given and received, drops the bat, read on every drawn frame, offline then with another player played by a raw client; a swing interrupted by a hug does not damage the car; control: the bat stays while nobody is involved; 23 checks; port `PERSONNES_PORT`, default 2595)
