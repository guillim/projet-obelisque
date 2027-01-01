# Rue du Havre et gare Saint-Lazare (lieu `havre`)

## T1312, la saleté des façades (1er janv., v31)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Son image de mur est au bit près celle de `haussmann`.
- **Paquet** : 2 070 872 → 2 094 640 octets, dont 22 Ko de saleté. **Il reste 2 512 octets sous la limite de 2 097 152.** Réserve sans perte, non prise : serrer le paquet comme une annexe (`annexe.serrer`, T931) le ramènerait à 2 040 808 octets (B1732).
- **Bâti propre, pas les octets du v30 (B1714, réglé)** : v30 datait d'avant `haussmann` sali et d'avant `amsterdam` v22. Ce qui change vient d'eux : image `magasins` (21 018 → 21 570 octets), 72 triangles du retour plus sombres, vue lointaine d'`amsterdam` (sol 94 → 134 triangles, volumes 186 → 192). Les 140 meubles, les 377 solides et les devantures sont les mêmes.
- **Saleté contre propre, même outil** : zéro triangle, maillage, texture ou programme en plus. Contre le paquet publié : + 46 triangles, la vue d'`amsterdam`.
- **Annexe de `pepiniere`** (v10) : ce voisin est propre ; l'annexe embarquait son atlas entier (511 364 octets, au-dessus des 400 000 permis). Elle lit maintenant l'atlas sali d'ici (`annexe._atlas_d_ici`) : 89 392 octets, 0,39 Mio.
- **Vue lointaine d'`amsterdam`** : ses pans unis étaient choisis dans l'atlas encore propre ; 18 triangles tombaient sur la bande éclaboussée. Ils sont choisis dans l'atlas sali (`voisin._atlas_ici`).
- **Pied de mur** : 168 triangles de mur au sol, tous éclaboussés, avec `pied_nu`.
- **Portes**, clarté de la copie sur celle du vrai mur : copie de la rue du Havre chez `haussmann` 0,88 → 0,99 ; copie du boulevard ici 1,13 → 1,01 (B1675) ; chez `tronchet` 0,89 → 1,01. `amsterdam` et `pepiniere` restent propres : 1,01 → 1,10 et 1,06 → 1,22 ; à l'image, un immeuble sans coulures après la gare, pas de couture.
- **Où regarder** : rue du Havre, au soleil, « Frying Tiger » et le lycée ; en face, à l'ombre, « Théma », « Edenne », « Morgon » ; cour du Havre, les étages au-dessus de « fnak ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version en ligne) : porte − 0,2 %, soleil − 0,9 %, ombre − 0,4 %. Appels 69, 61, 92, les mêmes des deux côtés ; 12 triangles de plus à la porte et au soleil (vue d'`amsterdam`), 0 à l'ombre. Un premier passage à l'ombre différait de 2 appels et 4 346 triangles : écarté, refait.
- **Scintillement** en marche avant, sale / propre : porte 1,00, soleil 0,99, ombre 1,00.
- **Essai** : `t1270-salete.test.mjs`. Pas vu sur un vrai téléphone.

## T387, le brouillon (25 déc.)

Rue au cap 124,7° jusqu'au carrefour, rue Saint-Lazare, cour du Havre, cour de Rome, voie privée derrière l'hôtel : on fait le tour de l'îlot. Cotes : `docs/details-haussmann.md` §1, relues sur le relevé du jour ; champs de la fiche : `fiche.md`, « Croisée de rues ».

- **Repère** : origine (-43, 1063), y le long de la rue vers la gare, x à droite. La gare est à 1,84° de l'axe des x, l'hôtel à 2,5°, la rue Saint-Lazare à 3° : un seul repère, une boîte d'aire à son angle par front.
- **Relevé contre l'inventaire** : hôtel 92 × 34,6 m (et non 29,5) ; voie privée de 13 à 14 m entre murs (et non 18) ; l'hôtel n'a pas été rogné pour en faire 18.
- **Gare** : 213 m. Centre 16,1 m, 15 travées cintrées sur trois niveaux, avancé de 1,25 m ; pavillons 24,2 m, comble brisé, fronton. **Décision** : le pavillon de l'est relevé va de x -35 à 25 (milieu -5) ; il est dessiné de -24 à 25 pour que son horloge tombe dans l'axe de la rue, comme demandé ; celui de l'ouest a la même largeur ; deux corps de liaison de 20 m prennent le reste. Cadran de 4,2 m de diamètre, à l'estime (lisible du fond de la rue).
- **Hôtel** : sept niveaux, façades de l'atlas, angles vifs (arrondis de 4 m en vrai). **Passerelle** de fer, dessous à 7 m (à l'estime).
- **Lycée** : front bas de 17,4 m, y 15 à 79. **Passage couvert** : arche de 5,4 m à (y 106), on entre de 7 m ; fermé au fond.
- **Lentille** : calotte de 15,9 × 4 m à vingt méridiens, dessin original (remplacée par la bulle de T581). **Sculptures des deux cours** : depuis T453, les deux vraies œuvres, encore protégées, à (6,7 ; 181) et (-164,5 ; 172) (plus bas).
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

## T557, les vrais commerces (26 déc.)

Paquet v9. Les 29 façades du relevé (`details-havre.md`) : 26 devantures dans `style.commerces`, Morganelle en deux morceaux parce qu'elle tourne l'angle, et 4 commerces sous les arcades de l'hôtel. Outils de T553 (`tronchet.md`), avec trois ajouts dans `boutiques.py` :
- **Une rue qui croise l'axe** : `[[x, y], longueur, clef]` dans la fiche, projeté sur le mur à moins de 2 m (`Boutiques.sur`). La feuille « soleil » ou « ombre » se choisit au soleil reçu par le mur (plus de 0,3), et non plus au côté de l'axe.
- **Arcades** (`arcades`) : le verre et la salle de T453 restent, un store ou un panneau au nom s'ajoute dans chaque arcade ; croix verte de la pharmacie, de face et de profil.
- **Passage** (`entree`) : « LE GRAND PASSAGE » (nom inventé) en arc sur l'archivolte, guirlande de fleurs de papier, deux vitrines allumées de chaque côté, cloison de verre sur une galerie peinte en perspective à la place de l'ancien fond.
- **Brasserie Morillard** (`faste`) : bois bordeaux, lettres d'or, piles de mosaïque, marquise de verre et de fer au-dessus du nom, banc d'huîtres (un solide). Décor d'après la description ; **aucune photo nette de sa façade n'a été trouvée**.
- **Lycée** (`facade_gare.py`, `front_bas`), d'après photo : deux niveaux au lieu de trois, neuf travées, arcades à grilles, médaillons à tête sans portrait, porte bleue à colonnes et fronton, deux drapeaux, attique à horloge et clocheton. Il ne tient plus que de y 42 à 79 : deux maisons ordinaires, dont celle de Mandarine, prennent le reste. L'attique et le clocheton se voient d'en bas de la rue, pas du trottoir d'en face.
- **Positions corrigées** : Krispy Crème à 91–101 et Frying Tiger à 79–90 (relevé 100–108 et 82–100), parce que l'arche du passage de T388 est à 101–110. Deux mâts d'éclairage glissés entre deux boutiques, ils cachaient Théma et Burger Kinq.

