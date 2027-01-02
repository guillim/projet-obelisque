# Light: how people take the light — sun, shade, night, lamps, fires (`personnages/materiaux.ts`, `personnages/gens-nuit.ts`, `personnages/lampes.ts`, `personnages/feux.ts`, `personnages/gens-dores.ts`, `personnages/proches.ts`, `personnages/silhouettes.ts`)

The light terms shared by every level of a person (full bodies, crowd bodies, far silhouettes, carried things). Meshes, textures and looks of people: `personnages.md`; crowd levels and their swaps: `comportements.md`. Their shadows on the ground: `ombres.md`, `taches.md`. Headlamps on people at night: `nuit-sol.md`.

## Rules in force

- **Every level of a person uses the same light terms, and a new term goes into all of them:** full bodies (pack and the ten fallback profiles), crowd bodies at their levels, far silhouettes (`personnages/silhouettes.ts`), carried things (`accessoires.ts`). A level left out shows at the swap.
- **Never a Three.js light for an effect on people:** changing the number of lights recompiles every program. Fires, lamps and festival sources are shared uniforms and one map, summed per vertex.
- **Materials that light themselves read the scene's lights every frame (T78; `LUM`, `suivreLumiere` in `personnages/materiaux.ts`)**, so they follow every world; such a basic material sets `userData.eclaire` so the night does not dim it a second time. `LUM` is also read by the crash smoke: do not change its meaning.
- **A crowd body must keep its brightness when it becomes a full person (T89, T120):** day gains `GAIN_HAUT`, `GAIN_PEAU`, `GAIN_CHEV` in `crowdMat` (tops and skin 8 %, hair 5 %), scaled by `uEnv`, constant sky reflection `ENV_REFLET`; with the pack's textures (T96) the same gains per pixel through the pack's masks. The far silhouettes share these constants (`GAINS`, `ENV_FOULE`, `REFLET_FOULE`): **fit them together, and again whenever the sun, the sky or the pack textures change.** The crowd's environment share is counted against `T36.env`. Measured ratios: `comportements.md`.
- **Far contrast of crowd bodies (T262; `CONTRASTE_LOIN`):** from 14.5 to 18.5 m the crowd shader deepens the baked self-shade, dims the sky light on the side away from the sun (the moon at night) and darkens bottoms and shoes, never skin, hair or a walker (T1232: the sculpted heads stay light); nothing nearer, so the colours fitted at the 14 m swap hold (decision, figures and limits: `docs/domaines/comportements/foule-poses.md`). Lamp and fire light are added after and are not dimmed.
- **Baked ground shade on people:** `ombreRecue`, once per vertex, only on the square (`partSoleil`), and the stage deck's shadow `ombrePlateau` in the four reads: `ombres.md`.
- **People have their own ambient light (T393, B669; `personnages/gens-nuit.ts`: `uGensCiel`, `uGensSol`, refreshed by `suivreLumiere`).** By day an **exact copy of the scene's hemisphere** (same pixels); at the festival night `GENS_NUIT` (cool, 3 times the ground's red at most); at Christmas the hemisphere times `GENS_NEIGE` (T398: sky 1.25, ground 1.7, snow and ice send light back). Reason: the night's hemisphere has a strong salmon ground colour (`0xd88068` × 5.2, there to lift façades and cars off the blue ground), which gave anything upright orange skin and no dark side. Three.js bodies read it in place of the hemisphere's two colours (`LUMIERES`), unlit bodies in place of `LUM.uSky` / `uGround`. **Do not add `uGround` back in a body shader** (`t393-gens.test.ts` fails). Scenery and cars keep the old hemisphere.
- **At night light comes from the sides:** the moon, the lamps (`LAMPES`), and three festival sources summed per vertex in `lampeRecue` under the same uniform test (`FETE`: concert screen, rainbow cube, sound car; inverse square with a half distance of 8 to 13 m, plus a coloured rim when the source is behind the person).
- **Lamp light on people (T258; `personnages/lampes.ts`).** One 192 × 256 RGBA map of the square built once at load from the lamps of `shared/world.ts`: glow at the ground and horizontal direction of the dominant lamp. Every body shader that takes the fire light reads it once per vertex beside it (`lampeRecue`, prepended to `FEUX_GLSL`), **under a uniform test, so by day nothing is read.** `lampesNuit(on)` is called beside `basculerNuit` in `jeu/passage.ts`, screen dark. Christmas (T398): `lampesNoel` sets a force of 5, under `FETE_DES` (10): lamps and headlamps only, not the festival's screen, cube and cold ambient.
- **Fire light on people (T224, B315; `personnages/feux.ts`).** A burning wreck lights people within 9 m, by day and at night, more on the side facing it. Four fires at most in one shared uniform (`FEUX`): the burning wrecks nearest the player; **a slot changes hands only once its fire has faded out (0.5 s) and a lit wreck keeps a 2 m lead,** so nothing jumps. The per-vertex loop stops at once when nothing burns.
- **Trap: adding an `AmbientLight` to the scene would skip people.** Near bodies, fallback profiles and carried things had a uniform ambient term that is always zero here; that uniform is replaced by the fire's vertex value.
- **Painted volume on the near bodies (T272; `VOLUME` in `personnages/proches.ts`):** no ambient-occlusion pass and no texture: the albedo of a pack body is multiplied, from the rest position, by a shade inside the legs, under the hem of the top and on the flanks; it darkens direct and ambient light alike. Decision, cost and limits: `docs/domaines/personnages/tenues.md`.
- **Golden hour terms (T1090; `personnages/gens-dores.ts`, `GENS`):** rim, bounce, shade desaturation, each multiplied by `uJour`; near people only (`jour.md`).
- **People pass into a cloud's shade (T1160).** `lights_fragment_begin` is read when a material compiles (`feux.ts`, `lumieres`), never copied at module load: `poserNuages` patches it in between, and people kept the full sun from T436 to T1160. The golden rim follows (`gens-dores.ts`, `solG`).
- **Self-shadow and cloth of near bodies, trial behind `?corps`, off by default (T1471; `personnages/corps-ombre.ts`).** Eleven capsules per person, from the bones, in the sun's frame at the end of the bone row; a vertex notes which can shade it, a pixel computes only those. In those shaders everything reads `gSol`, never `vSoleil`: a new sun term goes before `brancherCorps`. The flag is read once at load: off, the shader texts are the parent's to the letter.

