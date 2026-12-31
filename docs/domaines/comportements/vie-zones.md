# Life of the zones and seats: passers-by, children at windows, seated people, getting up, sitting again, turnover (`comportements/vie-zones.ts`, `enfants.ts`, `assis.ts`, `margelles.ts`, `lever.ts`, `rasseoir.ts`, `flaner.ts`, `allee.ts`)

The crowd people who live beyond the square or sit on something: zone passers-by, children at the shop windows, people seated in a zone or on the fountain rims, how they get up, sit again and take turns. How a zone opens, its packs and budgets: `docs/domaines/zones.md` and `docs/lieux/moteur.md` ("Life in the zones"). Seats of the player and the seat table: `docs/domaines/jeu.md`. The ambient crowd itself: `ambiance.md`. Named characters with a post: `caracteres.md`.

## Rules in force

- **Zone passers-by (T270; `comportements/vie-zones.ts`).** The walkers of a zone are reserve places of the ambient crowd; rules in `zones.md`. `vie.pelouses` of a pack are polygons of lawns and beds walkers keep off while the player may cross them; in a `pietons` garden nobody walks back behind the gate (T280).
- **Hidden by a rule** (T1254): `cacherPassants(rule)` in `jeu/vie-zones.ts` treats those it names as out of range, so they fade, then return as distant ones do. Used by the ski run of the Butte.
- **They keep off parked two-wheelers (T1034).** `peuplerPas` adds a box (1.86 × 0.56 m along the heading) for every catalogue `velos` and `scooters` to the walkers' grid, neighbours' ones too. Static and identical on every phone: a taken one leaves its place avoided. No build slice per two-wheeler. **A change to where passers-by may stand redraws their places and so changes the step count of a zone's build: recount `ETAPES` in `client/test/t550-conduite.mjs` when a door test turns late.**
- **Children at the shop windows, with a parent (T482; owner: "avec des enfants qui regardent les vitres", then "les enfants ne sont pas intouchables. Une voiture et des coups peuvent les atteindre"; `comportements/enfants.ts`).** One line of `VITRINES` per window: zone, place, heading towards the glass, number of groups side by side (2.6 m apart). Five kinds of group; who does what and when is a function of the rank and the clock, no memory. Each looks from one object of the window to the next (`REGARD`, 2.6 s each), never at one fixed point.
  - **The pavement stays free.** No rail, no platform. The group stands within a metre of the glass, and `peuplerPas` marks 0.95 m around each of them as taken, so walkers go round.
  - **They hold the last places of the crowd** (`Crowd.vitr`, after the zone's reserve): pushed by bodies, knocked by a car, promoted by a punch or a kick through the same `promote`, `stepKnocked` and `promoGo` as any passer-by; they get up and walk back to their window. Placed and removed with their zone (`poserVitrines`, called by `jeu/vie-zones.ts`), never thinned.
  - **`Ped.enf`** marks a child out of the crowd, read in the shared rules only: `takeable`, `auSol` and `reachable` say no (no ground hold, no blow on the ground, no hug, never chosen by a pedestrian); `canPunch`, `canKick`, `canTake` too (a child never strikes); `knockPed` caps the push at 4.5 m/s and the lift at 1.6 m/s. A blow on a child uses the lowest moves; a child says nothing. Parents follow the common rule in full.
- **Seated people of a zone (T280; `comportements/assis.ts`).** Crowd members who stand up when aimed at or touched (`zones.md`); the record of who left a seat is there too (`retours`).
- **People seated on the fountain rims (T312; `comportements/margelles.ts`).** Seven ambient people, facing outwards: north one alone and a pair, south one alone, a pair and one alone.
  - **Extra places appended after the 200 ambient people** (`asseoirPlace`, before the zones' `reserver`), so the ambient draw is unchanged bit for bit; they are inside `amb.fin`, never thinned while seated, take no phone or attitude and do not count as anyone's neighbour.
  - Same path as a zone's seated people: targeted, touched or hit, they stand 0.9 m in front (outside the basin) or beside, stroll on to 1.5 m and go back after 10 s of calm; a zone closing leaves them seated. Kept in the three worlds.
- **Getting up, and cars against seated people (T341; `comportements/lever.ts`).**
  - A seated person is hit at the legs (0.35 m circle 0.25 m in front of the pelvis), before the car reaches the basin or bench behind; the speed counted includes the impact `stepCar` has just taken. Above 1.6 m/s he falls, thrown along the seat away from the car's axis; slower he gets up beside it.
  - The standing place is the first free one straight ahead, then 0.35 to 2.8 m to either side: scenery, cars, people (0.75 m) and the drawn path (`chemin`). Touched with no free place he stays seated; a gesture falls back to straight ahead.
  - Straight ahead of a seat higher than a chair, the drawing pushes on the hands, puts the feet down, then stands (`descente`, `shared/siege.ts`; the player and remote players too, only from fully seated).
- **Sitting down again (T352; `comportements/rasseoir.ts`, `jeu/rasseoir.ts`).** Whoever left a seat and is back in the crowd, standing, goes back after 10 s of calm (`CALME`: no car within 5 m, no body within 0.65 m, nobody hitting, hugging or aiming at them; not a friend).
  - He is promoted with the weakest motive (`INVITE`: any gesture on someone else can take his reserve slot), walks to a free seat, his own first, turns his back and sits in 1.1 s (`poseAsseoir`, `personnages/assis.ts`; on a rim `hisse` in `siege.ts`). The crowd then takes him back seated.
  - Rims: any free place of the same fountain, walking round the basin (`viaBassin`). Zones: his seat or one others left, straight line only.
  - At most 2 on the way (`RETOURS_MAX`), 2 reserve slots always left. A hit, a car, someone in front or the seat being taken cancels at once. While sitting down he does not give up his slot.
- **Strollers sit, sitters leave (T412; `comportements/flaner.ts`, `allee.ts`, `jeu/flaner.ts`).** In a zone, once a second, only for seats within 80 m of the camera.
  - Whoever has sat 90 to 330 s gets up by the T341 path and walks on along a new segment of the walkers' grid; he does not sit again for 1,200 s.
  - A passer-by walks to a free seat and sits by the T352 path: the nearest **on foot**, up to 100 m along a route on the walkers' grid (`allee.ts`: no solid, parked car, traffic lane or lawn). Blocked at the seat he waits 8 s, then is an ordinary passer-by whose home is where he stands (never a straight walk back).
  - Rhythm: a zone of 16 seats or more, at most one departure per 15 s and one arrival per 12 s, none leaves while 4 seats are empty; a smaller one, per 90 s and 60 s, 2 seats. 2 on the way at most. **Seats are those of the people seated at load:** never more sitters than at load and no new solid.
  - **The route search is spread over simulation steps** (`BUDGET` = 1,000 cells a step, a count, never a clock), dropped cleanly if the seat is taken, the person hit or the zone closes. A try that finds nobody leaves that seat alone for 60 s; two tries are 3 s apart at least.
  - A reserve slot's bubble and gesture do not pass to its next occupant (`jeu/emoticones.ts`).
- **Seen from a zone (T193).** Once the player is outside the square, pedestrians and crowd people beyond 150 m of the camera are no longer drawn, and the step of the concert and ambient crowds (`stepConcert`) is skipped beyond 160 m outside the square: they stay where they were and are not pushed by cars meanwhile. Pedestrians are always stepped.
- **Nothing on the network:** each phone seats, raises and moves its own crowd; another player may see someone still standing.

## Limits

- Children (T482): the reserve holds six people out of the crowd at once, them included; without a free place a blow or a car only pushes them. A punch still lands high on a small child. Nobody comes or leaves.
- Two-wheelers (T1034): one dropped elsewhere is not seen by passers-by (B1486).
- Getting up (T341): sideways rises keep the old descent; another player's car makes a sitter stand but never knocks him down on my phone; with no reserve place a sitter stays seated and a car can reach his legs.
- Rims (T312): with no free reserve pedestrian a touched one stays seated and a body can overlap his shins by about 0.2 m; no legs solid.
- Sitting again (T352): without the people pack the crowd body and the full body differ, as when getting up (B694); zone seats tried in vitest on a made-up chair, not in a zone in the game. The player's own rim sit-down (T301) has no hands.
- Turnover (T412): at the Madeleine no walker spawns, so standing passers-by come, about a dozen reachable (0.5 to 0.6 arrivals a minute against 1.6 to 1.7 in the garden, vitest).

## Files

- `shared/comportements/enfants.ts` (T482): windows, groups, gestures; `vie-zones.ts` `reserver` adds their places.
- `shared/comportements/vie-zones.ts` (T270: passers-by and parked cars of a zone beyond the square; the walkers are reserve places of the ambient crowd; rules in `zones.md`, detail in `docs/lieux/moteur.md`, "Life in the zones"; `vie.pelouses` of a pack (T261) are polygons of lawns and beds walkers keep off while the player may cross them; in a `pietons` garden nobody walks back behind the gate, T280)
- **Gens assis sur les margelles (T312; `shared/comportements/margelles.ts`).** Seven ambient people sit on the rims of the two fountains, facing outwards: in the north one alone and a pair, in the south one alone, a pair and one alone. They are extra places appended after the 200 ambient people (`asseoirPlace`, before the zones' `reserver`), so the ambient draw is unchanged bit for bit; they are inside `amb.fin`, never thinned while seated, take no phone or attitude and do not count as anyone's neighbour. Same path as the seated people of a zone (`assis.ts`): targeted, touched or hit, they stand 0.9 m in front (outside the basin) or beside (T341), stroll on to 1.5 m and go back to sit after 10 s of calm (T352); a zone closing leaves them seated. Kept in the three worlds: the fountains are there (lit at night, frozen at Christmas), and nothing of those worlds stands where they stand. Limits: with no free reserve pedestrian (6) a touched one stays seated and a body can overlap his shins by about 0.2 m; no legs solid (the basin's circle already stops bodies). Check: `margelles.test.ts`.
- `shared/comportements/flaner.ts`, `comportements/allee.ts` (the route to a seat) and `client/src/jeu/flaner.ts` (T412: turnover of zone seats). Checks: `client/test/t412.test.ts`, `t412-bulle.test.ts`.
- `shared/comportements/rasseoir.ts` and `client/src/jeu/rasseoir.ts` (T352: going back to a seat; the record of who left is in `assis.ts`, `retours`). Check: `client/test/t352-geste.test.ts` (hip height and hands on the posed bones), `client/test/t352.test.ts` (about 70 s: three runs of 20 simulated minutes at 1/15 s steps).
- `shared/comportements/lever.ts` (T341: where a seated person stands up, which car reaches them). Check: `client/test/t341.test.ts`.
- `shared/comportements/assis.ts` (T280: seated people of a zone, crowd members who stand up when aimed at or touched; `zones.md`). `foule-humeur.ts` `noterRepos`: a reserve place notes its rest heading and loop when a zone fills it (before, a standing zone person turned east and walked on the spot)

## Checks

One line per test; what each proves in full: `histoire/vie-zones.md`, "Checks".

- vitest `t482.test.ts` (T482, the real game loop on the real boulevard): a punch, a kick and a car at 6 and 14 m/s reach a child, who gets up and is back at the window; controls out of reach and on an adult; no hold, hug, blow on the ground or NPC aim on a child, who cannot strike; the next person in the same slot is not a child; places clear of solids and of each other; the pavement behind them free …
- vitest `t341.test.ts` (T341, the real game loop: a car at 14, 7, 3 and 1.2 m/s against sitters of both fountains, walking straight up to a sitter, the descent law, calm and reserve places of the public, a player's place in the audience).
- Also (what each proves: history): `t996-voisins.test.mjs`, `t352.test.ts`, `t412.test.ts`.

History, measurements and replaced versions: `histoire/vie-zones.md` (search it, do not read it whole).
