# Boulevard Haussmann vers l'ouest et place Saint-Augustin (lieu `augustin`)

## T1312, la saleté des façades (1er janv., v23)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Boulevard Haussmann, rue Pasquier, place.
- **Paquet** : 2 064 996 → 2 091 968 octets, dont 25 Ko de saleté ; il reste 5 184 octets.
- **« lit les rangs » (B1685, réglé)** : `atlas_vide` ôtait de l'atlas les rangs 1 176 à 1 568. Depuis que `haussmann` est sali, sa copie lit le pied éclaboussé, peint aux rangs 1 206 à 1 264, et l'outil refusait à raison. Coupe ramenée à 1 272-1 568 : atlas de 1 656 à 1 752 rangs, environ 0,5 Mio de texture en plus, aucune image nouvelle.
- **Bâti propre, pas les octets du v22** : v18 à v22 n'étaient que des recoupes d'annexes du v17, le premier vrai rebâti repasse la pose du mobilier. Mêmes 224 meubles (65 potelets, 28 feux, 38 bornes, 22 corbeilles) ; 12 bornes glissées de 0,39 à 1,99 m, 6 corbeilles de 0,40 à 1,61 m, 2 feux de 0,41 et 0,80 m, un arceau de plus (-304,86 ; 934,95) là où une corbeille s'est écartée. 446 → 447 solides, devantures inchangées.
- **Passages piétons** : la règle d'écart (`degage`, T710 : 1,05 m entre un poteau et un arbre ou un réverbère) ôtait 8 potelets et le seul feu du passage devant la rue Pasquier. `style.passages_tenus` les décale au lieu de les ôter : le feu de 0,79 m en retrait (-224,90 ; 954,76), les potelets de 0,24 à 0,99 m. Tous sont remis.
- **Vélos à emprunter** : 2 → 3, le nouveau contre l'arceau de plus (-305,35 ; 934,83), un autre décalé de 1 m. Le rang d'un vélo n'est pas envoyé au serveur : chaque téléphone le cherche par genre et par distance.
- **Vue lointaine de `malesherbes`** : son annexe portait l'image propre du voisin sans matériau pour la lire ; murs et feuilles lisaient celle d'ici, coupée, avec des morceaux faux. `annexe.py` garde maintenant ces trois matériaux. Mêmes appels, mêmes images chargées. Quatre autres annexes ont le même défaut (B1733).
- **Saleté contre propre, même outil** : zéro triangle, maillage, texture ou programme en plus. Contre le paquet publié : + 19 triangles.
- **Pied de mur** : 22 triangles de mur au sol, tous éclaboussés (`pied_nu`) ; presque partout le rez-de-chaussée est peint à plat.
- **Portes**, clarté de la copie sur celle du vrai mur : copie d'ici chez `haussmann` 0,88 → 1,01 ; copie du boulevard ici 1,13 → 0,99 (B1675) ; chez `mathurins` 0,90 → 1,03. Copies d'ici dans `malesherbes` et `pepiniere`, lieux pas encore salis : 1,00 → 1,14 et 1,02 → 1,17 ; à l'image, les coulures s'arrêtent à la barrière, sans trait.
- **Monuments** : église, chapelle et Cercle ont leur propre image, restée propre.
- **Où regarder** : boulevard Haussmann, à l'ombre, au-dessus de « L'Arcade », « Pavot » et « grandoptimal » ; rue Pasquier, au soleil, au-dessus d'« Aroma-Zen » ; boulevard Malesherbes, rive gauche au soleil, l'immeuble clair aux deux vitrines vertes.
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version en ligne) : porte + 0,2 %, soleil − 0,3 % (sur le paquet final), ombre + 0,1 % (porte et ombre sur un bâti précédent, même saleté). Appels 124, 138, 86 → 87 ; triangles à moins de 300 près.
- **Scintillement** en marche avant, sale / propre : porte 1,01, soleil 1,00, ombre 0,99, rue Pasquier 0,99.
- **Essai** : `t1270-salete.test.mjs`. Pas vu sur un vrai téléphone.

## T454, le relevé et le brouillon (26 déc.)

Cotes, choix de la porte et sources : `docs/details-augustin.md`. Dans le jeu depuis T455.

