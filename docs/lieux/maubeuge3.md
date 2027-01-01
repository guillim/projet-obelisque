# Rue de Maubeuge, de s 678 au carrefour Magenta / Dunkerque et au-delà (lieu `maubeuge3`)

Cinquième des six lieux (`maubeuge.md`), de la porte de `maubeuge2` (1095,8 ; 2220,4) au bout de son aire (1355,4 ; 2558,6), porte de `maubeuge4`. Environ 435 m. Relevé : `../details-maubeuge-nord.md`.

## T1310, la saleté des façades (31 déc., v17)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 747 400 → 1 783 240 octets (1 330 522 téléchargés) ; mêmes 32 maillages, 52 750 triangles, 22 textures et 19,83 Mio que v16.
- **Relevé** retéléchargé le 31 déc. : le lieu propre se rebâtit à l'octet près.
- **Pied de mur** : 982 triangles de mur au sol, tous éclaboussés.
- **Portes** : même teinte des deux côtés, atlas compris, avec `maubeuge2` (331 et 116 triangles communs) et `maubeuge4` (969 et 375).
- **Où regarder** : côté droit en montant, au soleil : « Yamadaya », « Aux Cloches Vertes » ; côté gauche, à l'ombre : « Grande Pharmacie ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre v16) : porte de `maubeuge2` 0,0 %, soleil − 0,1 %, ombre − 0,3 %. Mêmes appels (72, 47, 50).
- **Scintillement**, comme pour `maubeuge2` : 0,93 au soleil, 1,03 à l'ombre (8,86 → 9,15 niveaux ; les écarts de plus de 25 niveaux baissent, 8,28 → 7,28 %).
- **Essai** : `t1270-salete.test.mjs` et `t655-raccord.test.mjs`, rouges sur v16. Pas vu sur un vrai téléphone.

## T655, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `maubeuge2`, étape à part.

- `croisee`, repère au cap de la fin de `maubeuge2` (50°) ; recouvrement de 3 m.
- Trois boîtes : la rue droite (362 m), le carrefour (élargi à l'ouest), puis le tronçon vers le nord tourné de 18° à gauche (le relevé, au lieu des 15° d'une ligne droite entre les portes).
- Hauteurs : `etages` sur 79 immeubles du relevé d'après la hauteur à la gouttière BD TOPO (`data.geopf.fr`, 27 déc., non commité), moyenne pondérée par recouvrement, `n = arrondi((h - 4,3) / 3,1) + 1`. Non comparé après construction.
- Sens : le relevé OpenStreetMap donne la rue en sens unique vers le sud jusqu'au carrefour (couloir de bus à droite, soit à l'ouest), ce qui contredit « nord [V] » de `details-maubeuge-nord.md`. Profil de `maubeuge2` : couloir bus et vélo sans séparateur à l'ouest, voitures garées à l'est. Au nord du carrefour, garées des deux côtés.
- Saint-Vincent-de-Paul et la gare du Nord : non vus aux poses essayées (`notables.json`), donc pas de volume.
- Vérifié par `lieu.mjs maubeuge3 --neuf` : tout OK, aucun ATTENTION. 1 257 964 octets (60 %), 938 854 téléchargés, 32 077 triangles au pire (53 %), 22 appels (55 %), 16,7 Mio de textures (70 %). Vues : 30 à 46 appels, 48 000 à 84 000 triangles. Restent libres les 3 000 triangles et 11 appels de la vue lointaine de `maubeuge4`.

**Vu** : rez-de-chaussée répétés (mêmes vitrines et arcades) ; carrefour très nu (ni îlot central visible, ni terre-plein, ni mobilier propre) ; barrières de chantier en travers des rues de côté.

**Reste** : façades d'après photos et commerces (dont le théâtre du carrefour), îlot et marquages du carrefour, kiosque, grille, jardinières, comparaison des largeurs avec le relevé, raccord (`porte-maubeuge3` dans `maubeuge2`, vues lointaines, retrait de `horsJeu`).

**Pas vérifié** : hauteurs en jeu contre l'IGN, carte, iPhone, temps d'image, suite de rendu.

## T655, étape 2 : volumes, lumière, sol (27 déc., paquet v2)

Toujours **hors jeu**. Constructeur `magenta` (`commun/magenta.py`, sous-classe de la croisée ; aucun outil commun modifié). Champs : `fiche.md`, « Carrefour ».

