# Game: slopes and jumps, the Louvre pyramids (`shared/pentes.ts`, `jeu/relief.ts`, `jeu/assiette.ts`)

Walking and driving on a sloped surface, taking off and landing (T594, owner, 27 Dec; review T670). The place itself: `docs/lieux/louvre.md`. Cars: `voitures.md`. Rides: `docs/domaines/jeu/montures.md`. Basins: `docs/domaines/jeu/a-pied.md`.

## Rules in force

- **A slope is data (`PENTES` in `shared/pentes.ts`):** the large pyramid (50°, apex 21.6 m), the three small ones (51°, 5.25 m), the entrance porch a flat roof at 3.42 m. Height, gradient and the vertical step (`pasRelief`: follow, take off, land) are the same for every mover. **Another place: one more entry, and its foot solid tagged so (`estPente`). No pack change.**
- **Who goes up:** me on foot, every ride (`PENTE_ENGIN` 0.7 of the run) and the shared cars (`freinePente` 0.7 of gravity, `shared/car.ts`); a body says so with `WalkerState.z`. **Passers-by and AI cars have none and walk around the foot solid.** Punch, kick and hug between players within 1.5 m of height on a slope (`memeHauteur`: heights compared above the surface); a ground passer-by cannot reach someone high up. No ground takedown and no climbing gesture on a slope. A body down on a face lies on it (`Pose.incline`).
- **On foot:** 0.65 of the pace, no sliding when stopped, down any side; the on-foot camera comes within 3.2 m before rising.
- **Jump:** a vehicle over 7 m/s whose ground drops faster than free fall takes off (vertical 8 m/s, horizontal 18 m/s at most); the vertical speed follows the surface actually covered (one take-off, one landing). In the air: no throttle, no steering; low solids (basin rims) are passed only in flight, the area walls still stop it. Landing: sound, shake, dust, car nose dip; no fall and no damage from the landing itself.
- **Landing in a solid (`rebondir`, B1100):** the car or ride flies on, in one bounce, to the nearest free place, never moved further in one step than its speed explains, but for 0.25 m of ordinary contact. During a bounce it tilts 0.2 rad at most (`tangageVol`, `tenueK`, B1125); an ordinary jump points along its path.
- **Driving camera (`suivreVite`, `client/src/tuning.ts`, B1128):** the speed setback follows at most the whole range in 1 s and restarts from the new car's speed when one gets in.
- **One can always drive away (B1125, B1128; `prise`, `sortSeule` in `shared/car.ts`):** a car on the glass at under 3 m/s, or wedged near a pyramid, blocked while its driver holds throttle or brake without a break (letting go resets the count, also in the early return of `suivreRelief`), hops to the nearest place it can leave. It waits 0.6 s, or 2 s when one of ten steering arcs would take it out by itself (the arcs delay the hop, never refuse it). **Never without the driver's command, never away from the pyramids. The hop is long on purpose** (basins surround the glass: 20 to 24.5 m on those sides; median 23 m, 25 m at most measured). The search advances 2 m of radius a step (`PART`). Rides need nothing: some stick direction always brings them down.
- **Vehicle and rider stay together (`jeu/assiette.ts`):** one rule gives height, pitch and roll of both. Two-wheelers stay upright across a face, quad and rosalie follow it; the rider pitches with the vehicle (`Pose.trottTangage`). On the ground the pitch comes from the surface under the two axles (`assiette`, `appui` in `shared/pentes.ts`).
- **Network: nothing new on the wire, no server redeploy.** On a slope a walker sends height 0 (the server refuses hits above 1.2 m) and each phone reads the height under the position; a car sends height and pitch in the loop's `cz`, `cp` (server clamps 17 m).
- **Basins of the `louvre`:** solid up to their tips, no walker or ride gets through the rim (B930).

## Limits

- The large pyramid's north, south and east feet are lined with basin rims: on wheels one goes up by the west face (either side of the porch) or by the small pyramids (every side but the one facing the large one); a slow descent on the other faces stops at the rim.
- Rider jumps of other players are drawn from `z` (8 m at most); old pages see walkers at ground level inside the glass.
- 37 hops of 139 measured were not needed (a driver holding the same command 2 s, a motorbike that would have slid off).
- Not verified: frame time, an iPhone, two real phones.

## Files

- slopes and jumps (T594): `pentes.ts` (in `shared/`), `jeu/relief.ts`, `jeu/assiette.ts`, tests `pentes.test.mjs`, `pentes-engins.test.ts`

## Checks

- `pentes.test.mjs`, `b1100-retombees.test.mjs` (flights off the pyramids, cars and every ride; wedges between basins), `pentes-jeu.test.ts` (tilt, camera), `b1111-retombee-cout.test.mjs` (solids read at a landing and in a held hop), `b1128.test.ts` (the hop through the game's own step), all on the real Louvre pack.
- `pentes-engins.test.ts`, `zones-chaine.test.mjs` (rider and vehicle together, two-wheelers taken away).

History, measurements and replaced versions: `histoire/pentes.md` (search it, do not read it whole).
