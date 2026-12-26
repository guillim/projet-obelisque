# Rue du Havre et gare Saint-Lazare (lieu `havre`)

## T387, le brouillon (25 déc.)

Rue au cap 124,7° jusqu'au carrefour, rue Saint-Lazare, cour du Havre, cour de Rome, voie privée derrière l'hôtel : on fait le tour de l'îlot. Cotes : `docs/details-haussmann.md` §1, relues sur le relevé du jour ; champs de la fiche : `fiche.md`, « Croisée de rues ».

- **Repère** : origine (-43, 1063), y le long de la rue vers la gare, x à droite. La gare est à 1,84° de l'axe des x, l'hôtel à 2,5°, la rue Saint-Lazare à 3° : un seul repère, une boîte d'aire à son angle par front.
- **Relevé contre l'inventaire** : hôtel 92 × 34,6 m (et non 29,5) ; voie privée de 13 à 14 m entre murs (et non 18) ; l'hôtel n'a pas été rogné pour en faire 18.
- **Gare** : 213 m. Centre 16,1 m, 15 travées cintrées sur trois niveaux, avancé de 1,25 m ; pavillons 24,2 m, comble brisé, fronton. **Décision** : le pavillon de l'est relevé va de x -35 à 25 (milieu -5) ; il est dessiné de -24 à 25 pour que son horloge tombe dans l'axe de la rue, comme demandé ; celui de l'ouest a la même largeur ; deux corps de liaison de 20 m prennent le reste. Cadran de 4,2 m de diamètre, à l'estime (lisible du fond de la rue).
- **Hôtel** : sept niveaux, façades de l'atlas, angles vifs (arrondis de 4 m en vrai). **Passerelle** de fer, dessous à 7 m (à l'estime).
- **Lycée** : front bas de 17,4 m, y 15 à 79. **Passage couvert** : arche de 5,4 m à (y 106), on entre de 7 m ; fermé au fond.
- **Lentille** : calotte de 15,9 × 4 m à vingt méridiens, dessin original. **Sculptures des deux cours** : depuis T453, les deux vraies œuvres, encore protégées, à (6,7 ; 181) et (-164,5 ; 172) (plus bas).
- **Bouts de vue** : barrières basses de ville (croisillons, 1 m), autocars arrêtés derrière (rue Saint-Lazare des deux côtés, rue d'Amsterdam) ; façades nues au bord du cadre. Aucun bac planté, aucun arbre.
- **Vers le sud** : dessiné par le boulevard depuis T402.
- **Mobilier** : bouches et passages du relevé, six abris, mâts des cours du relevé, ceux des rues à l'estime, 40 voitures garées, dont une file dans la voie privée (sans lumineux de taxi : la flotte n'en a pas).
- `lieu.mjs havre --neuf` : 1 040 Ko (50 %), 28,8 k triangles au pire (48 %), 20 appels (50 %), 16,6 Mio de textures (69 %) ; aucun `ATTENTION`. Au plus 79 appels et 177 k triangles sur les cinq vues de la planche, le lieu seul, sans ses parents.
- Temps d'image non mesuré ; rien sur iPhone ; jamais vu enchaîné ; jamais de nuit.

## T388, la gare et la rue (25 déc.)

- **Façades** (`facade_gare.py`) : murs et baies texturés de l'atlas des façades, relief en `vcFlatP`. Les verrières, portes, pilastres cannelés, balustres et denticules sont peints à la place des tons 3 et 4 de `maisons.py` : même mémoire de textures, mais les `fronts` d'ici n'emploient que les tons 0 à 2. Un renfoncement reste sous 0,55 m : au-delà, le mur de fond (`fonds`) passe devant et la baie grésille.
- **Soleil rasant, décision** : la gare regarde au sud-sud-est, le soleil du jeu la prend par derrière (cosinus -0,17). Normales tournées de 40° vers lui (`Rasant`) pour le mur ; le relief est à facettes, sa normale ne compte pas : gain fixe `FACE`. Aucune ombre portée n'y est calculée. Même règle pour le côté sud de l'hôtel.
- **Gare** : portes éclairées, renfoncées de 0,5 m, verrières à balustrade, attique, huit médaillons ronds, corniche à denticules ; pavillons à frontons, comble d'ardoise, lucarnes, corps d'horloge. **Hôtel** : arcades, deux balcons filants, comble à lucarnes. **Lycée** : refends, étage noble, porte à deux colonnes sous un fronton. **Passage** : arche de 5,4 m, berceau de verre à arcs de fer, deux boutiques.
- **Rue** : huit maisons différentes à gauche, une à droite (`fronts`).
- **Sol** : les taches étaient le grain de l'enrobé, peint texel par texel quand un texel fait 0,46 m ; `peindre_sol` de croisee.py n'en garde qu'un dixième et un tiers de l'usure lente. Caniveaux ; calepinage des cours (`calepins`).
- **Vie** : quatre bancs dans l'axe y du jeu (`bancs_cap` : assis.ts ne lit pas l'angle d'un banc), deux kiosques nus, file de taxis clairs (`taxis`), sans lumineux.
- **Pas refaits** : passerelle, dôme de verre et fût de T387. Lycée et passage sont à l'ombre l'après-midi, leur relief y ressort peu. Diagonales des barrières : une par travée. Frame non mesurée, rien sur iPhone, jamais de nuit.

