# `saintmartin` : boulevard Saint-Martin et ses théâtres (T805)

Relevé du 29 déc. 2026. Premier brouillon hors jeu. Coordonnées : mètres du jeu ; « local » = repère du lieu (`y` le long du boulevard depuis la porte, cap 12,77°, `x` vers la droite, au sud).

## Cadre et portes

| Chose | Valeur |
|---|---|
| Porte d'entrée | (2128,6 ; 1458), normale (0,993 ; 0,121), sur la chaussée (bordures -7 et +8 m) ; non déplacée |
| Porte de sortie (`republique`) | (2550 ; 1553,5), normale (0,977 ; 0,215), sur la chaussée (bordures -8 et +6 m) ; non déplacée |
| Longueur | 432 m en local ; l'axe OSM s'écarte de -0,1 à +3,5 m : **pas de coude net** |
| Raccord à venir | `parent: saintdenis`, `fermeture: barriere`, `porte: -2` |

## Dimensions (OSM, bordures et arbres de la Ville, IGN ; travées **non mesurées**)

| | y 30-60 | y 120-240 | y 260-330 | y 405-450 |
|---|---|---|---|---|
| Chaussée entre bordures | 13 m | 9,5 à 10 m | 11 à 13 m | 11,6 m |

- Entre façades : environ 34 m (nord x -15, sud x +18 à +19) ; à partir de y 240 le nord recule (esplanade, façades x -46 à -26).
- Égout (OpenCities/IGN), médianes : nord 22,5 m (19,5 à 23,5), sud 20 m (15,5 à 30), esplanade 20 m (13,5 à 23,5) ; 6 à 8 niveaux.
- Arbres (Ville, à 20 m de l'axe) : 111, surtout des platanes, hauts de 5 à 26 m ; rangs vers x -9 et +10.
- Métro : bouches à (local) (10 ; 412) et (-10 ; 431). Arrêts de bus (-8 ; 38), (-9 ; 342), (-10 ; 380). Toilettes (-11 ; 19), (-16 ; 364). Concessions (kiosques) vers y 19 et 364 au nord. Bancs : 5 au relevé. Candélabres : peu au relevé.

## Trottoirs surélevés (altitudes IGN RGE ALTI au pas de 1 m)

La chaussée monte de 35,6 m (porte) à 40,5 m (y 300), puis redescend à 38,2 m. Hauteur du trottoir au-dessus de la chaussée :

| y local | 60 | 100 | 120 | 160 | 200 | 240 | 280 |
|---|---|---|---|---|---|---|---|
| Nord | 0,2 | 0,2 | 2,36 | 2,0 | 1,5 | 0,7 | 0 |
| Sud | 2,0 | 2,7 | 3,0 | 2,7 | 2,2 | 1,5 | 0,8 |

Murs de soutènement OSM : nord x -6 à -8 de y 104 à 252, sud x +8 à +11 de y 31 à 243. Escaliers : nord y 104, 151, 159, 191 (10 marches), 199, 430 (19, métro) ; sud y 68, 109, 135, 170, 407. Garde-corps de fonte noire à balustres sur une dalle claire.

**Dans le jeu (sol plat), non fait, à décider par le propriétaire** : poser au ras du sol, le long de ces deux lignes, un muret de pierre à balustrade noire avec des solides, percé aux escaliers (marches peintes au sol). On garde la séparation chaussée / trottoir et la silhouette, sans relief de marche. Coût non mesuré.

## Teintes et matières (lues sur les photos, à l'œil, non mesurées au pipette)

Pierre crème à beige, toits de zinc gris foncé, balcons de fer noir ; théâtres en pierre beige à hautes baies en plein cintre, figures sculptées, lettres rouges et affiches bleues ; auvent rouge d'un café voisin ; murs de soutènement gris avec graffitis ; un immeuble de bureaux moderne à trame au nord (y 260-390) ; sur l'esplanade, lignes claires au sol, bancs, candélabres noirs.

## Photos vues

Panoramax, 360° du 19 févr. 2025, CC-BY-SA-4.0 (aucune commitée), à y 10, 60, 116, 190, 260, 318 et 390. D'autres photos (2024, 2025) existent et n'ont pas été regardées. Constaté : voies de bus et pistes cyclables séparées par des bordurettes, aucune voiture garée (`garees: false`), la porte Saint-Martin visible derrière le départ.

## Droits

- Mosaïques de rue d'Invader (auteur vivant), OSM vers (2154 ; 1456) et (2338 ; 1487) : **non dessinées**.
- Buste de Johann Strauss : auteur et date non vérifiés, non dessiné.
- Buste du Baron Taylor : auteur à vérifier (Tony-Noël, mort en 1909 ?) avant de modeler.

## Reste

Façades des théâtres et bustes (`notables.json`, rang 1 et 2), trottoirs surélevés, kiosques et métro, devantures réelles (`commerces.md`), recoupement des commerces, raccord avec `saintdenis` et `republique`. Jamais essayé sur iPhone.