**Ce qui paie les vitrines**, pris sur ce qui ne se voit pas de près : étages de l'hôtel au-dessus de l'arcade à fleur de mur (`creux` 0), ses flancs sans archivolte, un seul étage percé (au lieu de deux) sur la rue Saint-Lazare et la rue d'Amsterdam (`perces`), rangées coupées à leurs immeubles à commerces (`relief_rdc`), vue lointaine du boulevard allégée (`repli.pixels` 400, textures de moitié : 21,6 Mio à 19,9). La rue du Havre garde ses deux étages percés.

| | Octets | Triangles au pire | Appels | Mio de textures |
|---|---|---|---|---|
| v8 | 1 650 172 | 56 379 | 32 | 21,6 |
| v9 | 1 789 724 | 59 721 | 36 | 19,9 |

**Toit des abribus** (paquet v10) : il était entre 2,30 et 2,42 m depuis T387, juste à la hauteur de la caméra à pied (2,35 m). Quand elle passait dans son épaisseur, il n'en restait que la tranche, une plaque sombre qui flottait sur la chaussée. Il est à 2,68 m (`gare.py`, `abri`), même nombre de triangles ; `havre.test.mjs` refuse un toit à moins de 30 cm de la caméra. `haussmann` v11 en montre encore l'ancienne hauteur de loin, porte fermée.

**Limites.** 279 triangles libres : le prochain ajout doit en ôter. `haussmann` passe à v11 et `tronchet` à v13 pour montrer le nouveau lycée porte fermée, l'un reprenant la vue de l'autre ; à l'angle du lycée et de la maison de Mandarine, un joint de quelques pixels laissait voir le ciel à 177 m : le mur de fond de `tronchet` (`fonds`) est allongé de 8 m. Porte fermée, les rez-de-chaussée y restent les anciennes façades peintes : `havre` les garde dans les modèles `du-voisin-*` (des octets, jamais dessinés chez lui) et `voisin.py` saute les maillages `-boutiques-`. Vitrines de pharmacie, Okili et Verres & Co d'après la charte seulement.

## T570 (27 déc.)

v11 : le mur sombre qui ferme les façades passe derrière l'intérieur des vitrines (il cachait leur fond peint, `augustin.md`), et le boulevard s'y voit avec ses vrais commerces. 1 784 472 octets, 58 808 triangles au pire, 35 appels, 19,9 Mio.

## T571, relecture du 27 décembre

Paquet v12.
- **Passage** : ses portes de verre passent du fond (7 m) à l'entrée (0,6 m, `PORTES` de `boutiques.py`). Dans le couloir, la caméra sortait par les murs et montrait le vide ; on s'arrête maintenant devant les portes et on voit la galerie au travers. Le mur de droite montre ses deux vitrines (elles étaient dessinées à l'envers). Les potelets fermaient le bord de l'aire, que rien ne bornait : un mur déclaré aux portes les ôte.
- **Verre clair** (`vitrage.py`, `_claire`) : environ trois fois moins opaque ; derrière le pavillon du parvis, tout l'écran se voilait de blanc. Il reste un léger voile.
- **Abribus** : le dos est la glace des vitrines, déjà chargée ; c'était un panneau gris plein.
- Pignons taillés (`tronchet.md`, T571). « Croquignole » remplace l'ancien nom de l'enseigne aux beignets.
- **Mesuré** (`lieu.mjs`) : 1 793 780 octets, 59 561 triangles au pire (439 libres), 35 appels, 19,9 Mio.

## T581, la bulle de verre et le parvis de la cour de Rome (27 déc.)

Paquet v13. **Mots du propriétaire** : « Voici une photo que je viens de prendre d'un bout de la place saint lazare. Inspire-t'en pour améliorer la qualité du graphisme de cet endroit. »

- **Décision** : le dôme de T387 évitait exprès l'ouvrage réel. Le propriétaire demande maintenant de s'inspirer de sa photo : dessin original par le code (`bulle.py`) qui en reprend les traits, pas un relevé ; aucun fichier de tiers. La photo montre des passants : elle n'est ni dans Git ni dans une texture. À revoir si le jeu devient commercial, comme les deux œuvres.
- **Bulle** : 19,2 × 14,4 m, 4,2 m de haut (à l'estime, d'après la photo ; l'ancienne calotte faisait 15,9 m). Deux familles d'arcs d'acier sombre qui se croisent en biais. Verre clair en bas, ciel pâle en haut, un ton par vitre : c'est une image de la bulle vue d'en haut, pas un vrai reflet, il ne suit pas la caméra. Bande d'acier et cercle de métal plat au lieu du socle de 45 cm.
- **Trémie** : le sol est percé (`percer`), une pente sombre descend de 4,9 m vers la gare. À moins de 34 m s'y ajoutent les marches, deux escaliers mécaniques, les rampes à main courante noire et la tranche des arcs (`inst` à portée, 752 triangles). On n'y entre pas : 28 boîtes suivent l'ellipse. En vrai on y descend ; ici aucune ouverture n'est dessinée dans le verre.
- **Dallage** : une nappe transparente à 1,2 cm du sol, rien que des noirs et des bruns, qui prend donc l'ombre et la lumière du sol. Rangs inégaux, joints décalés, quelques dalles rosées ; la grille du shader est éteinte dessous (masque d'enrobé). Le sol n'est pas mouillé comme sur la photo : le temps du jeu est l'été.
- **Aussi** : deux corbeilles de fil au cercle jaune (vues à moins de 24 m), « HÔTEL VALDORAINE » (nom inventé) en lettres d'or sur l'immeuble d'en face.
- **Pièges.** Une nappe à deux faces dessine ses dos d'abord : le dallage est tourné vers le bas pour passer avant tout verre, et `marche-eau` (contrôle) ne prend plus une nappe tournée vers le bas pour de l'eau. La bulle est un maillage à part (`ordre` 1) : versée dans `-verre`, les portes de la gare cachaient ses arcs du fond. Un arc lit un seul point de l'image, il n'a donc pas de niveau flou. L'atlas des façades doit rester celui de `haussmann` octet pour octet (`t402-raccord`).
- **Payé par** : dernier étage de la gare à fleur de mur (centre et ailes), une souche par immeuble (`souches_une` 1,5), vue de retour du boulevard allégée (`repli.pixels` 400 à 900), roues des autocars à six pans.
- **Relevé** : retéléchargé le 27 décembre ; `havre` v12 rebâti sans rien changer est identique à l'octet. `haussmann` rebâti sur ce paquet ne changeait que par la découpe du sol lointain (et l'atlas, remis depuis) : non livré, il reste en v16, `tronchet` en v17.

| | Octets | Triangles au pire | Appels | Mio de textures |
|---|---|---|---|---|
| v12 | 1 793 780 | 59 561 | 35 | 19,9 |
| v13 | 1 985 824 | 59 806 | 38 | 21,2 |

Vue entière à la pose de la photo, (-297,0 ; 1134,7) cap -62,3 : 63 appels et 111 752 triangles (57 et 108 663 avant). Essais : `t581-bulle.test.mjs` (cinq cas, tous échouent sur v12).

