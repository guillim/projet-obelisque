# Le Rond-Point des Champs-Élysées (lieu `rondpoint`)

## T612, premier jet (27 déc.)

Cotes, commerces, œuvres : `docs/details-rondpoint.md`. Enfant de `champs` (porte x -600, vers l'ouest), rang 20, `proto` 11. **Dans le jeu depuis T680** (paquet v5) : on y entre par la porte de `champs` ; le bout ouest (x -993,75) reste fermé par son bac et sa haie tant qu'`elysees` n'est pas raccordé.

- **Constructeur** `rondpoint` (`tools/lieux/commun/rondpoint.py`) : le brouillon `boulevard`, plus huit bassins avec jet, la vasque de la fontaine du Cirque, le théâtre du Rond-Point à son emprise (volume, baies, comble). Marigny est dessiné par `champs` : son emprise reste vide ici.
- **Allégé** : un arbre du relevé sur plusieurs (11 m), un banc sur trois, une lampe sur deux, relief 1,5, un seul bac par rue barrée (408 bacs coûtaient environ 9 000 triangles).
- **Mesures v1** (`lieu.mjs`) : 1 458 412 octets (70 %), 1 087 345 téléchargés (68 %), 31 989 triangles au pire (53 %), 20 appels sur 40, textures 17,5 Mio (73 %). Reste pour la vue lointaine de `elysees` : 28 000 triangles et 20 appels.
- **Vues** (rendu logiciel) : dans la chaîne (`horsJeu` ôté le temps de la sonde) l'avenue est nette ; seul, le lointain de la place recouvrait tout à l'ouest de x -706 : réglé par T618, ci-dessous.

## T618, le lointain de la place découpé (27 déc.), paquet v2

- **Le lointain de la place ne traverse plus le lieu.** Ce que `lointain.ts` posait dans le cadre (chaussée qui monte de 8 m vers l'Arc, trottoirs, alignements, deux îlots, trois massifs) est dans `rondpoint-loin` et `rondpoint-massifs` ; la chaussée grise de `bords.ts` (x -706 à -606) dans `rondpoint-chaussee`. Les trois sont dans `remplace` (`docs/domaines/decor/lointain.md`, « The west cut »). C'est cette chaussée grise, posée sur le sol du paquet, qui faisait l'enrobé près de la porte : le sol du paquet y était déjà pavé (relevé : `sett` de x -583 à -878).
- **`sansPlace` 410** (il était à 90) : plus que la profondeur de l'aire (393,75 m), ce qui dit que la place se voit de partout (`moteur.md`, T556) : elle reste dessinée dans tout le lieu, l'obélisque se voit dans l'axe, pâle dans la brume à 700 et 900 m. Le contrôle exige une valeur dans une chaîne. `elysees` en hérite : sans `sansPlace` à lui, la place sortirait du dessin 10 m après sa porte, d'un coup, en vue.
- **Raccord** : l'exception de B936 est retirée (T701b) : le lieu n'a plus de mur en commun avec les îlots lointains qu'il remplace.
- **Plus d'immeuble en travers de l'avenue** au bord ouest : `sans_bout` "o" (le bout que le brouillon pose au bord du cadre). L'aire y reste fermée par son bac et sa haie.
- **L'Arc** se voit dans l'axe depuis la porte ; sa carte vient de l'horizon peint de la place, à sa vraie place et à sa vraie taille (`poserArc`).
- **Contrôle** : les deux exceptions du lointain (5 714 et 2 926 cases) sont ôtées ; il reste une case à hauteur de corps en (-815,6 ; -40,4), qu'elles cachaient, en exception (B935).
- **Mesures v2** (`lieu.mjs`) : 1 458 016 octets, 31 931 triangles au pire, 20 appels. Vues (lieu seul, rendu logiciel) : vers l'ouest 46, 38 et 25 appels à x -640, -800, -975 ; vers la place 80 et 89 appels à x -900 et -700 (195 000 et 204 000 triangles), sans `champs` à côté, qui en ajoutera jusqu'à 39.

## T625, théâtre, fontaine, fronts, commerces, bassins, pelouses (27 déc.), paquet v3

- **Théâtre du Rond-Point** (`commun/rondpoint_theatre.py`), d'après les parties du relevé : rotonde à seize pans (socle, grande baie cintrée en retrait de 35 cm entre deux piles, bandeau, attique, corniche), comble conique vert-de-gris à verrière annulaire, lanternon, flèche à 26 m ; à l'ouest la barre de l'entrée (35 m, trois portes cintrées sous un avant-corps, comble à deux pentes), à l'est le portique à quatre colonnes et son fronton. 2 043 triangles. Solides au contour du relevé, comme avant. Aucun nom sur le bâtiment.
- **Fontaine du Cirque** : fonte sombre, pied à huit pans, quatre enfants adossés au fût, grande vasque d'où l'eau tombe en nappe, petite vasque et pomme de pin. Bassin à la taille du relevé (5,7 m).
- **Fronts** : `fronts_de` du constructeur donne à chaque mur d'au moins 5 m la hauteur de son immeuble (niveaux du relevé moins rez-de-chaussée et comble, 3,2 m par étage, `rdc` 5 m, `glace` 3,4 m) et le coupe en maisons de 20 m dont le genre change de l'une à l'autre : corniches de 9,3 à 28,5 m. `style.publics` : deux hôtels particuliers sans boutique. `fronts_en_plus` : le mur du sud-ouest que le plan ne rendait pas (on voyait le ciel à travers l'immeuble depuis T612). Les pavillons d'un ou deux niveaux restent au brouillon.
- **20 commerces** (`commun/boutiques_rondpoint.py`, tableau de `details-rondpoint.md`), posés par point sur leur mur ; noms passés par `t553-commerces.test.mjs`. Les avenues qui partent du rond-point sont hors de l'aire : on les voit du rond-point, à 15 m et plus.
- **Six bassins** : margelle de 55 cm, jet central de 4,2 m, couronne de cinq petits jets. **Massifs** du relevé peints dans le sol en plages de fleurs (aucun triangle ; des plaques posées sur un tapis vert se lisaient comme des cartes à jouer). Luminaires-fontaines et `Headstand` : pas dessinés.
- **Jardins** : pelouse (136, 152, 84) sans raies de tonte (`herbe`, `tonte`), ombre des arbres adoucie (`flou_arbres` 4, `ombrage`), arbres à la hauteur du relevé (`arbres_haut` 15,5).
- **B935 réglé** : l'immeuble de 20 m en travers du jardin sud (x -816 à -764, y -43) était un `building=roof` du relevé, un abri sans murs ; il n'est plus un immeuble. Exception `marche-corps` ôtée.
- **Rue en biais** (`rues_etroites`) : la boîte droite de la rue du nord entrait de 1,1 m dans ses fronts ; elle est resserrée de 1,3 m de chaque côté.
- **Payé par** : `perces` 0 (étages à plat, balcons en volume), `terrasses` 0 (trois terrasses de commerces restent), candélabres, potelets et corbeilles en copies (`mobilier_copies`), bord est versé dans le mobilier, `pas` et `pas_sol`.
- **Mesures v3** (`lieu.mjs`) : 1 730 012 octets (82 %), 1 291 801 téléchargés, 47 524 triangles au pire (budget de la tâche 48 000), 29 appels, textures 19,5 Mio. Vues (lieu seul, rendu logiciel, poses de l'avant) : 34 à 85 appels, 56 000 à 180 000 triangles avec la place.
- **Limites** : rien d'après photo (teintes, baies, lettres) ; massifs plats et flous de près (texel de 0,4 à 0,8 m) ; les massifs se traversent ; l'eau de la grande vasque cache les enfants ; étages des fronts plats à moins de 10 m ; la réserve de triangles sous 48 000 est de 476 : `commun/caches.py` (non lancé) en rendrait. Aucune suite de rendu, rien sur iPhone.

## T630, plates-bandes, bordure des pelouses, théâtre en pierre à joints, fontaine allégée (27 déc.), paquet v4

- **Plates-bandes** (`commun/rondpoint_jardin.py`) : les massifs ne sont plus peints dans le sol (un tapis de camouflage, flou de près). Des six grands massifs du relevé, près des bassins, il reste une plate-bande de 2,6 m de large : bordure de pierre en chanfrein de 12 cm, terre, coussin de feuillage, deux rangs de fleurs en talus (blanc au bord, rouge ou rose au faîte, une couleur par plate-bande, jusqu'à 0,66 m). Les fleurs sont des cartes découpées cuites dans le maillage des houppiers, sur son atlas : la carte lit en long la colonne des quatre gerbes (têtes de 8 cm), ni appel ni texture de plus. Le reste des massifs et les deux petits sont de la pelouse. Solides `zone-massif` : on ne les traverse plus.
- **Bord des pelouses** : le sol peint (texel de 0,25 à 0,4 m) le rendait flou sur 0,8 m. Contours simplifiés à 1 m, les mêmes pour la peinture et la bordure ; la peinture déborde de 0,5 m (`bord_herbe` 0 : sans flou), et sur chaque côté une bande du sol de 1 m, 2 cm au-dessus des dalles, lit la texture 1,15 m plus loin, où les dalles sont franches : 411 bandes dans le maillage du sol (822 triangles), aucun appel de plus. Une première bordure de pierre en `vcFlat`, posée à 3 cm, était sous les dalles (`SLAB_H` 0,10 m) : tout ce qui se pose dans un jardin part de `SLAB_H`.
- **Théâtre** : les murs lisent l'atlas des façades du lieu sur les maillages des fronts (`z-mur`, `z-mur-dos` selon le soleil) : pierre crème à joints (assises de 0,58 m, un rang de 1,65 à 2,7 m par quadrilatère, le rang du haut finit dans l'ombre peinte sous la moulure), refends au soubassement, corniche à modillons. Piles, bandeau, tableaux et combles restent en `vcFlat`. Mesuré à la première version : 2 237 triangles (1 483 `vcFlat`, 754 sur l'atlas) contre 2 043 ; l'attique ramené ensuite à un rang (32 de moins, calculé). Pas d'encadrement mouluré autour des baies : il faudrait une pièce peinte dans l'atlas (`Maisons.pieces`), dont les cinq tons sont tous lus ici.
- **Fontaine du Cirque** : la nappe fermée de la grande vasque est remplacée par huit filets de 26 cm, à 22,5° de part et d'autre de chaque enfant (`nappe(..., filets=)`). Les petits jets des six bassins passent de 28 à 14 triangles.
- **Payé par** : arbres du relevé à 11,8 m d'écart au lieu de 11 et aucun à plus de 8 m de l'aire (248 → 221), petits jets, et `caches.txt` (`python3 tools/lieux/commun/caches.py rondpoint`, en dernier : 1 027 triangles jamais vus sur 37 103, de 37 580 yeux, 4 min 13). **À refaire quand le bâti change.**
- **Mesures v4** (`lieu.mjs`) : 1 694 148 octets (81 %), 1 264 893 téléchargés, **46 923 triangles au pire** (plafond de la tâche 47 000), 29 appels, textures 19,5 Mio, 890 solides. Étapes : 49 970 au premier jet ; 48 906 sans les deux petits massifs, petits jets et contours allégés ; 48 554 avec la bordure dans le sol et les arbres hors de l'aire ôtés ; 47 211 à 11,5 m d'écart avec `caches.txt` ; 46 923 à 11,8 m. Vues (lieu seul, rendu logiciel, 15 poses) : 35 à 78 appels, 60 654 à 165 568 triangles.
- **Contrôle** : `raccord` (exception connue) compte maintenant les murs du théâtre : 11 tronçons au lieu de 8, 10,1 m au faîte.
- **Limites** : contours des pelouses en pans droits (un octogone autour de la fontaine) ; les enfants de la fontaine, fonte sombre sur fond sombre, se lisent mal à plus de 8 m ; fleurs vues de dos (face arrière des cartes non dessinée) : seul le talus d'en face se voit ; piles du théâtre en aplat à côté de murs à joints ; trous après `caches.py` cherchés sur 15 vues à la taille d'une planche, pas image par image. Aucune suite de rendu, rien sur iPhone.

## Raccord, ce qui manque

1. **`champs` se ferme** au bord ouest : bacs solides à x -600,7 en travers de l'avenue. Il faut les ôter et poser `porte-rondpoint` ; il est plein (59 983 triangles sur 60 000, 39 appels) : retirer d'abord environ 3 000 triangles.
2. **Vue lointaine** du Rond-Point dans `champs` (`loin-rondpoint`) et de `champs` ici (`repli`, `remplace`) : aucune. `champs-loin` garde 13 sommets dans l'aire (le bord x -606 de ses trottoirs, un coin du Grand Palais lointain vers (-680 ; -110)) : à voir alors.
3. **Appels de dessin vers la place avec `champs` dessiné à côté** : à mesurer dans la chaîne (plafond 150) ; si c'est trop, `ecran` ou un `sansPlace` au-delà de l'aire.
4. **Bout ouest** : fait par T685 (plus bas).
5. **Serveur** : `proto` 11 (T695), à redéployer à la main à l'ouverture.

## Limites

Façades, théâtre et enseignes sans photo ; luminaires des bassins non dessinés. Voiture non conduite dans la sonde. iPhone et temps d'image non mesurés.

## Essais

`npm run check -- --lieu rondpoint` ; `client/test/t625.test.mjs` (théâtre, fronts, mur ajouté, abri ôté) ; `client/test/t630.test.mjs` (plates-bandes, murs du théâtre sur l'atlas, filets de la fontaine, bandes au bord des pelouses) ; `t553-commerces.test.mjs` (noms) ; `client/test/t618.test.ts` (rien de la ville lointaine dans l'aire, témoins des pièces remplacées, carte de l'Arc).

## T680, la porte de `champs` (27 déc.), paquet v5

- `horsJeu` ôté. Le sol s'arrête à x -600 (il allait à -599). `repli-*` (cinq appels, 2 395 triangles et 250 images d'arbres) : les triangles mêmes de `champs`, théâtre Marigny compris, pris par `vue_lointaine.poser` ; nommés dans `repli`. `remplace` : aussi `champs-loin`, `champs-massifs`, `champs-chaussee` et les quatre `zone-champs-loin-rondpoint-*`.
- 1 898 656 octets, 49 320 triangles au pire, 34 appels. Vers la place avec `champs` à côté : 112 appels et 223 557 triangles au plus sur quatre vues (rendu logiciel). `sansPlace` 410 gardé.
- Ordre de construction : `rondpoint`, `champs`, `rondpoint`, `champs` ; deux tours rendent les mêmes octets. Essai : `t680-raccord.test.mjs`. Détail et défauts vus : `PROGRESS.md`, « T680 — La porte ».

## T684, la porte de `champs` prend les promenades (27 déc.), paquet v6

- **`style.porte_large` [-40, 37]** : la boîte de la porte va de y -40 à 37 (elle allait de -14 à 8), le muret du bord est ne reste qu'au-delà, la barrière `porte` (884 triangles) couvre toute la largeur. `gorge` 11 reste la demi-largeur de la chaussée.
- **Grand Palais** : son emprise est mise à part (`GRAND_PALAIS`, comme Marigny) : les immeubles posés dessus dépassaient l'aile que `champs` dessine (le pan beige vu vers (-640 ; -95), pignons ôtés par T571). T687 (v7) : `champs` v10 ferme tout le tour de l'emprise (`pan_nu`, `docs/lieux/champs.md`) ; l'image `repli-volumes` le prend en entier (2 870 triangles, 2 155 avant).
- **Image de `champs` (`repli-volumes`, 2 155 triangles, 1 584 avant)** : tout ce que `champs` dessine à l'ouest de x -606 y est pris (`poser`, `tout`), vu ou non des poses : Marigny et l'aile du Grand Palais, autour desquels on marche. « Pris » n'était pas « entier » : `champs` avait déjà ôté le côté ouest de Marigny (`caches.txt`), l'image avait donc le même trou, jusqu'à T855. L'éclat clair vu de (-850 ; 40) était trois triangles du toit de Marigny restés seuls (teinte 1,41) ; non regardé à nouveau de près.
- **Arceau à vélos** en (-605,9 ; -16,4), passé l'ancien bord : pas de dessin, son solide est ôté (`rendre`).
- **Mesures v6** : 1 884 532 octets, 1 408 515 téléchargés, 49 060 triangles au pire, 34 appels. Vues : 57 à 108 appels, 107 967 à 222 028 triangles.
- **Reste** : au nord de la chaussée, côté Rond-Point, la promenade est une allée de 3,2 m entre des pelouses (le relevé donne le Carré Marigny comme un parc entier) : on y marche droit, mais sur l'herbe.

## T685, la porte d'`elysees` (27 déc.), paquet v8 (v6 est celui de T684, v7 celui de T687)

- **Porte à x -1000, d'un mur à l'autre de l'avenue** (y -36,7 à 32,9, la largeur de l'aire d'`elysees`, lue dans sa fiche) : chaussée et les deux trottoirs. Une boîte de l'aire va jusqu'à la porte (le plan s'arrêtait à 6 m du bord du cadre : ses cases y sont rendues jouables, sinon arbres et réverbères y restaient sans solide). Le bac à haie qui barrait le bord est ôté ; il en reste 2,3 m contre la façade sud, là où l'aire du Rond-Point est plus large que celle de l'avenue (un ressaut, donc un arrêt : il a son dessin).
- **`porte-elysees`** (1 300 triangles, x -1000,45) et **`loin-elysees-*`**, six maillages, 3 572 triangles tirés du paquet d'`elysees` (`style.raccord_ouest`, `raccord_loin.py`, clef `vue`) : façades au soleil et dos au soleil, volumes (troncs cuits), vitrines à l'ombre, le rideau de platanes taillés (670 triangles, ceux du vrai), le sol sans sa peinture.
- **Mesures** (`node test/lieu.mjs`) : 2 072 332 octets (1 548 842 téléchargés), 54 008 triangles au pire, 41 appels : exception bornée à 41 dans `exceptions.mjs` (accord du propriétaire, 27 déc. : 46 au plus pour cette PR). **Il reste 24 820 octets** sous `octetsMax`.
- **Vues** (une sonde, rendu logiciel, paquet d'avant la fusion de T684) : porte fermée 46 à 55 appels et 71 360 à 81 771 triangles ; ouverte 59 à 63 appels, 98 467 à 103 229 triangles.
- Ordre de construction : `rondpoint`, `elysees`, `rondpoint` (chacun lit le paquet de l'autre) ; deux tours de suite rendent les mêmes octets. Essai : `t685-raccord.test.mjs`. Détail : `PROGRESS.md`, « T685 ».

## T689, les bouches de rue filent jusqu'à du bâti (27 déc.), paquet v11 (v10 est celui de T686)

- **`style.fuites`** (`tools/lieux/commun/rue_loin.py`), hors du cadre, sans solide : au nord (y 130, x -847,5 à -606) le jardin continue 70 m, sol relu en miroir, trois rangs de platanes, front de cinq étages au fond ; au sud-ouest (x -1000, y -57 à -106,5) la rue file 150 m au cap 243,4 entre deux fronts à plat jusqu'à un fond bâti. `RondPoint.bouts` n'y pose plus de façade nue.
- **Mur nord de la porte d'`elysees`** : les boîtes de l'aire qui finissaient à y 33,25 finissent à 32,9, la hauteur de la porte : plus d'arrêt à (-993 ; 33).
- **Mesures** (`node test/lieu.mjs`) : dans `PROGRESS.md`, « T689 ». Il reste moins de 3 ko sous `octetsMax`. Essai : `client/test/t689-bouches.test.mjs`.

Paquet v12 (fusion du 27 déc.) : rebâti avec les outils communs, qui savent maintenant écrire « à » et « û » en bas de casse. Seule la feuille des devantures change. 2 094 668 octets : 2,4 ko sous `octetsMax`.

## T701, arbres en rideaux, haie du bord nord, baies du théâtre (29 déc.), paquet v14

- **Arbres** : `style.arbres_tailles` ne taille que les rangs de l'avenue (`Brouillon.en_rang`, `commun/rondpoint_allees.py`) ; le reste du jardin garde ses houppiers, un arbre tous les 17 m au moins (clef `allees`). Aucun arbre sur le seuil de `champs` : le plan s'arrête à 6 m du bord, le tronc y serait sans solide.
- **Sable** sous les rangs et entre deux rangs voisins (grain `GRAIN_SABLE`, teinte en produit pour garder les ombres cuites) ; la pelouse et sa bordure suivent le nouveau contour.
- **Haie** : elle touchait déjà le sol, mais sur un bac du même gris que les dalles, et son bout coupé était creux. Elle sort maintenant de terre : cœur sombre, feuilles jusqu'au sol côté joueur, liseré de terre. Le solide n'a pas changé. Un trait noir restait au sol là où la caméra l'efface ; il est parti en ôtant le fond du cœur et en remontant ses faces intérieures à 6 cm (les deux ensemble : cause exacte non isolée).
- **Théâtre** : aile à deux niveaux de fenêtres droites, d'après photo ; rotonde et entrée gardent leurs baies cintrées, encadrées par estimation.
- **Coût** : 2 092 212 → 2 081 332 octets, 56 063 → 57 229 triangles, 42 appels et 21,2 Mio de textures inchangés. Temps d'image non mesuré.
- **Limites** : les murs d'arbres du lointain restent en boules (`champs` et `elysees` : refaits par T701b).
- Essai : `client/test/t701-allees.test.mjs`.

## T701b, les vues lointaines d'accord avec leurs voisins (29 déc.), paquet v15

- **Grand Palais** : la vue de `champs` (`repli-volumes`) montrait un mur nu à l'angle nord-ouest, et le relief de `champs-palais-ouest` sautait à l'ouverture. Elle porte maintenant ce relief, tel quel : 2 245 de ses 2 567 triangles, ceux qu'on voit d'au moins un point des jardins (`palais_vu`). Aucun appel de plus. Résidu connu : le vrai maillage apparaît à 130 m, la vue le montre à toute distance.
- **`souder`** réunit les sommets identiques en tout et garde l'ordre qui se comprime le mieux : même dessin, au bit près ; c'est ce qui paie le relief (sans elle, le paquet passait le plafond et **le jeu refusait de l'ouvrir**). Un essai qui compte des sommets doit donc compter des places.
- **Taches sombres au sol** (poses -800 ; 128,5 et -846 ; 128,5) : un défaut, pas l'ombre des arbres. C'était la terre brune peinte sous les haies en v14, large de 1,5 m et floue (texel de 0,25 à 0,4 m), que la caméra découvre quand elle efface la haie dans son dos. Le pied des haies est maintenant le sol lui-même, à 82 % de sa clarté.
- **Coût** : 2 081 332 → 2 090 232 octets (reste 6 920), 42 appels et 21,2 Mio de textures inchangés, 59 755 triangles au pire. Temps d'image non mesuré.
- Essais : `t701-allees.test.mjs` (quatre cas T701b, qui tombent sur les anciens paquets).

## T855, le théâtre Marigny entier (29 déc.), paquet v16

- L'image de `champs` porte le théâtre avec ses douze pans, aux mêmes triangles que `champs` v15 : rien ne change quand la porte s'ouvre. Cause et outil : `champs.md`, « T855 ».
- **Payé par** `caches.txt` refait : yeux de `champs` et d'`elysees` en plus des siens ; une face de plus de 0,15 m² qui ne couvre jamais plus de 2 pixels d'un œil est ôtée, sauf si une des 80 000 caméras libres en montre plus de 8.
- **Mesures** (`node test/lieu.mjs rondpoint`) : 2 093 908 octets (reste 3 244), 59 912 triangles au pire (reste 88), 42 appels. **Presque plein** : toute pièce de plus se paie ici.
- **Limites** : des pieds de mur de moins de 50 cm de haut, contre le sol, manquent vus de quelques points éloignés ; quelques pilastres du Grand Palais à plus de 200 m ne sont pas dans l'image (les poses de `poser` ne les voient pas).

## T961, deux retours sans mur au fond de la bouche nord-ouest (30 déc.), paquet v17

- L'immeuble à (-988 ; -58) n'avait pas de mur sur deux retours courts du relevé (2,5 m à x -988,3 ; 1 m à x -991,7) : du trottoir on voyait à travers lui les pignons d'`elysees`, comme deux plaques dans le ciel (B1312), porte ouverte ou fermée.
- **Réparé** par `style.fonds` (`style.pans` est sans effet ici : ce lieu n'a pas de `repere`), quatre étages, 13,8 m contre 13,7 pour le front voisin. Collisions et portes identiques.
- `loin-elysees-*` suit `elysees` v16.
- **Coût** (`node test/lieu.mjs rondpoint`) : 2 093 908 → 2 095 248 octets (reste 1 904), 59 912 → 59 960 triangles au pire (reste 40), 42 appels inchangés.
- Essai : `client/test/t961-elysees.test.mjs`.

## T990 (30 déc.), paquet v18

`loin-elysees-*` suit `elysees` v17 (mur de côté de l'hôtel bas) ; tout le reste est identique à la v17. 2 095 176 octets (reste 1 976), 59 960 triangles au pire (reste 40), 42 appels.
