# Light: materials of objects — metalwork, lit screens, vehicles of the scenery, furniture images, smoke, baked shop interiors (`ornements.ts`, `decor/reverberes.ts`, `decor/mobilier-pres.ts`, `decor/camion-caisse.ts`, `decor/engins.ts`, `decor/pelle.ts`, `personnages/accessoires.ts`, `explosion.ts`, `zones/pres-lumiere.ts`)

How a thing that is neither ground, wall nor person is lit without a material or a program of its own. Geometry of furniture and sculpture: `docs/domaines/decor/mobilier.md`, `docs/domaines/decor/sculpture.md`. Cars of the fleet: `voitures.md`, `reflets.md`. Foot occlusion (`aoSol`): `taches.md`.

## Rules in force

- **One shared `vcMetal` material for all metalwork (`ornements.ts`): the vertex-colour alpha is the class.** 0.24 = `PATINE` (T172: matte patinated bronze of the fountain figures); 0.25 to 0.3 unpainted plastic, column and mast iron; 0.35 digger paint; 0.58 vehicle paint; 0.93 chrome; 0.96 glass as a dark tinted mirror; 1 = gold; 2 = lit glass; 3 = `MAT.ecran` (T92). Gilding costs no draw call. **A new object takes a class, never a new material or program.**
- **`MAT.ecran` is a matt surface (roughness 0.92) that also emits its own colour × the shared uniform `ECRAN`** (0.3 by day, 1.3 at night, set by `basculerNuit`; whatever the Christmas world sets): concert banner, stage lenses, the truck's interior, bulbs, the metro globe. Light with no light and no halo sprite.
- **In `vcMetal` gloss and metalness are one number,** so a dark colour reflects little: a body that must keep some sheen is given a lighter colour (truck lower body `0x2a5a92`). It is not the cars' clear coat (`vernis`, fleet materials only).
- **Glass on `vcMetal` is a dark reflectance** (`0x383c3d` on the truck, 0.6 at the sill to 1.35 at the top by vertex): a paler one reads as pure sky blue on a raked windscreen. A vertical pane only mirrors the dark horizon and reads flat black: `glace` (T297) lightens and blues side panes (× 1.7).
- **Lamps and rostral columns have near / far instanced levels (26 m, `decor/reverberes.ts`), reassigned when the player moves 4 m.** The far lantern is matched to the near one **without a triangle more** (T118, B217; orchestrator: fluidity first): `lantern4Loin`, `lantern6Loin`; uprights are not triangles, their shade is mixed into the glass colour (`VERRE_LOIN`), tuned so the mean of the lantern at 26 m equals the near level's by day. `lanternes-loin.test.ts`.
- **Trap when comparing triangle totals between two builds:** under `#test` the player's body is drawn from the seeded `Math.random`, and Three.js draws from it for the identifier of every geometry created at load: one geometry more gives another player body. Compare an inventory per mesh.
- **Truck (T294; `decor/camion-caisse.ts`) and coach, van, diggers (T297; `decor/engins.ts`, `decor/pelle.ts`) use these classes;** dust, earth, the awning's shade (× 0.46 on the west flank: the sun of `SH` comes from the west-south-west) are baked in vertex colours. They receive neither the dynamic shadow nor the baked ground shade; their own cast shadow is baked in the ground. The unlit work-site material (with its world tint of T254) only serves fences, separators, heaps and pallets.
- **Images of the street furniture (T321; `decor/mobilier-pres.ts`):** one Lambert material with a texture and vertex colours, wrapped in `aoSol`; by day it only reflects the scene's lights; at night it adds its own colour per vertex (`LUEUR`: 0.3 for posters, 1.1 for the metro sign and plan since B668), driven by `ECRAN` minus its day value. Baked shades: the awning's on the top of the drum, a gradient by depth in the stairwells (`fond` in `boucheMetro`), which the snow does not follow.
- **Metro stairwells at night (B668): a fifth class of night stone, `bouche`** (`soleil.ts`): ambient cut on the kerb and in the pit and replaced by an emission of the stone's own colour (`pierreNuitB`, `PLAFONNIER` 0.8), from the night-stone uniforms, so exactly zero by day and at Christmas. **The class is chosen per vertex** (`vPnY` forced from the vertex alpha), not by height: the three entrances' pavements are not at one height.
- **Bus shelter panes are opaque** (T252: vertex gradient `ABRI.vitre`, no reflection); pedestal moulding shade `PIEDESTAL.ombre` (`pierre.md`).
- **Coins and cast iron (T163, T183).** The coins' own glow is multiplied by the vertex tint and the facet's facing: 0.62 by day (`PIECE_LUEUR` in `scene.ts`, read in the code on 30 Dec; the T159 note that speaks of 0.3 is in the history and no longer true), 1.5 at night (`PIECE_LUEUR_NUIT`), 1 at Christmas (`NOEL.piece`), set by `eclairer` (`decor/nuit.ts`), which every world switch calls; the day value is kept at the first call and given back (`peinture-mondes.test.ts`). The sun lobe on manhole covers is 0.055 × the sun and follows the studs.
- **Carried things (T158, T299; `personnages/accessoires.ts`):** one `MeshStandardMaterial` (roughness 0.82, two-sided) lit by the scene like the pack people, so it follows the night; reads the baked shade once per vertex (same lookup as `ombreRecue`), no cast shadow. Polished parts (fourth component of the vertex colour: lenses, buckles, bottle) take roughness 0.22 and a sky reflection scaled on the frame's ambient irradiance, so it dims at night. Fabric rule of bags and tops: `docs/domaines/personnages/tenues.md`.
- **Crash smoke follows the scene's lights (T251; `explosion.ts`):** it reads `LUM` (sun, sky and ground, refreshed each frame), sun and ambient half desaturated, ground share 12 % of the underside (the night's pink ground light and blue sky gave a salmon, then a blue cloud). Never a day constant in an effect that exists in every world.
- **Cars of the fleet:** lit materials wrapped in `ombreCuite` (`ombres.md`); paint and worlds through `VERNIS` (`reflets.md`).
- **Baked inside of the near shop fronts (T743, T767; `zones/pres-lumiere.ts`).** Its light is frozen on arrival (sun, hemisphere, reflections): **a world that changes the light must close the zones** (`doitFermer`), as night and Christmas do. The Grand Prix (`decor/gp.ts`, `montrer`) changes it without closing them, so it calls `gelerPres(true)` before its evening and `gelerPres(false)` after the day is back (`jeu/gp.ts`): in between no HD front is shown, loaded or built, in any place (T1303, `t1303-gp-devantures`). Any other world that changes the light with places open must do the same. A front without a trade keeps one mesh; its shaded matte room is baked into `aFen` (`xyz` gain, `w` = `FIGE`) and the common façade material leaves early on those pixels (`SORTIE_FIGEE`, `decor/fenetres-nuit.ts`). **`aFen.w` below −4.5 is reserved.**
- **Point clouds for glows:** lamps are off in daylight since T36; only the concert stage projectors glow by day (`nuit.md`).