## T402, le raccord au boulevard (25 déc.)

Paquets `havre` v3, `haussmann` v3, `tronchet` v5. `ZONES_PROTO` 5 : **un serveur pas redéployé laisse la rue fermée en ligne** ; hors ligne elle s'ouvre.

- **Porte** à (-43, 1063), cap 124,7°, `sansPlace` 0. Fermée : une barrière basse qui descend en 1,2 s ; derrière, la rue et la gare tirées de ce paquet-ci, sommet pour sommet, sur le même sol. Voitures garées, passants et passages peints n'apparaissent qu'à l'ouverture (B785), sauf celui de la porte (T442).
- **Retour** (`repli-*`, 2 800 triangles) : tour, magasins, arbres et fronts du paquet du boulevard, et la rue Tronchet qu'il dessine derrière lui. Vu tant que le boulevard n'est pas repris (il se libère à plus de 150 m de la porte).
- **Partage** : fronts, potelets, sol avant la porte sont au boulevard ; ici, le grand magasin d'angle ne porte plus que son ombre.
- **Mesuré** (`lieu.mjs`) : 1 480 840 octets (71 %), 58 340 triangles au pire (97 %), 31 appels sur 40, textures 21,1 Mio (88 %).
- **Images** (rendu logiciel, x 1, sans le paquet des personnes détaillées) : à la porte vers la gare 48 à 50 appels, 143 000 à 151 000 triangles ; vers le boulevard 71 à 86 appels, 182 000 à 219 000 ; à l'angle des grands magasins 55 à 57 appels, 142 000 à 147 000 ; au plus 240 330 triangles, rue du Havre à 95 m, regard vers le boulevard.
- **Parcouru au clavier** : à pied de la place de la Madeleine au bout est du boulevard, à la gare, autour de l'hôtel, et retour à y 660, sans arrêt à une porte. Au pire, personnes détaillées comprises (relecture T440) : 140 appels et 332 000 triangles à (-47 ; 1065) cap -48, 137 et 337 000 à (11 ; 885) cap 91 (le relevé d'avant, 104 et 318 968, ne les comptait pas). À la moto du boulevard à la rue Saint-Lazare ; à 50 km/h le virage du carrefour se manque.
- Essais : `t402-raccord.test.mjs` (six cas, avec témoins).
- Limites : temps d'image non mesuré, rien sur iPhone, jamais de nuit, jamais à plusieurs.

**Où la compétence `ajouter-un-lieu` nous a trompés, points nouveaux**
- « L'enfant, puis le parent » ne suffit pas quand chacun montre l'autre : il faut un premier paquet de chaque côté, puis deux tours (`fiche.md`, « Raccord à une porte en biais »).
- Rien ne dit de garder de la place pour les vues du voisin : 4 300 triangles et 5 appels de ce côté, 2 800 et 11 de l'autre ; bâtir un lieu à 75 % au plus.
- `lieu.mjs` passe avec des trous de ciel et des pans en l'air : il ne regarde pas les vues lointaines. Regarder chaque porte ouverte et fermée, de face, de biais et au retour, le voisin libéré.
- Une fusion de deux branches de lieux peut laisser une pièce commune sans ses couleurs (`gare.py`) : rebâtir tous les lieux après la fusion et comparer les paquets.
- Un lieu publié dont le parent change change aussi : monter sa version (`tronchet`).

## T442, l'hôtel et le passage de la porte (25 déc.)

Paquet v4. **Triangles bruns entre les arcades de l'hôtel** : la face nord est frôlée par le soleil (cosinus 0,21) et recevait une ombre portée triangle par triangle ; sous 0,3, une façade de `Dessin` n'en prend plus. **Passage et refuge de la porte** : au boulevard seul (`haussmann.md`, T442). **Grue** au-dessus de l'horloge : une carte de l'horizon peint, qui suit la caméra ; repliée passé y 800 (`GRUE_Y`, lointain.ts), inchangée depuis la place et la rue Royale. `elaguer` : 55 071 triangles au pire (92 %, 58 340 avant), 30 appels, 1 444 100 octets (69 %).

## T453, les portes, le verre et les deux œuvres (26 déc.)

Paquet v5 (et `haussmann` v5, qui en tire sa vue lointaine). **Mots du propriétaire** : « il manque les statues », des portes « plus réalistes », « si c'est des vitrines, il faut qu'on voie des reflets ».

