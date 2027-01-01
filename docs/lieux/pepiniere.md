# Lieu `pepiniere` : historique

## T1340, la saleté des façades (1er janv., v21)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete` ; `pied_nu` pour le mur entre les vitrines.
- **Paquet** : 1 631 628 → 1 666 240 octets ; il reste 430 912 octets. 49 222 triangles, autant qu'en ligne ; mêmes maillages, textures et matériaux.
- **Mobilier** : 405 solides, rien d'ôté ni de déplacé. Devantures, intérieurs et photos identiques.
- **Pied de mur** : 396 triangles de mur au sol, tous éclaboussés. La caserne et le Cercle (grandes arcades) ont leur propre image, restée propre, comme à `augustin`.
- **Annexe `pepiniere-augustin` v7** : `augustin` a un atlas coupé (`atlas_vide`), et ses murs, vus d'ici, visaient l'atlas entier. Une fois leur matériau porté par l'annexe (B1733), chacun montrait un autre étage. `annexe._atlas_coupe` reconnaît que c'est le même dessin : l'annexe lit l'atlas d'ici, plus net, et n'en porte plus (173 688 octets).
- **Autres annexes** : `pepiniere-havre` v10, `havre-pepiniere` v11 (`havre` lui-même inchangé).
- **Portes**, clarté de la copie sur celle du vrai mur : `augustin` vu d'ici 1,14 → 1,00 ; `havre` vu d'ici 1,05 → 1,00 ; d'ici vu de `havre` 0,86 → 1,00.
- **Où regarder** : à l'ombre, au-dessus de « renaud », « Les Nouveaux Ra… » et « Paaf » ; au soleil, l'immeuble d'angle près de la gare.
- **Scintillement** en marche avant, sale / propre : 0,96 rive gauche, 0,98 rive droite.
- **Coût compté** en ligne contre sale : 20 textures, 27 maillages et 20 matériaux dans le paquet des deux côtés. Dans le jeu, 3 vues : mêmes 153 programmes ; chaque objet dessiné compté par son nom, seuls les passants diffèrent. Temps d'image non mesuré, décision du propriétaire (1er janv.).

## T585 (27 déc. 2026) : relevé et brouillon

Relevé : `docs/details-pepiniere.md`. Fiche : `tools/lieux/pepiniere/` (constructeur `croisee`, `proto` 13, voitures admises, `parent` `augustin`, `horsJeu`).

**Contrôle** (`node test/lieu.mjs pepiniere`) : paquet 1 103 508 octets (53 %), 822 512 téléchargés (51 %), 35 192 triangles au pire (59 %), 22 appels, 16,3 Mio de textures. Une exception (`exceptions.mjs`) : voitures garées absentes des trois premiers cinquièmes, la Pépinière étant à couloirs de bus.

**Porte** : (-508,1 ; 920,3), dans l'aire actuelle d'`augustin`, pour ne pas toucher à sa fiche.

**Restent**
- T586 : commerces du tableau (devantures du hasard aujourd'hui), consoles d'éclairage, couloirs de bus peints, édicule à juger.
- T591 : côté nord de y 0 à 67, la façade du Cercle et de la caserne n'est pas dans ce paquet (ombre seule, `volumes` `voisin`) : doublure à tirer d'`augustin` (`voisin.py`, `style.repli`). Les commerces réels sous cette façade (lignes à y < 67 du tableau) sont à poser dans `augustin` ou dans la doublure : à décider. Gare au bout de la rue, ouvertures et liens vers `havre` et `haussmann`.

**Non vérifié** : aucune photo (hôtes refusés par le réseau), donc teintes, enseignes et hauteurs à l'estime ; longueurs de devanture ; France Loisirs sans doute fermé ; noms neufs non cherchés ; iPhone.

## T586 (27 déc. 2026) : dessin, paquet v2

Constructeur propre `tools/lieux/commun/pepiniere.py` (sous-classe de `croisee`), commerces dans `boutiques_pepiniere.py` (62 clefs `p-…`, 54 enseignes). Détail et sources : `docs/details-pepiniere.md`, « T586 ».

**Contrôle** (`node test/lieu.mjs pepiniere`, v2) : OK. Paquet 1 591 268 octets (76 %), 1 187 751 téléchargés (74 %), 52 585 triangles au pire (88 %), 25 appels, 21,5 Mio de textures (89 %). Brouillon v1 : 53 %, 51 %, 59 %, 22 appels, 16,3 Mio.

**Choix**
- Le front du Cercle est dans ce paquet, maillage `pepiniere-cercle` (un appel, ton des murs dos au soleil), sur l'atlas des monuments réduit aux rangées lues puis aux trois quarts (768 × 501 au lieu de 1024 × 928 : 24,3 Mio de textures sans cela).
- Les commerces du pied du Cercle sont des commerces de ce lieu, dans ses maillages `pepiniere-boutiques-*`, toujours dessinés.
- Le relief des volumes tient en un maillage (`pepiniere-volumes`) : deux appels de moins.

**Pour T591**
- `pepiniere-cercle` double le front que dessine `augustin` : à mettre dans `catalogue.repli`, pour qu'il s'efface quand `augustin` est montré.
- Le Cercle d'`augustin` garde son café peint (`c-cafe`) au nu du mur, devant nos vitrines en retrait : à ôter chez lui le long de la rue (y -24 à 79 du repère d'ici), et lui donner nos commerces en panneaux (`du-voisin-commerces`).
- Réserve : il reste 11 appels sous 90 % et plus de 150 Ko, mais **1 415 triangles seulement sous 90 %, pas 3 000**. À reprendre avant le raccord : triangles jamais vus (`caches.py`, comme `augustin`), ou le relief des 65 devantures (11 500 triangles).
- Gare au bout de la rue, ouvertures et liens vers `havre` et `haussmann` : inchangé depuis T585.

