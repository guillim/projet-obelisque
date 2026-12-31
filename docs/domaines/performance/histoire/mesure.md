# History of `performance`: mesure

Text moved as it was from `docs/domaines/performance.md` by `tools/docs/domaine.py`. Never read by default: search it (`grep -n <word> docs/domaines/performance/histoire/mesure.md`). The rules in force are in `docs/domaines/performance/mesure.md`; a decision replaced by a later one stays only here. New history is appended at the end.

## Decisions (as written before the split)

- **Louvre to Notre-Dame, measured (T1054, 30 Dec; software rendering, ratios only).** Against the square's departure view (60 fps on the owner's iPhone on 23 Dec): `arts`, `pontneuf`, `orfevres` -42 to +11 %, `notredame` -10 to +11 %, `colonnade` up to +47 %. A place's low-cost stand-in matters more than its triangles: behind the Colonnade, `carree` and `louvre` were drawn whole for what its arch shows; since T1055 only what the arch can show is drawn (`porche`, `docs/lieux/moteur.md`): against the same departure view, facade +46.5 to +7.8 %, worst view +49.0 to +16.8 %, square north +12.9 to +5.1 %. Table in `PROGRESS.md`.
- **Étoile, Rond-Point, Grand Palais, La Fayette after PR #354, measured (T781, 29 Dec; `test/ab-zones.mjs`; software rendering on a computer, relative cost only, not a phone's frame rate):** B/A on two runs, noise about ±2.5 % (A/A), square control +1 to +2 %. Over 5 % on one view only, the Étoile ring heading west (+7.2 and +6.3 %); the rest of the ring +1 to +6 %, Rond-Point -1 to +6 %, La Fayette -2 to +2 %. Table in `PROGRESS.md`; waiting for the owner's choice (saving or acceptance). Owner accepted that rise (29 Dec).

## Measuring frame time (as written before the split)

Rule 3b of `CLAUDE.md` (owner, 30 Dec), after the funfair (T930): merged unmeasured, it was 19 to 134 % slower, and the correction took 4 h 05.
- **Which tasks.** A big visual overhaul: a place, a ride, a crowd or an effect redrawn as a whole, or whatever the brief calls one. Any other rendering change keeps the old rule: recommend the measurement, run it after the owner's yes.
- **Mini-measurement, before the merge, no yes needed.** The 3 views where the change fills the screen most, 6 pairs, 3 to 4 min once both builds exist. A = build of the parent commit (merge-base with `origin/main`, in a worktree outside the repository), B = yours. From `client/`:
  - beyond the square: `flock /tmp/obelisque-mesure.lock node test/ab-zones.mjs <dist A> <dist B> <place> 6 --vues a,b,c` (`tuileries` for the funfair);
  - on the square: `flock /tmp/obelisque-mesure.lock node test/ab.mjs <A index.html> <B index.html> 6 a,b,c` (absolute paths).
  - Views missing for your place: add them to `VUES` (`ab-zones.mjs`) or `views` (`ab.mjs`), in the same commit.
- **Limit.** +5 % on each view, unless the brief gives another figure. Six pairs are noisy (two identical builds differ by 5 to 8 % at 8 pairs): a view less than 8 points over the limit is measured again alone with 16 pairs, and that figure decides.
- **Over the limit: not merged.** Lighten, with a mini-measurement after each step. Still over after 30 min of lightening: stop, push, and report the figures per view, what was tried and what going lower would cost in looks. The orchestrator asks the owner whether he accepts more; do not keep chasing the figure.
- **Full measurement: once, at the end,** when the drawing no longer changes, and after the owner's yes: every view of the place plus the eye-level, oblique and island views of the square, 16 pairs, two runs, same software rendering (33 min for the funfair). Never between two attempts: that is what the mini-measurement is for.
- The report gives B/A per view and the limit used. Software rendering: only the ratio counts, it says nothing of an iPhone's frame rate.

## Checks (as written before the split)

- `test/ab-zones.mjs` (T781, rendering test, only after the owner's yes except for the mini-measurement, "Measuring frame time"): paired A/B frame time beyond the square. Serves two `dist/` over HTTP with their `zones/`, walks door to door to the place, stops the game loop, then draws the same view on A and B in turn (ratio pinned at 1, as in `ab.mjs`); refuses a view where the place draws nothing; `--vues`, `--images`, `--liste` (meshes drawn), `--masque <regex>[;<regex>…]` (cost of a mesh: B with it hidden against B; several masks in one loading). `--ref place:view,…` (T1054, a place with no "before": each view timed between views of other places, each in its own page; ratio view / reference). `tuileries` (T930): eight views of the funfair (rides and walk) and three of somebody passing on the garden walk 20 m away (along it, facing the fair, back to it), the game clock fixed and the same steps played on A and B. Usage and views at the top of the file. One place takes 3 to 10 minutes, mostly loading the chain twice.
- `node test/perf.mjs` (frame time)
- `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine)
- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)
