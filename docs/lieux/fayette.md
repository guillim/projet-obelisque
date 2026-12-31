# Rue La Fayette (lieu `fayette`)

Premier des six lieux de la rue de Maubeuge (`maubeuge.md`), de la porte d'`opera` (411 ; 1127) à la coupe de `peletier` (s 311). Relevé : `../details-fayette.md` ; commerces : `commerces.md`, « La Fayette et Le Peletier ».

## T1291, la saleté des façades (31 déc., v21)

Même saleté et même dosage que `haussmann` et `opera` (`haussmann.md`, section T1270), par `style.salete`. Vu à la caméra du jeu et de près, au soleil et à l'ombre : coulures sous les appuis, vitres et boutiques propres, pas de trait net au pied.
- **Paquet** : 1 599 084 → 1 622 816 octets ; mêmes 28 maillages, 47 384 triangles et 19,8 Mio de textures que v20.
- **Pied de mur oublié** : les rez-de-chaussée des retours (`maisons.poser_rez_plat`, `rdc_sobre` « retours ») et les allèges sous croisée, baie et arcade gardaient des refends propres. Ici, 1 083 m de pied de mur restaient nets contre 61 m éclaboussés. Corrigé dans `maisons.py` (`rang`) : 512 triangles de mur au sol sur 516. Un lieu propre se bâtit comme avant.
- **Vue de `peletier`** : salie à son tour depuis T1296 ; `fayette` v22 (1 622 816 → 1 626 196 octets) ne change que par `loin-peletier-volumes`, et l'écart de teinte à cette porte a disparu.
- **Porte d'`opera`** : 1 225 triangles des façades d'`opera` sont dans les deux paquets ; 18 % n'avaient pas la même couleur avec v20, aucun avec v21.
- **Essai** : `t1270-salete.test.mjs`, la porte de `fayette`, sans Pillow ; rouge sur v20.
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre v20) : porte d'`opera` + 0,0 %, front sud au soleil − 0,2 %. Mêmes appels (63, 58).

## T651, fiche et premier paquet (27 déc.)

**Hors jeu** (`horsJeu`) jusqu'au raccord avec `opera`, étape à part. `opera` n'est pas rebâti.

