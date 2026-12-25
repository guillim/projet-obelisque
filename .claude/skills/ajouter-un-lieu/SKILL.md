---
name: ajouter-un-lieu
description: Ajouter un lieu au jeu au-delà de la place (rue, quai, pont, jardin, quartier). À utiliser dès que le propriétaire demande « ajoute-moi un lieu », « ajoute le… » ou « ajoute la… » suivi d'un nom de lieu, un nouveau quartier, une nouvelle rue ou un nouveau jardin, ou d'agrandir la carte.
---
# Ajouter un lieu (pour l'orchestrateur)

Qualité visée : celle de la rue Royale et des Tuileries. L'orchestrateur ne construit rien ; les agents n'ont pas cette compétence : tout passe par le brief. `<nom>` : un mot en minuscules.

## Règles du lot
- Une branche `lieu-<nom>`, une seule PR à la fin, `origin/main` fusionné juste avant (`PLAN*.md` et `PROGRESS.md` en union). Les agents se suivent, jamais deux à la fois sur ce lieu.
- Numéros : une tâche par étape, deux numéros de backlog par brief (CLAUDE.md §9).
- Budgets donnés au départ : premier paquet à 75 % au plus des octets, triangles et textures (`lieu.mjs --neuf`). Du reste : moitié aux choses reconnaissables, un tiers au sol et aux façades, un sixième aux arbres et à la vie ; jamais plus de 95 %.
- Au plafond, l'agent pousse et rend la suite à un neuf.
- Modèles : `sonnet` pour le relevé ; `builder-visual` pour le reste, avec `model: opus` si son modèle manque ou est à sa limite.

## a. Faisabilité (l'orchestrateur, 2 min, 10 k jetons)
Entrée : le nom. Sortie : porte, cadre, à pied ou voitures, style, choses reconnaissables, travail de moteur. Rien de plus à lire.
1. **Contact.** `grep -hA4 '"porte":' tools/lieux/*/fiche.json ; grep -A4 'export const GATES' shared/world.ts`. Sorties de la place au 25 déc. : rang 0 nord (0, 170.3 ; n 0,1) prise par la rue Royale ; est (grille, porte -1) prise par les Tuileries ; **libres** : rang 1 sud (0, -170.3 ; n 0,-1 ; pont de la Concorde) et rang 2 ouest (-106, -3.3 ; n -1,0 ; Champs-Élysées). Au bout d'une zone : agrandir sa fiche (pas de porte de zone à zone).
2. **Distance** : environ 700 m de l'obélisque au plus (le plus loin essayé est d'environ 600). Au-delà : ciel, horizon et plan lointain de la caméra à revoir (`grep -n '900 m' docs/lieux/moteur.md`), ou une autre entrée.
3. **Cadre** du brouillon : 213 m en x, 344 m en y au plus ; plus long en x, raccourcir ou découper d'abord.
4. **Moteur.** Au sud ou à l'ouest : la grille des marcheurs ne grandit que vers le nord et l'est, hors d'elle chaque pas teste tous les objets : une tâche moteur (`shared/walker.ts`) d'abord. Les voies des voitures IA passent déjà par le pont et les Champs : la zone les suit ou les borne, et changer `LANES` ou `AI_CARS` casse les paires page/serveur (`moteur.md`, « Limits »).
5. **À pied** (`pietons: true`, les voitures s'arrêtent au bord de la place) ou avec voitures. Porte du nord, sud ou ouest : `fermeture: 'lisses'` et `porte` = son rang (le brouillon écrit `grille`, -1, qui est celle des Tuileries).
6. **Style** : `lieu.py --help` (`--style rue|boulevard|jardin` depuis T363 ; sinon le seul brouillon de pierre). Un pont ou un quai n'en a pas : parapets et eau à la main. La place dessine déjà le lointain de ce côté : la zone le remplace (`remplace`) par les mêmes silhouettes.
7. **3 ou 4 choses reconnaissables** (ce qu'on nommerait sur une photo), jamais d'enseigne ni de marque.

Une seule question au propriétaire, A/B, et seulement si la réponse change le résultat.

## b. Relevé et brouillon (`builder`, `model: sonnet` ; 35 appels, contexte 120 k)
Entrée : a. Sortie : `docs/details-<nom>.md` (6 Ko au plus), fiche, paquet. Arrêt : `npm run check -- --lieu <nom>` vert.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Lis en entier `zones.md`, `docs/lieux/fiche.md` et `controle.md` ; les autres domaines par section seulement. 1) `docs/details-<nom>.md`, 6 Ko au plus : dimensions mesurées (position, longueur, largeur, hauteur de chaque chose : <liste>), teintes, sources ; rien à l'estime sans le dire. 2) `python3 tools/lieux/lieu.py <nom> --nouveau [--style <style>] --cadre <x0,x1,y0,y1> --porte <x,y,nx,ny> --releve`, puis porte, aire, fermeture, pelouses, puis `python3 tools/lieux/lieu.py <nom>`. 3) `npm run check -- --lieu <nom>` vert, aucun `ATTENTION`. Aucun détail de façade ni de monument.

## c. Fabrication (un sujet par agent `builder-visual` ; 45 appels, contexte 150 k chacun)
Dans l'ordre : **1. volumes, lumière, sol ; 2. façades ; 3. choses reconnaissables (un agent, deux s'il y en a plus de deux) ; 4. arbres et vie.**  Sortie : paquet (version montée) et planche avant/après. Arrêt : la chose est reconnue à la caméra de jeu et `check --lieu` vert.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Un seul sujet : <sujet>. Lis `zones.md` en entier, `decor.md`, `lumiere.md`, `performance.md` par section (`grep`), `docs/details-<nom>.md`. Budget à toi : <octets> octets, <triangles> triangles, à ne pas dépasser. Avant de toucher : `node test/lieu.mjs <nom> --vue x,y,cap …` (à 4 m et 8 m du sujet), copie la planche ; après, les mêmes vues ; `node test/sheet.mjs avant.jpg apres.jpg --cols 2` vers `<scratchpad>/planches/<T>/`. Regarder ton travail est libre, les suites de rendu non. Fin : `npm run check -- --fast`.

