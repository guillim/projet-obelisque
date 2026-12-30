# Cars: the visible driver — bust at the wheel, who is shown, looks (`cars-conducteur.ts`, wiring in `jeu/rendu.ts`)

The seated bust behind the glass. The trim buffer it lives in and the levels: `docs/domaines/voitures/modeles.md`. The motorbike's rider (`buildPilote`, `Pilote.pose`): `docs/domaines/voitures/bolides.md`. Hit counts and wrecks: `docs/domaines/voitures/accidents.md`. People on foot and the near-people pack: `personnages.md`.

## Rules in force

- **Who has a driver (T128, B19; `auVolant`, `cars-conducteur.ts`).** A bust with its hands on the steering wheel's rim shows in every car someone drives: mine, another player's (from the car owner and the colour and profile the relay already gives: no new message), and each AI car while it runs for itself. Nobody in a parked car, a free car, an AI car taken out of the traffic, or a wreck; it goes on the very next image when the driver gets out or the car is wrecked.
- **Nobody sits in a car being broken (review of 23 Dec):** an AI car's driver is no longer drawn from the first bat hit that car takes (mine, or another player's announced by the relay), and nobody is drawn in any car from the smoke stage on (2 hits, `CHOCS_FUMEE`), so before any flame (2.5) and before the wreck (3). The AI driver is simply not there any more: nobody is thrown out of an AI car, nobody gets out and walks away.
- **Exception, the race motorbike (Paul, 25 Dec):** its rider stays on while it smokes and still rides, until it is wrecked (`jeu/rendu.ts`; checked by `moto.mjs`).
- **The rule is pure and whole in `cars-conducteur.ts`:** `auVolant` (parked, hit count, bat, player, traffic), reached through `conducteurPartagee` (car i against the game's mode, driven car, remote owner) and `conducteurCirculation` (AI car against `gone`); the loop of `jeu/rendu.ts` only calls them with the hit count and bat mark kept by `jeu/explosions.ts` (`chocsDe`, `battue`). `Fleet.conduit(i, qui)` sets the number.
- **No mesh, material, texture, program or draw call more.** The bust is merged into the trim buffer both near levels share: same vertices on both sides of the 16 m switch; nothing at the mid, far and hull levels of the two car models, whose glazing is opaque. Each vertex is marked `aPiece` = [7, part] (`PIECE_CONDUCTEUR`; parts: skin, top, hair, forearm, long hair, fixed colour, and `TRONC`). The trim vertex shader (`cabosse`, part `garniture`) folds it to a point unless the instance carries a driver number, and always in a wreck.
- **The number `qui` rides in the fourth number of `aBosse2`:** `etatEpave(suie, roue, qui)` = wreck bit + 2 × (1 + lost wheel) + 16 × `qui`, with `qui` forced to 0 for a wreck; the lost-wheel rule reads that number modulo 16.
- **Looks:** `qui` = 1 + top (16 colours: the eight player colours first, then eight town colours) + 16 × (hair tint of 6, skin of 5, short or long hair, long or short sleeves); the colours are three constant tables in the vertex shader; long hair is a sheet behind the head, folded for short cuts; short sleeves paint the forearm in the skin colour. **No face: no likeness of a real person.**
- **AI drivers** come from a hash of the car's number and generation: same driver for the same car (also across a street-end jump), another for its replacement, town colours only.
- **A player's driver** wears the player's colour on the sleeves; the torso keeps its vertex colour, the walker's charcoal jacket (B321, T1024, part `TRONC`). Hair tint, skin and hair length are those nearest to the body the player has on foot (T177, B321): without the pack, the profile (`PROFILS_ALLURE`, copied from `tools/humans/profiles.json` and compared with it by the test); with the near-people pack, the model's head (`MODELES_ALLURE`: h1 dark brown hair, f1 blonde, both lightest skin, short hair, long sleeves; kept equal to `tools/humans/proches/modeles.json` and the pack's manifest by `conducteur-paquet.test.ts`).
- **The pack arrives live:** the people renderer gives one live table, per fallback profile the pack rank of the players' model or −1 (`People.modelesJoueurs`); `jeu/rendu.ts` passes it to `conducteurPartagee` at each image, so the bust changes on the image the model arrives, also for someone already driving and for another player's car. Without the pack, or when it fails, the table stays at −1.
- **Nothing allocated per image for the shared cars:** `allureJoueur` reads heads computed once at load and `jeu/rendu.ts` reuses one state object.
- **Race car:** a helmeted driver (white helmet, dark visor, gloves), at the near and mid levels since T177 (same vertices; the one-piece program folds and colours it and never gives it the glass coat); he leaves at the far switch (60 m, hysteresis 5 m).
- **Fit:** the cabins are low, so the driver sits sunk into the cushion (hidden by the door); the citadine's has a shorter trunk and sits a little ahead of the seat back, otherwise the centre pillar hides the head in profile. Arms are solved from shoulder to rim (`reperes`), never stretched. The test holds head under the roof, bust between the windows, helmet under the hoop, hands on the rim.
- **Budget:** 266 triangles per near car (238 for the race car), folded or not; at most +2,660 with ten near cars.

## Limits

- From the driving camera the driver of a closed car hardly shows (dark rear glass, headrest); he shows through the windscreen and side windows, and the race car's helmet from behind. Within about 3 m the head is a plain block with a hair cap; no thighs or legs. In pure profile the centre pillar hides the middle of the SUV driver's head. The bust is lit like the seats (no shadow from the roof).
- My own bust goes while I still drive once my car smokes (2 hits), and so does another player's: the car looks driverless until wrecked or replaced.
- An AI car hit with the bat still sounds its horn; a phone that joins after a bat hit shows that AI driver until the smoke stage.
- At the ordinary near level the race suit takes the race car's lacquer (roughness 0.2, metal 0.3); matte at the detailed level, which the driven car always has.
- Not verified: frame time (one more test per trim vertex, 798 more vertices per near car); getting out, being thrown out, another player's car and the image the pack arrives in a browser (vitest only); an iPhone.

## Files

- `cars-conducteur.ts` (T128: the driver's bust, its looks, who is shown one, the shader lines that fold or colour it)

## Checks

One line per test; what each proves in full: `histoire/conducteur.md`, "Checks".

- `conducteurs-t128.test.ts` in vitest (T128: nobody in a parked, free, retired, smoking or wrecked car nor in an AI car hit with the bat, someone otherwise; the game's wiring as pure functions: me only in the car I drive and only in car mode, the remote owner in theirs, an AI car only while `gone` is 0; the player's colour, the same driver for the same AI car and variety across the 14) …
- `voitures-t177.test.ts` in vitest (T177: flank normal tilt equal at the near, mid and far levels, 10.3° apart before; nothing of the greenhouse under the deck's crown on the axis at the three levels; the profile table equals `tools/humans/profiles.json` and each profile gets its nearest hair and skin; the race car's bust identical at the near and mid levels, the one-piece program folds and colours it) … Also: `cars.ts`, `jeu/rendu.ts`.
- `conducteur-paquet.test.ts` in vitest (T177, B321, about 1 s): `MODELES_ALLURE` holds the same player models, ranks and profile lists as `tools/humans/proches/modeles.json` and the committed pack's manifest; every profile of a model gets that model's head and long sleeves, the top stays the player's colour, rank −1 or a model players do not wear gives the profile's look … Also: `banc-pose.ts`, `jeu/rendu.ts`.

History, measurements and replaced versions: `histoire/conducteur.md` (search it, do not read it whole).
