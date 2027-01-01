# Début de la rue de Maubeuge (lieu `maubeuge1`)

Troisième des six lieux (`maubeuge.md`) : fin de la rue Le Peletier, carrefour de Châteaudun, puis la rue de Maubeuge jusqu'à la porte de `maubeuge2` (882,7 ; 1917). Relevé : `../details-maubeuge-sud.md`.

## T1310, la vue de `maubeuge2` salie (31 déc., v17)

Rebâti sur v16 (T1301, 34 intérieurs). Seule la vue lointaine de `maubeuge2` change : 1 924 444 → 1 928 288 octets (1 440 568 téléchargés), mêmes 34 maillages, 55 260 triangles et 24 textures. À la porte, le même mur a la même teinte dans les deux paquets : `maubeuge2.md`.

## T1296, la saleté des façades (31 déc., v15)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 881 240 → 1 923 120 octets (1 436 383 téléchargés) ; mêmes 34 maillages, 55 808 triangles et 24 textures que v14. Atlas `facade` sali.
- **Pied de mur** : Même correction de `croisee.py` que `peletier`.
- **Portes** : aucun triangle commun avec `peletier` ni avec `maubeuge2` de couleur de sommet différente. Mais `maubeuge2`, encore propre, lisait un atlas propre : les murs dessinés des deux côtés n'avaient pas la même teinte à cette porte (0,93 et 1,05 fois celle du vrai mur en médiane). Réglé par T1310.
- **Où regarder** : côté droit en montant, au soleil : « Primeur Éthique », « Pressing », « La Petite Découverte » ; côté gauche, à l'ombre : « C4V », « Repaire Phone ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version d'avant) : porte de `peletier` + 0,4 %, soleil + 0,7 %, ombre + 0,4 %. Appels 82, 68 et 82, à un près (passants).
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,89 au soleil, 0,94 à l'ombre.
- **Essai** : `t1270-salete.test.mjs` (pied, portes), rouge sur la version d'avant. Pas vu sur un vrai téléphone.

## T653, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `peletier`, étape à part.

- Porte à la fin réelle de l'aire de `peletier` : (741,34 ; 1598,44), normale (-0,172 ; 0,985) ; `maubeuge.md` corrigé (la porte prévue était 1,4 m à côté).
- `croisee`, repère tourné sur Maubeuge (cap 61,6°) : feuille de sol droite ; trois boîtes, celle du Peletier à 38,3°, la rue resserrée après s 215 (les façades avancent à droite).
- Ouvert aux voitures, `proto` 9, `sansPlace` 0, rue plate, 25 voitures garées à droite (est) sur quatre lignes hors carrefours, dans le sens du sud.
- Hauteurs : niveaux du relevé ; les gouttières IGN ne sont pas reportées une à une.
- Chaussée : `grain_route` [0,1 ; 0,09], pas de grandes taches sur les vues regardées.
- Notre-Dame-de-Lorette : `eglise_loin`, refaite en B1080 (`peletier.md`) : même dessin et même pierre que dans `peletier`.
- Deux rangs de potelets ferment les coins du carrefour. Mosaïque : non reproduite.

**Mesuré** (`lieu.mjs maubeuge1 --neuf`, tout OK, aucun ATTENTION) : 1 199 404 octets (57 %), 895 552 téléchargés, 32 282 triangles au pire (54 %), 23 appels (58 %), 16,5 Mio de textures (69 %). Vues : 25 à 90 appels, 50 000 à 154 000 triangles. Réservé à la vue lointaine de `maubeuge2` : 3 000 triangles, 11 appels (libres).

**Reste** : façades d'après photos et commerces, immeuble inscrit (`notables.json`), arbres comptés, couloir bus et marquages, placette, raccord (`porte-maubeuge1` dans `peletier`, vues lointaines, retrait de `horsJeu`).

**Pas vérifié** : église vue en jeu, hauteurs contre l'IGN, carte, iPhone, temps d'image, suite de rendu.

## T653, étape 2 : volumes, lumière, sol (27 déc., paquet v2)

Toujours **hors jeu**. Essai : `client/test/t653-etape2.test.mjs` (4 cas, tous rouges sur la v1).

