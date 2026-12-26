# Boulevard Haussmann (lieu `haussmann`)

## T385, le brouillon (25 déc.)

Bout droit de la rue Tronchet (x ±14, y 957 à 1016), puis 440 m de boulevard au cap 14,2°. Cotes : `docs/details-haussmann.md` ; champs de la fiche : `fiche.md`, « Lieu en biais ».

- **Aire** : sept boîtes calées sur les fronts du relevé, au lieu d'une de 227 × 14,7 centrée en (205, 1075) : le milieu des fronts passe 0,7 m plus au sud, le front nord recule de 14,8 à 15,9 m de l'axe d'ouest en est, le front sud avance de 15 à 12,5 m au dernier îlot. Fin à 440 m, juste avant la traversée de la Chaussée d'Antin.
- **Chaussée, refuges, terre-plein, place ronde** : tirés des bordures de la Ville, sans rien écrire à la main. 70 arbres, 36 mâts (éclairage public), 20 passages, les 10 bouches de métro du relevé (glissées de 6 m au plus entre les arbres), 44 voitures garées.
- **Grands magasins** : emprise du relevé, hauteurs du relevé (25,2, 28,3, 30,7, 34 m). Quatre tours d'angle aux arrondis de l'emprise ; celle du sud-ouest est à (-0,1 ; 1041,8). Auvents, baies, gradins, combles, hauteurs des tours et des passerelles : à l'estime. L'entrée des passages reste nue.
- **Coupole non dessinée** : sommet à 43 m, 40 m derrière un front de 34 m ; du trottoir d'en face il faudrait 78 m, du fond de la place ronde 51 m (calcul).
- **Opéra** : son vrai contour, à 30 m de haut (à l'estime) ; la cage de scène (58 m) n'est pas dessinée.
- **Rue du Havre** : maillage `loin-havre`, deux fronts et le pavillon à horloge à sa place (-164, 1241). À 270 m le cadran se perd dans la pierre du fronton à la résolution de la sonde.
- **Immeubles ordinaires** : les façades de l'atlas, comme à Tronchet ; un noyau nu derrière (les angles arrondis du relevé n'ont pas de façade, on voyait au travers et des pignons flottaient).
- `lieu.mjs haussmann --neuf` : toutes les règles passent, 1 338 360 octets (64 %), 43 022 triangles au pire (72 %), 26 appels (65 %), 17,9 Mio de textures (75 %), aucun `ATTENTION`. Au plus 108 appels et 212 604 triangles sur les cinq vues de la planche, le lieu seul, sans Tronchet.
- Temps d'image non mesuré ; rien sur iPhone ; jamais vu enchaîné.

**Ce que la compétence `ajouter-un-lieu` dit mal ou ne dit pas** : « pas de porte de zone à zone » (faux depuis T381) ; 250 × 500 m et 700 m de l'obélisque au plus (592 m de long et 1 200 m passent ici) ; `--nouveau` ne sait ni parent, ni barrière, ni repère : la fiche s'écrit à la main ; rien sur un lieu en biais, ni sur un brouillon tenu hors du jeu ; `controle.md` ne dit pas que la sonde d'un lieu enfant a besoin de tous ses parents.

## T386, les quatre grands magasins et le sol (25 déc.)

