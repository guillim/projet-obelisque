# Cars: contacts — a car against a lying body, a free car against an AI car, cars overhead (`shared/contacts.ts`, `jeu/contacts.ts`, `shared/gisant.ts`)

The slow contacts that are not crashes. Knock-down, fall and get-up of people, the lying body's length against scenery, bodywork and staggering pedestrians (T240, B494): `docs/domaines/jeu/gestes.md`. Crashes: `docs/domaines/voitures/accidents.md`.

## Rules in force

- **Same rules for everyone:** any car, shared or AI, any local body (me or a pedestrian, same rule; another player's body is moved by their own phone).
- **A free car this phone moves (pushed, sliding, wreck) stops against an AI car** like the driven one, instead of passing through it (T98, B144).
- **A car no longer passes through someone lying on the ground (T98, B60).** One pass per body over every touching car (`voituresSurCorps`).
- **A knock at speed is unchanged:** a body flying ahead of the car that knocked it is left alone until that car catches it up. Caught up, the body moves out along the line from the car's axis to its middle, by the closing distance plus at most 8 cm a step, and slides aside, with a start (`ACT_HIT_SOL`) and a dull thud once per contact; the car brakes as hard as its pedal (`DEFAULT_CAR.brake`) while it touches: no dead stop.
- **A car at rest is never moved:** the body moves, along the car's length (or across it) when scenery or a second car blocks the short way. A car takes back at most the step it just made when scenery holds the body or two cars pinch it, and stops there.
- **A car already pushing never knocks (`pousse`):** it touched this body less than 1 s ago, so it has not come from a distance: during the get-up and after it, it brakes to a stop against them whatever the throttle (reverse stays free). While someone gets up, the car that was pushing them still counts as pushing as long as it stays within 15 cm (T178). Any other car at or above `FAUCHE_V` (1.6 m/s) knocks them down again as before; a slower one is stopped the same way.
- **Once touched, the ground time counts even while sliding** (`Ped.roue`, `stepKnocked`): up within 6.0 s of first contact unless a car that left for more than 1 s hits again (measured over throttle 0.1 to 1, 3 to 25 m, pedestrian and player).
- **A body held by scenery stops the car (T178; `glisse` in `shared/contacts.ts`, `shared/gisant.ts`).** `glisse`, which every car and elephant uses to move a body, refuses a move that would push the head, chest or legs deeper into a solid, not only the root: the car then stops against the body as against a wall, in one step, even at speed. Since T186 (B415) cars and elephants use the same circles along the body as scenery does (`LONG`, `CORPS_R`; head circle at 0.72 m), so the drawn head stays out of a stopped car.
- **A car overhead pushes nobody (T221, B221).** `CarState.z` (copied from the loop pose at each step in `jeu/pas.ts`) and `enHauteur` (above `HAUT_AUTO` = 1.2 m, the threshold `enLAir` already used): skipped by `stepWalker`, `lowCars`, the takedown room check, the hold camera, the crowd push and the knocking of crowd people. Below 1.2 m a car still pushes. AI cars never enter the loop.
- **Bodywork stops staggering pedestrians (T240, B494):** rule and figures in `docs/domaines/jeu/gestes.md`.
- **Changing any of this: `contacts.test.ts`** runs the real `jeu/pas.ts` step (rendering, sound and network replaced) over the sweep of slow and full-throttle pushes; a pushed body travels 12.2 m at most on open ground, 15.6 m when it brushes scenery.

## Limits

- Not covered: someone in the two-person ground hold (a car still breaks it as before); a body still in the air (above 0.5 m); an AI car or another player's car, which this phone cannot push back (an AI car is halted; the body moves out of it); the first frames of a knock, where the falling legs can still overlap the car.
- T98's contacts were never verified on a real device.

## Files

- `gisant.ts` (in `shared/`: a lying body's length; `LONG` and `CORPS_R`, its circles against scenery, cars and elephants)
- `contacts.ts` (in `shared/`: free car against AI car, car against a lying body), `jeu/contacts.ts` (the step that applies them)

## Checks

One line per test; what each proves in full: `histoire/contacts.md`, "Checks".

- `contacts.test.ts` in vitest (T98: the real `jeu/pas.ts` step with rendering, sound and network replaced; lying body against a car at speed, control 4 m aside, body pinned by bollards, under a stopped car or AI car, between two cars, slow push that must not keep anyone down, no jump at 20, 34 and 56 m/s, knock and re-knock at speed, a car at rest never moved, a moving AI car) …
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/contacts.md` (search it, do not read it whole).
