---
name: ajouter-un-lieu
description: Ajouter un lieu au jeu au-delà de la place (rue, quai, pont, jardin, quartier). À utiliser dès que le propriétaire demande « ajoute-moi un lieu », « ajoute le… » ou « ajoute la… » suivi d'un nom de lieu, un nouveau quartier, une nouvelle rue ou un nouveau jardin, ou d'agrandir la carte.
---
# Ajouter un lieu (pour l'orchestrateur)

Qualité visée : celle de la rue Royale et des Tuileries. Les agents n'ont pas cette compétence : tout passe par le brief. `<nom>` : un mot en minuscules.

## Règles du lot
- Une branche `lieu-<nom>`, une seule PR à la fin, `origin/main` fusionné juste avant (`PLAN*.md` et `PROGRESS.md` en union). Les agents se suivent, jamais deux à la fois sur ce lieu ; deux lieux voisins peuvent avancer en parallèle, chacun sur sa branche, puis se raccorder.
- Numéros : une tâche par étape, deux numéros de backlog par brief (CLAUDE.md §9).
- Budgets donnés au départ : premier paquet à 75 % au plus des octets, triangles et textures (`lieu.mjs --neuf`). Du reste : moitié aux choses reconnaissables, un tiers au sol et aux façades, un sixième aux arbres et à la vie ; jamais plus de 95 %. Si une rue doit suivre, garder 3 000 triangles et 11 appels pour sa vue lointaine.
- Au plafond, l'agent pousse et rend la suite à un neuf.
- Modèles : `sonnet` pour le relevé ; `builder-visual` pour le reste, avec `model: opus` si son modèle manque ou est à sa limite.

