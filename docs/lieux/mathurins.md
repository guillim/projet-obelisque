# Rue des Mathurins (lieu `mathurins`)

Relevé et cotes : `docs/details-mathurins.md`. Demande : `rues-liaison.md`.

## T1311, la saleté des façades (1er janv., v12)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Rues des Mathurins et Pasquier. L'image du mur est au bit près celle de `garnier`, `fayette`, `capucines` et `montmartre`.
- **Paquet** : 1 173 280 → 1 205 916 octets (902 702 téléchargés) ; mêmes 16 maillages, 37 224 triangles et 13 textures.
- **Bâti propre**, il ne redonne pas le v11 publié : 1 173 036 octets, mêmes triangles dans un autre ordre, et une corbeille passée de (−100,9 ; 914,25) à (−99,4 ; 914,79), cause non établie.
- **Pied de mur** : 434 triangles de mur au sol, tous éclaboussés, avec `pied_nu` (`fiche.md`).
- **Portes** : aucun mur commun avec `tronchet`, dont les deux angles sont salis aussi. `augustin` est sali depuis T1312 (sa copie ici : 0,90 → 1,03 de la clarté du vrai mur). Au moment de T1311 il était propre : la limite tombait au coin de la rue Pasquier (« Aroma-Zen », immeuble clair) ; on y voit un immeuble sans coulures, pas de trait (7 triangles de mur communs, 6 % d'écart).
- **Où regarder** : rue des Mathurins, toute à l'ombre : « Les Mathurins », « Shikoku », « Trajan ». Rue Pasquier, au soleil : « Raynaut », « Plume & Bille ». Au coin des deux rues, les coulures sous les appuis se lisent le plus, deux par fenêtre au-dessus des boutiques. Elles passent le bandeau et mordent sur le haut des cadres de ces boutiques peintes : c'est la règle de `salete.py` (`immeuble`, rangée du bas), avec le même effet à `garnier` et `haussmann` ; au plus sombre, entre bandeau et boutique, il reste 44 % de la clarté du mur propre ici comme à `haussmann`.
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre le paquet publié) : porte − 0,4 %, soleil − 0,6 %, ombre − 0,6 % (48 paires). Appels 93 → 91, 82, 70 → 72. Un premier passage à l'ombre (24 paires) donnait + 3,6 %, mais l'ancien paquet n'y dessinait que 57 appels et 89 039 triangles contre 133 962 au second passage : vue incomplète d'un côté, écartée.
- **Scintillement**, sale / propre : 0,96 au soleil, 0,93 à l'ombre.
- **Essai** : `t1270-salete.test.mjs`, rouge sur v11. Pas vu sur un vrai téléphone.

## T587, le brouillon (27 déc.)

Paquet v1, `horsJeu` (porte pas encore ouverte), `parent` `tronchet`, `proto` 13, voitures admises. Brouillon style `rue` tenu à la main dans un repère tourné (`style.repere`), rien de dessiné à la main.

- **Aire** : 204 m sur 9,25 m, amorces de 3 m dans les rues Greffulhe et de l'Arcade, fermées par des barrières.
- **Maisons** : 27 dans `style.fronts`, étages d'après les volumes de la Ville, corniches à l'estime.
- **Outil** (`commun/brouillon.py`, sans effet sur les autres lieux) : `garees_cote` (-1 : voitures d'un seul côté), `garees_axe` (bordure proche de l'axe admise), `garees_plus` (places ajoutées [x, y], cap local en 3e valeur depuis T801 pour un tronçon de biais).
- **Mesuré** (`lieu.mjs --neuf`, paquet rendu) : 840 180 octets (40 %), 19 103 triangles au pire (32 %), 22 appels, 15,7 Mio de textures (66 %). Vues de jeu : 49 à 57 appels, 64 000 à 85 000 triangles.
- **Exception** `catalogue` : porte à 23 m de celle de `haussmann`, jusqu'au carrefour (T582).
- **Reste (T588)** : les 24 commerces, les deux théâtres, consoles au lieu de rien (`mats` vide), bornes au pas réel, terrasses d'été, horloge, plaques ; fond à la rue Pasquier (square Louis XVI non dessiné). Raccord : T591.
- **Limites** : aucune photo lue ; temps d'image non mesuré ; rien sur iPhone.

