# Projet Obélisque

Browser game for iPhone: a small part of Paris done very well, one self-contained HTML page, free-roam multiplayer. Priorities, in order: **fluidity on iPhone, which never regresses**, then realism, then physical believability. The owner reads replies on a phone: result first, short, honest about what is untested.

## Never

- **Public repo:** no key, token, password, e-mail, address, private host, or anything about the owner's work, in any file, commit, branch, PR or log.
- Never name the reference game or its studio: say "AAA open-world reference".
- No real brand, logo or advertising; no real person outside `docs/personnes-autorisees.md`.
- Assets: generated here, CC0, or a licence §3 allows. Nothing taken from Google Maps or 3D Tiles.
- Impacts are non-graphic: no blood, no injury; people always get back up.
- `shared/` stays deterministic, with no rendering import.
- No rendering test (any step that opens a browser) and no merge without the owner's yes.
- Never force-push `main`, never push to it directly: pull request only.
- Never say something works on a real iPhone.
- Never bump Three.js (`0.187.0`) or add an external asset without asking.
- Code comments, commits, docs and UI text are in French.

## Most forgotten

- The orchestrator delegates: it does not edit code, run builds or read big files. One task ID per subagent, each in its own worktree and branch.
- **One PR per place**, as soon as it is ready and connected, never a whole chain.
- **On a place branch, `main` is merged once, just before the PR.**
- **A drawn place never waits** (`docs/lieux/modeles.md`).
- Read the rules before the edit: the domain file of each path you touch, in full.
- Never pick a task or backlog ID yourself: the brief reserves them.

## Before you ..., read ...

| Before you | Read |
|---|---|
| edit any file | `docs/regles/domaines.md`: path → file of `docs/domaines/` |
| add or change anything: §3 hard rules | `docs/regles/strictes.md` |
| decide something technical: §1 goals, §2 state, §4 decisions, §5 map | `docs/regles/projet.md` |
| run, test, measure, hand back, merge: §6 commands, §7 checks | `docs/regles/verifications.md` |
| brief, orchestrate, answer the owner: §8, §9 | `docs/regles/orchestrateur.md` |
| go from task to task on your own, resume, stop: §10 | `docs/regles/boucle.md` |
| start or finish a task | your row of `PLAN.md` (`grep -n '^| T7 ' PLAN.md`), your section of `PROGRESS.md` |
| build a place, a shop front | skill `ajouter-un-lieu`; `docs/lieux/devantures.md` (always `builder-devanture-simple`) |
