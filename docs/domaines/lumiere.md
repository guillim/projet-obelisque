# Domain: light, shadows, reflections, colours

**How to read this domain (T1131).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, or any light, shadow, reflection, material or colour, wherever its file is; then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/lumiere/histoire/<topic>.md` holds the trials, measurements and replaced versions, word for word as they were written: open one only when you retune that very thing or need the reason behind a figure. How this split was made, and how to redo it: `docs/domaines/METHODE.md`, plan in `tools/docs/plan-lumiere.txt`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The story (what was tried, the figures measured, the version replaced) is appended to `histoire/<topic>.md`. This file changes only for a rule that holds for the whole domain or for a new topic.

## What is in the game

A clear summer afternoon (owner, 19 Dec: strong warm sun, crisp long shadows, leafy trees, saturated grade), reached with baking, colours and environment-map reflections: one sun and one hemisphere light, a tone function inside each material's shader, shadows baked in the ground and wall textures plus one dynamic shadow map for people and cars, blob shadows under everything that moves, a painted or photo sky with haze, cloud shadows that drift, sky reflections on glass, paint and water. Three other lights reuse the same scene with other uniform values: the golden hour, the festival night (lit windows, lamps on stone, a ground that reflects lamps and headlamps, a rainbow cube) and the Christmas evening (the far city baked again under snow, reflecting ice).

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `soleil.ts` (sun, `JOUR`, `TONS`, tone function, exposure), `jeu/monde.ts`; the day's colours and contrast, the golden hour | `docs/domaines/lumiere/jour.md` |
| stone materials, `pierreAuSoleil`, `facades.ts`, `decor/palais.ts`, `decor/vitrages.ts`, `decor/mur.ts`, `decor/marbre.ts`; baked wall shadows, palace glass, shade in a street canyon | `docs/domaines/lumiere/pierre.md` |
| `cuit.ts`, `tools/cuit/`, `client/public/cuit/`; light traced offline for a place (trial, `?cuit`) | `docs/domaines/lumiere/cuit.md` |
| `cuit-matiere.ts`, `tools/cuit/matiere.py`; stone, dirt, wear and roughness photographed offline over 40 m (trial, `?matiere`) | `docs/domaines/lumiere/matiere.md` |
| `cuit-reflets.ts`, `tools/cuit/refleter.py`; the street reflected in glass and puddles (trial, `?reflets`) | `docs/domaines/lumiere/cuit-reflets.md` |
| `porteurs.ts`, `decor/sol-texture.ts`; the single shadow colour, baked and dynamic shadows on the ground, the stage's shadow, who receives baked shade (people, cars) | `docs/domaines/lumiere/ombres.md` |
| `contact.ts`, `debris.ts`; blob shadows, contact shadow under a car, foot occlusion, playa noise | `docs/domaines/lumiere/taches.md` |
| `decor/sol.ts`, `decor/nuages.ts`, `decor/sol-vivant.ts`, `decor/peinture.ts`, `sol-vie.ts`; the ground's tone, sheen, grain, cloud shadows, road paint, puddles | `docs/domaines/lumiere/sol.md` |
| `decor/ciel.ts`, `decor/ciel-photo.ts`, `decor/air.ts`, `tools/tex/ciel.py`; the day sky, haze and fog | `docs/domaines/lumiere/ciel.md` |
| `decor/reflets-ciel.ts`, `decor/sud.ts`, `cars-vernis.ts`, `zones/rives.ts`; environment map, car paint and glass, the Seine, mirrors | `docs/domaines/lumiere/reflets.md` |
| `ornements.ts` (`vcMetal`), `decor/reverberes.ts`, `decor/mobilier-pres.ts`, `decor/engins.ts`, `zones/pres-lumiere.ts`; metalwork, lit screens (`MAT.ecran`), scenery vehicles, furniture images, carried things, smoke, baked shop interiors | `docs/domaines/lumiere/objets.md` |
| `personnages/materiaux.ts`, `gens-nuit.ts`, `lampes.ts`, `feux.ts`, `gens-dores.ts`; how people take sun, shade, night, lamps and fires | `docs/domaines/lumiere/gens.md` |
| `decor/feuillage.ts`, `decor/arbres-loin.ts`, `decor/allure.ts`; foliage light, far tree masses, greenery on the wall | `docs/domaines/lumiere/arbres.md` |
| `decor/nuit.ts` (`eclairer`, `basculerNuit`), `shared/nuit.ts`, `decor/fenetres-nuit.ts`, `decor/lampes-pierre.ts`, `decor/ciel-nuit.ts`, `decor/cube.ts`; a world switch, night stone, lit windows, night skies, the cube's light | `docs/domaines/lumiere/nuit.md` |
| `decor/sol-nuit.ts`, `decor/eclairs.ts`, `decor/phares.ts`; the ground at night, headlamps, beams | `docs/domaines/lumiere/nuit-sol.md` |
| `decor/hiver-loin.ts`, `neige.ts`, `decor/portes.ts`; the Christmas evening: far city, snow, windows, ice, lit doors | `docs/domaines/lumiere/noel.md` |

A change of light often crosses topics: the day's sun also means `ombres.md` and `gens.md`; a new world means `nuit.md` and every topic that has a line per world (`reflets.md` for `VERNIS`, `gens.md`, `arbres.md`, `sol.md`).

## Rules in force for the whole domain

- **No full-screen pass, no WebGPU:** the look is reached with baking, colours and reflections of an environment map. The tone function lives in each material's shader (`jour.md`).
- **Count what you add per pixel.** Ground, stone and fog cover the screen: a rule that adds a texture read or a loop there needs a frame-time measurement (`docs/domaines/performance.md`); prefer per vertex, baked, or a shared uniform. Every topic gives its counted cost.
- **No Three.js light added or removed in play, no new shader program after the warm-up:** it recompiles programs and freezes the phone. A light that comes and goes is a shared uniform, a baked value or additive triangles in a mesh that already exists.
- **A hook that adds a uniform to a shared program is posed by every material of that program** (Three.js 0.187 does not count a hook in the program key; `pierre.md`). The same holds for a program key reused on purpose (`CLE_ARCADES`: `noel.md`).
- **One shadow colour.** Baked shadow, dynamic shadow, blob and wall shade must land on the same tone on the same ground; a shade is never tuned alone (`ombres.md`, `taches.md`).
- **`JOUR` and `OMBRE_JOUR` are references, not knobs:** worlds, foliage and people are set as ratios to them; tuning the day must leave night and Christmas unchanged (`t1090.test.ts`, `jour.md`).
- **Every world switch goes through `eclairer` and `basculerNuit` (`decor/nuit.ts`):** whatever has a day and a night value subscribes there, keeps its day value at the first call and gives it back to the bit. A new world brings its line in each table that has one per world, and its exposure tells it from the others (`nuit.md`).
- **By day the night's and Christmas's additions are exactly neutral** (factor 1, glow 0, no texture read), and nothing of them is built at load: they are built in slices at the first passage.
- **What is lit reads the same clouds, haze and shade as its neighbours:** a new material on the ground or on a wall takes the hooks of its class (`aoSol`, `pierreAuSoleil`, `ombreCuite`, `vcMetal`), never a private formula.
- **No motion blur, no painted cumulus on the dome, no strobe** (photosensitive players: `nuit.md`).
- **Figures are measured on captures of the same scene, with and without the change;** a colour "set by eye" is written as such, with what was not seen on a phone.

## Traps (symptom: rule)

- Furniture or stone changes colour depending on what is drawn first: a hook missing on one material of a shared program (`pierre.md`).
- Christmas or the night moved after a day tuning: a value read from `JOUR` or `TONS` instead of the world's own line (`jour.md`).
- One to three day pixels differ per view after a night change: a block placed inside `reflectedLight` instead of after the sum of the lights (`nuit-sol.md`).
- The festival temple takes Christmas colours: `mur` added to `NOEL.lointain` (`noel.md`).
- People stay unlit by a new ambient light: an `AmbientLight` skips them (`gens.md`).
- Stone lit by a lamp that is still dark: wall pools do not follow the lamplighters (`nuit.md`).
- A beam cut in one step per slab, or a flash when a wall leaves it: `calme` and the bounded reopening (`nuit-sol.md`).
- Triangle totals differ between two builds for no reason: the seeded random under `#test` (`objets.md`).
- Night stars read as snowfall: one texel per star (`nuit.md`).