## T588, le dessin (27 déc.)

Paquet v2, toujours `horsJeu`. **Aucune photo lue** : les hôtes d'images de Panoramax et de Commons sont refusés par le réseau de la session (`details-mathurins.md`). Tout ce qui suit vient du relevé, des notices et de l'estime : les deux théâtres restent « à faire » dans `notables.json` tant qu'ils ne sont pas contrôlés sur photo.

- **Commerces** : 20 devantures sur la rue, de `tools/lieux/commun/boutiques_mathurins.py` (18 lignes `mt-…` de `BOUTIQUES`, plus `lainiers` et `marionnette` de la rue Tronchet), posées par `style.commerces` ; 2 autres déclarées rue de l'Arcade, pas vues sur les captures ; enseignes au nom du jeu, vitrines selon le métier, stores, drapeaux.
- **Théâtre du no 36** (`th-mathurins`) : pierre sombre au rez-de-chaussée, trois portes de laiton entre deux affiches, marquise plate de 2 m au nom rouge, avant-corps clair de 6,5 m à trois hautes baies, lame lumineuse en drapeau. **No 38** (`th-michel`) : portail à deux colonnes, entablement au mot « THÉÂTRE » en rouge, fronton bas, portes rouge sombre, deux affiches. Affiches inventées, sans texte (`f-affiches`).
- **Consoles** : lanternes de façade aux points du relevé, sur les seuls fronts à commerce : 7 des 11 attendues d'après la fiche, non comptées dans le paquet (manquent sud 172, nord 114, 153, 196).
- **Outil** : `style.boutiques` (nom du module de boutiques du lieu, chargé par le brouillon) ; `style.blocs` : 1 (un seul bloc, façades comprises : la rue fait 204 m).
- **Mesuré** (`lieu.mjs --neuf`, rendu logiciel) : 982 536 octets (47 %), 730 731 téléchargés, 21 487 triangles au pire (36 %), **19 appels** (22 au brouillon : 6 de moins par le bloc unique, 3 de plus pour les boutiques), 18,3 Mio de textures (76 % de 24). Part du carrefour (26 appels, 20 Mio, dont 6 appels pour les barrières de T591) : il reste 1 appel et 1,7 Mio.
- **Reste** : contrôle sur photos des deux théâtres et des rez-de-chaussée sans commerce (nos 40 à 48, 27) ; terrasses d'été sur la file de stationnement, horloge de rue (s = 157), bornes au pas réel, plaques de rue ; retours de devanture dans les rues Greffulhe et de l'Arcade ; fond vers la rue Pasquier et le square Louis XVI (inchangé depuis le brouillon) ; noms du jeu à chercher sur le web. Raccord : T591.
- **Limites** : la pierre de la rive nord, à l'ombre, reste très sombre à la caméra du jeu (c'était le cas au brouillon) ; les portes du no 36 se lisent comme des panneaux clairs ; les lanternes n'éclairent pas la nuit ; temps d'image non mesuré ; rien sur iPhone.

## T598, la passe d'après photos (27 déc. au soir)

Paquet v3, toujours `horsJeu`. 181 photos Panoramax de la rue lues sur planches hors du dépôt (`details-mathurins.md`). Constructeur du lieu : `boutiques_mathurins` (`paquet.constructeur`), qui étend le brouillon.

