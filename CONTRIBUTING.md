# Contribuer à Projet Obélisque

Merci de lire `CLAUDE.md` (surtout §3, les règles strictes, et §7, les vérifications) avant toute modification, puis, en entier, le ou les fichiers de `docs/domaines/` que le tableau en tête de `CLAUDE.md` indique pour les chemins que tu touches : les règles propres à chaque partie du jeu ne sont que là. Une nouvelle décision, un nouveau fichier ou un nouveau test s'écrit dans le fichier de son domaine, dans le même commit que le code.

## Ce dépôt est public

Tout ce qui est poussé (fichiers, commits de toutes les branches, texte des PR, journaux de CI) est lisible par tous et reste dans l'historique, même supprimé ensuite. N'y mets jamais de clé, jeton, mot de passe, fichier `.env`, adresse e-mail, numéro, adresse privée ou identifiant de compte (règle complète : `CLAUDE.md` §3). Avant ton premier commit, prends l'adresse `noreply` que GitHub te donne (Settings, Emails, « Keep my email addresses private »), sinon ton adresse personnelle devient publique :

```
git config user.email "<identifiant>+<pseudo>@users.noreply.github.com"
```

Avant de pousser, active une fois dans ton clone la garde qui refuse l'envoi d'une clé, d'une adresse e-mail ou d'un dossier personnel (elle lit ce que le push va publier, en quelques secondes) :

```
git config core.hooksPath .githooks
```

Le réglage vaut pour le clone entier, tous ses worktrees compris ; une branche sans `.githooks/` n'a alors aucune garde.

## Licence

Le projet est sous licence MIT (`LICENSE`). En proposant une pull request, tu acceptes que ta contribution soit publiée sous cette licence.

## Récupérer le dépôt

```
git clone --filter=blob:none https://github.com/guillim/projet-obelisque.git
```

Ce clone léger garde tout l'historique des commits et ne télécharge les anciennes versions des fichiers qu'au besoin (il faut donc du réseau pour les consulter). Un clone complet pèse environ 2 Go, à cause des anciennes captures d'écran. N'utilise pas `--depth 1` : la comparaison visuelle des tests a besoin de retrouver le commit commun avec `main`.

## Avant d'ouvrir une pull request

La PR lance d'elle-même les vérifications rapides sur GitHub, et tout ce qui est fusionné dans `main` est publié automatiquement s'il passe tsc, vitest, le build et le contrôle de la liste des fichiers (`node deploy/publication.mjs`, après le build). Le contrôle des documents (`docs.mjs`) s'affiche à part et ne retient pas la publication. Une PR se fusionne quand ces deux vérifications sont vertes ; seul le propriétaire peut passer outre. La première PR depuis un fork peut attendre un clic du propriétaire avant que les vérifications démarrent.

Chaque PR doit avoir passé les vérifications rapides (`npm run check -- --fast` : tsc, vitest, build, docs, moins d'une minute) sur le commit proposé, et le dire dans sa description.

Les tests de rendu (tout ce qui ouvre un navigateur : `npm run check` seul, `--impact`, `--profond`, `regression`, `multi`) ne sont plus demandés depuis le 23 décembre : la batterie complète prend environ 2 heures. Si tu penses qu'ils sont vraiment nécessaires, écris dans la PR lesquels et pourquoi ; le propriétaire décide.

### Si tu travailles avec un agent

Colle-lui ce prompt tel quel :

```
Tu travailles sur le dépôt guillim/projet-obelisque. Avant d'ouvrir (ou de mettre à jour) ma PR, fais tourner les vérifications rapides du projet et rends-moi un compte rendu honnête.

1. Lis CLAUDE.md (surtout §3 et §7) avant de commencer. Cherche ensuite les chemins modifiés par ma branche (git diff --name-only origin/main...HEAD) dans le tableau en tête de CLAUDE.md, et lis en entier chaque fichier docs/domaines/*.md qu'il indique : les règles du domaine ne sont que là. Vérifie que ma PR les respecte et que ce qu'elle ajoute (décision, fichier, test, limite) est écrit dans le fichier de son domaine, pas dans CLAUDE.md.
2. Mets la branche à jour : git fetch origin && git merge origin/main (résous les conflits s'il y en a, sans perdre mon travail). Puis lance node client/test/docs.mjs : s'il signale des captures dans qa/ (branche commencée avant le 22 décembre), retire-les avec la commande qu'il affiche et commite, avant les vérifications.
3. Installe : cd client && npm ci, puis cd ../server && npm ci.
4. Lance depuis client/ : npm run check -- --fast
   Ne lance aucun test de rendu (npm run check seul, --impact, --profond, regression, multi) sans mon accord : si tu en juges un indispensable, dis-moi lequel, pourquoi et combien de temps il prend, puis attends ma réponse.
5. Si une étape échoue, lis son journal et corrige la cause dans le code. Ne modifie jamais un test, un seuil ou un temps limite pour le faire passer, sauf si c'est le test qui est faux, et dis alors pourquoi. Puis relance seulement ce qui a échoué : npm run check -- --resume. Si une étape échoue puis passe sans aucun changement, signale-la comme instable.
6. Si ma PR change ce qu'on voit, ouvre le jeu et regarde ton changement une fois (une capture suffit). Les images vont dans qa/, hors de Git : n'en ajoute aucune au commit, même avec git add -f.
7. Respecte les règles des fichiers de domaine et celles de CLAUDE.md §3 (le dépôt est public : aucune clé, aucun jeton, aucune adresse e-mail ni donnée personnelle, nulle part ; aucune marque, aucun nom de jeu existant dans le code, les commits ou la PR).
8. Ajoute à la description de la PR :
   - la dernière ligne du résumé (elle doit commencer par « OK : … étape(s) ») ;
   - le commit testé (git rev-parse --short HEAD) ;
   - les étapes relancées et pourquoi ;
   - les tests de rendu non lancés, et ceux que tu recommandes, avec la raison.
9. Rends-moi en 10 lignes maximum : ce qui passe, ce qui a échoué et comment tu l'as corrigé, ce qui n'a pas pu être vérifié.
```

### Si tu le fais à la main

```
cd client && npm ci && cd ../server && npm ci && cd ../client
npm run check -- --fast                        # moins d'une minute
npm run check -- --resume                      # après correction, relance seulement ce qui a échoué
```

Puis colle dans la description de la PR la dernière ligne du résumé (« OK : … étape(s) ») et le commit testé (`git rev-parse --short HEAD`).

Les captures ne se commitent pas : `qa/` est hors de Git, `node test/docs.mjs` échoue sinon et donne la commande qui les retire.

Les mesures de fluidité dépendent de la machine : seuls les écarts avant/après comptent, pas les chiffres bruts.