- **Constructeur** `augustin` (`tools/lieux/commun/augustin.py`), une croisée de rues avec en plus : `pieces` `eglise`, `chapelle`, `cavaliere` (dessin : T470) et `grille` { `haut`, `pts` } ; `sable` (contours en sable, hors pelouses) ; les rues fermées par la barrière basse de la rue du Havre d'un bout à l'autre (11 000 triangles de moins que barrières et potelets de T386).
- **Origine du repère à la porte** : le balayage des fronts part de (0, 0) ; hors du cadre, aucun front n'est trouvé et le lieu n'a que des murs nus.
- **Deux constructions** quand l'aire change : `elaguer` lit l'aire écrite par la précédente ; avec une aire vide il retire les façades du fond.
- `elaguer` ignore maintenant les enfants `horsJeu` : le paquet du parent ne change pas pour un brouillon. `haussmann` et `havre` rebâtis avec et sans ces changements : mêmes octets.
- **Budgets** (`lieu.mjs --neuf`) : 1 409 504 octets (67 %), 44 738 triangles au pire (75 %), 26 appels (65 %), textures 18,5 Mio (77 %, seul `ATTENTION` : le sol n'a déjà que 0,55 × 0,65 m par texel). Neuf vues, le lieu seul : 102 appels et 228 892 triangles au plus, dans le square.
- **Exception** `catalogue` dans `exceptions.mjs` : l'aire de `haussmann` ne va pas encore à la porte. À retirer au raccord.

## T470, les monuments (26 déc.)

- **Fichiers** : `monuments.py` (église, enclos, chapelle, socle), `cavaliere.py` (cheval et cavalière, deux niveaux), `atlas_monuments.py` (une image de 1024 × 512 : pierre, saints, frise, rose, baies, coupole, pignons). Matériaux dérivés de ceux des murs vitrés et des troncs : aucun programme nouveau.
- **La lumière est peinte dans l'atlas** : le front de l'église, son flanc droit et l'entrée de la chapelle sont à l'ombre toute la journée du jeu ; sans creux noircis ni arêtes claires, la sculpture y disparaît. Les sous-faces prennent un morceau bleuté et sombre : le renvoi chaud du matériau à l'ombre les dorait.
- **Une corniche avancée laisse voir le ciel par-dessous** si le mur s'arrête à son pied : monter le mur derrière elle (fait aux flancs et aux piliers).
- **Statue** : 2 646 triangles à moins de 32 m, 848 au-delà, marge de 2 m du moteur ; les deux boîtes se recouvrent à 5 cm près (`augustin.test.mjs`).
- **Cour ouverte** : on entre par le passage de 2,5 m du pavillon. Galeries, chapelle, perron, haies et bancs arrêtent. En vrai le pavillon a des marches : le sol du jeu est plat.
- **Budgets** : 1 685 940 octets (80 %), 51 718 triangles au pire (86 %), 28 appels (70 %), textures 21,2 Mio (88 %). Vues du jeu, lieu seul, avant puis après : place 31 appels et 66 760 triangles, 32 et 74 548 ; cour 44 et 70 566, 43 et 88 155 ; boulevard Malesherbes 37 et 80 542, 39 et 86 667.
- **À l'estime** : décor du fond du porche, apôtres et saints (figures génériques), grilles des galeries, rosiers, pierres tombales, intérieurs noirs. Le bas des deux tourelles du chevet n'est pas dessiné : on ne le voit de nulle part dans l'aire. Six bancs sur les 38 du relevé, où personne ne s'assied : les passants assis de `assis.ts` ne connaissent en rue que le long banc double.

## T455, le raccord au boulevard (26 déc.)

Paquets `augustin` v2, `haussmann` v8, `tronchet` v8, à bâtir dans l'ordre `haussmann`, `augustin`, `haussmann`, `tronchet` ; `royale` se rebâtit aux mêmes octets (v22). `ZONES_PROTO` 6 : **un serveur pas redéployé laisse ce lieu fermé en ligne** ; hors ligne il s'ouvre.

- **La porte** (-78,8 ; 1001,4), barrière basse d'un trottoir à l'autre, comme rue du Havre (propriétaire). Le sol change de paquet 7 m après elle. Le chargement part vers 40 m, quand la rue Tronchet n'est plus en vue et que celui de la rue du Havre, plus proche du carrefour, ne passe pas avant. Grise, elle se perdait à 35 m sur le passage piéton : planche rouge et blanche depuis T551 (`haussmann.md`).
- **L'angle nord-ouest du carrefour reste fermé** : ouvert, on verrait la porte de la rue du Havre depuis celle de la rue Tronchet, à 112 m, et aucun des deux lieux ne céderait la place (`defautsChaine`). La boîte du carrefour s'arrête donc à x -5 ; à -5,8 la règle casse déjà.
- **Une voiture bute sur une jointure de boîtes trop courte** : son rond (rayon 1 m) doit tenir entier dans une boîte, et la jointure n'avait que 1,5 m. À pied rien ne se voyait. Règle : 3 m de recouvrement ; l'essai fait passer une voiture d'un bout à l'autre.
- **Vues lointaines** : triangles et sol de l'autre paquet, sommet pour sommet. Le retour a des textures de moitié (`demi`).
- **Façades** : angles nus de la rue de Rome habillés (`pans`) ; relief 2 sur les 34 premiers mètres côté sud.
- **Square** : houppiers et teintes par genre d'arbre du relevé (`essences`) ; on s'assied à deux par banc simple, 8 personnes assises dans le lieu dont 6 au square.
- **Carte (T471)** : le nom est posé au flanc de l'église (-605 ; 990). Au milieu de la place, à l'extrême ouest de la carte, il passait sous un bouton sur les petits écrans (`carte.test.ts`).
- **Pièces du retour** : chaque `repli-*` et chaque `loin-<enfant>-*` doit être nommé au catalogue, sinon il se dessine en double ; deux devantures l'étaient (`t455-raccord.test.mjs`).
- **Mesuré** (`lieu.mjs`, v1 puis v2) : 48 162 → 57 420 triangles, 28 → 34 appels, textures 21,2 → 22,5 Mio, 1 943 868 octets. Sommets au 1/128 m (4 mm au plus) et clarté du sol par pas de 4 (`pas`, `pas_sol`) : 130 Ko de moins, sans quoi l'ensemble des paquets passait les 15 Mo téléchargés du propriétaire (`paquets-poids.test.mjs`). `haussmann` : `haussmann.md`.
- **Traversée** jouée au clavier, rendu logiciel, de la rue Tronchet à l'église et retour, sans être posé en route : à pied 80 appels et 176 660 triangles au pire, en voiture 83 et 142 194 (sur les paquets finaux).

## T554, le Cercle national des armées et la caserne (26 déc.)

Premier cas de la règle `notables.md`. Rendu jusque-là en « immeuble militaire » courant, l'angle nord-est de la place nu et brun. Traits, cotes, sources : `docs/details-augustin.md`, « Édifices notables ».

- **Fichiers** : `cercle.py` (volumes), `atlas_cercle.py` (33 morceaux, 1024 × 416, rangés sous ceux des monuments dans la même image) : **aucun appel de dessin ni programme en plus**. Dans la fiche, deux `volumes` : genre `cercle` { `pied` : bout rue de Laborde, angle, départ et fin de l'avant-corps, angle, bout rue de la Pépinière ; `rayons` } et `caserne` { `pied`, `portes` : première travée des trois grandes portes }.
- **`Chemin` et `Ruban`** : une façade se déroule le long d'une ligne brisée aux angles arrondis (`bande`, `suite`, `corniche`, `relief`, `lucarne` à une position `s` en mètres et une saillie `e`). À reprendre pour toute rotonde ou tout pan courbe.
- **Pièges** : un mur mitoyen tiré de l'emprise passait devant l'avant-corps, qui dépasse des ailes (`_bouts` compte maintenant tous les pieds) ; des portes renfoncées de plus de 0,5 m sont un « mur invisible » pour le contrôle ; les boîtes d'ombre d'un immeuble en biais sont des bandes de 1,5 m rentrées de 0,9 m, sinon elles noircissent sa propre façade.
- **Repris aux immeubles ordinaires** : une souche par immeuble au lieu de deux (`souches_une` 1,5, dans la fiche), trois terrasses de café au lieu de quatre, atlas des monuments en qualité 82. Le long front vu de (-603 ; 997) cap 100 n'est qu'un fond plat de 60 triangles : rien à y gagner.
- **Mesuré** (`lieu.mjs`, v3 puis v4) : 1 954 192 puis 2 046 164 octets (98 %) ; 57 127 puis 58 878 triangles au pire (98 %) ; 33 appels, inchangé ; 20,8 puis 23,0 Mio de textures (96 %) ; 25 matériaux, aucun neuf. Il reste 1 122 triangles, 50 988 octets et 1,0 Mio.
- **Vu à la caméra du jeu** : de face à 30 m, les platanes en feuilles cachent le dôme, comme sur les photos de mai ; il se voit du carrefour et du parvis.
- **Essai** : `client/test/t554-cercle.test.mjs`, dont les cinq cas échouent sur le paquet v3.

## T570, les commerces (27 déc.)

Paquet v8. Tableau : `docs/details-augustin.md` ; noms : `commerces.md` ; pièces : `boutiques_boulevard.py`.

- **36 devantures, 33 commerces**, des deux côtés du boulevard et autour de la place : magasins connus (La Compagnie des Songes, Renaudot et sa petite voiture jaune, Aroma-Sphère, Monoprune, Nicodème, Voisinage), quatre cafés et brasseries à terrasse ou à store, quatre banques « Banque », une pharmacie. Trois terrasses inventées sont parties ; celles du Major Poivre, de la Brasserie Réglisse et du Café Augustelle sont au bon endroit.
- **Le paquet était plein** (58 627 triangles, 22,9 Mio, 2 031 876 octets). La place vient de :
  - `rdc_plat` : le front garde son dessin peint entre les commerces au lieu d'un rez-de-chaussée en volume (environ 9 000 triangles de moins que la première construction) ; les courts intervalles sont en pierre à refends, avec une porte ;
  - `caches.txt` : 3 086 triangles qu'on ne voit de nulle part (dos des monuments, noyaux d'immeubles, bords d'objets derrière leur voisin). **À refaire par `python3 tools/lieux/commun/caches.py augustin` quand le bâti change** : un triangle déplacé ne correspond plus et reste dessiné, donc un fichier périmé coûte des triangles, jamais un trou ;
  - `atlas_vide` : 392 rangs de l'atlas des façades qu'aucun mur ne lit, 2,1 Mio (296 rangs depuis T1312) ; qualité de l'image 80 au lieu de 86 ;
  - `relief_nu` au fond des rues de côté fermées (plus de 35 m de l'axe), et barrières basses à une seule face, celle de l'aire.
- **Pièges** : le test de visibilité part de toute l'aire et 4 m autour, à quatre hauteurs jusqu'à 7,5 m, tous les 3 m, et de la rue du voisin sur 120 m ; une caméra plus haute (vol) verrait des trous. Un lieu voisin qui relit ces murs remet les rangs ôtés (`atlas_serre.rendre`, appelé par `voisin.Paquet`).
- **Le mur de fond des façades (T284) passait devant l'intérieur des vitrines** : 55 cm derrière la pierre, pour des vitrines de 62 cm à 1,3 m ; le fond peint n'était vu de nulle part, et le jeu montrait du sombre. `Croisee.mailler_sol` le recule de 1 m derrière un commerce, comme sur le boulevard (T386), et l'arrête plus tôt aux deux bouts : au pan coupé, celui de la rue voisine traversait la boutique. `havre` v11 en profite.
- **Église, Cercle, caserne, chapelle** : rien de changé que ces faces jamais vues.
- **Non dessiné** : Café Grenat et ce qui suit s 560, au-delà de la barrière ; les commerces à louer ou en travaux.
- **Mesures** : v7 puis v8 : octets 2 031 876 puis 2 071 420 (téléchargés 1 549 042), triangles au pire 58 627 puis 59 477, appels 33 puis 36, textures 22,9 puis 23,0 Mio. Reste 523 triangles, 4 appels, 1,0 Mio, 25 732 octets : le prochain ajout doit en ôter.

## Limites

Teintes et formes d'arbres par genre à l'estime ; lampadaires à lanternes remplacés par des mâts simples ; sol plat. Le dos de la chapelle n'a pas été regardé. Temps d'image non mesuré, rien sur iPhone, jamais de nuit ni à plusieurs.

## T451 (26 déc.)

Façades de l'atlas sculpté, `relief` plafonné à 1,5 : 48 162 triangles (51 718 avant). À relief 2 partout, 77 573 : hors budget. T455 peut monter à 2 les fronts proches de la porte.

## T571 (27 déc.)

Paquet v9. Pignons taillés (`tronchet.md`, T571). Le dos des deux abris d'arrêt (y 139 et 284) était un panneau gris plein devant une vitrine ; c'est la glace des vitrines, déjà chargée : la vitre claire du Havre aurait coûté une texture (1 Mio) et 45 ko, au-dessus des deux plafonds. `caches.txt` refait. 2 073 056 octets (24 096 libres), 59 490 triangles au pire (510 libres), 36 appels, 23,0 Mio.

Paquet v10 (fusion du 27 déc.) : rebâti sur `haussmann` v17 ; trois triangles du repli en moins. 2 073 012 octets.

## T679 (27 déc.) : trois passages vers `pepiniere`, paquet v12

`carrefour` `["haussmann", "pepiniere"]` (`pepiniere`, `horsJeu`, est ignoré jusqu'à son ouverture). Trois annexes `garde` vers `pepiniere` (porte du parent, `arcade`, `rome`) : le bout fermé d'aujourd'hui reste la vue lointaine, la clôture grise du brouillon en travers de chaque bouche cède à une barrière (`ferme`, `barriere`), le reste part quand `pepiniere` est montré. Partage des fronts : `pepiniere.md`, « T679 ». Paquet découpé depuis la v11 (`--annexes`), pas rebâti.

- **Triangles.** La première découpe passait le plafond (60 624) : le sol taillé sur les bords d'une boîte de 400 m prenait 772 triangles. Boîte réduite au sol ouvert devant la porte (17,5 m), le reste trié par centre sous les immeubles ; barrière de la rue de la Pépinière sur le seul côté est de l'encoche (208 triangles) et `portee` 40 m (60 m pour les deux autres). **59 980 triangles au pire sur 60 000**, 2 078 968 octets (99 %) ; annexes 282 252 octets sur 400 000, 3,58 Mio sur 4.
- **Appels** : 43 au pire, à moins de 43 m de la porte de la rue de la Pépinière (exception écrite, `exceptions.mjs` : 42 avant, 55 au plus).
- **Limites.** La clôture grise du bord nord de l'encoche de la rue de la Pépinière reste debout, porte ouverte (son solide borde 10 m hors du passage). Rue de Rome, la clôture reste des deux côtés des 19 m ouverts. À 40 m (60 m) la clôture grise devient barrière rouge et blanche si `pepiniere` n'est pas encore là. Vues fermées du côté d'`augustin` : pas reprises après la dernière découpe.

## T682 (27 déc.) : bouche de la rue de la Pépinière élargie, paquet v14

Boîte d'aire de plus [-516,229, 915,426, 8,5, 9,6, 33,1] : le passage prend toute la chaussée. Rebâti en entier (8 min 25 s) après l'arrivée de `malesherbes` v9 (T683) : annexe `malesherbes` v6 (T683 avait pris le numéro v5), `pepiniere` v3, `arcade` et `rome` v2. La v13 et l'annexe `malesherbes` v3 réécrite sur place n'ont jamais été publiées. 2 079 076 octets, 59 996 triangles au pire sur 60 000, 43 appels, annexes 295 672 octets et 3,58 Mio. Détail et limites : `pepiniere.md`, « T682 ».

## T708 : paquet v15 (28 déc.)

Annexe `arcade` : un `oter` de plus retire le front de brouillon de (-317 ; 1097) à (-269 ; 1109), qui barrait la cour de Rome quand `pepiniere` est là. Annexe `malesherbes` v7 pour `malesherbes` v10, avec une petite barrière en (-437 ; 838). 59 965 triangles au pire, 42 appels. Détail : `pepiniere.md`, T708.

**v16** : la bande de pierre de la rue de Rome vers (-150 ; 1042) recule de 35 cm (`recule`), les barrières des portes `arcade` et `rome` suivent leur nouveau point. 59 967 triangles au pire. Détail : `pepiniere.md`, T708, suite.

## T710 : paquet v17, porte vers la rue Pasquier (28 déc.)

La rue Pasquier au sud du boulevard et l'est de la rue des Mathurins restent dessinées ici tant que `mathurins` n'est pas montré, puis partent (annexe `augustin-mathurins`, `garde`). Place trouvée sans toucher aux plafonds : relevé des triangles jamais vus repris des yeux des lieux voisins et ajouté à l'ancien, vue de repli du boulevard à 300 pixels au lieu de 180, `coupe.juste`. Les deux théâtres de la rue des Mathurins sont « faits » : c'est `mathurins` qui les dessine. 59 510 triangles au pire (59 967 en v16), 2 070 852 octets.
