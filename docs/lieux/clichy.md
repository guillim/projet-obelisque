# Lieu `clichy` : haut de la rue d'Amsterdam et place de Clichy

Relevé et cotes : `docs/details-clichy.md`. Hors du jeu (`horsJeu`) jusqu'au raccord avec `amsterdam`.

## T1343, la saleté des façades (1er janv., v16)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete` ; `pied_nu` pour le mur entre les vitrines.
- **Paquet** : 1 657 776 → 1 682 868 octets ; il reste 414 284 octets. Sale contre propre, même outil : 47 736 triangles, 39 maillages, 24 textures, 21 matériaux des deux côtés.
- **Mobilier** : 453 solides, bornes, feux et arbres identiques à la version en ligne, pièce par pièce.
- **Pied de mur** : 432 triangles de mur au sol, tous éclaboussés.
- **Portes**, clarté de la copie sur celle du vrai mur : `amsterdam` vu d'ici 1,09 → 1,00 (B1736 réglé ici), `clichy` vu d'`amsterdam` 0,93 → 1,00, `batignolles` vu d'ici 1,00 (fenêtres de la vue lointaine intactes : `_atlas_ici` ne salit plus deux fois l'atlas repris d'`amsterdam`).
- **Atlas** : le même que celui d'`amsterdam`, à l'octet près ; les murs et les saillies copiés de là-bas ont les mêmes points d'atlas et les mêmes couleurs que les vrais (écart nul, `t666-raccord`, `t1270-salete`).
- **Rebâti propre** : + 68 triangles contre la version en ligne, tous dans les vues lointaines (`batignolles` et `amsterdam` y sont à jour).
- **Où regarder** : rue d'Amsterdam, trottoir au soleil (à droite en montant), au-dessus de « Loyal », « Vous Anti-Gaspi » et « Kangourous Kids » ; à l'ombre, en face.
- **Scintillement** en marche avant, sale / propre : gauche 1,00, droite 1,01.
- Temps d'image non mesuré, décision du propriétaire (1er janv.).

## T617 (27 déc. 2026) : premier jet
Fiche `croisee` en repère tourné, paquet v1, monument Moncey, voitures garées, `notables.json`.

## T619 (27 déc. 2026) : volumes, lumière et sol
Défauts vus sur v1 : sol en grande nappe brun gris lue comme un dallage, sans voies ; îlots blancs et nus ; grands pans beiges aveugles ; monument sans silhouette.

