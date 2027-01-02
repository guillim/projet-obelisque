# The assault: actors, weapons, effects, sounds

`client/src/assaut/acteurs/` (T1434, redrawn by T1462). Rules of the mode: `assaut.md`. Scenery and film curve: `assaut-decor.md`.

## What is in it

- API: `creerActeurs(renderer)` (`index.ts`) gives `groupe` (scene), `enMain` (camera), `pas`, `vider`, `liberer`; `creerSons(ctx, sortie)` gives `jouer`, `liberer`. They only read `EtatPartie` and the events.
- Soldiers: `corps.ts` (two sewn bodies, near 4,000 to 6,000 triangles, far under 2,000), `os.ts`, `pose.ts` (feet planted in the world, legs and arms by inverse kinematics, deaths from the game's own fall clips then lowered to the ground), `soldats.ts` (four meshes: team × detail; near detail within 13–15 m, for 4 soldiers at most), `ombres.ts` (one silhouette image for all the shadows).
- Weapons: `mailleur.ts`, `armes.ts`, `armes-petites.ts`, `gants.ts`. Each weapon has three levels: in hand, on a soldier, on the ground. `objets.ts` draws every held, dropped or flying object in one call; `sol.ts` takes each weapon of `armesSol` from the hand that drops it to the exact pick-up point (9 drawn at most, the newest); `main.ts` and `flamme.ts` are the first-person view, with its own field of view and depth: low right at rest, sights on the centre when aiming, sway, bob, recoil, reload, lowered in sprint.
- Matter: `lumiere.ts` holds the two lights, `MATIERE` (cloth, gloves) and `MATIERE_DURE` (metal, polymer, wood: normal detail, worn edges, computed reflection of sky, sun and ground). Both are dimmed by `soleil(x, y, z)` of the scenery.
- Effects: `effets.ts` turns events into `particules.ts` (ring of 420), `marques.ts` (ring of 180 decals), `douilles.ts` (24), `fumee.ts` (6 clouds, 3 slices each, thickness computed); `atlas.ts` holds their images, `chauffe.ts` compiles everything.
- Sounds: `sons-synthese.ts` (66 sounds, 6.34 MiB in memory, computed 5 ms at a time), `sons.ts` (24 voices, distance, walls, pan). `rangBip` drives both the beep and the light of the charge.

## Colour

- Every material ends with `SORTIE_IMAGE` of `assaut/image.ts`, never with the tone mapping of Three.js. Palettes are set for that curve: dull cloth, no saturated orange or blue.
- Fire follows `(k, k², k³)`, `k` falling with age: it reddens as it cools. A fire of fixed hue comes out lemon yellow.
- Dust on pale stone must be darker than the stone, or nobody sees it.
- Bullet holes: the boards of the scenery are drawn 12 to 13 mm in front of their collision box. `marques.ts` brings the depth (only) 5 cm towards the eye and draws after the stencils (`renderOrder` 2.5).
- Readable teams: attack olive-brown, defence slate. Contrast of a body against what is behind it at 40 m, attack / defence: sun 0.53 / 0.66, shade 0.56 / 0.76, gallery 0.69 / 0.73, gallery seen from the court 0.58 / 0.74, side view in the sun 0.50 / 0.66. Target 0.49. Measure again after any change of palette, `SOLDAT`, fog or exposure: `MESURE=1 node test/assaut-acteurs/vues.mjs <folder> lisible`.

## Cost

- Triangles in hand, arms included: knife 7,146, heavy pistol 9,214, pistol 9,278, submachine gun 10,680, shotgun 11,256, assault rifle 12,554, precision rifle 12,874, carbine 13,320 (limit 14,000). On a soldier 116 to 1,088, on the ground 80 to 527.
- Court with 8 players firing (one in first person), 9 weapons on the ground, a cloud and an explosion: actors 48,050 triangles and 12 calls; whole picture 128,944 and 31 (limits 150,000 and 90).
- Textures of the actors 5.9 MiB, of the whole mode 26.7 (computed; limits 7 and 32).
- Frame time in software, 6 alternated pairs, T1461 and T1462 together against d7e350c12: 8 players ×1.043, same with cloud and explosion ×1.003, weapon in hand ×1.070, gallery ×1.083, grenade ×1.008 (limit 1.15). Not an iPhone.

## Traps

- The scene must have a `THREE.Fog` before `creerActeurs`, otherwise programs compile again in play. The scenery takes its sun from `SOLEIL` (`lumiere.ts`).
- No `...` spread in per-frame code (it allocates). Never call `clearUpdateRanges` before a draw (two steps without a draw would lose particles). `vider()` at each round start.
- `moi` is hidden from the scene and drawn by `enMain`.

## Checks

- `test/assaut-acteurs.test.ts`: triangles (bodies, weapon in hand, weapon on the ground), planted feet (bone drawn, 1.5 to 5 m/s), fall without a jump (at most 15 cm a frame), sprint lowering and return, detail margin, one single curve and holes drawn after the stencils, allocations, finite values for every weapon and material, a 150 s match between bots (each dropped weapon drawn where the game puts it), sounds (level, end, one colour per weapon, beep).
- Captures, with the owner's agreement: `node test/assaut-acteurs/vues.mjs <folder> [groups]` (rest, aim, fire, reload, soldiers, fall, impacts, grenade, full load).

Limits: the rear of the weapon is not blurred when aiming (it needs a full-screen pass); mid-fall, for a few frames, a body still passes through a near-sitting pose close to the ground; sounds checked by figures and not by ear; at 5 m/s sideways a planted foot slips up to 12 mm per frame.