## Limits

- Far lanterns: the means match, not the picture: at the game camera the far glass reads as a duller, greyer cream than the near glass between its uprights.
- Colours of the truck, the engines, the furniture images and the smoke were set by eye on captures, not measured; `ECRAN` at Christmas was seen lit on one capture.
- The scenery's vehicles take neither the dynamic shadow nor the baked ground shade.
- Nothing here was seen on an iPhone.

## Files

- `vcMetal` is in `ornements.ts` (map in `decor.md`).
- `decor/reverberes.ts` (near and far lantern), `decor/mobilier-pres.ts` (furniture, metro stairwells), `decor/camion-caisse.ts` (T294), `decor/engins.ts`, `decor/pelle.ts` (T297), `personnages/accessoires.ts` (carried things), `explosion.ts` (smoke, T251), `zones/pres-lumiere.ts` (baked shop fronts), `scene.ts` (coins: `PIECE_LUEUR`, `PIECE_GLSL`), `decor/nuit.ts` (`PIECE_LUEUR_NUIT`).

## Checks

One line per test; what each proves in full: `histoire/objets.md`, "Checks".
- `lanternes-loin.test.ts` in vitest (T118, B217: far and near lantern have the same height, roof width and materials above the glass; the far glass carries the tuned share of the uprights' colour).
- `peinture-mondes.test.ts` in vitest (the coins' glow per world, the day value given back).
- `t294.test.ts`, `t297.test.ts`, `t321.test.ts`, `t251.test.ts` in vitest, `t743-sans-eclairage.test.mjs`, `t767-salle-figee.test.mjs`: found by task number in `client/test/` on 30 Dec (T1131); the old document did not describe them, read the test's header.

History, measurements and replaced versions: `histoire/objets.md` (search it, do not read it whole).
