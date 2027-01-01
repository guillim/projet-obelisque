# Contribuer à Projet Obélisque

Merci de t'intéresser au projet. Cette page suffit pour une première pull request ; les règles détaillées sont dans les fichiers qu'elle indique.

## Le chemin court

1. **Joue** cinq minutes : https://guillim.github.io/projet-obelisque/, sur un téléphone en paysage.
2. **Récupère le dépôt** (clone léger, plus bas), règle ton adresse `noreply` et la garde de push (« Ce dépôt est public »).
3. **Choisis quelque chose de petit** et dis-le (« Prendre une tâche »).
4. **Lis les règles de ce que tu touches** : `docs/regles/strictes.md` (§3, règles strictes) et `docs/regles/verifications.md` (§7, vérifications), puis, en entier, chaque fichier de `docs/domaines/` que le tableau de `docs/regles/domaines.md` indique pour tes chemins. Les règles propres à chaque partie du jeu ne sont que là.
5. **Vérifie** ce que tu as changé, puis ouvre la PR vers `main` (« Avant d'ouvrir une pull request »).

Une nouvelle décision, un nouveau fichier ou un nouveau test s'écrit dans le fichier de son domaine, dans le même commit que le code. Code commenté, commits, documentation et textes du jeu sont en français ; une PR décrite en anglais est bienvenue aussi.

## Comment le projet marche

- **Le propriétaire** (`@guillim`) décide de ce qui entre dans le jeu et l'essaie sur son iPhone.
- **Beaucoup de code est écrit par des agents IA** : une session principale répartit le travail, des agents font chacun une tâche. `CLAUDE.md` et `docs/regles/` sont leur mémoire commune ; les §8 et §9 (`docs/regles/orchestrateur.md`) ne concernent qu'eux. Les règles du jeu et du code valent pour tout le monde.
- **`PLAN.md`** est la liste partagée : « Next » (tâches ouvertes), « Rues en cours » (lieux en construction), « Backlog » (idées, `B…`). Une tâche (`T…`) finie part dans `PLAN-archive.md` ; le détail technique va dans `PROGRESS.md`.
- Vue d'ensemble du code : `docs/design.md`. Carte des fichiers : section « Files » de chaque fichier de `docs/domaines/`.

## Par quoi commencer

- **Corriger ce que tu vois sur ton téléphone** : dans la PR, dis le modèle, le navigateur, ce que tu faisais et ce qui clochait. Ces essais manquent beaucoup : beaucoup de nouveautés, et tout le multijoueur, n'ont jamais été vus sur de vrais téléphones.
- **Relire une langue que tu parles** : tous les textes du jeu sont dans `client/src/jeu/textes.ts`, une entrée par texte et dix langues (`docs/domaines/jeu/langues.md`).
- **Corriger un défaut limité** du « Backlog » de `PLAN.md`, dans un seul domaine.
- **Corriger la documentation** quand elle ne dit plus la vérité.

Pour une idée plus grosse (nouveau geste, nouveau véhicule, nouveau lieu), ouvre d'abord une PR en brouillon qui la décrit en quelques lignes : la réponse évite de travailler pour rien. Les issues GitHub sont désactivées sur ce dépôt, tout passe donc par les PR.

## Prendre une tâche

Plusieurs branches avancent en même temps. Pour ne pas faire deux fois le même travail :

1. Regarde dans `PLAN.md` et dans les PR ouvertes que personne n'y est (une ligne `doing` est prise).
2. Ouvre tôt une PR en brouillon qui dit ce que tu prends.
3. **N'invente pas de numéro** `T…` ou `B…` : des branches parallèles ont déjà pris le même. Demande-le dans ta PR ; en attendant, travaille sans.
4. Une fois le numéro donné, ajoute ou modifie ta seule ligne de `PLAN.md` : `doing` et ton pseudo, puis `review` quand la PR est prête. La personne qui fusionne archive la ligne.

## Ajouter un lieu

Un lieu (rue, place, jardin) est un paquet généré par `tools/lieux/` et chargé quand on s'en approche. La marche à suivre complète, de la faisabilité à la fusion, est dans `.claude/skills/ajouter-un-lieu/SKILL.md` : un agent la suit, une personne peut la lire. Les règles et budgets sont dans `docs/domaines/zones.md`. Avant de commencer, lis « Rues en cours » dans `PLAN.md` et ouvre une PR en brouillon : deux lieux voisins partagent une porte. Une PR par lieu.

## Créer un monde parallèle

Point d'entrée fortement recommandé : une cabine de toilettes de chantier, comme pour la fête de nuit et le monde de Noël. Le joueur n'a ainsi qu'un seul signe à reconnaître. Trois cabines de la rangée sont encore libres ; donne à la tienne une marque discrète sur la porte. Si ton monde demande une autre entrée, dis pourquoi dans la PR. Détails : `docs/domaines/jeu.md` (« Entrance of a new parallel world »).

## Récupérer le dépôt

```
git clone --filter=blob:none https://github.com/guillim/projet-obelisque.git
```

Ce clone léger garde tout l'historique des commits et ne télécharge les anciennes versions des fichiers qu'au besoin (il faut donc du réseau pour les consulter). Un clone complet pèse environ 2 Go, à cause des anciennes captures d'écran. N'utilise pas `--depth 1` : la comparaison visuelle des tests a besoin de retrouver le commit commun avec `main`.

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

## Base de données

La structure de la base (bases, tables) ne s'écrit que dans `server/schema.ts` et toute PR qui la change attend l'approbation de `@guillim` (`docs/domaines/livraison/ci.md`, T728).

## Avant d'ouvrir une pull request

Lance seulement ce qui concerne ton changement, depuis `client/` ; la liste entière des essais tourne sur GitHub :

| Tu as changé | Lance |
|---|---|
| Du code | `npm run types` (depuis client/), `npx vitest run <essais touchés>`, `node test/docs.mjs` |
| Un lieu | `npm run check -- --lieu <nom>` |
| Des documents | `node test/docs.mjs` |

Les tests de rendu (tout ce qui ouvre un navigateur : `npm run check` seul, `--impact`, `--profond`, `regression`, `multi`) ne sont plus demandés depuis le 23 décembre : la batterie complète prend environ 2 heures. Si tu penses qu'ils sont vraiment nécessaires, écris dans la PR lesquels et pourquoi ; le propriétaire décide. Ouvrir le jeu pour regarder ton changement est toujours une bonne idée.

### Ce que GitHub vérifie, et la fusion

Chaque PR lance `.github/workflows/publication.yml` : les essais vitest que ta modification peut faire rougir (tous sur `main`), en seize lots, avec tsc, le build et la liste des fichiers publiés ; « Vérifications » les résume, et « Documents » (`docs.mjs` et la garde de la base). Il faut que « Vérifications » et « Documents » soient verts pour fusionner. Certains fichiers sensibles (workflows, `render.yaml`, `server/schema.ts`, `docs/personnes-autorisees.md` : liste dans `.github/CODEOWNERS`) attendent en plus l'accord de `@guillim`. La première PR depuis un fork peut attendre un clic du propriétaire avant que les vérifications démarrent.

Une fois fusionnée dans `main`, ta modification est publiée automatiquement si tsc, vitest et le build passent. Le serveur multijoueur, lui, est redéployé à la main. La relecture détaillée vient souvent après la fusion : on peut donc te demander une correction ensuite.

### Si tu travailles avec un agent

Colle-lui ce prompt tel quel :

```
Tu travailles sur le dépôt guillim/projet-obelisque. Avant d'ouvrir (ou de mettre à jour) ma PR, vérifie ce que ma branche change et rends-moi un compte rendu honnête.

1. Lis CLAUDE.md, puis docs/regles/strictes.md (§3) et docs/regles/verifications.md (§7) avant de commencer. Cherche ensuite les chemins modifiés par ma branche (git diff --name-only origin/main...HEAD) dans le tableau de docs/regles/domaines.md, et lis en entier chaque fichier docs/domaines/*.md qu'il indique : les règles du domaine ne sont que là. Vérifie que ma PR les respecte et que ce qu'elle ajoute (décision, fichier, test, limite) est écrit dans le fichier de son domaine, pas dans CLAUDE.md ni docs/regles/.
2. Mets la branche à jour : git fetch origin && git merge origin/main (résous les conflits s'il y en a, sans perdre mon travail). Puis lance node client/test/docs.mjs : s'il signale des captures dans qa/ (branche commencée avant le 22 décembre), retire-les avec la commande qu'il affiche et commite, avant les vérifications.
3. Installe : cd client && npm ci, puis cd ../server && npm ci.
4. Lance depuis client/ : npm run types, puis node test/docs.mjs, puis npx vitest run avec les seuls essais de ce que ma branche change (cherche-les : grep -rl <module> test). Pour un lieu : npm run check -- --lieu <nom>. Ne lance pas vitest en entier ni npm run check -- --fast : GitHub le fait sur la PR.
   Ne lance aucun test de rendu (npm run check seul, --impact, --profond, regression, multi) sans mon accord : si tu en juges un indispensable, dis-moi lequel, pourquoi et combien de temps il prend, puis attends ma réponse.
5. Si une étape échoue, lis son journal et corrige la cause dans le code. Ne modifie jamais un test, un seuil ou un temps limite pour le faire passer, sauf si c'est le test qui est faux, et dis alors pourquoi. Puis relance seulement ce qui a échoué. Si une étape échoue puis passe sans aucun changement, signale-la comme instable.
6. Si ma PR change ce qu'on voit, ouvre le jeu et regarde ton changement une fois (une capture suffit). Les images vont dans qa/, hors de Git : n'en ajoute aucune au commit, même avec git add -f.
7. Respecte les règles des fichiers de domaine et celles de docs/regles/strictes.md (§3 : le dépôt est public : aucune clé, aucun jeton, aucune adresse e-mail ni donnée personnelle, nulle part ; aucune vraie marque (enseignes proches : `docs/lieux/enseignes.md`), aucun nom de jeu existant dans le code, les commits ou la PR ; aucune personne réelle, même évoquée, hors de `docs/personnes-autorisees.md`, que seul le propriétaire modifie).
8. Ajoute à la description de la PR :
   - les commandes lancées et leur résultat (pour un lieu, la dernière ligne du résumé, « OK : … étape(s) ») ;
   - le commit testé (git rev-parse --short HEAD) ;
   - les étapes relancées et pourquoi ;
   - ce qui n'a pas été lancé : vitest entier (GitHub s'en charge), les tests de rendu, et ceux que tu recommandes, avec la raison.
9. Rends-moi en 10 lignes maximum : ce qui passe, ce qui a échoué et comment tu l'as corrigé, ce qui n'a pas pu être vérifié.
```

### Laisser ton agent enchaîner les tâches

Pour que ton agent prenne lui-même une tâche ouverte, colle-lui :

```
Tu travailles sur le dépôt guillim/projet-obelisque. Lis CLAUDE.md et docs/regles/boucle.md. Fais un cycle : lance node tools/docs/suivant.mjs, prends la première tâche « À prendre » que personne n'a, réclame-la comme le dit CONTRIBUTING.md (« Prendre une tâche »), fais-la avec ses essais, puis arrête-toi quand sa PR est prête, avec le compte rendu de l'étape 8 ci-dessus. N'invente aucun numéro T… ou B… : demande-le dans la PR.
```

Retire « Fais un cycle » et « arrête-toi » pour qu'il continue jusqu'à ce que tu l'arrêtes (dans Claude Code : `/loop` sans intervalle, avec ce même texte). Il ne fusionne jamais : c'est le propriétaire.

### Si tu le fais à la main

```
cd client && npm ci && cd ../server && npm ci && cd ../client
npm run types                              # vérification des types, incrémentale
node test/docs.mjs
npx vitest run <essais touchés>            # par exemple : npx vitest run langue
npm run check -- --lieu <nom>              # à la place, pour un lieu
```

`npm run types` ne revérifie que ce qui a bougé (état dans `qa/.logs/tsc.tsbuildinfo`, propre à ta copie ; efface ce fichier pour repartir de zéro). GitHub fait la vérification complète.

Écris dans la description de la PR ce que tu as lancé, le résultat et le commit testé (`git rev-parse --short HEAD`).

Les captures ne se commitent pas : `qa/` est hors de Git, `node test/docs.mjs` échoue sinon et donne la commande qui les retire.

Les mesures de fluidité dépendent de la machine : seuls les écarts avant/après comptent, pas les chiffres bruts.

## Licence

Le projet est sous licence MIT (`LICENSE`). En proposant une pull request, tu acceptes que ta contribution soit publiée sous cette licence.
