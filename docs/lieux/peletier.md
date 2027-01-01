# Rue Le Peletier (lieu `peletier`)

Deuxième des six lieux de la rue de Maubeuge (`maubeuge.md`) : La Fayette de la porte de `fayette` (622,6 ; 1355,6, s 311) au virage, puis Le Peletier jusqu'à la porte de `maubeuge1` (739,9 ; 1598), 265 m en jeu (mesuré). Relevé : `../details-fayette.md`.

## T1296, la saleté des façades (31 déc., v17)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 632 632 → 1 671 832 octets (1 247 390 téléchargés) ; mêmes 29 maillages, 52 969 triangles et 20 textures que v16. Atlas `facade` sali. L'église Notre-Dame-de-Lorette n'est pas touchée.
- **Pied de mur** : `croisee.py` remplaçait le bâtisseur de façades par celui des monuments sans lui repasser `salete` : l'atlas était sali, ni les saillies ni le pied. Une ligne la repasse ; `havre`, qui passe par là, se bâtit pareil avec et sans elle.
- **Portes** : 1 318 triangles des façades de `fayette` sont copiés ici ; dans v16, propre, 14,2 % n'avaient pas la même couleur que dans `fayette`, sali ; aucun dans v17. Dans l'autre sens (`loin-peletier-*` de `fayette`, 1 094 triangles), aucun écart avant ; `fayette` v22 évite les 38,2 % que `peletier` v17 aurait créés. Aucun écart avec `maubeuge1`.
- **Où regarder** : rue La Fayette, côté droit en s'éloignant de l'Opéra, au soleil : « Alliant », « Yvert et Sellier », « Good Nems » ; rue Le Peletier, côté gauche, à l'ombre : « Wowcrab », « Leducq ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version d'avant) : porte de `fayette` − 0,4 %, soleil − 0,5 %, ombre − 1,4 %. Mêmes appels (56, 58, 66).
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,98 au soleil, 0,97 à l'ombre.
- **Essai** : `t1270-salete.test.mjs` (pied, portes), rouge sur la version d'avant. Pas vu sur un vrai téléphone.

## T652, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `fayette`, étape à part. `fayette` n'est pas rebâti.

- Constructeur `croisee` (deux tronçons, le second à 52°) : `repere` [622,574 ; 1355,63 ; 47,45°], deux boîtes, la seconde tournée. Largeurs du relevé : 19 m à La Fayette, 14 m à Le Peletier (façades à 14,6 m).
- Ouvert aux voitures, `proto` 9, `parent` `fayette`, `sansPlace` 0, porte reculée de 3 m. 20 voitures garées sur deux lignes (`garees_lignes`), dans le sens réel.
- Notre-Dame-de-Lorette ferme la rue Laffitte (vue depuis le carrefour) : `eglise_loin`, refaite en B1080 (fin de cette fiche) ; `ouverts` pour que le cadre ne bouche pas la rue.
- Chaussée : `grain_route` [0,1 ; 0,09] au lieu de [0,32 ; 0,09] : pas de grandes taches sur les vues regardées.
- Des potelets ferment un coin du virage qui arrêtait sans rien de dessiné.

**Mesuré** (`lieu.mjs`, sans ATTENTION) : 1 108 488 octets (53 %), 25 930 triangles au pire (43 %), 20 appels, 15,5 Mio de textures (64 %). Vues regardées : 23 à 45 appels, 44 000 à 77 000 triangles ; 100 et 212 000 en regardant vers la place (avant la dernière retouche). La réserve de `maubeuge1` (3 000 triangles, 11 appels) reste libre.

**Reste** : façades et commerces (Le Peletier sans photo), notables (`tools/lieux/peletier/notables.json`), piste cyclable, métro, raccord (vues lointaines, `porte-peletier` dans `fayette`, retrait de `horsJeu`).

**Pas vérifié** : hauteurs comparées au relevé de l'IGN ; sol entre le bord du cadre et l'église (une bande claire au pied) ; iPhone ; temps d'image.

## T652, étape 2 : volumes, lumière, sol (27 déc., paquet v2)

Toujours **hors jeu**. Champs : `fiche.md`, « Profil d'une rue à sens unique » et « Double sens cyclable ».

