# Cars: parked cars — taking one, the empty place, refill (`shared/garees.ts`, `jeu/garees.ts`, `jeu/sorties.ts`, `decor/sol-garees.ts`, `PARKED` in `shared/world.ts`)

What a parked car is in the simulation and what happens once it is taken. How it is drawn at each distance: `docs/domaines/voitures/modeles.md`. Its baked shadow: `docs/domaines/voitures/ombres.md` and `docs/domaines/decor/sol.md`. Parked scooters and motorbikes (T325) are furniture: `decor.md`. Online: `reseau.md`.

## Rules in force

- **10 parked cars along the kerbs of the square (T39), solid,** spread by 45° sector around the obelisk: west and south lanes, and the north-east roadway, the only road of the east half; frozen at their places since T121. Zones add their own in their streets, placed at run time. They are extra entries of the instanced car fleet (from `stillFrom` on): no draw call more, ground pose computed once, no lamp halos.
- **MONTER works on every parked car (T300), on the square and in a zone's street.** The nearest car by its middle wins, shared, AI or parked alike.
- **A taken parked car becomes a shared car (T300; `adopter`, `jeu/garees.ts`).** It moves into a spare slot of the fleet, like an AI car that is taken: same pose, model and colour, then crash, damage, bat, climbing, driver, sounds and collisions are those of any shared car. No mesh, material, program or draw call more.
- **Its place is empty while it is out:** the three solid circles leave `STATICS` and `SOLIDS` (`poserRonds`); the parked instance is not drawn; climbing, the bat and crashes skip it.
- **A cache built on `STATICS` reads `revSolides`, not the length:** one removal plus one return leaves the length unchanged.
- **On the square the baked shadow is erased (`decor/sol-garees.ts`):** at load the shadow layer around each of the 10 places is kept without the cars; on a take that rectangle is recomposed and copied into the ground texture, which regenerates its mipmaps, and into the people's shadow map. The dark "contact" blot painted under each parked car (`densite.ts`) is gone for good; the oil drops stay. Zone parked cars never had a baked shadow.
- **Refill (`shared/garees.ts`, `stepGarees`).** The place is refilled once its car is no longer in a spare slot (recalled, replaced after a wreck, slot taken again) **and** the player cannot see the place (`enVue`: 150 m or behind the walls) **and** no car or person stands on it. Offline, a car left alone, with both the car and its place out of view for `RENTRE_S` = 60 s, goes home.
- **The taxi driver does not hold his own place (B1234):** he lives 1.5 m from his parked car (`riverain` in `suivre`) and does not count for that one place while he stands clear of its solids (more than `BODY_R`); lying, inside the bodywork, or for any other place, he counts like anyone.
- **Zones:** a zone that closes and reopens keeps the place empty (key `zone:rank`); a zone does not close while the car is in it (`zoneOccupee`); online the server's recall sends it home.
- **4 spare slots for parked and AI cars together:** the fifth recycles the farthest free one, even in view if all four are near (it goes back to its own place).
- **Bat damage:** offline, the damage of a square parked car follows it; online it stays at the parked rank (the car taken is clean, the damage shows again on return).
- **The Christmas world refuses parked cars** like the other cars held by the ice.
- **A parked place that moves, or a new parked model, keeps `PARKED` and `GAREE_OMBRE` in step (T172, B363; `sol-ombres.test.ts`):** the shadow is painted into the ground's shadow layer (`ombresGarees`, `decor/sol-texture.ts`), and `buildFleet` draws no stretched blob from `stillFrom` on.

## Limits

- A parked car not yet taken still cannot be climbed or (in a zone) damaged (B576).
- The east-half parking of B108 is not done.
- Not verified: frame time and the cost of the one-off mipmap rebuild on a take (no timing run); a real iPhone.

## Files

- `shared/`: `garees.ts` (T300: empty places and their rules), `jeu/garees.ts`, `jeu/sorties.ts`, `decor/sol-garees.ts` (the baked shadow erased and restored)
- `jeu/voiture.ts` (entering and leaving); parked cars and lanes are in `shared/world.ts`.

## Checks

One line per test; what each proves in full: `histoire/garees.md`, "Checks".

- `garees.test.ts` in vitest (T300: solids removed and restored for the 10 places with the walker as control, the taken car rests and drives off from each, refill, abandoned and recycle rules, inference online, shadow recomposition, and the real server giving a spare slot with `claim re` and relaying the car at the parked pose).
- `caractere-taxi-place.test.ts` in vitest (B1234: the real `stepGarees` and characters' step: the taxi's car hit, taken, driven away, the place refilled out of view and not on him, roof light and bill back; a driver lying there holds the place) and a `riverain` case in `garees.test.ts`.
- `t172.test.ts` and `sol-ombres.test.ts` in vitest (T172, B363: no stretched blob under a car from `stillFrom` on, a control fleet keeps it; each baked shadow follows its `PARKED` heading).
- Steps listed elsewhere that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `ouvertures` (barriers raised by AI cars), `densite` (parked cars, pigeons and cars), `reflets` (clear coat, glass), `contact`, `but`, `t43`, `concert` (a car pushing), `demarrage`, `perf`, `multi`.

History, measurements and replaced versions: `histoire/garees.md` (search it, do not read it whole).
