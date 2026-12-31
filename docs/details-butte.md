# Butte Montmartre (`butte`) : relevé (T1243) et volumes (T1244), 31 déc. 2026

Décidé par le propriétaire, contre la spécification du collaborateur (lot A) : pas de métro, arrivée par téléportation depuis la carte, lieu « sans rue » (T1241), nom interne `butte` (`montmartre` est le boulevard). Basilique à part (T1242). Ski et police : PR suivante.

## Cadre

`style.repere` [526, 2639, 120.25] : origine en bas du square, y vers la basilique (son axe, cap 120,25), x à droite. Toutes les cotes ci-dessous sont dans ce repère. Cadre dessiné x -82..126, y -76..286. Zéro d'altitude : 71,6 m NGF (bas de la place).

## Voies marchables, toutes ouvertes

| Voie | x | y | Altitude au-dessus du zéro |
|---|---|---|---|
| Place Saint-Pierre | -52..56 | -54..-36 | 0 à 8 m, descend vers l'est |
| Place Suzanne-Valadon (gare basse) | -60..-34 | -44..0 | 4 à 10 m |
| Square Louise-Michel | -37..55 | -39..117 | 5 à 33 m |
| Rue Foyatier (escaliers) | -61..-53 | -3..136 | 8 à 47 m |
| Rue du Cardinal-Dubois | -60..45 | 112..150 | vers 40 à 45 m |
| Parvis et escalier | -39..42 | 147..175 | jusqu'à 51 m |

Les altitudes par voie sont des ordres de grandeur (relevés ponctuels : place 75,3 m NGF, carrousel 78,0, fontaine 104,9, haut du parvis 122,5).

Elles se tiennent toutes (`AIRE`, seize boîtes, `commun/butte_plan.py`) : de la place au porche de la basilique, 49 m plus haut. Les cotes exactes sont dans le plan, pas ici.

**Fermé** : intérieur de la basilique, rue Azaïs, escaliers à l'est de x 69 (B1653), rue de Steinkerque, rue de la Bonne à l'arrière, square Nadar, réservoirs, halle (façade seule). Extension est du square (x 65..141, y 100..161) : hors du premier jet. Métro : aucun.

## Sol et relief

`tools/lieux/butte/relief.json` (format `ReliefGrille`, clé `paquet.relief` de la fiche), fait par `relief.py` depuis l'IGN RGE ALTI 1 m (service WMS-Raster de data.geopf.fr ; le fichier brut reste hors du dépôt), puis aplani par le plan : 129 × 241 nœuds au pas de **1 m**, 147 105 octets. Le pas de 3 m de T1243 ne tenait ni un palier ni un pied de mur. Écart du relevé seul, selon le pas (T1243) :

| Pas | Poids JSON | Erreur max sur les voies | 99 % |
|---|---|---|---|
| 1,5 m | 68 903 o | 1,55 m | 0,54 m |
| 2 m | 38 910 o | 2,08 m | 0,71 m |
| 3 m | 17 690 o | 2,61 m | 0,98 m |
| 4 m | 10 004 o | 2,66 m | 1,07 m |

Funiculaire : 34,72 m entre les gares sur la grille (réel 36 m sur 108 m de voie) ; `relief.py` échoue au-delà de 1,5 m d'écart.

**Ressauts** : la grille est plate au pied et en tête de chaque mur ; le saut tombe au milieu d'une case, sous l'axe du mur, là où personne ne va. Les volées sont des plans inclinés, les marches dessinées les coupent en leur milieu : le pied s'écarte d'une demi-marche au plus.

## Ce qui est bâti (T1244)

