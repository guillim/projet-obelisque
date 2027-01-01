# Rue de Maubeuge, de s 304 à 678 (lieu `maubeuge2`)

Quatrième des six lieux (`maubeuge.md`), de la porte de `maubeuge1` (884,3 ; 1919,6) à celle de `maubeuge3` (1095,3 ; 2220,7). Relevé : `../details-maubeuge-sud.md`.

## T1310, la saleté des façades (31 déc., v15)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 547 540 → 1 585 936 octets (1 184 491 téléchargés) ; mêmes 33 maillages, 40 130 triangles, 22 textures et 20,10 Mio que v14.
- **Pied de mur** : 748 triangles de mur au sol, tous éclaboussés.
- **Portes** : avec `maubeuge1`, 284 triangles de mur sont copiés ici et 608 d'ici sont dans sa vue lointaine. Luminosité lue dans l'atlas, copie / vrai mur, médiane : 1,05 et 0,93 avant, 1,00 et 1,00 après, aucun triangle à plus de 5 %. Avec `maubeuge3` (331 et 116 triangles) : 1,00 des deux côtés.
- **Où regarder** : côté droit en montant, au soleil : « Friperie solidaire », juste après la porte ; côté gauche, à l'ombre : « La Terrasse aux Pigeons », « Pâtisserie Hubert ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre v14) : porte de `maubeuge1` − 0,8 %, soleil − 0,3 %, ombre − 0,8 %. Mêmes appels (67, 67, 47).
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,95 au soleil, 0,98 à l'ombre.
- **Essai** : `t1270-salete.test.mjs` (pied, atlas, portes) et `t654-raccord.test.mjs`, rouges sur v14. `t654-vitrines` compte le poids de la saleté (38 396 octets) à part de celui des vitrines. Pas vu sur un vrai téléphone.

## T1296, copies de `maubeuge1` salie (31 déc., v14)

