# Light: foliage — tree pictures, crowns, far masses, greenery on the wall (`decor/feuillage.ts`, `decor/arbres-loin.ts`, `decor/allure.ts`, `decor/air.ts`)

Trees are lit outside the scene's lights, by their own uniforms. Their meshes, pictures, species and frost: `docs/domaines/decor/arbres.md`. The lights they follow: `jour.md`. Haze: `ciel.md`.

## Rules in force

- **Foliage is lit by its own uniforms (`LUM` of the foliage, set by `eclairerFeuillage` in `decor/feuillage.ts`), not by the scene's lights:** every world switch must go through `eclairerFeuillage`, which takes a day flag. Night and Christmas start from T91's values; the night's foliage is set as a ratio to the scene's day lights, so a change of the day lights is applied back there (`rapportT36`, `rapportDore`; `t1090.test.ts` fails otherwise).
- **By day the three foliage lights are multiplied per channel by `AIR.feuillage` (T295):** olive and warm in the sun, cooler and darker in the shade (reference shots: sunlit foliage saturation 0.37 to 0.39, ours was 0.69 to 0.79). Since T1090 the golden ratio adds red, not green.
- **At ground level every tree is a T141 picture, lit as such at any distance (T233):** same `LUM` uniforms, same near-player tone, same frost. The T80 per-vertex light of the solid crowns only shows from above and under `?feuilles=0`.
- **Near the player the pictures take the tone of the solid crowns (T212; `GAIN_LOIN`, `glslClair`, shared by the three tree materials):** light × 1 / (1 + `GAIN_LOIN`), rising to T141's tone between 30 and 50 m; no change at night, where the gain is zero. Their shield is the picture's sky-and-ground term × `ECRAN.ombre` (0.42), no texture.
- **Relief by day only (T392; `RELIEF`):** the picture's light goes from × 0.62 at 5 m to × 1.18 at 11 m, by the factor `uGainLoin` that is already 0 at night; under `NEIGE` the line is not compiled. Each tree's tone is its species' (`ESSENCES`, `allure.ts`) with a clearness of its own and of its group; **the mean stays within 1 % of the old single green.** T1160 (trial): × 0.42 to × 1.24, shield `ECRAN.jour` 0.26 by day (`OMBRE_ECRAN`), foliage sky light lower (`AIR.feuillage.ciel`), trunks × `BOIS_JOUR` by day.
- **Frost (T231; `GIVRE` in `feuillage.ts`):** in the Christmas world a picture takes none of the near-player factor and almost none of its tree's own tone; its frost albedo is derived from the solid crowns' frost colour.
- **At night the pictures and their shell take the lamps' warm light** (`LUM.lampes` × `LAMPES_IMAGE` 0.5) on the low flanks of the first rows when the picture faces the square.
- **The fixed vault under near crowns (T250; `t250-voute`)** takes the crowns' per-vertex lights (`hLum`, `LUM`, so it follows `eclairerFeuillage`) × 0.62, plus sunlight through the leaves by vertex only when looking towards the sun; half as bright again at Christmas and hardly frosted. It must stay darker than the shell (`VOUTE.ombre` < `ECRAN.ombre`). The railing's gilded spearheads are painted in the fence texture, unlit, not the `vcMetal` gilding.
- **Far tree masses (T210) are T141 pictures on the T141 material:** lit by the foliage uniforms in every world, not by the far city's baked light; only their dark core keeps the baked light and the far masses' night tint (`FEUILLAGE_LOIN`). Their haze is the far city's (`BRUME_LOIN`, `decor/arbres-loin.ts`), stronger than the scene fog beyond 110 m; by day it goes through `airVoile()` / `airCouleur()` (`ciel.md`).
- **Greenery over the Tuileries wall (T232):** tree pictures with the far flag, lit by the foliage uniforms at the far trees' tone, one tone per picture (0.84 to 1.12). Its shadow on the wall is baked in the wall's vertex colours between the stone and `ombreMur(NL_MUR)`, 85 % of the way at most.
- **Cloud shadows (T436) do not reach tree crowns:** they keep the full sun (`sol.md`).

## Limits

- Colours of T210, T212, T232 and T233 were set by eye on a few views, not measured; the lamps' light on pictures was set on one night view.
- The greenery's baked shadow on the wall does not follow the night.
- Frame time of the foliage terms not measured; an iPhone: never.

## Files

- `decor/feuillage.ts` (foliage light: `eclairerFeuillage`, `NUIT_ARBRES`), `decor/arbres-loin.ts` (far-tree pictures, `GAIN_LOIN`), `decor/allure.ts`, `decor/air.ts` (haze on foliage), `lointain.ts` (far masses, `FEUILLAGE_LOIN_NUIT`). The trees' geometry and map: `docs/domaines/decor.md`.

## Checks

One line per test; what each proves in full: `histoire/arbres.md`, "Checks".
- `t210.test.ts`, `t231.test.ts`, `t232.test.ts`, `t250.test.ts`, `t392.test.ts`, `arbres-loin.test.ts`, `arbres.test.ts` in vitest: found by task number in `client/test/` on 30 Dec (T1131); the old document did not describe them, read the test's header.
- `node test/t80.mjs` (browser step, owner's yes: crowns measured at the garden edge by day and at night).

History, measurements and replaced versions: `histoire/arbres.md` (search it, do not read it whole).
