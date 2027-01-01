# Boulevard Haussmann (lieu `haussmann`)

**Depuis T559 (26 déc.), l'est du boulevard est le lieu `opera`** (`opera.md`) : Galeries Lafayotte, Gourmet et Opéra y sont ; ce qui suit a été écrit quand tout tenait en un seul lieu.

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

## T455, le boulevard s'ouvre vers l'ouest (26 déc.)

Paquet v8 ; le raccord est raconté dans `augustin.md`. L'aire gagne 66 m à l'ouest du carrefour, une seconde barrière basse et la vue lointaine de l'autre boulevard (3 415 triangles).

- **Payé par** : barrières à travées plus larges, trois terrasses au lieu de cinq, bornes tous les 32 m, un anneau de moins aux mannequins, seuils des vues lointaines relevés, petits maillages fondus dans leurs voisins (`fondre`). Opéra et relief des façades inchangés.
- **Une façade garde son dessin** quand l'aire s'agrandit : numéros et tirages repris de `rangees.json`. Sans cela la vue que `havre` et `tronchet` ont du boulevard ne correspondait plus.
- `havre` v7 (T530) montre l'angle sud-ouest du carrefour d'aujourd'hui.
- **Mesuré** : 57 308 → 59 884 triangles, 38 → 40 appels, textures 23,7 → 23,9 Mio, 1 866 740 → 1 916 132 octets. **Plein en triangles, appels et textures.**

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

## T530, les grands magasins d'après photos récentes (26 déc.)

Relevé, couleurs, sources : `docs/details-haussmann.md`, section 6. Construit dans `haussmann` v9 ; la conception suit.

**Construit**

- **Façades** : les deux magasins récents sont devenus des façades haussmanniennes ordinaires (`maisons.py`, genre `m` : rien sous 6,1 m, étages plats, balcons), comme sur les photos ; le genre `falaise` est supprimé, `recent` le remplace. Les anciens gardent tours, travées et combles, allégés : deux statues par magasin au lieu de quatre.
- **Rez-de-chaussée** (`commun/devantures.py`) : laque noire à filets, ou granit brun ; vitrines de `Z_BAS` 0,6 à `Z_HAUT` 2,9 m, 1,45 m de fond. L'atlas est peint plus sombre et la matière remontée de 1,45 : les vitrines, peintes sans ce rabais, paraissent éclairées sans matière lumineuse. Portes en creux de 25 cm seulement : à 55 cm la règle `mur-invisible` comptait 57 cases.
- **Dix belles vitrines**, centrées à 5 cm près sur les places de T482 (`VITRINES`), sans y toucher ; dans l'ancien paquet, deux tombaient devant une porte ou un pilier : bain de mer, mode, orchestre des chats, train, manège, atelier. Deux voisines ne répètent jamais un décor. Les autres sont simples (fond, joues, quelques silhouettes).
- **Glace** : un maillage `haussmann-verre` sur `nappe-eau`, traits de lumière et rue pâle derrière. Son nom finit par `-verre`, donc `au_loin` ne le recopie pas chez les voisins.
- **Auvents** (`auvent`, 5 m vus, 4,6 m bâtis) et **stores** (`store`) ; leur ombre est peinte au sol (`couverts`).
- **Enseignes** (`commun/enseignes.py`), bannières à emblème, fleurs géantes. Lettres au trait, sans police.
- **Place trouvée** : `facade-m` au quart, l'atlas `magasins` à 1024 × 912 rangé par un petit calcul (`ranger`, marges recopiées autour des carreaux sombres), terrasses de café 3 → 2, mâts à cinq pans. `pas` et `pas_sol` (T455) posés aussi sur `haussmann`, `havre` et `tronchet` : sans eux les paquets passaient les 15 Mo téléchargés.

**Mesures** : `haussmann` v9 1 897 928 octets, 59 777 triangles au pire, 40 appels, 23,7 Mio de textures ; `havre` v7 1 651 032 octets, `augustin` v3 1 954 192, `tronchet` v9 1 541 168 ; tous les paquets, 14 930 580 octets téléchargés sur 15 000 000. À la caméra du jeu, neuf vues comparées à v8 : de 1 appel de moins à 2 de plus ; la pire, (110, 1049.5) vers l'ouest, passe de 66 appels et 114 341 triangles à 66 et 116 276, puis à 67 et 117 081 avec les enfants de T482 (paquets définitifs). **128 programmes avant et après, aucun lié pendant les vues.** Le masque `facade-m` au quart, regardé à 5 m d'une façade ordinaire contre v8 : aucune différence vue.