- **Rue La Fayette** (y local -32 à 186) : le profil de `fayette` continue (`style.profil`) : piste cyclable de 1,8 m derrière sa bordurette (5 tronçons), deux files, la ligne du couloir prolongée en tirets blancs à 2,8 m de l'axe, aucun trait jaune (le couloir de bus finit avant le lieu) ; tirets et chevrons dans les 5 carrefours. `grain_route` 0,08. L'usure (piste plus sombre, reprises de tranchées) est peinte après le lissage de `croisee`, qui n'en laissait qu'un dixième.
- **Rue Le Peletier** (`style.contresens`, `commun/contresens.py`) : ligne de tirets de 3 m tous les 6,5 m à 0,3 m à droite de l'axe (sens des vélos, vers le nord), bande de 1,5 m, pictogramme et flèche au début de chaque tronçon, voitures garées au-delà (flanc à 0,26 m de la bande, mesuré par l'essai) ; reprises de tranchées sur 4,2 m de part et d'autre. Disposition **estimée** : aucune photo de la rue.
- **Hauteurs** contre la BD TOPO (gouttière, `data.geopf.fr`, non commité), 45 façades du lieu : écart moyen absolu 2,77 m avant, 1,05 m après ; médiane +0,80 puis -0,70 m ; pire -6,0 puis +4,7 m. 12 immeubles recalés par `etages`.
- **Notre-Dame-de-Lorette** : pierre (204, 182, 154) et zinc du relevé au lieu de (216, 204, 180), qui lisait blanc. Le sol s'arrêtait au cadre : deux plans d'enrobé (`volumes[0].rue`, 4 triangles) portent la rue Laffitte du cadre au portail et la rue en travers ; la bande claire a disparu sur la vue du carrefour. Deux fronts essayés le long de la rue puis retirés : la rue n'est pas dans l'axe de la nef (la caméra du carrefour est à 7 m de cet axe), ils cachaient l'église ou ne se voyaient pas.
- **Teintes** mesurées sur capture (rendu logiciel, soleil) : pierre au soleil (228, 217, 196), relevé (231, 216, 196) ; pierre à l'ombre (134, 124, 116), relevé (146, 124, 103) : l'ombre du jeu est plus froide (bleu moins rouge : -18 contre -43), non corrigée, les photos du relevé sont sous ciel couvert. Enrobé au soleil (83, 74, 75), trottoir (108, 102, 105).

**Mesuré** (`lieu.mjs`, après la fusion de la branche) : 1 122 848 octets (838 525 téléchargés), soit 14 360 de plus qu'en v1 ; 26 621 triangles au pire (691 de plus) ; 20 appels ; 15,5 Mio de textures ; aucun programme de plus. Vues à la caméra du jeu : 33 à 45 appels, 59 000 à 82 000 triangles dans le lieu ; 120 et 250 000 vers la place.

**Reste** :
- B950 : deux fronts ne suivent pas l'étiquette de leur immeuble : rangée 20 (x -15, y 72) à 23,0 m pour 25,0 ; rangée 19 (x -93, y 257) à 16,8 m pour 19,0 (essayer `fronts_par_immeuble`).
- B951 : place Kossuth. Elle est hors du cadre (x -114, y 292 pour un cadre à -105 et 290) et le relevé s'arrête à y 1660 : la rue finit sur une façade de fermeture, 35 m après la porte de `maubeuge1`. À faire avec le raccord de `maubeuge1`.
- Toits et angles : aucun mur nu sur les 9 vues regardées ; le lieu n'a pas été parcouru angle par angle.

**Incident** : en retirant les deux fronts, le corps de `v_eglise_loin` a été supprimé par erreur ; les commits 82bda0c4 et 33de36df (poussés, à ne pas reprendre) avaient un paquet sans l'église. Rétabli, avec l'essai « Notre-Dame-de-Lorette est dessinée ». La pierre du relevé ne vaut que pour un volume à `rue` : l'église de `maubeuge1` garde ses tons, les deux lieux ne la teintent donc pas pareil (à trancher au raccord).

**Pas vérifié** : la planche finale `apres.jpg`, refaite après ce rétablissement et la fusion, n'a pas été regardée (les vues de près regardées datent d'avant) ; teinte des ombres portées au sol (zones de mesure mal choisies) ; le pictogramme de la rue Le Peletier de près ; l'essai neuf n'a pas été montré rouge sur le paquet v1 ; l'essai `relais` T194 a échoué une fois sur un délai (1,66 s pour 1,5), vert à la relance ; temps d'image ; iPhone.