**Non vérifié** : tout ce qui dépend d'une photo (voir le relevé) ; noms neufs non cherchés sur le web ; nuit ; temps d'image ; iPhone. Aucun test de rendu lancé ; six vues regardées (`--vue`).

## T597 (27 déc. 2026) : repris d'après photos, paquet v3

Détail, sources et limites : `docs/details-pepiniere.md`, « T597 ».

**Contrôle** (`npm run check -- --lieu pepiniere`) : tsc, lieu (pepiniere v3 : OK) et zones (233 essais) verts ; `docs` échoue sur `mathurins-v2.txt` seulement (T598). Paquet 1 588 624 octets (76 %), 1 186 025 téléchargés (74 %), 49 310 triangles au pire (82 %), 25 appels, 21,4 Mio de textures (89 %). v2 : 1 591 268, 52 585, 25, 21,5.

**Réserve sous 90 %** : 4 690 triangles, 298 Ko, 11 appels. Payé par `caches.py` (2 042 triangles jamais vus, `tools/lieux/pepiniere/caches.txt` ; réduit à 4 par T892) et l'atlas du Cercle à 70 % (717 × 468).

**Fait** : 75 commerces d'après photos (66 lignes vues), bordure du couloir de bus, deux enseignes de la rue de Rome éclaircies pour se lire à 8 m.

**Restent**
- Vue de la cour de Rome sans `havre` chargé (bulle, gare), front du Cercle en `repli`, café peint du Cercle d'`augustin` : T591, inchangé.
- Immeuble plat du côté sud (y 28 à 85) dessiné comme ses voisins ; drapeau du consulat, bannières verticales (hôtels, fleuriste) et enseignes en drapeau des banques non dessinés.
- Métro : candélabres, enseigne et sens de la descente non vus sur photo.
- Noms : INPI et recherche nom par nom, à la main.

**Non vérifié** : nuit, temps d'image, iPhone ; aucun test de rendu ni vitest entier lancé ; six vues regardées à 4 et 8 m.

## T605 (27 déc. 2026) : dernières retouches, paquet v4

Détail et limites : `docs/details-pepiniere.md`, « T605 ». Noms de T604, hachures à la place du mot BUS, enseigne du hall d'automobiles en noir et blanc, enseignes en drapeau des banques, quatre bannières verticales, drapeau uni du consulat, immeuble plat du côté sud.

**Contrôle** (`npm run check -- --lieu vignon pepiniere`) : tsc, docs, lieu (pepiniere v4 : OK) et zones (238 essais) verts. Paquet 1 586 408 octets (76 %), 1 184 658 téléchargés (74 %), 49 018 triangles au pire (82 %), 25 appels, 21,4 Mio de textures (89 %). v3 : 1 588 624, 1 186 025, 49 310, 25, 21,4.

**Réserve sous 90 %** : 4 982 triangles, 301 Ko (255 Ko téléchargés), 11 appels.

**Restent** : T591 inchangé (cour de Rome sans `havre`, front du Cercle en `repli`, café peint du Cercle d'`augustin`) ; métro non vu sur photo ; `caches.txt` non refait (le bâti change peu : l'immeuble plat perd ses balcons).

**Non vérifié** : nuit, temps d'image, iPhone ; aucun test de rendu ni vitest entier lancé ; aucun essai vitest propre à ces retouches.

## T606 (27 déc. 2026) : porte de la cour de Rome vers `havre`, paquet v5 et annexe

**Fait.** `catalogue.liens` : `havre`, porte (-260,6 ; 1082,15), le bord sud-ouest de la boîte de la rue Saint-Lazare de `havre`. Annexe `pepiniere-havre-v1` : barrière en deux pans (bout de la rue de la Pépinière, 17 m ; côté nord-ouest, 10,6 m), vue lointaine de la cour de Rome tirée du paquet de `havre` (gare, immeubles, sol dallé). `havre` porte l'annexe inverse (`havre.md`, « T606 »). Le lieu reste `horsJeu`.

