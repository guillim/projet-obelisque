# Lieu `batignolles` : boulevard des Batignolles, place de Clichy – métro Rome

Relevé et cotes : `docs/details-batignolles.md`. Commerces : `commerces.md`. Premier des six morceaux de Clichy à l'Étoile (axe : 2,56 km) ; les suivants : métro Rome – Villiers, boulevard de Courcelles en trois, avenue de Wagram.

## T1343, la saleté des façades (1er janv., v5)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete` ; `pied_nu` pour le mur entre les vitrines.
- **Paquet** : 1 814 412 → 1 830 316 octets ; il reste 266 836 octets. Sale contre propre, même outil : 41 438 triangles, 36 maillages, 22 textures, 19 matériaux des deux côtés. Contre la version en ligne : - 13, tous dans la vue lointaine de `villiers`.
- **Mobilier** : 585 solides, bornes, feux et arbres identiques à la version en ligne, pièce par pièce.
- **Pied de mur** : 257 triangles de mur au sol, tous éclaboussés.
- **Portes**, clarté de la copie sur celle du vrai mur : `clichy` et `villiers` vus d'ici 1,00 ; `batignolles` vu de `clichy` 1,00, de `villiers` 1,00.
- **Photos des boutiques** : 13,4 texels/m au lieu de 12,7, rangées autrement dans la même image ; enseignes identiques.
- **Où regarder** : trottoir de gauche en venant de la place de Clichy, au-dessus de « Pressing Sekenet » et de « Légende Fruits » ; à droite, au-dessus d'« Olivier Pancer » et « À la Bourse d'Or ».
- **Scintillement** en marche avant, sale / propre : 1,00 des deux côtés.
- Temps d'image non mesuré, décision du propriétaire (1er janv.).

## T880 (29 déc. 2026) : dessin et raccord à `clichy` (paquet v1)
- **Constructeur `batignolles`** (`tools/lieux/commun/batignolles.py`, sous-classe du brouillon, de ce seul lieu). `style.terre_plein` { `piste` (axe), `demi`, `terre` [[x0, x1, y0, y1]], `jardins` { `genre` : `massif`, `grille`, `terrain`, `cadre` }, `wallace`, `sanisettes`, `domes` [[x, y, z, rayon]], `garees` [x à gauche, x à droite, y de fin] }. `volumes` de genre `temple` { `nef` [x, y0, y1, fond], `gouttiere`, `tour` [x, y, demi-côté, haut, flèche], `annexes` }.
- **Sol** : la feuille a un pixel de 14 × 38 cm ; ce qui doit être net (rives de la piste, pieds ronds, traits du terrain) est posé en volumes de 1 cm au-dessus. Bruit de l'enrobé en 16 paliers : un bruit par pixel coûtait 200 Ko.
- **Feuillages des haies** : cartes de la feuille d'arbre, aucun appel de plus ; un fond sombre bouche les jours.
- **Porte** (-506,95 ; 1961,64), direction (-0,7323 ; -0,6810), ouverte aux voitures, toute la largeur du boulevard. `clichy` v13 : boîte d'aire tournée jusqu'à la porte, les immeubles qui fermaient le boulevard ôtés (`batis`), `voisin`. Ses devantures ne sont plus coupées en deux à y = 176 (trois maillages de moins, 476 triangles de plus vus de la place) : il fallait un appel de dessin pour la vue du boulevard. `amsterdam` v20 : sa vue de la place, relue, rien d'autre.
- **Bout de l'ouest** (y = 418) : fermé d'une barrière, la rue continue en vue simple.
- **Coût** (`lieu.mjs`) : 1 766 348 octets (84 %), au pire 46 208 triangles (77 %) et 34 appels (85 %), textures 20,7 Mio (86 %). `clichy` : 79 %, 77 %, 93 %, 81 %.
- **Raccord** (`npm run raccord -- clichy batignolles`) : bon ; deux redans où un écart suffit à passer.

### Limites
- Façade du temple jamais vue en photo : à reprendre dès qu'une vue libre est accessible.
- Immeubles de l'atlas commun ; le plâtre blanc du côté du 17e n'est pas rendu.
- Au-dessus des 75 % visés pour un premier paquet (octets, textures, appels).
- Sur `clichy`, trois appels restent : le raccord d'une quatrième voie demandera un allègement.

## T1458 (2 janv. 2027) : six intérieurs de plus (paquet v7)
Quatre supérettes et deux primeurs : 29 façades en tout, 1 829 424 octets, photos de loin à 12,2 texels/m. Détail : `devantures-hd.md`, « Posées par T1458 ».
