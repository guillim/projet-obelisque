# Light: blob shadows, contact shadows and foot occlusion (`contact.ts`, `porteurs.ts`, `jeu/rendu.ts`, `debris.ts`)

The cheap shadows laid on the ground as quads, and the darkened foot of scenery. The shadow colour they must match and the dynamic shadow: `ombres.md`. Cars' shadows in play: `voitures.md`.

## Rules in force

- **Contact shadows and ambient occlusion without any pass (T45; `contact.ts`).** A grey occlusion layer multiplied once into the ground bake (halo around every static footprint, soft discs at thin feet); the foot of décor meshes darkened by world height in their existing materials (`aoSol`: one varying, three operations per pixel; kerbs over 30 cm only); one blob atlas with a per-instance tile; a band at the palaces' foot.
- **`aoSol` wraps décor materials, and a line it poses goes to every material of the shared program** (stone tint: `pierre.md`; playa noise below).
- **Atlas tiles (`TACHE`):** cast ellipse (tile 0: posts, bollards), soft feet disc, soft car-body rectangle, wall band, a cast tile 4, a person's lying silhouette (`TACHE.CORPS`, T83), a car's rounded rectangle (`TACHE.VOITURE`, T185).
- **A blob multiplies the image by the single shadow colour brought to screen space,** it never covers it with a tint (T81); the exponent is computed from `tons` (T91), per vertex since T200: no `pow` in the fragment.
- **A cast blob never darkens a baked shadow twice:** the cast tiles fade per pixel where the ground is in baked shade (one texel read, behind the cast-tile test); posts' blobs are cut at load to the part of their axis that lies in the sun, and removed when the post is knocked.
- **Blobs follow the ground's darkness (T200, B290; `TACHE_SOL`, `teinteTache`).** A blob is laid after the tone function, the ground's shadow before it: the blob's colour is multiplied per channel by `clair` everywhere and by `pave` at the height of the lift, between the two by the ground's luminance read in the R channel of the texel already read for the baked shade. By day the lift on setts is `TACHE_SOL.paveJour` (T295: 3 % on screen, per vertex; `tachePave`, `TACHE_PAVE`); night and Christmas keep both tints. `t200.test.ts`: share and blue over red within 5 % of the ground shadow's, every channel within 3 levels (under T1090's golden shadow: held at the measured gap, B1527).
- **Outside the square the baked layers do not exist** (a read returns the edge texel): a blob whose centre is outside never fades against the ground texture (`SANS_LECTURE`, per vertex), debris are lit as in the sun (`eclairage`, `debris.ts`; on the square they read the people's shade layer once per vertex and keep a cooled ambient).
- **A person without a dynamic shadow lays a lying silhouette, not an ellipse (T83; `TACHE.CORPS`, `CORPS_MARGE`):** sharp at the shoes, softer towards the head, the quad starts 10 cm behind the feet, as long as the shadow of a 1.7 m person (1.6 m for crowd bodies), shortens and widens when the person lies down. Reason: once blobs were as dark as real shadows, the ellipse read as a spot lying next to the person.
- **A car without a dynamic shadow lays a parallelogram leaning away from the sun (T185; `ombrePortee` in `contact.ts`);** a near car gets that blob for the share of its shadow the map does not render (`ombreSansSol`, `cars.ts`): outside the light's real box (`OMBRE_DEMI` in `soleil.ts`, read by `decor/ciel.ts`: ± 24 m across the sun, ± 47 m along it) or off the square's ground. **A continuous share, no threshold.** Parked cars' shadow is baked (T172).
- **Contact under a car (T396; `alphaCaisse`, `CAISSE_FORCE` 2.4):** the tile has a full floor with the four tyres painted in it (axles and tracks of the three cars fall on the same places of the tile, tested); its tint is the shadow's raised to `CAISSE_FORCE`, per vertex, so it is darker than the car's own cast shadow. The motorbike has one small tile per tyre; a car in the air loses its tile (0 at 1.5 m).
- **One sheet of blobs, drawn in a fixed order (T390; `reunirTaches`, mesh `ombres-toutes`).** Furniture, cars, people and scooters write blobs into their own instanced mesh, which is not drawn; before each render the drawn places are copied into one sheet. **Night pools first (`renderOrder` −0.6), then the blobs (−0.5), then every other transparent.** Sorted by distance, the same person's shadow near a lamp was firm from one side and washed out from the other.
- **A new caster of the dynamic shadow calls `porteur(mesh, { h, r })`** (`porteurs.ts`; `ombrePossible`: box of the light, height, 1 m of margin); the warm-up draws them all so the depth program is linked before play. People are not sorted (their position is in a bone texture). Both hooks are installed in `jeu/rendu.ts`, after the fleet.
- **Playa noise (26 Dec; `BRUIT_U`).** At the festival night only (`nuit.ts` sets the uniform to 1), every material wrapped in `aoSol` breaks its flat vertex colours with value noise computed in the shader, faded by `fwidth` before it can shimmer; object space; the festival's bodies rewritten each frame (`vcVif`, `festival.ts`) take none; same programs (cache key `|br`), no texture.

## Limits

- Under 0.12 of ground luminance a blob stays lighter than the ground's shadow; contact tiles (feet, car body, wall band) read no texel and take the pale-ground tint.
- The silhouette does not follow the pose (a walker's legs are one band); cars and posts keep simple shapes.
- At night a blob's red was measured at 20 levels against 11 for the baked shadow (T244, B451): judged not visible, unchanged.
- Frame cost of the silhouette tile and of the sheet copy not measured apart; nothing here was seen on an iPhone.

## Files

- `decor/air.ts` (T295: day haze: settings `AIR`, `poserAir`, GLSL `airVoile` / `airCouleur`, twins `voileAir`, `lobeAir`, `couleurAir`, `versToile`); in `decor/ciel.ts`: `CIEL`, `accorderCiel`; in `soleil.ts`: `SOL_JOUR`, `OMBRE_FONCE_JOUR`, `solFonce`, `SOL_FONCE`, `SOL_FONCE2`; in `contact.ts`: `tachePave`, `TACHE_PAVE`.
- `contact.ts` (T45: foot occlusion for décor materials, blob atlas)
- `porteurs.ts` (T390: `porteur` marks a mesh that casts the dynamic shadow, `trierPorteurs` leaves it out of the shadow map when none of its copies can reach it; `userData.muets` on a mesh: number of its last instances left out of the shadow map, set each frame by `cars.ts` for the near parked cars beyond `GAREE_PORTE`, 9 m, hysteresis 5 m, T1080, `voitures.md`)

## Checks

One line per test; what each proves in full: `histoire/taches.md`, "Checks".

- `t200.test.ts` in vitest (T200, B290: with the model of `lumiere.test.ts`, a blob keeps the ground shadow's share of light and blue over red within 5 % and every channel within 3 levels from pale slabs to dark asphalt; the blob of before fails on hue and the night's lift would fail by day on setts (T295: darker ground, the day lift is 3 % on screen; night and Christmas keep both tints)) … Also: `ombres-t185.test.ts`.
- `t396.test.ts` in vitest (T396, 12 tests: shadow offset under 7 cm, every tyre of the three cars in the full tile, the motorbike's two, a car in the air, dust area under the old one, tyre smoke normalised by day, opened objects in one piece with their people and shadow, no flicker at the threshold).
- `node test/contact.mjs` (T45 contact shadows: before/after views `qa/t45/`, ground darker at the foot of bollards, walls and palaces, a cast blob per standing post that goes when it is knocked and never darkens a baked shadow twice, contact under cars and the player, 11 checks)

History, measurements and replaced versions: `histoire/taches.md` (search it, do not read it whole).