## Limits

- `?corps` (T1471): the sculpted heads receive nothing from the capsules (no chin on the neck of a player's shirt collar, no shoulder on the jaw), nor do crowd bodies and hair; hands, folds and skirts cast none; faded out from 11 to 13.2 m.
- The lamp map ignores walls and height: the light passes through the stage or the truck, and a body on the cube is lit as on the ground; the double lanterns' larger pool is not told apart. Cars do not take lamp light from this map.
- Fire light: strength judged by eye at 9 m; street furniture, cars and façades receive nothing.
- T258 and T393 were seen on night stills at the game camera; frame time (one texture read and about 12 operations per person vertex at night) not measured.
- Crowd-to-detailed ratios were not measured again after T91's second pass (`t83.mjs` not run), nor after T1090, where crowd bodies only follow the scene's lights while near people gain three terms.
- An iPhone: never.

## Files

- T1090, golden hour: `personnages/gens-dores.ts` (the people's three terms, `GENS`); in `soleil.ts`: `LUMIERES_JOUR`, `rapportDore`, `OMBRE_DU_JOUR`, `SOL_SOLEIL_DU_JOUR`, `TONS.dore`; in `decor/air.ts`: `AIR.soleil`; in `decor/ciel.ts`: `NUAGES_DORES`, `partNuage`, `pixelDore`
- `personnages/feux.ts` (T224: light of burning wrecks on people; test `feux-t224.test.ts`, see `voitures.md`)
- `personnages/gens-nuit.ts` (T393: ambient light of people, festival sources; test `t393-gens.test.ts`)
- `personnages/lampes.ts` (T258: street-lamp light on people at night; test `t258.test.ts`, see `personnages.md`)
- `personnages/corps-ombre.ts` (T1471, trial `?corps`: capsules, self-shadow, cloth)

## Checks

One line per test; what each proves in full: `histoire/gens.md`, "Checks".

- `ombre-t200.test.ts` in vitest (T200; B172: `voitures.md`; B297: the deck lines taken from the real hook of the near bodies and run: shade in the 2 m east and 0.8 m north strips up to the height the deck hides, sun beyond and on the sun side at every height; on a grid around the deck, full shade wherever the rising ray crosses more than 0.4 m of footprint and full sun where it misses it) …
- `t1471-corps.test.ts` in vitest (T1471: flag off, same row width and no word of the trial in the shaders; on, both additions, same key, same attributes; capsule sizes of h1, f1, h4; a point behind a forearm is shaded, one beside it is not)

History, measurements and replaced versions: `histoire/gens.md` (search it, do not read it whole).
