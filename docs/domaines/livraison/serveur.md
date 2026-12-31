# Delivery: the multiplayer server and its base (`render.yaml`, Render, Neon)

Where the server runs, who redeploys it, and the steps only the owner can do. What the server does: `reseau.md`. Who approves a table change: `docs/domaines/livraison/ci.md`.

## Rules in force

- **Render free plan (T156).** `render.yaml` at the root: one Node web service, region `frankfurt`, built and started from `server/` (the build reads `shared/` too, so no `rootDir`), health on `/health`. The service is created once by hand in Render (Blueprint on this repository). Its address is `SERVEUR_PUBLIC` in `shared/proto.ts`; if Render gives another, fix it, republish the page and redeploy.
- **Redeployed by hand, and only the owner decides it.** The service was created from the repository's public address, so Render never deploys by itself (`autoDeployTrigger` and `buildFilter` would only serve if the owner links GitHub in Render). After a merge that touches `server/` or `shared/`: « Manual Deploy » in Render, or a session's Render deploy tool (about 1 min), then the workflow « Contrôle du serveur ». A redeploy cuts the games in progress. **Do not propose it at every delivery** (owner, 26 Dec): say once what stays closed online until then.
- **Between two redeploys the public page is newer than the server:** every protocol change works both ways (`docs/domaines/reseau/relais.md`); places added since stay closed online (`docs/domaines/reseau/lieux.md`).
- **No secret in the repository.** `render.yaml` only names `DATABASE_URL` and `STATS_CLE` (`sync: false`); their values are typed by the owner in Render, never in the repo, a PR or a chat.
- **What the free plan gives:** 512 MB, less than one processor, asleep after 15 min without a request (about a minute to wake), a restart possible at any time (SIGTERM then 30 s), 5 GB out a month for all the account's free services (beyond: all suspended).
- **Going back:** `git revert` then redeploy, or « rollback » in Render.
- **Leaderboard base (T706), owner only.** (1) On neon.tech, a free project, region Frankfurt (AWS eu-central-1). (2) Copy its pooled connection string: it is a password. (3) In Render, service `projet-obelisque` → Environment → `DATABASE_URL`. (4) « Manual Deploy » of the latest `main`, then « Contrôle du serveur »; `/leaderboard` must answer `{"l":[]}`; the server creates the tables. Until step 3 the board is in memory, lost at each sleep.
- **Looking after the board (Neon, « SQL Editor »).** Last times: `select id, epreuve, pseudo, secondes, cree_le, annule, version from leaderboard order by cree_le desc limit 30;`. Cancel one (gone within 5 min): `update leaderboard set annule = true where id = 123;`. Cancel a bad build's: `… where version = 'abc1234';`. Free a reserved pseudo (lost code): `delete from pseudos where pseudo = 'Paul';`.
- **Player counter (T970), owner only.** (1) In Render, add `STATS_CLE`: a long run of letters and digits (16 or more) he invents, kept in his keychain. (2) After the merge, « Manual Deploy »; nothing is counted before. (3) Open `/stats` on the server's address and type the key; without the variable it answers 404. (4) Without the key, in Neon: `select jour, nouveaux + revenus as joueurs, nouveaux, revenus, solo + multi as visites, round(secondes / nullif(solo + multi, 0) / 60.0, 1) as minutes_par_visite, solo, multi from stats_jours order by jour desc limit 30;`.

## Limits

- Compression does not pass Render's proxy (`docs/domaines/reseau/debit.md`).
- The limits of the free plan come from Render's documentation, not from a test; nothing is billed without a payment method on the account (to check in Render).
- Which commit the live server runs is not written in the repository: ask the owner.

## Files

- `render.yaml` (T156 : le serveur sur Render).

## Checks

- The manual workflow « Contrôle du serveur » after each redeploy (what it must show: `docs/domaines/reseau/lien.md`).
- `multi` must pass before any deployment (T9; a rendering test, after the owner's yes: `docs/domaines/reseau/relais.md`).

History, measurements and replaced versions: `histoire/serveur.md` (search it, do not read it whole).
