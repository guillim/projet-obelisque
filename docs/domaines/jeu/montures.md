# Game: rides — kick scooters, park rides, street bikes, parked scooters and motorbikes (`shared/trottinette.ts`, `shared/montures.ts`, `jeu/trottinette.ts`, `jeu/trottinettes.ts`, `jeu/montures-geo.ts`)

Everything one rides that is not a car. Cars: `voitures.md`. Slopes, jumps and the rider's tilt: `docs/domaines/jeu/pentes.md`. Seated pose `personnages/selle.ts`: `personnages.md`. Where a place lists its bikes: `zones.md`, `docs/lieux/fiche.md`.

## Rules in force

- **One set of rules, one table (`GENRES` in `shared/montures.ts`; `Monture`, `pasTrott` in `shared/trottinette.ts`):** row 0 is the kick scooter (T326), then bicycle `G_VELO` (9.5 m/s), rosalie (6), motocross (17), quad (14), kinds 5 and 6 the square's parked scooter (14) and motorbike (21): top speed, acceleration, brake, turning, lean, body corners tested against solids (`caisse`), camera distance, engine voice. **Actor-agnostic:** the rules know nothing of who rides; only my player is plugged in (pedestrians do not ride).
- **Taking one:** within 1.6 m, nothing fixed between, MONTER (key E; `ajouterUsageMonter`, `jeu/actions/trottinette.ts`); DESCENDRE brakes and gets off. The kick scooter is pulled under the body (0.4 s) and put down beside it (0.4 s after the stop); every other ride stays put and the body walks to it and back (0.6 s, `Monture.a`). Not offered while staggering, held, up on something, under a balloon, seated, or in the Christmas world. While riding, POING, PIED, PLAQUER, CÂLIN, BALLON and BATTE are hidden and `meBody.lock` refuses every gesture and climbing. **Others can still hit, tackle or hug the rider (T1026: `enSelle` in `reachable`);** any punch, kick, takedown, hug, lull, car hit, balloon or passage takes the rider off; the ride stays.
- **Kick scooter feel:** 7.2 m/s (running is 6.2), 4.5 m/s² up, 9 m/s² with the stick pulled back, 2.6 released; stick read like on foot; turning 4.2 rad/s slow to 2 rad/s fast, lean up to 15°; camera 1.3 m farther at speed; a faint whine (one oscillator created at the audio unlock).
- **Stick pulled back (T1223):** beyond 2.1 rad the ride brakes, then turns at 0.6 m/s at most (`DOS`, `V_PIVOT`); without that ceiling it sped up and braked by turns (`t1220-passe.test.ts`).
- **Contacts:** same circle as a walker (statics, cars, standing furniture, map edge, zones; basins: `docs/domaines/jeu/a-pied.md`). A loading barrier still shut brakes rides as it does cars (T550, `shared/portes.ts`). Losing more than 4.2 m/s at once throws the scooter's rider back (`knockPed`), 8 m/s for the motocross, 5.5 for the bicycle; he gets up. Scooter against someone ahead: above 3 m/s both stagger, above 5 m/s both fall. A moving car shoves a parked ride aside.
- **Quad and rosalie mow (`FAUCHE_V` 1.6 m/s):** everyone their front touches flies off, 5 % faster than the ride plus 1 m/s, and the ride keeps 95 % of its speed, like a car; concert and public spectators too (`promote`), not those seated, nor another player (the relay only takes a hit from a driver: they are pushed apart).
- **Head-on stop:** above 4.5 m/s any park ride meeting an obstacle within 45° of head-on stops in one step (`FACE`, `V_NET`, `Monture.coup`), shakes the camera and cannot leave for 0.7 s; slower or at a graze it slides along.
- **Putting down:** left, right, behind, in front, then farther, never through a wall nor in a solid, a car or a person; with no room at all it goes home.
- **Where they are:** 7 kick scooters on the square; fifteen park rides in two rows (past the gate, y −6.4, x 146 to 159; before the funfair, y 123, x 316 to 327: 4 motocross, 2 quads, 3 rosalies, 6 bicycles), which can be ridden out onto the square (cars still stay out, `pietons`); the 23 of `DEUX_ROUES` on the square (`makeDeuxRoues`): knockable furniture until taken (`Trott.garee`), then a ride for good (`Prop.pris`), even lying on its side, keeping its own drawing (`RenduDeuxRoues.placer` rewrites its vertex range).
- **No bike is scenery (T563, owner, 26 Dec: « they should all be ridable. Where ever they are »):** a place builder never draws a bike: it keeps the rack and lists `[x, y, heading]` in the pack's `vie.velos` (`brouillon.py`), parked motor scooters in `vie.scooters`; `lieu.py` copies them into the catalogue (`ZoneCat.velos`). The square: three a rack (`VELOS_PLACE`, `world.ts`). All listed at load (`makeVelos`, `makeScooters`), neither solid, drawn nor offered until their ground is open (`veillerZone`). The Christmas world has none (the square's are held by the ice).
- **A ride is where it was left** (every kind): on ground not open on this phone it waits there, neither solid nor drawn. It goes home only once the player is more than `LOIN_RACK` (105 m, past the 90 m it is drawn) from its home, so it never pops into its rack in view. A closing garden removes the rides parked inside; one left on the square stays.
- **Online, no server or protocol change:** a rider sends `fy` = `FY_TROTT` (0.02 m) or 0.03 to 0.08 m by kind (`genreDe`); no index is sent: the ride is matched by kind and nearest free place (within 2.5 m for kick scooters), closed places included; if none matches one is borrowed when they get off (`emprunter`), so it is never in two places on one phone. An older page sees someone running a few centimetres high.
- **Pose (`selle.ts`):** hips on the saddle, hands on the bar or wheel, feet by IK on turning pedals (`trottPhase`) or pegs; the rosalie is driven from its left seat, nobody rides along.
- **Drawing and cost:** original shapes, no brand. Kick scooters: one instanced mesh (152 triangles each) and one of contact spots, only for those in view. Park rides and bikes: one instanced mesh a kind (bikes up to `PLACES_VELO` 48), within 90 m and in view, shrinking to nothing over the last `FONDU_M` (8 m): at most 4 more draw calls. Street scooters and motos taken more than 8 m away (back under 6 m) move to their own mesh `t325-emmenes` (`userData.mobile`): one more draw call while one is away. Highest measured in the garden by `parc`: 88 calls, 235,000 triangles.

