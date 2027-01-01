# Fin de la rue de Maubeuge (lieu `maubeuge4`)

Dernier des six lieux (`maubeuge.md`), de la porte de `maubeuge3` (1355,4 ; 2558,6) au boulevard de la Chapelle, non compris. Aire : 371 m depuis la porte. Relevé : `../details-maubeuge-nord.md`.

## T1310, la saleté des façades (31 déc., v14)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Ce qui est sali** : les immeubles de pierre, tous du côté gauche en montant, de la porte à environ 120 m, donc à l'ombre. La gare du Nord et les immeubles récents ont d'autres matières et restent propres.
- **Paquet** : 1 710 744 → 1 727 796 octets (1 289 692 téléchargés) ; mêmes 27 maillages, 51 727 triangles, 21 textures et 20,57 Mio que v13.
- **Relevé** retéléchargé le 31 déc. : le lieu propre se rebâtit à l'octet près.
- **Pied de mur** : 374 triangles de mur au sol, tous éclaboussés.
- **Porte** : même teinte des deux côtés, atlas compris, avec `maubeuge3` (969 et 375 triangles communs).
- **Où regarder** : côté gauche en montant, à l'ombre, dès la porte : « Pontcode », « Libre Conduite ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre v13) : porte de `maubeuge3` + 0,2 %, ombre près de la porte + 0,2 %, ombre plus loin + 0,3 %. Mêmes appels (72, 53, 59).
- **Scintillement**, comme pour `maubeuge2` : 0,97 à l'ombre.
- **Essai** : `t1270-salete.test.mjs` et `t656-raccord.test.mjs`, rouges sur v13. Pas vu sur un vrai téléphone.

## T656, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `maubeuge3`, étape à part.

- Constructeur `chapelle` (`commun/chapelle.py`, la croisée plus trois pièces) : `volumes` de genre `sobre` (emprise du relevé, fenêtres en couleurs de sommet), `pieces` `pont` et `viaduc`. `style.axe` : la ligne médiane, qui dit quels murs reçoivent des fenêtres.
- Repère au cap 68,7° ; deux boîtes : la rue droite et le carrefour Ambroise-Paré (139 m), puis le tronçon tourné de 28° à gauche. Recouvrement de 3 m.
- Sens (OpenStreetMap, 27 déc.) : unique vers le nord jusqu'à Ambroise-Paré, vers le sud au-delà ; les deux sortent par cette rue. Profil (piste à contresens) sur le seul tronçon droit.
- Hauteurs : BD TOPO (`data.geopf.fr`, 27 déc., non commité). Immeubles courants : `etages` ; volumes : hauteur à la gouttière, sauf l'aile à hélistation (25 m, relevé nord). Non comparé après construction.
- Vérifié par `lieu.mjs maubeuge4 --neuf` : tout OK, aucun ATTENTION. 1 200 692 octets (57 %), 897 330 téléchargés, 21 850 triangles au pire (36 %), 24 appels (60 %), 17,1 Mio de textures (71 %). Six vues : 37 à 53 appels, 57 000 à 90 000 triangles.

**Vu** : arches de la gare très sombres à l'ombre et posées à plat ; immeubles récents uniformes (bandes et carrés sombres) ; rez-de-chaussée répétés à l'ouest ; barrières de chantier rouges et blanches sur les côtés ; vide au-delà de la gare à l'est ; verrière des halles pas vue aux poses essayées.

**Reste** (B956) : façades d'après photos et commerces, gare (arches en relief, lettres, grille, verrière), Lariboisière, carrefour et marquages, comparaison des largeurs, raccord (`porte-maubeuge4` dans `maubeuge3`, vues lointaines, retrait de `horsJeu`).

**Pas vérifié** : hauteurs en jeu contre l'IGN, carte, iPhone, temps d'image, suite de rendu.

## T656, étape 2 : gare du Nord, immeubles récents, passerelle, viaduc (27 déc., paquet v2)

Toujours **hors jeu**. Photos regardées : Panoramax, juin 2020 (motocultrice, CC BY-SA 4.0), six clichés entre le carrefour Ambroise-Paré et la Chapelle ; aucune copiée. Clefs : `fiche.md`, « Constructeur `chapelle` ».