**Le carrefour n'est pas une rue droite.** L'aire de `havre` entre en coin dans la nôtre (son angle sud est au milieu de la chaussée de la rue de Rome) et les deux feuilles de sol couvrent tout le carrefour. Le partage, le même des deux côtés : à `havre` ce qui est au nord-est de la ligne de la porte et au nord du bord nord de la rue de Rome (plus 1 m), avec la place en triangle entre les deux rues ; à nous le reste. Chaque paquet range dans son bout fermé son sol de l'autre côté (coupé net, `contours`) et ses objets (`oter`) : barrières de ville du bout et du coin, fausse gare et faux immeubles du nord chez nous ; barrières, deux autocars et façades à l'estime chez `havre`. Champs : `moteur.md`, « Gate annexes ».

**Mesuré** (`node test/lieu.mjs pepiniere`, v5) : OK. Annexe 93 204 octets (23 % des 400 000 du lieu), 0,42 Mio de textures (l'atlas des façades de `havre` est le nôtre à l'octet près : pris entier, il ne pèse rien ; à demi-taille l'annexe faisait 371 248 octets et 3,88 Mio), 2 799 triangles, 5 appels. Bout fermé : 1 671 triangles. À portée de la porte : 30 appels (25 avant), 50 496 triangles au pire. Vues regardées, voisin fermé puis ouvert, des deux côtés : 75 appels et 160 819 triangles au plus.

**La porte vers `haussmann` ne peut pas exister** (mesuré, règle `catalogue` sur le point du plan (-111 ; 992)) : « porte hors de l'aire de haussmann ». Le bout sud de la rue de Rome est à 15,2 m de l'aire de `haussmann` au plus près et 64 % de sa boîte est dans celle d'`augustin`, dont la porte (-78,8 ; 1001,4) est 33 m plus à l'est. C'est donc un **troisième passage vers `augustin`** (`liens` avec `nom`), à faire avec les deux autres. Conséquences à prévoir alors : ce passage est à 184 m de la porte de la cour de Rome, en vue le long de la rue de Rome (la règle veut 210 m, ou 70 m et cachées) : `carrefour` dans `pepiniere` ; il est à 34 m de la porte d'`augustin` vers `haussmann` : `carrefour` `["haussmann", "pepiniere"]` dans `augustin`, et non dans `haussmann` comme l'écrit `rues-liaison.md`. Aucune annexe n'est donc ajoutée à `haussmann`.

**Restent**
- **Défaut vu, à corriger avant d'ouvrir le lieu** : le bout nord-est de notre îlot du côté nord-ouest (vers (-290 ; 1073)) est un pignon beige sans fenêtres. On ne le voyait pas de nos rues ; de la cour de Rome il se voit, porte ouverte (grande plaque beige à côté d'un immeuble étroit) comme fermée (la vue lointaine n'en garde que la plaque, qui semble flotter). `havre` y montrait jusqu'ici une façade à fenêtres, à l'estime, qui part avec son bout fermé. À faire dans notre paquet principal : une façade sur ce pan (`pans`), puis refaire les deux annexes.
- La barrière fermée n'a été vue qu'à 61 m et plus (en deçà, le voisin se charge) : jamais de près.
- Les trois passages vers `augustin` (Pépinière, Arcade, bout sud de la rue de Rome), puis ôter `horsJeu`. Il reste à leurs annexes 306 796 octets et 3,58 Mio ; celle de l'Arcade est à 117 m de la cour de Rome : les deux se dessinent ensemble au milieu de la rue de Rome.
- Quatre potelets de `havre` (copies, que la découpe ne sait pas ôter) restent plantés sur 3,5 m dans l'embouchure de la rue de Rome, avec leur solide.
- La pointe de l'îlot entre la rue de Rome et la rue Saint-Lazare est dessinée par moitiés (notre front sud, celui de `havre` au nord) : raccord des toits non regardé de près.
- La vue lointaine ne garde pas les barrières de ville ni les potelets du voisin (trop fins pour le seuil).

**Non vérifié** : nuit, temps d'image, iPhone, porte passée en voiture, annexe en échec sur un vrai réseau ; aucune suite de rendu ni vitest entier.

## T671 (27 déc. 2026) : l'îlot au nord de la rue du Rocher vu de la cour de Rome, paquet v6

**Ce qu'était la plaque.** Pas un pignon de notre paquet : le pignon que `havre` dresse entre deux maisons de son front de la rue de Rome (côté ouest, face à la gare), de 12 m au faîte. La découpe de T606 cachait à l'ouverture les 17 premiers mètres de la première maison (22,7 m) et gardait le reste ; chez nous ce front ne comptait que 4,8 m, ôtés par `caches.txt` (jamais vus de nos rues). Porte fermée, la vue lointaine de `havre` s'arrêtait 20 m à droite de l'axe (`zone`) : rien de l'îlot, et le même pignon flottait.

**Fait.**
- `style.pans` : le front de la rue de Rome de l'angle (-315,7 ; 1098,6) à (-331,81 ; 1114,64), 22,7 m, soit la première maison de `havre` au centimètre ; `style.fronts_au_voisin` écarte les 4,8 m que le relevé y donnait. Façade en relief à la hauteur de l'îlot (23 m, comme son bout de 8 m), combles joints à l'angle sans pignon entre eux (vu sur image), rez-de-chaussée à arcades comme la maison suivante de `havre`. Au-dessus de nos 23 m, le pignon de `havre` (26,1 m) ferme sa maison.
- `annexes[havre].oter`, cinquième contour : la chaussée de la rue de Rome devant ce front. Le bout du faux front de gare (bord du relevé) y restait debout, en travers de la rue ; il part avec le bout fermé (1 679 triangles au lieu de 1 675).
- Chez `havre` (`havre.md`, « T671 ») : la première maison part entière à l'ouverture, la vue lointaine prend l'îlot.

**Mesuré** (`node test/lieu.mjs pepiniere`, v6) : OK. 1 599 764 octets (1 592 608 en v5), 49 181 triangles hors modèles (48 072), 51 597 au pire à portée de la porte (50 496), 30 appels. Annexe `pepiniere-havre-v2` : 93 184 octets (23 % des 400 000), 0,42 Mio, 2 799 triangles. Il reste aux trois annexes vers `augustin` 306 816 octets et 3,58 Mio. Vues, porte fermée puis ouverte, mêmes poses avant et après : 0 erreur de page, 76 appels et 144 422 triangles au plus (douze vues, rendu logiciel).

**Regardé, non corrigé.**
- **Pointe de l'îlot entre la rue de Rome et la rue Saint-Lazare** (face ouest, de (-215,2 ; 1099,8) à (-212,5 ; 1070,3)) : le raccord se voit. La moitié nord est à `havre` (façade à plat, comble sans lucarnes), la moitié sud à nous (relief, lucarnes) : le comble change de dessin au milieu de la face, vers y 1084, là où passe le partage du carrefour. À l'angle sud, une bande de pierre nue de 3 m environ, sombre, monte du sol au comble avec un pignon clair au-dessus. À faire : donner la face entière à un seul des deux paquets (contours `oter` des deux fiches), puis voir l'angle.
- **Quatre potelets de `havre`** dans l'embouchure de la rue de Rome : la découpe sait les ôter (`retirer`, T607), essayé : le contrôle de `havre` trouve alors 12 cases d'arrêt sans rien de dessiné à 1,2 m, porte fermée. Ils ferment donc le bord de son aire ; laissés, avec le solide du quatrième.
- Le rez-de-chaussée du nouveau front n'a pas de commerce (le relevé n'en donne pas de ce côté).