- **Un seul plan** (`commun/butte_plan.py`) : paliers, volées, allées en pas d'âne, murs, aire et réserves. `relief.py` et le constructeur (`commun/butte.py`) le lisent tous deux : dessin, solides et hauteurs ne peuvent pas diverger. Pour bouger une marche : le plan, puis `relief.py`, puis `lieu.py butte`.
- **Sol** : triangulation gourmande de la grille au demi-mètre, à 7 cm près là où l'on marche, 80 cm ailleurs, percée sous les volées et les murs.
- **Murs** : fer à cheval autour du parterre, grand mur à arcades (y 96,5, 9 m), limons, perrons ; balustrades dessus, solides plus hauts que le pas. Le bord d'une aire avance par pas de 10 cm au plus.
- **Basilique** (T1242) : posée à la cote 54,2 (`PORCHE`), copie du paquet, version lointaine au-delà de 110 m. Ses dix degrés de 30 cm sont recouverts par vingt marches de 15 cm, sinon le pied s'écarterait de 15 cm. Les vantaux et leurs piédroits ont leurs solides.
- **Soleil** : dans ce repère il vient de l'ouest (x négatif) ; les murs qui regardent Paris lui tournent le dos et sont éclairés par le renvoi. `zones.py` tourne le soleil avant de lire le constructeur ; l'ombre cuite et l'ombre du joueur vont dans le même sens sur les vues.
- **Réserves laissées vides** : funiculaire x -50..-38, y -10..106 ; carrousel x -8..3, y -16..-5 ; halle x 71..116, y -41..41 ; sud du parvis pour le panorama.

## Descente réservée (ski, PR suivante)

Couloir x 4..16 (12 m), y -20..140 (160 m) : aucun arbre relevé entre x 2 et 19, 42,4 m de dénivelé (pente moyenne 27 %), un saut de 9 m au grand mur (y 96,5). Ni arbre, ni banc, ni réverbère dedans (essai). À franchir par la descente : le fer à cheval (y 0,5), le grand mur et sa balustrade, les limons des volées x 1..8 et -1..7 ; leurs solides arrêtent un marcheur. La règle de la descente (T1248, `docs/domaines/jeu/bosses.md`) les couvre de neige ou les survole et ne lit aucun solide.

## Dimensions et teintes

Voir `tools/lieux/butte/notables.json` (positions, dimensions, difficulté) et `docs/lieux/commerces.md` (commerces). Teintes proposées, **non vérifiées sur photo** : pierre de la basilique `#e9e4d6`, pierre des murs et marches `#c9bfa8`, pelouse `#5f8a3c`, sable des allées `#c8b48c`, zinc des toits `#8f98a3`, brique de la halle `#a9573f`, fer `#3f5a52`.

## Vue sur Paris depuis le parvis : faisabilité

- **Déjà là** (`client/src/lointain.ts`) : disque de sol jusqu'à 580 m, deux anneaux de toits peints (640 et 860 m), monuments en cartes, brume ; `decalagePanorama` fait suivre l'horizon à la caméra hors de la Concorde.
- **Manque** : (1) depuis 51 m de haut, le sol entre 100 et 580 m apparaît nu : une nappe de toits basse au sud ; (2) la carte peinte de la butte (nord, 890 m) reste visible depuis la butte : la replier avec un témoin `remplace` (comme l'Arc, T618) ; (3) la ville du jeu est plate, on verra Paris d'environ 51 m au lieu d'à peu près 90 m en réalité ; (4) repères lointains à replacer d'après le vrai plan.
- **Coût estimé** (non mesuré) : 2 000 triangles, 1 appel, texture des toits réutilisée ; environ une tâche de `builder-visual`. À juger avant tout détail.

## Sources

OpenStreetMap, © ses contributeurs (ODbL) ; OpenCities (ODbL, hauteurs IGN BD TOPO) ; Ville de Paris, arbres, mobilier (ODbL) ; IGN RGE ALTI 1 m (Licence Ouverte 2.0 : attribution à porter au README quand le relief entre en jeu ; `strictes.md` ne la cite pas). Presse et spécification pour la liste des monuments. Aucune donnée Google.

## Budget mesuré (`node test/lieu.mjs butte`)

22 appels sur 40, 42 260 triangles au pire point sur 60 000 (basilique comprise), textures 19,9 Mio sur 24, 1 391 668 octets sur 2 097 152. Tout compté de près : 48 978 triangles, dont 16 000 de basilique.
