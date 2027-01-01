# Lieu `monceau` : boulevard de Courcelles, place Prosper-Goubaux – parc Monceau

Relevé et cotes : `docs/details-monceau.md`. Commerces : `commerces.md`. Troisième des six morceaux de Clichy à l'Étoile ; les suivants : boulevard de Courcelles jusqu'aux Ternes en deux, avenue de Wagram.

## T1343, la saleté des façades (1er janv., v4)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete` ; `pied_nu` pour le mur entre les vitrines.
- **Paquet** : 1 636 212 → 1 642 472 octets ; il reste 454 680 octets. Sale contre propre, même outil : 36 298 triangles, 34 maillages, 23 textures, 21 matériaux des deux côtés. Contre la version en ligne : - 1, dans la vue de retour de `villiers`.
- **Mobilier** : 497 solides, bornes, feux et arbres identiques à la version en ligne, pièce par pièce.
- **Pied de mur** : 744 triangles de mur au sol, tous éclaboussés.
- **Portes**, clarté de la copie sur celle du vrai mur : 1,00 des deux côtés de `villiers`.
- **Où regarder** : à droite en allant vers le parc, au-dessus de « Pizza Mia » et de « 1 2 3 Ciseaux », puis les pierres en bossage ; à gauche, le rez-de-chaussée en bossage derrière la bouche de métro.
- **Scintillement** en marche avant, sale / propre : gauche 1,00, droite 1,01.
- Temps d'image non mesuré, décision du propriétaire (1er janv.).

## T1251 (31 déc. 2026) : dessin et raccord à `villiers` (paquet v1)
- **Constructeur `monceau`** (`tools/lieux/commun/monceau.py`, sous-classe de `villiers`, de ce seul lieu). `style.terre_plein` : `voie_plus` et `voie_moins` (contours ajoutés puis ôtés à la chaussée, là où le relevé des bordures est ouvert), `enrobe`, `terre`, `garees`. `style.parc` : { `x`, `grilles`, `portails`, `fourres` }. `style.verrieres` : terrasses vitrées. `style.sans_batis` : points dont l'emprise n'est pas un immeuble (ces mêmes terrasses au relevé). `volumes` de genre `rotonde`.
- **Parc** : fond seulement. Grille, portails et rotonde portent les solides ; les massifs sont des cartes de feuillage devant un plan sombre, sans quoi le ciel passait entre les feuilles.
- **Entrées Guimard** : le relevé donne le nom de la station, pas l'auteur ; `monceau.py` les déclare lui-même.
- **Porte** (-1151,30 ; 1380,74), direction (-0,8072 ; -0,5903), ouverte aux voitures, toute la largeur. `villiers` v2 : une boîte d'aire tournée jusqu'à la porte, `voisin`, mobilier en deux blocs (un appel de moins), cadre coupé à y = 500 (son mobilier doublait celui de `monceau`, et une borne à 12 m restait simple : `t1111`). L'avenue de Villiers et la rue du Général-Foy restent fermées.
- **Enseigne corrigée** : `villiers` peignait encore « Chez Gladinette », devenu « Chez Gladinas » dans la table des marques.
- **Bout de l'ouest** (y = 486) : fermé d'une barrière.
- **Coût** (`lieu.mjs`) : 1 632 276 octets (78 %), au pire 42 694 triangles (71 %) et 34 appels (85 %), textures 20,1 Mio (84 %). `villiers` : 85 %, 87 %, 93 %, 86 %.
- **Raccord** (`npm run raccord -- villiers monceau`) : bon ; deux redans où un écart suffit à passer.

### Limites
- On n'entre pas dans le parc.
- Hôtel Gaillard et place du Général-Catroux non dessinés : cachés depuis l'aire (photos de janvier 2025).
- Au-dessus des 75 % visés pour un premier paquet (octets, appels, textures).

## T1297 (31 déc. 2026) : le bout de l'ouest s'ouvre (v2)
- La barrière de y = 486 laisse place à la porte de `courcelles` ; `voisin` et boîte d'aire élargie. Raccord bon, 16 sur 16.