**Non vérifié** : nuit, temps d'image, iPhone, porte passée en voiture ; aucune suite de rendu ni vitest entier.

## T675 (27 déc. 2026) : la pointe entre la rue de Rome et la rue Saint-Lazare, paquet v7

**Ce qu'étaient les deux défauts.** Un seul immeuble du relevé (7 niveaux), dessiné par les deux paquets. Sa face ouest (29,6 m, de (-215,2 ; 1099,8) à (-212,5 ; 1070,3)) était coupée vers y 1084 par le partage du carrefour : moitié nord à `havre` (à plat, comble sans lucarnes), moitié sud à nous (relief, lucarnes, une devanture à cheval sur la coupe). La bande nue de l'angle sud et la « bande beige sans fenêtres » vue au retour vers la gare sont la même chose : l'angle arrondi du relevé (six points sur 7 m), que le brouillon laisse sans façade ; on y voyait le noyau plein de l'immeuble (`volumes`, 22,7 m), 70 cm en retrait, et au-dessus le pignon sud de la maison de la face ouest.

**Fait.**
- **La face ouest et son comble sont à `havre`, dans tous les états** (porte fermée : sa vue lointaine, tirée de son paquet ; ouverte : son paquet). Choisi plutôt que l'inverse parce que la face donne sur la cour de Rome, qui est son sol, et que sa vue lointaine de nous ne voit pas ce côté (plus bas). `annexes[havre].oter`, sixième contour : la moitié sud de notre maison, de 1,2 m devant la face à 8,6 m derrière, jusqu'à 25 cm au sud de son pignon (pignon et comble compris). Notre devanture de la face ouest part avec.
- **Angle sud : un pan coupé**, `style.pans`, de (-212,5 ; 1070,3) à (-210,9 ; 1065,1), 5,44 m : la corde de l'arrondi du relevé (qui s'en écarte de 0,17 m au plus), du bout de la face ouest au début de notre front de la rue de Rome. Façade en relief à la hauteur de l'immeuble, deux travées, balcons, lucarne, une devanture ; son comble rejoint celui de la rue de Rome. Aucune photo regardée ne montre cet angle : ordonnance à l'estime.
- Chez `havre` : `havre.md`, « T675 ».