- **Constructeur `clichy`** (`tools/lieux/commun/clichy.py`, sous-classe de la croisée, de ce seul lieu ; aucun module commun changé, sauf `moncey.py` que lui seul appelle).
- **Sol** (`peindre_sol`, passé y = 386 m du repère, fondu sur 10 m : la rue garde son sol) : enrobé ramené à un gris presque neutre (teinte 0,875 / 0,862 / 0,835 de sa clarté), 60 % de ses écarts gardés, traces de roues des trois files, 22 rapiéçages ; trottoirs et îlots gris chaud (0,875 / 0,855 / 0,81) ; bordure claire (+9 %) et fil d'eau (-14 %) ; pied du monument assombri sur 2,2 m ; ombres réchauffées (+7 % de rouge, -7 % de bleu, floues de 4 texels). `grain_route` [0,14 ; 0,06]. Feuille inchangée (384 × 1024, 0,46 m par texel) : bordures et ombres restent molles de près.
- **Marquage** (`voirie`) : tirets de 3 m tous les 7,5 m sur deux cercles (13,8 et 17,4 m), ligne discontinue et doubles chevrons le long des pistes `cyclables` du relevé, hors des passages.
- **Pans aveugles**, trois causes : (1) le pignon d'un immeuble haut au-dessus d'un front bas d'un niveau : `etages` monte neuf fronts bas à la hauteur de l'immeuble de derrière (limite : étages 6 à 8 m trop en avant) ; (2) un front sur un îlot de 7 m d'épaisseur au plus restait un mur nu : `epaisseur` portée à 7,2 m pour les fronts de plus de 6 m vus de l'anneau (`vu_de_la_place`, 36 points de vue, 150 m) ; (3) les murs nus de 21 m qui fermaient les voies au bord du cadre : trois immeubles de six niveaux et 8 m de profondeur le long des bords ouest, nord et est (`batis`), qui portent des façades.
- **Hauteurs** : `etages_max` 8, chaque immeuble à ses niveaux du relevé.
- **Monument** : 14 m au lieu de 12 (source non recoupée, voir le relevé), socle à huit pans, corniche saillante, groupe refait (calotte, rocher, Ville de Paris à l'enseigne, maréchal au bicorne, blessé, canon), patine par l'orientation des faces, `cap` 100. Quatre candélabres sur le terre-plein.
- **Coût** (`lieu.mjs`) : paquet 974 956 → 955 004 octets ; triangles au pire 21 123 → 22 589 ; appels 24 → 24 ; textures 15,3 Mio, inchangées.
- **Contrôle** : `client/test/t619-clichy.test.mjs` (hauteur du groupe et place de sa base). Le marquage n'a pas d'essai.

## T621 (27 déc. 2026) : façades, édifices et commerces (paquet v3)
- **Fronts bas** (`fronts_bas` [[x, y, haut, genre, [clefs]]], genres `veranda`, `blanc`, `creme`) : les neuf constructions d'un niveau sortent du plan avant la croisée (`relever_bas`), l'immeuble de derrière retrouve son front ; chacune est un mur, un bandeau, une corniche et un toit plat à sa hauteur, ses commerces sur son plus long côté libre (`Boutiques.poser`). `etages` de T619 est retiré.
- **Façades** (`habiller`) : `Maisons.front` et `rangee` sont enveloppés pour ce lieu seul. Deux maisons voisines n'ont ni le même genre (`h`, `l`, `r`) ni le même ton ; `immeubles` [[x, y, genre, ton]] impose ceux d'un immeuble (modernes `v`, cinéma, brasserie, banque du sud). `relief` reste à 1,5 et `perces` à 0 : le rez-de-chaussée n'est en volume que sur les fronts à commerces ou imposés.
- **Commerces** : table `ENSEIGNES` de `commun/clichy.py` (elle ajoute ses clefs `cy-…` à `BOUTIQUES` et à `RUE` à l'import, sans toucher aux modules communs) ; 13 autour de la place, plus 3 banques et pharmacie aux clefs communes, et 17 dans la rue au-dessus de 185 m (`BAS_DE_RUE`), 5,2 m chacun, dans l'ordre du relevé. Les 30 commerces du bas de la rue ont leur ligne mais ne sont pas posés : les maillages de boutiques ne sont pas coupés en blocs, ils comptent partout.
- **Pièces** : `p_guimard` (entourage du métro, cherche le trottoir libre le plus proche ; une grille basse ferme l'entrée, sans quoi `marche-mur-invisible` y trouvait un arrêt sans dessin), `cinema` [x0, y0, x1, y1] (entrée et nom).
- **Coût** (`lieu.mjs`) : paquet 955 004 → 1 322 340 octets ; triangles au pire 22 589 → 41 272 (**au-dessus des 38 000 visés pour ce sujet**) ; appels 24 → 28 ; textures 15,3 → 17,8 Mio. Essais faits pour descendre : étages percés (56 289), tables dehors de la brasserie et des deux cafés, commerces du bas de la rue.
- **Contrôle** : `client/test/t621-clichy.test.mjs` (rien au-dessus de la corniche des neuf fronts bas), non rejoué sur v2.

## T624 (27 déc. 2026) : allègement, trottoir de la brasserie, métro, fronts bas (paquet v4)
- **Blocs à portée** (`_matieres` de `commun/clichy.py`) : le mobilier et le relief des devantures, même matériau, sont fondus puis coupés en cinq blocs de 80 m le long de la rue (`portee` 90 m) et un bloc pour la place (200 m : il porte le piédestal du monument et les façades des immeubles modernes) ; les devantures peintes sous 176 m sont trois maillages à part (200 m) ; les trois maillages de volumes n'en font plus qu'un. Essayé et retiré : des lots de copies (`inst`, un modèle par bloc). Leur boîte ne compte que 8 m autour de la pose : un bloc de 55 m disparaissait dès que sa pose passait derrière la caméra (immeubles modernes devenus beiges sur deux vues).
- **Règle de contrôle** (`client/test/lieu/regles.mjs`, pour tous les lieux) : un maillage qui a une `portee` n'est compté, en triangles et en appels, que là où le moteur le dessine (distance à sa boîte, comme `aPortee`). Avant, il comptait partout, et aucune coupe en blocs ne se lisait dans la mesure. Les chiffres des autres lieux ne peuvent que baisser ; ils n'ont pas été remesurés.
- **Trottoir de la brasserie** : bande de 6,5 m rendue au trottoir (`trottoirs_rendus`), retirée par T730, qui rend tout le trottoir par la fiche.
- **Métro** : l'îlot de la bouche de l'est manquait au sol ; l'entourage retrouve (îlot entier depuis T730) la place du relevé (49,1 ; 440,95) au lieu d'être à 19 m. Dessin toujours de mémoire, aucune photo regardée : les deux entourages repassent « à faire » dans `notables.json`.
- **Fronts bas** : un côté sans commerce d'un socle blanc ou d'une boutique avancée reçoit un soubassement et des baies vitrées (et un auvent sombre sous les socles modernes) au lieu d'un mur aveugle. Ni angle arrondi, ni gradins.
- **Commerces** : 8 de plus dans la rue, entre 125 et 185 m (`BAS_POSES`) ; 22 lignes prêtes restent non posées, faute de budget. Posés tous les 30, le lieu montait à 42 852 triangles au pire (mesuré).
- **Pan beige de la vue (-466,7 ; 1996,1 ; cap 279)**, nommé par lancer de rayon dans les maillages du constructeur : `clichy-volumes`, face ouest (x = 92,7 ; y de 260 à 286 du repère du lieu, à 167–190 m) du noyau plein de l'immeuble de fermeture de l'est (`batis`), vu par la rue de Clichy. Cause : le plan ne fait de façades qu'à `portee` (45 m) de l'aire, ce noyau n'en a donc pas. Non corrigé. Les rayons entre les immeubles (rue d'Amsterdam) ne touchent que des façades (`clichy-murs-dos`, 108 et 184 m).
- **Coût** (`node test/lieu.mjs clichy`, règle ci-dessus) : 39 642 triangles au pire, 30 appels, 1 384 368 octets (1 033 695 téléchargés), textures 18,1 Mio ; 41 450 triangles dans le paquet, instances non comptées (v3 : 39 148) ; 438 solides (v3 : 414).
- **Contrôle** : `client/test/t624-clichy.test.mjs` (portées des blocs, hors d'atteinte de l'autre bout ; entourage de l'est sur sa bouche). Le trottoir et les baies n'ont pas d'essai.
- **Non fait** : cinéma (toujours pas lisible à la caméra du jeu), immeuble de brique, immeuble blanc à angle arrondi, noms de jeu non cherchés sur le web, enseignes dans `t553-commerces` (cet essai lit `rangees.json` et les commerces de la fiche ; ce lieu n'a pas le premier et pose ceux de la rue par son constructeur), arbres, bancs, tables de terrasse, feux, sortie des voitures garées.

## T661 (27 déc. 2026) : murs nus, brasserie, immeuble blanc, cinéma, commerces (paquet v5)
- **Pans nus**, cherchés par lancer de rayons dans les maillages du constructeur depuis 22 points (dix dans la rue, tous les 40 m, douze sur la place), tous les 2° et à quatre hauteurs de visée : un pan compte s'il est dans `clichy-volumes` et monte à plus de 8 m. Trois causes. (1) Le plan ne faisait de façades qu'à 45 m de l'aire : `portee` 100 (150 donne le même paquet), les noyaux nus des rues de Clichy et de Saint-Pétersbourg et de l'immeuble de fermeture de l'est ont leurs façades. (2) Angles arrondis du relevé sans façade : neuf `pans` dans la fiche (pointe de l'îlot du sud-ouest de la place, angle de la rue de côté à 100 m, deux retours de 1,3 m entre immeubles en retrait à 206 et 218 m, raccord avec l'immeuble de fermeture du nord). (3) La vue (-423 ; 2008,6 ; cap 71,8) de T624 : son point n'est pas dans l'aire (entre deux boutiques avancées et l'immeuble de derrière), le pan beige est le mur de fond vu d'où l'on ne va pas ; gardée telle quelle dans la planche pour comparer. Après : aucun pan de ce genre depuis les 22 points.
- **Blocs** (`_matieres`) : les souches et portes des fronts des rues de côté, à plus de `COULOIR` (20 m) de l'axe, passent de l'avant-dernier bloc de la rue au dernier ; sans cela sa boîte élargie restait à 89,7 m du monument (`t624-clichy`). Essayé et retiré (B930) : le relief des devantures de la place en maillage à part à 120 m, 72 triangles de moins seulement au point le plus chargé (le milieu de la rue, où trois blocs de la rue et celui de la place sont à portée).
- **Brasserie** : les stores portent « VAUPLAINE » seul ; le nom entier est en lettres de volume sur un bandeau au-dessus de la véranda (`ecrire`, traits des glyphes des enseignes). De face, un tronc croise encore une lettre du bandeau ; le store de droite se lit en entier. Tables et chaises devant le store du milieu seulement (`terrasse` du commerce) : devant les trois, 448 triangles de plus au pire.
- **Socles blancs de l'ouest** : angles saillants en arc de trois cordes (`_arrondi`, rayon 1,6 m au plus, entre deux côtés libres de plus de 3 m), bandeau vitré continu à stores bruns, plus d'auvent sombre en travers des murs. Les immeubles modernes de derrière (genre `v`) ne sont pas repris : ni gradins, ni grand angle arrondi.
- **Cinéma** (nom de jeu « Pénombre », non cherché sur le web) : façade de panneaux gris pâle à joints sur toute la hauteur, marquise sombre de 13 m à filet clair et « CINÉMA », nom en lettres rouges de 1,7 m au-dessus, quatre cadres d'affiches en aplats sans image. Vu de l'est de la place seulement : de l'ouest, la brasserie le cache.
- **Métro** : deux photos Panoramax regardées (c26bc53d, 0a57be52, mars 2025) ; l'une montre une bouche bâchée de noir, l'autre un panneau ajouré au bord du cadre : ni l'une ni l'autre ne montre la fonte. Dessin inchangé, toujours « à faire » dans `notables.json`.
- **Commerces** : 3 de plus dans la rue (`BAS_POSES` 100 m), 19 lignes prêtes non posées. Posés tous avec la terrasse entière : 46 155 triangles au pire ; à partir de 60 m : 45 915 (mesurés). Les noms de ce lieu sont dans l'essai des sons : table par paires de `docs/lieux/commerces.md` et `clichy.py` dans la liste des modules de `t553-commerces` (noms écrits `E('…', )`).
- **Coût** (`node test/lieu.mjs clichy`) : 44 525 triangles au pire (v4 : 39 642), 30 appels (30), 1 454 660 octets (1 086 035 téléchargés ; v4 : 1 384 368 et 1 033 695), textures 18,1 Mio (18,1).
- **Non fait** : arbres (ni espèce ni allure revues, jamais jugés d'en dessous), bancs, feux et sortie des voitures garées non contrôlés un à un, passants et ombres de pied laissés à ce que le moteur pose ; rez-de-chaussée répétés de la rue (vue (-421,2 ; 1880,5)) inchangés ; aucun essai nouveau (la sonde à rayons est un script de travail, hors du dépôt) ; noms de jeu non cherchés sur le web.

## Limites
- À la caméra du jeu, le groupe sort du cadre à moins de 20 m du monument : sa silhouette se juge de 22 à 30 m.
- Immeubles modernes lus en verre ; cinéma caché par la brasserie depuis l'ouest de la place ; entourages du métro jamais comparés à une photo qui les montre ; ni balises sur les îlots ; 19 commerces de la rue non posés. Passé 90 m, le mobilier et le relief des devantures de la rue ne sont plus dessinés (ils rétrécissent de 72 à 90 m) : non regardé image par image.
- Aucune suite de rendu ; rien vu sur iPhone ; teintes à l'œil sur captures logicielles.

## T664 (27 déc. 2026) : raccord à `amsterdam` (paquet v6)
- **Catalogue** : `parent` "amsterdam", `fermeture` "barriere", `porte` -2, `sansPlace` 0, `proto` 12 ; l'aire commence 3 m avant la porte (-298 ; 1607). Toujours `horsJeu` : s'ouvre avec `amsterdam`, quand celui-ci sera raccordé à `havre`.
- **Vue de retour** (`style.repli`, `raccorder`) : `repli-sol`, `repli-volumes`, `repli-mur`, `repli-mur-dos` tirés du paquet `amsterdam` v7, sommet pour sommet, relief de ses devantures compris (`relief`), sans ses arbres (`sans_arbres` : ceux de la place de Budapest, à plus de 200 m) ; sol : la feuille d'`amsterdam` sur 80 m (au-delà sa feuille est repliée sur une autre colonne), puis une chaussée unie. Barrière `porte` 0,45 m avant l'aire. `remplace` : les cinq `loin-clichy-*` d'`amsterdam`.
- **Partage** : rien de ce paquet avant la porte, ni front, ni potelet, ni solide ; son sol commence 7 m après elle (le carrefour de Liège est au parent). Atlas des façades : celui d'`amsterdam` (`facades`), octet pour octet.
- **Mesuré** (`npm run check -- --lieu amsterdam clichy`) : 44 214 triangles au pire (44 525 avant), 35 appels (30, +5), 1 500 328 octets (+45 668 ; 1 118 971 téléchargés), 18,9 Mio de textures (18,1).
- **Défauts vus, non corrigés** : parent libéré, le sol de la vue de retour paraît pâle derrière la barrière à 60, 20 et 5 m (planche `t664-retour-vu-de-clichy`), alors que dans le paquet sa clarté est celle du sol d'`amsterdam` à 3 % près (essai) : cause non trouvée, à chercher du côté du dessin (matériau `z-repli-sol`, ordre ou masque), pas de la texture. À 5 m, ciel visible au bout de la rue de Liège. La vue de retour ne ferme pas le bout sud de la rue d'Amsterdam tant que ce lieu n'a pas de `repli` vers `havre`.
- **Contrôle** : `client/test/t664-raccord.test.mjs` (onze cas, avec témoins). Détail et sonde : `amsterdam.md`, « Raccord à `clichy` ».

## T665 (27 déc. 2026) : défauts du raccord (paquet v7)
- **Sol pâle derrière la barrière, parent libéré** : c'était bien `repli-sol` (caché, on voit le ciel ; aucun autre maillage ne dessine ce sol), mais sa chaussée unie d'au-delà de 80 m lisait une dalle de trottoir de la feuille d'`amsterdam` (clarté 230, enrobé médian 166 à 178) : ajustement affine faussé de `_feuille`. Corrigé par `repli.fond_reel` (texel d'enrobé, clarté 178) ; cause, mesures et limites : `amsterdam.md`, « Défauts du raccord à `clichy` ».
- **Mesuré** : 1 500 320 octets (1 500 328 avant). Essais : deux cas T665 dans `t664-raccord.test.mjs`, qui échouent tous deux sur les paquets d'avant (matière « dalle » au fond ; 223 potelets à tronc).
- **Restent ouverts** : le bout sud de la rue d'Amsterdam laisse voir le ciel (pas de `repli` vers `havre`), et la liste d'`amsterdam.md`.

## T668 (27 déc. 2026) : paquet v8

Rebâti parce que `amsterdam` a désormais un `repli` (sa vue de retour vers `havre`), que la vue de retour d'ici reprend : 1 500 660 octets (1 500 320 en v7), 44 243 triangles au pire et 35 appels, inchangés. `horsJeu` retiré : le lieu s'ouvre derrière `amsterdam`.

## T669 (27 déc. 2026) : la voiture arrêtée à 22 m de la porte, un défaut de la sonde

- **Cause** : la sonde de T668 visait des points alignés à 1,6 m à droite de l'axe, sur des centaines de mètres. Elle heurtait des potelets, des corbeilles et la file garée (à 2,9 m de l'axe après la rue de Liège : le centre d'une auto doit rester à moins de 0,95 m). Au troisième choc la voiture est une épave (`IMPACTS_HS`), elle explose et le conducteur finit à pied. C'est la règle du jeu : aucun solide en trop, aucun code du jeu changé, aucun paquet.
- **Preuves** (rendu logiciel) : le code de T668 rejoué en entier abîme la voiture dès la cour du Havre et la perd au troisième choc (cette fois rue d'Amsterdam, (-232 ; 1462), conducteur à pied). Sur un couloir libre des statiques : aller rue du Havre → place de Clichy et retour, au clavier, cap tenu par la sonde, **0 dégât, aucun arrêt, 53 à 61 km/h** aux images relevées, deux portes passées ; moto sur la porte de `clichy` à 52 km/h, 0 dégât. Au pire sur les images : 78 appels, 155 897 triangles, 0 erreur de page.
- **Non fait** : conduite à la main, iPhone. La barrière de 3 m d'`amsterdam` au bord de la cour du Havre reste : elle sort des barrières de bord de `brouillon.py`, sans option de fiche pour l'ôter (il faudrait du code et un paquet neuf).

## T730 (28 déc. 2026) : la place d'après les travaux (paquet v12)
Remarque d'un joueur : la place dessinée est celle d'avant les travaux. Écarts, dates et sources : `docs/details-clichy.md`, « Après les travaux ».
- **Cause du sol faux** : `chaussee_aux_bordures` inonde la chaussée jusqu'aux bordures de la Ville ; laissées ouvertes au bord du cadre, elles faisaient déborder la chaussée sur le terre-plein de l'est et les trottoirs du nord et du sud, et l'arrêtaient avant les voies fermées.
- **Corrigé par la fiche seule** : `bordures_aussi` (cinq départs : voie pavée de l'ouest, avenue de Clichy de part et d'autre de sa bordure en travers, rue Biot), `trottoirs_aussi` (quatre polygones : nord-ouest, promenade, brasserie, sud), `ilots` (six refuges autour de l'anneau). `trottoirs_rendus` du constructeur est retiré.
- **Piège des îlots** : `contours` simplifie à 0,4 m et ôte les morceaux de moins de 6 m² ; un bout en demi-cercle finit en pointe, d'où des bouts à deux pans. Le petit rond de l'ouest (0,6 ; 416) serait ôté : non dessiné.
- **Piège du relevé** : l'accès `records` d'opendata.paris.fr, paginé sans `order_by`, a perdu 91 bordures sur 1 761 sans erreur. Refaire par `lieu.py clichy --releve` (`exports`), pas à la main.
- **Mesuré** (`lieu.mjs`, v11 → v12) : 1 489 140 → 1 502 880 octets (1 110 419 → 1 120 496 téléchargés), 44 379 → 44 959 triangles au pire, 35 appels et 18,8 Mio de textures (35 appels avant).
- **Contrôle** : `client/test/t730-clichy.test.mjs` (neuf points de trottoir, trois de chaussée, deux témoins) ; sur le paquet v11, les douze points sont faux et les témoins justes. `npm run raccord -- amsterdam clichy` : bon sur 17, deux avis du côté d'`amsterdam`.
- **Non fait** : panneaux, balises et feux des refuges, bac planté de l'esplanade de l'ouest, chantiers provisoires (à ne pas dessiner). Rien vu sur iPhone, aucun temps d'image.

## T880 (29 déc. 2026) : ouverture sur le boulevard des Batignolles (paquet v13)
Boîte d'aire tournée jusqu'à la porte de `batignolles`, immeubles qui fermaient le boulevard ôtés, repli et fronts repris par le voisin. Les devantures ne sont plus coupées en deux à y = 176 : trois appels rendus. Mesuré : 1 657 712 octets (79 %), triangles 77 %, appels 93 %. Détail : `batignolles.md`.

T1230b (31 déc.) : v14, murs du repli qui traversaient les salles posées rue d'Amsterdam ôtés quand ce lieu est ouvert (17 triangles, aucun taillé) ; 1 657 756 octets.

## T1391 (1er janv. 2027) : l'intérieur du « Quik » de la place (paquet v17)
`cy-burger` (-498,6 ; 2036,7) a l'intérieur de sa chaîne (`cyburger`, pose automatique) et sa photo de loin (`pres_coupe.autos`, 28 texels/m). L'outil ne relevait aucune façade ici : il écartait toute devanture absente de `style.commerces`, or `clichy.py` en ajoute (`rue_commerces`, `fronts_bas`). Il n'écarte plus que celles déclarées par un **autre** lieu. Mesuré : 1 678 460 octets, 47 753 triangles au total, textures 19,477 Mio (+0), aucun voisin touché.

## T1450 (1er janv. 2027) : la vraie pièce de la « Librairie de Paris » (paquet v18)
`cylibrairie` (-495,4 ; 2033,2), voisine du Quik, porte le métier `librairie`, variante 0, par l'outil automatique : 3 588 triangles, 33 452 octets. Le lieu : 1 682 340 octets, 47 762 triangles, textures 19,477 Mio (+0), aucun voisin touché, paquet du Quik identique à l'octet. Les photos de loin des deux boutiques passent de 28 à 23,9 texels/m, pour tenir dans le poids du lieu d'avant ses photos.
Essayée d'abord, la photo plate d'une autre librairie dans la vitrine simple : refusée par le propriétaire (floue de près : ce même poids ne laissait que 23 texels/m). Rien n'en reste dans l'outil.

## T1451 (2 janv. 2027) : première passe, 17 intérieurs de métier (paquet v19)
17 façades posées par l'outil automatique, sans retouche : 19 en tout avec le Quik et la librairie. Le lieu : 1 683 356 octets sur 2 097 152, 47 278 triangles (−484), textures 19,477 Mio (+0). Les photos de loin sont à 14,4 texels/m (23,9 quand elles n'étaient que deux) : le poids d'avant les photos est le même, partagé en 19. `batignolles` voisin passe en v6 (murs cachés cédés, 1 830 404 octets).
Non posées, sur 53 :
- au tri, 22 : neuf locaux vides ; huit sans garniture (cantine asiatique 3, beignets 2, papeterie, supérette, maquettes) ; deux au coin d'une rue (`pharmacie`, `cytabac`) ; deux trop étroites (`cyroxane`, `cycailloux`, 1,7 m) ; `cysicile`, 0,4 m de fond ;
- au bâti, trois, notées `ecartee` : `pharmacie2` (les rayons ne tiennent pas dans 3,03 m), `cypourquoi` et `cynatale` (étoile de soleil) ;
- aux essais, six, notées `ecartee` : `cytimbale` et `cybrioche` (clarté, `t743` : 0,039 pour moins de 0,02) ; `cyviolette` et `cyrecre` (`t1028` : leur joue de bout, qui va chercher la pierre à 2 et 6 mm devant le nu, monte au-dessus du bandeau) ; `cyvauplaine` (`t995` : les jardinières de sa terrasse devant la vitrine) ; `cytabac2` (`t758` : la devanture `cytabac` est dessinée 1,55 m derrière elle, et un bas de son bandeau est pris pour une vitrine) ;
- à la relecture, trois dont le métier proposé contredit l'enseigne : `cybraise` (cuisine japonaise, l'outil donne un bistrot), `cyvernis` (ongles) et `cylotus` (thaï), rangées en parfumerie. Elles restent « possibles » au tri : `--poser` sans clé les poserait.

Rangées au plus proche, à revoir : `cysimples` (herboristerie, salle de parfumerie), `cyperle` (thé aux perles, salle de marchand de thé).

## T1458 (2 janv. 2027) : trois intérieurs de plus (paquet v20)
`cyperd` (supérette), `cyplume` (papeterie), `cywagon` (jeux) : 22 façades en tout, 1 684 348 octets, photos de loin à 13,3 texels/m. `cydonuts2` refusée (clarté). `cytabac` et `pharmacie` sont cachées derrière leur jumelle (B1851) : ne pas poser.