- **Tout en relief sur `vcFlat`**, sans texture, matière ni appel de plus : `commun/facade_trame.py` (`Front` : mur percé de baies droites ou cintrées, tableaux, voussures, saillies ; `trame` : immeuble à fenêtres en creux ou à ailettes), `commun/gare_nord.py`, `commun/chapelle.py`. Le genre `sobre` de la v1 (aplats 5 cm devant le mur) est retiré.
- **Gare du Nord** : annexe à arcades creusées de 0,5 m (menuiserie claire à deux montants, imposte et éventail, archivolte, clef, refends, deux rangs de croisées, corniche à trois ressauts) ; aile à piliers colossaux sous attique ; pavillon à fronton et grand cintre vitré ; halle à trois nefs sous verrière à chevrons, bouts vitrés ; faisceau des voies (ballast, rails) là où l'on voyait le vide ; grille de fer à lances sur muret devant la cour.
- **Passerelle** : la v1 suivait une description fausse. Photos : un mur-pont à deux arches, pile au milieu de la chaussée, « GARE DU NORD » gravé (capitales en pavés), sommet à 10 m. Les trois piles sont des solides ; les voitures garées s'arrêtent de part et d'autre.
- **Immeubles récents, un style chacun** (`STYLES`) : angle Ambroise-Paré et aile à hélistation par l'outil commun `facade_recente.py` (trame blanche de 1,8 m ; trame grise de 2,4 m, attique, plate-forme) ; Lariboisière neuf `sobre` (décidé : terminé) en corps de 33 m séparés de failles vitrées, fenêtres carrées en creux de 0,35 m, stores ; à l'est `atelier` crème, `grille70` à ailettes de béton, `beige30`, `bandes` vitrées sur pilotis. Un front à plus de 14 m de la médiane est dessiné sans creux ni lames.
- **Viaduc** : colonnes de fonte à huit pans sur socle, treillis en V, garde-corps, deux pylônes de 14,3 m, grande travée à membrure cintrée au-delà.
- **Bords de l'aire** : plus de planches rouges et blanches ; des potelets devant les murs des volumes comme en v1 (sans eux `marche-mur-invisible` comptait 203 à 391 arrêts sans dessin, cause non trouvée : le mur est pourtant à moins de 0,5 m), barrière basse sur les chaussées de côté, grille ailleurs.
- **Mesuré** (`lieu.mjs`), v1 commité puis v2 : 1 200 692 puis 1 403 584 octets (+202 892 ; 1 047 938 téléchargés) ; 21 850 puis 42 435 triangles au pire (+20 585) ; 24 puis 24 appels ; 17,1 Mio de textures, inchangé ; 16 matériaux dérivés, 0 écart ; solides 618 puis 549. Huit vues à la caméra du jeu, les mêmes avant et après : 29 à 53 appels devenus 30 à 50 ; 51 058 à 82 691 triangles devenus 69 915 à 98 338. Contrôle : toutes les règles passent. Budget de l'étape (450 000 octets, 20 000 triangles, 4 Mio, 8 appels) : tenu sauf les triangles, dépassés de 585 par les potelets remis devant les murs.

**Vu, encore faux ou pauvre** : refends de la pierre à peine lisibles à la caméra du jeu ; façades est à l'ombre très sombres ; verre en aplats, sans reflet ; lettres en pavés, pas en capitales gravées ; verrière des halles et grande travée du viaduc jamais vues aux seize poses essayées (cachées par l'aile et les arbres) ; pile centrale de la passerelle au milieu de la chaussée, marquages non revus dessous ; hauteurs de la gare à l'estime au-dessus des gouttières (pavillon 17 m à la corniche, faîte de la halle 30,7 m) ; pentes, toits et lucarnes de l'annexe [E].

**Reste** (B956) : marquages et largeurs contre le relevé, carrefour Ambroise-Paré, devantures à l'ouest entre y 2540 et 2650, hauteurs contre la BD TOPO en jeu, raccord à `maubeuge3` (voitures IA sous les arches).

**Pas vérifié** : nuit ; fondu de la caméra contre les façades en relief ; temps d'image ; suite de rendu ; iPhone.

## T656, étape 5 : fin du lieu et raccord à `maubeuge3` (27 déc., paquet v3)

Toujours **hors jeu** (`horsJeu`), comme `maubeuge3` : la chaîne s'ouvre quand `maubeuge2` sera raccordé.