## a. Faisabilité (l'orchestrateur, 2 min, 10 k jetons)
Entrée : le nom.
1. **Contact.** `grep -hA4 '"porte":' tools/lieux/*/fiche.json ; grep -A4 'export const GATES' shared/world.ts`. Sorties de la place : nord et est prises (rue Royale, Tuileries) ; **libres** : rang 1 sud (0, -170.3 ; n 0,-1 ; pont de la Concorde) et rang 2 ouest (-106, -3.3 ; n -1,0 ; Champs-Élysées). **Au bout d'un lieu : un lieu enfant** (`parent`, porte en biais permise ; `fiche.md`, « Raccord à une porte en biais ») : `royale` → `tronchet` → `haussmann` → `havre`.
2. **Distance** : depuis la place, environ 700 m de l'obélisque ; par lieux enfants, 1 300 m essayés (`havre`), deux lieux chargés au plus.
3. **Cadre** : environ 250 × 500 m (592 m de long essayés) ; au-delà, découper en lieux chaînés.
4. **Moteur.** Au sud ou à l'ouest : la grille des marcheurs ne grandit que vers le nord et l'est : une tâche moteur (`shared/walker.ts`) d'abord. Les voies des voitures IA y passent déjà : la zone les suit ou les borne ; changer `LANES` ou `AI_CARS` casse les paires page/serveur (`moteur.md`, « Limits »).
5. **À pied** (`pietons: true`, les voitures s'arrêtent au bord de la place) ou avec voitures. Porte du nord, sud ou ouest : `fermeture: 'lisses'` et `porte` = son rang.
6. **Style** : `--style rue|boulevard|jardin` (`fiche.md`). Rue en biais : `style.repere`. Un pont ou un quai n'en a pas : parapets et eau à la main. La place dessine déjà le lointain de ce côté : la zone le remplace (`remplace`) ; à l'ouest et au sud, découper d'abord ce lointain (B716).
7. **3 ou 4 choses reconnaissables** (ce qu'on nommerait sur une photo), jamais d'enseigne ni de marque.

Une seule question au propriétaire, A/B, et seulement si la réponse change le résultat.

## b. Relevé et brouillon (`builder`, `model: sonnet` ; 35 appels, contexte 120 k)
Sortie : `docs/details-<nom>.md` (6 Ko au plus), fiche, paquet. Arrêt : `npm run check -- --lieu <nom>` vert.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Lis en entier `zones.md`, `docs/lieux/fiche.md` et `controle.md` ; les autres domaines par section seulement. 1) `docs/details-<nom>.md`, 6 Ko au plus : dimensions mesurées (position, longueur, largeur, hauteur de chaque chose : <liste>), teintes, sources ; rien à l'estime sans le dire. 2) `python3 tools/lieux/lieu.py <nom> --nouveau [--style <style>] --cadre <x0,x1,y0,y1> --porte <x,y,nx,ny> --releve`, puis porte, aire, fermeture, pelouses, puis `python3 tools/lieux/lieu.py <nom>`. Lieu enfant : `--nouveau` ne pose ni `parent`, ni barrière, ni repère, et met `grille` et `pietons: true` : écris-les à la main, avec `horsJeu` jusqu'au raccord ; bâtis l'enfant, puis le parent, deux tours. 3) `npm run check -- --lieu <nom>` vert, aucun `ATTENTION`.

## c. Fabrication (un sujet par agent `builder-visual` ; 45 appels, contexte 150 k chacun)
Dans l'ordre : **1. volumes, lumière, sol ; 2. façades ; 3. choses reconnaissables (un agent, deux s'il y en a plus de deux) ; 4. arbres et vie ; 5. raccord, pour un lieu enfant** (l'étape la plus chère).  Sortie : paquet (version montée) et planche avant/après.
> Tâche <T>, backlog <B>, <B>. Branche `lieu-<nom>`, pousse-la. Un seul sujet : <sujet>. Lis `zones.md` en entier, `decor.md`, `lumiere.md`, `performance.md` par section (`grep`), `docs/details-<nom>.md`. Budget à toi : <octets> octets, <triangles> triangles, à ne pas dépasser. Avant de toucher : `node test/lieu.mjs <nom> --vue x,y,cap …` (à 4 m et 8 m du sujet), copie la planche ; après, les mêmes vues ; `node test/sheet.mjs avant.jpg apres.jpg --cols 2` vers `<scratchpad>/planches/<T>/`. Aucune suite de rendu. Fin : `npm run check -- --fast`.

Coller au brief la leçon de son sujet :
- 1 : dimensions avant décor ; teinte des ombres, grain, usure avant les façades.
- 2 : de vrais renfoncements de 0,3 à 0,45 m, encadrements en relief ; deux voisines jamais pareilles.
- 3 : la silhouette et les proportions d'abord, de près comme du fond.
- 4 : les arbres se jugent d'en dessous ; bancs et chaises sont des sièges (devant libre) ; passants sur toute la profondeur ; laisser une sortie aux voitures garées.
- 5 : `lieu.mjs` ne voit ni trou de ciel ni pan en l'air : regarder chaque porte ouverte et fermée, de face, de biais, au retour ; un parent qui change change de version ; après une fusion de lieux, rebâtir tous les paquets et comparer.

## d. Relecture unique (`goldfish-reviewer` ; 30 appels, contexte 120 k) puis une correction (45 appels)
Une seule correction, puis fusion ; le reste va au backlog.
> Relis `lieu-<nom>` (tâches <T…>, planche <chemin>). `zones.md` en entier, le reste par section. Liste fixe : 1) tout parcouru **en marchant** (flèches), jamais par `setWalker` : mur invisible, traversée, piège ; 2) retour vers la place du fond et du milieu : 150 appels au plus, même aspect porte fermée et ouverte ; 3) les choses reconnaissables (<liste>) à la caméra de jeu ; 4) à 4 m et 8 m : ombres, grain, renfoncements, voisines ; 5) arbres d'en dessous, sièges, voitures garées prises ; 6) `check --lieu <nom>`, exceptions justifiées ; 7) ni nom ni enseigne, crédits des sources.

## Fin
Fusionner la PR (accord du propriétaire, `--fast` entier et CI verts), publier. **En ligne, le lieu reste fermé tant que le serveur n'est pas redéployé à la main** (`livraison.md`), ce qui coupe les parties en cours : le proposer au propriétaire. Histoire dans `docs/lieux/<nom>.md`, règle nouvelle en une ligne dans `zones.md`. Sources : CC0 libre ; CC BY et données de la Ville de Paris (ODbL) sans demander, créditées dans `README.md` et à l'écran de départ ; autre partage à l'identique ou non commercial : demander.

## Coût mesuré (25 déc., jetons traités, presque tous relus en cache)
`tronchet` 33 M, `haussmann` 40 M, `havre` 32 M, relevé commun 5 M, relecture à part : **30 à 40 M par lieu, dont 18 à 25 M pour le seul raccord** ; 7 h pour les trois.