## T652, étape 3 : façades et commerces (27 déc., paquets v3 puis v4)

Toujours **hors jeu**. Relevé et état des noms : `commerces.md`, « La Fayette et Le Peletier ».

- **Noms** : les 18 noms propres de `peletier` restés sans marque cherchés sur le web (20 recherches, nom et métier seuls). Deux remplacés : La Grange aux Oies (deux restaurants de ce nom) devient Ferme Estampille, L’Olivette Gourmande (un restaurant « L’Olivette » à Marseille) devient Le Mezzé Baladeur, cherchés à leur tour. Registre des marques non consulté.
- **26 devantures** à la place du relevé, 24 décrites dans la fiche (`style.boutiques`), 2 sur des clefs communes (`banque`, `ferme2` pour le local vide). Rue La Fayette, côté D : La Salamandre Assurances, La Dentelure, La Bonne Gazette, Basile Frisquet, Banque, Verdurine ; côté G : Mutuelle (pan de la rue de Provence), Le Tourteau Rieur, Enchères Marteau-Plume, Framboisine, rideau baissé. Virage : Le Dé à Coudre Bleu (La Fayette au-delà du virage, hors de l'aire), Ferme Estampille (pan face au virage). Rue Le Peletier, côté G : Maison Perluche, Le Radeau à Makis, Cordonnier, puis La Croque Rieuse et Les Besicles d'Oscar après la porte de `maubeuge1` ; côté D : Le Mezzé Baladeur, Four de Nonna Zita, La Pause Cadran, Teinte Toujours et La Papaye Songeuse (rue en travers), Tarif Pirouette, Le Calque Pressé, Cases en Cascade.
- **Place** : sur La Fayette `[côté, début, fin, clef]` ; ailleurs `[[x, y], longueur, clef]`, le point sur le mur. Le point du relevé est le milieu de l'immeuble : l'essai demande 8 m au plus, plus la longueur de la ligne du tableau. Les trois restaurants du 43 rue La Fayette (immeuble en coin) sont posés sur son mur de la rue Le Peletier, celui qu'on longe ; Ferme Estampille est sur le pan voisin de ses trois voisins du relevé, faute de place (14,5 m pour quatre).
- **Teintes** : aucune mesure (aucune photo de la rue Le Peletier) ; choisies par métier, vert sombre du café du relevé (La Bonne Gazette), bandeau blanc du Tourteau Rieur.
- **Devantures** : celles de `boutiques.py`, vitrines de 0,62 à 1,3 m de fond (2 à 1,3 m, 5 à 0,9 m), bandeau et cadres en relief ; `terrasses` 0. Deux noms en capitales (Le Dé à Coudre Bleu, Le Radeau à Makis) : `enseignes_rue.py` n'a pas de « à » en bas de casse, outil commun non touché.
- **Deux voisines jamais pareilles** : `voisines_distinctes` ; deux commerces qui se touchent n'ont ni la même clef ni le même métier sous le même bois (essai).
- **B950, réglé** : `fronts_par_immeuble` et une ligne d'`etages`. Rangée 20, immeuble du milieu : 23,0 puis 26,1 m (IGN 25,0) ; rangée 19, dernier immeuble : 16,8 puis 19,9 m (IGN 19,0). Le pas d'étage de 3,1 m ne permet pas mieux. Six rangées sont recoupées par immeuble (16, 19, 20, 26, 27, 30) ; hors B950, quatre immeubles changent de hauteur d'après les étages du relevé, sans comparaison à l'IGN : rangée 16, 19,9 puis 23,0 m sur 9 m ; rangée 26, 23,0 puis 13,7 et 16,8 m ; rangée 27, 23,0 puis 19,9 m sur 16 m ; rangée 19, troisième immeuble (B969).

**Étages et rez-de-chaussée sans commerce (v4)** : les dessins communs de B949 (`fayette.md`, étape 3 bis), poussés en fin d'étape, sont allumés dans la fiche : `variantes` (hauts), `rdc_sobre` (croisées, baies de bureaux à glace sombre et portes d'immeuble au lieu des arcades et devantures répétées, sur les fronts qu'on longe), `angles_arrondis` (cinq pans neufs, rangées 114 à 118). Rien de dessiné ici pour ce point.

**Mesuré** (`lieu.mjs`), v2, v3 (commerces) puis v4 (dessins communs) : 1 122 848, 1 324 676 puis 1 322 704 octets (+199 856 sur v2 ; 988 453 téléchargés) ; 26 621, 32 883 puis 33 421 triangles au pire (+6 800) ; 20, 24 puis 25 appels ; 15,5 puis 17,7 Mio de textures ; 16 matériaux dérivés, 0 écart. Douze vues à la caméra du jeu, les mêmes en v2 et en v4 ; les dix dans le lieu : 30 à 38 appels devenus 35 à 44, 51 802 à 68 448 triangles devenus 62 104 à 78 781 ; les deux vers la place : 97 et 85 appels devenus 102 et 90, 189 296 et 128 265 triangles devenus 199 873 et 139 035. Trois constructions de v3 et deux de v4 identiques à l'octet. Restent libres 26 579 triangles et 15 appels (réserves de `maubeuge1` et de l'église tenues).

