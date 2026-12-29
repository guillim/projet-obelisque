# Lieu `batignolles` : boulevard des Batignolles, place de Clichy – métro Rome

Relevé et cotes : `docs/details-batignolles.md`. Commerces : `commerces.md`. Premier des six morceaux de Clichy à l'Étoile (axe : 2,56 km) ; les suivants : métro Rome – Villiers, boulevard de Courcelles en trois, avenue de Wagram.

## T880 (29 déc. 2026) : dessin et raccord à `clichy` (paquet v1)
- **Constructeur `batignolles`** (`tools/lieux/commun/batignolles.py`, sous-classe du brouillon, de ce seul lieu). `style.terre_plein` { `piste` (axe), `demi`, `terre` [[x0, x1, y0, y1]], `jardins` { `genre` : `massif`, `grille`, `terrain`, `cadre` }, `wallace`, `sanisettes`, `domes` [[x, y, z, rayon]], `garees` [x à gauche, x à droite, y de fin] }. `volumes` de genre `temple` { `nef` [x, y0, y1, fond], `gouttiere`, `tour` [x, y, demi-côté, haut, flèche], `annexes` }.
- **Sol** : la feuille a un pixel de 14 × 38 cm ; ce qui doit être net (rives de la piste, pieds ronds, traits du terrain) est posé en volumes de 1 cm au-dessus. Bruit de l'enrobé en 16 paliers : un bruit par pixel coûtait 200 Ko.
- **Feuillages des haies** : cartes de la feuille d'arbre, aucun appel de plus ; un fond sombre bouche les jours.
- **Porte** (-506,95 ; 1961,64), direction (-0,7323 ; -0,6810), ouverte aux voitures, toute la largeur du boulevard. `clichy` v13 : boîte d'aire tournée jusqu'à la porte, les immeubles qui fermaient le boulevard ôtés (`batis`), `voisin`. Ses devantures ne sont plus coupées en deux à y = 176 (trois maillages de moins, 476 triangles de plus vus de la place) : il fallait un appel de dessin pour la vue du boulevard. `amsterdam` v18 : sa vue de la place, relue, rien d'autre.
- **Bout de l'ouest** (y = 418) : fermé d'une barrière, la rue continue en vue simple.
- **Coût** (`lieu.mjs`) : 1 766 348 octets (84 %), au pire 46 208 triangles (77 %) et 34 appels (85 %), textures 20,7 Mio (86 %). `clichy` : 79 %, 77 %, 93 %, 81 %.
- **Raccord** (`npm run raccord -- clichy batignolles`) : bon ; deux redans où un écart suffit à passer.

### Limites
- Façade du temple jamais vue en photo : à reprendre dès qu'une vue libre est accessible.
- Immeubles de l'atlas commun ; le plâtre blanc du côté du 17e n'est pas rendu.
- Au-dessus des 75 % visés pour un premier paquet (octets, textures, appels).
- Sur `clichy`, trois appels restent : le raccord d'une quatrième voie demandera un allègement.