## Limits

- Not shared online: where rides were left (a phone joining later sees them at home; a borrowed one may not be the one taken; phones can disagree by a metre or two). A rider does not knock another player down; a concert spectator hit by a kick scooter is only pushed.
- A taken square two-wheeler keeps its baked shadow at the old place; another player's one that cannot be matched is drawn as a motocross.
- Emotes on a ride show their bubble but no gesture; the selfie camera can move round a stopped rider without a phone in hand (B673). Wheels, bars and pedals do not turn.
- Zone scooters use one matte material; rue du Havre: one rack (−249.5 ; 1104.6) has no room for its bike; a chained street shows its racks before its bikes; riderless bikes of the night festival are not these.
- Nobody has listened to the whine or the engine voices; draw calls and frame time of T326 not measured in a browser; never on an iPhone.

## Files

- kick scooters (T326): `trottinette.ts` (in `shared/`: rules; in `jeu/`: the game side), `jeu/trottinettes.ts` (their mesh), `jeu/actions/trottinette.ts` (the MONTER use)
- street and square bikes, zone scooters (T563): `makeVelos`, `makeScooters` in `trottinette.ts`, test `velos.test.mjs`
- park rides: `montures.ts` in `shared/` (kinds and places), `jeu/montures-geo.ts` (their meshes), `personnages/selle.ts` (seated pose)

## Checks

- `trottinette.test.ts` (rules, walls with controls, map edge, no room, car), `trottinette-jeu.test.ts` (game side, other players, hands and feet on the ten bodies, 120 Hz mount, closed place, borrowed ride), `bouton-monter.test.ts` (T564).
- `montures.test.ts` (places against the real pack and the funfair, closed garden, ride, wall, getting off, pose), `velos.test.mjs` (every bike and scooter of every place mounted and ridden away, close and reopen, fade); browser step `parc` (`test/parc.mjs`).

History, measurements and replaced versions: `histoire/montures.md` (search it, do not read it whole).