**Sous les auvents** : 97 m à pied devant chaque groupe sans un arrêt, caméra à 2,35 m et 4,7 m de recul constants ; en voiture, 64 m sous l'auvent et 70 m sous le store, puis une entrée depuis la chaussée, sans un arrêt, caméra entre 2,89 et 3,01 m (l'auvent est à plus de 4,1 m, le bord du store à 3,03 : 2 cm de marge). Seuls un platane et un feu ont arrêté la voiture, tous deux dessinés.

Essai : `t530-magasins.test.mjs` (échoue sur v8).

**Limites** : la haie du trottoir et les lettres de mosaïque ne sont pas faites ; aucune zone n'est ouverte la nuit ni au monde de Noël, l'éclairage nocturne des vitrines n'a donc pas été essayé ; les deux étages au-dessus du store restent le dessin de T386 ; l'ombre portée du joueur reste nette sous l'auvent. Temps d'image et iPhone : non vérifiés. Registre des marques : non consulté.

### Conception

**Écarts, du plus gros au plus petit, à hauteur de piéton**

1. **Rez-de-chaussée** : il est noir, avec des vitrines chaudes ; le nôtre était clair, en pierre, plein de vantaux dorés. Gain très fort, c'est tout ce que voit la caméra sur le trottoir.
2. **Auvents** : 5 m de profondeur, quatre nervures crème et lambrequin rouge (magasins de l'est), store de toile sombre (magasins anciens) ; les nôtres sont des dalles minces de 2,3 m. Gain très fort, de la chaussée aussi.
3. **Magasins récents** : façades haussmanniennes ordinaires, pas de falaise de marbre à verres en saillie, qui n'existe pas sur le boulevard. De x 179 à 209, c'est même un immeuble d'habitation. Gain fort, et de la place rendue.
4. **Enseignes, bannières, fleurs géantes** : absentes. C'est ce qui fait reconnaître le lieu. Gain fort.
5. **Vitrines** : trois fois quatre décors plats qui se répètent. Gain fort de près.
6. Rotonde est à colonnes et médaillons d'or, mosaïque à grandes lettres, haie basse au bord du trottoir (x 100 à 157), marquises courbes aux deux bouts. Gain moyen.

**Vitrines : les trois techniques essayées** (vitrine de 3,6 × 2,3 m, profonde de 1,5 m)

| | Coût d'une vitrine | Jugement |
|---|---|---|
| Volumes réels | 779 triangles (manège, chevaux épais, un ours) | Belle ; l'épaisseur des chevaux ne se voit qu'à moins de 2 m |
| Pièce peinte dans le shader | 2 triangles, un calcul par pixel, **un programme de plus** | Murs justes, mais le décor reste collé au fond et glisse à peine : c'est un poster. Celle de T438 ne sert pas telle quelle : plafond à 14,3 m, repère des palais écrit en dur, aucune image dans la pièce |
| **Mélange, conseillé** | 363 (train), 500 (manège), 886 (mannequins tournés, à ramener vers 500) | Presque aussi belle que les volumes ; tout glisse quand on marche |

- **Le mélange** est un théâtre de papier : boîte réelle (sol, joues, plafond, lampes), fond peint, puis des silhouettes à 0,3, 0,7 et 1,2 m, découpées en polygones de 23 à 48 triangles **opaques** : ni transparence, ni `alphaTest`, ni tri. Quelques volumes simples devant (plateau, toit du manège, mannequins).
- **Vitre** : une couche fondue pour toutes les vitrines, sur `nappe-eau` (comme T453) : traits de lumière sur le verre, et l'image pâle de la rue 0,75 m derrière lui, qui glisse sur le décor quand on marche. Les objets de devant la cachent : le reflet se lit donc sur les fonds, comme en vrai.
- **Aucun programme nouveau** : `t38-vitres` pour les silhouettes, `vcFlat` pour les volumes, `nappe-eau` pour le verre. Tenu à la construction : 128 programmes avant et après (l'essai en liait cinq de plus).
- **Rangs** : 8 belles vitrines (400 triangles en moyenne), environ 24 simples (fond, joues, une ou deux silhouettes, 60 à 90 triangles).
- **Décors d'été** : le manège ; le train des ours et les ballons ; robes et fleurs géantes ; le bain de mer (cabines, poissons volants) ; l'orchestre des chats ; l'atelier des jouets. Tout est inventé.
- **Monde de Noël, plus tard** : mêmes boîtes, un second jeu de silhouettes et de fonds, par simple échange de texture. Aujourd'hui aucune zone ne s'ouvre dans ce monde.

**Enseignes inventées** (décision du propriétaire, 26 déc. ; `CLAUDE.md` §3)

- **« Galeries Lafayotte »** (T722 ; « Fayolette » avant) : capitales fines crème sur lambrequin rouge, or sur fond noir au-dessus des portes, bannières rouges ; emblème : une coupole à côtes. Sur le toit, une écriture au pinceau dessinée par nous, sans suivre le tracé réel.
- **« Le Primetemps »** (T722 ; « Le Printanier » avant) : capitales blanches larges sur toile sombre, vert foncé sur bandeau vert ; emblème : une pousse à deux feuilles, jamais la lettre en forme de feuille du vrai.
- Lettres tracées au trait par notre code, sans police. Valeurs de peinture de l'essai : rouge `#b22c30`, crème `#f6ead2`, or `#e0ba68`, toile `#2e292e`, vert `#68d096`.
- **Recherche des noms** : ces deux noms ne sont pas cherchés sur le web (ceux d'avant l'étaient). **Registre des marques non consulté** : data.inpi.fr refuse les robots. À vérifier à la main avant publication.
- **Risque qui reste** : un nom et des couleurs faits pour rappeler une marque renommée peuvent être contestés, même sans le nom exact. Notre distance : nom, lettres et emblème différents, aucune vente, et la mention « Enseignes inventées, sans lien avec des marques existantes » au `README.md`, dans le même commit que les enseignes.

**Place** (v7 mesurée : 57 308 triangles, 38 appels, 23,7 Mio, 1 866 740 octets)

- **Triangles** : à rendre, environ 8 900 (les deux magasins récents, 7 300 ; vitrines et marquises des anciens, 1 600), comptés en rejouant `grand_magasin` sur des contours simplifiés. À dépenser, environ 8 300 : vitrines 5 200, devantures 1 900, auvents et enseignes 450, fleurs 770. Plus 300 à 600 pour les façades ordinaires. **Bilan à peu près nul.**
- **Textures** : l'atlas `magasins` rend 344 000 texels (anciennes vitrines, verre nervuré, marbre, retraits). Six décors à 72 texels par mètre et les enseignes demandent environ 200 lignes de plus, 1 Mio. **`facade-m` au quart au lieu de la moitié rend 2,0 Mio** ; à regarder de près (reflet au bord des croisées).
- **Appels** : + 1 (verre) ; silhouettes et volumes entrent dans les maillages `magasins` et `volumes` existants.
- **Octets** : 230 ko libres ; atlas et sommets au même ordre que ce qui part.
- **Paquet à part : déconseillé, à garder en secours.** Le moteur ne sait pas donner deux paquets à un lieu ; `completerZone` n'ajoute que du code de page. Il faudrait un champ `annexe` (chargement, chantier, fermeture, contrôle). Et le plafond protège la mémoire du téléphone : deux lieux ouverts font déjà 48 Mio au plus, une annexe de 12 Mio en ferait 60. Couper le boulevard en deux lieux serait pire : une couture et deux doubles au milieu d'une ligne droite. Les vues, elles, ont de la marge (45 à 83 appels avec l'essai, 150 permis).

**Places devant les vitrines, pour T482** (à 1,1 m du bord de l'aire, cap 104°, tourné de ± 15° au besoin ; rien de solide à moins de 4,7 m)

| | x, y | | x, y |
|---|---|---|---|
| O1 | 12.7, 1039.5 | E3 | 157.6, 1076.2 |
| O2 | 18.4, 1040.9 | C1 | 307.7, 1114.9 |
| O3 | 55.8, 1050.4 | C2 | 326.1, 1119.6 |
| E1 | 106.7, 1063.3 | C3 | 354.2, 1126.7 |
| E2 | 123.7, 1067.6 | C4 | 370.7, 1130.9 |

Les belles vitrines seront centrées sur ces places. Groupes : O1 et O2, E1 et E2, C3 et C4. **Pas de rail devant les vitrines** : aucun sur les photos, et les enfants peuvent maintenant être atteints comme tout le monde. Seule reste la haie basse du bord du trottoir, x 100 à 157, un solide ordinaire.

**Pièges vus** : les platanes sont à 5 ou 6 m du front, l'auvent s'arrête donc à 4,6 m ; l'ombre portée du joueur reste au soleil sous l'auvent ; lettres d'or lisibles seulement au-dessus de 0,5 m de haut environ.

## T482, les enfants devant les vitrines (26 déc.)
Treize petites familles debout devant dix vitrines du front nord, celles que le relevé de T530 a choisies : liste `VITRINES` de `shared/comportements/enfants.ts` (un point et un cap par vitrine). Ni rail ni estrade, les photos récentes n'en montrent pas. Rien n'est dans le paquet de la zone : les gens sont faits et dessinés par le jeu, en deux appels de dessin, et les passants du boulevard les contournent. Si une vitrine bouge dans le paquet, déplacer sa ligne. Règles : `docs/domaines/comportements/vie-zones.md` ; corps : `docs/domaines/personnages.md`.

## T551, finitions d'après la relecture du 26 déc.

Paquets `haussmann` v10, `augustin` v5, `havre` v8, `tronchet` v11, `royale` v23.

- **Barrières de porte** (`raccord.py`, `barriere`, toutes les portes de zone à zone) : une planche rouge et blanche de 35 cm à la place de la lisse haute et de deux barreaux. Grises, elles se confondaient à 35 m avec un passage piéton. Autant de triangles qu'avant.
- **Immeuble fantôme** : ni brume ni matière, une face manquante. Une façade nue qui ferme une rue au bord du cadre (`bouts`) n'a pas d'immeuble derrière elle ; son pignon ne commençait qu'à la corniche, et l'horizon peint, bleu, se voyait dessous. Il descend au sol si la façade est seule (`isole`), à 12 m sinon, comme les autres. Cherché par script depuis toute l'aire (coupes à 8, 14 et 23,5 m, un rayon par demi-degré) : place Saint-Augustin, 328 vues d'un toit flottant vers (-444 ; 1068) et 102 vers (-672 ; 768) ont disparu ; `t551-finitions.test.mjs` garde la vue signalée.
- **Lambeaux de feuilles** : la feuille des platanes (`zones_royale_platanes.py`, `atlas`) avait des feuilles jusqu'au bord de chaque touffe (le bruit de densité passait outre la marge) : la carte finissait par une ligne droite de feuilles, et les mipmaps y mêlaient la touffe voisine. Bord vidé sur 9 à 23 texels, en dents. Commun à tous les platanes des paquets, rue Royale comprise ; les arbres de la place et des Tuileries ont leurs propres images, inchangées.
- **Enseignes de porte du Primetemps** : 3,1 m de large au lieu de 4,8, au ras du linteau (3,08 m), et le bas du store monte de 22 cm (3,25 m) : le nom se lit entier du trottoir.
- **Vitrines simples** : douze décors au lieu de six, deux pièces de plus (`sacs`, `chapeaux`, dans une bande libre de l'atlas, qui ne laisse que 75 cm de haut) ; la robe rouge dans un seul ; une vitrine simple saute les décors dont le fond est celui d'une voisine.
- **Clôtures** (`jointes`) : deux barrières bout à bout, coupées sur moins de 1,3 m au bord de deux boîtes de l'aire, se rejoignent ; devant l'Opéra ce trou de 80 cm ne se franchissait pas. Dans le même alignement seulement : à un angle, une clôture étirée pivotait et laissait des arrêts sans rien de dessiné (`marche-mur-invisible`).
- **Vue lointaine** : `voisin.zone` de `augustin` va jusqu'à x 163 ; à 160, `au_loin` laissait tomber un triangle du pignon et le toit flottait encore, porte fermée.
- **Façades seules** : 16 m de profondeur au lieu de 12, sinon une fente d'horizon restait à droite du pignon.
- **Mesures**, avec les commerces de T553 et le Cercle de T554 (octets, triangles au pire, appels, Mio de textures) : `haussmann` 1 897 992, 59 797, 40, 23,7 ; `augustin` 2 046 040, 59 058, 33, 23,0 ; `havre` 1 650 172, 56 379, 32, 21,6 ; `tronchet` 1 773 868, 50 976, 39, 23,6 ; `royale` 1 882 332, 57 589, 31, 21,8 (23,8 avant : il prend le masque de façade au quart de T530). Téléchargement de tous les paquets : 16 507 758 octets.

## T570, les commerces de l'ouest (27 déc.)

Paquet v14. Tableau et sources : `docs/details-haussmann.md`, §7 ; noms : `commerces.md` ; pièces : `boutiques_boulevard.py`.

- **25 devantures** à la place des façades inventées et de deux terrasses qui n'existent pas : le boulevard à l'ouest du carrefour, le haut de la rue Tronchet des deux côtés (Prêt à Grignoter, Venchetto, Guirlande, Tempérance, Ilvanelle), le sud jusqu'à la porte d'`opera`, et les deux maisons de mode au pied du grand magasin récent (`grand_magasin.recent`).
- **Quatre façades à part** : Jadis Sports (angle, deux niveaux de verre noir à traits de néon jaune), Pop Kermesse (six arcades de pierre de deux étages, une grosse figurine à nous par baie), Aux Hirondelles (portail de pierre au nom gravé), et le garage Renaudot dans `augustin`.
- **Un seul maillage texturé pour les deux côtés** : une rue à commerces en avait deux, l'un au soleil, l'autre à l'ombre. La face au soleil reçoit la normale opposée au soleil : même matière, même lumière que l'ombre. Reliefs et glaces entrent dans ceux du lieu : **un appel de plus**, 39 sur 40.
- **Pan coupé de moins de 7 m** : il passait par l'ancien dessin plat, sans vide pour la boutique, et la suivante y était posée avec les cotes d'un autre front, au milieu du trottoir. `Maisons.rangee` le traite comme un front dès qu'il porte un commerce.
- **Vu des lieux voisins** : `du-voisin-commerces`, une glace tiède et une bande au ton de l'enseigne ; `voisin.py` écarte les `-boutiques-`, sans quoi le rez-de-chaussée y serait vide. Dans `partage.py`, `opera` (v3) prend ce même plat, aussi pour Manguier, dont le mur est dans les deux paquets.
- **Non dessiné** : Pâtisserie Mirliton (dans le grand magasin, sans devanture à elle), l'immeuble en travaux s 110 à 165, les autres commerces de la rue Auber.
- **Mesures** : v13 puis v14, `opera` v2 comprise au loin : octets 1 709 896 puis 1 941 968 (téléchargés 1 451 774), triangles au pire 48 683 puis 54 711, appels 38 puis 39, textures 21,6 puis 23,9 Mio. Reste 5 289 triangles, 1 appel, 0,1 Mio, 155 184 octets.
- **Limites** : & Other Tales et les deux enseignes de mode d'après leur charte et des photos de 2025 ; Pop Kermesse d'après la description du magasin, façade non vue. Temps d'image non mesuré, rien sur iPhone.

## T571 (27 déc.)

Paquet v15. Pignons taillés et façade seule plus mince (`tronchet.md`, T571) : le grand pan beige à droite en haut de la rue Tronchet, à (24 ; 951), est devenu une maison à fenêtres. 1 942 072 octets, 54 726 triangles au pire, 39 appels, 23,9 Mio.

## T574 (27 déc.)

Paquet v16 : Pop Kermesse remplace l'ancien nom des six arcades, à un son de son modèle ; même bandeau rouge, même bonnet, lettres un peu moins larges. 1 942 200 octets, 54 637 triangles au pire, 39 appels, 23,9 Mio.

## T668 (27 déc.)

Paquet v17 : sa vue de `havre` prend aussi ce que `havre` montre de la rue d'Amsterdam (`voisin.avec_loin`), sans quoi le ciel se voyait au bout de cette rue. Ses 35 maillages propres sont identiques à ceux de v16, octet pour octet (relevé rechargé dans un arbre de travail neuf) ; seuls `loin-havre-*` changent.

Paquet v19 (fusion du 27 déc., T710) : v17 et v18 de `main`, plus la vue lointaine de l'Opéra d'`opera`, rebâtie.

## T715 (28 déc.)

Paquet v20 : la rue des Mathurins est à `vignon` jusqu'à x 88,4. Le bout qui la fermait commence à (88,39 ; 975,98), à la limite de deux panneaux, avec les maisons d'avant (`rangees.json`) ; un pan rejoint l'angle (78,3 ; 979,8). La façade nord (36,9 ; 965) → (78,3 ; 979,8) ne se voyait d'aucun point de l'aire ; ce qui part à l'ouest de x 66 ne se voyait que de la bouche de la rue Tronchet (où `tronchet` et `vignon` sont montrés) et pour 693 pixels au plus de (168 ; 1050) (lancer de rayons). Ses vues lointaines d'`augustin` et de `havre` ont suivi leurs paquets du jour. Un paquet bâti sur la même rue entière, `opera`, est rebâti avec (v10). **`tronchet` porte une copie de l'ancien mur (`loin-haussmann-mur`) : à rebâtir après celui-ci**, `t389-raccord` le dit.

## T1250 (31 déc.)

Pavés, caniveau et usure des trottoirs sur 140 m, peints au montage : paquet inchangé (v23). Règles : `moteur.md`, « Paved pavements ».

## T1270 (31 déc.)

Paquet v24 : saleté des façades (`style.salete`, `commun/salete.py`), essai. 1 937 748 → 1 962 732 octets ; 40 maillages, mêmes textures en taille, 53 925 → 53 905 triangles dans le paquet (vue de `havre` rafraîchie, pas la saleté).

- **Côté sud** (immeubles ordinaires) : atlas `facade`. Suie sous corniche, balcons, bandeaux et appuis, coulures des bouts d'appui et nappes sur un trumeau sur deux environ, pied éclaboussé, zinc coulé clair sur l'ardoise. Trois dessins, trois forces : celui du milieu passe pour ravalé.
- **Côté nord** (grands magasins) : atlas `magasins`, mêmes causes, carreau par carreau.
- **Avant de salir un lieu** : sa bande d'atlas de 27,1 à 28,4 m (`Z_PIED`) doit être libre, `salete.py` ne le vérifie pas. À `elysees` un hôtel y est peint ; à `vendome` les coulures passaient sur ses enseignes et menuiseries, peintes au bas de l'atlas.
- **Saillies en géométrie** (dalles, consoles, bandeaux, tableaux, arcades) : dégradé dans les couleurs des sommets. Sans lui, l'atlas sali se voyait à peine : ces pièces unies et claires attirent l'œil.
- **Non fait** : les descentes d'eau pluviale aux mitoyens. Une image ne sait pas où finit une maison ; il faudrait de la géométrie.
- **Portée** : tout le lieu est sali, hors des 140 m aussi, ainsi que les vues lointaines rangées dans son paquet. `opera` l'est aussi depuis v20 (`opera.md`), `garnier` et `fayette` depuis T1291, `capucines`, `montmartre`, `peletier` et `maubeuge1` depuis T1296 ; les autres lieux suivront. D'ici là, leurs façades, et le boulevard vu de chez eux, restent propres.
- **Les deux fiches de la rue** (`haussmann`, `opera`) ont la même valeur de `salete`, sinon `partage.py` s'arrête : l'immeuble de la porte est dans les deux paquets, sali d'un seul côté (v24 et `opera` v19) il se dessinait en deux teintes l'une dans l'autre.
- **Copies chez les voisins** (`voisin.py`) : elles suivent le lieu qui copie. Propre, il reçoit les pieds de mur propres (`salete.au_propre`) ; sali, il garde la bande du pied. Sans cela `augustin` ne se bâtissait plus, et `havre` et `tronchet` lisaient la bande du pied dans leur atlas propre. Un lieu propre garde des saillies assombries dans sa copie et, `havre`, l'atlas `magasins` sali (B1675) : la couleur d'origine n'est plus dans le paquet. `clichy` (v15) a été dans ce cas de T1340 à T1343 ; sali depuis, il reprend l'atlas et les saillies d'`amsterdam` tels quels.
- v24 reprend aussi la vue lointaine de `havre`, dont le paquet avait changé depuis v23.
- **v25** (T1291) : `fayette`, salie, se voit d'ici à travers la vue lointaine d'`opera` (`loin-opera-volumes`). Seules des couleurs de sommets de cette vue et quatre points d'atlas de `loin-opera-mur` changent ; tout le reste du paquet est identique. 1 962 740 octets.