## Known limits

- Nearly everything here was judged on software-rendered captures: no light, shadow, reflection or world of this domain was verified on a real iPhone, and most frame costs were counted by hand, not measured on a GPU.
- Baked shadows are painted for one sun: the night puts its moon in the sun's place so they stay right (`nuit.md`).
- Rules replaced by later ones are only in the history files (for instance T91's first lights and per-channel exponent, T37's exposure 1.08, T81's per-slab tint, the painted cumulus, the additive lamp pools inside the square, the first `OMBRE_JOUR` values, the lantern's 45 m level of detail).
- Names the old document cited that the code no longer has (checked on 30 Dec): `RIDEAUX` (`pierre.md`).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/lumiere/*.md`); `node test/docs.mjs` reads them all. The scenery's own map is in `docs/domaines/decor.md`.

## Checks

Each topic file lists its tests under "Checks". For any change: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`. Browser steps that also cover this domain (`npm run check -- --only=…`; what a change pulls at a merge is in `client/test/impact.mjs`): `sol`, `saison`, `dorures`, `lointain`, `t48`, `cars`, `t47`, `hd`, `env`, `demarrage`, `perf`, `shots`, `regression`, `nuit.mjs`, `noel.mjs`, `playa.mjs`; only after the owner's yes (`CLAUDE.md` §7). A rendering change gives its page-size delta and, when it can cost frames, the frame-time measurement (`docs/domaines/performance.md`).
