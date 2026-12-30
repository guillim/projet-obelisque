# History of `livraison`: serveur

Text moved as it was from `docs/domaines/livraison.md` by `tools/docs/domaine.py`. Never read by default: search it (`grep -n <word> docs/domaines/livraison/histoire/serveur.md`). The rules in force are in `docs/domaines/livraison/serveur.md`; a decision replaced by a later one stays only here. New history is appended at the end.

## Decisions (as written before the split)

**Serveur multijoueur sur l'offre gratuite de Render (T156, propriétaire, 23 déc.).** `render.yaml` à la racine : un service web Node, région `frankfurt`, construit et lancé depuis `server/` (la construction lit aussi `shared/`, donc pas de `rootDir`), santé sur `/health`, **à redéployer à la main** après une fusion qui touche `server/` ou `shared/` : le service a été créé depuis l'adresse publique du dépôt, et Render ne déploie alors jamais seul (vu le 24 déc. ; `autoDeployTrigger` et `buildFilter` de `render.yaml` ne serviront que si le propriétaire relie GitHub dans Render). Déploiement : bouton « Manual Deploy » de Render, ou l'outil de déploiement Render d'une session (environ 1 min), puis le workflow « Contrôle du serveur ». Entre-temps la page publique est plus récente que le serveur : toute évolution du protocole doit marcher dans les deux sens. Aucun secret, aucune clé. Le service se crée une fois à la main dans Render (Blueprint sur ce dépôt). Son adresse est `SERVEUR_PUBLIC` dans `shared/proto.ts` (`projet-obelisque.onrender.com`, à corriger si Render en donne une autre, puis republier la page et redéployer). Offre gratuite : 512 Mo, moins d'un processeur, endormi après 15 min sans requête ni message (environ une minute pour se réveiller), redémarrage possible à tout moment (SIGTERM puis 30 s), 5 Go sortants par mois pour tous les services gratuits du compte (au-delà, tous suspendus). **Créé le 24 déc.** (service `projet-obelisque`, Francfort, offre gratuite) et contrôlé le jour même depuis une machine de GitHub : `/health` répond, `/` renvoie vers GitHub Pages, la limite par adresse s'applique (16 entrés sur 18), un en-tête d'adresse forgé est refusé avant d'arriver au serveur (403). La compression, elle, ne passe pas : le relais de Render la retire ; depuis T162, en ligne le 24 déc. à 08:02 UTC, les messages sont courts par eux-mêmes (453 octets/s mesurés en ligne pour un joueur immobile, environ 6300 avant). Retour en arrière : `git revert` puis push, ou « rollback » dans Render. Le 26 déc., le propriétaire ne veut pas de redéploiement : les lieux ajoutés depuis (`ZONES_PROTO` 6) restent fermés en ligne ; ne pas le reproposer à chaque envoi. Le `README.md` le remercie par son nom, à sa demande.
**Leaderboard database (T706): what only the owner can do.**
1. On neon.tech, create a free project, region **Frankfurt (AWS eu-central-1)**.
2. Copy its connection string (« Connect », pooled). It is a password: never in the repo, a PR or a chat.
3. In Render, service `projet-obelisque` → Environment → add `DATABASE_URL` with that value → Save.
4. « Manual Deploy » → latest commit of `main` (the merge must be done first), then the « Contrôle du serveur » workflow. `https://projet-obelisque.onrender.com/leaderboard` must answer `{"l":[]}`; tables are created by the server.
5. Look at the last times (Neon, « SQL Editor »): `select id, epreuve, pseudo, secondes, cree_le, annule, version from leaderboard order by cree_le desc limit 30;`
6. Cancel a time (gone from the board within 5 min, the next one moves up): `update leaderboard set annule = true where id = 123;`
7. Cancel every time of a bad build: `update leaderboard set annule = true where version = 'abc1234';`
8. Free a reserved pseudo (lost code): `delete from pseudos where pseudo = 'Paul';`
Until step 3 the server keeps the board in memory only, lost at each sleep.
**Compteur de joueurs (T970) : ce que seul le propriétaire peut faire.**
1. Dans Render, service `projet-obelisque` → Environment → ajouter `STATS_CLE` : une longue suite de lettres et de chiffres (16 ou plus), inventée par lui. C'est un mot de passe : jamais dans le dépôt, une PR ou une discussion. La garder dans son trousseau.
2. Après la fusion : « Manual Deploy » → dernier commit de `main`. Rien n'est compté avant.
3. Ouvrir `https://projet-obelisque.onrender.com/stats` sur l'iPhone, saisir la clé. Sans la variable, l'adresse répond 404.
4. Sans la clé, dans Neon, « SQL Editor » : `select jour, nouveaux + revenus as joueurs, nouveaux, revenus, solo + multi as visites, round(secondes / nullif(solo + multi, 0) / 60.0, 1) as minutes_par_visite, solo, multi from stats_jours order by jour desc limit 30;`

## Files (as written before the split)

- `render.yaml` (T156 : le serveur sur Render).