- Brouillon en biais : `repere` [412,27 ; 1126,52 ; 47,45°], façades à x = ±10. `aire` : une boîte tournée à la porte (normale d'`opera`, 33° de la rue, demi-largeur 14,3) et la rue, demi-largeur 10, de s 12 à 311.
- Ouvert aux voitures, `proto` 9, `parent` `opera`, `sansPlace` 0. 12 voitures garées (`garees_max`) dans le sens réel (`sens_unique`). Arbres de la Ville seulement (`arbres_releve`).
- Exception `vie-autos` : aucune voiture dans les 53 premiers mètres (carrefour).

**Mesuré** (`lieu.mjs`) : 1 189 312 octets (887 158 téléchargés), 17 668 triangles au pire, 21 appels, 16,7 Mio de textures. Vues à la caméra du jeu (avant `sens_unique`) : 37 à 43 appels, 46 000 à 52 000 triangles en regardant le lieu ; 88 et 131 430 vers la place. La réserve pour la vue lointaine de `peletier` (3 000 triangles, 11 appels) reste libre.

**Vu sur les images** : près de la porte, des volumes beiges sans façades (grand magasin et siège de banque, dessinés par `opera` : vue arrière à faire au raccord). La coupe est fermée par des barrières devant les immeubles du carrefour suivant.

**Reste** : volumes des édifices, façades et commerces, notables (`tools/lieux/fayette/notables.json`), piste cyclable et couloir de bus, mobilier propre au lieu, raccord (vues lointaines, `porte-fayette` dans `opera`, retrait de `horsJeu`).

**Pas vérifié** : largeurs et hauteurs comparées à l'œil ou non comparées au relevé de l'IGN ; iPhone ; temps d'image.

## T651, étape 2 : volumes, lumière, sol (27 déc., paquet v2)

Toujours **hors jeu**. Détail des champs : `fiche.md`, « Profil d'une rue à sens unique ».

- **Chaussée.** Les grandes taches claires et brunes venaient des plaques de l'enrobé (`grain_route` 0,32) : 0,08. Usure : reprises de tranchées, piste plus sombre, film gras avant les passages et à l'arrêt.
- **Profil** (`style.profil`) : piste cyclable à contresens côté G (1,8 m, bordurette de 36 cm haute de 7 cm, ligne blanche, 5 tronçons, pictogramme à chaque tronçon de plus de 9 m, tirets et chevrons devant la cité d'Antin et la rue Taitbout) ; 3 files de 2,8 m jusqu'à la rue Taitbout, 2 de 3,4 m ensuite (la chaussée passe de 13,75 à 12,25 m) ; couloir de bus à D en pointillés jaunes de s 72 à 88 seulement (plus long, il vidait de voitures un cinquième du lieu, règle `vie-autos`) ; zigzag jaune de l'arrêt de s 298 à 308. Les 12 voitures garées sont toutes à D, hors du couloir et de l'arrêt.
- **Hauteurs** contre la BD TOPO (gouttière, immeuble par immeuble, `data.geopf.fr`, non commité) : 5 immeubles recalés par `etages`. Fronts de la rue après : G 19,9 m de s 48 à 189 (IGN 20,7 ; 18,3 ; 18,4), 23,0 m de s 204 à 316 (IGN 21,0 ; 20,7 ; 23,1 ; 24,1) ; D 23,0 m de s 54 à 310 (IGN 21,9 à 24,1), 26,1 m au-delà (IGN 25,5 et 26,0). Avant : G 23,0 m de s 132 à 316 ; D 19,9 m à s 131-146 et 181-221, 26,1 m à s 52-71. Combles : 3,0 à 4,2 m au-dessus de la corniche (relevé : 3 à 4 m estimés), inchangés.
- **Largeurs** : façades à 20 m (relevé : 20 m). Entre bordures, voir `../details-fayette.md` : le plan suit les bordures de la Ville, pas les 12 m du relevé.
- **Teintes** mesurées sur capture (rendu logiciel, soleil) : enrobé (80 à 85, 72 à 77, 74 à 78), trottoir (115, 105, 101). L'écart enrobé-trottoir est celui du relevé (bleu moins rouge : 8 de plus sur l'enrobé ; vert moins rouge : 2 de plus) ; la dominante chaude est celle du soleil, non corrigée.

**Mesuré** (`lieu.mjs`) : 1 179 692 octets (879 622 téléchargés), soit 9 620 de moins qu'en v1 ; 18 200 triangles au pire (532 de plus) ; 21 appels ; 16,7 Mio de textures ; aucun programme de plus. Vues à la caméra du jeu : 31 à 49 appels, 48 000 à 73 000 triangles dans le lieu ; 102 et 206 000 vers la place.

**Reste, pour les étapes suivantes** :
- B942, façades : le front G de s 204 à 316 n'a qu'une hauteur pour quatre immeubles de 20,7 à 24,1 m, et celui de s 132 à 189 est à 19,9 m pour 18,3 (essayer `fronts_par_immeuble`).
- B1010, façades : angle de la rue Pillet-Will côté D (s 258, x 10 à 15) : 5 m de mur nu entre deux rangées, vu de la rue. **Réglé en v5** (étape 3 bis), son bas en v17.
- Près de la porte (s 0 à 50), rien de changé : le carrefour reste sans files, et les volumes du grand magasin et de la banque attendent le raccord.
- Le couloir de bus réel est plus long ; voitures garées : 12 d'un seul côté, contre 6 à D dans le relevé (étape « vie »).

**Pas vérifié** : teinte des ombres portées (aucune mesure) ; le pictogramme vélo et le zigzag de près (vus de loin seulement) ; l'essai neuf n'a pas été montré rouge sur le paquet v1 ; temps d'image ; iPhone. Les taches mouvantes encore visibles au sol sont les ombres de nuages du jeu.

## T651, étape 3 : façades et commerces (27 déc., paquet v3)

Toujours **hors jeu**. Relevé des commerces : `commerces.md`, « La Fayette et Le Peletier ».

- **30 devantures** à la place du relevé, 26 décrites dans la fiche (`style.boutiques`, outil commun `commun/commerces_fiche.py`), 4 sur des clefs communes (deux pharmacies à gauche, une à droite, le rideau baissé de s 58). Côté D de s 54 à 181 : Jules et Pauline, Fournil Armand, La Sacoche, Le Régent, Pharmacie, Poire de Mie, Comptoirs Ricochet, Le Jasmin, Douze Heures, Allô Portable, Porte Voisine, Benoît Saint-Aubin, Fin de Série ; Hôtel Coffret et ses stores rouges de s 221 à 258. Côté G : Henri & Mila (s 50 à 76, mêmes lettres que dans `opera`), La Cascatelle, Hôtel Éminence, La Case Noire, La Tablée, Monoprune, Marmite Piquante, La Galettière, La Cagette, Intérim Santé, Rondeval, La Loggia.
- **Noms** (B1011, paquet v4) : tous les noms propres de `fayette` cherchés sur le web (marques dans `commerces.md`), 12 changés ; `t651-commerces` lit les noms sans la marque d’état. Registre des marques non consulté.
- **Teintes** : aucune mesure par commerce dans le relevé ; choisies par métier, sauf les stores rouges de l'hôtel (photo), Henri & Mila et Monoprune (repris).
- **Devantures** : celles de `boutiques.py`, vitrines de 0,62 à 1,3 m de fond, bandeau et cadres en relief. Trois noms sur lambrequin (La Tablée, La Cagette, Le Coffret) : plus petits que sur un bandeau.
- **Deux voisines jamais pareilles** : `voisines_distinctes` (brouillon) change le dessin d'une maison qui touche la même ; il n'y a que trois dessins de façade, la variété vient surtout des rez-de-chaussée.
- **B942, réglé** : `fronts_par_immeuble` et deux lignes d'`etages`. Front G de s 204 à 316 : 19,9 ; 19,9 ; 23,0 ; 23,0 ; 23,0 m sur cinq maisons (IGN 21,0 ; 20,7 ; 23,1 ; 24,1). Front G de s 132 à 189 : 19,9 m, inchangé (IGN 18,3 et 18,4 : le pas d'étage de 3,1 m donne 16,8 ou 19,9).

