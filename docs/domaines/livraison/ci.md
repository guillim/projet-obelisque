# Delivery: GitHub — CI, automatic publication, who may merge (`.github/`, `.githooks/`)

`publication.yml`, the rule on `main`, Dependabot, code owners, the guards. What the tests are: `tests.md`. Manual copies: `docs/domaines/livraison/copies.md`.

## Rules in force

- **`main` publishes itself (T101).** `.github/workflows/publication.yml`: on every PR and every push to `main`, tests, tsc, build and `publication.mjs`; from `main` only (push or manual run), `client/dist` goes to GitHub Pages (`https://guillim.github.io/projet-obelisque/`, relative addresses, the packs follow). Accepted: everything that reaches `main` and passes is public at once, no browser is opened, a visual or frame-rate defect can go live. **Going back: `git revert` then a pull request**; never a force-push.
- **A waiting run on `main` is replaced by a newer push:** if that one fails, the good one before it is not published until a fix or a manual run.
- **Tests in sixteen lots (T725, T766, T1204).** The job `essais` spreads vitest over one machine per lot by each file's duration (`client/test/lots.mjs`; fresh from `main` through the job `durees`, each lot reading the artifact older than the run, T1200: `docs/domaines/tests/vitest.md`), and on a PR runs only the tests concerned (`selection.mjs`); `construction` does tsc, build and the published file list. **The number of lots is the length of `matrix.lot`, written there only:** the command reads it from `strategy.job-total`. **Each lot selects alone, so a lot never falls back on its own (T1205):** if the selection fails (Git), it is retried twice, then the lot is red before vitest; rerun it. Without `--lot`, a failure runs everything. All lots start on every run, a small PR included (no preliminary job). « Vérifications (tsc, vitest, build) » waits for them: **its `always()` is mandatory**, GitHub counts a skipped check as passed. Each lot is capped at 30 min. 18 jobs out of the free account's 20 at once: a second full run waits for machines (calculated: about 5 min for it, 6 with seven lots).
- **`docs.mjs` runs apart** (job « Documents (n'empêche pas la publication) »): it does not hold the publication, but it is required on a PR.
- **Rule « main protection » (T182):** a pull request, and both checks green, « Vérifications (tsc, vitest, build) » and « Documents (n'empêche pas la publication) ». **The rule knows the checks by name: renaming one of these jobs blocks every PR** until the owner fixes the rule. The owner is in its bypass list and his agents act through his account (his decision, 28 Dec).
- **Changing a PR's base emits only `edited`, not listened to:** the green check is still the old base's; push, or close and reopen. Do not add `edited`.
- **Merging without asking (owner, 24 Dec):** the orchestrator merges its own agents' finished work once the quick checks and CI are green and it has looked at it. Pull requests opened by other people stay theirs or the owner's to merge.
- **Guard before the push (B374, T243).** `.githooks/pre-push` runs `client/test/garde-public.mjs --pre-push=<remote>` on the commits and contents the remote does not have yet (content, image metadata, risky names, authors, messages, tags); it refuses and names the file and the kind, never the value. Turned on by hand once per clone (`git config core.hooksPath .githooks`); no agent turns it on.
- **Dependabot: security alerts and fixes only,** no `dependabot.yml` (it would open plain version PRs that the same job would merge). The job `dependabot` merges its PRs by itself when both checks are green, then relaunches the publication (a merge made with `GITHUB_TOKEN` does not trigger it); a red one waits for someone. A fix touching `.github/workflows/`, or a branch someone else pushed last, is merged by hand. `npm audit` alone does not prove no alert is left (Vite 8, 24 Dec).
- **Database structure: the owner's approval only (T728).** Another contributor may open the PR, not merge it; on `main` a violation holds the publication. Structure is written only in `server/schema.ts`; the guard `client/test/garde-base.mjs` refuses elsewhere structure SQL, a base client imported outside `server/base.ts`, another client or ORM in a `package.json`, a base declared in `render.yaml`, a `.sql` or `.prisma` file. It runs in the « Documents » job (first, without install) and in `npm run check`. A comment at the end of a code line is read: reword a sentence that looks like SQL.
- **`.github/CODEOWNERS` reserves to the owner:** `docs/personnes-autorisees.md`, `server/schema.ts`, the guard and its test, `render.yaml`, `.github/workflows/`, and itself. « Require review from Code Owners » and « Dismiss stale pull request approvals » are ticked in the rule (28 Dec): **without the first, nothing would block a merge.**
- **Real people allowed (owner, 28 Dec):** he alone changes `docs/personnes-autorisees.md`.
- **Settings only the owner can change** (agents have no access): the rule on `main`, Pages (Source « GitHub Actions »), code-owner boxes.
- **MIT licence** (`LICENSE`) for what is made in the repository; third-party resources keep theirs (`README.md`, « Licence »).

## Limits

- An agent launched from the owner's account passes for him: only the written instruction stops it. The lock guards the list of people, not the game.
- The base guard reads text: SQL composed at run time, cut by a comment, read from a `.md` or passed to `server/base.ts` from elsewhere is not seen; `leaderboard.test.mjs` and `t727.test.mjs` are exempt. No restricted role on Neon (owner's decision): the server creates its tables at start.
- Without the hook setting, or with `git push --no-verify`, the push guard does nothing; it knows shapes, not secrets; a remote never read makes it reread the whole history.
- Dependabot's merges go live with no review and no browser, Three.js included; its automatic merge was not tried with the code-owner box ticked.
- Sixteen lots: a full run ends in about 3 min 20 (two measured runs), a lot going from 1.5 to 3 min with the speed of its machine (×0.7 to ×1.4 for the same work). Under 2 min needs less total test time and no file over 60 s, not more lots (18 is the most that fits). The free account's limit of 20 jobs comes from GitHub's documentation, not from a test.

## Files

- `.github/CODEOWNERS` (28 déc. : qui doit approuver un changement de `docs/personnes-autorisees.md` et de la structure de la base, T728).
- `.githooks/pre-push` (T243 : la garde du dépôt public avant le push).
- `.github/workflows/publication.yml` (T101: quick checks in CI, publication of `main` on GitHub Pages; T182: merges Dependabot's security fixes).
- `.github/workflows/controle-serveur.yml` (T156: manual check of the live server, `docs/domaines/reseau/lien.md`).

## Checks

- `node client/test/garde-base.mjs` (T728; its test `client/test/garde-base.test.mjs`): database structure only in `server/schema.ts` (`tests.md`).
- `node client/test/garde-public.mjs` (B374, T243: the public-repository guard, also behind `.githooks/pre-push`; `tests.md`).
- `node test/docs.mjs` from `client/`: the job « Documents ».

History, measurements and replaced versions: `histoire/ci.md` (search it, do not read it whole).