- **Hauteurs.** `etages` pour 56 immeubles d'après la gouttière de la BD TOPO (`data.geopf.fr`, `BDTOPO_V3:batiment`, 688 emprises, non commité), par crans de 3,1 m, et `fronts_par_immeuble` (sans lui un front long gardait une seule hauteur : 9 tranches sur 25 restaient à plus de 1,6 m). Sur les 25 tranches du relevé de s 32 à 304 : écart moyen 0,70 m, au plus 1,50 m. En v1 : 3,44 m en moyenne, 8,30 m au plus, 23 tranches au-delà de 1,6 m (niveaux d'OpenStreetMap, 7 presque partout, soit 23 m).
- **Angles.** `portee` 35 → 47 m : 65 rangées au lieu de 56. Le pan brun vu du carrefour de Châteaudun était le mur d'un immeuble d'une rue de côté, à 45 m de l'aire, sans façade : il en a une. Arêtes d'immeubles vues de l'aire sans rangée (calcul sur le relevé, script hors dépôt) : 61 → 48 ; restent celles d'au-delà de la porte de `maubeuge2` et de derrière celle de `peletier` (raccord), celles à l'est du `cadre` (x > 20) et celles à plus de 47 m.
- **Chaussée.** `grain_route` [0,08 ; 0,07]. `style.profil` avec `x` -26,6 (neuf : la rue ne passe pas à l'origine du repère) : couloir bus et vélo sans séparateur côté impair, 2,6 m comme `maubeuge2`, tirets de 3 m, pictogrammes, de y 62 à 346 ; une seule file ; chaussée du plan de 6,0 à 6,5 m (relevé : 6 m). Usure du profil (reprises, film gras). Non faits : « BUS » peint, zigzag de l'arrêt (le profil ne le pose qu'à droite), croix de livraison.
- **Placette** (place José Rizal, y 256 à 294, côté impair) : rendue au trottoir (`trottoirs_aussi`), dalles (`calepins`), trois bancs, un mât ; ses 11 arbres viennent du relevé. Sol surélevé à marches : non fait (lieu plat, pas de terrasse où monter).
- **Notre-Dame-de-Lorette.** Calcul de visibilité (emprises et gouttières BD TOPO plus 3,5 m de comble, yeux à 1,6 m, un point tous les 2 m sur trois files ; sol plat puis pente réelle : même résultat) : la tour se voit de s 108 à 134 et le haut du chevet de s 104 à 132, par la rue Lamartine ; le portique de nulle part dans la rue. Photos Panoramax (Licence ouverte, 17 juil. 2024, non commitées) : à s 122 la tour est à 1,5° de la direction calculée, au-dessus des toits ; mesurée dessus : 8,8 m de large, sommet à 31 m du sol de l'église (à 174 m), une baie cintrée par face, pierre claire au soleil. Le relevé disait « s 70 à 110 » et « brun sombre » (contre-jour) : corrigé. `eglise_loin` `chevet` refait à ces cotes (tour de 9 m, 31,2 m ; v1 : 12 m, 37 m, brune). Dans le jeu (même calcul sur les rangées du paquet) : vue de s 116 à 134 ; la v1 la montrait aussi de s 22 à 28, par un trou. Sur les vues : reconnue à s 120, au bout de la rue Lamartine, et de biais au-dessus des toits.
- **Teintes** (planche réduite, rendu logiciel) : chaussée (78, 70, 71), bleu moins rouge -7 (relevé -12, ciel couvert) ; trottoir au soleil (136, 129, 128), à l'ombre (75, 72, 77), soit 0,55 du soleil et bleu moins rouge +2 : ombre neutre, pas bleu marine. Le relevé (ciel couvert) donne la pierre à l'ombre à 0,74 de la pierre claire et plus chaude : pas comparable à un plein soleil. Rien changé.

**Mesuré** (`lieu.mjs maubeuge1 --neuf`, tout OK, aucun ATTENTION) : 1 238 416 octets (+35 548 ; 922 104 téléchargés), 34 791 triangles au pire (+2 509, soit **509 de plus que les 2 000 accordés à l'étape** : `fronts_par_immeuble` en coûte environ 1 460, la portée environ 800), 23 appels, 16,5 Mio, aucun programme de plus. Vues à la caméra du jeu : 30 à 58 appels, 57 000 à 93 000 triangles ; 110 et 239 000 vers la place. Réserve de `maubeuge2` (3 000 triangles, 11 appels) libre.

**Reste** : façades et commerces, notables, vie, raccord ; sous la tour, un pan clair au bout de la rue Lamartine (rangées trop loin) ; sol surélevé de la placette ; marquages cités plus haut.

**Pas vérifié** : ombres portées sur l'enrobé (non séparées du reste à la mesure), teintes sur image pleine taille, tour vue de près, pictogrammes de près, iPhone, temps d'image, suite de rendu.

## T653, étape 3 : façades et commerces (27 déc., paquet v3)

Toujours **hors jeu**. Relevé et état des noms : `commerces.md`, « Maubeuge sud ». Essai : `client/test/t653-commerces.test.mjs` (6 cas, tous rouges sur la v2).

- **Noms** : les 32 noms propres du lieu restés sans marque cherchés sur le web (40 recherches, nom et métier seuls) : aucun commerce de ce nom relevé. Un remplacé : La Feuille Somnolente (une boutique du même métier porte à Paris un nom bâti de même) devient L'Herbier Somnolent, cherché à son tour. Registre des marques non consulté.
- **47 devantures** à la place du relevé (`style.boutiques`, `[[x, y], longueur, clef]`, le point sur le mur, chacune dans une seule maison) : les 45 lignes du tableau dans l'aire, plus Le Rocher Princier et Serrurier (tableau de `peletier`, pan sud du carrefour). 46 décrites dans la fiche, la pharmacie sur la clef commune. Le point du relevé est dans l'immeuble, jusqu'à 8,4 m derrière la façade : l'essai demande 10 m au plus. Le n° 5 (Le Coude de Cuivre, Le Parterre d'Églantine) est posé sur le front de la rue, le n° 10 (Lorgnon & Compagnie, Serrurerie) sur la rue de côté, où le relevé le met.
- **Pas posés** : le kiosque (édicule), la pharmacie du n° 7 (doublon probable du relevé), Optique Belle-Mirette et Cuisine de Quartier (côté Châteaudun : 1 270 triangles et 21 996 octets à eux deux, mesurés), les commerces d'après la porte de `maubeuge2`.
- **Teintes** : celles vues sur photos pour le café (bandeau vert amande, menuiserie noire), la supérette (blanc, lettres vertes), les instituts noirs, le bar à store rouge, le beige, l'orange de l'agence de voyages, l'animalerie et la téléphonie noires ; les autres choisies par métier.
- **Devantures** : celles de `boutiques.py`, 11 à 0,9 m de fond, les autres à 0,62 m, aucune à 1,3 m (budget) ; bandeau et cadres en relief ; `terrasses` 0 (la terrasse tirée au sort au coin du carrefour disparaît). Le Zinc à Rayures en capitales (« à » absent d'`enseignes_rue.py`) ; « û » ajouté à ses accents (aucune enseigne déjà bâtie ne pouvait l'employer : la construction s'arrêtait). Pas de métier fleuriste, laverie, primeur, caviste, animalerie ni voyages dans `pieces_vitrine.py` : vitrines de savon, rideaux, thé, berceau et cadres.
- **Store côté soleil** : le café et la brasserie d'angle avaient leur nom sur le lambrequin d'un store ; à 8 m, la banne ne montrait qu'un bord sombre, nom illisible. Nom remis sur le bandeau, à la teinte du store ; seul le bar du côté à l'ombre garde son store rouge (lu sur la capture).
- **Deux voisines jamais pareilles** : `voisines_distinctes` ; deux commerces qui se touchent n'ont ni la même clef ni le même métier sous le même bois (essai).
- **Rez-de-chaussée** : `rdc_sobre` (croisées, baies de bureaux, portes) là où le relevé n'a pas de commerce ; il rend 214 triangles (essai de construction).
- **Pas allumés, faute de budget** (mesuré par constructions d'essai, mêmes commerces) : `variantes`, 1 748 triangles et 19 444 octets, pour des hauts qui sortent du cadre à la caméra du jeu le long des façades ; `angles_arrondis`, trois pans de 1,9 à 5,0 m, 100 triangles mais un appel de plus (l'ombre sur un pan, 4 triangles). Avec les deux et les 49 commerces : 46 695 triangles au pire, 1 589 852 octets, 28 appels, au-delà du budget de l'étape (9 000 triangles, 330 000 octets, 4 appels).
- **B958** : rien de changé (pan clair au bout de la rue Lamartine, arêtes au-delà de 47 m).

**Mesuré** (`lieu.mjs maubeuge1 --neuf`), v2 puis v3 : 1 238 416 puis 1 551 148 octets (+312 732 ; 1 158 148 téléchargés) ; 34 791 puis 43 513 triangles au pire (+8 722) ; 23 puis 27 appels ; 16,5 puis 20,0 Mio de textures ; 19 matériaux dérivés, 0 écart. Un ATTENTION : textures à 83 % (seuil de 75 % d'un premier paquet). Dix vues à la caméra du jeu à 4 et 8 m des façades, les mêmes avant et après : 31 à 58 appels devenus 36 à 61, 56 476 à 98 365 triangles devenus 65 355 à 106 662 (les passants changent d'une prise à l'autre). Deux constructions de suite identiques à l'octet. Réserve de `maubeuge2` (3 000 triangles, 11 appels) libre : restent 16 487 triangles et 13 appels.

**Reste** : `variantes`, `angles_arrondis` et les deux commerces du côté Châteaudun (B974) ; glyphes et métiers manquants, store côté soleil (B975) ; B958 ; notables, vie, raccord.

**Pas vérifié** : lecture des noms autrement que sur des vignettes de 592 pixels : 28 noms sur 47 sont sur les vues, 16 lus entiers, 12 coupés par le cadre, un tronc, un mât ou un feu du trottoir ; les 19 autres (Croisette Ville, Le Coude de Cuivre, Le Parterre d'Églantine, la laverie, Le Tonnelet Volant, Lorgnon & Compagnie, Serrurerie, La Jatte Ébréchée, Hôtel Ficelle, La Lanterne de Samarcande, Le Marque-Page Égaré, La Valise Bouclée, Accordez vos Goûts, Le Tympan Gai, Époque 22, Porche & Tilleul, Le Panier Moussu, Logis Girouette, Opticien) ne sont sur aucune vue, l'essai mesure leur fond et leur nom ; un mât à moins de 1,5 m d'un nom (`t553-commerces` ne couvre pas ce lieu) ; le store rouge du bar vu de face au soleil ; nuit ; temps d'image ; iPhone ; suite de rendu.

## T653, étape 5 : raccord à `peletier` (27 déc., paquet v4)

Toujours **hors jeu** (ouverture après `fayette` et `peletier`). Essai : `client/test/t653-raccord.test.mjs` (7 cas ; **non montré rouge** sur les paquets d'avant : ils n'ont ni `repli-*`, ni `loin-maubeuge1-*`, ni `porte-maubeuge1`, que l'essai lit, mais il n'y a pas été exécuté).

- **Coupe des fronts aux mitoyens** (`fronts_net`, repère du lieu) : côté pair à 1,87 m avant la porte, côté impair à 0,42 m après. Avant, les deux lieux dessinaient les mêmes 60 m de façades, et une façade de fermeture barrait la rue Le Peletier 31 m avant la porte (`ouverts`).
- **Vue de retour** (`style.repli`, `voisin.py`) : `repli-sol`, `-volumes`, `-mur`, `-mur-dos`, tirés du paquet de `peletier` ; le sol change de paquet 7 m après la porte ; feuille de sol reprise sur 22 × 47 m (elle pesait 1,2 Mo sur 44 × 77 m).
- **Carrefour de Châteaudun et place Kossuth (B951)** : ils étaient dans le cadre de ce lieu ; c'est `peletier` qui ne les montrait pas. Les quatre commerces de `peletier` passés la porte (Le Calque Pressé, Cases en Cascade, La Croque Rieuse, Les Besicles d'Oscar) suivent leur mur ici ; Cuisine de Quartier et Optique Belle-Mirette posés sur le mur sud de la rue de Châteaudun (B974) : 53 devantures.
- `variantes` et `angles_arrondis` allumés (B974). B980 : 17 clefs changent de métier (les 16 de la liste, relues contre `commerces.md` après application, plus `serrurier`), Le Zinc à Rayures en bas de casse.
- **Notre-Dame-de-Lorette** : pierre (204, 182, 154) et zinc du relevé, comme dans `peletier`.
- `style.traits_entiers` (`fiche.md`) : la coupe du sol à la porte ne retaille que les pièces qu'elle traverse.

**Mesuré** (`lieu.mjs maubeuge1 --neuf`, tout OK), v3 puis v4 : 1 551 148 puis 1 744 636 octets (83 % ; 1 303 160 téléchargés) ; 43 513 puis 46 197 triangles au pire (77 %) ; 27 puis 32 appels (80 %) ; 20,0 puis 21,6 Mio de textures (90 %). Quatre ATTENTION (seuils de 75 % d'un premier paquet). Deux tours enfant puis parent identiques à l'octet. **Réserve de `maubeuge2`** : 13 803 triangles libres (3 000 demandés), mais **8 appels libres pour 11 réservés** ; la même vue lointaine, dans `peletier`, a coûté 6 appels (B983).

**En jeu** (rendu logiciel, 844 × 390, flèches du clavier, les deux lieux ouverts seulement dans la sonde, paquets d'avant B980) : de 105 m avant la porte à 43 m après, puis retour jusqu'à 61 m avant : 20 vues, 45 à 83 appels, 64 000 à 157 000 triangles, aucune erreur de page, aucune image noire ; `maubeuge1` en charge à 56 m, ouvert à 42 m ; plus grand déplacement de la caméra entre deux images : 1,00 m sur 146 et 132 images (0,7 m en moyenne : images longues du rendu logiciel).

**Reste** : B982, B983 ; B958 non touché (`portee` gardée à 47 m).

**Pas vérifié** : la porte en voiture à 8 et 14 m/s (la sonde a échoué deux fois, B982) ; la barrière vue de près, fermée ; la vue de retour sans le parent chargé (elle ne se voit que pendant un chargement) ; les planches « avant » n'ont pas été regardées ; les vues lointaines n'ont pas de devantures (`au_loin` les écarte) ; ombres au sol à la porte (B970) vues sur vignettes seulement ; nuit ; temps d'image ; iPhone ; suite de rendu ; vitest entier.

## T654, étape 5 : raccord à `maubeuge2` (27 déc., paquet v5)

Toujours **hors jeu**. Détail, essais et vues : `maubeuge2.md`, même titre.

- `style.voisin` : `loin-maubeuge2-sol`, `-volumes`, `-mur`, `-mur-dos`, `-feuilles` tirés du paquet de `maubeuge2` sur 200 m (2 476 triangles), et la barrière `porte-maubeuge2` 0,3 m après la porte. `fronts_net` coupe aussi les fronts aux mitoyens de cette porte ; la façade de fermeture, 19 m après, est ôtée (`ouverts`).
- **Sol percé (`voisin.py`, `percer`)** : avec `traits_entiers`, une grande pièce du sol sans sommet dans la bande de 13 m n'était pas retaillée : le sol du lieu restait sous celui tiré du voisin, au même niveau, de 7 à 19,5 m après la porte (deux sols, clarté 169 contre 145). La boîte de chaque triangle compte maintenant. `peletier` rebâti : 16 octets de plus.
- **B983** : la vue lointaine coûte 6 appels (5 lots et la barrière) : 38 sur 40. `mur` et `mur-dos` ne se regroupent pas : même base et mêmes textures, mais une teinte de matériau différente, et le matériau des murs n'a pas de couleur de sommet.

**Mesuré** (`lieu.mjs maubeuge1 --neuf`, tout OK), v4 puis v5 : 1 744 636 puis 1 785 544 octets (85 % ; 1 334 007 téléchargés) ; 46 197 puis 47 259 triangles au pire (79 %) ; 32 puis 38 appels (95 %) ; 21,6 puis 21,8 Mio de textures (91 %). Quatre ATTENTION (seuils de 75 %). Restent 2 appels et 12 741 triangles.

**Porte de `peletier` reprise à pied** (mêmes conditions que dans `maubeuge2.md`) : de 90 m avant à 43 m après, de biais, retour jusqu'à 27 m avant : 11 vues, 43 à 75 appels, 63 635 à 140 945 triangles ; `maubeuge1` en chantier à 57 m, ouvert à 39 m ; aucune image noire (au plus 2,7 % de pixels sous 12). `t653-raccord` montré rouge sur les paquets d'avant l'étape 5 (`maubeuge1` v3, `peletier` v4) : 7 cas sur 7.

**Pas vérifié** : comme `maubeuge2.md` ; l'église vue de la rue Laffitte (une vue prise, non regardée : B982).

Fusion du 27 déc. : les clefs `lorgnon`, `lanterne` et `porche` de `style.boutiques` sont devenues `lorgnon-cie`, `lanterne-samarcande` et `porche-tilleul`, `garnier` et d'autres lieux de `main` ayant pris les premières.

## Correction après relecture (T711, 28 déc., paquet v7)

- **Poche du carrefour de Châteaudun (B997)** : la seconde boîte commence 2,5 m plus au sud, ses deux coins tombent dans la première ; les potelets qui fermaient ces coins sont ôtés, deux restent au coin ouest. À pied, plein sud depuis (747 ; 1657) : passé, comme de (745 ; 1658), (749 ; 1655) et au retour. Essai : `t711-poches.test.mjs`, rouge sur les boîtes d'avant (arrêt en 741,8 ; 1640,5).
- **Dos au mur, (831 ; 1806), cap -140** : le grand pan beige était le noyau d'un mur mitoyen ; `style.sans_mitoyens` ne le dessine plus qu'au-dessus de l'immeuble voisin. Le sol nu à l'intérieur d'un immeuble ouvert à la caméra est la règle du moteur (T425), pas touchée.
- **Notre-Dame-de-Lorette** : non vue sur deux vues de plus, (776 ; 1718,6) cap 193 et, dans `peletier`, (685 ; 1424) cap 99,5 : reste « à faire » dans les deux `notables.json`.
- **Mesuré** (`lieu.mjs maubeuge1`, tout OK), v6 puis v7 : 1 785 856 puis 1 778 468 octets ; 38 appels, inchangé ; 21,8 Mio de textures, inchangé.

## T710, suites : rien n'accroche (28 déc., paquet v10)

Redans de (844 ; 1829) et (728 ; 1645) en pan coupé ; poteaux à 0,95 m ; rangées garées qui passaient la bordure de 0,32 m au plus remises sur la chaussée (25 voitures avant et après). 45 272 puis 43 799 triangles ; la feuille du sol lointain de `maubeuge2` passe de 480 à 308 lignes, à la même finesse (coupe plus courte). Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Mobilier remis (B1050, 28 déc., paquet v11)

Un réverbère et une corbeille revenus (22 et 10, comme avant T710), la corbeille à 5,2 m de sa place. Restent ôtées : deux bornes sans passage de 0,95 m. Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : « BUS », maisons distinctes (B950, B960, 29 déc., paquet v12)

« BUS » peint six fois dans le couloir. `voisines_distinctes` "fronts" : 13 couples de maisons voisines du même dessin avant, aucun après, sans appel de plus. Pas vérifié : iPhone, temps d'image.

## B1080 : Notre-Dame-de-Lorette refaite (29 déc., paquet v13)

Tout est dans `peletier.md`, « B1080 ». Ici : le `chevet` ôté de la fiche ; la tour vraie est plus mince (7 m) et plus haute (34,2 m) que celle décrite plus haut ; `t653-etape2.test.mjs` suit ces mesures. À la caméra du jeu on n'en voit qu'un angle du portique, depuis le carrefour de Châteaudun ; les arbres cachent la tour par la rue Lamartine sur la vue regardée ((787,9 ; 1755) cap -139).

## T1022 : les retours sans commerce peint (B1151, 30 déc., paquet v14)

`rdc_sobre` "retours" : les fronts des rues de côté perdent leurs arcades et devantures peintes, comme à `fayette` (B961). 57 698 triangles au pire, 1 850 480 puis 1 881 240 octets. Essai : `b1151-retours.test.mjs`, rouge sur le paquet d'avant. **Il reste 2 302 triangles** : plus rien ne s'ajoute sans retirer.