- **Théâtre du no 36**, redessiné : écran d'enduit crème de 6,3 m au-dessus du rez-de-chaussée, six baies entre des piles à socle rose (affiche, deux portes de bois rouge, trois rideaux terre cuite), nom penché couleur cuivre, balcon de fer, trois niches pointues, deux oculi, bannière terre cuite. La marquise et la pierre sombre de T588 n'existaient pas : retirées. **No 38** : portail à piles carrées, frise à lettres blanches, fronton bas, cadres dorés, porte cochère noire, bannière rouge, deux topiaires ; les piles et les pots sont des solides. Les deux passent à `fait` dans `notables.json`.
- **Commerces** : lignes corrigées d'après photos (teintes, lettres, stores ; le détail est le tableau), « Chrysope » ajouté au nord (orfèvre vu en 2018 et 2024), le coiffeur du no 40 et la banque du no 42 retirés (ni l'un ni l'autre sur les photos), retour du pub rue de l'Arcade (posé, pas vu de près en capture).
- **Rez-de-chaussée sans commerce** (`mt-rdc`, 13 tronçons) : mur de pierre, fenêtres à grille tous les 2,9 m et les 11 portes de `PORTES` (cochères, grilles de fer, garage, rideau), à la place des arcades vitrées sombres du brouillon.
- **Mobilier** : potelets au pas de 2,6 m (nombre non compté) à la place des bornes de pierre ; 5 terrasses d'été en bois sur la file de stationnement (un solide chacune, aucune voiture garée à moins de 3,4 m) ; les 11 lanternes en console ; horloge de façade (s = 157) ; plaques de rue aux angles.
- **Mesuré** (`lieu.mjs`, rendu logiciel) : 976 480 octets (47 %), 726 857 téléchargés, 23 478 triangles au pire (39 %), **19 appels**, 18,1 Mio de textures, 119 solides. Part du carrefour (26 appels et 18,5 Mio, dont 6 appels, 3 000 triangles et 150 Ko pour les portes de T591) : il reste 1 appel et 0,4 Mio.
- **Reste** : la pierre de la rive nord entre s = 45 et 100 (ci-dessous) ; le fond vers la rue Pasquier et le square Louis XVI, inchangé (mur de fond à s = 235, un arbre : à faire avec le raccord `augustin`, T591) ; retours de devanture rue Greffulhe et face est de la rue de l'Arcade (le brouillon n'y bâtit pas de front) ; bow-window du no 36, bandes de brique du no 48, marquise de verre de l'hôtel du no 50 ; les noms du jeu autres que trois (`details-mathurins.md`) à vérifier à la main.
- **Limites** : la pierre nue de la rive nord reste très sombre à la caméra du jeu entre s = 45 et 100 : (33, 26, 24) mesuré au no 34 contre (82, 84, 81) à s = 140 et (159, 143, 126) sur la rive sud. `RENVOI_RUE` 1,45 (retour chaud renforcé sur le relief du lieu, des maisons et des boutiques) éclaire les théâtres et les devantures, pas ce mur ; `ombre_fronts` à 0,1 n'y change rien non plus (31, 24, 23) : cause non trouvée. Balcon, niches, bannières et horloge sont au-dessus du cadre de la caméra du jeu : non vus en capture. Les terrasses n'ont pas de siège. Lanternes éteintes la nuit ; temps d'image non mesuré ; rien sur iPhone.

## T602, la pierre de la rive nord, les portes, les retours (27 déc. au soir)

Paquet v4, toujours `horsJeu`. Les portes du raccord (T591) ne sont pas de cette tâche.

