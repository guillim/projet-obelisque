# Relevé : des Champs-Élysées à la place de l'Étoile (27 déc. 2026)

De la fin du lieu `champs` (x -600) à l'Arc. **Rien n'est bâti** : relevé et découpage. Repère du jeu : mètres, origine à l'obélisque, x vers les Tuileries, y vers la Madeleine. **[R]** relevé (OpenStreetMap) ; **[E]** de mémoire, à vérifier.

## Découpage : quatre lieux en chaîne

Un lieu tient dans 250 × 500 m environ. Chaque porte tombe entre deux rues de côté, à l'écart de leurs carrefours.

| Rang | Lieu (nom proposé) | x | Long | Style | Contenu |
|---|---|---|---|---|---|
| 1 | `rondpoint` | -600 à -1000 | 400 m | boulevard | fin des jardins, théâtre du Rond-Point, six bassins, premiers immeubles |
| 2 | `elysees` | -1000 à -1465 | 465 m | rue | fronts continus, rues du Colisée, Marbeuf, La Boétie, Charron, Lincoln |
| 3 | `georgev` | -1465 à -1890 | 425 m | rue | rues de Berri, Bauchart, Washington, Bassano, Balzac, Galilée ; avenue George-V |
| 4 | `etoile` | -1890 à -2300 | 410 m | à écrire | rue Arsène-Houssaye, l'Arc, l'anneau, douze avenues, hôtels d'angle |

**Décidé (propriétaire, 27 déc.)** : les quatre d'affilée, jusqu'à l'Arc. À la suite de `champs` v6 (Petit Palais refait, PR #274). Rangs 20 à 23, `proto` 11 (T695) : 16 à 19 et 9 sont aux rues de liaison.

Chacun ne s'ouvre que depuis le précédent : l'ordre de fabrication est 1, 2, 3, 4.

## L'avenue [R]

- **Axe droit** : y -1,6 à x -583, -2,0 à -878, -2,6 à -1646, -3,7 à -2056. Pavée.
- **Files** : 4 jusqu'au Rond-Point, 8 de -974 à -1290, 7 jusqu'à -1958, 8 ensuite. Pistes cyclables à y 9 à 11 et -14.
- **Fronts** (x -1000 à -1975) : nord à y 33,4, qui se rapproche à 32,1 ; sud à y -36,9, qui s'éloigne à -38,7. Soit 70 à 71 m de mur à mur. Étages au relevé : 4 à 11, souvent 6 à 8 ; beaucoup manquent.
- **Arbres** : deux rangs par trottoir, y 13-14 et 23-24 au nord, -17 à -19 et -27 à -28 au sud. 400 dans les lieux 2 et 3, 653 dans le lieu 1, 421 dans le lieu 4.
- **Réverbères** : 138, 111, 122, 125 (lieux 1 à 4). **Bancs** : 163, 16, 13, 41.

| Rue de côté | x sur l'axe | | Rue de côté | x sur l'axe |
|---|---|---|---|---|
| du Colisée (nord) | -1187 | | George-V (sud) | -1646 |
| de Marignan (sud) | -1179 | | Washington (nord) | -1629 |
| Marbeuf (sud) | -1187 | | de Bassano (sud) | -1684 |
| La Boétie (nord) | -1290 | | Balzac (nord) | -1762 |
| Pierre-Charron (sud) | -1290 | | Galilée (sud) | -1762 |
| Lincoln (sud) | -1435 | | Arsène-Houssaye (nord) | -1958 |
| de Berri (nord), Quentin-Bauchart (sud) | -1523 et -1511 | | Tilsitt, Presbourg | -1958 |

## Le Rond-Point [R]

Anneau autour de (-896 ; -2), rayon 18 m ; contre-allées jusqu'à 78 m. Six bassins ronds : (-865 ; -25), (-866 ; 22), (-896 ; -38), (-897 ; 35), (-926 ; -25), (-927 ; 22). Théâtre du Rond-Point (Davioud, 26 m) à (-783 ; -101) ; fontaine de Hittorff (1839) à (-709 ; 87) ; Marigny, déjà en jeu, à (-641 ; 84).

## La place de l'Étoile [R]

- **Arc** (Chalgrin, 1836) : emprise x -2138,8 à -2110,6 (28,2 m), y -28,7 à 21,7 (50,4 m), centre (-2124,7 ; -3,5), 50 m de haut. Il fait donc face à l'avenue par son grand côté.
- **Grande arche** : traverse en x, de y -9,5 à 2,5, clef à 29 m. **Petite arche** : traverse en y, de x -2129 à -2121, clef à 18 m. Corniche vers 38 à 41 m, attique au-dessus.
- **Quatre hauts-reliefs**, au pied des piles : vers l'avenue, Rude, Le Départ (-2112 ; 12) et Cortot, Le Triomphe (-2112 ; -19) ; derrière, Étex, La Paix (-2138 ; 12) et La Résistance (-2138 ; -19).
- **Tombe et flamme** : (-2118 ; -3), sous la grande arche. Terre-plein clos de chaînes, x -2181 à -2069, y -60 à 53.
- **Anneau** : axe de la chaussée de x -2194 à -2056, y -72 à 65. Pavés [E].
- **Douze avenues**, dans l'ordre : Champs-Élysées, Friedland, Hoche, Wagram, Mac-Mahon, Carnot, Grande-Armée, Foch, Victor-Hugo, Kléber, Iéna, Marceau. 62 feux, 296 bornes.
- Les hôtels d'angle ferment la place à 130-140 m du centre, derrière Tilsitt (nord) et Presbourg (sud).

## Ce qui bloque (à jour, T694)

Réglé : les lieux sont en jeu jusqu'à l'Arc ; la borne des positions est à 2 500 m (`BORNE_M`, 3 500 depuis T650), à redéployer à la main ; `champs` a sa vue lointaine ; l'Arc est bâti en triangles dans `etoile`, avec une vue lointaine dans `georgev`.

Reste : monde plat (la vraie avenue monte vers l'Arc [E]) ; pas de circulation automatique sur l'avenue ni l'anneau (voies des voitures IA communes à la carte, `zones.md`) ; le niveau serveur et les autres points de `docs/lieux/champs-reste.md`.

Commerces : `docs/details-etoile-commerces.md`. Source : © les contributeurs d'OpenStreetMap (ODbL).