- **Magasins anciens** (`genre: ancien`) : quatre tours rondes de 10 m (étages) sur une base de 9,2 m, piles engagées, tambour à huit arcades, dôme bleuté à côtes, œils-de-bœuf dorés, lanternon, flèche ; travées de 8 à 9 m en creux de 50 cm, trois baies de fer et de verre entre pilastres cannelés ; bandeau de rosaces d'or sur bleu-vert ; attique à arcs ; comble courbe à côtes et lucarnes ; marquise de verre en pente ; quatre femmes drapées par magasin, à 7,4 m, dessinées ici ; passerelle à deux niveaux.
- **Magasins récents** (`genre: falaise`) : marbre clair sur base plus foncée, travées de verre nervuré en saillie de 0,5 m (deux par travée, magasin à gradins) ou de 1 m à pans coupés (magasin à dôme), deux étages en retrait à balustrades, dalle continue à dessous lumineux.
- **Rez-de-chaussée du boulevard** : vitrines de 7 m, profondes de 1,3 m, fond peint, estrades, un mannequin et des paquets en volume, glace à cadre de bronze sans vitre dessinée ; sept entrées en tout, vantaux seulement 20 cm en creux (au-delà, l'arrêt du joueur paraît un mur invisible). Rues de côté : les mêmes dessins à plat. Le mur de fond de T284 passe derrière les vitrines.
- **Lumière** : le soleil rase le front du boulevard (part directe 0,13). Trois matériaux de `t38-vitres`, aucun programme : front rasant avec le renvoi de la rue, plein soleil, ombre portée ; sous 0,3 une face ne prend pas d'ombre portée (des vitrines voisines sortaient l'une claire, l'autre noire).
- **Atlas** `magasins` 1024 × 640 et masque au quart, 3,6 Mio.
- **Fermetures** : potelets tous les 1,3 m sur les trottoirs, barrières de ville basses sur la chaussée, une planche rouge et blanche sur trois. Un passage piéton que la fermeture couperait n'est plus peint, ni ses feux (deux cas).
- **Sol** : les taches venaient des plaques de l'enrobé (± 16 % sur 9 m), pas des arbres ; ramenées à ± 3 % (`grain_route`) ; ombre des couronnes plus douce (`ombrage`).
- **Mesures** : 1,46 Mo (70 %), 51 374 triangles au pire (86 %), 28 appels (70 %), 21,5 Mio de textures (90 %). Sur les 15 vues, 58 appels au plus vers l'est ou de face, 109 depuis le fond, **150 vers l'ouest depuis (172, 1068, 215)** : la place entière était dessinée derrière la rue (68 depuis T389). 288 295 triangles au plus.
- **Supposé, faute de photo libre des fronts côté boulevard** : le nombre et la largeur des travées, la place des entrées et des statues, les deux dessins de travées des magasins récents, leurs retraits et leur marquise, les motifs de la mosaïque, le bas des tours. Regardée, non copiée : une photo du haut des tours au crépuscule (visitparisregion.com). La toiture vitrée ou moderne visible au-dessus d'un des magasins anciens n'est pas dessinée.
- **Limites** : dômes cachés par les platanes depuis le trottoir, lus surtout de la rue Tronchet et de la place ronde ; les vitrines répètent quatre décors ; vitrines éteintes la nuit ; pas de reflet dans les glaces du rez-de-chaussée. Temps d'image non mesuré, rien sur iPhone.

## T389, le raccord à la rue Tronchet (25 déc.)

Paquets `haussmann` v2, `tronchet` v4, `royale` v20, à bâtir dans cet ordre. `ZONES_PROTO` 4 : **un serveur pas redéployé laisse le boulevard fermé en ligne** ; hors ligne il s'ouvre.

- **Porte** à y 960, `sansPlace` 0, donc ni `ecran` ni pièce de la place : vers l'ouest depuis (172, 1068), 68 appels au lieu de 150.
- **Ce qu'on voit de la rue Tronchet** (`loin-haussmann-*`) : les triangles du paquet du boulevard visibles de la rue, tour d'angle, magasin et façades, pas un second dessin (`commun/voisin.py`). La tour mince de T382 est partie.
- **Ce qu'on voit du boulevard** (`repli-*`) : la rue Tronchet à plat, l'église au fond dans l'axe. Relais à 180 m.
- **Sol** : la feuille du boulevard s'arrête à y 960, celle de la rue aussi ; bordures de la rue menées à celles de la Ville ; pavés jusqu'à y 976, comme au relevé.
- **Rues fermées** : ce qui ferme une rue y porte son ombre ; sans elle le bout ouest était blanc de soleil.
- **Vers la rue du Havre** : aire prolongée d'environ 36 m au nord-ouest par deux boîtes tournées ; ouverte en T402.
- **Limites** : `loin-haussmann` n'a ni voitures ni passants tant que la porte est fermée ; triangles du paquet à 92 %, textures à 90 % : rien de gros ne s'ajoute sans retirer.
- Essais : `t389-raccord.test.mjs` (six cas, avec témoins).

## T402, la porte de la rue du Havre (25 déc.)

Paquet v3. Le raccord est décrit dans `havre.md` (T402).

- `loin-havre-*` : 4 300 triangles du paquet de la gare, cadran entier, et un morceau de sa feuille de sol ; `porte-havre` : barrière basse. L'atlas des façades est celui de la gare (mêmes rangées ordinaires, plus ses pièces) : aucune texture de façade en plus.
- **Pignons** : à un angle aigu, le pignon d'une rangée sortait par le front d'en face (pans bruns en l'air au bout est). Un pignon qui quitte l'immeuble n'est plus dessiné, dans les lieux en biais seulement ; deux pans ferment l'îlot à (450, 1112).
- **Rue Tronchet vue du carrefour** : ses rues de côté ont leur façade du fond et leur sol ; on y voyait le ciel.
- **Plein** : 40 appels sur 40, 58 575 triangles (98 %), textures 22,0 Mio (91 %), 1 638 640 octets (78 %). Rien ne s'ajoute sans retirer (B748).

## T442, angles, Opéra et vélos (25 déc.)

Paquet v4.

- **Angle arrondi de l'est** (329, 1091) : le noyau nu de l'immeuble se voyait sur huit étages ; trois `pans` y mettent des façades à sa hauteur, combles en onglet.
- **Triangle d'ardoise** à l'entrée de la rue du Havre : une façade de 4,9 m, à cinq étages, prise entre le pignon et le comble de ses voisines à sept ; l'immeuble est relevé à sept (`etages`).
- **Arrière de l'Opéra** : premier dessin, à l'estime ; refait en T452.
- **Passage de la porte du Havre** : le sol change de paquet 7 m après la porte et non dessus ; passage et refuge sont tout entiers ici, porte ouverte ou fermée.
- **Vélos** : pneu en couronne de douze pans et trois diamètres de rayons, 60 triangles par roue au lieu de 8 (`mobilier_rue.roue`, commun à toutes les rues).
- **Place faite** : `elaguer` et un noyau dessiné seulement là où aucune façade ne le cache. Mesuré (`lieu.mjs`) : 58 068 triangles (97 %, 58 575 avant), 40 appels, 1 634 116 octets (78 %), textures 21,9 Mio.

## T452, l'arrière de l'Opéra refait d'après l'élévation et les photos (26 déc.)

Paquet v6. Cotes, sources et licences : `docs/details-haussmann.md`, « Opera, rear ».

- **`commun/opera.py`**, un seul maillage (`haussmann-opera`, 1 126 triangles) et une matière (`z-mur-opera`, dérivée de `t38-vitres`, aucun programme). Vrais volumes : cour, ailes à pans coupés, corniches d'onglet, portail percé, grilles, cage de scène, corniche rampante, archivolte, trophées, obélisques, lyre, rotondes.
- **Relief sculpté dans l'atlas** (`opera`, 512 × 640) : chaque carreau est un champ de hauteurs en mètres, éclairé une fois (lumière rasante, ombre portée du relief, creux). Le demi-pignon sert deux fois en miroir, sa lumière vient donc d'en haut ; les autres carreaux la reçoivent de la droite, comme la façade.
- **Une matière pour toutes les faces** : la normale est penchée vers le soleil ou à l'opposé, sa part directe tenue entre 0,12 et 0,46 (`CLARTE`). L'ombre de l'aile ouest coupe le fond de la cour en biais.
- **Appel rendu** : `repli-murs-dos-b` (118 triangles, second ton à l'ombre du repli de la rue Tronchet) fondu dans `repli-murs-dos`.
- **Mesuré** (`lieu.mjs`) : 57 578 triangles au pire, T453 comprise (avant elle : 57 293, contre 58 068 au départ), 40 appels, 1 718 980 octets (82 %), textures 23,7 Mio (99 %, 21,9 avant) : **plus de place pour une texture**.
- **À l'estime** : profondeurs des moulures, dessin des sculptures, corps bas entre l'administration et la scène, rotondes de côté, candélabres. Deux bannières pendent toujours aux ailes sur les photos : non dessinées (ni enseigne ni affiche).
- **Limites** : à la caméra de jeu, qui ne se lève pas à pied, le faîte sort du cadre à moins de 110 m environ de la scène ; de près (moins de 45 m) les textures sont sous un texel par pixel. `havre` montre encore 7 triangles du repli dans l'ancien ton jusqu'à sa prochaine construction. Pas de nuit, pas de temps d'image, rien sur iPhone.
- Essai : `t452.test.mjs` (creux de la cour, portail percé, pente du pignon).

## T451, le relief des immeubles ordinaires (26 déc.)

Vaut pour `tronchet`, `haussmann`, `havre` et tout lieu à `maisons`. Paquet v7.

- **Ce qui manquait** face à des photos libres (Commons : « P1030425 Paris VIII rue Tronchet rwk », « Rue Havre Paris IX 2021-06-28 - 1 », « Bd Magenta 52-a », « Avenue de l'Opéra 2009 » ; aucune dans Git) : refends et chaînes d'angle, garde-corps à chaque croisée, consoles sous les balcons, frontons, guirlandes et clefs, bandeaux, corniche à modillons, lucarnes en rang, reflet du ciel et des toits d'en face dans les vitres.
- **Dans l'atlas** (`facade_relief.py`) : trois immeubles entiers sculptés en hauteurs, éclairés une fois, avec ombres portées sous balcons et corniches. Même taille et mêmes pièces qu'avant : aucune texture, aucun appel, aucun programme de plus ; le paquet prend environ 80 ko.
- **En volume** (`maisons.py`), là où l'aire longe le front : croisées des deux premiers étages percées, appuis, consoles, dalles de balcon à deux ressauts, devantures en applique à vitre en retrait, arcades, portes cochères, corniche.
- **Payé par** : fronts cachés derrière d'autres à relief 0 (`Plan.se_voit`), potelets en copies de douze triangles vues jusqu'à 40 m, barrières à sept barreaux, bornes, mâts, corbeilles, tables et bacs à moins de pans, une haie taillée d'un bloc à la place de quatre arbustes.
- **Non retenu** : le verre de `vitrage.py` aux vitrines. Une couche fondue et ses triangles par vitrine, avec 3 à 5 % de triangles libres ici et au Havre ; les vitrines gardent un reflet peint et celui de `t38-vitres`.
- **Mesuré** (`lieu.mjs`, avant T451 et ses voisines → fin) : `tronchet` 50 306 → 47 689 triangles, 39 → 38 appels ; `haussmann` 58 068 → 57 308, 40 → 38 ; `havre` 55 071 → 56 934, 30 → 34 (la gare de T453 en prenait 56 969). Vues, personnes détaillées non comprises : (11 ; 885) cap 91, 72 910 → 72 914 triangles, 46 → 45 appels ; (-47 ; 1065) cap -48, 179 607 → 173 300 à 175 100 selon les passants, 74 → 71.
- **Limites** : le verre est très sombre à l'ombre ; au-dessus du 2e étage le relief est peint ; trois dessins d'immeuble se répètent, seuls le ton, la hauteur et les devantures changent.
- Essai : `t451-relief.test.mjs` (échoue sur les anciens paquets).

## T482, les enfants devant les vitrines (26 déc.)
Treize petites familles debout devant dix vitrines du front nord, celles que le relevé de T481 a choisies : liste `VITRINES` de `shared/comportements/enfants.ts` (un point et un cap par vitrine). Ni rail ni estrade, les photos récentes n'en montrent pas. Rien n'est dans le paquet de la zone : les gens sont faits et dessinés par le jeu, en deux appels de dessin, et les passants du boulevard les contournent. Si une vitrine bouge dans le paquet, déplacer sa ligne. Règles : `docs/domaines/comportements.md` ; corps : `docs/domaines/personnages.md`.
