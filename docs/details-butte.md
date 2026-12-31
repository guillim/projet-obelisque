# Butte Montmartre (`butte`) : relevé et brouillon (T1243, 31 déc. 2026)

Décidé par le propriétaire, contre la spécification du collaborateur (lot A) : pas de métro, arrivée par téléportation depuis la carte, lieu « sans rue » (T1241), nom interne `butte` (`montmartre` est le boulevard). Basilique à part (T1242). Ski et police : PR suivante.

## Cadre

`style.repere` [526, 2639, 120.25] : origine en bas du square, y vers la basilique (son axe, cap 120,25), x à droite. Toutes les cotes ci-dessous sont dans ce repère. Cadre dessiné x -82..126, y -76..286. Zéro d'altitude : 71,6 m NGF (bas de la place).

## Voies marchables visées

| Voie | x | y | Altitude au-dessus du zéro |
|---|---|---|---|
| Place Saint-Pierre | -52..56 | -54..-36 | 0 à 8 m, descend vers l'est |
| Place Suzanne-Valadon (gare basse) | -60..-34 | -44..0 | 4 à 10 m |
| Square Louise-Michel | -37..55 | -39..117 | 5 à 33 m |
| Rue Foyatier (escaliers) | -61..-53 | -3..136 | 8 à 47 m |
| Rue du Cardinal-Dubois | -60..45 | 112..150 | vers 40 à 45 m |
| Parvis et escalier | -39..42 | 147..175 | jusqu'à 51 m |

Les altitudes par voie sont des ordres de grandeur (relevés ponctuels : place 75,3 m NGF, carrousel 78,0, fontaine 104,9, haut du parvis 122,5).

**Le brouillon ne rend marchable que la place Saint-Pierre** (`style.aire`) : ouvrir le reste exige les volumes (murs, balustrades, marches), sinon les contrôles de marche échouent (on traverse des bords que rien ne dessine).

**Fermé** : intérieur de la basilique, rue Azaïs, rue de Steinkerque, rue de la Bonne à l'arrière, square Nadar, réservoirs, halle (façade seule). Extension est du square (x 65..141, y 100..161) : hors du premier jet. Métro : aucun.

## Sol et relief

`tools/lieux/butte/relief.json` (format `ReliefGrille`), fait par `relief.py` depuis l'IGN RGE ALTI 1 m (service WMS-Raster de data.geopf.fr ; le fichier brut reste hors du dépôt). Grille x -66..66, y -60..186. **Pas encore posée dans le paquet** (aucune clé de fiche n'écrit `sim.relief`, B1645 ; B1646).

| Pas | Poids JSON | Erreur max sur les voies | 99 % |
|---|---|---|---|
| 1,5 m | 68 903 o | 1,55 m | 0,54 m |
| 2 m | 38 910 o | 2,08 m | 0,71 m |
| **3 m (retenu)** | **17 690 o** (7,5 Ko en gzip) | **2,61 m** | **0,98 m** |
| 4 m | 10 004 o | 2,66 m | 1,07 m |

Funiculaire : 34,72 m entre les gares sur la grille (réel 36 m sur 108 m de voie) ; `relief.py` échoue au-delà de 1,5 m d'écart.

**Ressauts que la grille ne rend pas** (à faire en solides et marches dessinées, pied à 9 cm au plus) : le grand mur et ses escaliers vers y 84..110 (murs OSM de 6 m) ; les paliers du bas, y -7..1 ; le bord est, x 38..54, y 20..45 ; le haut, y 132..142 (rue du Cardinal-Dubois et parvis). Même un pas de 1,5 m garde 1,55 m d'erreur : affiner ne suffit pas. Proposition : grille aplanie au droit des murs et paliers posés à la main, avec `tient` là où l'on ne marche pas.

## Descente réservée (ski, PR suivante)

Couloir x 4..16 (12 m), y -20..140 (160 m) : aucun arbre relevé entre x 2 et 19, 42,4 m de dénivelé (pente moyenne 27 %), un saut de 5,3 m au grand mur. Ne rien poser dedans hors murs, marches et pelouses ; le carrousel s'arrête à x 3.

## Dimensions et teintes

Voir `tools/lieux/butte/notables.json` (positions, dimensions, difficulté) et `docs/lieux/commerces.md` (commerces). Teintes proposées, **non vérifiées sur photo** : pierre de la basilique `#e9e4d6`, pierre des murs et marches `#c9bfa8`, pelouse `#5f8a3c`, sable des allées `#c8b48c`, zinc des toits `#8f98a3`, brique de la halle `#a9573f`, fer `#3f5a52`.

## Vue sur Paris depuis le parvis : faisabilité

- **Déjà là** (`client/src/lointain.ts`) : disque de sol jusqu'à 580 m, deux anneaux de toits peints (640 et 860 m), monuments en cartes, brume ; `decalagePanorama` fait suivre l'horizon à la caméra hors de la Concorde.
- **Manque** : (1) depuis 51 m de haut, le sol entre 100 et 580 m apparaît nu : une nappe de toits basse au sud ; (2) la carte peinte de la butte (nord, 890 m) reste visible depuis la butte : la replier avec un témoin `remplace` (comme l'Arc, T618) ; (3) la ville du jeu est plate, on verra Paris d'environ 51 m au lieu d'à peu près 90 m en réalité ; (4) repères lointains à replacer d'après le vrai plan.
- **Coût estimé** (non mesuré) : 2 000 triangles, 1 appel, texture des toits réutilisée ; environ une tâche de `builder-visual`. À juger avant tout détail.

## Sources

OpenStreetMap, © ses contributeurs (ODbL) ; OpenCities (ODbL, hauteurs IGN BD TOPO) ; Ville de Paris, arbres, mobilier (ODbL) ; IGN RGE ALTI 1 m (Licence Ouverte 2.0 : attribution à porter au README quand le relief entre en jeu ; `strictes.md` ne la cite pas). Presse et spécification pour la liste des monuments. Aucune donnée Google.

## Brouillon

`tools/lieux/butte/fiche.json`, `horsJeu`, genre `jardin` : 814 116 o, 18 maillages, 20 213 triangles (46 515 instances comprises), textures 15,1 Mo, 1 345 solides ; emprise de la basilique réservée par `style.volumes`. Le schéma n'a pas de champ « avancée ».
