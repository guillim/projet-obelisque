# Contribuer à Projet Obélisque

Merci de lire `CLAUDE.md` (surtout §3, les règles strictes, et §7, les vérifications) avant toute modification, puis, en entier, le ou les fichiers de `docs/domaines/` que le tableau en tête de `CLAUDE.md` indique pour les chemins que tu touches : les règles propres à chaque partie du jeu ne sont que là. Une nouvelle décision, un nouveau fichier ou un nouveau test s'écrit dans le fichier de son domaine, dans le même commit que le code.

## Récupérer le dépôt

```
git clone --filter=blob:none https://github.com/guillim/projet-obelisque.git
```

Ce clone léger garde tout l'historique des commits et ne télécharge les anciennes versions des fichiers qu'au besoin (il faut donc du réseau pour les consulter). Un clone complet pèse environ 2 Go, à cause des anciennes captures d'écran. N'utilise pas `--depth 1` : la comparaison visuelle des tests a besoin de retrouver le commit commun avec `main`.

## Avant d'ouvrir une pull request

Chaque PR doit avoir passé la batterie de tests complète (niveau rapide et niveau profond) sur le commit proposé, et le dire dans sa description. Le test multijoueur (`multi`) n'en fait pas partie tant qu'aucun serveur n'est déployé : une PR qui touche le code réseau (`server/`, `shared/proto.ts`, `client/src/net.ts`, `client/src/jeu/reseau.ts`, `client/test/multi.mjs`) le lance en plus avec `--only=multi`.

> Les options `--profond` et `--resume` arrivent avec la fusion du lot 7 (T57, T61–T63). Tant qu'elles ne sont pas sur `main`, `npm run check` seul lance déjà la batterie complète.

### Si tu travailles avec un agent

Colle-lui ce prompt tel quel :

```
Tu travailles sur le dépôt guillim/projet-obelisque. Avant d'ouvrir (ou de mettre à jour) ma PR, fais tourner la batterie de tests complète du projet et rends-moi un compte rendu honnête.

1. Lis CLAUDE.md (surtout §3 et §7) avant de commencer. Cherche ensuite les chemins modifiés par ma branche (git diff --name-only origin/main...HEAD) dans le tableau en tête de CLAUDE.md, et lis en entier chaque fichier docs/domaines/*.md qu'il indique : les règles du domaine ne sont que là. Vérifie que ma PR les respecte et que ce qu'elle ajoute (décision, fichier, test, limite) est écrit dans le fichier de son domaine, pas dans CLAUDE.md.
2. Mets la branche à jour : git fetch origin && git merge origin/main (résous les conflits s'il y en a, sans perdre mon travail). Puis lance node client/test/docs.mjs : s'il signale des captures dans qa/ (branche commencée avant le 22 décembre), retire-les avec la commande qu'il affiche et commite, avant de lancer la batterie : un commit fait après obligerait à tout relancer.
3. Installe : cd client && npm ci, puis cd ../server && npm ci. Il faut Chrome ou Chromium installé (Playwright).
4. Lance depuis client/ : MULTI_PORT=<un port libre> npm run check -- --profond
   Compte environ 1 h 15. Les journaux sont dans qa/.logs/. Cette passe ne lance pas le test multijoueur : si ma branche touche server/, shared/proto.ts, client/src/net.ts, client/src/jeu/reseau.ts ou client/test/multi.mjs, lance aussi MULTI_PORT=<un port libre> npm run check -- --only=multi.
5. Si une étape échoue, lis son journal et corrige la cause dans le code. Ne modifie jamais un test, un seuil ou un temps limite pour le faire passer, sauf si c'est le test qui est faux, et dis alors pourquoi. Puis relance seulement ce qui a échoué : npm run check -- --resume. Si une étape échoue puis passe sans aucun changement, signale-la comme instable.
6. Regarde les images produites dans qa/ (dossier hors de Git : n'en ajoute aucune au commit, même avec git add -f), en particulier qa/regression/planche.jpg : si l'écran a changé alors que ma PR ne devait pas changer le rendu, c'est un défaut.
7. Respecte les règles des fichiers de domaine et celles de CLAUDE.md §3 (aucune marque, aucun nom de jeu existant dans le code, les commits ou la PR).
8. Ajoute à la description de la PR :
   - la dernière ligne du résumé (elle doit commencer par « OK : … étape(s) ») ;
   - le commit testé (git rev-parse --short HEAD) ;
   - les étapes relancées et pourquoi ;
   - la planche de régression (qa/regression/planche.jpg) si le rendu change, collée dans la description : les captures ne sont pas dans Git. Si tu ne peux pas y joindre d'image, donne-moi son chemin pour que je la colle.
9. Rends-moi en 10 lignes maximum : ce qui passe, ce qui a échoué et comment tu l'as corrigé, ce qui n'a pas pu être vérifié.
```

### Si tu le fais à la main

```
cd client && npm ci && cd ../server && npm ci && cd ../client
MULTI_PORT=2700 npm run check -- --profond     # environ 1 h 15
npm run check -- --resume                      # après correction, relance seulement ce qui a échoué
```

Puis colle dans la description de la PR la dernière ligne du résumé (« OK : … étape(s) »), le commit testé (`git rev-parse --short HEAD`) et, si le rendu change, l'image `qa/regression/planche.jpg` elle-même (glisse-la dans la description).

Les captures ne se commitent pas : `qa/` est hors de Git, `node test/docs.mjs` échoue sinon et donne la commande qui les retire.

Les mesures de fluidité dépendent de la machine : seuls les écarts avant/après comptent, pas les chiffres bruts.