- **Cause de la pierre noire** : la rue est dans l'axe du soleil du jeu. Le produit normale · soleil de la rive nord vaut 0,047 (0,056 après la rue de l'Arcade), celui de la rive sud −0,049 ; le seuil commun est 0,02. La rive sud comptait donc comme tournant le dos au soleil (matériau `z-mur-dos`, retour chaud) et la rive nord comme « au soleil » : aucun retour, et tout ce qu'un voisin ombrait au rayon rasant passait sur `z-mur-ombre`, dont la teinte est calculée pour l'ombre portée d'un mur plein ouest (normale · soleil 0,79). Sans la correction, 884,8 m² de la rive nord sont sur ce matériau (mesuré par `t602-rasant.test.mjs`). `RENVOI_RUE` et `ombre_fronts`, essayés en T598, ne touchent ni l'un ni l'autre ce tri.
- **Correction** : `style.rasant` 0,1 (`docs/lieux/fiche.md`) : sous ce produit une façade compte comme tournant le dos au soleil, pour les murs peints comme pour le relief (`zones_outils.DOS`, `raser`). Les deux rives sont sur les mêmes matériaux, de jour comme de nuit. Sans la clef le seuil reste 0,02 : `vignon` rebâti avec l'outil modifié rend le même paquet à l'octet près. L'ombre des fronts sur le sol (`ombre_fronts`) garde son seuil.
- **Mesuré sur capture** (rendu logiciel, caméra du jeu) : la pierre de la rive nord passe de (33, 26, 24) (T598) à (158, 139, 118) à s = 50, et de (82, 84, 81) à (153, 144, 124) à s = 140 ; la rive sud était à (159, 143, 126) (T598).
- **Portes** (`Boutiques.vantaux`) : les portes cochères noires (no 38, s = 90,3 et 146,5) étaient un aplat (26, 24, 28) : vantaux relevés à (57, 53, 62), deux panneaux moulurés par vantail, joint du milieu, plinthe et boutons de laiton, imposte vitrée à barreaux au-dessus de 3,3 m. Le garage du no 34 (s = 42) : son renfoncement de 1,2 m passait derrière le mur de fond du fondu (0,55 m), d'où le panneau clair nu de la vue (−61 ; 925) ; c'est une porte à lames grises, en retrait de 0,45 m.
- **Retours de devanture** (commerces posés par un point, `style.commerces`) : « Le Gréville » sur la face est de la rue Greffulhe et son pan coupé, « Hôtel Ophélie » sur la face ouest et son pan coupé, « Écrins d'Argent » sur la face est de la rue de l'Arcade et son pan coupé, « L'Encrier » (papeterie du 38) au fond de cette face. Les murs y étaient déjà bâtis (relief 1) : un commerce y met le rez-de-chaussée en volume. Enseignes déjà sur la feuille, sauf « L'Encrier » : la feuille des boutiques passe de 1024 × 384 à 1024 × 400.
- **Mesuré** (`lieu.mjs`, rendu logiciel) : 990 880 octets (47 %), 736 905 téléchargés, 25 306 triangles au pire (42 %), **19 appels**, 18,2 Mio de textures, 16 matériaux dérivés, 119 solides. Part du carrefour (26 appels et 18,5 Mio, dont 6 appels pour les portes de T591) : il reste 1 appel et 0,3 Mio. Aux dix poses de T598 : 29 à 95 appels (comme avant), 52 720 à 222 546 triangles (51 958 à 221 784 avant).
- **Piège** : le base64 du paquet écrivait un nom refusé par `docs.mjs` dans la feuille des boutiques (WebP), où le sel du matériau (`style.sel`) ne change rien : une teinte d'enseigne décalée de deux unités (« L'Encrier ») l'a ôté.
- **Limites** : les assises des maisons (feuille de façades commune aux rues) gardent leur dessin, seule leur lumière a changé ; un mur rasant reçoit encore du matériau sa part de soleil direct (0,047) en plus du retour, écart avec la rive sud non mesuré à part ; la nuit n'a pas été capturée dans le lieu (mêmes matériaux que la rive sud) ; « L'Encrier » n'a pas été vu en capture ; face est de la rue de l'Arcade au nord et retour de la pharmacie : aucun commerce au tableau, rien de posé ; fond vers la rue Pasquier inchangé ; temps d'image non mesuré ; rien sur iPhone.

## T607 (27 déc.)