**Reste** :
- B969 : rangée 19, troisième immeuble (26 à 45 m après le virage, côté G) : 23,0 m depuis `fronts_par_immeuble`, aucun étage au relevé ; hauteur de l'IGN non consultée.
- Hors du cadre : Le Rocher Princier, Cuisine de Quartier, Serrurier (s 635 à 637, G), à poser par `maubeuge1`. L'administration de s 586 (G) n'a pas de plaque.

**Pas vérifié** : Le Dé à Coudre Bleu, La Papaye Songeuse, Cases en Cascade et Les Besicles d'Oscar ne sont sur aucune des douze vues de près (l'essai mesure leur fond et leur nom) ; lecture des noms autrement que sur des vignettes de 600 pixels ; un mât à moins de 1,5 m d'un nom (`t553-commerces` ne couvre pas ce lieu ; deux mâts du trottoir passent devant un nom depuis la chaussée) ; nuit ; temps d'image ; iPhone. L'écorce des chênes : la photo de `zones_royale_platanes.py` n'a pas pu être téléchargée ici (hôte refusé), paquet pourtant identique entre deux constructions.

## T653, étape 5 : raccord de `maubeuge1` (27 déc., paquet v5)

Toujours **hors jeu** (raccord à `fayette` à faire). Détail et essai : `maubeuge1.md`, même titre.

- `style.voisin` : `loin-maubeuge1-sol`, `-volumes`, `-mur`, `-mur-dos`, `-feuilles` tirés du paquet de `maubeuge1`, et la barrière `porte-maubeuge1` 0,3 m après la porte (à 0,95 m, la règle `marche-mur-invisible` trouvait 19 cases d'arrêt sans rien de dessiné). La façade de fermeture, 33 m après la porte, est ôtée (`ouverts`) : on voit le carrefour de Châteaudun (B951).
- Fronts coupés aux mitoyens de la porte (`fronts_net`) ; quatre commerces et deux lignes d'`etages` passés la porte sont à `maubeuge1` : 22 devantures. Les essais `t652-commerces` et `t652-profil` suivent (commerces et immeuble passés à l'enfant ; la bordurette lue par son dessus).
- **Notre-Dame-de-Lorette** vue de la rue Laffitte (`eglise_loin` à `rue`) : emmarchement, quatre colonnes rondes sur base et sous chapiteau, frise, corniche, tympan en creux à groupe sculpté, rampants, trois statues, chambranle, niches, antes ; plus de 150 triangles au portique (essai). Même pierre que dans `maubeuge1`.
- B980 : `salamandre-assurances` (clef `salamandre` avant la fusion de `main`, prise par `elysees`) et `mutuelle` en agence, `tarif` en épicerie ; Le Dé à Coudre Bleu et Le Radeau à Makis en bas de casse.
- `voisin.py`, `elaguer` : un enfant hors jeu mais nommé par `style.voisin` compte parmi les yeux (sans cela les faces vues de `maubeuge1` seul étaient ôtées).

**Mesuré** (`lieu.mjs peletier --neuf`, tout OK), v4 puis v5 : 1 322 704 puis 1 374 012 octets (66 % ; 1 027 035 téléchargés) ; 33 421 puis 33 523 triangles au pire (56 %) ; 25 puis 31 appels (78 %, un ATTENTION) ; 17,7 puis 17,9 Mio de textures.

**Pas vérifié** : l'église détaillée n'a été regardée sur aucune vue ; le reste comme `maubeuge1.md`.

## T654, étape 5 : paquet v6 (27 déc.)