- **Œuvres encore protégées, représentées sur décision du propriétaire** (26 déc. : « on se fiche du droit d'auteur. On les met quand même ») : « L'Heure de tous » (pile d'horloges, **cour du Havre**) et « Consigne à vie » (pile de valises, **cour de Rome**), Arman, 1985. Arman est mort en 2005. **À revoir si le jeu devient commercial.** Dessinées par le code (`oeuvres.py`) d'après des photos regardées ; aucun fichier de tiers ; cadrans et bagages sans marque. **Pour en ôter une** : supprimer sa ligne `horloges` ou `valises` dans `pieces` de la fiche, rebâtir. Socles et hauteurs (6 m socle compris) lus sur photos, à l'estime. Créditées dans `README.md`.
- **Deux couches par œuvre** : toujours dessinés, le socle, un noyau, et les cadrans (dix, peints dans l'atlas des façades, chacun à son heure) ou une face et un dessus par valise ; à moins de 24 m s'ajoutent les boîtiers de bronze ou les bagages en volume (`inst` à portée, matériau `vcMetal` de la place, nommé pour cela dans `ornements.ts`), qui rétrécissent sur le dernier cinquième vers le cœur de la pile (`PIVOT`), donc derrière ce qui reste ; le relief des portes, vers un point derrière la vitre.
- **Le verre reflète pour de bon** (`vitrage.py`). La baie est percée. Derrière elle, à la distance de l'immeuble d'en face (17,5 m pour le centre de la gare, 40 m pour les cours, 12 m pour l'hôtel), un panneau porte l'image de cet immeuble ; au-dessus, on voit le vrai ciel. Le reflet glisse donc derrière les montants quand on marche, comme dans un miroir. Devant, la vitre : fers opaques, intérieur éclairé à 36 % d'opacité (38 % dans l'éventail), vantaux ouverts sans verre. Un seul maillage fondu (reflets d'abord, vitres ensuite) sur `nappe-eau`, sans éclairage. **Pas dans le reflet** : passants, voitures, joueur ; l'immeuble est un dessin répété, pas l'image des vraies façades.
- **Pièges.** `nappe-eau` n'a pas de normales (sinon un programme de plus) ; il est à deux faces et fondu, three.js le dessine donc en deux appels là où `lieu.mjs` en compte un. Derrière une baie percée, pas de mur de fond (`Croisee.perces`). Le voisin ne connaît pas ce verre : les baies peintes d'avant restent dans le paquet, en modèles jamais posés (`du-voisin-*`), que `voisin.py` reprend.
- **Portes** d'après photo : linteau et traverse de fer noir, lames d'aération, éventail à six montants sur la salle éclairée, vantaux repliés, barres de tirage, seuil. Le relief (`ouvrants`, 124 triangles) n'est dessiné qu'à moins de 18 m. Même verre aux arcades de l'hôtel et aux verrières de l'étage de la gare.
- **Parvis** : dallage gris à bandes (il était beige), deux rangées de potelets d'acier, pavillon de verre qu'on voit au travers, dôme de verre lisse qui prend le ciel.
- **Payé par** des barrières de bout de rue à cinq barreaux au lieu de onze et des potelets à cinq pans (`fermer`, `leger`, ce lieu seul).
- **Photos regardées, aucune dans Git** : Commons, « Accès Gare Saint Lazare Cour Havre - Paris VIII (FR75) - 2026-03-10 - 1 », « Gare Saint Lazare - Paris VIII (FR75) - 2026-03-14 - 3 », « Paris 8e Gare Paris-Saint-Lazare 790 », « Gare Saint-Lazare, Paris 8 April 2014 015 » ; pour les œuvres, pariszigzag.fr (« heure-de-tous-arman-paris ») et artatsite.com (« Arman Consigne à vie »).
- **Non fait** : vitrines de la rue du Havre et du passage (peintes dans l'atlas de `maisons.py`, refait par T451) ; elles gardent le seul reflet de ciel de `t38-vitres`.

## T451 (26 déc.)

Paquet v6 : immeubles ordinaires de la rue redessinés (`haussmann.md`, T451). Gare, sculptures, hôtel et passage inchangés.

## T480, les vitres blanches (26 déc.)

Paquet v6 inchangé : la cause n'était ni la gare (T453) ni l'atlas. Les baies du lycée ont les mêmes UV, la même matière et le même masque en v4 et en v6. T438, réuni à T453 par la même fusion (PR #227), a doté `t38-vitres` du calcul des vitres des palais (pièce, colonnes et plafond, en coordonnées de la place) ; les murs des lieux dérivent du premier matériau de ce nom, celui de la loggia, et en héritaient. **Corrigé dans la page** (`vitreSansPalais`, `decor/vitrages.ts`), donc pour toutes les vitres peintes de `royale`, `tronchet`, `haussmann`, `augustin` et `havre`, sans rebâtir. Les verres de T453 (`nappe-eau`) n'étaient pas touchés. Essai : `t480.test.mjs`.