Paquet v5, toujours `horsJeu` (lien `augustin` à faire). Kochibo et Nusalira (T603). Annexe `mathurins-tronchet` vide (240 octets) : ce que le lieu dessine de la rue Tronchet (façades simples, sol, feuillages, 639 triangles) part quand `tronchet` est montré ; 8 platanes sur 13, ceux de la rue Tronchet, ôtés. Mesuré : 998 184 octets, 19 appels, 25 414 triangles au pire, 18,2 Mio. Détail et limites : `rues-liaison.md`, « T607 ».

## T672

Paquet v6 : les toits et murs de fond des copies des façades de la rue Tronchet partent quand `tronchet` est montré (`oter` de l'annexe) ; 998 232 octets, 25 414 triangles au pire, 19 appels. Les maisons du bout fermé de `tronchet` ne suivent pas encore celles du lieu (`rues-liaison.md`, « T672 »).

## T710 : la rue Pasquier, jusqu'au boulevard (28 déc.)

Paquet v7. Le lieu continue par la rue Pasquier et ouvre sur `augustin` à la bouche du boulevard Haussmann (-231,5 ; 947,65), à pied et en voiture, et non au bout de la rue des Mathurins.

- **Pourquoi là.** `augustin` était à 59 965 triangles sur 60 000 et à 99 % de ses octets : il ne pouvait rien recevoir. La rue Pasquier, sa façade est, la grille du square et les deux angles sud passent à `mathurins` (58 % de triangles libres) ; `augustin` n'y perd que ce qu'il dessinait déjà, et seulement quand `mathurins` est montré.
- **Partage** (repère de la porte, u vers l'est, v vers le boulevard) : à `mathurins`, la chaussée et les trottoirs entre u -7,85 et la façade est, le carrefour, la brasserie jusqu'à son mur mitoyen (u -33,86), l'îlot des nos 43 à 50 au sud de la ligne x = 30 du lieu. À `augustin`, le square, l'angle Haussmann, la rue de l'Arcade au nord de cette ligne. Une seule façade par endroit, fermé ou ouvert (`t710-mathurins.test.mjs`).
- **Rue Pasquier** (`tools/lieux/commun/rue_pasquier.py`) : commerces d'après photos (`details-mathurins.md`), grille de fonte sur socle, lanternes, huit voitures garées à l'est, terrasse de la brasserie. Terrasses de la rue : de vraies chaises (`sieges`, 17 places au devant libre).
- **Deux bordures coupées au bord du relevé** (`COUPEES`) : sans le prolongement de celle du square, la chaussée prenait tout le square et la feuille du sol pesait 280 Ko de plus.
- **Voitures garées** contre la bordure sud (x -2,05) ; deux d'entre elles, entre 130 et 152 m, tenaient la seule file là où le trottoir avance jusqu'à x -1,3 : une voiture s'y coinçait (vu à la sonde), retirées.
- **Vue lointaine** (annexe `mathurins-augustin`) : le square, la chapelle, ses arbres et le boulevard, vingt-deux yeux nommés, panneaux entiers (`paires`) et le bout provisoire de la rue qui ne cache plus rien (`sans_murs`) : la chapelle était à moitié dessinée et le côté sud du square donnait sur le ciel.
- **`augustin`, l'économie** : triangles jamais vus relevés à neuf en plus de l'ancien relevé (`caches.txt`, +84), vue de repli du boulevard à 300 pixels au lieu de 180, découpe qui ne partage que les triangles entrant vraiment dans la boîte (`coupe.juste`, `moteur.md`).
- **Angle de la rue de l'Arcade** : un pan de 60 cm, trop court pour une maison, laissait voir le ciel entre deux façades ; fermé par un panneau de pierre (`PAN`), gardé par `t710-mathurins`.
- **Mesuré** (`lieu.mjs`, rendu logiciel) : `mathurins` v7 1 164 284 octets (56 %), 866 874 téléchargés, 40 472 triangles au pire (67 %), 26 appels, 19,1 Mio ; annexes 278 244 octets et 1,73 Mio. `augustin` v17 2 070 852 octets, 1 548 467 téléchargés, 59 510 triangles au pire (59 967 en v16), 42 appels (exception écrite, inchangée).
- **Sondes** (rendu logiciel, 844 × 390, photos et personnages chargés, catalogue ouvert le temps de la sonde) : aller et retour par les deux portes, à pied au manche et au volant, sans choc ni arrêt en voiture ; au pire 146 appels (-231 ; 934) et 246 487 triangles ; aucune erreur de page.
- **Limites** : rien sur iPhone, temps d'image non mesuré ; la rue des Mathurins à l'ouest du square et la rue Pasquier au sud du carrefour restent fermées par des barrières ; le côté est de la rue Pasquier n'a que deux occupants dessinés (c'est ainsi sur les photos) ; noms du jeu de la rue Pasquier pas cherchés un par un ; porte fermée, les arbres du square sont des feuillages sur des troncs plats ; de nuit, non regardé.

## T714 : correction après relecture, au catalogue (28 déc.)

Paquets `mathurins` v8, `augustin` v18, `tronchet` v22 ; annexes `mathurins-augustin` v2, `augustin-mathurins` v2, `tronchet-mathurins` v2, `tronchet-vignon` v2. `horsJeu` ôté. `vignon` garde le sien.

- **Façades d'`augustin` sur nos commerces** tant qu'`augustin` n'est pas montré : l'annexe v1 avait été bâtie avant la dernière coupe d'`augustin` et gardait ses façades de brouillon. Rebâtie après lui (`lieu.py tronchet augustin mathurins --tours`). Essai : le lieu montré seul.
- **Bouche Tronchet** : boîte tournée de `retirer` sur toute la rue (le sol n'était trié que par centre de triangle), et `net` pour le pan de mur à cheval sur la porte, 30 cm devant Marionnette. Un sol et un seul de 0 à 40 m.
- **Porte fermée, les mêmes immeubles** : `maisons_fixes` d'`augustin` et de `tronchet` reprises de nos rangées (et de celles de `vignon`), et une `bande` peinte de nos rez-de-chaussée (`moteur.md`). La façade de la rue Pasquier seule pèse environ 3 000 triangles ; `augustin` en a 440 de libres : la bande en prend 14. Elle est plate : les balcons filants, les drapeaux et l'épaisseur des devantures n'arrivent qu'à l'ouverture. Le milieu du sud du carrefour garde ses arcades. `portee` 90 dans `augustin` (à 100, 44 appels en (-331 ; 924) pour une exception de 43).
- **`tronchet`** : le pan d'`haussmann` en travers de la rue des Mathurins est ne passe plus dans sa vue lointaine (`voisin.ecarter`). À l'ouest, aucun mur d'un voisin ne coupe la rue quand ses lieux sont montrés ; reste, dans `haussmann` v19, `repli-murs-dos` en travers à s 25 à 28 (le bout fermé d'avant), dessiné quand `haussmann` est montré sans `tronchet`.
- **Trottoir sud** : plus de corbeille (`corbeilles_cote` 1), le relevé n'en a qu'au nord.
- **Coin du boulevard** : deux potelets en double ôtés et un d'`augustin` qui rejetait le marcheur vers le bord de l'aire, sans issue, en (-238,6 ; 946,3) ; le feu du même trottoir aussi (`sans_feux`), qu'on ne contournait que par la chaussée ; la barrière provisoire du trottoir est laissait une moitié de ses lisses en biais (`net`).
- **Feuillages du square** : 95 demi-cartes de la vue lointaine et 6 du lieu, d'où les bords droits ; cartes entières (`paires` 2).
- **Enseignes** : « Les Tambourins » au no 36 ; « PHARMACIE » entière (sa croix en drapeau, sur une devanture de 3,6 m, passait devant) ; Aroma-Sphère en trois devantures (l'enseigne, « Atelier des Mélanges », « Savons et Bougies »).
- **Voile gris dos à une vitrine** : le même dans `main`, rue Tronchet (dos aux deux rives, vers y 780 et 853) : la glace entre la caméra et le joueur ne s'efface pas. Moteur, pas touché.
- **Mesuré** (`lieu.mjs`) : `mathurins` 40 352 triangles au pire, 26 appels, 1 175 472 octets, 19,2 Mio ; `augustin` 59 560, 42 appels, 2 071 448 octets, annexes 3,97 Mio sur 4 ; `tronchet` 55 334, 39 appels, 1 827 524 octets, 23,9 Mio.
- **Sondes** (rendu logiciel, 844 × 390) : à pied et au volant, aller et retour, sans arrêt ni choc ; au plus 129 appels en trajet (retour en voiture, (-199 ; 875)) et 236 517 triangles.
- **Essai** : `t714-mathurins.test.mjs`, neuf cas ; huit échouent sur les paquets d'avant. `lieu/cadre.mjs` (caméra, T425) ôte maintenant ce qu'un voisin montré remplace, comme le jeu : il dessinait nos copies de la rue Tronchet par-dessus elle.
- **Limites** : rien sur iPhone, temps d'image non mesuré ; la bande de `vignon` dans `tronchet` n'est chargée qu'une fois `vignon` au catalogue, pas vue en jeu.

## T724 : enseignes à la règle du 28 déc., fusion de `main` (28 déc.)

Paquets `mathurins` v9, `augustin` v20, `tronchet` v24 ; annexes `mathurins-augustin`, `augustin-mathurins`, `tronchet-mathurins` v3, `tronchet-vignon` v4.

- **Noms** (tableaux de `details-mathurins.md`) : ceux de T722 sur la rue ; au no 36 le théâtre reprend son nom (« Les Mathurins ») ; rue Pasquier, Aroma-Zen (table unique ; « Atelier des Mélanges » et « Savons et Bougies » restent les deux autres vitrines du même magasin), Lancelot, la brasserie Le Louis XVI (réel) ; Hakomidi reste inventé (enseigne non lue).
- **Porte fermée** : les bandes peintes d'`augustin` et de `tronchet` sont refaites depuis ce paquet, donc les mêmes noms des deux côtés.
- **Écarts avec v8** : les devantures (largeur des enseignes) et leur feuille, 1024 × 448 au lieu de 480 ; tout le reste est identique.

## T715 (28 déc.)

`catalogue.remplace` porte `zone-haussmann-repli-murs-dos` : ce mur (x -39,7, y 926 à 938) barrait la rue quand `haussmann` est montré sans `tronchet`. Il reste dans le paquet d'`haussmann`, où il se voit de (-15 ; 957) tant que `mathurins` est fermé. Le cas (sans `tronchet`) est couvert par `t715-murs`, pas regardé en jeu.

## T1063 : intérieurs automatiques (30 déc.)

Paquet v11. 16 façades sur 34 ont leur salle (`fiche.json`, `pres`, toutes `auto`) ; motifs des 18 autres : `python3 tools/lieux/commun/pres_auto.py mathurins`.

- **Poids** : 1 173 280 octets (v10 : 1 166 768), 37 284 triangles (+272) ; aucune photo dans la feuille (l'outil ne photographie que les boutiques faites à la main) ; les 16 paquets font 505 112 octets en tout (23 616 à 44 764), 1 214 à 5 908 triangles chacun, aucune texture propre.
- **Variantes choisies à la main** (`fiche.json`) contre les étoiles de soleil sur le laiton (`t743`) : `mtophelie`, `mtophelie2`, `mtecrins`, `mtecrins2` 2, `mttrinitaires` 3, `mtcanberra` 0, `mtwicket` 4. `--poser` n'y touche pas ; les ôter de la fiche avant de reposer rendrait le rang.
- **Hors de l'aire de jeu** : `mtgreville2`, `mtophelie`, `mtecrins2`, `mtserrurier2` donnent sur une rue de côté ; on ne les voit que du coin.
- **Coins** : le pan coupé (`mtgreville3`, `mtophelie3`, `mtecrins3`) et `mtwicket2` gardent la vitrine peinte à côté des salles.
