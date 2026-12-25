# Rue du Havre et gare Saint-Lazare (lieu `havre`)

## T387, le brouillon (25 déc.)

Rue au cap 124,7° jusqu'au carrefour, rue Saint-Lazare, cour du Havre, cour de Rome, voie privée derrière l'hôtel : on fait le tour de l'îlot. **Pas encore dans le jeu** (`horsJeu`). Cotes : `docs/details-haussmann.md` §1, relues sur le relevé du jour ; champs de la fiche : `fiche.md`, « Croisée de rues ».

- **Repère** : origine (-43, 1063), y le long de la rue vers la gare, x à droite. La gare est à 1,84° de l'axe des x, l'hôtel à 2,5°, la rue Saint-Lazare à 3° : un seul repère, une boîte d'aire à son angle par front.
- **Relevé contre l'inventaire** : hôtel 92 × 34,6 m (et non 29,5) ; voie privée de 13 à 14 m entre murs (et non 18) ; l'hôtel n'a pas été rogné pour en faire 18.
- **Gare** : 213 m. Centre 16,1 m, 15 travées cintrées sur trois niveaux, avancé de 1,25 m ; pavillons 24,2 m, comble brisé, fronton. **Décision** : le pavillon de l'est relevé va de x -35 à 25 (milieu -5) ; il est dessiné de -24 à 25 pour que son horloge tombe dans l'axe de la rue, comme demandé ; celui de l'ouest a la même largeur ; deux corps de liaison de 20 m prennent le reste. Cadran de 4,2 m de diamètre, à l'estime (lisible du fond de la rue).
- **Hôtel** : sept niveaux, façades de l'atlas, angles vifs (arrondis de 4 m en vrai). **Passerelle** de fer, dessous à 7 m (à l'estime).
- **Lycée** : front bas de 17,4 m, y 15 à 79. **Passage couvert** : arche de 5,4 m à (y 106), on entre de 7 m ; fermé au fond.
- **Lentille** : calotte de 15,9 × 4 m à vingt méridiens, dessin original. **Sculptures protégées** : à leur place un fût à lanternes (6,7 ; 181) et une jardinière ronde (-164,5 ; 172).
- **Bouts de vue** : barrières basses de ville (croisillons, 1 m), autocars arrêtés derrière (rue Saint-Lazare des deux côtés, rue d'Amsterdam) ; façades nues au bord du cadre. Aucun bac planté, aucun arbre.
- **Vers le sud** : magasin d'angle et sa tour, à l'emprise du relevé ; maillage `loin-boulevard` (deux fronts et la chaussée).
- **Mobilier** : bouches et passages du relevé, six abris, mâts des cours du relevé, ceux des rues à l'estime, 40 voitures garées, dont une file dans la voie privée (sans lumineux de taxi : la flotte n'en a pas).
- `lieu.mjs havre --neuf` : 1 040 Ko (50 %), 28,8 k triangles au pire (48 %), 20 appels (50 %), 16,6 Mio de textures (69 %) ; aucun `ATTENTION`. Au plus 79 appels et 177 k triangles sur les cinq vues de la planche, le lieu seul, sans ses parents. Une exception : la porte est à 36 m de l'aire du boulevard.
- **Au raccord** (B746) : prolonger l'aire de `haussmann` de son bout ouest jusqu'à (-43, 1063), y mettre `porte-havre` et le repli, retirer l'exception. Son `loin-havre` place l'horloge à (-164, 1241), ici à (-164,6 ; 1239,6).
- Temps d'image non mesuré ; rien sur iPhone ; jamais vu enchaîné ; jamais de nuit.

## T388, la gare et la rue (25 déc.)

- **Façades** (`facade_gare.py`) : murs et baies texturés de l'atlas des façades, relief en `vcFlatP`. Les verrières, portes, pilastres cannelés, balustres et denticules sont peints à la place des tons 3 et 4 de `maisons.py` : même mémoire de textures, mais les `fronts` d'ici n'emploient que les tons 0 à 2. Un renfoncement reste sous 0,55 m : au-delà, le mur de fond (`fonds`) passe devant et la baie grésille.
- **Soleil rasant, décision** : la gare regarde au sud-sud-est, le soleil du jeu la prend par derrière (cosinus -0,17). Normales tournées de 40° vers lui (`Rasant`) pour le mur ; le relief est à facettes, sa normale ne compte pas : gain fixe `FACE`. Aucune ombre portée n'y est calculée. Même règle pour le côté sud de l'hôtel.
- **Gare** : portes éclairées, renfoncées de 0,5 m, verrières à balustrade, attique, huit médaillons ronds, corniche à denticules ; pavillons à frontons, comble d'ardoise, lucarnes, corps d'horloge. **Hôtel** : arcades, deux balcons filants, comble à lucarnes. **Lycée** : refends, étage noble, porte à deux colonnes sous un fronton. **Passage** : arche de 5,4 m, berceau de verre à arcs de fer, deux boutiques.
- **Rue** : huit maisons différentes à gauche, une à droite (`fronts`).
- **Sol** : les taches étaient le grain de l'enrobé, peint texel par texel quand un texel fait 0,46 m ; `peindre_sol` de croisee.py n'en garde qu'un dixième et un tiers de l'usure lente. Caniveaux ; calepinage des cours (`calepins`).
- **Vie** : quatre bancs dans l'axe y du jeu (`bancs_cap` : assis.ts ne lit pas l'angle d'un banc), deux kiosques nus, file de taxis clairs (`taxis`), sans lumineux.
- **Pas refaits** : passerelle, dôme de verre et fût de T387. Lycée et passage sont à l'ombre l'après-midi, leur relief y ressort peu. Diagonales des barrières : une par travée. Frame non mesurée, rien sur iPhone, jamais de nuit.
