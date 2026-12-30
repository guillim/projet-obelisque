# Commands and checks

Sections 6 and 7 of the project memory (cited as `CLAUDE.md` §6, §7, "rule 3b"). Read before running, testing, measuring, handing back or merging. Options and harness: `docs/domaines/tests.md`; what each script proves: "Checks" in its domain file.

## 6. Commands

```
# client
cd client && npm run types && npx vitest run && npx vite build # → client/dist/index.html

# server
cd server && npm run build # → dist/server.mjs

# characters (needs a clone of makehumancommunity/mpfb2; path set in tools/humans/mh.py)
cd tools/humans && python3 bake.py && python3 pack.py # → client/src/humans-data.ts
cd tools/humans && node loin.mjs # → client/src/far-data.ts (always after pack.py)
```

## 7. Checks before reporting

From `client/`, with `MULTI_PORT=<free port>`; one command runs them and sums up (logs in `qa/.logs/`).

| When | Command |
|---|---|
| As you go, before handing back, at a merge | tsc, `docs.mjs`, tests of what changed (a place: `npm run check -- --lieu <nom>`); whole vitest: GitHub only (owner, 27 Dec) |
| Only after the owner's yes | rendering tests: any step that opens a browser (`npm run check` alone, `--impact`, `--profond`, `--only=<browser step>`, `regression`, `multi`, `ab`, `perf`) |
| After a failure | `npm run check -- --resume` (same code only) |

**Merges take minutes (owner, 23 Dec).**

- **Merge first, fix after (owner, 23 Dec: "I prefer you bring fixes post merge"):** once the owner has agreed to a merge, the task goes to `main` as soon as CI is green and its builder has looked at it in the game. The review and any agreed rendering test then run on `main`; fixes go in a follow-up PR. Only a game that does not start, a page error, a broken basic action or a big visual overhaul over its frame-time limit (3b) holds a merge.
- **No rendering test by default,** at any stage, for any agent or PR. One runs only if the owner asks for it, or if an agent strongly recommends it and he agrees. Only standing exception: 3b's mini-measurement.
- **Ask before launching:** an agent that thinks one is needed does not start it: it reports which steps, why, how long; the orchestrator asks the owner (full suite: about 2 hours). No answer: no run, and the merge does not wait.
- **Say what was skipped:** every report names the rendering tests not run. Accepted risk: a visual, frame-rate or multiplayer defect can reach `main`.
- A builder may still open the game to look at its own change (one short probe or capture, about a minute).

1. `npm run types` clean, tests green.
2. When rendering tests were agreed: no page errors, and look at the images they write in `qa/` (outside Git), do not trust numbers alone. Watch draw calls (≤ ~150) and triangles (≈ 290–350k).
3. Networking or actions between players: recommend `multi` to the owner (required before a deployment, T9): `MULTI_PORT=<free port> node test/multi.mjs` with a timeout. The test starts and stops its own server; never kill `server.mjs` processes globally (other worktrees run theirs), only one you started yourself, by its PID.

3b. Any change to rendering (shaders, textures, geometry, characters): give the page-size delta from a build of the parent commit, and recommend the frame-time measurement when the change can cost frames. **Big visual overhaul (owner, 30 Dec):** before the merge its builder runs, without asking, the mini-measurement (3 views, 3 to 4 min). Limit, for any change: +5 %, or the brief's figure; an overhaul still above after 30 min of lightening: the owner decides. Full measurement: once, at the end, after his yes. How: `docs/domaines/performance.md`, "Measuring frame time".

4. Publish `client/dist/index.html` to the artifact, commit, push. A push to `main` also publishes by itself to GitHub Pages once the checks pass (T101).
5. Report in a few lines: what changed, what was verified, what needs his iPhone.

Never wrap the whole check in `flock`: it takes the measurement lock itself, around its timed steps only. A lone `ab.mjs` or `perf.mjs` runs under `flock /tmp/obelisque-mesure.lock`.