Rebâti parce que `maubeuge1` change (v5) : la vue lointaine lit son paquet, et `percer` retaille les grandes pièces du sol (`maubeuge1.md`). 1 374 012 puis 1 374 028 octets, 33 523 triangles au pire, 31 appels, 17,9 Mio : rien d'autre ne change. La porte vers `maubeuge1` est passée en voiture et à pied (`maubeuge2.md`, `maubeuge1.md`). Le raccord à `fayette` rebâtira ce paquet : partir de la v6.

## T652, étape 5 : raccord à `fayette`, la rue ouverte jusqu'au viaduc (27 déc., paquet v7)

**En jeu**, avec `maubeuge1` à `maubeuge4` : on va du boulevard Haussmann au viaduc de la rue de Maubeuge, à pied et en voiture. `fayette` v8, `peletier` v7, `maubeuge1` v6, `opera` v6, `maubeuge3` v6, `maubeuge4` v4 ; `maubeuge2` inchangé.

- **Raccord** : `fayette` montre `peletier` en couleurs de sommet (`style.voisin`), `peletier` montre `fayette` de même (`style.repli`) ; fronts coupés à la porte des deux côtés (`fronts_net`). Clefs neuves de `voisin.py` : `large` (largeur du sol percé à la porte), `fond` (où commence le dessous couleur de chaussée).
- **Façades en travers de la rue** : `opera`, `maubeuge3` et `maubeuge4` fermaient encore la rue par une façade au bord de leur cadre, à 35 à 97 m de la porte ; le lieu d'à côté ouvert, on la voyait barrer la rue et on la traversait. Vu sur la planche de marche, pas par le contrôle. Ôtées (`ouverts` ; `sans_fermeture` pour `opera`, dont le sol doit rester celui de `haussmann` à l'octet). Essai `t652-raccord.test.mjs`, rouge sur `opera` et `maubeuge3` d'avant.
- **Retour de `peletier` à `opera` d'une traite** : `peletier` gardait la seconde place jusqu'à 150 m de sa porte, `opera` ne se rouvrait qu'à 118 m de la sienne à 14 m/s et sa façade lointaine passait à 15 m de la voiture. Clef neuve au catalogue, `cedeA` 120 (`peletier`) et `retourA` 195 (`fayette`) : 44 m à 14 m/s, 45 m à 8 m/s. Le prix : les voitures garées de `peletier` disparaissent à 120 m au lieu de 150, vues seulement si l'on se retourne.
- **En voiture** (`t652-portes` et `t652-rue-vite.test.mjs`) : la rue entière à 8 et 14 m/s (8 aux carrefours tournants), aller et retour, d'une traite : aucun choc, aucun frein, deux lieux au plus ; façade lointaine la plus proche à 39 m (`maubeuge1`, au retour).
- **La file** de La Fayette est à 1,8 m à droite de l'axe : à gauche, les refuges de la piste cyclable portent feux et potelets jusqu'à 0,2 m de l'axe.
- **Notables** : quatre bâtiments « pas visible » et un « rien de particulier » passés au rang 3, que l'essai demande une fois le lieu en jeu ; cinq candidats de `maubeuge1` ajoutés au rang 3.
- **À pied** (sonde aux flèches, rendu logiciel, 844 × 390, trois trajets) : voir « Mesures » ci-dessous.

**Mesures** (sonde) : `opera` à `peletier` 608 m et retour 618 m, `peletier` à `maubeuge2` 639 m, `maubeuge1` au viaduc 1 258 m et retour 1 342 m : aucune image noire, aucune erreur de page, deux lieux au plus, 27 à 97 appels et 47 000 à 157 000 triangles (sans les gens proches ni les photos) ; façade lointaine à 38 m au plus près ; caméra 1,15 m au plus par image pour 0,83 m de marche. Aucun paquet de lieu demandé au démarrage. Page : 4 288,48 puis 4 289,18 ko (+0,7 ko).

