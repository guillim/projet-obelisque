# Les édifices notables : aucun oubli

Décision du propriétaire (26 déc.), devant la place Saint-Augustin où le Cercle national des armées avait été rendu en immeuble quelconque : « L'objectif, c'est que quand quelqu'un se balade sur notre jeu, il reconnaisse les bâtiments notables, les enseignes notables, les églises notables, etc. Donc ça doit être des consignes claires et explicites au moment où on crée de nouvelles rues ou de nouveaux espaces. »

**Un édifice notable visible depuis un endroit où l'on peut aller est dessiné d'après photos, reconnaissable, ou le lieu n'est pas fini.** « À l'estime » et « immeuble courant » sont interdits pour lui.

## 1. La liste, avant tout dessin (étape b)
- **L'outil d'abord** : `python3 tools/lieux/lieu.py <nom> --notables` (`concorde` : la place) lit le relevé brut et écrit dans `tools/lieux/<nom>/` `candidats.json` (jamais à la main) et les lignes neuves de `notables.json`, à remplir. À relancer quand l'aire s'agrandit.
- Il prend tout ce qui porte `wikidata`, `wikipedia`, `heritage`, `ref:mhs`, `historic`, `tourism` (musée, œuvre, hôtel), `amenity` (culte, théâtre, mairie, ambassade), `building` (église, gare, palais), `man_made`, plus les places, fontaines et statues.
- Sa vue est un calcul à plat : ni hauteurs, ni arbres, ni mur de terrasse ; portée 220 m, 700 m pour un grand édifice, 35 m pour une statue, un hôtel ou une enseigne. Une tour au loin, le grand édifice d'un autre lieu au bout d'une rue, un front entier (rue de Rivoli) ou un café sans étiquette s'ajoutent à la main, sans `osm`. Son rang n'est qu'une proposition.
- Compléter par la base Mérimée, les articles Wikipédia de la rue et de la place, et une question simple : **que montrent les dix premières photos libres de cet endroit ?** Regarder aussi ce qu'on voit au loin dans l'axe des rues.
- Remplir `notables.json` : `rang`, trois `traits`, `sources`, et `etat` : `fait` (`piece` : fichier, espace, nom qu'on y lit), `à faire` (`tache` de PLAN.md, `cout`), `pas visible` ou `rien de particulier` (`raison`). **« Fait » veut dire reconnaissable à la caméra du jeu**, pas seulement dessiné.
  - **Rang 1** : on vient pour lui, ou il ferme une perspective, ou il borde la place. Pièce à lui, comme l'Opéra ou l'église.
  - **Rang 2** : on le reconnaît en passant (théâtre, hôtel, siège, immeuble classé). Façade propre dans l'atlas, porte et enseigne justes.
  - **Rang 3** : pas visible, ou rien de particulier dehors : écrire lequel des deux, avec la vue qui le prouve.
- L'orchestrateur envoie la liste des rangs 1 et 2 au propriétaire avec le premier jet, sans attendre sa réponse.

## 2. Le budget est réservé d'abord
Les rangs 1 et 2 passent avant les immeubles courants, les arbres et la vie. Si le paquet est plein, on simplifie des immeubles ordinaires ou on découpe le lieu ; on ne retire pas un notable.

## 3. Le contrôle, avant de rendre et à la relecture
- `client/test/notables.test.mjs` (dans `--fast`) échoue si un lieu en jeu n'a pas ses deux fichiers, si un candidat manque, si un rang 1 ou 2 n'est ni fait ni à faire, si la pièce ou la tâche n'existe pas, ou si l'aire a grandi de plus de 30 m. Qui dessine un édifice passe sa ligne à `fait` dans le même commit.
- Pour chaque rang 1 et 2 : une capture à la caméra du jeu au cadrage d'une photo libre, et les trois traits cochés un par un.
- Le relecteur refait la liste lui-même depuis le relevé et cherche les absents. Un rang 1 absent ou méconnaissable est **bloquant**.

Les commerces suivent `enseignes.md`. Un nom d'édifice public ou historique peut être écrit (dans le jeu, une plaque ou un fronton) ; un nom de marque, jamais.
