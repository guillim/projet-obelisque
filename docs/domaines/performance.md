# Domain: fluidity, load and start-up

**How to read this domain (T1133).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, and before adding any mesh, texture, material or draw call anywhere; then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/performance/histoire/<topic>.md` holds the measurements, trials and replaced versions, moved as they were: never read whole, searched (`grep -n T431 docs/domaines/performance/histoire/*.md`). Rule 3b is in `docs/regles/verifications.md`; how to apply it is "Measuring frame time" below.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The cost record of a task (draw calls, triangles, programs, textures, page bytes before and after, operations per pixel, what was not measured) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes or one that this file does not name. How the split was made: `docs/domaines/METHODE.md`, plan `tools/docs/plan-performance.txt`.

## What is in the game

One self-contained page that paints a loading screen from its first bytes, builds the scene in slices, links every shader program and draws every object once behind that screen, lays the photo and people packs, calibrates the pixel ratio (0.75 to 2) on the real start view and only then shows the start screen; nothing is created in play. In play a guard keeps 50 fps by lowering the pixel ratio, then the photo pack, the dynamic shadow and the crowd. A view is budgeted at 150 draw calls and 350,000 triangles. Three secret worlds and the HD shop fronts are the only things built later. A report and a guided bench bring figures back from the owner's iPhone, and a separate page looks for the load at which a real phone stutters. On his iPhone (23 and 26 Dec) the game held 60 fps at x2; nearly everything added since was counted in software rendering only.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| any new mesh, texture, material or draw call; budgets of a view, merged meshes, `decor/fenetre.ts`, `decor/fusion.ts`, the canvas, page size, density | `docs/domaines/performance/budgets.md` |
| `prechauffe.ts`, `elague.ts`, `decor/trame.ts`, `decor/devant.ts`; a new shader program, material variant or render state; anything that could be born in play | `docs/domaines/performance/prechauffe.md` |
| `jeu/chargement.ts`, `jeu/avancement.ts`, `jeu/attente-lieu.ts`, `jeu/monde.ts`; a new load step or scenery piece (`UNITES`), the announced time, packs before the start | `docs/domaines/performance/chargement.md` |
| `client/index.html` (`#charge`, scripts `place`, `recu`), `jeu/ecran-charge.ts`; the loading screen, its phrases and bar | `docs/domaines/performance/ecran-charge.md` |
| `finesse.ts`, the guard in `jeu/boucle.ts`; pixel ratio, calibration, what is cut when the phone is slow, crowd places by ratio | `docs/domaines/performance/finesse.md` |
| `jeu/rapport.ts`, `rapport-lignes.ts`, `jeu/banc.ts`, `banc-parcours.ts`; `?bench`, `?feuilles=0`, `?lignes=0`, `?lots=0`; a figure from a real iPhone | `docs/domaines/performance/rapport.md` |
| `test/ab.mjs`, `test/ab-zones.mjs`, `test/perf.mjs`, `test/charge.mjs`; reading a frame-time result | `docs/domaines/performance/mesure.md` |
| `client/charge/`; the « Test de charge » page, load limits of a real iPhone | `docs/domaines/performance/charge-iphone.md` |
| `blob.ts`, `ycc.ts`, `tools/blob.py`; data embedded in the page | `docs/domaines/performance/donnees.md` |
| a secret world, the Grand Prix, HD shop fronts: anything built after the load | `docs/domaines/performance/mondes.md` |
| scenery, light, ground, trees, cars: a shader, a texture, geometry | `docs/domaines/performance/couts-decor.md` |
| `personnages/charge.ts`, `lots.ts`, `envoi.ts`, `jeu/rang-joueurs.ts`; people, players, crowds | `docs/domaines/performance/personnes.md` |

## Rules in force for the whole domain

- **Fluidity on iPhone comes first and is paid for:** every visual gain comes with the trick that keeps the frame rate, and its cost is written down (rule 3b: page-size delta from a build of the parent commit, always; frame time as below).
- **Budget of a view at the game camera: at most 150 draw calls and 350,000 triangles** (400,000 with the people pack in `proches.mjs`). Not measured limits; they change only with the owner's agreement. No full-screen pass.
- **New objects are in the scene at load, not created at first use.** After the tap no shader program, texture, geometry buffer or render state is born (`node test/demarrage.mjs`). A mesh that may be needed later sits in the scene with a count of 0 (no draw call). Only exceptions: the secret worlds, built in the dark of their passage, the Grand Prix guide's chevrons (T1440, on accepting the offer: one mesh, one program, disposed after), and the HD shop fronts (`docs/domaines/performance/mondes.md`).
- **Quality before load time (owner, 26 Dec):** nothing is put off into play to start sooner; the loading page tells the truth about the time left; a new scenery piece or load step has its line in `UNITES`.
- **Share programs.** What costs at load is the number and length of programs, not triangles; a new material variant is a new program and new render states. Changing a parameter of a shared material in play links a program in play.
- **Nothing allocated per frame, per step or per person:** reused objects, loops on an index (never `for…of` or a closure in a per-frame path), `hypot` of `shared/maths.ts` instead of `Math.hypot`; the `alloc-*` tests gauge it.
- **A switch by distance or load has a margin and changes one thing at a time;** prefer a sink, a shrink or a fade to a pop.
- **A cost is measured where the change fills the screen most,** not only on the stock views; software rendering gives a ratio between two builds, never an iPhone's frame rate. A figure not measured is written "not measured".
- **The test iPhone has "Reduce Motion" on:** any animated screen is also looked at with that setting, and in WebKit as well as Chrome.
- **Fluidity before sharpness:** the guard (`finesse.ts`) may lower the pixel ratio, hide the photos, cut the dynamic shadow and thin the crowd, in that order (`docs/domaines/performance/finesse.md`).

## Measuring frame time

Rule 3b (owner, 30 Dec), after the funfair (T930): merged unmeasured, it was 19 to 134 % slower, and the correction took 4 h 05.

- **Which tasks.** A big visual overhaul: a place, a ride, a crowd or an effect redrawn as a whole, or whatever the brief calls one. Any other rendering change keeps the old rule: recommend the measurement, run it after the owner's yes.
- **Mini-measurement, before the merge, no yes needed.** The 3 views where the change fills the screen most, 6 pairs, 3 to 4 min once both builds exist. A = build of the parent commit (merge-base with `origin/main`, in a worktree outside the repository), B = yours. From `client/`:
  - beyond the square: `flock /tmp/obelisque-mesure.lock node test/ab-zones.mjs <dist A> <dist B> <place> 6 --vues a,b,c` (`tuileries` for the funfair);
  - on the square: `flock /tmp/obelisque-mesure.lock node test/ab.mjs <A index.html> <B index.html> 6 a,b,c` (absolute paths).
  - Views missing for your place: add them to `VUES` (`ab-zones.mjs`) or `views` (`ab.mjs`), in the same commit.
- **Limit.** +5 % on each view, unless the brief gives another figure. Six pairs are noisy (two identical builds differ by 5 to 8 % at 8 pairs): a view less than 8 points over the limit is measured again alone with 16 pairs, and that figure decides.
- **Over the limit: not merged.** Lighten, with a mini-measurement after each step. Still over after 30 min of lightening: stop, push, and report the figures per view, what was tried and what going lower would cost in looks. The orchestrator asks the owner whether he accepts more; do not keep chasing the figure.
- **Full measurement: once, at the end,** when the drawing no longer changes, and after the owner's yes: every view of the place plus the eye-level, oblique and island views of the square, 16 pairs, two runs, same software rendering (33 min for the funfair). Never between two attempts: that is what the mini-measurement is for.
- The report gives B/A per view and the limit used. Software rendering: only the ratio counts, it says nothing of an iPhone's frame rate. Tools and options: `docs/domaines/performance/mesure.md`.

## Traps (symptom: rule)

- A feature silently does nothing in the game (emissive map, point light, skinning…): `elague.ts` pruned it; remove its word from `JAMAIS`, `ZERO` or `INUTILES` (`prechauffe.md`).
- A hitch the first time something shows: a program or render state born in play; an empty template without the real mesh's vertex formats (`prechauffe.md`).
- Pale dotted outlines on leaf cards or hair: a material counting on the canvas alpha (`budgets.md`).
- A vitest that passes on a Mac and fails on GitHub with allocations: `Math.hypot` or `for…of` in a per-frame path (`mondes.md`, `personnes.md`).
- People drawn on top of each other or with zeroed values: a per-batch value in the shader text, or an attribute missing from the batch geometry (`personnes.md`).
- The loading screen looks frozen or heaps symbols at the top left: "Reduce Motion", WebKit and `<defs>` (`ecran-charge.md`).
- The loading bar test fails after a new scenery piece: its line in `UNITES` is missing (`chargement.md`).
- The game starts blurry and stays so: Low Power Mode read as a slow phone (B152, `finesse.md`).

## Known limits

- Frame time on a real iPhone is known for two builds only (23 and 26 Dec, `rapport.md`); a first visit's load has never been measured on a phone; no load limit has been recorded yet (`charge-iphone.md`).
- Most cost records are counts in software rendering; the views recommended for a measurement and never run are listed in `couts-decor.md` and `personnes.md`.
- Views known over the budget: inside the concert audience, 47 players in view, some night views (`budgets.md`).
- Real Metal states, `WEBGL_multi_draw`, row uploads, WebP and the blob decoder were never verified on iOS Safari.
- Rules replaced by later ones are only in the history files (for instance the 140-call limit, T122's single `compileAsync`, the 10 s forced start, the sliding phrases of the first loading screen).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/performance/*.md`); `node test/docs.mjs` reads them all.

## Checks

Each topic file lists its tests under "Checks". For any change: `npm run types`, the vitest files named for the files touched, `node test/docs.mjs`. Rendering tests (`demarrage.mjs`, `perf.mjs`, `ab.mjs`, `ab-zones.mjs`, `charge.mjs`, `nuit.mjs`, `noel.mjs`, the steps `chaud`, `shots`, `env`, `densite`, `t48`, `hd`) only after the owner's yes (`docs/regles/verifications.md`), except the mini-measurement above.
