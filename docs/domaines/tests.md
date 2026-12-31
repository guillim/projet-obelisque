# Domain: tests and checks

**How to read this domain (T1135).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/tests/histoire/<topic>.md` holds the measurements, trials and replaced versions, moved as they were: never read whole, searched (`grep -n T766 docs/domaines/tests/histoire/*.md`). What to run and when, and who may: `docs/regles/verifications.md` (§7). What each script of the game proves: "Checks" in its own domain. Publication and the CI workflow: `livraison/ci.md`. Frame-time measurement: `performance.md`.

**Where to write.** A new rule, option, limit, file or check of the harness goes in its topic file, in the same commit as the code: the rule under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. The story (figures measured, what was tried, the version replaced) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for every test. `node test/docs.mjs` refuses a topic file over 16,000 bytes or one that this file does not name. How the split was made: `docs/domaines/METHODE.md`, plan `tools/docs/plan-tests.txt`.

## What exists

One command, `npm run check` (from `client/`), runs the checks in tiers and prints a short summary; short loops exist for a place (`--lieu`) and a shop front (`--devanture`). About 780 vitest files run without a browser; GitHub runs them in sixteen lots on every PR (only those concerned by the change) and on `main` (all). About 75 scripts open Chrome through one shared launcher: they are rendering tests, never run without the owner's yes. `node test/docs.mjs` guards the documents, the repo map, the public repository and tracked images. Nothing here proves anything on a real iPhone.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `client/test/check.mjs`, `impact.mjs`, `port.mjs`, `verrou-dist.mjs`, `avec-paquet.mjs`, `lieu/noms.mjs`, `lieu/devanture.mjs`, `raccord.mjs`, `arbre.mjs`, `apercu.mjs`, scripts of `client/package.json`; an option of the check, a new step, tiers, ports, the measurement lock, `--lieu`, `--devanture`, `npm run types` | `docs/domaines/tests/commande.md` |
| any `*.test.*`, a bench, `client/vitest.config.ts`, `lots.mjs`, `durees.mjs`, `durees-essais.json`, `selection.mjs`, `horloge-serveur.mjs`, `faux-page.ts`, `nuanceurs.ts`, `mutants-monde.mjs`; writing or splitting a test, a test that starts a subprocess, what a PR runs on GitHub | `docs/domaines/tests/vitest.md` |
| `navigateur.mjs`, `chaud.mjs`, `gl-compte.mjs`, `regression.mjs`, `sheet.mjs`, `shots.mjs`, any script that opens Chrome; GPU or software, captures, evidence sheets, `qa/` | `docs/domaines/tests/navigateur.md` |
| `docs.mjs`, `garde-public.mjs`, `garde-base.mjs`, `tools/docs/`, `docs/` (caps, maps, converted domains), `docs/marketing/`, `.claude/`, a document at the root, a tracked image | `docs/domaines/tests/depot.md` |

## Rules in force for every test

- **Default (owner, 27 Dec): `npm run types`, `node test/docs.mjs` and the vitest files of what changed** (a place: `npm run check -- --lieu <nom>`). The whole vitest, and `--fast`, run on GitHub only; `--fast` stays to reproduce a failure.
- **No rendering test without the owner's yes** (`CLAUDE.md` §7): any step that opens a browser, so `npm run check` alone, `--impact`, `--profond`, `--only=<browser step>`, `regression`, `multi`, `ab`, `perf`. Only standing exception: the mini-measurement of a big visual overhaul (`performance.md`, "Measuring frame time"). A builder may open the game once, about a minute, to look at its own change. Every report names what was not run.
- **Prefer a vitest test to a browser script** for anything that does not need pixels: game rules are checked faster than real time on the headless arena and benches (`docs/domaines/tests/vitest.md`).
- **A test must be able to fail:** it is shown red on the old build or by a mutation, with a look-alike control that passes; thresholds come from a measurement of the same scene, not from a count the next task will move.
- **Never wait for a duration, never judge by the clock** in vitest: wait for an event, move the clock, count the work done. No file sets a timeout shorter than the 180 s of `vitest.config.ts`.
- **A new test that starts a subprocess goes into an existing file** (it runs on every PR); a new street number is a case, not a test.
- **Aim at 60 s at most per test file;** a longer one is split through a bench that is not a `*.test.*`.
- **Timing is measured alone:** timed steps run one at a time under `/tmp/obelisque-mesure.lock`; never wrap the whole check in `flock`; a lone `ab.mjs` or `perf.mjs` runs under `flock /tmp/obelisque-mesure.lock`. A script that times frames asks for software rendering.
- **Ports come from `MULTI_PORT`** (the brief gives it); a server started by a test goes through `port.mjs` and fails on a taken port; never kill `server.mjs` processes globally.
- **Every browser script starts Chrome through `navigateur.mjs`;** no page errors; look at the images, do not trust numbers alone; draw calls ≤ ~150, triangles ≈ 290–350k.
- **Captures are never committed (T70):** `qa/` is outside Git except `qa/regression/accepte.json`; evidence sheets go to `<session scratchpad>/planches/<task>/`.
- **Guard messages give file, line and kind, never the value:** CI logs are public. A sample of a secret is built in a temporary repository from joined pieces, never written here.
- **Docs in the same commit;** `node test/docs.mjs` green before every hand-back. No code after `//` on the same line.

## Traps (symptom: rule)

- A step fails minutes later in `relais` on a fresh worktree: the server's packages are missing (`npm ci` in `server/` too) (`commande.md`).
- A browser script that drives walkers by rank or sets its scene on a fixed spot (`multi`, T1286): the ranks of `RANGS` and the posts of `POSTES` belong to the characters (T856a), who take no order and are nobody's friend; pick a free rank and a spot away from every post.
- A lot on GitHub fails with "wrong number of tests": the selection and vitest disagree on a new or renamed file; a deleted or renamed file launches everything (`vitest.md`).
- A PR goes red in `selection.test.mjs` after adding a test with `child_process`: put it in an existing file (`vitest.md`).
- A test green here and red on GitHub: it judged a real duration or set its own short timeout; GitHub's machine is several times slower (`vitest.md`).
- Two phones compared at different server ticks: wait with `Phone.tour()`, never a `sleep` (`vitest.md`).
- A program fails to link on a phone with 17 attributes: a material built by a new path was not added to `toutConstruire` (`vitest.md`).
- A `.ts` named with its folder in a "Files" section is not mapped: the map takes `` `file.ts` `` alone (`depot.md`).
- A merge of an old branch brings captures back: `docs.mjs` prints the `git rm -r --cached` command (`depot.md`).
- Frame checks failing in software on a loaded machine with no fault of the game: count frames by rAF timestamp, provoke slowness with `window.__lent` (`navigateur.md`).

## Known limits

- No test runs on a real iPhone; Linux renders in software, a Mac on its GPU.
- `multi` is outside normal merges: multiplayer can break unnoticed until the run required before a deployment (T9).
- The selection of a PR reads code without running it; only the complete run of `main` sees a fully computed path, after the merge.
- The public guard knows shapes, not secrets; PR texts and CI logs are not read.
- Rules replaced by later ones are only in the history files: the 140-call view budget of the warm bench (now 150), lots shared by number of files (before T725), `CLAUDE.md` at 30,000 bytes with the path table inside (before T1122), 70 simulated seconds of the golden hashes (before T121), the whole vitest run locally at each hand-back (before 27 Dec), the old foot-slide band on rest height (before T78).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/tests/*.md`). `client/test/` holds the harness named there, one vitest file or browser script per check (each listed under "Checks" in the domain of what it tests) and `client/test/lieu/` (the control of places: `docs/lieux/controle.md`).

## Checks

`cd client && node test/docs.mjs` after any change here; `npx vitest run test/selection.test.mjs test/lots.test.mjs test/impact.test.ts test/outils-essais.test.mjs` after a change to the command, the lots or the selection. Each topic file lists its own.