**Mesuré** (`node test/lieu.mjs pepiniere`, v7) : OK. 1 600 592 octets (1 599 764 en v6), 51 472 triangles au pire (51 597), 30 appels. Bout fermé : 1 869 triangles (1 679). Annexe `pepiniere-havre-v3` : 93 060 octets (93 184), 0,42 Mio, 2 799 triangles ; il reste aux trois annexes vers `augustin` 306 940 octets et 3,58 Mio. Dix-neuf vues, porte fermée puis ouverte, des deux côtés (les douze poses de T671 et sept nouvelles, de près) : 0 erreur de page, 77 appels et 154 741 triangles au plus (rendu logiciel).

**Regardé.** Porte ouverte, du retour vers la gare, de la rue de Rome et de la cour : une seule ordonnance et un seul comble sur toute la face, l'angle sud a ses fenêtres. Le pan (relief, lucarnes) touche la face de `havre` (à plat, sans lucarnes) à 12° près : le changement de dessin se lit comme deux maisons, à l'angle et non plus au milieu d'une face. Porte fermée de notre côté (64 m) : face entière.

**Reste, non corrigé : `havre` seul, porte fermée, vu de la cour de Rome** (pose (-272 ; 1143), à 62 m de la porte). Avant : la moitié sud de la face manquait, un pignon, un pilier et un triangle flottaient. Après : la face est entière, mais il flotte encore, à droite de la pointe, un triangle de noyau d'un îlot de la rue de Rome et, sous la corniche du pan, des dessous de balcon (10 m² en huit triangles) : le pan lui-même n'y est pas. Cause : la vue lointaine de `havre` ne garde que ce que voient ses yeux (`yeux` [40, 110, 60], tournés vers un point à 40 m derrière la porte) ; la cour de Rome est à côté de la porte et la pointe 32 m en deçà de son plan, donc hors de leur champ. À faire : un champ de fiche qui garde les triangles du voisin pris dans des contours, quoi qu'en voient les yeux (`voisin.au_loin`, outil commun), avec les triangles que `havre` n'a pas (240 de libres).

**Non vérifié** : nuit, temps d'image, iPhone, porte passée en voiture ; aucune suite de rendu ni vitest entier.

## T679 (27 déc. 2026) : les trois passages vers `augustin`, paquet v8 et trois annexes

**Fait.** `catalogue.liens` : deux passages de plus vers `augustin`, `arcade` (-190,6 ; 988,1) et `rome` (-110,5 ; 1008,9), normale (-0,2453 ; 0,9694) : le plan de chacun est le bord nord de l'aire du boulevard, et non l'axe de la rue (15° d'écart rue de l'Arcade). Le premier passage reste la porte du parent, rue de la Pépinière. Règle `catalogue` : OK sans `carrefour` ici (les portes vers `havre` et `augustin` ne sont pas en vue l'une de l'autre selon elle) ; `augustin` porte `["haussmann", "pepiniere"]`. Le lieu reste `horsJeu`.

