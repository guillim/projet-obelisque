# Cars: the baseball bat (`battes.ts`, `jeu/batte.ts`, `jeu/actions/batte.ts`, bat rules of `shared/dommages.ts`)

The one exception to "no weapons". Damage levels and wrecks: `docs/domaines/voitures/accidents.md`. Actions between people: `docs/domaines/jeu/gestes.md`. Rendered heading of the body: `docs/domaines/personnages/marche.md`.

## Rules in force

- **Cars only (owner, 23 Dec; the one exception to "no weapons", `docs/regles/strictes.md`):** the bat only ever touches cars, and it is never in a hand during an action with a person, given or received, by me or by another player as drawn on this phone (T87).
- **Button BATTE (key C; `jeu/actions/batte.ts`):** on foot next to a stopped car. Shared, AI (stopped) and parked cars alike; a parked car not yet taken in a zone cannot be damaged (B576, `docs/domaines/voitures/garees.md`).
- **One rule, read on the final pose (`jeu/batte.ts`):** only standing or walking fields keep the bat (`LIBRE`), so any gesture, hit reaction or hold, present or future, drops it for good; a swing not yet landed is then abandoned, and the button does nothing while my character is busy. **A new pose field that must keep the bat is added to `LIBRE`.**
- **An attack aimed at the holder drops it as soon as it starts,** wind-up included, and blocks the button meanwhile (`vise` in `jeu/coups.ts`: local attackers in `impacts`; my own or my friend's strike on another player while the server has not answered). A remote player's strike has no wind-up here: the reaction arrives with it.
- **The bat is drawn at the heading of the drawn body** (`people.cap`, T99), which joins the simulation's over a few images when a swing turns the player to the car; the body faces the car before contact (`personnages/marche.md`, rendered heading, `cap.ts`).
- **What breaks:** first what is fragile (window, mirror, windscreen star), then the metal. 0.125 hit each: smoke at the 16th, flames from the bonnet at the 21st, explosion at the 24th (8 was far too quick, Paul, 23 Dec); the metal gives one step every other hit, the others only chip paint; the blast knocks the player over as any wreck does. Same integer `m` as every other cause, same on the phone and on the server.
- **Drivers:** an AI car's driver is no longer drawn from its first bat hit (`docs/domaines/voitures/conducteur.md`).
- **Mesh (`battes.ts`):** one instanced draw call while a bat is held, none otherwise.
- **Same rules on the race car and the motorbike.**

## Limits

- Online, bat damage of a parked car stays at the parked rank when the car is taken (`docs/domaines/voitures/garees.md`).
- A phone that joins after a bat hit does not know of it.
- The bat was never verified on a real device.

## Files

- `dommages.ts` (in `shared/`: what breaks on a car, obstacles, damaged driving, bat rules)
- `battes.ts` (the bat mesh, one instanced draw call while a bat is held, none otherwise), `jeu/batte.ts` (bat swing, target, relay), `jeu/actions/batte.ts` (button and key)

## Checks

One line per test; what each proves in full: `histoire/batte.md`, "Checks".

- `node test/casse.mjs` (obstacle at three speeds, damaged driving, bat button, 24 hits to the explosion, nobody hurt, AI car; pictures in `qa/casse/`, outside Git; 12 checks), `node test/casse-serveur.mjs` (obstacles and bat held by the real server, refusals, height of a car in the loop, roll relayed, stoppie angle relayed; 19 checks)
- `node test/batte-personnes.mjs` (T87: every action between people, given and received, drops the bat, read on every drawn frame, offline then with another player played by a raw client; a swing interrupted by a hug does not damage the car; control: the bat stays while nobody is involved; 23 checks; port `PERSONNES_PORT`, default 2595)

History, measurements and replaced versions: `histoire/batte.md` (search it, do not read it whole).
