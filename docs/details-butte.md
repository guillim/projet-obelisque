# Butte Montmartre (`butte`) : relevé (T1243), volumes (T1244), assemblage (T1249), 31 déc. 2026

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
- **Plantations (2 janv., paquet v5 ; dessin plausible, non relevé)** : les trois pelouses du fer à cheval hors du couloir et du manège (`PARTERRES`) gardées de buis taillé (0,5 m), bande de fleurs et rond d'une seule teinte, un seul solide `zone-haie` par massif clos (ni poche fermée, ni passant dedans) ; 55 fourrés le long des grandes volées et des allées en pas d'âne, sur l'herbe seulement, loin des arbres, bancs, réverbères, passants et du couloir (fond sombre et cartes de feuilles des platanes, comme aux Batignolles : aucun appel de plus) ; peints : tonte en bandes de 1,6 m, litière sous les arbres, sable qui mord le bord de l'herbe. Pas de corbeille : c'est une pièce de la bibliothèque commune, qui ne lit pas le relief (`t1249-mobilier.test.ts`).
- **Emprises des monuments** (posés par T1249, `docs/lieux/monuments-butte.md`) : funiculaire x -50..-38, y -10..106 ; carrousel x -8..3, y -16..-5 ; halle x 71..116, y -41..41.

## Descente réservée (ski, PR suivante)

Couloir x 4..16 (12 m), y -20..140 (160 m) : aucun arbre relevé entre x 2 et 19, 42,4 m de dénivelé (pente moyenne 27 %), un saut de 9 m au grand mur (y 96,5). Ni arbre, ni banc, ni réverbère dedans (essai). À franchir par la descente : le fer à cheval (y 0,5), le grand mur et sa balustrade, les limons des volées x 1..8 et -1..7 ; leurs solides arrêtent un marcheur. La règle de la descente (T1248, `docs/domaines/jeu/bosses.md`) les couvre de neige ou les survole et ne lit aucun solide.

## Dimensions et teintes

Voir `tools/lieux/butte/notables.json` (positions, dimensions, difficulté) et `docs/lieux/commerces.md` (commerces). Teintes proposées, **non vérifiées sur photo** : pierre de la basilique `#e9e4d6`, pierre des murs et marches `#c9bfa8`, pelouse `#5f8a3c`, sable des allées `#c8b48c`, zinc des toits `#8f98a3`, brique de la halle `#a9573f`, fer `#3f5a52`.

## Vue sur Paris depuis le parvis (T1246)

- **Nappe de toits** (`commun/butte_panorama.py`, maillage `butte-paris`) : rangs d'îlots tirés au sort, toujours les mêmes, au sud (v < -69) et à l'est (u > 126), jusqu'à 560 m du parvis, devant l'anneau peint (640 m). Zinc, brisis à lucarnes, souches, haut des façades tournées vers la butte ; jamais les dos. Les façades vont au sol à moins de 420 m et deux quads sombres ferment le fond des rues : sans eux on voyait le ciel dessous. 1 788 triangles, un appel, matériau `z-mur` et son atlas : ni texture ni programme. La lumière d'une face se dose par sa normale (`vers`), faute de couleur de sommet. Pas un relevé.
- **Horizon peint** : le témoin `butte-loin` (`remplace`) replie la butte et l'Arc peints et donne aux repères leur vraie direction (`poserButte`, `docs/domaines/decor/lointain.md`).
- **Où l'on voit quoi** : du parvis, tous les repères sont à droite de l'axe (22 à 62°) : la tour sombre, le dôme vert-de-gris, les flèches et le dôme doré se lisent des marches ; les maisons de l'ouest cachent la grande tour et la coupole du nord-ouest depuis le milieu du parvis. Du bas du square, la nappe du sud est cachée par les maisons ; au bout est de la rue on aperçoit son premier rang.
- **Limites** : ni Panthéon ni Notre-Dame, qui n'ont pas de carte (B1657) ; la ville du jeu est plate, on la voit d'environ 51 m et non 90.

## Sources

OpenStreetMap, © ses contributeurs (ODbL) ; OpenCities (ODbL, hauteurs IGN BD TOPO) ; Ville de Paris, arbres, mobilier (ODbL) ; IGN RGE ALTI 1 m (Licence Ouverte 2.0, créditée au README ; `strictes.md` ne la cite pas, B1652). Presse et spécification pour la liste des monuments. Aucune donnée Google.

## En jeu (T1249)

- **Arrivée** : appui long sur la carte, sur la place Saint-Pierre ; retour de même. Aucune rue ni métro. Serveur sous le niveau 26 : lieu gris, saut refusé, rien n'est demandé. Le nom de la carte ne se traduit pas (`docs/domaines/jeu/langues.md`).
- **Fond de la carte** : `tools/map/carte.py` n'a pas été relancé, la butte n'a donc que ses avenues, sans îlots gris.
- **Cabines et manège** : `animerButte`, une lecture de l'heure commune par image, seulement quand le lieu est monté et affiché (`client/src/zones/zones.ts`).
- **Vie** : passants, bancs, réverbères et platanes sur toute la profondeur, posés sur le relief, jamais dans le couloir de ski (essai).
- **Ombre du soleil** : sa carte suit le sol du joueur (`hautOmbre`, `decor/ciel.ts`) ; avant, le joueur n'avait pas d'ombre au parvis. Les corps couchés restent posés à plat (B1646).
- **Limites voulues, à pied** : on ne fait pas le tour de la basilique (le sol praticable s'arrête au porche, v 178) et on n'approche pas de la halle (la grille ferme le square à u 45 à 47 ; la rue de la halle, le talus et le coteau au nord sont un décor qu'on voit).
- **À l'est de la grille** : talus planté (12 platanes sans solide, `TALUS`), puis trottoirs et chaussée le long de la halle, pelouse au nord. Dessin plausible, non relevé.

## Budget mesuré (`node test/lieu.mjs butte`)

Paquet v5 (plantations) : 51 329 triangles au pire point sur 60 000 (86 %), 25 appels sur 40, 1 324 107 octets compressés sur 1 600 000, textures 19,9 Mio sur 24, 1 783 072 octets sur 2 097 152. T1249 (v4) : 48 551 triangles, 1 206 780 octets compressés, paquet de 1 615 316 octets. Avant T1249 : 44 012 triangles, 23 appels, 1 422 708 octets. Vues entières à la caméra du jeu : 27 à 42 appels, 54 000 à 83 000 triangles (plafonds 150 et 350 000). Image par seconde : non mesurée.
