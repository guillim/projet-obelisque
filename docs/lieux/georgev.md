# George-V (`georgev`, T614) : premier brouillon

Relevé et commerces : `docs/details-georgev.md`. Fiche : `tools/lieux/georgev/fiche.json` (rang 22, proto 11, `horsJeu`, x -1465 à -1890, `repere` [-1465, -3, 180] : y local vers l'Étoile, x local vers le nord ; style `rue`).

## T1341 (1er janv., v19) : la saleté des façades

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`.
- **Paquet** : 1 655 780 → 1 696 636 octets, dont 43 Ko de saleté ; 1 272 082 téléchargés (gzip).
- **Sale contre propre, même outil** : 50 027 triangles, 31 maillages, 32 textures, 27 matériaux et même mémoire de textures des deux côtés. Contre la v18 : − 101 triangles, dans les vues des voisins.
- **Mobilier** : aucune pièce ôtée ni ajoutée ; solides et passants identiques.
- **Portes**, luminance de la copie sur le vrai mur : `etoile` vu d'ici 1,016 → 1,018 ; `elysees`, laissé propre, 0,976 → 0,979.
- **En marche** : variation d'une image à l'autre, après sur avant, 0,94 au soleil et 0,92 à l'ombre.
- **Où regarder** : avenue des Champs-Élysées, au soleil, les bandeaux d'étage et la façade grise au-dessus d'« Appel Store » ; à l'ombre, autour de « Sandra ». Les platanes cachent une bonne part des étages : l'effet est discret.
- **Limites** : environ 20 m de pied de mur entre deux vitrines restent sans éclaboussure, comme à `opera` (B1683). Temps d'image non mesuré, décision du propriétaire (1er janv.). Rien vérifié sur iPhone.

## Mesuré au 27 déc. (`node test/lieu.mjs georgev`, paquet v1)
- 1 490 796 octets sur 2 097 152 (71 %) ; 1 111 266 téléchargés sur 1 600 000.
- 43 890 triangles au pire sur 60 000 (73 %) ; 22 appels sur 40 ; textures 16,8 Mio sur 24. Reste pour la vue lointaine de l'Étoile : 16 110 triangles et 18 appels (demandé : 3 000 et 11).
- `vie` : 150 passants, 44 voitures garées, à pied jusqu'à 424 m de la porte.
- Réglages d'allègement : `allege` 1, `terrasses` 3, `pas_bornes` 12, `sol` 576 × 1408. `relief` 1.5 tombait à 20 840 triangles, façades presque plates : écarté.

## T1454 (2 janv. 2027), v21 : le Quik des Champs-Élysées
- `vif`, x -1725, sud, 15,4 m : deuxième devanture faite à la main (`tools/lieux/georgev/pres.py`), dedans de la chaîne `quik`. 1 698 076 octets, 50 499 triangles.
- Photos de loin : les deux faites à la main à 42 texels/m ; les 19 automatiques passent de 19,5 à 13,7 (B1840).

## T1396 (1er janv. 2027), v20 : le McDonard's des Champs-Élysées
- `macadamsg`, x -1816, sud, 18,7 m : faite à la main (`tools/lieux/georgev/pres.py`), comme `vif` depuis T1454. Les autres viennent de l'outil.
- Mesuré : 1 699 488 octets sur 2 097 152, 50 595 triangles, textures 21,657 Mio. `serre` est actif ; `facade` cède des rangées aux photos (`cede`).
- Pas de vue lointaine refaite dans `elysees` (B1789).

## Limites
- `parent` `elysees`, `sansPlace` 0, toujours `horsJeu` : manquent `voisin` et `repli` (la vue de chaque lieu dans l'autre, `fiche.md`) avant de l'ouvrir.
- Aire en boîtes : 3 cases de « mur invisible » aux coins de l'avenue George-V, en exception (B927).
- Façades du brouillon (ordonnance générique) : aucune enseigne, aucun notable dessiné (B928). 
- Aucune suite de rendu, rien vu sur iPhone. Cinq vues logicielles regardées (`--court`).

## T618 (27 déc.), paquet v2 : l'axe ouvert et la chaussée pavée
- **Plus d'immeuble en travers de l'avenue à x -1890** : `sans_bout` "n" (bord du cadre du côté de l'Étoile, y local 425). L'aire y reste fermée par ses bornes ; derrière, l'horizon peint, puis `etoile` une fois chaîné.
- **L'Arc dans l'axe, à sa taille** : la carte de l'horizon peint de la place (`poserArc`, `docs/domaines/decor.md`) est à sa vraie place : 4,3° de haut à la porte (x -1465), 12° à x -1889. `etoile` la replie en nommant `arc-loin` dans son `remplace`.
- **Chaussée pavée** : `paves` [-12, 425] ne pavait rien (dans un lieu à `repere` ses bornes se lisent en mètres du jeu, avec |x| < 15 : jamais vrai ici). Ôté : le pavé suit le relevé, comme dans `elysees`. Le sol taché, sans pavés, était cet enrobé sous l'ombre des arbres.
- **Mesuré** (`node test/lieu.mjs georgev`) : 1 327 604 octets (63 %), 987 955 téléchargés ; 43 856 triangles au pire, 22 appels, textures 16,8 Mio. Vues : 35, 36 et 29 appels vers l'Étoile à x -1490, -1700, -1860 ; 69 vers la place à x -1700.
- Le paquet v1 livré ne se rebâtissait pas à l'octet (1 490 960 octets au lieu de 1 490 796, avant toute modification) : bâti avant une fusion de `tools/lieux/commun/`. `rondpoint` v1, lui, se rebâtissait à l'octet.

## T624 (27 déc. 2026) : hauteurs réelles, rez-de-chaussée hauts, commerces, trottoirs larges (v3)
Même méthode et mêmes clefs de fiche que `elysees` (T616, T619, T622).
- **Volumes** : `style.fronts`, 30 fronts un par un (15 par côté), corniche 5,75 + 0,95 + 3,2 m par étage : 16,3 à 32,3 m. Étages = niveaux du relevé moins rez-de-chaussée et comble (moins le seul rez-de-chaussée quand le relevé compte le comble à part), 8 au plus ; 13 fronts sans niveaux au relevé : à l'estime, d'après la hauteur notée quand il y en a une. Genres et tons à l'estime, jamais deux voisins pareils.
- **Rez-de-chaussée** : `rdc` 5,6 m, `glace` 3,9 m, `rdc_plat`. **42 commerces** : les 39 du tableau de `docs/details-georgev.md`, plus 3 qui tournent le coin de l'avenue George-V. Pièces dans `commun/boutiques_georgev.py` (33 enseignes neuves, 6 reprises : Tiphaine & Fils, Affleury, Grand'Optique, Banque, Bambin Baleine, Jadis Sports). Un même vrai commerce porte le même nom partout : trois noms du tableau changés pour ceux déjà pris ailleurs, deux pour passer l'essai (un trop proche à l'oreille, un trop court pour se lire).
- **Les deux repères** : la brasserie d'angle (x -1577 à -1607, sud) a store rouge, lettres d'or, deux rangs de tables, et son store continue sur le pavillon bas de l'angle (deux devantures, côté George-V) ; le malletier (x -1658 à -1676, sud) est le front le plus haut du sud (25,9 m, pierre claire), devanture brune à lettres d'or sur l'avenue et sur le flanc George-V. **Limite** : aucune pièce neuve de façade : l'immeuble du malletier reste un immeuble à refends ordinaire, sans tourelle d'angle ni baies Art déco ; les fenêtres de la brasserie n'ont pas leurs stores rouges aux étages (B928 reste ouvert pour ces deux façades).
- **Trottoirs, stationnement, arbres** : `bordures_tenues` [-12,7, 15,1, 1], `garees` "rues" (13 voitures dans les rues de côté, aucune sur l'avenue ; exception `vie-autos`, dernier cinquième vide), `arbres_haut` 15,5, `rideau` 3.
- **Allègement** : `allege` 2, `mobilier_copies`, `blocs_volumes` 1, `blocs_mobilier` 2, `fondre` (volumes dans le relief des boutiques, les deux `murs-ombre` dans leurs `murs-dos` : 30 appels au pire devenus 28), `caches.txt` (1 284 triangles jamais vus sur 41 170, de 16 232 yeux, 5 min).
- **Mesuré** (`node test/lieu.mjs georgev`) : 1 323 012 octets (63 %), 983 499 téléchargés ; **49 342 triangles au pire (82 %) : l'objectif de 48 000 n'est pas tenu, il en reste 1 342 à ôter** ; 28 appels ; textures 20,1 Mio. Avant (v2, relevé de T618) : 43 856 triangles, 22 appels, 16,8 Mio.
- **Vues, mêmes poses, v2 puis v3** (appels, triangles) : 8 m du nord (-1578 ; 24,5) 30 / 71 955 puis 32 / 58 620 ; 8 m du sud (-1592 ; -29,5) 37 / 80 099 puis 35 / 59 334 ; axe (-1480 ; -3) 36 / 71 741 puis 45 / 79 953 ; angle George-V (-1640 ; -12) 40 / 73 368 puis 47 / 78 358 ; (-1628 ; -20) vers la place 73 / 171 532 puis 81 / 166 648.
- **Sans effet ici** (paquet identique à l'octet) : `terrasses`, `portee`, `perces`. `allege` 3 aplatit les étages (relief ôté de 2) : écarté. Leviers non essayés : rangs de tables de la brasserie, candélabres proches (21 × 92 triangles), rideau des platanes (5 130).
- **B927, pas résolu** : aux coins de l'avenue George-V, 13 cases d'arrêt sans dessin au lieu de 3 : onze en travers de la moitié ouest de la bouche (-1644 ; -36,4), apparues avec les trottoirs larges (exception `marche-mur-invisible` portée de 3 à 13).
- **Essais** : `t553-commerces.test.mjs` lit les 42 commerces dans le paquet (enseigne entière, rien devant le nom à 8 m, glace et fond, deux voisines différentes) et passe le tableau aux essais de noms ; il a fait déplacer deux enseignes cachées et changer deux noms.
- **Non vérifié** : teintes, genres et vitrines à l'estime, aucune photo regardée ; aucun nom cherché au registre ; écorce des platanes (photo non téléchargeable ici, repli du constructeur) ; trous de `caches.txt` cherchés sur cinq vues avec le fichier de l'avant-dernière construction (1 272 triangles), pas revus après la dernière ; coût par image ; rien sur iPhone ; aucune suite de rendu. Les autres paquets à constructeur `brouillon` n'ont pas été rebâtis après la ligne d'import ajoutée à `commun/brouillon.py`.

## T631 (27 déc. 2026) : la bouche de George-V jusqu'aux murs, l'immeuble d'angle Art déco, triangles rendus (v6)
- **Départ** : la v3 rebâtie avec le relevé copié d'un autre arbre de travail est identique à l'octet (sha256 c5959fe7…).
- **B948, réglé** : 13 cases d'arrêt sans dessin → 0, l'exception `marche-mur-invisible` est ôtée. Les deux trottoirs de l'avenue George-V étaient hors de l'aire (potelets à 8 m du flanc ouest, 4 à 5 m du flanc est) et les onze cases étaient le coin aigu entre la boîte de l'avenue et celle de la bouche. Trois boîtes tournées de `style.aire` vont jusqu'aux murs : flanc du maroquinier (29,5°), flanc du pavillon de la brasserie (29,8°), pan coupé du pavillon (-30,7°). Chaque boîte recouvre largement ses voisines : deux boîtes qui se touchent en biais laissent un coin où le marcheur (rayon 0,42 m) n'entre dans aucune.
- **Essai** : `t631-georgev.test.mjs` fait marcher le marcheur du jeu sur dix points (ancien coin d'arrêt, pied du flanc ouest, bout du trottoir, flanc est, pan coupé) ; témoin sans les trois boîtes : le flanc ouest reste à plus de 3 m.
- **Immeuble d'angle du maroquinier** (x -1657 à -1676, sud) : `style.angle_deco` {coin [-35,1 ; 192,2] du lieu, haut 25,9}, pièce `commun/angle_deco.py`, **882 triangles** de géométrie peinte, aucune pièce d'atlas, ni nom ni enseigne de plus. Piles de pierre claire de 1,24 m, hautes baies de six étages (glaces de plus en plus claires vers le haut, allèges de pierre en creux, deux meneaux de bronze), frise, corniche, attique en retrait de 0,6 m ; tourelle ronde de 2,9 m de rayon en encorbellement de 0,7 m au-dessus du rez-de-chaussée, tambour à jours et dôme bas de zinc à épi (faîte vers 31,4 m). Le rez-de-chaussée garde ses commerces (mur à refends de l'atlas, `poser` sans vides) sous un bandeau à filet de bronze ; le coin arrondi du relevé y devient une arête vive, à 0,5 m du bord de l'aire. Les trois murs pris restent dans `rangees.json`.
- **Limites de la pièce** : dessinée de mémoire, sans photo ; pas d'ornement (ni cannelures, ni ferronnerie, ni fronton à gradins) ; glaces mates, sans reflet ; à la caméra du jeu au pied de l'immeuble on ne voit que les trois premiers étages, tourelle et dôme se lisent du trottoir d'en face. Dessus (terrasse, toit) non dessinés. Au bout ouest, un retour de mur nu de 3 m dépasse du voisin plus bas.
- **B947** : la brasserie n'a plus qu'un rang de tables (`terrasse` (0,75,) dans `boutiques_georgev.py`) : 49 954 → 49 142 triangles au pire. Pièce d'angle taillée de 1 144 à 882 (tourelle de 13 à 10 pans, dôme de 16 à 12, filets d'appui ôtés). Candélabres non touchés (`COPIES_RUE` est commun).
- **`caches.txt` refait en dernier** : 1 295 triangles jamais vus sur 40 734, de 16 392 yeux (2 min 40 à l'avant-dernier passage). Deux constructions de suite donnent le même paquet. La v5 poussée à mi-parcours (pièce d'angle à 1 144 triangles, deux rangs de tables) est remplacée par la v6.
- **Mesuré** (`node test/lieu.mjs georgev`, v6) : 1 323 824 octets (63 %), 984 335 téléchargés ; **48 883 triangles au pire** ; 28 appels ; textures 20,1 Mio. Avant (v4, après les boîtes seules) : 49 355.
- **Regardé** (rendu logiciel, 600 px par vue, caméra du jeu) : 30 vues en six planches, de près le long des devantures, de biais, et du trottoir d'en face ; six dernières vues sur le paquet final : 45 à 78 appels, 78 095 à 127 871 triangles ; aucun trou vu à cette échelle.
- **Vu, pas expliqué** : de (-1662 ; -33,5) vers l'est, deux blocs bruns au-dessus des toits ; non comparé à la v3.
- **Non vérifié** : rien sur iPhone ; aucune suite de rendu ; coût par image ; aucun recadrage plus fin que 600 px ; pas de caméra plus reculée que celle du jeu ; les autres paquets à constructeur `brouillon` non rebâtis après la ligne ajoutée à `commun/brouillon.py` (sans `angle_deco` dans la fiche, rien ne change : lu, pas rebâti).


## T681 (27 déc. 2026) : raccord avec `etoile` (v7)
- **Vue lointaine de l'Étoile** (`style.voisin`, clef `vue` : `docs/lieux/fiche.md`) : six maillages `loin-etoile-*` tirés du paquet d'`etoile` (murs au soleil 204 triangles, murs à l'ombre 740, volumes et troncs 790, feuillage 462, Arc 349, sol 449 : 2 994 sur 3 000, `pixels` 10), images réduites 4 fois. `porte-etoile` (1 092 triangles) à 0,45 m passé le bord, passage ouvert sur 60 m (`large` 30).
- **L'Arc** est fait des triangles du vrai (`loin-etoile-arc-dos`) et `georgev` nomme `arc-loin` dans `remplace` : la carte peinte de l'horizon, blanche et plus petite à l'écran, sautait au beige du vrai à l'ouverture d'`etoile` (regardé à x -1880, porte fermée puis ouverte). Le saut de teinte restant est à la porte de `georgev` même (carte de la place vers triangles), à 660 m de l'Arc : non regardé, `elysees` n'est pas raccordé.
- **Sans `en`** : versées dans `z-mur`, les façades à l'ombre de la vue lointaine étaient bleu ardoise, puis beiges à l'ouverture ; chaque face garde son matériau, `mur-ombre` et la face au soleil de l'Arc sont versés dans leur `-dos` (`fondre`) pour tenir six appels.
- **Mesuré** (construction et `node test/lieu.mjs georgev`) : 1 497 784 octets ; 49 681 triangles dans le paquet (v6 : 48 883), 52 969 au pire sur 60 000 (88 %), 35 appels sur 40, 36 maillages ; textures 21,3 Mo sur 24. Vues logicielles, 844 × 390 : 49 appels et 87 000 triangles à x -1480 vers l'Arc, 36 et 66 000 à x -1880 porte fermée, 60 et 119 000 porte ouverte, 62 et 126 000 de biais (-1865 ; 22).
- **Limites** : candélabres, voitures garées et passants d'`etoile` n'apparaissent qu'avec lui (à 60 m de la porte) ; l'Arc lointain n'a que ses grandes faces (349 triangles sur 10 012) ; `ecran` reste dans la fiche alors qu'une chaîne n'en veut pas ; planches à la caméra de jeu seulement, aucun gros plan de la couture du sol.

## T683 (27 déc. 2026) : l'Arc lointain suit le vrai (v8)
- `etoile` v7 a changé l'Arc (entablement de 33,3 à 41 m, attique de 41 à 48 m, pierre gris clair), ses hôtels (comble d'ardoise) et ses arbres : la vue lointaine `loin-etoile-*`, tirée de son paquet, est rebâtie sans rien changer à la fiche que la version. 2 975 triangles (murs 179 et 669, volumes 751, feuillage 520, Arc 407, sol 449).
- **Mesuré** (`node test/lieu.mjs georgev`) : 1 500 540 octets ; 52 950 triangles au pire sur 60 000, 35 appels sur 40, textures 21,3 Mio. Deux tours (`etoile`, `georgev`, `etoile`) : `etoile` sort aux mêmes octets.
- **Non regardé** : l'Arc lointain depuis la porte de `georgev` (aucune capture de ce côté).

## T686 (27 déc. 2026) : raccord avec `elysees`, platanes taillés et dalles grises, en jeu (v9)
- **Arbres et dalles d'`elysees`** : `style.arbres_tailles`, `dalles_grises` et `ombre_chaude` recopiés de sa fiche (mêmes valeurs, lu par `t686-raccord`). Les rangs continuent à travers la porte : chaque lieu lit les arbres de l'autre dans son paquet (`Brouillon.arbres_voisins`), le dernier bloc va au milieu du pas et n'a pas de carte de fin de rang. L'arbre du relevé à x -1466,3 (rang du bord, sud), laissé hors des deux lieux, est planté (`arbres_releve` depuis 0,5 m).
- **Bord est** : `style.repli` { `nom` "elysees", `vue`, `net` } : six maillages `repli-*` tirés du paquet d'`elysees` (2 988 triangles, plafond 3 000 tenu à 13,8 pixels, images réduites 6 fois) ; `net` coupe au plan de la porte tout ce que `georgev` bâtissait de x -1453 à -1465 (fronts, pierre, devantures : 493 triangles au même plan que ceux d'`elysees`), feuillage excepté. Barrière `porte` sur toute la largeur du bord (`style.barriere` [-34,1 ; 34,5], 1 248 triangles ; 14 m de part et d'autre de l'axe avant).
- **Catalogue** : plus de `horsJeu` (`elysees` est en jeu depuis T685) ; `remplace` nomme `arc-loin` et les six `zone-elysees-loin-georgev-*` ; `repli` les six `repli-*` ; `ecran` ôté (une chaîne n'en veut pas) ; un seul nom sur la carte, « Avenue George-V » (« Avenue des Champs-Élysées » y était trois fois de suite avec `elysees` et `etoile`) ; édifices à faire rattachés à la ligne T611 du plan (`notables.json`).
- **Bouche de l'avenue George-V** : ses deux boîtes s'arrêtent 3,2 m plus tôt au sud (`t423` : dos au bout de la rue, la caméra sortait du sol dessiné, 18 poses sur 702) ; des jardinières ferment le nouveau bout.
- **L'Arc** : `elysees` garde la carte peinte (comme `rondpoint`, T685), `georgev` la remplace par les triangles du vrai (T681) : le changement de taille et de teinte à l'ouverture de `georgev` (B988) reste, à 720 m de l'Arc. Des triangles de l'Arc dans `elysees` ont été bâtis puis ôtés : ils déplaçaient le saut à la porte x -1000, ce que `t685-raccord` refuse.
- **Mesuré** (`node test/lieu.mjs georgev`) : 1 639 704 octets, 53 347 triangles au pire, 39 appels sur 40. Vues logicielles, lieu seul et encore hors jeu (la place se dessinait derrière) : 89 appels et 181 522 triangles à x -1500 vers l'est, 55 et 85 080 à (-1560 ; 20) vers l'ouest, 88 et 187 383 à (-1475 ; -24).
- **Limites** : porte ouverte, les deux lieux dessinés ensemble : pas regardé ; ressaut de 0,7 m entre les deux aires au mur nord et de 3,8 m au mur sud (véranda d'`elysees`), où celui qui longe le mur doit s'écarter ; le repli n'a ni réverbères ni passants.

Paquet v10 (fusion du 27 déc.) : rebâti avec les outils communs, qui savent maintenant écrire « à » et « û » en bas de casse. Seule la feuille des devantures change.

Paquet v12 (T702, 29 déc.) : la vue de l'Étoile gagne candélabres et voitures (`docs/lieux/etoile.md`) : 2 889 à 4 079 triangles, 1 632 736 à 1 638 704 octets. Rebâti avec les outils d'avant, le repli d'`elysees` et quelques potelets changeaient déjà : seuls les `loin-etoile-*` viennent de T702.

## T891 (29 déc. 2026, v14) : les murs que seuls les voisins voient

- **Défaut**, le même qu'au théâtre Marigny (T855) : des 1 224 triangles ôtés, 14 (88 m²) se voyaient de l'aire d'`elysees` et 33 (125 m²) de celle d'`etoile`, ceux-ci à moins de 40 pixels à la contre-épreuve. Le pire : le flanc x -1492,2, y 54,7 à 58,1, haut de 26 m. Du trottoir des Champs, vers (-1445 ; 17) cap 140, on voyait une fente de ciel de 4 pixels sur 633 entre deux boutiques.
- **Réparé** : `style.caches` { `creux`, `vus_de` [`elysees`, `etoile`], `epreuve` [80 000 caméras, 8 pixels] }. Les voisins gardent 47 triangles de plus, la contre-épreuve 117.
- **Contre-épreuve** (60 000 autres caméras par aire, plus de 8 pixels) : d'`elysees` 7 triangles manquants avant, 0 après ; d'`etoile` 7, puis 0 ; du lieu même 127, puis 17 (21,4 m², dont une ombre de boutique de 5,8 m² à (-1601 ; -34)).
- **Mesures** (`node test/lieu.mjs georgev`) : 1 639 504 octets, 54 364 triangles au pire sur 60 000 (54 214 en v13), 39 appels sur 40 (inchangé), textures 21,7 Mio.
- **Voisins non rebâtis** : dans `etoile`, `repli-volumes` aurait 7 triangles de plus (12,5 m² en tout, à plus de 24 m de haut) : laissé, pas regardé dans le jeu.
- Essai : `client/test/t891-voisins.test.mjs`.

## T992 (30 déc. 2026, v15) : les deux corps bas ramenés à leur étage (B1442)

- **Défaut**, le même qu'aux vérandas d'`elysees` (T961, T990) : deux avancées d'un étage, (-1600 ; -33) devant la brasserie d'angle et (-1713 ; 28), montaient à 19,5 m avec les fenêtres et le toit du front voisin.
- **Réparé** dans la fiche : les deux `fronts` s'arrêtent avant elles, quatre `pans` rendent la façade de l'immeuble de derrière (`maisons_fixes`), nue sous 10 m (`pieds`). Les corps bas ont leurs murs à 7,5 m et leur toit de 7,5 à 10,8 m.
- **Outils communs**, sans effet ailleurs (`elysees` rebâti avec et sans : même fichier) : pas de boutique sur un front `pieds` (elle doublait la vraie, cachée dans le corps bas) ; `style.sans_souche` ôte deux souches de brique plantées devant les nouvelles fenêtres.
- **Paquets comparés en entier** (v14, v15) : collisions, vie et poses des objets identiques. Hors des deux corps : la maison (-1704 ; 32) passe au soleil ; 110 triangles d'ombre de boutique de plus à la brasserie (caches refaits) ; un triangle de plafond à (-1472 ; -40) ; les vitrines des corps bas, 3,4 m de haut au lieu de 3,9 ; la vue lointaine d'`elysees`, relue dans son v17 (trois vérandas abaissées). Au sol, 224 m² au pied du corps sud retrouvent le soleil, 1,5 m² prennent de l'ombre.
- **Mesures** (`node test/lieu.mjs georgev`) : 1 641 984 octets (1 639 504 en v14), 54 733 triangles au pire sur 60 000 (54 364), 39 appels sur 40 et textures 21,7 Mio (inchangés).
- **Voisins non rebâtis** : la vue lointaine d'`elysees` (corps sud) et celle d'`etoile` (corps nord) les montrent encore hauts : au plus 364 et 301 pixels sur 518 400 vus du trottoir, derrière les feuillages (calcul hors du jeu).
- **Limites** : vu d'en haut, une fente de 0,3 m entre le toit bas et la corniche de derrière, comme partout avec ce générateur ; temps d'image non mesuré, rien vu sur iPhone.
- Essai : `client/test/t992-georgev.test.mjs` (6 cas sur 10 échouent en v14).

## T1033 (30 déc. 2026, v16) : le jour à la porte d'`elysees` (B1398), le fond des portes en retrait (B1481)

- **B1398** : au nord de la porte, 1,4 m sans façade (le ciel jusqu'au sol) : `repli.net` coupait la dernière maison à x -1465, la première d'`elysees` commence à -1463,6. `repli.net_sauf` la prolonge jusque-là ; `elysees` v18 la reprend dans sa vue lointaine.
- **B1481** : `lansquenet` montrait un mur nu au fond de sa porte ; le noyau de l'immeuble passait 2 à 5 cm devant. `style.dos_porte` -0,6. L'exception `PORTE_NUE` de `t553-commerces` est retirée.
- **Mesures** : `georgev` 1 641 984 → 1 645 336 octets, `elysees` 1 655 564 → 1 656 056 ; triangles du paquet, instances comprises : 86 170 → 86 383, et `elysees` 54 351 → 54 451.
- Essais : `client/test/t1033-passage.test.mjs` (deux cas, rouges sur v15 et v17), `t553-commerces.test.mjs`, `t686-raccord.test.mjs` (rien d'`elysees` dans ces 1,4 m).

## T1307 (1er janvier 2027, v18) : 19 intérieurs posés par l'outil

Détail, raisons des façades laissées et défauts : T1307, `PROGRESS.md`. 1 655 780 octets, 50 818 triangles, textures inchangées ; photos des pièces à 11,2 texels/m vues de loin. `elysees` v20 et `etoile` v14 ne changent que pour ranger des murs cachés.