**Trois annexes vers `augustin`, toutes `garde`** (le bout fermé sert de vue lointaine, aucune texture). Partage, le même dans les deux fiches : à `augustin` les fronts du boulevard, leurs toits et le pan coupé de l'angle ouest de l'Arcade ; à nous les fronts des rues de côté dès le coin. Nos copies des fronts du boulevard (devant le plan, plus deux contours `oter` par passage jusqu'à 13,5 m derrière) partent quand `augustin` est montré. Rue de la Pépinière : plus de plan, des boîtes `retirer` ; le Cercle militaire est coupé au plan de la porte (côté place à `augustin`, côté rue à nous, avec nos commerces) ; l'îlot mince au sud est partagé à 10 m de l'axe (son front sur le boulevard à `augustin`).

**Leçons de T673, trouvées aux trois passages.** Le brouillon avait fermé chaque bout d'aire planté dans le boulevard : barrières rouges et blanches (`zone-borne`) et potelets, solides, jusqu'à 21 m dans l'aire d'`augustin` rue de Rome. Rangées `ferme` (elles cèdent à la barrière) ; 72 solides et les potelets d'au-delà des portes ôtés (`coupe.marge` 0). Porte fermée, une barrière en U suit le bout de l'aire (`barrieres` : 416 triangles rue de l'Arcade, 1 040 rue de Rome) ; rue de la Pépinière, la `porte` du paquet sert. Aucune voiture garée de `vie.garees` à moins de 15 m d'un passage (plan des deux paquets).

**Mesuré** (`node test/lieu.mjs pepiniere`, v8) : OK. 1 620 968 octets (77 %), 53 856 triangles au pire (90 %), 32 appels, textures 21,4 Mio. Annexes : 107 704 octets sur 400 000, 0,42 Mio (celle de `havre` inchangée, 93 060 ; `augustin` 240, `arcade` 5 036, `rome` 9 368).

**Sonde** (hors du dépôt, rendu logiciel, 844 × 390, catalogue ouvert le temps de la construire puis refermé ; poses pour amener le joueur à Saint-Augustin, aucune à travers une porte éprouvée). À pied aux touches : Rome, Arcade, Pépinière, cour de Rome, chacune aller et retour, douze trajets, **0 arrêt**, 0 erreur de page, au plus 109 appels et 199 981 triangles ; `pepiniere` ouvert 0,1 s après l'arrivée devant le passage de la rue de Rome. Vues ouvertes de face, en biais et de dos : 60 à 107 appels, 114 759 à 195 979 triangles. `augustin` coupé au réseau, de nos rues : 26 à 43 appels, 52 505 à 117 918 triangles ; barrière rouge et blanche à chaque bout, plus de clôture en travers, ni trou de ciel ni mur flottant à cette taille d'image.

**En voiture, aux touches : pas fini.** Roulés sans arrêt : boulevard → rue de Rome par le passage `rome` ; `havre` → cour de Rome → rue de la Pépinière → Saint-Augustin par la porte du parent, deux fois (119 appels et 190 336 triangles au plus). **Pas roulés** : `rome` vers le boulevard, `arcade` dans les deux sens, la rue de la Pépinière en entrant, la cour de Rome en sortant. La voiture s'est coincée à la jonction de la rue de Rome et du bout nord de la rue de l'Arcade, en (-221,1 ; 1050,6), cinq arrêts sans en sortir (les deux boîtes de l'aire ne se recouvrent là que sur un coin : à regarder, pilote ou aire), puis sur le boulevard en (-472 ; 893,9) : les trajets suivants n'ont pas eu lieu.

**Limites, à reprendre.**
- Rue de la Pépinière, la bouche n'est ouverte que sur ses 11 m sud : l'aire d'`augustin` n'atteint pas les 7 m nord. Deux panneaux rouges et blancs du brouillon y restent, à côté de la clôture grise d'`augustin` qui s'avance de 5,8 m dans la rue (vus porte ouverte, de la place). À faire : élargir l'aire d'`augustin` (paquet à rebâtir).
- `augustin` non chargé, la place Saint-Augustin vue de la rue de la Pépinière est un front à l'estime qui cache l'église. Une vraie vue lointaine tirée d'`augustin` tient dans le reste des annexes (292 296 octets, 3,58 Mio) : pas faite.
- À l'ouverture, les fronts du boulevard changent de dessin (les nôtres à l'estime, ceux d'`augustin` avec ses commerces), de même le côté rue du Cercle vu d'`augustin`. Toits en double possibles aux angles ; couture du Cercle au plan de la porte non regardée de près.
- Pas de `carrefour` dans `pepiniere` : ajouté par T708.

**Non vérifié** : nuit, temps d'image, iPhone, deux téléphones ; aucune suite de rendu ni vitest entier.

## T682 (27 déc. 2026) : bouches ouvertes, paquet v12 (`augustin` v14)

**Bouche de la rue de la Pépinière.** L'aire d'`augustin` a une boîte de plus et la bouche s'ouvre sur toute la chaussée ; une barrière rouge et blanche de 19 m la ferme. De notre côté, les bordures du relevé s'arrêtaient 10 m avant la porte : la chaussée, cherchée de proche en proche entre les bordures, débordait et tout y était d'enrobé, trottoirs compris. `style.bordures` reprend les 14 lignes qui manquaient dans le relevé d'`augustin` : les deux trottoirs vont jusqu'à la porte. Le revêtement change encore à la porte (enrobé chez nous, pavés chez `augustin`).

**Vraie vue lointaine de Saint-Augustin** (`annexes[augustin]`, plus de `garde`) : la place, ses arbres et ses fronts viennent du paquet d'`augustin`, textures de façade au quart, les autres à demi (`demi` peut être une table { texture : diviseur }, `voisin.py`). 289 308 octets, 2,47 Mio, 2 826 triangles. L'église y est, mais de la rue le Cercle militaire la cache : elle ne se voit qu'une fois sur la place.

**Cinq défauts trouvés en marchant et en roulant, que T679 n'avait pas vus :**
- *Une bande de sol manquait* (0,51 m, le ciel à travers) sur toute la largeur des passages `arcade` et `rome`. Les plans des deux portes sont parallèles mais décalés de 0,515 m, et chaque découpe (`large` 200) prenait le sol au-delà de l'un **ou** de l'autre. `coupe.depuis` 0,515 à la porte `rome` : les deux plans n'en font qu'un.
- *La moitié des fronts de la rue de l'Arcade sur 25 m n'était à personne* (on voyait les noyaux nus) : les contours `oter` de la porte `rome` couraient jusqu'à la rue de l'Arcade. Arrêtés à 4 m du coin.
- *Quatre angles sans façade* : `style.pans`, six pans (pointe Arcade / Rome, angle Rome / boulevard, îlot mince de la place, coin est de l'Arcade).
- *Neuf potelets posés par la fiche barraient la rue de l'Arcade* au débouché de la rue de Rome (ils bouchaient un bord d'aire) : c'est là que la voiture de T679 s'était coincée. Ôtés (deux restent au coin du trottoir) et la boîte de l'aire allongée de 5,5 m.
- L'autre arrêt de T679, (-472 ; 893,9) sur le boulevard, est la rangée d'arbres du trottoir : la route du pilote passait dedans.

**En voiture, manche tactile, poursuite pure, catalogue ouvert le temps d'une construction** : les huit sens des quatre portes, **0 arrêt**. Au plus 130 appels et 242 621 triangles (demi-tour Rome / Arcade, en (-211 ; 1025)). Un premier essai du trajet boulevard vers l'Arcade a fini en explosion : cinq chocs avec la circulation du boulevard en (-263 ; 950), sans rapport avec les portes ; repris depuis (-222 ; 959).

**À pied** : 89 vues tous les 25 m, à 4 et 8 m des fronts, des deux côtés des trois rues (rue de Rome sur la v9), puis 14 vues des endroits repris.

**Mesuré** : `pepiniere` v12 1 607 528 octets ; `augustin` v14 2 079 076 octets, 59 996 triangles au pire sur 60 000, 43 appels. Essai : `t682-bouches.test.mjs` (sol, fronts, passage d'une voiture), qui échoue sur les trois cas avec les paquets de T679.

**Limites.**
- Porte fermée, vu du boulevard : une bande beige de 2,6 m au coin est de l'Arcade (noyau d'`augustin`, à qui il reste 4 triangles). Porte ouverte, notre pan la couvre.
- Le triangle de trottoir entre la rue et le boulevard, devant l'îlot mince, n'est pas praticable : `augustin` le borde de clôtures noires, dont un bout isolé de 3 m vers (-505 ; 910).
- À l'ouverture, les fronts du boulevard changent encore de dessin : pas repris, faute de triangles chez `augustin`.
- Non vérifié : nuit, temps d'image, iPhone, deux téléphones ; aucune suite de rendu ni vitest entier.

## T708 (28 déc. 2026) : fusion sur la base et corrections de la relecture, paquet v13 (`havre` v19, `augustin` v15)

**Fusion.** `havre` repart de la v17 de `main` : la porte, l'ouverture et l'annexe `pepiniere` y sont remises (v19, annexe v6). 44 appels au pire (39 pour le paquet seul) : exception écrite pour un lieu à plusieurs portes. `horsJeu` est ôté de `pepiniere` seulement.

**Causes trouvées.**
- *Façade manquante rue de Rome, côté sud* : le second contour `oter` de l'annexe `arcade`, trop long, coupait aussi ce front. Raccourci ; l'angle a son pan dans les deux états.
- *Gare absente porte fermée* : la vue de loin ne la regardait que depuis la porte. `yeux_aussi` ajoute des yeux dans nos rues, `paires` garde un panneau de façade entier dès qu'une moitié se voit, `fin` garde le bas de la gare. L'hôtel reste à l'ombre dans les deux états (`fondre` ôté).
- *`havre` demandé trop tard* : `augustin` gardait sa place tant que sa porte `rome` était à moins de 150 m. `carrefour: ["augustin", "havre"]` : `havre` est demandé à 58 à 61 m de sa porte en venant du boulevard (22 m avant), ouvert à 33 à 45 m, sans attente.
- *Mur gris en travers de la cour de Rome* : un reste du brouillon d'`augustin`, visible depuis que les deux voisins restent montrés ensemble. Ôté quand nous sommes là.
- *Porte `rome` fermée* : l'angle sud a une façade, le sol de la place au nord-est ne part plus avec le bout fermé.

**Commerces.** Assurance, intérim, conseil, banque, consulat et locaux fermés ont chacun leur vitrine. Terrasse de la rue de Rome : 11 chaises en vrais sièges, devant libre (`style.sieges`). `notables.json` : 11 entrées tranchées, gare et Cercle compris.

**Mesuré** (paquets photos et personnages chargés, rendu logiciel) : `pepiniere` 1 626 576 octets, 54 539 triangles au pire, 38 appels ; annexes 377 984 octets sur 400 000. Quatre portes à pied et en voiture dans les deux sens : aucun arrêt à une barrière ; au plus 140 appels et 246 954 triangles par vue. À pied, trois arrêts contre une corbeille et un pavillon, sur le trajet droit de la sonde. Un trajet en voiture a fini en explosion après neuf chocs avec la circulation du boulevard ; refait, zéro choc.

**Essais** : quatre cas de plus dans `t682-bouches.test.mjs` ; trois échouent sur les paquets de T682, celui du `carrefour` n'a pas été passé sur l'ancien catalogue.

**Limites.**
- Porte de `havre` fermée, le bout de la rue Saint-Lazare montre un horizon nu, vu du biais nord.
- Un seul siège a été offert à la sonde ; elle n'a pas dit pourquoi les autres ne l'étaient pas (des passants assis en occupaient plusieurs).
- Non vérifié : nuit, temps d'image, iPhone, deux téléphones ; aucune suite de rendu ni vitest entier.

### T708, suite : essais de portes et de pignons rouges sur GitHub, paquet v14 (`augustin` v16, annexe `havre-pepiniere` v7)

- **Pan nu sur une façade** (`t571-pignons`) : la bande de pierre du brouillon d'`augustin`, de 23 à 26,3 m, rue de Rome vers (-150 ; 1042), était 17 à 27 cm devant nos lucarnes. Elle porte la clé `/voisin` : elle reste porte fermée et part quand nous sommes montrés. Elle recule de 35 cm (`recule`, champ d'annexe : [polygone, dx, dy], pans de pierre seulement) ; rien n'est ôté.
- **Voiture au-delà de la barrière** (`t550-portes`) : `portes.ts` cherche le bord de l'aire jusqu'à 6 m derrière le point de la porte. Notre aire allait à 8,8 m côté `havre` et à 20 m rue de Rome : le frein visait 6 m, et une voiture tapait le bord de l'aire à pleine vitesse rue de Rome (choc de 13,2). Le message « 2,8 m » est un dépassement, pas un arrêt trop tôt. L'aire finit maintenant à 5,65 m côté `havre` et à 5,8 m rue de Rome, où une boîte tournée à 14,2° met le bout parallèle à la porte.
- **Points des portes** glissés le long du même plan pour garder 20 m d'élan : `arcade` (-193,02 ; 987,48), `rome` (-112,43 ; 1008,41).
- **Barrières de ville du bout côté `havre`** : reculées avec l'aire, elles restaient porte ouverte ; le contour `oter` les suit. `t606` lit ce bout au catalogue au lieu de le tenir en dur.
- **Comptes d'étapes** de `t550-conduite`, mesurés : `pepiniere` 2 428, `augustin` 1 421 (1 240 avant), `havre` 2 516 (2 380 avant).

### T892 : les faces que seuls les voisins voient, paquet v17 (annexes `havre` v7, `augustin` v6, `havre-pepiniere` v8)

- **Le défaut** (celui de Marigny, T855) : `caches.txt` n'avait été jugé que depuis nos rues. Deux trous se voyaient à la caméra du jeu : une bande de mur de la caserne, (-327 ; 976) à (-316 ; 979), h 12 à 19,9 m, depuis `augustin` à (-321 ; 951,7) ; des joues de lucarnes et bouts de pente du toit vers (-315 ; 1075), h 23 à 28 m, depuis `havre` à (-295 ; 1099) et (-310 ; 1128). On y voyait le ciel.
- **Réparé** : la liste ne garde plus que 4 triangles (elle en ôtait 1 914 du paquet) ; tout le reste est dessiné. `style.caches.tenus` couvre le lieu sauf un coin : le dos de mur de (-48 ; 999) à (-45 ; 1 001), dessiné porte d'`augustin` fermée seulement, qui tombe dans la rue de `haussmann` (`t715-murs` le refuse).
- **`vus_de` essayé, écarté** : refaite avec `havre`, `augustin`, `haussmann` et `mathurins`, la liste ôtait encore des dos de mur vus de `havre` vers (-330 ; 1112), cachés par le bout fermé côté `havre`, qui n'est pas dessiné porte ouverte.
- **Coût** : 50 530 triangles dans le paquet (48 642 en v16) ; au pire 55 405 sur 60 000 ; appels 38 sur 40, inchangés ; 1 628 940 octets sur 2 097 152 (1 623 228 en v16). Temps d'image non mesuré.
- **`havre-pepiniere` v8** : la vue que `havre` a de nous est tirée de notre paquet, elle a changé (9 triangles de moins, 13 de plus, jusqu'à 257 m²). `pepiniere-augustin` v6 a changé aussi : environ 20 triangles, 384 m² qui ne sont plus couverts, dont le dos de l'église ; rien de visible sur 150 vues de relecture. Le nouveau relevé a retiré une borne à (-355,35 ; 1011,93), un poteau reste à 0,75 m, et déplacé une corbeille de 0,4 m vers (-490,7 ; 923,5).
- **Relevé du jour** : une pièce de mobilier de rue en moins (22 triangles, un solide), sans rapport avec la réparation.
- **Essai** : `client/test/t892-pepiniere.test.mjs`, rouge avec le paquet v16.