**Limites.** 194 triangles et 111 Ko libres : le prochain ajout doit en ôter. Dos au verre, la caméra passe dans la bulle : léger voile et arcs devant l'image. Combles à lucarnes rondes et balcons de la photo non faits (B1062). Temps d'image non mesuré (deux couches de verre et le dallage couvrent beaucoup d'écran), rien sur iPhone, jamais de nuit.


## T662, de la place pour le raccord à l'est (27 déc.)

Paquet v14. **But donné** : au plus 53 500 triangles, 33 appels, 1 800 000 octets, sans changement visible, avant d'ouvrir le lieu sur `amsterdam`. **Atteint : les appels seulement.**

- **Fait** : cinq petits maillages versés dans leur voisin de même matériau (`fondre` de la fiche, aucun code) : relief des boutiques et mobilier de la rue dans `mobilier2`, `murs-a`, `murs-dos-a`, `volumes1` dans leur moitié b. Les triangles dessinés sont les mêmes un à un, par matériau et par ordre, et les 21 textures sont identiques à l'octet (comparé sur les deux paquets). `pierre` et `murs-ombre` restent coupés en deux.
- **Ce que cela coûte** : ces quatre moitiés (2 809 triangles) ne sont plus écartées quand la rue est derrière la caméra. Mesuré sur 17 vues (rendu logiciel, une passe avant, une après) : 1 à 6 appels de moins dans chacune ; face à la gare, dos à la rue, jusqu'à 2 809 triangles de plus que dans les vues de la rue. **Non expliqué** : les vues de la rue comptent toutes 1 208 triangles de moins qu'avant, alors que les deux paquets dessinent les mêmes triangles ; sans doute des copies (voitures, passants) qui diffèrent d'une passe à l'autre, non vérifié.
- **La boîte du mobilier couvre tout le lieu** : sa portée de 200 m n'ôte plus rien nulle part (avant, le mobilier de la rue n'était plus dessiné au fond de la rue d'Amsterdam).

| | Octets | Triangles au pire | Appels | Mio de textures |
|---|---|---|---|---|
| v13 | 1 985 824 | 59 806 | 38 | 21,2 |
| v14 | 1 969 452 | 59 806 | 33 | 21,2 |

**Pourquoi les blocs à portée (T624) n'ôtent rien ici.** Le pire endroit est la cour de Rome, près des valises (-165 ; 172) : la bulle, les valises et les corbeilles y sont dessinées de près. Une portée se mesure à la boîte, sans tenir compte de ce que l'hôtel cache. Or tout ce qui entoure la cour du Havre se voit de l'enfilade jusqu'à 216 m, et la rue elle-même se voit du pied de la gare à 121 m : sa portée ne peut pas descendre sous 152 m (le rétrécissement prend le dernier cinquième), alors que le coin sud-est de la cour de Rome n'en est qu'à 142 m (distances calculées à la main sur les positions du paquet). Aucune portée ne sépare donc les deux cours sans qu'une pièce rétrécisse en vue. Un bloc « rue » à 152 m ne retirerait que 400 triangles environ au pire (estimé, non bâti) et coûterait des appels.

**Pistes pour les triangles et les octets, non faites** (aucune sans risque à l'image ou sans toucher au boulevard) :
- les murs texturés (14 104 triangles) sont découpés pour l'ombre portée triangle par triangle : refondre les triangles coplanaires de même ton ;
- un relevé de ce qui n'est jamais vu de l'aire (rendu des numéros de triangle depuis les cases atteintes) ; rien de tel n'existe ;
- les normales des reliefs à facettes (`vcFlat`, `vcFlatP`), qui ne comptent pas dans l'éclairage (T388) : 21 Ko comprimés, à vérifier image contre image ;
- les modèles `du-voisin-*`, jamais dessinés ici : 21 Ko comprimés, à sortir du paquet quand `voisin.py` saura les lire ailleurs ;
- poids comprimé du paquet : textures 870 Ko (atlas des façades 316, verre 166, boutiques 107, sol 104), maillages 590 Ko (dont positions des reliefs et du mobilier 160).
- **Bouts de vue de la rue d'Amsterdam** que le raccord remplacera (barrière basse, autocar et façades nues de T387) : laissés en place, leur poids n'a pas été mesuré.

**`haussmann`** (v16, non rebâti) : sa vue lointaine est faite de triangles copiés de ce paquet ; ils n'ont pas bougé, seul leur rangement par maillage change. Le rebâtir donnerait la même vue, à la découpe du sol près déjà notée par T581. `voisin.py` ne lit que les préfixes `-sol`, `-bordures`, `-peinture`, `-mobilier`, qui existent toujours ; non rebâti pour le vérifier.

**Limites.** Comparaison d'images : 3,45 % des pixels diffèrent de plus de 24/255 entre les deux planches, personnages, voitures et pose du héros compris ; la sonde n'est pas répétable au pixel et son bruit d'une passe à l'autre n'a pas été mesuré. Temps d'image non mesuré, rien sur iPhone. Essais : `havre.test.mjs` (deux cas, tous deux échouent sur v13).

## T663, ce que l'aire ne voit jamais (27 déc.)

Paquet v15. **But donné** : au plus 54 000 triangles au pire, sans changement visible. **Non atteint : 59 404** (402 de moins). Sans perte visible, il n'y a rien d'autre à prendre : le lieu est vu de partout.

- **Les 1 208 triangles de T662** : ni pièce perdue ni erreur. Deux passes des 17 vues sur le même paquet v14 diffèrent d'une constante dans toutes les vues (4 868 triangles entre mes deux passes, 3 796 entre la passe de T662 et la mienne) : un tirage de la partie, dessiné quel que soit le regard (lequel : non cherché). Les deux paquets portent les mêmes triangles (T662).
- **Relevé des triangles jamais vus** : l'outil existait depuis T570 (`caches.py`, `augustin` et `champs` ; T662 écrivait qu'il n'y en avait pas). `elaguer` (T442) n'ôte que ce qui tourne le dos à toute caméra, sans regarder ce qui cache. Ici `style.caches` de la fiche règle l'outil pour ce lieu seul : un œil tous les 2 m dans l'aire et 4 m autour, huit hauteurs de 0,5 à 9,5 m, champ de 127° dans quatre directions à 1 000 pixels, un triangle gardé dès qu'un de sept de ses points passe l'épreuve de profondeur (il peut ne couvrir aucun centre de pixel), plus les aires de `haussmann`, `tronchet` et `amsterdam` (4 m, quatre hauteurs). Verre, vitrines et copies ne cachent rien ; les devantures (`z-boutique`) ne sont pas touchées. Porte ouverte ou fermée : la barrière n'est ni ôtée ni comptée comme un mur.
- **Mesuré** : 48 632 yeux, 26 min sur 4 cœurs ; **405 triangles jamais vus sur 54 277** (murs 214, pierre 97, volumes 78, mobilier 16). La marge ne change presque rien (jauge grossière : 271 à 4 m, 292 à 1 m) ; sans l'épreuve des sept points la même jauge en trouve 1 406, dont des barreaux fins qu'on voit.
- **Contre-épreuve** (`caches_epreuve.c`, `epreuve` de la fiche) : caméras tirées au sort dans l'aire, hors de la grille, image de 1 688 × 780. Sur 42 000 caméras en quatre tirages, trois des 405 triangles gagnaient un pixel : gardés. `caches.txt` en porte donc **402**. Reste : environ un triangle d'un pixel pour 10 000 caméras tirées, non nul, et non rejoué après le dernier retrait. Le fichier livré est le relevé moins ces trois ; `caches.py havre` seul referait le relevé avec le premier tirage (12 000 caméras).
- **Rien d'autre ne change** : v15 comparé à v14 maillage par maillage : 21 textures, matériaux, solides, vie et copies identiques, les triangles restants dans le même ordre avec tous leurs attributs. Sur les 17 vues, 304 à 422 triangles de moins par vue qu'à la première passe de v14 ; pixels différents de plus de 24/255 : 1,06 % entre deux passes de v14, 0,82 % et 1,46 % entre v15 et chacune (personnages, ombres, léger écart de ton du sol d'une passe à l'autre).
- **Murs coplanaires, non fait** : les 14 104 triangles de mur ne sont pas découpés pour l'ombre, ce sont des panneaux entre les baies percées, chacun avec ses coordonnées de texture. 7 400 groupes de même plan, normale et application des UV ; les refondre tous rendrait au plus 2 302 triangles s'ils se touchaient ; ceux qui se touchent par un côté entier n'en rendent que **46**.
- **Au-delà de la porte d'`amsterdam`** (24,9 ; 183,5 du lieu), ce que le raccord remplacera, compté par centre de triangle, rien de retiré : rue et côté est, **environ 2 460 triangles** : mobilier 938 (autocar de (31 ; 206), barrière basse, bornes ; dans `mobilier2`), façades 1 396 (`pierre-b` 607, `murs-dos-b` 364, `murs-b` 293, `volumes2` 132), devantures 66, verre 9, sol et bordures 46 ; 7 potelets et 7 reliefs de porte en copies. **Aucun appel** : tout est fondu dans des maillages partagés. Le flanc est de la gare (2 156 triangles à l'ouest de la rue) reste au lieu.
- **Ce que coûterait le reste** : 5 404 triangles. Les maillages posés en font 55 696 à eux seuls ; le raccord en rendra 2 460 au plus, avant ce qu'il ajoute. Le reste est dans la gare (relief 17 535), le mobilier (14 715) et les murs : toute coupe s'y voit.

| | Octets | Triangles au pire | Appels | Mio de textures |
|---|---|---|---|---|
| v14 | 1 969 452 | 59 806 | 33 | 21,2 |
| v15 | 1 968 180 | 59 404 | 33 | 21,2 |

**À refaire quand le bâti change** : `python3 tools/lieux/commun/caches.py havre` (26 min) ; un fichier périmé coûte des triangles, jamais un trou. **Limites.** `caches.py` et `caches.c` gardent leurs réglages d'avant pour `augustin` et `champs` (lu, non rejoué). Une façade qui s'efface devant la caméra compte comme un mur dans le relevé. `haussmann` non rebâti (v16). Temps d'image non mesuré, rien sur iPhone. Essais : `havre.test.mjs`, deux cas T663, qui échouent sur le paquet sans relevé (402 restes ; 59 806).

## T666 et T668, raccord à la rue d'Amsterdam (27 déc.)

**Livré par T668** : `havre` v16, `amsterdam` v9 et `clichy` v8 sont dans le jeu (plus de `horsJeu`), `haussmann` v17 et `tronchet` v18 rebâtis. T666 avait posé la porte, les options et les constats ; ce qui suit remplace son compte rendu.

- **Porte** : (-127 ; 1228), direction (-0,411 ; 0,912). La chaîne `havre` → `amsterdam` → `clichy` tient les règles des aires sur le catalogue du jeu (`t666-raccord.test.mjs`).
- **Deux atlas de façades** (celui de `havre` est celui de `haussmann`, celui d'`amsterdam` celui de `clichy` ; mêmes taille et nom, pièces différentes sur les tons 3 et 4 : la gare ici, le verre là-bas). Décision de l'orchestrateur : aucun atlas ne change. `atlas_ici` (`voisin.py`, `_atlas_ici`) : un mur tiré du voisin qui lit une zone où les deux atlas diffèrent (plus de 10/255 en moyenne sur 12 points) reçoit un **pan uni** de l'atlas d'ici, de même teinte et de même masque ; les deux triangles d'un panneau lisent le même pan. **Aucune table de pièces équivalentes n'a été faite** : le vitrage du flanc de gare et des immeubles modernes, vu porte fermée, est un aplat, sans carreaux ni dégradé. Non jugé de près à l'écran.
- **Vue lointaine légère** (décision : elle peut toujours être dessinée, la promesse « jamais vue de la cour de Rome » est abandonnée). `leger` 60 : passé 60 m de la porte, murs texturés et faces de volume d'au moins 0,9 m de petite hauteur seulement ; `portee_fin` 120 : les petites faces d'avant 60 m (751 triangles) sont dans `loin-amsterdam-fin`, dessiné à 120 m au plus (un appel) ; `sol` jusqu'à 80 m seulement, la chaussée unie de `fond_reel` prend la suite jusqu'à 430 m ; `mobilier_hors_aire` : la borne et les potelets d'`amsterdam` qui tombent dans la cour du Havre ne sont pas repris (ils étaient traversables : amas de (-135,1 ; 1230,9)) et apparaissent à l'ouverture. Vue lointaine : sol 94, volumes 190, fin 751, murs 690 + 399 ; barrière 500 (le pan de 30 m le long de la cour n'a pas de barreaux fins).
- **Mobilier de `havre` derrière la porte** : une pièce cuite dont `passe` retirait le solide (à 5,9 m de l'axe, 8,6 m après la porte) restait dessinée, traversable ; elle part avec son solide (`sans_solides`).
- **Fond sombre de l'est** : il commençait à 45 m ; porte fermée, à 5 m, le ciel se voyait au rez-de-chaussée du premier immeuble (ses devantures ne sont pas dans la vue lointaine). Il part maintenant de -21 m. Revu à l'écran après le changement, porte fermée, à 5 m et de biais à 20 m : un pan sombre, plus de ciel.
- **Relevé `caches.txt`** : non refait (26 min ; décision de l'orchestrateur). `style.caches.garde` : dans la boîte du jeu [-201, 1187, -76, 1320] autour de la porte, rien n'est retiré : **8 des 402 triangles du relevé** y étaient, ils sont redessinés. Les 394 autres restent retirés sur la foi du relevé de v15, fait rue fermée : non revérifié ; à refaire (`python3 tools/lieux/commun/caches.py havre`, qui efface le fichier en commençant).
- **Mesuré** (`node test/lieu.mjs`, aucun échec ni `ATTENTION`) : `havre` v16 2 017 672 octets (1 508 116 téléchargés), 59 453 triangles au pire, 37 appels, 21,4 Mio ; `amsterdam` v9 1 637 120 octets (1 219 523), 49 364 triangles, 35 appels, 21,1 Mio ; `clichy` v8 1 500 660 octets, 44 243 triangles, 35 appels. Deux tours de construction de suite (enfant puis parent) ont rendu les mêmes octets pour `havre` et `amsterdam`, avant le dernier changement du fond sombre, qui n'a été bâti qu'une fois.
- **Vu à la caméra du jeu** (sonde de travail, rendu logiciel, 844 × 390, 26 vues ; planches hors du dépôt) : porte fermée et ouverte à 5, 20 m, de biais, à 60 et 150 m dans la rue du Havre, de la cour du Havre, de la rue Saint-Lazare des deux côtés, de la cour de Rome ; au retour à 5, 20, 60, 150 m, `havre` chargé puis libéré ; la jointure du flanc de la gare à 54,2 m ne se voit pas. Au pire **85 appels et 177 038 triangles** (deux lieux chargés, sans les personnes détaillées). À 60 m, porte fermée et ouverte donnent la même image.
- **Traversé au clavier** (même sonde, cap tenu par la sonde) : à pied, de la rue du Havre à 45 m dans la rue d'Amsterdam, retour par la cour du Havre, puis de la cour à la rue, puis la porte de `clichy` dans les deux sens : arrivé chaque fois, aucun arrêt. La rue entière à pied (850 m) n'a pas été marchée. **En voiture, non acquis** : un seul aller, la sonde ralentie à 340 ms par image par d'autres travaux sur la machine. La voiture a passé la porte d'`amsterdam`, toute la rue et la porte de `clichy` (50 km/h affichés à celle-ci), puis le joueur s'est retrouvé à pied 22 m après elle, à (-311 ; 1625), contre le trottoir ouest : cause non établie (choc avec une voiture ou sortie de voie de la sonde ; T665 y passait dans les deux sens à 84 ms par image, sur la même géométrie). À la porte d'`amsterdam` la vitesse n'est pas mesurée proprement : `havre` se rebâtissait encore, la sonde venant d'y poser la voiture. **Retour en voiture non fait.** À refaire sur une machine au repos : `sonde.mjs voiture` de T668 (hors du dépôt).
- **Défauts vus, non corrigés** : une barrière de ville de 3 m d'`amsterdam` reste seule au bord de la cour du Havre, porte ouverte (à 6,2 m à l'ouest de l'axe, 6 m après la porte ; elle a son solide) ; devantures, passants, potelets en copies et voitures garées de la rue n'apparaissent qu'à l'ouverture ; porte fermée, le rez-de-chaussée de l'est est un pan sombre ; au retour, `havre` libéré, le bout de la rue à 60 m n'a pas été regardé de près ; la vue « retour 150 m, `havre` libéré » a été prise 4 images après la pose, caméra non posée : à refaire.
- **Options des modules communs** : `fiche.md`, « Raccord à une porte en biais ». Les options de T666 que personne n'employait (`portee` { m, depuis, pixels }) sont retirées.
- **Limites** : rien sur iPhone ; aucune suite de rendu, coût par image non mesuré ; `multi` non lancé ; en ligne les deux lieux restent fermés tant que le serveur n'est pas redéployé au niveau 11 (T667).

## Raccord avec `lazare` (intérieurs de la gare, 27 déc.)

*Section venue de la branche principale : son « v14 » est un autre paquet que le v14 de T662 ci-dessus, tiré du v13 hors de la chaîne de construction. Repris dans la chaîne par T668b, plus bas.*

Paquet v14, dérivé directement de `havre-v13.txt` via `tools/lieux/commun/raccord_lazare.py` (relevé brut OSM `tools/map/data/havre.json` non disponible hors ligne ; toutes les autres mailles et textures, dont `facade` et `facade-m`, restent identiques à l'octet pour `t402-raccord.test.mjs`).

- **Vitrages déplacés** : les 21 triangles de porte des travées 6, 7 et 8 (`d = -0,75`) et le panneau de reflet d'immeuble (`d = 17,50`, 2 triangles) sortent de `havre-verre` vers `loin-lazare-verre`, masqué par `lazare` dès son ouverture. Porte fermée, la cour de Rome garde exactement le même aspect qu'en v13.
- **Barrière** : `porte-lazare` (3 barrières rouges et blanches de `3,5 m`, 156 triangles, `vcFlat`) posée au seuil des trois embrasures (`y_local = 0,08` dans le repère de `lazare`).

| | Octets | Triangles au pire | Appels | Mio de textures |
|---|---|---|---|---|
| v14 | 2 003 524 | 59 962 | 40 | 21,2 |

**Limites.** `havre` v14 atteint le plafond d'appels de dessin (40/40) et laisse 38 triangles libres : tout ajout futur devra libérer de la place.

## T606, la porte de la cour de Rome vers `pepiniere` (27 déc.)

Paquet v14 et annexe `havre-pepiniere-v1`. Le lien est déclaré par `pepiniere` (`pepiniere.md`, « T606 »), qui reste `horsJeu` : tant qu'il l'est, rien n'est téléchargé et le bout fermé d'aujourd'hui (barrières, deux autocars, façades à l'estime) se dessine comme avant.

- **Paquet principal** : même image. Ses triangles du côté de `pepiniere` sont rangés en fin d'indices (2 739), son sol coupé net sur le partage du carrefour ; 15 solides hors de l'aire ôtés. Trois paires de maillages de même matériau fondues (`fondre_mailles` : `volumes1`, `murs-ombre-a`, `murs-a` dans leur suite) : trois appels rendus à l'annexe, au prix du tri par bloc de ces trois petits lots.
- **Annexe** : 94 752 octets, 0,55 Mio, 2 065 triangles, 5 appels : barrière (bord sud-ouest, 17 m, et coin de la rue de Rome, 4,8 m), rue de la Pépinière et rue de Rome vues de la cour.
- **Mesuré** (`node test/lieu.mjs havre`) : OK ; 59 382 triangles au pire (59 806 en v13), **40 appels sur 40** au pire endroit, près de la bulle (38 en v13, 43 sans les fontes), 1 986 416 octets.
- **Limites** : plus un appel de libre. Vu de la cour, l'îlot de `pepiniere` montre un pignon aveugle là où ce paquet dessinait une façade à fenêtres (`pepiniere.md`, « T606 », à corriger avant l'ouverture de ce lieu). Quatre potelets (copies) restent dans l'embouchure de la rue de Rome. Deux travées de barrière manquaient déjà au dessin du bord sud-ouest en v13 (solides sans dessin derrière les autocars) : parties avec le bout fermé.

## T671, l'îlot de `pepiniere` vu de la cour (27 déc.)

Paquet v15 et annexe `havre-pepiniere-v2`, découpés du paquet v13 entier (aucun relevé, comme en T606).

- **La plaque beige de T606 était notre pignon** entre les deux premières maisons du front ouest de la rue de Rome : la découpe cachait 17 m de la première (22,7 m) à l'ouverture. `annexes[pepiniere].oter`, septième contour : cette maison entière (de 0,3 m avant l'angle à 22,74 m, de 1,5 m devant à 13 m derrière). `pepiniere` la dessine (`pepiniere.md`, « T671 ») ; la suivante reste entière et son pignon ferme ce qui dépasse.
- **Vue lointaine, porte fermée** : `zone` élargie de 20 à 70 m à droite de l'axe, pour prendre le bout de l'îlot et son front ; `pixels` 700 à 1000 pour tenir le plafond. Le faux front de gare de `pepiniere` n'y est plus (son bout fermé).
- **Mesuré** (`node test/lieu.mjs havre`) : OK ; 59 735 triangles au pire sur 60 000 (59 382 en v14), 40 appels sur 40, 1 986 296 octets ; annexe 99 708 octets (94 752), 0,55 Mio, 2 422 triangles (2 065).
- **Limites** : 265 triangles de libres, aucun appel. Les quatre potelets de l'embouchure de la rue de Rome restent : ôtés (`retirer`), le contrôle trouve 12 cases d'arrêt sans dessin. Pointe de l'îlot entre la rue de Rome et la rue Saint-Lazare : raccord visible, décrit dans `pepiniere.md`.

## T675, la pointe entre la rue de Rome et la rue Saint-Lazare (27 déc.)

Paquet v16 et annexe `havre-pepiniere-v3`, découpés du paquet v13 entier (aucun relevé, comme en T671).

- **La face ouest de la pointe (29,6 m) et son comble restent à ce paquet, porte fermée comme ouverte** : la découpe en cachait la moitié sud à l'ouverture, où `pepiniere` dessinait la sienne (relief et lucarnes : le comble changeait au milieu de la face). `annexes[pepiniere].oter` : le sixième contour (tout ce qui est au sud du bord nord de la rue de Rome) est remplacé par trois, qui laissent la maison : à l'ouest de 1,2 m devant la face, à l'est de 8,6 m derrière, et entre les deux au sud d'une ligne 25 cm après son pignon sud. `pepiniere` ôte sa moitié et dessine l'angle sud en pan coupé (`pepiniere.md`, « T675 »).
- **Mesuré** (`node test/lieu.mjs havre`) : OK ; 59 760 triangles au pire sur 60 000 (59 735 en v15), 40 appels sur 40, 1 986 264 octets ; bout fermé 2 717 triangles ; annexe 98 536 octets (99 708), 0,54 Mio, 2 421 triangles.
- **Limites** : 240 triangles de libres, aucun appel. Porte fermée et `pepiniere` à portée, vu de la cour de Rome : l'angle sud de la pointe (le pan de `pepiniere`) manque à la vue lointaine et un triangle flotte à sa droite ; cause et piste dans `pepiniere.md`, « T675 ».

## T677, la pointe vue de la cour de Rome, porte fermée (27 déc., avec T679)

Annexe `havre-pepiniere-v4` : `garder` (contour autour du pan coupé de l'angle sud de la pointe, que les yeux de la vue lointaine ne voient pas) et `ecarter` (le triangle de noyau du bout ouest du front sud de la rue de Rome, vers (-205 ; 1037), qui flottait à droite de la pointe) ; `fondre` verse le mur d'ombre du pan dans le lot des murs. 101 088 octets, 0,55 Mio, 2 506 triangles (2 421 avant) ; `havre` v16 inchangé à l'octet, 59 845 triangles au pire, 40 appels. Regardé par T682, porte fermée, de trois poses de la cour ((-272 ; 1143), (-256 ; 1112), (-252 ; 1098)) : le pan est là, plus de triangle flottant. Ces trois vues sont celles de `havre` v16, revues sur la v18. Reste, pour la prochaine découpe de `havre` : le bout de la rue de Rome est vide dans la vue lointaine (horizon pâle au ras du sol, bien visible de (-262 ; 1100)).

## T684, fusion de `main` : paquet v17 (27 déc.)

`main` (v14, raccord `lazare`) et les rues de liaison (v14 à v16, porte vers `pepiniere`) partaient tous deux du v13. **v17 = le v14 de `main`, redécoupé par les annexes** (`lieu.py havre --annexes`) : les deux raccords sont là. Deux fontes de plus (`murs-dos-a` dans `-b`, `boutiques-relief` dans `volumes2`) rendent les deux appels que `lazare` a pris ; `annexe.py` perdait la première fonte quand un maillage en recevait deux (corrigé). La section « Raccord avec `lazare` » ci-dessous donne les chiffres du v14.

- **Mesuré** (`check --lieu havre`, puis `lieu.mjs havre`) : OK ; 1 984 360 octets (95 %), 40 appels sur 40, 59 916 triangles sur 60 000 (84 de libres), 21,2 Mio ; annexe `havre-pepiniere-v3` inchangée (98 536 octets).
- **Limites** : plus un appel ni, à 84 près, un triangle de libre. Pas regardé en image ni sur iPhone. `raccord_lazare.py` lit un v13 qui n'est plus au dépôt : trace seulement.

## T668b, corrections groupées et `lazare` dans la chaîne (27 déc.)

Livré : `havre` v17, `amsterdam` v10, `clichy` v9, `haussmann` v18, `augustin` v10 (deux tours, mêmes octets pour chacun, sauf la dernière retouche d'`amsterdam`, bâtie une fois ; `havre` v17 rebâti derrière elle, mêmes octets). `raccord_lazare.py` tourne maintenant à chaque construction (`style.lazare`).

- **`haussmann` et `augustin` changent d'octets à cause du tour de l'Opéra (T624, T625), pas de nos options** : `haussmann` redessine `opera` v6 (`loin-opera-*`) et `havre` v17, et ses volumes gagnent 178 triangles ; `augustin` n'a qu'un triangle de plus, dans `repli-volumes`, sa vue de `haussmann`.
- **Coin Saint-Lazare / Amsterdam** : le pan brun de `havre-volumes2` est parti, le mur et ses commerces sont à `amsterdam`. Vu de l'ouest à 25 m, porte fermée et ouverte.
- **Bord de la cour, porte ouverte** : la barrière de ville de 3 m est remplacée par la file de potelets prolongée (`potelets_seuls`) ; aucun arrêt sans dessin.
- **Rue d'Amsterdam bloquée en venant de la gare** : `rasante`, dans `moteur.md`, « Chained zones ». L'aire s'écarte aussi de l'angle de l'hôtel (0,35 m à l'est, 1,5 m au bout du trottoir nord), pour que les deux portes ne se voient pas non plus par le sud.
- **Mesuré** (`lieu.mjs`, aucun échec) : `havre` 2 015 144 octets (1 506 561 téléchargés), 59 622 triangles, 39 appels, 21,4 Mio ; `amsterdam` 1 642 464 (1 223 769), 49 498, 35 ; `clichy` 1 502 144 (1 120 539), 44 429, 35 ; `haussmann` 1 948 924 (1 457 109), 55 041, 39.
- **Au clavier** (sonde de travail, rendu logiciel) : cour de Rome, salle, sortie, passage, rue d'Amsterdam jusqu'à 60 m, retour dans la salle : jamais plus de deux lieux chargés ; seule attente, la porte de la salle au retour (elle ne charge que hors de vue de la rue ; 1,1 s dans l'essai, avec 1,5 s de téléchargement). En voiture, la porte d'`amsterdam` dans les deux sens à 55 km/h, dégâts 0. Au pire 79 appels et 177 850 triangles.
- **Fond est de la rue de Liège** : rallongé de 2,6 m, son milieu passait dans la boîte de `fronts_au_voisin` et tout le fond disparaissait (`t660-amsterdam` rouge) ; rendu à sa longueur.
- **Limites** : porte de `clichy` fermée, un coin d'horizon se voit encore au bout de la rue de Liège depuis (-290 ; 1591), le temps que `clichy` charge ; `havre` n'a plus que 378 triangles et un appel libres. Rien sur iPhone, aucune suite de rendu.

## T682 : paquet v18 (27 déc.)

La v17 de T684 gardait l'annexe `havre-pepiniere-v3`, sans la correction de T677. **v18 = v17 redécoupée**, annexe `havre-pepiniere-v5` tirée de `pepiniere` v12 (110 244 octets, 0,66 Mio, 2 504 triangles) ; `ecarter` élargi à toute la pointe Arcade / Rome, dont le nouveau pan de façade laissait une lame flottante dans le ciel. Regardé porte fermée, quatre poses de la cour : rien ne flotte. Contrôle : OK ; 1 984 368 octets, 40 appels sur 40, **59 999 triangles au pire sur 60 000**.

## T708 : paquet v19 (28 déc.)

v19 = v17 de `main` avec la porte, l'ouverture et l'annexe `pepiniere` (v6, 89 552 octets). 44 appels et 59 781 triangles au pire, les trois raccords compris (39 et 59 622 sans `pepiniere`). Détail : `pepiniere.md`, T708.

## T731 : paquet v21, le reflet qui barrait la rue d'Amsterdam (28 déc.)

- **Cause.** `havre-verre` contient les reflets posés derrière les verrières (`Vitrages.miroir`). Celui du pavillon est, 40 m derrière la façade, débordait de 22 m de chaque côté pour les vues de biais : son bout sortait d'environ 15 m par le flanc de la gare et faisait une façade de 12,6 m de haut en travers de la rue, vers (-156 ; 1295).
- **Correction.** Le reflet s'arrête 0,8 m avant le flanc, puis se replie le long de son intérieur (`Vitrages.retour`, `vitrage.py` ; appel dans `facade_gare.py`), l'image projetée depuis un œil 14 m devant : on voit la même chose à travers les vitres. 6 triangles de plus (59 787 au pire, sur 60 000), aucun appel de plus.
- **Paquet greffé.** Reconstruire `havre` sans rien changer ne rend pas la v20 (`repli-sol`, `repli-mur`, `repli-mur-dos`, `loin-amsterdam-sol` diffèrent ; les deux `repli-mur` à cause de `haussmann` reconstruit depuis, les autres sans cause établie). La v21 est donc la v20 avec la seule maille `havre-verre` reconstruite. La prochaine reconstruction complète apportera ces écarts : les regarder.
- **Le jumeau ouest reste tel quel** (B1033, fermé). Il dépasse de 14 m du flanc, vers (-352 ; 1150), mais derrière la façade qui ferme la rue de Rome, vers (-344 ; 1140), hors de toute aire marchable. Mesuré : sur 4 025 rayons passant le long du flanc, tirés tous les 8 m depuis les aires de `havre`, `pepiniere`, `augustin`, `haussmann` et `lazare`, aucun ne l'atteint. Si la rue de Rome s'ouvre un jour vers le nord, le replier comme l'est (`Vitrages.retour`).
- Test : `t731-verre.test.mjs`, trois essais, tous rouges sur la v20.

## T737 : paquet v22, trois devantures proches (28 déc.)
Théma, Edenne et Paulo ont une version en haute définition à moins de 12 m : `devantures-hd.md` ; depuis T741, le dedans de Paulo vient du paquet partagé des boulangeries. La v22 est la v21 recoupée (`lieu.py havre --pres`), sans reconstruction : 59 867 triangles au pire, sur 60 000. v23 (T758) : leurs devantures simples sont la photo de la HD, sans reconstruction du lieu. v24 : joues des baies, affiches et enseignes comprises, 2 014 172 octets. v25 : les mêmes photos, refaites depuis le lieu d'avant les photos, 2 014 092 octets.

## Devantures : ce qu'un dessinateur doit savoir (T769, 29 déc.)
La méthode est dans `devantures.md` (« Autre lieu que `vignon` ») ; le tri des commerces, dans `docs/details-havre.md` (T770). Ici, ce qui est propre au lieu.

- **Construire** : `python3 tools/lieux/lieu.py havre` (`--releve` la première fois). Pas de `boutiques_vignon.py`. Plaques seules : `python3 tools/lieux/commun/devantures_outils.py havre planche.png`. Avant de pousser : `git checkout HEAD -- client/public shared tools/lieux/havre && git clean -fd client/public/zones`, en gardant son fichier de `numeros/`.
- **Avant et après** : `cd client && npm run check -- --lieu havre --images --net --vue x,y,cap`, dans le repère du jeu (cap 0 = est). Celui de la fiche se convertit par `RepereLieu(-43, 1063, 124.7).jeu(x, y)` (`tools/lieux/commun/repere.py`). Poses déjà essayées : arcades `-184.0,1145.4,125` et `-198.0,1135.7,125`, `mandarine` `-63.7,1091.2,35`.
- **Repère de la fiche** : y le long de la rue du Havre vers la gare, x en travers. La rue Saint-Lazare est la bande y = 130 à 159, l'hôtel est derrière y = 159.
- **HD, refusées** : `helmia`, `marceau`, `paulino`.
- **Largeur et plafond de triangles** de chaque clef (ce que coûte sa devanture d'aujourd'hui, intérieur compris) : `banque` 6,6 m, 113 ; `isaure` 4,1 m, 120 ; `mandarine` 13,5 m, 193 ; `carolombe` 13,7 m, 384 ; `lynx` 10,8 m, 266 ; `calendule` 6,8 m, 224 ; `croquignole` 10,2 m, 274 ; `morganelle` 7,3 et 7,2 m, 456 ; `frenac` 12,6 m, 288 ; `frenac2` 15,4 m, 230 ; `geodix` 9 m, 166 ; `marteau` 8 m, 162 ; `flambelle` 9 m, 192 ; `marquis` 11 m, 266 ; `buffet` 10,4 m, 232 ; `broche` 7,6 m, 186 ; `banque2` 12 m, 168 ; `morillard` 11,4 m, 386 ; `crousti` 8 m, 190 ; `starbrick` 15,2 m, 283. `morganelle` a deux fronts : le dessin est appelé deux fois.
- **Sous les arcades de l'hôtel** (20 arcades de 4,6 m, numérotées de 0 à 19 de gauche à droite, vues de la cour) : `painjour` 2 et 3, `pharmacie` 4 et 5, `quai` 10 à 13, `verres` 16 à 19 ; libres : 0, 1, 6 à 9, 14, 15. Un seul appel par boutique, d'axe de pile à axe de pile, `H` = 5,5 m sous la corniche ; `F.arches` donne le début et la fin de chaque vide de 3 m. Le verre est déjà là, 45 cm derrière le nu du mur : ni intérieur ni vitre à dessiner, seulement ce qui est devant (bandeau, plaque, soubassement, drapeau). Une plaque de plus de 3 m passe devant les piles. Plafond : 80 triangles pour `painjour`, 96 pour `pharmacie`, 110 pour `quai` et `verres` (aujourd'hui 20, 36, 56 et 56).
- **Vrais commerces sans clef en jeu** : un fichier de numéro les ajoute sans toucher à la fiche. Places essayées, libres et bâties (111 et 119 vues en jeu, 105 et 102 non) : 111 `[[-39.5, 133.2], 11]`, 119 `[[-78, 131], 11]`, 105 `[[60, 137.5], 9]` (libre de x = 50 à 99), 102 `[[60.1, 157.8], 3.4]` seulement, entre `broche` et `banque2` ; pour plus large, le dessinateur du 104 raccourcit `broche` par sa `place`. Les quatre ensemble, devanture simple et intérieur de série : +126 triangles dans le paquet, −198 au pire endroit (les fenêtres du rez-de-chaussée partent), +3 924 octets, +0,2 Mio. Plafond : 40 triangles de plus que le mur, donc à mesurer par `check -- --lieu havre` avant et après.
- **Deux lieux, un fichier** : `marquis` (11 m) avec `am-marquisam` d'`amsterdam` (6,2 m) ; `starbrick` (15,2 m) avec `starbrick` de `pepiniere` (15,2 m aussi depuis T971). L'assembleur rebâtit les deux lieux.

**Budget mesuré** (`node test/lieu.mjs havre`, 29 déc.) :

| | Octets | Téléchargés | Triangles au pire | Textures | Appels |
|---|--:|--:|--:|--:|--:|
| Plafond | 2 097 152 | 1 600 000 | 60 000 | 24 Mio | 44 (exception) |
| v25 en ligne | 2 014 092 | 1 505 482 | 59 591 | 21,2 | 44 |
| v27, les 21 numéros (T971) | 2 056 824 | 1 537 908 | 58 074 | 23,3 | 44 |
| **v28, reprises après relecture (B1455)** | 2 070 016 | 1 547 826 | 58 219 | 23,2 | 44 |
| Rebâti sans fichier de numéro | 2 010 304 | 1 502 579 | 59 552 | 21,2 | 44 |
| Rebâti, les 24 clefs vides | 1 850 320 | 1 383 050 | 54 771 | 20,5 | 44 |

- Part d'une devanture, pour les 24 clefs à redessiner : son plafond de triangles ci-dessus ; **10 ko et 0,14 Mio de textures en tout** (environ 27 000 texels, soit 270 × 100 ; pas les 0,4 Mio de la méthode générale). Il reste 448 triangles : 228 vont aux arcades, 160 aux quatre ajouts.
- **Marge réelle après les premiers numéros (T971, 29 déc.)** : 2 042 900 octets et 22,2 Mio avec les 104, 108-110 et leurs voisins fusionnés. Il reste 54 ko et 1,8 Mio pour une quinzaine de numéros : viser **3,5 ko et 0,1 Mio de plus** que la devanture remplacée, par numéro, et donner cet écart dans le compte rendu. Relevé suivant, avec les 107, 109, 113 et 119 : 2 054 280 octets et 23,16 Mio ; il ne reste que 0,84 Mio, donc **0,05 Mio au plus** par numéro (images réemployées ou plus petites).
- Triangles à gagner sans rien changer à l'image : presque rien, 38 de surface nulle et 32 en double exact dans `havre-volumes2`. 433 autres sont dos à dos (`havre-mobilier2` 224, `havre-pierre-a` et `-b` 120, portes 88, `repli-feuilles` 1) : à regarder avant d'y toucher. Rien n'a été retiré.
- **L'assembleur** : rebâtir `havre`, même sans aucun numéro, change déjà 21 pièces sur 222 par rapport à la v25 en ligne. Aucune devanture ; mais 7 petits solides posés autrement (1 potelet, 1 corbeille, 5 bornes, déplacés de 2 m au plus) : vérifier qu'aucun ne tombe sur une voiture garée ou devant une vitrine.
- **Deuxième vague**, budgets des lieux rebâtis : `pepiniere` 53 676 triangles au pire, 1 622 976 octets, 21,8 Mio ; `amsterdam` 49 490, 1 617 404 octets, 20,9 Mio.

## T971 : paquet v27, 21 numéros redessinés d'après photos (30 déc. 2026)
- **Dessinés** : 100, 101, 102, 104, 105, 107, 108-110, 109, 111, 113-115, 117 et 119 rue Saint-Lazare ; 2 rue d'Amsterdam (angle du 106) ; 1, 6, 9, 10, 11, 12 et 13 rue du Havre ; 43 rue Pasquier. Un fichier chacun dans `tools/lieux/commun/numeros/`. Avec lui : `pepiniere` v18, `amsterdam` v18, annexes `havre-pepiniere-v9` et `pepiniere-havre-v8`.
- **Reste pour la suite** (v28) : 27 136 octets, 52 174 téléchargés, 1 781 triangles, 0,8 Mio de textures. Presque plus de textures : une devanture de plus réemploie des images.
- **Autocars du bout de rue Saint-Lazare, à l'est** : reculés de 30 m (x = 84 de la fiche). À x = 54 ils cachaient les 100, 101, 102 et 105. Une seconde boîte `style.caches.garde`, [-76, 1190, -10, 1265], garde ce que l'autocar masquait lors du relevé de `caches.txt`. La barrière basse reste au même endroit : à pied on s'arrête devant elle, les 100 et 101 se voient de biais, par-dessus.
- **Stores bas et caméra** : ceux du 111 (saillie 1,45 et 1,75 m) et du 117 (2,1 m, caisson 1,5 m), à 2 m de haut, cachaient le joueur : la caméra à pied (2,4 m) longe le mur à 1 m devant le 111, 1,36 m devant le 117 (7 poses sur 2 448, `t425`). Ramenés à 0,95 et 1,15 m ; 1,25 et 1,1 m : 0 pose. Les autocars n'y étaient pour rien.
- **Solides déplacés par la reconstruction** (v25 contre v27) : quatre bornes et une corbeille, de 2,4 m au plus ; une borne, un potelet et deux corbeilles en moins ; la jardinière du 111 remplacée ; six solides neufs, les jardinières et terrasses des arcades. `vie-solides` : aucune voiture ni passant dedans.
- **Commerces ajoutés à la fiche** : `beykoz` et `otocos` seulement (26 en tout) ; les autres boutiques neuves sont posées par `LIGNES` dans leur fichier de numéro.
- **À confirmer** : 102 (façade nouvelle non vue, couleurs supposées), 107 (aucune photo de face), 111 (photo de 2018), arcades de l'hôtel (pharmacie et boulangerie vues de loin). Pas dessinés : BRED au 1 et Proman au 9 rue du Havre.
- **Reprises de la relecture (B1455, v28 ; `pepiniere` v19, `pepiniere-havre-v9`)** : salle du 111 creusée à 0,60 m, avec tables ; pièces de série derrière les glaces de Bradier et de Frie ; Tamarin à 0,58 m ; retour du 2 rue d'Amsterdam avec glace et nom ; stores du Quai 108 en gris-brun très sombre ; toile du 104 rouge-orangé, lettres à leur largeur ; bandeau crème et rond à nous (une tasse) au 43 rue Pasquier ; stores des 101, 108-110 et 111 dans `couverts` (ombre au sol).
- **`t553` lit aussi les façades posées par `LIGNES`** : elles y échappaient, et sept avaient un fond trop près ou un nom absent, trop haut ou étiré. Une ligne illisible fait échouer l'essai. Une façade de `LIGNES` prend sa pièce par `BO.garnir`, comme les autres.
- **Fond derrière une porte vitrée** : à plus de 0,50 m de sa glace (`t553`, plus strict depuis la rue Tronchet). Les entrées du 1 rue du Havre (0,25 m) et du 109 rue Saint-Lazare (0,45 m) sont creusées à 0,60 m. L'essai compte aussi un fond uni de teinte de sommet, rangé dans la maille du mobilier (9 rue du Havre, 14 place du Havre).
- **Limites** : B1453 (pierre nue du 43 rue Pasquier vue de `havre`). Aucun test de rendu, temps d'image non mesuré, rien vu sur iPhone, ni de nuit.

T1230b (31 déc.) : v29, murs qui traversaient une salle posée rue d'Amsterdam ôtés quand ce lieu est ouvert (4 triangles de `havre-volumes2`, 8 de la vue lointaine, ces derniers sans rien tailler) ; 2 070 308 octets, il en reste 26 844.
