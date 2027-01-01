# Performance: measuring frame time on a computer (`test/ab.mjs`, `test/ab-zones.mjs`, `test/perf.mjs`)

The tools and what their figures mean. **The procedure itself (which tasks, mini-measurement, limit, what to do over it) is in `docs/domaines/performance.md`, "Measuring frame time", read by everyone.** Figures from a real phone: `docs/domaines/performance/rapport.md`. Budgets: `docs/domaines/performance/budgets.md`.

## Rules in force

- **Software rendering gives a ratio, never a frame rate:** B/A on the same machine and the same view; it says nothing of an iPhone. Every timing runs under the machine-wide lock: `flock /tmp/obelisque-mesure.lock node test/ab.mjs …` (never wrap the whole `npm run check` in it).
- **Paired A/B (`test/ab.mjs`, on the square; `test/ab-zones.mjs`, beyond it, T781).** The game loop is stopped, the same view is drawn on A and B in turn, ratio pinned at 1. A = build of the parent commit (merge-base with `origin/main`, in a worktree outside the repository), B = yours.
- **Noise.** Two identical builds differ by 5 to 8 % at 8 pairs (about ±2.5 % over the two runs of T781, A/A): six pairs decide only far from the limit; a view less than 8 points over it is measured again alone with 16 pairs.
- **Measure where the change fills the screen most,** not only the stock views: add the view to `views` (`ab.mjs`) or `VUES` (`ab-zones.mjs`) in the same commit. Views already recommended by past tasks are named in the cost records (`docs/domaines/performance/couts-decor.md`).
- **`ab-zones.mjs` options:** a view with `oeil` is drawn from the air (T1294: `terrasse-*`, `chute-*`, from the Arc); `--vues a,b,c`, `--images`, `--liste` (meshes drawn), `--masque <regex>[;<regex>…]` (cost of a mesh: B with it hidden against B), `--ref place:view,…` (T1054: a place with no "before", each view timed between views of other places; ratio view / reference). It refuses a view where the place draws nothing. One place takes 3 to 10 minutes.
- **A place's low-cost stand-in matters more than its triangles (T1054, T1055):** behind the Colonnade two places were drawn whole for what its arch shows; only what an opening can show is drawn (`porche`, `docs/lieux/moteur.md`).
- **Mind draw order in software rendering (T767):** a ratio of ×1.36 left on a shop-front view was hidden pixels shaded first (×0.98 to ×1.00 once they are skipped), not the front itself.
- `node test/perf.mjs` (frame time of one build) and `node test/charge.mjs` (load stages and GPU texture memory) are rendering tests too: after the owner's yes.
- **The report gives B/A per view and the limit used.**

## Limits

- Measured places (ratios only, tables in `PROGRESS.md`): Étoile, Rond-Point, Grand Palais, La Fayette (T781: over 5 % on one view, the Étoile ring heading west, +7.2 and +6.3 %; the owner accepted that rise, 29 Dec); Louvre to Notre-Dame (T1054: `colonnade` up to +47 % against the square's departure view, +16.8 % at worst since T1055).
- No measurement here says anything of a phone's frame rate; the square's departure view held 60 fps on the owner's iPhone on 23 Dec, that is the only anchor.

## Files

- no source file of its own; the tools are tests: `test/ab.mjs`, `test/ab-zones.mjs`, `test/perf.mjs`, `test/charge.mjs` (harness: `tests.md`)

## Checks

- `test/ab-zones.mjs` (T781, rendering test, only after the owner's yes except for the mini-measurement, "Measuring frame time"): paired A/B frame time beyond the square. Serves two `dist/` over HTTP with their `zones/`, walks door to door to the place, stops the game loop, then draws the same view on A and B in turn (ratio pinned at 1, as in `ab.mjs`); refuses a view where the place draws nothing; `--vues`, `--images`, `--liste` (meshes drawn), `--masque <regex>[;<regex>…]` (cost of a mesh: B with it hidden against B; several masks in one loading). `--ref place:view,…` (T1054, a place with no "before": each view timed between views of other places, each in its own page; ratio view / reference). `tuileries` (T930): eight views of the funfair (rides and walk) and three of somebody passing on the garden walk 20 m away (along it, facing the fair, back to it), the game clock fixed and the same steps played on A and B. Usage and views at the top of the file. One place takes 3 to 10 minutes, mostly loading the chain twice.
- `node test/perf.mjs` (frame time)
- `node test/ab.mjs <A.html> <B.html>` (paired A/B frame time, steadier on a loaded machine)
- `node test/charge.mjs` (load stages and GPU texture memory, one line per texture)

History, measurements and replaced versions: `histoire/mesure.md` (search it, do not read it whole).