Le lieu restait propre. Seules ses copies de `maubeuge1` changent (`repli-volumes`, couleurs des saillies ; `repli-mur-dos`, trois points d'atlas), pour que les deux paquets dessinent la même teinte à la porte. 1 546 556 → 1 547 540 octets, mêmes 33 maillages, 40 130 triangles et 22 textures.

## T654, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `maubeuge1`, étape à part.

- Porte au bout réel de l'aire de `maubeuge1`, normale (0,476 ; 0,880) ; recouvrement de 3 m.
- `croisee`, repère au cap de la porte (61,6°) : deux boîtes, la seconde tournée de 11,6° à droite à partir de y 151 (axe mesuré sur les façades du relevé, 16 m).
- Hauteurs : `etages` immeuble par immeuble d'après la gouttière BD TOPO (`data.geopf.fr`, 27 déc., non commité), par crans de 3,1 m : écart de 1,6 m au plus visé, non comparé après construction. Deux immeubles impairs absents de la requête, pris au relevé.
- Chaussée : `style.profil` avec `axe` (rue en biais), couloir bus et vélo sans séparateur côté impair (tirets à 2,6 m), pictogrammes ; `grain_route` [0,08 ; 0,07]. Le profil ne couvre que la partie droite (y 8 à 161) : au-delà, les rives découpées par les baies ne tiennent pas 6 m d'un trait.
- Voitures garées à droite (côté pair), dans le sens du sud.
- `profil_rue.py` : ajout de `axe` et de la bordurette nulle ; paquet `fayette` rebâti, identique à l'octet.

**Mesuré** (`lieu.mjs maubeuge2 --neuf`, tout OK, aucun ATTENTION) : 1 041 588 octets (50 %), 777 878 téléchargés, 17 002 triangles au pire (28 %), 22 appels (55 %), 16,7 Mio de textures (70 %). Vues à la caméra du jeu : 27 à 62 appels, 44 000 à 96 000 triangles. Réservé à la vue lointaine de `maubeuge3` : 3 000 triangles, 11 appels (libres).

**Vu sur la planche** : rez-de-chaussée répétés (mêmes vitrines et arcades) ; un pignon beige nu vers le milieu ; vers la porte, le lointain manque (fragments flottants : `maubeuge1` n'est pas chargé ni raccordé) ; aucune ligne de couloir après le coude.

**Reste** : façades d'après photos et commerces, placette, square de Maubeuge, arbres comptés, marquages après le coude, bordures (6,1 m relevés entre elles contre 8 m avec la baie), raccord (`porte-maubeuge2` dans `maubeuge1`, vues lointaines, retrait de `horsJeu`).

**Pas vérifié** : hauteurs en jeu contre l'IGN, notables en jeu, carte, iPhone, temps d'image, suite de rendu.

## T654, étape 2 : volumes, lumière, sol (27 déc., paquet v2)

Toujours **hors jeu**. Champs : `fiche.md`, « Profil d'une rue à sens unique ». Base de comparaison : le paquet v1 rebâti tel quel dans cet arbre de travail (relevé retéléchargé) faisait 1 096 556 octets et 22 514 triangles au pire, et non les 1 041 588 et 17 002 notés plus haut : écart non expliqué, antérieur à cette étape.

- **Marquages après le coude (B953).** Le profil lisait la chaussée dans la colonne x = 0, qui entre dans les immeubles après y 161 : `suit_axe` la lit au droit de l'axe décalé. Rive gauche tenue de y 8 à 161 (-4,00 m), 172 à 204 (-3,74) et 206 à 361 (-3,84) ; 365 traits au lieu de 130. Le couloir de bus (3,0 m, tirets de 3 m) court jusqu'au bout, coupé aux passages (y 123, 174, 224, 311). La ligne de tirets au milieu de la file (`file` 1,8) est retirée : une file et un couloir, comme au relevé.
- **Baies (B953).** La Ville borde la chaussée à 2,4 m de l'axe côté pair sur la partie droite (6,0 m entre bordures) ; ses baies n'existent qu'après le coude, courtes. 11 baies de 1,7 m de fond (`profil.baies`, de 2,4 à 4,1 m de l'axe, 9,4 à 15,2 m de long) sont creusées entre les arbres du relevé (2,8 m de garde) et à 5,5 m des passages ; le trottoir pair garde 2,8 m. Une ligne de voitures par baie, dans le sens du sud : 13 voitures (27 en v1, dont le flanc était à 0,8 m de l'axe), 3 3 3 1 3 par cinquième. Un trait blanc par place, enrobé plus sombre et taché d'huile.
- **Hauteurs** contre la BD (109, 102, 104)(150, 143, 142) (gouttière, `data.geopf.fr`, non commité), façades à moins de 10,5 m de l'axe. En v1 : 32 fronts, écart moyen absolu 2,20 m, 14 au-delà de 1,6 m, pire +7,6 m (les rangées de la partie droite étaient coupées en maisons de 23 m toutes à 23,0 m ; `etages` n'y changeait rien). Avec `fronts_par_immeuble`, une ligne d'`etages` de plus (impair, y 144) et le point de l'immeuble de 8 niveaux du carrefour remis dans son emprise : 45 fronts, écart moyen 0,66 m, médiane +0,30, pire -1,0 et +1,5 m, aucun au-delà de 1,6 m. L'immeuble de 8 niveaux (29,8 m à l'IGN) est à 26,1 m, le plafond de `etages_max`.
- **Lumière.** Sans `fronts_par_immeuble`, seul l'immeuble que nomme une rangée portait son ombre au sol : la partie droite était au soleil par omission (B970). Soleil cuit à 30,5° ; un mur impair de 16,8 m ombre 17,8 m en travers (1,06 m par mètre de haut), plus que les 15,5 m de la rue : elle est maintenant à l'ombre sur toute sa largeur, comme l'était déjà la partie d'après le coude ; le carrefour reste au soleil. Mesuré sur la planche finale (rendu logiciel) : enrobé à l'ombre (70, 68, 67) partie droite, (68, 66, 67) après le coude ; trottoir à l'ombre (109, 102, 104) ; enrobé au soleil (103, 95, 92), mesuré en v1 sur la partie droite (la zone choisie au carrefour n'est pas au soleil) ; pierre au soleil (221, 202, 171), relevé (213, 201, 187) ; pierre à l'ombre (150, 143, 142), relevé (161, 148, 132). L'ombre du jeu est plus neutre que celle du relevé (bleu moins rouge : -8 contre -29 sur la pierre, -5 contre -24 sur le trottoir) : non corrigé, les photos sont sous ciel couvert à balance chaude. La partie droite lit plus grise et plus plate qu'en v1.
- **Toits, pignons.** Combles de zinc à lucarnes sur les rangées vues. Le grand pignon brun du carrefour Rochechouart (côté pair) a reçu ses pans de façade : `angles_arrondis`, la correction commune de B1010, prise à la fusion (7 396 octets, 383 triangles). Une arête brune mince reste en haut de l'angle du square de Maubeuge (vue 1030,6 ; 2141,3 ; cap -40).
- **Square de Maubeuge** (y 252 à 268, pair) : déjà pavé par le relevé, fermé par des barrières de ville et un passage piéton ; rien de changé (B971). La placette plantée du relevé (s 200 à 250) est dans `maubeuge1`. Panoramax et opendata.paris.fr non consultés à cette étape.

**Mesuré** (`lieu.mjs`, tout OK, aucun ATTENTION), v1 rebâti puis v2 : 1 096 556 puis 1 110 172 octets (+13 616 ; 828 976 téléchargés) ; 22 514 puis 23 716 triangles au pire (+1 202) ; 22 appels ; 16,7 Mio de textures ; 15 matériaux dérivés, 0 écart. Huit vues à la caméra du jeu, les mêmes avant et après : 38 à 58 appels devenus 31 à 49, 56 000 à 91 000 triangles devenus 50 000 à 74 000 (moins de voitures garées). La réserve de `maubeuge3` (3 000 triangles, 11 appels) reste libre. Après la fusion des outils communs et avant `angles_arrondis`, le paquet rebâti était identique en taille (1 102 776 octets).

**Essai** : `t654-profil.test.mjs` (tirets du couloir après le coude, voitures dans les baies, traits des places, fronts à la hauteur d'`etages`).

**Pas vérifié** : l'essai neuf n'a pas été montré rouge sur le paquet v1 ; l'ombre au pied des façades paires (les murs sont cuits sans les 2,5 m de comble) ; les traits des places de près ; nuit ; temps d'image ; iPhone. Aucun paquet voisin rebâti : les champs neufs sont sans effet sans eux, non vérifié à l'octet.

## T654, étape 3 : façades, commerces, square de Maubeuge (27 déc., paquet v3)

Toujours **hors jeu**. Relevé et état des noms : `commerces.md`, « Maubeuge sud ».

- **Noms** : les 25 noms propres du lieu restés sans marque cherchés sur le web (28 recherches, nom et métier seuls) : aucun commerce de ce nom, aucun remplacé ; voisins de nom notés dans `commerces.md`. Deux remplaçants essayés pour Le Fennec Gourmet avaient le même genre de voisin : nom gardé. Registre des marques non consulté.
- **48 devantures** à la place du relevé (`style.commerces`, `[[x, y], longueur, clef]`, le point sur le mur) : 40 lignes du tableau et 8 commerces vus sur photo ; 45 décrites dans la fiche (`style.boutiques`, clefs `m2-…`), deux clefs communes (`pharmacie`, `ferme2` pour le local sans nom). Pas posés : le n° 15 et le n° 30 (avant la porte, à `maubeuge1`), la plaque du n° 45, le n° 76 (dans les 3 m de `maubeuge3`), résidence et gymnase de s 395 (rez-de-chaussée de l'immeuble récent). Jean Caillou est sur le mur de la rue, à 3 m de son point, qui tombe sur le retour de la rue de côté.
- **Teintes** : celles vues sur photo (T713) pour 17 commerces (noir et rouge de Croisette Marché, noir à filet rouge de Parisette, bleu roi, marine, taupe, gris, bois de la pharmacie du 58, crème de l'hôtel) ; les autres choisies par métier ; la pharmacie du 46, vue blanche et bleue, garde le dessin commun blanc et vert. Sept stores (rouge, bleu roi, jaune, vert, turquoise, jaune orangé).
- **Devantures** : `boutiques.py`, 6 à 1,3 m de fond, 14 à 0,9 m, les autres à 0,62 m ; longueur d'après le nom (4,4 à 10,5 m), resserrée quand un immeuble en porte trois (3,7 m au moins). Métiers sans pièces de vitrine tenus par un voisin : fleuriste, épicerie et supermarché (`bazar`), motos et billards (`meubles`), serrurier et quincaillerie (`couteaux`), dentaire, assurances et intérim (`banque`) (B980). La porte de Pâtisserie Mirliflore est déportée (`porte` 0,14) : au milieu, une case d'arrêt n'avait rien de dessiné à 1,2 m (règle `marche-mur-invisible`).
- **Étages et rez-de-chaussée** : `variantes`, `rdc_sobre`, `voisines_distinctes`, `terrasses` 0 ; `recents` : l'immeuble de s 380 à 400, côté pair, en blanc et marine. 2 des 59 paires de maisons voisines gardent le même dessin (`rangees.json`) : `voisines_distinctes` est sans effet ici (paquet de même taille sans elle), les fronts étant déjà coupés par immeuble (B981).
- **Square de Maubeuge (B971)** : `impasse.py`. La barrière de ville devant l'impasse devient une chaîne pendante sur les potelets de la ville (`style.chaines`, 9 m au plus de part et d'autre du point, un seul solide) ; pièce `impasse` : 5 voitures en volumes simples le long des murs (hors de la flotte : personne n'y entre) et un pignon aveugle blanc de 20 m au fond. D'après la description du relevé (`details-maubeuge-sud.md`) : Panoramax non rouvert à cette étape. Au premier jet la chaîne remplaçait toute la fermeture du bord de l'aire (4 060 triangles) : elle est bornée à `demi-longueur` de part et d'autre de son point, le reste du bord se ferme comme avant.
- **À l'ombre** : aucun réglage de lumière touché. Bande du rez-de-chaussée à l'ombre, luminance moyenne et écart type sur la planche (rendu logiciel) : côté impair là où le relevé n'a pas de commerce (y 60), 56 et 46 en v2 (devantures sombres tirées au sort), 104 et 44 en v3 (pierre, croisées, porte) ; devant les commerces à l'ombre en v3, 93 à 95 et 54 à 58. La rue à l'ombre a plus de relief qu'en v2 devant les commerces ; elle est plus claire et de même contraste là où le relevé n'en a pas (côté impair, y 30 à 92).

**Mesuré** (`lieu.mjs`, tout OK), v2 puis v3 : 1 110 172 puis 1 525 492 octets (+415 320 ; 828 976 puis 1 139 216 téléchargés) ; 23 716 puis 42 117 triangles au pire (+18 401) ; 22 puis 26 appels ; 16,7 puis 20,0 Mio de textures ; 15 puis 18 matériaux dérivés, 0 écart. **Au-delà de la part allouée à l'étape** (380 000 octets, 13 000 triangles ; appels et textures tenus). Dans le paquet : 22 558 triangles sans rien de l'étape, 40 497 avec ; devantures 7 483 ; murs, doublures et pierre +6 764 ; mobilier +3 673 (dont 1 387 pour `variantes`, mesuré en l'ôtant). Limites du lieu tenues (73 % des octets, 70 % des triangles, 65 % des appels, 84 % des textures) ; la réserve de `maubeuge3` (3 000 triangles, 11 appels) reste libre. Huit vues à la caméra du jeu, les mêmes qu'en v2 : 31 à 54 appels devenus 36 à 59, 49 553 à 75 852 triangles devenus 66 828 à 93 542 ; vue de l'impasse : 64 appels, 82 817 triangles.

**Vu sur la planche** (15 vues, dont six à 4 et 8 m des devantures) : les noms se lisent à 8 m ; depuis la chaussée, un réverbère ou un tronc passe devant trois noms (Coiffure Boucle d'Ambre, Hôtel du Palmier Nain, Pâtisserie Mirliflore) ; les voitures de l'impasse sont des boîtes, lisibles à 15 m, pas de près ; les murs de l'impasse gardent arcades et devantures peintes ; le passage piéton reste peint devant la chaîne.

`style.sel` 3 : avec les sels 1 et 2, le texte du paquet épelait par hasard un nom refusé par `docs.mjs` (même dessin, autre texte ; taille relevée après).

**Essai** : `t654-commerces.test.mjs` (chaque commerce sur un mur, chaque ligne du relevé et chaque commerce vu sur photo posés sous leur nom du jeu, aucun vrai nom, voisins distincts, fond et nom de chaque devanture, chaîne, voitures et pignon de l'impasse) ; sur le paquet v2 et sa fiche, 6 des 7 cas échouent.

**Reste** : B980, B981 (`maubeuge.md`, « Restes ») ; raccord avec `maubeuge1` et retrait de `horsJeu` ; lettres peintes dans les baies et le couloir, places de deux-roues côté impair (B971) ; terrasses à claustras de s 505 à 550.

**Pas vérifié** : les 33 commerces hors des 15 vues (l'essai mesure leur fond et leur nom) ; un mât à moins de 1,5 m d'un nom (`t553-commerces` ne couvre pas ce lieu) ; les paquets voisins, non rebâtis (`brouillon.py` et `croisee.py` ne changent que pour `chaines` et la pièce `impasse`) ; nuit ; temps d'image ; iPhone ; suite de rendu et vitest entier non lancés.

## B980 : vitrines des métiers de quartier (27 déc., paquet v4)

Toujours **hors jeu**. Outil commun : `enseignes.md`, « Pièces toutes faites ».

- **Compté** dans `commerces.md` (La Fayette et Le Peletier, Maubeuge sud et nord, 206 lignes) : sans pièce, agences et bureaux (intérim 13, immobilier 11, assurance et mutuelle 4), supérettes, épiceries et primeurs 13, pressings et laverie 4, fleuristes 3, cavistes 3, puis serrurier, cordonnier, quincaillerie, plombiers, motos, cycles, animalerie, voyages, billards (un ou deux chacun).
- **Dessiné** (`pieces_vitrine.py`) : 21 objets, 3 fonds, 13 métiers : seaux de bouquets et plante verte, étal de cagettes, panier garni et conserves, tonneau et casier à bouteilles, machines à hublot et panier de linge, aquarium et arbre à chat, valises au globe et affiche de plage, moto de profil, panneau d'annonces (vues de couleur ou fiches), bureau d'accueil, grande clef, panneau d'outils, table de billard. Ni lettre ni marque.
- **`maubeuge2`** : 18 commerces changent de métier : fleuriste, deux supermarchés, primeur, motos, billards, quincaillerie, serrurier, chauffage (panneau d'outils au lieu de maillots de bain), trois intérims, deux assurances et deux immobilières (annonces et bureau), centre dentaire (bureau d'accueil, faute de mieux), cave à manger (un tonneau près du comptoir). Le Guidon Zélé et Jean Caillou ont la porte au bout (`porte` 0) : dans deux glaces de 1,2 et 1,8 m, la moto et le billard étaient réduits (au premier jet la vitrine des motos se lisait noire, non expliqué). Les 48 commerces sont gardés.
- **« à »** en bas de casse dans `enseignes_rue.py` (aucun nom de ce lieu ne s'en sert).
- **`voisines_distinctes`** : avec `fronts_par_immeuble` la clef compare bien les maisons d'un même front ; le « sans effet » de l'étape 3 venait de `rangees.json`, qui rend à chaque maison son dessin d'avant, et les 2 paires pareilles sur 59 sont l'immeuble récent, noté 0 (dessin 3 modulo 3). Ce qui manquait : d'un front au suivant. Valeur `"fronts"` (ce lieu seul) : 16 paires de bouts de fronts qui se touchent du même côté, dont une au même dessin, corrigée. `true` ne change rien : les autres paquets restent ce qu'ils sont.

**Mesuré** (`lieu.py`, `lieu.mjs --neuf`, tout OK), v3 rebâti ici (identique à l'octet au paquet commité) puis v4 : 1 525 492 puis 1 533 200 octets (+7 708 pour 60 000) ; 1 139 216 puis 1 144 979 téléchargés ; 40 497 puis 40 343 triangles dans le paquet (-154 pour +1 000), 41 963 au pire ; 26 appels ; textures 20,0 puis 20,3 Mo (feuille des commerces de 576 à 624 lignes ; +0,3 pour 0,7). `--neuf` avertit toujours pour les textures (85 %, 84 % en v3). `peletier` rebâti avec les outils changés : identique à l'octet au paquet commité (non commité).

**Vu sur la planche** (8 vues à 8 m avant et après, 9 à 6 m après) : fleuriste, supermarchés, primeur, moto, quincaillerie, agences se reconnaissent à 8 m ; le billard est petit (une tache verte à 8 m) ; la vitrine du fleuriste est peu garnie ; la serrurerie n'a pas été vue de face ; un tronc passe toujours devant Parapluie Pourpre Assurances. Entre les deux séries de vues le personnage du joueur n'est pas le même (+345 triangles partout) : les nombres de triangles des vues ne se comparent pas ; une vue passe de 37 à 38 appels, non expliqué (26 pour le lieu, inchangé).

**Essai** : `t654-vitrines.test.mjs` (métiers neufs et pièces nommées, métier du relevé en vitrine, maisons voisines, « à », version et part d'octets) ; sur la fiche, le paquet et les outils d'avant, les 5 cas échouent.

**Pas vérifié** : laverie, animalerie, voyages et primeur à fond clair en jeu (aucun commerce ici ; vus sur la planche des pièces seulement) ; côté soleil de près ; nuit ; temps d'image ; iPhone ; suite de rendu et vitest entier non lancés.

## T654, étape 5 : raccord à `maubeuge1` (27 déc., paquet v5)

Toujours **hors jeu** (ouverture après `fayette`, `peletier` et `maubeuge1`). Essais : `client/test/t654-raccord.test.mjs` (5 cas, tous rouges sur les paquets d'avant) et `t654-portes.test.mjs` (voiture, plus bas).

- **Coupe des fronts aux mitoyens** (`fronts_net`, dans les deux fiches) : côté impair 2,69 m avant la porte, côté pair 4,42 m avant. Avant, les deux lieux dessinaient les mêmes 54 m de façades, une façade de fermeture de `maubeuge1` barrait la rue 19 m après la porte et une de `maubeuge2` 35 m avant (`ouverts`). Au premier jet il restait un trou de 0,5 m côté pair (chaque lieu coupe au pas de 0,25 m de son côté) : la limite de `maubeuge2` y est à -4,68.
- **Vue de retour** (`style.repli`, `voisin.py`) : `repli-sol`, `-volumes`, `-mur`, `-mur-dos`, `-feuilles`, tirés du paquet de `maubeuge1` sur 180 m (la rue est droite : à 130 m elle finissait dans le ciel), plus petit triangle gardé 1 000 pixels ; 1 468 triangles, 5 appels. Le sol change de paquet 7 m après la porte ; la feuille de sol reprise s'arrête 26 m avant la porte (56 × 112 texels ; reprise jusqu'à 45 m elle en couvrait 100 × 1 112, presque toute la longueur de celle du voisin : B1015), plus loin le sol de la vue est d'une seule teinte. **Allégée après les vues** pour tenir la part d'octets de l'essai de B980 (`t654-vitrines`, 60 000 de plus que la v3, dépassée de 10 972 au premier jet) : la vue de retour regardée (porte fermée, lieu seul) était celle d'avant, sur 200 m, 2 304 triangles, sol repris sur 45 m ; celle qui est livrée n'a pas été regardée.
- **Barrière** : `porte`, 3,45 m avant la porte, de -8,2 à 7,3 m (les murs sont à -8,4 et 7,5 m).
- `traits_entiers` : les essais du profil lisent toujours un trait par quatre sommets.
- **Aires** : `maubeuge1` finit de -7,1 à 7,1 m de l'axe, `maubeuge2` commence de -8,0 à 6,2 m : un redan de 0,9 m de chaque côté arrête qui longe le mur (B1016). Non changé : le redan passerait à la jonction des boîtes de `maubeuge1`.

**Mesuré** (`lieu.mjs maubeuge2 --neuf`, tout OK), v4 puis v5 : 1 533 200 puis 1 535 360 octets (73 % ; 1 146 529 téléchargés) ; 41 963 puis 40 695 triangles au pire (68 % ; les fronts d'avant la porte sont à `maubeuge1`) ; 26 puis 31 appels (78 %) ; 20,3 puis 20,3 Mio de textures. 2 ATTENTION (seuils de 75 % d'un premier paquet). Deux tours enfant, parent, `peletier` de suite identiques à l'octet. **Réserve de `maubeuge3`** : 9 appels libres pour 11 réservés (cette vue lointaine en a coûté 6 dans `maubeuge1`), 19 305 triangles.

**En voiture** (`t654-portes.test.mjs`, banc de `t550-conduite.mjs` : vrai moteur des zones, vrais paquets, vrai `stepCar` ; téléchargement de 0,5 s, chantier de 75 images à 30 par seconde, des hypothèses) : aux deux portes, à 8 et 14 m/s, aller et retour, aucun choc, aucun frein de barrière, deux lieux chargés au plus, vitesse la plus basse près de la porte 7,9 et 13,9 m/s. Lieu d'arrivée ouvert quand la voiture est encore à : `peletier` vers `maubeuge1` 35 m (8 m/s) et 39 m (14 m/s), retour 30 et 29 m ; `maubeuge1` vers `maubeuge2` 38 et 75 m, retour 35 et 69 m. Le retour part à plus de 150 m de la porte, le lieu d'avant fermé. Témoin : avec un téléchargement de 20 s la voiture est retenue, sans choc. Sur les paquets d'avant, les deux cas de `maubeuge1` / `maubeuge2` échouent (choc contre la fermeture) ; ceux de `peletier` / `maubeuge1` passaient déjà (B982).

**À pied** (rendu logiciel, 844 × 390, flèche du haut, les quatre lieux ouverts dans la sonde seulement) : de 90 m avant la porte à 40 m après, vue de biais, puis retour jusqu'à la porte : 10 vues, 50 à 74 appels, 69 129 à 117 169 triangles ; `maubeuge2` en chantier quand la caméra est à 57 m, ouvert à 38 m ; aucune image noire (au plus 5,5 % de pixels sous 12 de clarté, des devantures sombres) ; sur la planche la rue est continue dans les deux sens, sans barrière ni façade en travers. Porte fermée (chaque lieu ouvert seul par `lieu.mjs --vue`) : la barrière rouge et blanche d'un mur à l'autre, la rue du voisin derrière, de face et de biais, des deux côtés.

**Pas vérifié** : les erreurs de page de la sonde à pied (elle a été coupée par son délai avant sa dernière vue, le retour à 24 m avant la porte, et avant d'écrire son compte) ; le plus grand déplacement de la caméra entre deux images ; les mitoyens vus de près (planches de 400 pixels par vue) ; la voiture au jeu (l'essai roule sans écran) ; nuit ; temps d'image ; iPhone ; suite de rendu et vitest entier non lancés.


## T655, étape 5 : raccord à `maubeuge3` (27 déc., paquet v6)

Toujours **hors jeu**. Détail, mesures, voiture et vues : `maubeuge3.md`, même titre.

- `voisin` : `loin-maubeuge3-*` (sol, volumes, mur, mur-dos, feuilles) tirés du paquet de `maubeuge3` v5 sur 200 m, `porte-maubeuge3` 0,3 m au-delà de l'aire ; 6 appels, 37 sur 40.
- `fronts_net` : quatre boîtes (la rue tourne de 11,6 degrés dans le repère) ; les fronts s'arrêtent 4,87 m après la porte à gauche, 0,80 m avant à droite. `ouverts` [50 ; 400] : plus de façade de fermeture 34 à 37 m après la porte.
- Les 48 commerces restent ici (le dernier, Intérim, finit 4,0 m après la porte, avant le mitoyen).
- **Mesuré**, v5 puis v6 : 1 535 360 puis 1 543 068 octets (part de B980 tenue : `t654-vitrines`) ; 40 695 puis 41 171 triangles au pire ; 31 puis 37 appels ; 20,3 puis 20,4 Mio de textures. Aire : bord sud à -3,04 m (`maubeuge3.md`).

## Dernière passe : poches du joueur, vues lointaines (T710, 28 déc., paquet v7)

- **Porte de `maubeuge1`** : la première boîte tourne de 0,33 degré et finit en face de la sienne ; elle était 0,9 m trop à gauche, d'où un redan de chaque côté. Les murs sont maintenant à 1,3 m à gauche et 0,3 m à droite tout du long (0,45 à 1,22 et 1,17 à 0,56 avant).
- **Porte de `maubeuge3`** : 1,7 cm de décalage rattrapé (0,01 degré).
- **Vues lointaines** de `maubeuge1` v7 et `maubeuge3` v7. 1 525 404 octets, 37 appels.

## T710, suites : rien n'accroche (28 déc., paquet v10)

Redan de (950 ; 2057) corrigé ; poteaux à 0,95 m ; six voitures à 0,10 m sur la bordure remises (13 avant et après). 37 413 puis 37 328 triangles. Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Mobilier remis (B1050, 28 déc., paquet v11)

Une corbeille revenue à sa place (9, comme avant T710) ; un arceau de plus (16), d'où `style.arceaux` à 13 : au plafond de 12, un arceau gagné en tête de liste faisait tomber le dernier groupe de quatre. Restent ôtées : trois bornes. Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : plaque, notables regardés, « BUS » (B1012, B950, 29 déc., paquet v12)

- **N° 45, Publi Provence** : plaque de laiton de 50 × 36 cm entre 1,42 et 1,78 m, interphone dessous, à droite de la porte ; lisse, le nom ne s'écrit pas (pièce `plaques`, `fiche.md`). Vue à la caméra du jeu depuis la chaussée, à 6 et 9 m.
- **Notables regardés en jeu** (quatre vues) : la bibliothèque Valeyre, le conservatoire et l'hôtel (devanture « Hôtel de Paris ») sont des immeubles courants ; la Cité Napoléon ne se voit pas de la rue. Aucun ne demande de modèle (`notables.json`).
- **« BUS »** peint deux fois dans le couloir (`profil.mot_bus`), dans le sens où l'on y roule.
- `voisines_distinctes` y était déjà. Pas vérifié : iPhone, temps d'image.

## T1022 : les retours sans commerce peint (B1151, 30 déc., paquet v13)

`rdc_sobre` "retours" : les fronts des rues de côté perdent leurs arcades et devantures peintes, comme à `fayette` (B961). 41 690 triangles au pire, 1 519 820 puis 1 546 556 octets. Essai : `b1151-retours.test.mjs`, rouge sur le paquet d'avant.