**Mesuré** (`lieu.mjs`), v2 puis v3 : 1 179 692 puis 1 446 388 octets (+266 696 ; 1 079 635 téléchargés) ; 18 200 puis 27 679 triangles au pire (+9 479) ; 21 puis 25 appels ; 16,7 puis 19,3 Mio de textures ; 14 puis 17 matériaux dérivés, 0 écart. Huit vues à la caméra du jeu, les mêmes avant et après : 30 à 41 appels devenus 35 à 46, 43 000 à 69 000 triangles devenus 57 000 à 83 000. Deux constructions de suite identiques à l'octet.

**Reste** :
- B1010, réglé en v5 (étape 3 bis) : le pan de 5 m à l'angle de la rue Pillet-Will (s 258, D) est toujours un mur nu sur toute sa hauteur (vue 590,9 ; 1318,2 ; cap -60,5). Un commerce posé dessus par `[[x, y], longueur, clef]` n'a rien donné : essai retiré.
- B949, réglé en v5 (façade vitrée) et v17 (glaces, métiers, bas des retours) : l'immeuble vitré récent (s 277 à 310, D) garde une façade de pierre, aucun outil de façade de bureaux n'existe ; pas de métier primeur, intérim ni jeux dans `pieces_vitrine.py` (La Cagette et La Case Noire ont des vitrines de bazar et de librairie, les agences celle d'une banque) ; les rez-de-chaussée sans commerce au relevé gardent arcades et librairies vertes répétées.
- Près de la porte (s 0 à 50) : rien de changé.

**Pas vérifié** : lecture des noms à 8 m autrement que sur des vignettes de 600 pixels de large ; nuit ; un mât devant un nom (`mats_cap` non réglé, l'essai `t553-commerces` ne couvre pas ce lieu) ; temps d'image ; iPhone.

## T651, étape 3 bis : angles, immeuble récent, hauts et rez-de-chaussée (27 déc., paquet v5)

Toujours **hors jeu**. Clefs de la fiche : `fiche.md`, « Angles, immeuble récent, hauts et rez-de-chaussée ». Les autres lieux de la rue les allument dans leur fiche (B960).

- **B1010, cause et correction.** L'angle de la rue Pillet-Will est arrondi au relevé : sept murs de 0,8 à 1,6 m. `Plan.rangees` ne fait un front que d'un mur de 2,2 m ou d'un mur aligné sur un autre : l'arc restait sans façade et montrait le noyau nu de l'immeuble (`volumes.noyau`). `style.angles_arrondis` (`commun/angles.py`) redresse chaque suite de petits murs sans front (0,5 m d'écart au contour au plus), coud ses bouts aux rangées voisines et en fait des fronts de son immeuble ; un pan dans le plan d'un front court le prolonge. Ici (`rangees.json`) : deux pans de pierre de 2,4 et 3,3 m entre (15,2 ; 259,1) et (9,9 ; 258,2), là où 5,4 m restaient sans façade.
- **Immeuble récent** (s 277 à 310, D, et ses retours) : `commun/facade_recente.py`, tout en volume sur le relief du mobilier, sans texture ni matière : hall vitré en retrait entre des piles, auvent, allèges de métal, une glace par trame de 1,35 m (clarté et part de ciel tirées au sort, 14 % de stores), lames verticales sombres, attique en retrait. Teintes [E], la trame sombre vient de la photo.
- **Hauts** (`variantes`) : en plus des trois dessins, trois variantes par maison, jamais celle de la voisine : persiennes blanches ou grises et un seul balcon filant ; dernier étage en retrait derrière un garde-corps, toit plat ; haut comble à deux rangs de lucarnes. Le rez-de-chaussée monte de 4,3 à 4,9 m selon la variante : les lignes d'étage de deux voisines ne s'alignent plus.
- **Rez-de-chaussée** (`rdc_sobre`) : là où le relevé n'a pas de commerce, croisées dans les refends, baies de bureaux à glace sombre et porte d'immeuble ; plus d'arcade ni de devanture verte tirée au sort sur les fronts qu'on longe.
- **Nom** : « Griffes en Stock » devient « Le Cintre Malin » (s 181 D), lu entier sur la capture.

**Mesuré** (`lieu.mjs`), v4 puis v5 : 1 447 608 puis 1 458 348 octets (+10 740 ; 1 088 430 téléchargés) ; 27 679 puis 29 169 triangles au pire (+1 490) ; 25 puis 26 appels (`fayette-murs-ombre`, 24 triangles : l'ombre portée sur les pans neufs) ; 19,3 Mio de textures, inchangé ; 17 matériaux dérivés, 0 écart. Six vues à la caméra du jeu, les mêmes avant et après : 39 à 107 appels devenus 40 à 108. Deux constructions de suite identiques à l'octet. `maubeuge3` rebâti : identique à l'octet ; `maubeuge2` rebâti : le même paquet avec et sans ce changement, mais différent du paquet commité (relevé ou outils d'avant, hors de cette étape).

**Reste** (B961, réglé en v17, voir la dernière section) :
- Les retours sur les rues de côté (fronts à plat de l'atlas) gardent arcades et devantures peintes.
- Au-dessus du troisième étage, les variantes sortent du cadre à la caméra du jeu quand on longe la façade ; de loin elles se lisent peu. Aucun essai ne les compte (seule l'empreinte de `lieux.test.mjs` les tient), ni `rdc_sobre`.
- Verre en aplats : pas de reflet ; stores en grandes plaques claires.
- Métiers primeur, intérim et jeux absents de `pieces_vitrine.py` (inchangé).
- Taches sombres de la chaussée : cause non cherchée, aucun réglage touché.

**Pas vérifié** : nuit ; fondu de la caméra contre la façade vitrée ; temps d'image ; iPhone.

## T651, étape 5 : chaussée lissée (v6), raccord à `opera` (27 déc., paquet v7)

**En jeu** depuis le paquet v7 : enfant d'`opera`, porte en (411,2 ; 1127,5), barrière.

**Chaussée marbrée : cause et correction.** `fayette` est un brouillon, `peletier` et `maubeuge2` des croisées, avec le même `grain_route`. La croisée lisse l'enrobé après l'avoir grené (`croisee.peindre_sol`, T388) ; le brouillon ne le faisait pas : à 0,43 m par texel, le grain peint texel par texel donne des taches de plusieurs mètres. `style.enrobe_lisse` (`sol_rue.lisser_enrobe`, le même calcul) lisse la chaussée du brouillon, et l'usure du `profil` est peinte après, comme dans la croisée.
- **Mesuré** (`t651-chaussee.test.mjs` : écart médian de clarté entre deux points à 2 m le long d'une file, rapporté à la clarté médiane ; trois files) : v5 0,0686 ; 0,0710 ; 0,0723 ; v6 0,0199 ; 0,0199 ; 0,0199 ; `peletier` 0,0178 ; 0,0178 ; 0. L'essai est rouge sur le paquet v5 (seuil : une fois et demie `peletier`).
- Paquet : 1 458 348 puis 1 322 680 octets. `lieu.mjs` : 1 322 680 octets (985 203 téléchargés), 29 171 triangles au pire, 26 appels, 19,3 Mio de textures, 17 matériaux dérivés, 0 écart ; vues à la caméra du jeu, lieu seul : 47 à 102 appels, 66 000 à 208 000 triangles.
- Vu sur les quatre vues d'avant (414 ; 1128 ; cap 30, 436 ; 1152 ; cap 227, 470 ; 1190 ; cap 227, 520 ; 1244 ; cap 47), lieu seul.

**Raccord à `opera` (B973), découpage inverse.** Le carrefour entier reste à `opera` : sol, immeubles, les quatre grands noms de T569, son arbre et son réverbère. `fayette` commence en travers de sa rue, 60 m après l'origine de son dessin (`repli.ligne`), et ne dessine aucun front là où le paquet d'`opera` a déjà une façade (`repli.fronts`, lu dans le paquet : `voisin.murs_du_voisin`). Mesuré dans les paquets : les murs d'`opera` longent la rue jusqu'à 104,8 m à gauche et 92,8 m à droite ; ceux de `fayette` commencent à 95,5 et 93,8 m. Sans `opera`, `fayette` montre le carrefour en couleurs de sommet (`repli-volumes`, `cuit`) sur le sol d'`opera` recopié (`repli-sol`) ; `opera` montre la rue de même (`loin-fayette-volumes`) et garde son sol passé la ligne dans `loin-fayette-sol` et `loin-fayette-bordures-20` (`sol_ici`).

- **Retour : `retourA` 170 au catalogue.** Le repli ne doit se voir que de loin. Sans cette clef, `opera` refermé n'était redemandé qu'à 60 m de la porte (ou à 9 s de route) et s'ouvrait à 44,9 m à 5 m/s et à 82,5 m à 14 m/s : on longeait ses fronts en couleurs de sommet. Avec elle, la parente est redemandée à 170 m de la porte (`pres` dans `zones/cycle.ts`, rempli par `zones.ts` pour la seule parente du lieu où l'on est) : ouverte à 154,8 m à 5 m/s et à 127,4 m à 14 m/s, soit 22,6 m avant son premier front (`t651-portes.test.mjs`, qui exige 20 m et échoue sans la clef). Toujours deux lieux au plus.
- **`cedeA` 85 (28 déc.)** : en remontant le boulevard, la rue garde la seconde place jusqu'à 85 m de sa porte au lieu de 150, sinon le tour de l'Opéra (`garnier`) s'ouvrait 2 m devant la voiture. Le prix : ses voitures garées disparaissent à 85 m, vues seulement si l'on se retourne.
- **Bâtir** `fayette` puis `opera` (chacun lit le paquet de l'autre : fronts et repli d'un côté, vue lointaine de l'autre). `haussmann` (v16) et `augustin` (v9) ne sont pas rebâtis ; `tools/lieux/haussmann` ne doit pas changer pendant qu'on bâtit `opera` (avec le `rangees.json` d'un autre essai, 257 triangles de mur changeaient et `t559-raccord` était rouge). Le sel d'un lieu enfant d'un `partage` est maintenant le sien (`style.sel`, `partage.py`) : celui d'`opera` est à 3, le base64 du paquet écrivait par hasard un nom refusé par `docs.mjs`.
- **Mesuré** (`t651-raccord.test.mjs`, relevé par `T651_MESURES`) : hauteurs égales de part et d'autre de la ligne sur 22 points de 25 (vue lointaine 22, repli 25) ; clarté de la chaussée 174,5 côté `opera` et 173,6 côté `fayette` à la ligne (`repli.clarte` 1,2, revenu à 1 en 30 m ; 145,2 à 45 m) ; part des façades de `fayette` posées sur celles d'`opera` 0,0007 ; repli posé sur `opera` à 0,924 (4442 triangles) ; vue lointaine posée sur `fayette` à 1,000 (6876 triangles au-dessus de 4 m). Mesures prises avant la fusion de la branche commune ; après elle, `fayette` rebâti change de 4 octets et les mêmes essais passent. Paquets : `fayette` v7 1 672 896 octets, `opera` v5 1 755 284 octets (limite 2 097 152).
- **Barrière** `porte-fayette` à 0,55 m passé la porte (0,95 avant) : la règle `marche-mur-invisible` trouvait 32 cases d'arrêt à plus de 1,2 m de tout dessin.
- **En voiture** (`t651-portes.test.mjs`, moteur et paquets réels) : à 8 et 14 m/s, aller depuis la porte d'`opera` avec `haussmann` encore ouvert, et retour ; puis retour à 5 et 14 m/s avec `opera` refermé : aucun choc, aucun frein de barrière, deux lieux au plus. La table `ETAPES` de `t550-conduite.mjs` a `fayette` (sans elle, prix d'étape indéfini et chantier sans fin).
- **Au jeu** (sonde, rendu logiciel, 844 × 390, flèches du clavier, la voie suivie de 60 m avant la porte à 211 m dans la rue) : à pied, aller et retour sans arrêt, deux lieux au plus, aucune erreur de page ; au retour `opera` est demandé à 171 m, en chantier à 153 m, ouvert à 148 m, et les fronts longés ensuite sont les siens. En voiture, aller : `fayette` demandé 50 m avant la porte, ouvert 25 m avant ; la voiture de la sonde a ensuite quitté la voie à 148 m (pilote au clavier, pointe à 19,6 m/s). Retour en voiture, `opera` refermé : demandé à 170 m, ouvert à 151 m ; la voiture de la sonde a ensuite heurté une voiture garée vers 140 m (pilote au clavier) et la fin du retour est faite à pied. Le trajet entier en voiture, dans les deux sens, n'est donc prouvé que par `t651-portes.test.mjs`. De 45 à 83 appels et de 83 000 à 155 000 triangles sur les vues relevées (sans les gens proches ni les photos).
- **Commerces** (`t651-commerces.test.mjs`) : chaque commerce du relevé est posé dans un seul lieu. `opera` a « Henri & Mila » (son `mila`) et le rideau baissé de 58 m (son `a-louer`) ; `henrimila` et `ferme2` sont retirés d'ici. « Jules et Pauline » (83 m) et « Fournil Armand » (92 m), à droite, sont ici depuis v10 (T710) : le front d'`opera` finit à 82,5 m.
- **Notables** : `pa_1230` (mosaïque protégée, à ne pas reproduire) et la place Adrien Oudin (sans monument, dans une rue de côté fermée) étaient au rang 2 avec l'état « rien de particulier », que `notables.test.mjs` réserve au rang 3 ; l'essai ne passait pas sur `fayette` tant qu'il était hors jeu (même fichier à la base 3b809c1f). Rang 3, raisons inchangées ; rien n'est noté « fait ».
- **Attendus changés** : `t559-raccord`, 270 solides et 78 bornes (la borne du milieu de la chaussée fermait l'ancien bout) ; `carte.test.ts`, « Rue La Fayette » n'a pas de place à l'ouverture de la carte et s'écrit agrandie deux fois (B989).
- **Limites** (B1014, `maubeuge.md`) : porte fermée, le sol passé la ligne est celui d'`opera` et devient celui de `fayette` à l'ouverture ; trois points de bordure sur 25 n'ont pas la même hauteur à la ligne. Teinte du sol, mur nu et commerces : réglés en v10 (étape 6).

**Pas vérifié** : nuit ; temps d'image ; taille de page avant et après ; iPhone ; en ligne. Aucune suite de rendu lancée ; vitest entier non lancé (GitHub).

## T652 : raccord à `peletier` (27 déc., paquet v8)

`peletier.md`, « étape 5 ». `fayette` s'arrête à la porte (s 311) et montre `peletier` au loin ; `retourA` 170 puis 195, parce que `peletier` ouvert derrière soi retardait le retour d'`opera`. Le dernier trait du zigzag est retaillé par la porte. `opera` v6 n'a plus sa façade de fermeture en travers de la rue (97 m après le carrefour).

Paquet v9 (fusion du 27 déc.) : rebâti avec les outils et `opera` v7 réunis ; le repli, le sol et quelques murs changent. 1 758 668 octets.

### Étape 6 : couture avec `opera` (T710, 28 déc., `fayette` v10)

- **Deux commerces** : « Jules et Pauline » (café, 83,6 à 88,6 m) et « Fournil Armand » (boulangerie, 89,4 à 95,2 m), à droite, dans `style.boutiques`. Plus aucun commerce du relevé ne manque (`t651-commerces`, `NON_POSES` vide).
- **Mur nu** : `voisin.murs_du_voisin` lisait la façade d'`opera` par cases de 0,5 m en tous sens ; il lit par 0,1 m le long du mur et `plan_lieu` cherche le bout par dichotomie : 0,23 m entre les deux façades au lieu de 1,02 m (`t651-raccord`).
- **Teinte du sol** à la ligne : `repli.clarte` [1.245, 1.205, 1.175] et `repli.clarte_trottoir` [1.127, 1.097, 1.1], réglés sur l'image du jeu. Trottoir à la ligne : 134, 128, 126 contre 135, 128, 128 côté `opera` (152, 151, 149 avant) ; chaussée 79, 73, 73 contre 83, 75, 79 (76, 71, 78 avant).
- **Mesures** : 1 549 068 octets, 44 246 triangles au pire, 28 appels, 20,0 Mio. La vue de `peletier` perd 846 triangles : des bornes y recevaient un tronc d'arbre (outil de `main`, T609).
- **Pas vérifié** : nuit, temps d'image, iPhone.

## Dernière passe : poches du joueur, vues lointaines (T710, 28 déc., paquet v11)

- **Poche au retour** : la seconde boîte commence 3,6 m plus tôt (y 8,4 au lieu de 12) ; son coin ouest dépassait la première, et le joueur qui rentrait vers `opera` s'y plantait en (405 ; 1140). L'arrêt noté en (435 ; 1119) était le bord sud du carrefour, abordé de face : l'essai prenait pour cap de la première boîte son grand côté, qui est en travers de la rue ; il prend maintenant celui de la porte.
- Une borne de plus, le reste du mobilier du bord glisse de 0,1 m environ. 1 549 192 octets, 44 246 triangles au pire, 28 appels.

## T710, suites : rien n'accroche (28 déc., paquet v14)

Mobilier seulement : poteaux à 0,95 m au moins les uns des autres. 43 322 puis 43 173 triangles. Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## Mobilier remis (B1050, 28 déc., paquet v15)

Un réverbère revenu (18, comme avant T710), glissé de moins de 3 m ; un arceau et un vélo à prendre, qu’un poteau empêchait, vers (586 ; 1318). Causes et règle : `maubeuge.md`, « Restes ».

## T710, suites : maisons distinctes (B960, 29 déc., paquet v16)

`voisines_distinctes` "fronts" au lieu de `true` : quatre couples de maisons voisines du même dessin d'un front au suivant avant, aucun après. `opera`, qui montre `fayette` de loin, est rebâti (v14) : seule sa maille `loin-fayette-volumes` change, au même nombre de sommets. Pas vérifié : iPhone, temps d'image.

## B961 : restes de l'étape 3 bis (29 déc., paquet v17)

- **Retours et pans coupés** (`rdc_sobre` "retours", au lieu de `true`) : les rangées restées à plat (rues de côté, pans de moins de 7 m) montraient les arcades et devantures peintes de l'atlas, jusque sur le trottoir. `Maisons.poser_rez_plat` les remplace jusqu'à 3,56 m (sous l'entablement du dessin) par des refends, des croisées et une porte d'immeuble par maison de plus de 7 m. Fenêtres renfoncées de 27 cm, tableaux et appui là où le relief est celui d'un front vu de près ; posées à 3 cm du mur ailleurs.
- **Immeuble récent** : `recente.piece` (clef de T711) met une pièce derrière chaque glace du rez-de-chaussée, presque noir avant. `recente.reflet` (nouveau) : les glaces d'étage reflètent ensemble la rue d'en face (pierre, fenêtres, toits, arrêtés vers 8,2 m sur la glace) puis un ciel en dégradé par sommet ; stores plus courts, teintés par la glace. Ni texture, ni matière, ni programme.
- **Métiers** : « RAPPEL MÉDICAL » et « randstade » passent de `banque` à `emploi`, « LE DAMIER DE L'OPÉRA » de `culture` à `jeux`, métier neuf (`damier` : échiquier, pions, dés ; `jeux` : pile de boîtes). `primeur` existait depuis B980.
- **Taches sombres de la chaussée** : cause trouvée et corrigée en v6 (grain non lissé, étape 5 ; tenu par `t651-chaussee`). Aucune tache relevée sur les douze vues ; les ombres mouvantes sont celles des nuages du jeu.
- **Essai** : `b961-fayette.test.mjs` compte les hauts de maison des fronts longés (9 simples, 4 à persiennes, 2 à attique, 2 à haut comble), interdit toute arcade ou boutique peinte au bas des rangées, et veut des glaces en dégradé. Rouge sur v16 (57 rangées peintes, glaces unies) ; comptes rouges sur un paquet bâti sans `variantes`.
- **Mesuré** (`lieu.mjs`), v16 puis v17 : 1 547 272 puis 1 582 116 octets (1 150 346 puis 1 176 227 téléchargés) ; 44 187 puis 47 698 triangles au pire ; 28 appels, 18 matériaux dérivés, inchangés ; 19,9 puis 19,8 Mio de textures. Douze vues à la caméra du jeu, mêmes poses : 32 à 82 appels dans les deux cas, 57 790 à 116 623 puis 59 072 à 117 478 triangles (foule comprise). `maubeuge2` bâti avec et sans ce changement : identique à l'octet. `rangees.json` inchangé : `opera` et `peletier` ne sont pas rebâtis.
- **Limites** : aux étages, les retours restent à plat ; le reflet est peint pour un regard depuis le trottoir, il ne bouge pas avec la caméra ; les fonds d'îlot, à 50 m de la rue, gardent sur leur tranche le dessin de l'atlas.

**Pas vérifié** : nuit ; temps d'image ; iPhone. Aucune suite de rendu lancée.

## T991 : le coin de la rue Halévy rendu à `opera` (B1440, 30 déc., paquet v19)

- **Défaut** : rue ouverte, `fayette` posait sa copie de la maison du coin (445 à 458 ; 1092 à 1115) devant la boutique rouge d'`opera`, l'enseigne et la vitrine se mêlaient au mur. La maison passe en `volumes` de genre `voisin` : `fayette` n'en garde que l'ombre au sol, `opera` la dessine seul.
- **`opera` rendu** (cédé à plus de 150 m, redemandé à 195) : le coin ne se voit pas à plus de 72 m de l'origine de la rue. S'il tarde à revenir, `repli.garder` tient la maison entière dans la vue de remplacement : 1 143 triangles, jamais dessinés avec `opera`. Sans cela, un quart des rayons tirés sur le coin passaient au travers.
- **Tout le lieu comparé** (v18, v19) : seuls partent les murs, la pierre et les volumes de cette maison (342 triangles) ; les feuilles `sol`, `sol-c` et `route-00` changent sous son ombre ; mobilier et collisions inchangés. `loin-fayette-volumes` d'`opera` reçoit 14 petits triangles de mobilier que la copie cachait, (464 à 472 ; 1096 à 1104). `peletier` ne dessine pas ce coin.
- **Coût** : 1 588 140 puis 1 601 288 octets ; 47 100 puis 47 901 triangles au paquet, 342 de moins à l'image quand `opera` est là.
- **Essai** : `t991-carrefour.test.mjs` (47 rayons sur la boutique cachés en v18, aucun ensuite ; le coin plein dans la vue de remplacement).

**Pas vérifié** : nuit ; temps d'image ; iPhone. Aucune suite de rendu lancée.

Paquet v20 (T1022) : rebâti pour la vue lointaine de `peletier` v16 (B1151), 1 599 084 octets ; rien d'autre ne change.