Coller au brief la leçon de son sujet :
- 1 : dimensions avant décor (une église était 16 m trop près, 4 m trop basse) ; teinte des ombres, grain, usure avant les façades.
- 2 : de vrais renfoncements de 0,3 à 0,45 m, encadrements en relief ; deux voisines jamais pareilles.
- 3 : la silhouette et les proportions d'abord, de près comme du fond.
- 4 : les arbres se jugent d'en dessous ; bancs et chaises sont des sièges (devant libre) ; passants sur toute la profondeur ; laisser une sortie aux voitures garées.

## d. Relecture unique (`goldfish-reviewer` ; 30 appels, contexte 120 k) puis une correction (45 appels)
Entrée : la branche et la planche. Sortie : `ok` ou la liste des défauts. Une seule correction, puis fusion ; le reste va au backlog. Pas de troisième tour sans le propriétaire.
> Relis `lieu-<nom>` (tâches <T…>, planche <chemin>). `zones.md` en entier, le reste par section. Liste fixe : 1) tout parcouru **en marchant** (flèches), jamais par `setWalker` : mur invisible, traversée, piège ; 2) retour vers la place du fond et du milieu : 150 appels au plus, même aspect porte fermée et ouverte ; 3) les choses reconnaissables (<liste>) à la caméra de jeu ; 4) à 4 m et 8 m : ombres, grain, renfoncements, voisines ; 5) arbres d'en dessous, sièges, voitures garées prises ; 6) `check --lieu <nom>`, exceptions justifiées ; 7) ni nom ni enseigne, crédits des sources.

## Fin
Fusionner la PR (accord du propriétaire, `--fast` entier et CI verts), publier. **En ligne, le lieu reste fermé tant que le serveur n'est pas redéployé à la main** (`livraison.md`), ce qui coupe les parties en cours : le proposer au propriétaire. Histoire dans `docs/lieux/<nom>.md`, règle nouvelle en une ligne dans `zones.md`. Sources : CC0 libre ; CC BY et données de la Ville de Paris (ODbL) sans demander, créditées dans `README.md` et à l'écran de départ ; autre partage à l'identique ou non commercial : demander.

## Coût estimé (calcul, jamais mesuré)
Aux plafonds (appels × contexte moyen, de 40 k au maximum) : b 2,8 M ; c 17 à 21 M (4 ou 5 agents) ; d 2,4 M ; correction 4,3 M ; fusion 0,8 M : **environ 27 à 32 millions de jetons traités**, surtout relus en cache.