**Pas vérifié** : le retour `maubeuge2` à `peletier` à pied sur les derniers paquets (sonde bloquée au carrefour de Châteaudun ; faite entière, 684 m, sur les paquets d'avant la correction des façades, qui ne touche pas ces lieux) ; la voiture au jeu (banc seulement) ; nuit ; temps d'image ; iPhone ; en ligne (serveur à redéployer pour ouvrir ces lieux à plusieurs).

Paquet v8 (fusion du 27 déc.) : rebâti sur `fayette` v9 ; seules les teintes du sol et des volumes du repli changent. 1 515 480 octets.

## Dernière passe : poches du joueur, vues lointaines (T710, 28 déc., paquet v9)

- **Virage** (748 ; 1506) : la première boîte va 5 m plus loin (y 201), son coin nord tombe dans la seconde. Essai rouge sur les boîtes d'avant.
- **Portes** : deux boîtes de biais, sur les dix premiers mètres, passent de la largeur de `fayette` (20 m) à la nôtre (18,8 m) ; la seconde boîte a la largeur de `maubeuge1` et finit en face de lui (0,3 et 0,2 m de décalage avant).
- **Vue lointaine** de `maubeuge1` tirée de son v7. 1 513 080 octets, 33 appels.

## T710, suites : rien n'accroche (28 déc., paquet v12)

Redan du carrefour (766 ; 1498) en pan coupé ; poteaux à 0,95 m ; rangées garées ramenées dans la chaussée, la voiture de (756 ; 1533), à 0,90 m sur une avancée de trottoir, ôtée (20 puis 19). 41 222 puis 40 448 triangles. Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Mobilier remis (B1050, 28 déc., paquet v13)

Un réverbère et une corbeille revenus (21 et 7, comme avant T710). Restent ôtées : une borne sans passage de 0,95 m et la voiture à 0,90 m sur le trottoir. Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : plaque et maisons distinctes (B950, B960, 29 déc., paquet v14)

Au « 586 G » (736,9 ; 1581,4), plaque blanche lisse de l'administration à côté de la porte. `voisines_distinctes` "fronts" : 7 couples de maisons voisines du même dessin avant, aucun après. Notre-Dame-de-Lorette ne se voit pas de (685 ; 1424), cap 99,5. Pas vérifié : iPhone, temps d'image.

## B1080 : Notre-Dame-de-Lorette refaite (29 déc., paquet v15, `maubeuge1` v13)

- **Un seul dessin**, `tools/lieux/commun/lorette.py` (`poser`), pour les deux lieux : mêmes volumes, même pierre, même place (portail en (651,17 ; 1637,56), axe à 102,4°). `eglise_loin` ne fait plus que l'appeler ; l'ancien volume et son `chevet` sont ôtés.
- **Mesures** : emprise d'OpenStreetMap, hauteurs du LiDAR HD de l'IGN : égout du portique 17,6 m, faîte 20,7, bas-côtés 12,1, tour de 7 m de côté centrée à 52,5 m du portail, haute de 34,2 m. L'ancienne tour (9 m, 31 m) était fausse.
- **Dessin**, d'après photos de Wikimedia Commons et Panoramax (la pierre est celle d'après le ravalement ; en 2021 elle était noire) : quatre colonnes corinthiennes détachées du mur, dédicace BEATAE·MARIAE·VIRGINI·LAVRETANAE, fronton sculpté, trois statues, bas-côtés en retrait, abside, baies cintrées à claustra, grille, bacs plantés.
- **D'où on la voit** (calcul sur les triangles du paquet, œil à 2,7 m, puis captures) : tout entière au bout de la rue Laffitte, du passage clouté du carrefour La Fayette ((691,4 ; 1443,9) cap 102) ; elle y est petite, à 200 m. Du carrefour de Châteaudun dans `maubeuge1`, un angle du portique seulement ((736,4 ; 1625,6) cap 172). Les rues de Châteaudun et Fléchier qui la bordent sont hors de l'aire : ces deux vues ont été prises en caméra libre.
- **Coût** (`lieu.mjs`) : 33 appels (inchangé) ; pire vue 40 448 puis 50 349 triangles ; 18 Mio ; paquet 1 494 136 puis 1 590 552 octets, 1 187 199 téléchargés. `maubeuge1` : 38 appels (inchangé), 45 756 puis 54 976 triangles, 1 381 698 octets téléchargés.
- **Pas vérifié** : temps d'image, iPhone, nuit. Essai : `client/test/b1080.test.mjs`.

## T1022 : les retours sans commerce peint (B1151, 30 déc., paquet v16)

`rdc_sobre` "retours" : les fronts des rues de côté perdent leurs arcades et devantures peintes, comme à `fayette` (B961). 53 803 triangles au pire, 1 590 552 puis 1 632 632 octets. Essai : `b1151-retours.test.mjs`, rouge sur le paquet d'avant.
