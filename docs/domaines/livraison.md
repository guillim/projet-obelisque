# Domain: delivery and publishing

**How to read this domain (T1134).** Read this file in full before editing a path that the table of `docs/regles/domaines.md` sends here, then **only the topic files of what you touch** (table below; each at most 16,000 bytes, read in full). `docs/domaines/livraison/histoire/<topic>.md` holds the dated deliveries, trials and replaced versions, moved as they were: never read whole, searched (`grep -n T317 docs/domaines/livraison/histoire/*.md`). What the server does: `reseau.md`. Tests and their harness: `tests.md`. The packs: `textures-hd.md`, `docs/domaines/personnages/paquet.md`, `zones.md`.

**Where to write.** A new rule, limit, file or check goes in its topic file, in the same commit as the code: the rule in force under "Rules in force", in one item; the file under "Files"; the test under "Checks", one line. A delivery made by hand is dated in the "Log" at the top of `PLAN-archive.md`; the story (what was tried, what the owner saw) is appended to `histoire/<topic>.md`. A rule replaced by a later one leaves the topic file and stays in the history. Here: only what holds for the whole domain. `node test/docs.mjs` refuses a topic file over 16,000 bytes or one that this file does not name. How the split was made: `docs/domaines/METHODE.md`, plan `tools/docs/plan-livraison.txt`.

## What is delivered

One self-contained HTML page, plus optional packs fetched after play starts (photos, sky, leaves, people, one pack per place) and a `version.txt`. Every push to `main` that passes CI is published by itself on GitHub Pages, the only copy with multiplayer. Two other copies are refreshed by hand: a Claude artifact (solo) and the owner's blog. The multiplayer server runs on Render's free plan with a Neon Postgres base, and is redeployed by hand. `main` is protected: a pull request and two green checks; some files need the owner's approval.

## Which topic to read

| You touch (files or subject) | Read, in full |
|---|---|
| `deploy/publication.mjs`, a new file in `client/public/tex/` or `client/public/zones/`; sending a build to the artifact or the blog, the load-test page, credits | `docs/domaines/livraison/copies.md` |
| `client/vite.config.ts`, `client/build-cdn.mjs`, `client/dist-cdn/`, the scripts `#maj` and `#recharge` of `client/index.html`, its preview tags, `client/public/jouer.html`, `client/public/partage-*`, `version.txt` | `docs/domaines/livraison/page.md` |
| `.github/`, `.githooks/`; CI jobs and lots, the rule on `main`, Dependabot, code owners, the guards of the public repository and of the base, merging | `docs/domaines/livraison/ci.md` |
| `render.yaml`; the server's host, a redeploy, the base and the counter's key (owner's steps) | `docs/domaines/livraison/serveur.md` |

## Rules in force for the whole domain

- **Only the owner decides a merge on his blog or a server deployment.** Do not propose a redeploy at every delivery; say what stays closed online until then.
- **Everything on `main` that passes is public at once** (GitHub Pages), with no browser opened and no review imposed: a visual or frame-rate defect can go live. Going back is a `git revert` through a pull request; `main` is never force-pushed.
- **The repository is public and so are its CI logs:** no key, token, connection string or account identifier in a file, a commit, a PR or a workflow. Secrets are typed by the owner in the host's settings.
- **A pack travels with the page:** a file the code asks for is listed by `node deploy/publication.mjs`, carries its version in its name, and is sent with `index.html` to every copy; a page sent alone after a pack changed fails silently.
- **A pack is fetched with the page's cookie** (`credentials: 'same-origin'`), or the artifact answers 403.
- **The page stays one self-contained file** that starts on its own; the game script comes after the loading screen; nothing ever reloads the page after JOUER or SE CONNECTER.
- **Page and server have different ages:** the server is redeployed by hand, so every protocol change works both ways (`reseau.md`).
- **The names of the two required checks must not change** (« Vérifications (tsc, vitest, build) », « Documents (n'empêche pas la publication) »): the rule on `main` knows them by name.
- **Reserved to the owner (`.github/CODEOWNERS`):** the list of real people, the base's structure and its guard, `render.yaml`, the workflows.
- **Say which copy received which build** in the "Log" of `PLAN-archive.md`, and what was not seen on his iPhone.

## Traps (symptom: rule)

- Detailed people or photos silently gone on a copy: `index.html` was sent without the renamed pack files (`copies.md`).
- Packs load everywhere but on the iPhone through the artifact: a `fetch` with `credentials: 'omit'` (`copies.md`).
- A reload at each visit: an old `version.txt` left beside a new page (`copies.md`, `page.md`).
- Every PR blocked: a required job was renamed (`ci.md`); a PR green on the wrong base: its base was changed without a push (`ci.md`).
- A skipped job counted as passed: the gathering job lost its `always()` (`ci.md`).
- "Construction" fails after adding a texture: the file is not declared in `deploy/publication.mjs` (`copies.md`).
- A place closed online after a merge: the server was not redeployed (`serveur.md`).
- The artifact tool refuses the file: it is in a worktree, not in the main checkout (`copies.md`).

## Known limits

- The stale-page reload, the twenty taps and most deliveries were never tried on a real iPhone; the history says what the owner reported and when.
- An agent launched from the owner's account passes for him in GitHub's rules.
- The free plan's limits come from its documentation, not from a test.
- Rules replaced by later ones are only in the history files (the people pack names `p1` to `p3` and their file counts, vitest in six lots then in one piece, `main` unprotected, the lists of builds sent).

## Files

The file map is in the "Files" section of each topic file (`docs/domaines/livraison/*.md`).

## Checks

Each topic file lists its checks under "Checks". For any change here: `node deploy/publication.mjs` after a build for the published files, `node test/docs.mjs`, the vitest files named (`maj.test.mjs`, `recharger.test.mjs`), and CI itself for a workflow change (a PR shows the jobs). Browser steps only after the owner's yes.