- **Raccord** (`fiche.md`, « Raccord à une porte en biais ») : `repli` tire de `maubeuge3` v4 sa vue lointaine (`repli-sol`, `-volumes`, `-mur`, `-mur-dos`, `-feuilles`) ; `maubeuge3` tire d'ici `loin-maubeuge4-*` et dessine `porte-maubeuge4` ; le catalogue les nomme (`remplace`, `repli`). Le sol change de paquet 7 m après la porte. Deux tours enfant puis parent rendent les mêmes octets.
- **Un front, un seul lieu** : `fronts_net` coupe les fronts des deux lieux à la même ligne, à l'ouest 0,5 m après la porte (mitoyen du relevé, B1047 ; 7 m avant jusqu'à la v7, au milieu d'un immeuble), à l'est 1 m avant (début de l'annexe de la gare). `fronts_au_voisin`, essayé d'abord, juge une rangée entière à son milieu : la rangée ouest, qui enjambe la porte, passait toute à ce lieu et `maubeuge3` restait sans façade ni café d'angle (vu sur capture : un pan gris).
- **Pile centrale de la passerelle (B976), gardée** : îlot bordé en losange autour d'elle (`bordures`, 2,7 m de large, 16 m de long), zébras et lignes continues qui s'écartent 12 m avant et après (`carrefour.lignes`). Les voitures garées s'arrêtent 16 m avant et après (`garees_lignes`) : elles barraient l'arche droite. Entre deux piles : 6,4 m ; entre l'îlot et chaque trottoir : 3,5 m à la fiche, non mesuré dans le paquet. Aucune voiture IA n'entre dans un lieu (les files sont celles de la place).
- **Constructeur** : `chapelle` descend maintenant de `magenta` (peinture, flèches, refuges du carrefour utilisables ici). Deux flèches au nord, dans le sens unique vers le sud.
- **Cause de `marche-mur-invisible`** : la règle veut un dessin sous 2 m de haut à 1,2 m de chaque arrêt. Sans potelets, 313 cases : le pied de ces immeubles est ouvert ou en retrait (pilotis de l'immeuble à ailettes et de l'angle vitré, trame vitrée, piliers de l'aile de la gare), le dessin le plus proche était à 1,2 à 1,5 m. Maintenant : rien devant un mur plein à moins de 0,6 m (`MUR_PRES` : arcades, halle, immeubles à trame sans pilotis), des potelets devant les autres. Solides : 549 puis 320. Restent 14 potelets au nord de la passerelle, où le bord de l'aire s'écarte du mur de l'annexe.
- **Commerces de l'ouest** (`style.boutiques`, noms marqués vérifiés dans `commerces.md`) : Le Triangle Prudent (code de la route, métier `ecran`), Auto-École du Hérisson (métier `agence`, B980). `rdc_sobre`, `voisines_distinctes`, `fronts_par_immeuble` allumés. Entrevoie Location (est, donnée de 2023) non posé : son mur est un volume.
- **Immeubles récents** : murs, lames, panneaux et verres éclaircis de 16 à 30 niveaux sur 255 (`grille70`, `bandes`, `heliport`, verre de `beige30`) ; creux et lames dessinés jusqu'à 22 m de la médiane au lieu de 14 (`LOIN_PLAT`), donc sur le flanc est en retrait. Matières inchangées, aucun programme.
- **Hauteurs contre la BD TOPO** (`data.geopf.fr`, 27 déc., 149 immeubles, non commité) : sept volumes à 0,1 m près de la gouttière ; `bandes` 23,0 m à la fiche (photo : 7 niveaux) pour 30,2 m à l'IGN au point lu ; `etages` à moins d'un demi-étage, sauf le point (-23,9 ; 85,2), lu 12,1 m à 16 m derrière le front (aile de cour ; les voisins sont à 21 et 22,8 m). Dans le paquet, sommet des murs à l'ouest : 22,5 à 23,4 m pour 6 niveaux, 25,6 m pour 7 (comble compris) ; annexe : 15,9 m lus pour 17,6 m à la fiche, écart non expliqué.
- **Largeurs** (murs du paquet entre 1 et 4 m de haut, de part et d'autre de l'axe) : 15,5 à 15,8 m sur le tronçon droit (relevé : 16 m) ; 14,9 à 16,2 m au nord (relevé : 16 à 17 m, flanc est en retrait non lu par cette coupe). Chaussée et trottoirs : non mesurés (les bordures droites n'ont de sommets qu'à leurs bouts).
- **Mesuré** (`lieu.mjs`), v2 puis v3 : 1 403 584 puis 1 619 756 octets (1 209 313 téléchargés) ; 42 435 puis 44 205 triangles au pire ; 24 puis 31 appels ; 17,1 puis 20,6 Mio de textures (le sol de `maubeuge3` vu de la porte : 448 × 1356, réduit à 40 × 87 m) ; 16 puis 19 matériaux dérivés, 0 écart. Toutes les règles passent, sans exception.

**Regardé au jeu** (les deux lieux ouverts sur ce poste seulement, catalogue d'essai non commité ; rendu logiciel, 844 × 390, une sonde, trace image par image) :
- Porte fermée à 75 m (`repos`), ouverte 4,3 s après l'arrêt du joueur à 45 m. Captures de face et de biais, fermée et ouverte : rue continue, ni noir ni trou ; les barrières ne se distinguent pas sur des vignettes de 440 pixels.
- À pied, aux flèches (6,2 à 10 m/s lus) : aller de 13,5 m avant la porte à 16,8 m après, passage sous l'arche gauche (62,5 à 87,2 m), retour de 15,5 m après à 16,8 m avant : aucun saut au-delà de ce que la vitesse explique, aucun arrêt, écart de côté 0,27 m au plus.
- En voiture : arche gauche à 14 m/s (30 à 101 m, deux fois) et arche droite à 8 m/s (60 à 86 m) en ligne droite, sans arrêt ni écart. Porte ouverte à 8 m/s (40 m avant à 41 m après) : passée sans arrêt ni saut, mais un contact (0,25 de dégâts) et 4,7 m d'écart de côté. Porte fermée à 14 m/s : freinée, 0 dégât, passée après l'ouverture, puis voiture bloquée 7,7 m après la porte. Cause probable, non vérifiée : la sonde roulait à 1 m à l'est de l'axe, et la file garée de `maubeuge3` est à 2,4 m à l'est de l'axe (file libre de 3,5 m, centrée 0,3 m à l'ouest). 0,25 de dégâts de plus pendant les passages d'arches, non attribués.
- Droit sur la pile à 8 m/s (témoin, premier essai) : arrêt, 2,5 de dégâts.
- Vues avec les deux lieux dessinés : 40 à 78 appels, 63 000 à 148 000 triangles (20 captures).

**Pas vérifié** : la barrière vue de près pendant qu'elle tremble et s'enfonce ; une marche de teinte de l'enrobé à 7 m de la porte (le gain de `maubeuge3` s'annule aux portes, celui d'ici n'existe pas) ; la porte en voiture au milieu de la file ; l'arrivée à 62 m/s ; la caméra dos à une pile ; nuit ; temps d'image ; iPhone ; suites de rendu ; vitest entier.

**Reste** (`maubeuge.md`, « Restes ») : B986, B1013.

## T652 : en jeu, façade de fermeture ôtée (27 déc., paquet v4)

La façade qui fermait le bord du cadre en travers de la rue (35 m avant la porte dans le repère du lieu) se voyait et se traversait une fois le voisin ouvert : un point de plus dans `style.ouverts`. Reste identique. `peletier.md`, « étape 5 ».

## Correction après relecture (T711, 28 déc., paquet v5)

Essai : `client/test/t711-poches.test.mjs`.

- **Voitures garées (B996)** : la ligne posée sur l'axe (dix voitures) devient une ligne au ras de la bordure de droite, de (1395 ; 2790) à (1399 ; 2762) ; plus bas la chaussée reste vide (un refuge la resserre, et les voitures y prennent leur tour vers les arches) ; les deux longues lignes du nord sont poussées de 0,1 à 0,2 m vers leur trottoir. Passage libre d'un seul tenant : 4,9 m au moins tous les mètres, du carrefour au bout (4,5 m au plus étroit avant ce dernier décalage).
- **Poche du carrefour Ambroise-Paré** : la seconde boîte commence 1,5 m plus bas ; avant, un joueur qui revenait en serrant le côté ouest se plantait en (1396 ; 2683).
- **Rez-de-chaussée** (`vitre_sobre.py`) : pièce sobre derrière chaque glace (fond, sol, plafond et sa lampe, bureau, plante, armoire ou store, reflet, châssis), à plat sur `vcFlat`, sans texture ni appel de plus.
- **Fonds** (pièce `fond`) : façades de l'hôpital au bout de la trouée derrière la grille, immeubles du boulevard au-dessus du viaduc et chaussée à leur pied ; l'horizon vide et le pignon beige ne se voient plus aux vues de la relecture. Dessin supposé, d'après aucune photo.
- **Reste** : vitres des étages du flanc est bleu nuit à l'ombre ; B1024 (`maubeuge.md`).
- **Mesuré** (`lieu.mjs maubeuge4`, tout OK), v4 puis v5 : 1 620 640 puis 1 682 804 octets (1 256 029 téléchargés) ; triangles au pire 50 138 (v3 : 44 205) ; 31 appels et 20,6 Mio de textures, comme en v3. Douze vues à la caméra du jeu, 4 et 8 m des façades : 33 à 61 appels avant, 35 à 60 après.

## T710, suites : rien n'accroche (28 déc., paquet v7)

Poteaux à 0,95 m ; rangées garées remises sur la chaussée (jusqu'à 0,42 m de débord), aucune au milieu de la rue (déjà réglé par T711), 35 voitures avant et après ; un vélo attaché au lieu de trois : la borne de (1398,75 ; 2747,80) avait glissé de 1,6 m sur la place de l'arceau de (1398,06 ; 2749,29), réglé en v8 (B1049). 49 502 puis 48 344 triangles. Au banc, la vue lointaine de ce lieu restait dessinée jusqu'à 33,9 m de la voiture à l'aller (B1047, réglé en v8). Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Arceaux remis, fronts au mitoyen (B1049, B1047, 28 déc., paquet v8)

Huit arceaux (six avant T710, cinq après) et trois vélos à prendre. À l'ouest, les fronts commencent au mitoyen du relevé, 0,5 m après la porte : la vue lointaine s'efface à 47 m de la voiture à 8 m/s, 54 m à 14 m/s, 47 m à 4 m/s (33,9 m avant), et `borneLoin` a disparu des essais. L'immeuble passé chez `maubeuge3` garde son ombre ici (`ombre_voisin`), sinon la chaussée était au soleil de 7 à 11 m après la porte. Restent ôtées : deux bornes. Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : vitres de la gare, maisons distinctes (B1024, B960, 29 déc., paquet v9)

- **Vitres** : les baies de l'annexe et du flanc est étaient d'un seul bleu nuit à l'ombre. Chaque baie montre maintenant une salle sombre en bas et un ciel pâle renvoyé en haut, carreau par carreau ; un store baissé sur sept aux étages (`gare_nord.py`). La grande verrière du pignon n'a pas changé.
- `variantes` et `voisines_distinctes` "fronts" allumés : ils manquaient. Pas vérifié : iPhone, temps d'image.

## B1081 (29 déc., paquet v10)

Rebâti parce qu'il montre le sol de `maubeuge3` v13 à sa porte ; rien d'autre ne change.

## B1082 (29 déc., paquet v11)

Rebâti parce qu'il montre le carrefour, les arbres et la rive nord de `maubeuge3` v14 à sa porte ; rien d'autre ne change. Seuls les maillages et images `repli-*` ont changé d'octets.

## B1101 : plus de façades en travers de la rue de Dunkerque (29 déc., paquet v12)

Deux points de plus dans `ouverts` ôtent les deux façades qui fermaient le cadre en travers de la rue de Dunkerque : `maubeuge3` v15 dessine cette rue jusqu'au bout. Cause, reste et essai : `maubeuge3.md`, B1101. 31 appels, 49 842 triangles au pire, paquet 1 682 420 puis 1 681 428 octets.

## T1022 : les retours sans commerce peint (B1151, 30 déc., paquet v13)

`rdc_sobre` "retours" : les fronts des rues de côté perdent leurs arcades et devantures peintes, comme à `fayette` (B961). 52 591 triangles au pire, 1 681 428 puis 1 710 744 octets. Essai : `b1151-retours.test.mjs`, rouge sur le paquet d'avant.