- **Carrefour.** Les trois refuges du plan de la Ville (îlot central, terre-pleins de Magenta à l'ouest et à l'est) en granit clair à joints, un poteau blanc à disque bleu à chaque bout (6). Colonne d'affichage nue à l'angle sud-est (concession du plan de voirie, vue sur deux photos Panoramax de juillet 2024). Peinture : files de Magenta sur ses deux approches (tirets à 3,1 m de l'axe, ligne continue des couloirs à 6,2 m), deux lignes d'arrêt sur Magenta, celle du couloir à contresens de la rue, traversée cyclable verte bordée de tirets le long du passage sud (photo). Usure : traces de roues le long de Magenta, 16 reprises d'enrobé, film gras aux deux arrêts.
- **Déjà là en v1**, vu sur le plan : les passages du relevé autour du carrefour, et les arbres de la Ville (`arbres_releve`) : platanes de 21 à 24 m et ormes de Magenta, dessinés avec le modèle du platane.
- **Jardinières** : 4 fosses basses à bordure de granit côté est (s 266, 294, 310, 342), là où le trottoir garde 2,9 m entre bordure et mur ; le relevé en voit de s 208 à 365 sans les compter.
- **Kiosque** : aucun. Celui du relevé (vers y 2285, soit s 84) n'a pas de concession au plan de voirie à cet endroit, et son côté n'est pas noté.
- **Hauteurs** contre la BD TOPO après construction (gouttière, `data.geopf.fr`, 27 déc., non commité ; IGN lu 3 à 8 m derrière chaque front) : en v1, 49 fronts, écart absolu moyen 2,46 m, 13 au-delà de 1,6 m, 9 au-delà de 3,1 m. Six immeubles recalés par `etages` (s 95 O, 255 O, 284 E, 340 O, 350 E, 395 E), là où l'IGN dit la même hauteur à 3 et à 8 m. En v2 : 49 fronts, écart absolu moyen 2,06 m, 6 au-delà de 1,6 m, 3 au-delà de 3,1 m, pire 19,00 m. Non recalés : trois fronts à 4,3 m au nord-est (s 382 à 393, x 34 à 39), où l'IGN lu derrière donne 23,3 m (immeuble bas du relevé ou erreur d'étiquette : à voir sur photo) ; s 427 O (16,7 m bâtis, IGN 19,7) ; s 208 et 257 O (22,9 m bâtis, IGN 21,0 et 20,9).
- **Saint-Vincent-de-Paul** : pas de volume. Calcul à plat sur les toits de la BD TOPO : depuis l'axe, de s 360 à s 374 seulement, rien ne coupe la ligne vers les tours (47,9 et 47,2 m, à 200 à 216 m). Deux photos Panoramax du 17 juillet 2024, prises à 7 et 8 m de ce point et tournées vers elle (azimuts 163 et 190 degrés, cap calculé 185,5) : un immeuble d'angle à café, une colonne et les arbres ; l'église n'y est pas. Le calcul et la photo se contredisent : non tranché, et la v1 ne la voyait pas non plus en jeu.
- **Sens de circulation** corrigé dans `../details-maubeuge-nord.md` : sud jusqu'à Magenta.
- **Teintes** lues sur la planche des captures (rendu logiciel, soleil ; zones choisies à l'œil, vignettes JPEG) : pierre à l'ombre (167, 160, 148) contre (154, 139, 119) au relevé ; pierre au soleil (175, 164, 146) contre (232, 221, 200) ; enrobé au soleil (75, 66, 68) contre (110, 98, 92) ; zone la plus sombre de la chaussée (71, 62, 66), sans valeur au relevé. Rien de corrigé.
- **Toits, angles** : rien de changé. Vu : un volume beige sans façade au nord-est du carrefour (vue 1328,2 ; 2509,7 ; cap -40).

**Mesuré** (`lieu.mjs`), v1 puis v2 : 1 257 964 puis 1 277 420 octets (+19 456 ; 953 260 téléchargés) ; 32 077 puis 32 766 triangles au pire (+689) ; 22 appels, 16,7 Mio de textures, inchangés ; 15 matériaux dérivés, 0 écart. Six vues à la caméra du jeu, les mêmes avant et après : 35, 35, 35, 33, 52, 49 appels devenus 35, 35, 34, 34, 52, 46 ; 50 307 à 92 677 triangles devenus 49 571 à 94 462.

**Reste** :
- B966, façades : le volume beige nu au nord-est du carrefour et les trois fronts à 4,3 m.
- B967, carrefour : flèches et pictogrammes au sol, arceaux à vélos et panneau du refuge sud-est, lampadaires à crosse de Magenta, kiosque de s 84 (côté à relever), jardinières à compter sur photo.
- Le milieu du carrefour reste un grand enrobé nu à la caméra du jeu : la peinture ajoutée est sur les approches.

**Vu après** (deux vues de plus, 1328,5 ; 2497,7 ; cap 230 et 1320,8 ; 2504,1 ; cap 147) : le passage sud et sa bande verte, la colonne, les poteaux ; les files de Magenta ne se distinguent pas derrière la barrière qui ferme le boulevard ; le disque des poteaux est trop grand ; l'enrobé reste plus sombre et plus violet que le relevé.

**Pas vérifié** : les lignes d'arrêt et l'usure de près ; l'essai `t655-carrefour` rouge sur le paquet v1 ; nuit ; temps d'image ; iPhone ; suite de rendu. La construction a tenté un téléchargement refusé (`dl.polyhaven.org`), sans effet lu sur le paquet.

## T655, étape 3 : façades, commerces, fin du carrefour (27 déc., paquet v3)

Toujours **hors jeu**. Relevé et état des noms : `commerces.md`, « Maubeuge nord ». Aucun outil commun touché hors `commun/magenta.py`, le constructeur de ce lieu.

- **Noms** : les 33 noms sans marque du lieu cherchés sur le web (41 recherches en quatre envois, nom et métier seuls), sept remplacés dont trois par un nom de métier (`commerces.md`). Registre des marques non consulté.
- **41 devantures** depuis la fiche (`style.boutiques`, 39 clefs ; `banque` et `pharmacie`, clefs communes, une fois chacune). Côté pair, du sud au nord : Aux Grelots, Café du Lamantin, La Myrtille Toquée, Bistrot du Tamanoir, Banque ; La Table aux Dominos, Le Héron de Kyoto, Le Fournil du Hanneton ; Pizzeria, Hôtel, Le Fenugrec Rieur, Télé-Colombe, La Fleur de Tamarin, La Cocotte Siffleuse ; Mademoiselle Fairouline ; Pressing du Wombat, Les Boucles de Kandake, Pharmacie, Le Balthazin. Côté impair : Les Soixante Énigmes, Le Siphon Couronné, La Cave aux Lucioles, Bel Écho ; La Libellule de Jade, Pharmacie ; Agence des Faubourgs Neufs, Pressing Cadence, Le Teint d'Aurore, La Pistache Rieuse ; Salon Mistigri, La Nacre Mutine, Le Zaatar Funambule, Sylvestria ; La Fourchette Ravie, Hôtel des Girouettes, Spa du Galet Tiède, La Gerbe Fière, Le Chevreau Noir. Au nord du carrefour : Croisette Ville et Dépannage Ménager (est), Aux Deux Quais (ouest).
- **Place** : `[côté, début, fin, clef]` le long de la rue droite, `[[x, y], longueur, clef]` au nord. Le point du relevé est le milieu de l'immeuble : l'essai demande 8 m le long du mur en plus de la demi-devanture, 18 m en profondeur.
- **Teintes** : deux viennent du relevé (Aux Deux Quais : store rouge, lettres cursives blanches ; Croisette Ville : bandeau blanc, lettres vertes) ; les autres choisies par métier, aucune mesurée.
- **Devantures** : celles de `boutiques.py` ; 5 vitrines à 1,3 m, 11 à 0,9 m, 25 à 0,62 m ; quatre stores ; `terrasses` 0. Le Balthazin et la pharmacie du côté pair (clef `pharma-m3`, enseigne commune) n'ont pas de porte : au milieu de leur baie de porte, le bord de l'aire arrêtait à plus de 1,2 m de tout dessin (règle `marche-mur-invisible`, 2 cases, 0 ensuite).
- **Façades** : `voisines_distinctes`, `fronts_par_immeuble`, `angles_arrondis`, `variantes`, `rdc_sobre` allumées. Coût de chacune, mesuré en rebâtissant sans elle (total du paquet, instances comprises, sur un état à 43 commerces) : `variantes` 1 573 triangles, `fronts_par_immeuble` 1 463, `angles_arrondis` 142 ; `rdc_sobre` en retire 436.
- **B966** : trois points d'`etages` (7 niveaux) dans l'immeuble bas du nord-est ; ses trois fronts passent de 7,5 m à moins d'un demi-étage des 23,3 m de l'IGN (essai). Sur la vue (1328,2 ; 2509,7 ; cap -40), le volume beige nu a une façade. Non vu sur photo : immeuble bas du relevé ou erreur d'étiquette reste ouvert, l'IGN a tranché.
- **Carrefour** (`fiche.md`, « Carrefour ») : disque des poteaux de refuge de 0,26 à 0,15 m de rayon ; 6 flèches peintes (couloir à contresens avant le carrefour, tronçon nord, quatre sur les approches de Magenta ; deux refusées sur les files de rive, hors chaussée) ; 2 vélos peints à chevrons (tronçon nord, traversée verte ; ceux de la rue étaient déjà peints par le profil) ; 4 lampadaires à crosse de 7,8 m sur 6 demandés (deux refusés rive nord) ; 5 arceaux à l'angle sud-est.
- **Enrobé** (planches de captures, rendu logiciel, mêmes zones avant et après) : au soleil il était déjà à (109, 98, 96), soit le relevé (110, 98, 92) ; les (75, 66, 68) de l'étape 2 étaient une zone à l'ombre, (77, 69, 71) ici. Un gain de 1,42 ; 1,44 ; 1,32 donnait (199, 187, 160) et effaçait passages et vélos peints : la texture du sol module, elle ne se lit pas telle quelle. Gardé : 1,05 ; 1,05 ; 1,0, soit (119, 110, 100) au soleil et (81, 75, 72) à l'ombre, le bleu repassé sous le vert. Le gain monte de 0 à plein entre y 20 et 110 et redescend entre y 402 et 428, sans marche aux portes.
- **Théâtre du carrefour** : non dessiné. Il est à 54 m à l'est de l'axe, hors du cadre bâti (48 m), à 44 m du point jouable le plus proche. Une devanture à son nom du jeu, essayée sur le mur qui ferme la rue de Dunkerque, ne se distinguait pas à la caméra du jeu : retirée. `notables.json` : « pas visible ».
- **Saint-Vincent-de-Paul** : non dessinée, décidé d'après les deux photos de 2024 (`notables.json`).

**Mesuré** (`lieu.mjs`), v2 puis v3 : 1 277 420 puis 1 607 848 octets (+330 428 ; 1 200 421 téléchargés) ; 32 766 puis 46 567 triangles au pire (+13 801, soit **801 au-dessus des 13 000 de l'étape**) ; 22 puis 26 appels ; 16,7 puis 19,8 Mio de textures ; 15 puis 18 matériaux dérivés, 0 écart. Restent libres 13 433 triangles et 14 appels (réserve de `maubeuge4` tenue). Neuf vues à la caméra du jeu, les mêmes avant et après : (1134.4 ; 2266.4 ; cap 140) 27 puis 32 appels, 49384 puis 63074 triangles ; (1131.3 ; 2268.9 ; cap 140) 27 puis 32 appels, 49384 puis 63074 triangles ; (1224.4 ; 2373.6 ; cap -40) 33 puis 38 appels, 61353 puis 74553 triangles ; (1227.4 ; 2371 ; cap -40) 43 puis 48 appels, 85479 puis 98679 triangles ; (1288.6 ; 2450.2 ; cap 50) 55 puis 59 appels, 98560 puis 106629 triangles ; (1317.6 ; 2484.7 ; cap 50) 34 puis 39 appels, 55845 puis 68923 triangles ; (1328.2 ; 2509.7 ; cap -40) 29 puis 34 appels, 48738 puis 61816 triangles ; (1320.8 ; 2504.1 ; cap 147) 32 puis 37 appels, 54746 puis 68337 triangles ; (1345 ; 2535 ; cap 70) 48 puis 53 appels, 97050 puis 110036 triangles. Une vue de plus : (1348.3 ; 2515 ; cap 9) 34 appels, 62897 triangles.

**Vu** (planches de 600 pixels par vue) : rez-de-chaussée sobres à la place des arcades répétées ; Hôtel, Spa du Galet Tiède, Dépannage Ménager et Deux Quais se lisent ; Croisette Ville est petit sur son bandeau ; à 4 m le nom d'Aux Deux Quais sort du cadre. Le milieu du carrefour reste un grand enrobé nu. Les mâts à crosse sont minces et se remarquent peu ; les flèches de Magenta, à 35 m et plus de l'aire, ne se voient sur aucune capture.

**Reste** (`maubeuge.md`, « Restes ») : B978, B979.

**Pas vérifié** : la lecture en jeu de chacun des 41 noms (six vus) ; un mât devant un nom (`t553-commerces` ne couvre pas ce lieu) ; les hauteurs contre l'IGN après `fronts_par_immeuble`, hors les trois fronts de B966 (pas de BD TOPO dans cet arbre) ; les lampadaires à crosse la nuit (pas de lueur déclarée) ; nuit ; temps d'image ; iPhone ; suites de rendu ; vitest entier. La construction a tenté un téléchargement refusé (`dl.polyhaven.org`), comme à l'étape 2.

## T656, étape 5 : raccord à `maubeuge4`, métiers de quartier (27 déc., paquet v4)

Toujours **hors jeu**. Détail du raccord : `maubeuge4.md`, même titre.

- `voisin` : `loin-maubeuge4-*` (sol, volumes, mur, mur-dos) tirés du paquet de `maubeuge4` v3, `porte-maubeuge4` à 0,45 m au-delà de l'aire (à 0,95 m, quatre cases d'arrêt restaient sans dessin à 1,2 m). `fronts_net` : les fronts s'arrêtent 0,5 m après la porte à l'ouest (B1047 ; 7 m avant jusqu'à la v10), 1 m avant à l'est.
- **B980** : sept clefs passées aux métiers de quartier, relues contre `commerces.md` : `croisette` et `sylvestria` (supérette, épicerie) `epicerie` ; `lucioles` (caviste) `cave` ; `wombat` et `cadence` (pressings) `laverie` ; `siphon` (plombier) `outils` ; `faubourgs` (immobilier) `agence`.
- **B978** : posés, L'Atelier Renoncule (fleuriste, `fleurs`, s 110 côté pair), Orvia Emploi (s 185 côté impair), Intérim trois fois (s 203 impair, s 270 et 304 pair) et Intérim Technique (s 281 pair), métier `emploi`. Non posés : le second front d'Orvia Emploi, les cycles (aucune pièce), les agences des n° 55 et 76 (places prises ou hors du lieu).
- Milieu du carrefour et pans nus au loin : non repris (plafond d'appels de l'étape) ; vu sur une capture (1332 ; 2506 ; cap 50) : refuge de granit, poteaux, passants, pas de pan nu.
- **Mesuré** (`lieu.mjs`), v3 puis v4 : 1 607 848 puis 1 654 172 octets (1 234 706 téléchargés) ; 46 567 puis 46 222 triangles au pire ; 26 puis 31 appels ; 19,8 puis 20,1 Mio de textures ; 18 puis 19 matériaux dérivés, 0 écart. Toutes les règles passent.


## T655, étape 5 : raccord à `maubeuge2`, porte de `maubeuge4` en voiture (27 déc., paquet v5)

Toujours **hors jeu** (ouverture après `fayette`, `peletier`, `maubeuge1` et `maubeuge2`). Aucun outil commun touché. Essais : `client/test/t655-raccord.test.mjs` (6 cas) et `t655-portes-banc.mjs` (6 cas).

- **Fronts coupés aux mitoyens** (`fronts_net`, deux fiches) : à gauche 4,87 m après la porte, à droite 0,85 m avant (même immeuble lu dans les deux `rangees.json`). Avant, les deux lieux dessinaient les mêmes 72 m de façades (de 34 m avant la porte à 38 m après), une façade de fermeture de `maubeuge2` barrait la rue 34 à 37 m après la porte et une de `maubeuge3` 35 m avant : `ouverts` les retire ([50 ; 400] dans `maubeuge2`, [0 ; -35] ici), `fronts_net` seul ne suffit pas. Au premier jet, trou de 0,26 m à droite (chaque lieu coupe au pas de 0,25 m) : la limite de `maubeuge2` y est à -0,80.
- **Vue de retour** (`style.repli`, tirée de `maubeuge2` v6 sur 180 m, plus petit triangle gardé 1 000 pixels, textures de moitié) : `repli-sol` 69, `-volumes` 1 558, `-mur` 101, `-mur-dos` 202, `-feuilles` 52 triangles ; 5 appels. Sa zone commence 6 m après la porte : le front gauche de `maubeuge2` va jusqu'à 4,87 m. **Vue lointaine dans `maubeuge2`** (`style.voisin`, sur 200 m) : `loin-maubeuge3-sol` 39, `-volumes` 1 528, `-mur` 77, `-mur-dos` 27, `-feuilles` 43 triangles, `porte-maubeuge3` 312 ; 6 appels. La vue de `maubeuge3` vers `maubeuge4` et celle de `maubeuge2` vers `maubeuge1` sont inchangées (essai).
- **Sol** : il change de paquet 7 m après la porte ; la feuille reprise du voisin s'arrête à 26 m (B1015), au-delà le sol de la vue lointaine est d'une seule teinte (166 pour 154 à 175 dans ce lieu, lu de 27 à 30 m). Jusqu'à 25,5 m : écart de clarté entre les deux paquets de 8 au plus (essai).
- **Barrières** : de -7,8 à 7,9 m dans les deux paquets (murs à -8,2 et 8,1 m) ; aires de même largeur (7,1 m de demi-largeur), sans redan. `traits_entiers` allumé.
- **B1013, file avant la porte de `maubeuge4`** : le rang garé de droite du tronçon nord était à 2,8 m de sa bordure, au milieu de la chaussée (3,5 m libres entre les deux rangs) ; il est déplacé de 1,7 m contre elle : 6,7 m d'axe en axe au lieu de 5,3 (4,9 m libres pour des voitures de 1,8 m).

**Mesuré** (`lieu.mjs --neuf`, toutes les règles passent) : ce lieu, v4 puis v5 : 1 654 172 puis 1 667 336 octets ; 46 222 puis 46 450 triangles au pire ; 31 puis 36 appels (4 libres) ; 20,1 puis 20,2 Mio de textures. `maubeuge2`, v5 puis v6 : 1 535 360 puis 1 543 068 octets ; 40 695 puis 41 171 triangles ; 31 puis 37 appels (3 libres) ; 20,3 puis 20,4 Mio. ATTENTION de `--neuf` (seuils de 75 % d'un premier paquet) : appels et textures des deux, octets et triangles d'ici. Deux tours enfant, parent rendent les mêmes octets. Le texte du paquet de `maubeuge2` épelait par hasard un nom refusé par `docs.mjs` (rouge avec les sels 3, 7 et 12) ; il est vert avec le sel 3 et le bord sud de l'aire reculé de 4 cm (`aire`, -3,04 m au lieu de -3,0). Les sels et reculs intermédiaires n'ont pas été jugés (la boucle d'essai lisait mal le journal). `t655-portes` et `t654-portes` n'ont pas été rejoués depuis ce recul et ce dernier paquet (dernier passage vert : sel 3, aire à -3,0).

**En voiture** (`t655-portes-banc.mjs`, banc de `t550-conduite.mjs` ; téléchargement de 0,5 s et chantier de 75 images, des hypothèses), au milieu de la file (1,5 m à droite de l'axe à la porte de `maubeuge3` ; entre les deux rangs puis sous l'arche gauche à celle de `maubeuge4`), à 8 et 14 m/s, aller et retour : aucun choc, aucun frein de barrière, deux lieux chargés au plus, lieu d'arrivée ouvert avec plus d'une seconde de route. Relevé à l'avant-dernier tour (mêmes paquets à l'octet près du sel, mêmes trajets sauf le retour de `maubeuge4`) : `maubeuge2` vers `maubeuge3` ouvert quand la voiture est à 31 m (8 m/s) et 63 m (14 m/s), retour 38 et 75 m ; `maubeuge3` vers `maubeuge4` 44 et 59 m, retour 31 et 40 m. Le premier trajet de retour de `maubeuge4` serrait l'arche trop tôt : choc à 6,9 et 12 m/s contre un potelet, 106 m après la porte, où la chaussée se resserre à gauche (un feu et deux potelets à 2,9 m de l'axe) ; le trajet est corrigé, pas le lieu. Témoin : téléchargement de 20 s, voiture retenue sans choc.

**Vues lointaines de près** : `porte-voiture.mjs` mesure la distance de la voiture à la plus proche façade dessinée d'une vue lointaine de la porte (`facadeLointaine`), toutes les 0,1 s. L'essai tient : jamais deux lectures de suite à moins de 30 m, à 4, 8 et 14 m/s, aux deux portes. Mais à une lecture isolée, dans 5 trajets sur 9, une façade du lieu qui vient d'être bâti (son `repli-volumes`, ou `loin-…-volumes` du lieu qui revient) est notée visible à 3 à 10 m de la voiture ; à 14 m/s à l'aller, jamais sous 53 m. Non tranché : image vraiment dessinée, ou état entre deux appels du banc (B1017). Au jeu, à pied (une lecture par seconde environ) : au plus près 58 m à l'aller, 49 m au retour, plus aucune ensuite.

**À pied** (sonde au jeu, rendu logiciel, 844 × 390, flèche du haut tenue ; catalogue d'essai non commité : `maubeuge2` sans parent, `maubeuge3`, `maubeuge4`) : de 78 m avant la porte à 40 m après, puis retour de 78 m après à 34 m avant, `maubeuge2` d'abord refermé. `maubeuge3` ouvert quand la caméra est à 55 m, `maubeuge2` au retour à 44 m ; 16 vues, 44 à 76 appels, 66 811 à 120 440 triangles ; 0 erreur de page. Sur les planches : rue continue dans les deux sens, ni noir, ni façade en travers, ni barrière restée ; les devantures des deux lieux se suivent au mitoyen ; de face à 82 m la barrière fermée ne se distingue pas. Porte fermée de près, de face et de biais, des deux côtés : `lieu.mjs --vue` (36 à 42 appels), planche non regardée à l'écriture de ce texte.

**Pas vérifié** : le plus grand déplacement de la caméra par image (9,2 m entre deux lectures espacées d'une seconde environ : ne dit rien) ; les valeurs de la distance tenue (l'essai dit plus de 30 m) ; les essais neufs rouges sur les paquets d'avant (pendant la mise au point, les cas des fronts, de la façade en travers et de la file ont échoué tant que les fiches étaient incomplètes) ; les mitoyens de près ; la voiture au jeu ; nuit ; temps d'image ; iPhone ; suites de rendu et vitest entier non lancés.

**Reste** (`maubeuge.md`, « Restes ») : B1017, B1018.

## T652 : en jeu, façade de fermeture ôtée (27 déc., paquet v6)

La façade qui fermait le bord du cadre en travers de la rue (460 m dans le repère du lieu) se voyait et se traversait une fois le voisin ouvert : un point de plus dans `style.ouverts`. Reste identique. `peletier.md`, « étape 5 ».

## Dernière passe : poches du joueur, vues lointaines (T710, 28 déc., paquet v7)

- **Porte de `maubeuge4`** : la troisième boîte prend sa largeur (15,7 m au lieu de 14,2) et son axe ; `porte-maubeuge4` élargie à [-7,2 ; 8,5]. La façade de droite est à 0,1 m du bord, comme dans `maubeuge4`.
- **Carrefour Magenta** : pan coupé au coin sud-ouest, de (-13 ; 357) à (-7,1 ; 343) ; au nord-est, le bord suit celui de la troisième boîte au lieu de laisser un coin fermé de 4,5 m sur 13 m sur le trottoir, où l'on se plantait en suivant la rue tout droit. Cinq boîtes : les deux dernières de la liste (bande de droite, pan coupé) ne sont pas des étapes de la rue.
- **Vues lointaines** de `maubeuge4` v5 (rez-de-chaussée en pierre) et `maubeuge2` v7. 1 654 452 octets, 45 066 triangles au pire, 36 appels.

## T710, suites : rien n'accroche (28 déc., paquet v10)

Poteaux à 0,95 m ; rangées garées remises sur la chaussée (neuf voitures dépassaient de 0,24 à 0,28 m, une de 0,66), trois voitures ôtées en bout de rang (33 puis 30). 43 506 puis 43 047 triangles. Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Mobilier remis, fronts au mitoyen (B1050, B1047, 28 déc., paquet v11)

Revenus : le feu de (1272,2 ; 2420,1), six corbeilles, deux réverbères (9 feux, 13 corbeilles, 27 réverbères, comme avant T710). Ils tombaient à cause des chaînes de potelets posées 0,55 m au-delà de l'aire, où personne ne marche. Un arceau de plus (8). Restent ôtées : deux bornes, trois voitures en bout de rang. À l'ouest de la porte de `maubeuge4`, l'immeuble qui va jusqu'à 0,5 m après la porte est maintenant entier ici (`fronts_net`), et les six potelets de fermeture qu'il recouvre ont disparu. Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : plaque, « BUS », maisons distinctes (B950, B960, 29 déc., paquet v12)

- **N° 75, ManPro** : plaque de laiton lisse au bout du mur, comme au n° 45 de `maubeuge2` ; vue depuis la chaussée.
- **« BUS »** peint six fois dans le couloir ; `voisines_distinctes` "fronts" : plus deux maisons de même dessin qui se touchent. Non regardé : la nuit, iPhone, temps d'image.

## B1081 : le milieu du carrefour de Magenta (29 déc., paquet v13)

- **Sources** : orthophoto de l'IGN, plan de voirie et mobilier de la Ville, six photos de rue de 2025. Rien d'autre n'est posé.
- **Refuges** : bordure de granit clair et cœur d'enrobé, au lieu d'un pavage plein. **Peinture** : lignes d'arrêt nord et sud du terre-plein, axe pointillé du boulevard, lignes de rive, quatre traversées cyclables vertes, une flèche et un vélo.
- **Mobilier** : trois feux tricolores sur les refuges (un à sens interdit), panneau vitré nu, corbeille verte ; la colonne d'affichage passe à sa vraie place, (10,4 ; 353,4) du repère : l'ancienne était celle du panneau. Le poteau à disque bleu où la photo montre un feu est ôté.
- **Écart voulu** : le feu du terre-plein nord est à (-1,5 ; 374), au milieu du refuge, 1,5 m à l'est de sa vraie place : là, il arrêtait net une voiture qui file tout droit vers `maubeuge4` (`t652-portes`, `t655-portes`). La corbeille est à 0,88 m du mât : plus près, un corps s'y coinçait (`t710-suites`).
- **Ce qui reste nu l'est aussi sur les photos** : le milieu est un grand enrobé. Un seul arceau de plus sur deux (le second tombait sur une bordure) ; mobilier de la rive nord non repris.
- **Coût** (`lieu.mjs`) : 36 appels (inchangé), 45 379 puis 46 001 triangles, 19,8 Mio, paquet 1 635 068 puis 1 644 488 octets, 1 227 243 téléchargés. L'ancienne fiche passée au nouvel outil rend le paquet v12 à l'octet près.
- **Pas vérifié** : les feux ne changent pas de couleur ; nuit, temps d'image, iPhone.

## B1082 : arbres du boulevard de Magenta et rive nord (29 déc., paquet v14)

- **Cause** : les arbres s'arrêtaient à 40 m et le boulevard butait sur deux murs à 60 m à l'ouest et 48 m à l'est. Le relevé de la Ville est repris plus à l'est et n'est plus coupé.
- **Boulevard ouvert** : `style.fuites` de genre « nu » (`rue_loin.py`, deux fronts sans arbres ni sol) sur 120 m à l'ouest et 110 m à l'est ; trottoirs et chaussée prolongés à plat. Rien n'y est jouable.
- **Arbres** : `style.boulevard_loin` (`commun/boulevard_loin.py`), quatre rangs au relevé, chacun à sa place, son genre et sa hauteur : platanes, ormes, micocouliers, sophoras. Houppier entier à moins de 62 m du carrefour, trois cartes d'une face au-delà. Écrits du plus près au plus loin : les cartes proches cachent les suivantes au test de profondeur.
- **Rive nord** : trois feux, un carré « zone de rencontre » sur poteau brun, un mât à crosse à carré de stationnement et flèche blanche sans texte, un grand panneau vitré **sans affiche**, quatre potelets le long de la bordure, quatre arceaux (`commun/poteaux.py`, pièce `poteaux`). Un mât à crosse reste refusé (-12, rive nord), pris par un arbre.
- **Sources** : arbres et mobilier de la Ville, orthophoto et photos Panoramax de l'IGN (2025, oct. 2026). Les objets lus sur la seconde photo tombaient de 2 à 3 m dans la chaussée (erreur du GPS) : ramenés sur la bordure. Leur place vaut à 1,5 m près, celle du feu de (10,4 ; 389,3) à 3 m.
- **Écart voulu** : les fronts au-delà du cadre sont des façades types à la hauteur des voisines, pas les vrais immeubles.
- **Coût** (`lieu.mjs`) : 36 appels (inchangé), 46 001 puis 49 368 triangles au pire sur 60 000, paquet 1 644 488 puis 1 686 140 octets, 1 227 243 puis 1 258 519 téléchargés, images 19,8 Mio (inchangé). Houppiers : 630 puis 1 590 triangles, en un seul maillage. Feuilles à l'écran, calculées aux six vues du joueur (couche visible au test de profondeur, en écrans pleins) : 0,27 puis 0,21 au pire, vers l'ouest ; 0,09 puis 0,13 vers l'est.
- **Voisins** : `maubeuge4` rebâti (v11). `maubeuge2` non : son sol lointain ne bouge que de 15 texels, de 3 niveaux sur 255 au plus ; il reste en v12.
- **Essai** : `client/test/b1082.test.mjs`, rouge sur le paquet v13. **Pas vérifié** : nuit, temps d'image, iPhone.

## B1101 : le coin de la rue de Dunkerque (29 déc., paquet v15)

- **Cause, `maubeuge4` ouvert** : son cadre était fermé par deux façades dressées en travers de la rue de Dunkerque ; le retour de l'une perçait l'immeuble du coin (la bande claire et son aileron au-dessus du toit). Ôtées par `ouverts` de sa fiche (`maubeuge4.md`).
- **Cause, au repos** : les fronts du relevé s'arrêtaient à 30 m de l'aire et à y 427,7 : pignon brun nu, puis une fente de ciel. `style.portee` passe à 45 m et les boîtes `fronts_net` mènent les fronts au bout de la rue ; un `fonds` (x 47,7) ferme la fente. En deçà de y 300, ces boîtes tiennent les fronts des rues de côté où ils étaient (à 1,9 m près) : sans elles, deux maisons pareilles se touchaient en (38 ; 120) (`t710-maubeuge`).
- **Raccords** : deux `pans`, l'un sur la fente de 0,5 m au coin sud-est (31,7 ; 388,2), l'autre au bout du front nord (46,2 ; 437,3).
- **Bascule** : de (1332 ; 2508), chaque état relevé pendant l'ouverture montre la même rue ; avant, une façade entière y surgissait.
- **Reste** : au raccord du bout, le volume de `maubeuge4` dépasse le pan de 0,8 m, à 93 m (2 pixels sur 4 environ, calculés). Les deux lieux dessinent, à 8 cm l'un de l'autre, le même bout de façade en (-58 ; 417) : aucun scintillement vu (B1113).
- **Touffe détachée dans l'arbre, de (1336 ; 2507) cap 145** : elle vient du modèle commun (`Houppiers._houppier`, `tools/map/zones_royale_platanes.py`), qui pousse chaque touffe de 0,5 à 1,2 m au-delà du bout de la branche sans suivre l'échelle de l'arbre. Celui-ci, en (1316,3 ; 2517,4), est à 0,51. Rien n'est changé ici (B1112).
- **Coût** (`lieu.mjs`) : 36 appels (inchangé), 49 368 puis 49 671 triangles au pire, paquet 1 686 140 puis 1 693 824 octets, 1 258 519 puis 1 263 850 téléchargés, images 19,8 Mio (inchangé).
- **Voisins** : `maubeuge4` rebâti (v12). `maubeuge2` non : sa vue lointaine de ce lieu s'arrête à y 200.
- **Essai** : `client/test/b1101.test.mjs`, rouge sur v14 et v11. **Pas vérifié** : nuit, temps d'image, iPhone.

## T1022 : les retours sans commerce peint (B1151, 30 déc., paquet v16)

`rdc_sobre` "retours" : les fronts des rues de côté perdent leurs arcades et devantures peintes, comme à `fayette` (B961). 55 078 triangles au pire, 1 693 824 puis 1 747 400 octets. Essai : `b1151-retours.test.mjs`, rouge sur le paquet d'avant.
