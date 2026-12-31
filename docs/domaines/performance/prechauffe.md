# Performance: warm-up before play, shader programs and render states (`prechauffe.ts`, `elague.ts`, `decor/trame.ts`)

Everything the game will draw exists before the first frame of play. The order of the load and its announced time: `docs/domaines/performance/chargement.md`. The screen shown meanwhile: `docs/domaines/performance/ecran-charge.md`. Worlds built later: `docs/domaines/performance/mondes.md`.

## Rules in force

- **Nothing is born in play (T34, T444).** After the deferred builds the programs are requested and linked in slices (`lierProgrammes`, both `devant` variants; polled with `KHR_parallel_shader_compile`, else each slice waits for its own), then the scene is drawn in lots (`chaufferEnLots`, `enLots`; together the lots draw exactly what a single forced frame drew): every object once, forced visible and unculled, every "empty" form lifted (instanced mesh with no instance, `instanceCount` 0, zero draw range, invisible material), after the scene callback since the fleet recounts its cars there. So programs, shadow variants, textures and buffers exist, and **every draw made later repeats a render-state signature already drawn** (program × target × blend × colour mask × topology × attribute layout). `node test/demarrage.mjs` fails on a program, texture or buffer born after the tap.
- **A new object is in the scene at load, not created at first use.** Every path that starts the game goes through `begin()` and its gate `quandPret` (`jeu/boucle.ts`); the start screen appears only when all is ready, a failed deferred build does not block it, and nothing is drawn behind the loading screen before.
- **Quality before load time (owner, 26 Dec, T444):** nothing is put off into play to start sooner (`docs/domaines/performance/chargement.md`).
- **One small draw per render state (T474, `dessinsReduits`).** WebGL runs on Metal: the full state (program, vertex formats and strides, blend, colour mask, coverage, topology, target formats, samples) is built inside the first draw that needs it, on WebGL's one thread; triangles, pixels, depth, culling and textures are not part of it. Each lot runs a true image, but only a draw whose state is new reaches the card, cut to one triangle and one instance; a buffer Metal cannot read as it is (unaligned, byte index) is drawn once too. Scenery first in its tramé variant, then what has a twin in the ordinary one.
  - **What costs is the number and length of programs, not the drawing. Share programs:** ANGLE keeps only the 64 to 96 most recent states; the load makes about 150 and a day visit uses 108.
  - **An empty template must have the vertex formats of the real mesh** (two bodies in fade were built in play: the lots' normals had become bytes in T434, their templates not).
  - **Nothing may call `compile` while the scene is hidden:** with no light it links useless programs.
  - `releveLots()` gives the iPhone report lots, states, draws, times and the ten slowest lots with their materials.
- **The first frame draws nothing (T472):** it only updates levels and poses (`scene.visible = false`); the lots draw every object and the start view is drawn before calibration.
- **Failed programs still speak.** `renderer.debug.checkShaderErrors` is off outside `#test` (three blocking calls less per program); `lierProgrammes` checks each program it links and logs it; the iPhone report checks all of them when it opens, those born in play too (`programmesEnEchec`).
- **Same picture, less to compile (T456, `elague.ts`).** At import it solves once the `#if` blocks of Three.js whose answer is known and drops the functions nothing calls; the code left after the preprocessor is the same. `test/elague.test.ts` caps the load at 124 programs and 4.15 M characters.
  - **A module that reads or patches `THREE.ShaderChunk` at import must `import './elague'` first.**
  - **Using a pruned feature** (emissive map, point or spot light, clearcoat, dithering, skinning…) **means removing its word from `JAMAIS`, `ZERO` or `INUTILES`:** otherwise it silently does nothing in the game, and two tests fail.
  - **A material variant with its own fade sets `userData.trame = false` and keys itself with `sansTrame`** (`decor/trame.ts`).
  - Kept on purpose: the T263 twins, the empty zone template, instanced and plain fountains.
- **Scenery in front of the player: a twin program (T263, `decor/devant.ts`).** A second program per scenery material and mesh kind carries the one `discard`, used only on frames where a solid stands between camera and player; **an ordinary program must not carry `discard`.** Both are requested at load and warmed. After load, every program born for an enrolled material (snowy variants, photo pack, a zone) gets its twin in the following frames (`jumeler`, 3 ms a frame at most). A mesh that must have no twin sets `userData.devant = false`.
- **Changing a parameter of a shared material in play** (attribute size, fog, side, map) **links a program in play** (T743).
- Look at an animated or loading screen in WebKit as well as Chrome, and with "Reduce Motion" (`docs/domaines/performance/ecran-charge.md`).

## Limits

- What `demarrage.mjs` measures is emulation: the real Metal states on an iPhone are not verified, nor whether Metal keeps the states ANGLE drops. T474's reading comes from the sources of ANGLE and WebKit (links in `PROGRESS.md`, T474).
- A remote player's name label is still created in play (B92; made when first shown, freed on leave, T211).
- Not measured: load time with the twins' 35 more programs and the second warm-up, the switch frames of the twins (`needsUpdate` on 24 materials a frame), any of it on an iPhone.
- Replaced, history only: T122's single `compileAsync` before the draw (T444's slices), the half-ready start and its 10 s forced start, the first plan of T444's audit (start view first, the rest in play).

## Files

- `prechauffe.ts` (T34 warm-up before play, in slices since T444; T94: the loading screen's fade, the element itself is in `client/index.html`), `jeu/chargement.ts` (T444: steps, their weights, kept durations, blocking guard), `jeu/avancement.ts` (T444: share and seconds left), `jeu/attente-lieu.ts` (T531: what reopening the last place will cost), `jeu/ecran-charge.ts` (T458: what the engine tells the screen; drawing, phrases and tips are in `client/index.html`)
- `elague.ts` (T456: Three.js shader texts without what the game never uses), `decor/trame.ts` (T456: program key of a variant that is never tramé)

## Checks

- `test/premier-dessin.test.ts` (vitest, T474, whole game on the fake card of `faux-page.ts`, which now gives each program's real attributes: one draw of at most a triangle per state, nothing new when all is drawn again, the pack's real bodies and their fades find the states of their templates, no program linked while the scene is hidden)
- `test/elague.test.ts` (vitest, T456: every pruned chunk gives the same code under 60 random sets of defines; no program or light at load uses a pruned feature; ceilings on the number, 127 (owner's agreement, 31 December 2026: a 128th needs a new one), and total size, 4.3 M characters since the sculpted head (T1230), of the load's programs; `T456_MESURE=1` prints them with `--silent=false`). `test/programmes.test.ts` checks the pruned words in every world.
- `node test/demarrage.mjs` (T34, real loop in `#boucle` mode: no new shader program, texture or geometry buffer after the tap while walking, acting, driving, at the concert and around the square; loading indicator when tapping early; guard calibration before the tap, simulated clock, iPhone report; on the Mac GPU since T85, see `tests.md`)

History, measurements and replaced versions: `histoire/prechauffe.md` (search it, do not read it whole).
