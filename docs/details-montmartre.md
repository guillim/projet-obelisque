# `montmartre` : fin du bd des Italiens, carrefour Richelieu-Drouot, bd Montmartre (T801)

Relevé du 29 déc. 2026. Coordonnées en mètres du jeu. Dans le jeu depuis T941 (paquet v8), derrière `capucines`.

## Cadre et portes

| Chose | Valeur |
|---|---|
| Porte d'entrée | (783 ; 1126), normale (0,76 ; 0,65) : sur la chaussée, à 0,5 m à droite de son milieu |
| Porte de sortie | (1109 ; 1291), normale (0,977 ; 0,211) : sur la chaussée, à 1,75 m à droite de son milieu |
| Coude | (931 ; 1253) mesuré, et non (954 ; 1257) |
| Longueur | 195 m (cap 40,5°) puis 182 m (cap 12,2°) |

## Dimensions (OSM et bordures de la Ville de Paris)

| | bd des Italiens | bd Montmartre |
|---|---|---|
| Chaussée entre bordures | 17,3 m | 16,6 m |
| Entre façades | 35,3 m | 34,7 m |
| Trottoirs gauche / droit | 8,7 / 9,3 m | 8,6 / 9,1 m |
| Rangs d'arbres depuis l'axe de porte | -10,3 / +9,7 m | -11 / +8,4 m |

- Arbres : 113 au relevé de la Ville dans le cadre : platanes, micocouliers, ptérocaryers, de 5 à 18 m.
- Métro : bouches relevées à (843 ; 1195), (901 ; 1212), (912 ; 1262), (1131 ; 1309).
- Mobilier relevé : 2 bancs, 7 arrêts, 14 feux, 66 traversées ; kiosques : emprises de la Ville (en double), non comptés.
- Hauteurs d'égout : mesurées (IGN BD TOPO), tableau plus bas. Travées et combles : estimés.

## Photos vues (Panoramax, 2024 à 2025 pour la plupart ; regardées, aucune commitée)

- Pierre claire crème, haussmannien de 5 à 7 niveaux, toits de zinc gris foncé, balcons filants en fer noir.
- Platanes en alignement des deux côtés ; bandes cyclables peintes ; voitures en file et garées.
- Colonne à spectacles vert sombre à dôme ; kiosques et entourages de métro vert sombre.
- Musée de cire : porche en arc ocre et or, bandeau rouge, devanture rouge à affiches.
- Théâtre des Variétés : petit fronton, deux niveaux de colonnes, enseigne rouge.
- Passage Jouffroy : arche sous un hôtel clair, nom du passage au-dessus ; café à banne grise à sa gauche.
- Passage des Panoramas : arche au 11, nom lu (T866). Wikimedia Commons : accès refusé, rien vu.

## Droits

- Hôtel des ventes de la rue Drouot (1976-1980) : auteurs morts depuis moins de 70 ans, non dessiné.
- Affiches et publicités vues : à ne pas reproduire.
- Noms des commerces : `docs/lieux/commerces.md`.

## Reste

- Façades notables : faites (T925, T926, T927 ; `tools/lieux/montmartre/notables.json`) ; sept commerces des 15, 18 et 23 sans dessin propre (B1412).
- Raccord sur `capucines` : fait (T941, T943 ; histoire courte : `docs/lieux/montmartre.md`) ; voisins `peletier` et `fayette` non modifiés.

## Volumes, lumière et sol (T847, paquet v2)

Égouts mesurés, en mètres, dans l'ordre de la marche (y : mètres depuis la porte) :

| Front | Hauteurs |
|---|---|
| Italiens, gauche | 24,5 (y -3 à 47) ; 25,5 (70 à 113) ; angle Drouot 26,5 et 25 |
| Italiens, droite | 28 (y -10 à 8) ; 25 (22 à 53) ; 25,5 (66 à 102) ; 22 (109 à 180) |
| Montmartre, nord | 24 ; 21 ; 25,5 ; 20 ; 22 |
| Montmartre, sud | 19,5 ; 21,5 ; 23, puis 25 ; 29 ; 28 après la rue Vivienne |

- **Petites emprises** : terrasses vitrées et kiosques sans égout au relevé (18 à 53 m²) ne sont plus montés en immeuble (`sans_edicules` 60) ; vraies vérandas à faire.
- **Pignons** : deux pans coupés ajoutés aux angles arrondis Drouot et Haussmann, où les deux fronts s'arrêtaient à 2,3 m l'un de l'autre.
- **Rues latérales** : sept, remontées à pied sur 29 à 36 m depuis le nu des façades, 25 au moins par essai (`t847-montmartre.test.mjs`), fermées au fond par des façades lointaines et des barrières basses ; bornes au fond de la première à droite, car `_barrer` ne pose rien à moins de 4,5 m de la ligne de porte.
- **Murs (B1203)** : les immeubles n'ont pas de solide ; l'aire seule arrête le joueur. Elle suit l'angle exact de chaque mur, on passe d'une boîte à l'autre sans mur invisible, et aucun mur dessiné n'y entre.
- **Sol** : bordures et passages de la Ville ; trottoirs d'enrobé gris, arbres en pied de terre rond, mêmes teintes que `capucines`. Largeur des lignes, tirets, bandes cyclables et teintes : estimés à l'œil sur photos. Voitures garées du bd Montmartre ramenées hors des bandes cyclables.
- **Coût** (contrôle du lieu, avant puis après) : 1 295 820 puis 1 158 492 octets ; 41 259 puis 23 079 triangles au pire ; 21 puis 22 appels ; textures 16,7 puis 17,9 Mio ; aucun programme nouveau.
- **Reste à l'œil** : horizon pâle au bout du bd Montmartre, à fermer au raccord avec `poissonniere`.
- **Rue de Marivaux (T865)** : la première rue à droite. `capucines` y dressait deux façades nues de bord de cadre (19 m et 13 m, en travers de la chaussée) : ôtées de son paquet v4, `t715-murs` ne compte plus aucun point entre les deux lieux. Tracé et aire d'ici inchangés.

## Façades (T873, paquet v3)

- **Où** : `tools/lieux/commun/boutiques_montmartre.py`, constructeur du lieu, sur le modèle de `capucines` (T853). `MAISONS` : une ligne par maison des deux boulevards (découpe et étages lus sur photo : estimés ; corniches mesurées) ; `PATINE` : celles à la seconde pierre.
- **Relief** : croisées du premier et baies du rez-de-chaussée sobre à 0,36 m derrière le mur (`CREUX`) ; vitrines des commerces à environ 0,2 à 0,3 m, leurs portes à 0,6 m ; encadrements, corniches, balcons en saillie. Consoles sous balcons peintes seulement. Tableaux à l'ombre quand le soleil rase le mur.
- **Commerces** : 36 devantures sans nom, dont deux fermées (5 It. bouchée ; 14 Mont. vitrée depuis T945). Six places corrigées d'après les photos contre le tableau (Marivaux et son caviste, Zéphyr, Kilo Chop, Mezzencore, Ox).
- **Laissés sobres** : siège blanc du 16-18 It. à pilastres (musée de cire et passage Jouffroy : T925 ; théâtre des Variétés et passage des Panoramas : T926).
- **Rue Vivienne** : les barrières basses longeaient les murs parce que l'aire s'arrêtait 1,2 à 1,8 m avant eux. Deux bandes d'aire la mènent au mur, elles ne se posent plus ; celle qui ferme la rue reste, avec une borne entre elle et le mur. Trois autres bandes devant des portes en creux du boulevard (`marche-mur-invisible` : 0 case).
- **Reste** : rez-de-chaussée répétés et plats dans les rues latérales (sobres, ils coûtaient environ 7 000 triangles) ; terrasses ôtées (`terrasses` 0 ; huit posées une à une en T939) ; étages tirés de trois dessins ; ni premier rang de lucarnes ni garde-corps d'attique sur les boulevards (`lucarnes`, `maisons.py`) : `t847-montmartre` mesure l'égout au plus haut du front.
- **Essai** : `t873-facades-montmartre`.
- **Coût** (contrôle du lieu, v2 puis v3) : 1 158 492 puis 1 356 568 octets ; 863 353 puis 1 010 492 téléchargés ; 23 079 puis 35 090 triangles au pire ; 22 puis 23 appels ; textures 17,9 puis 19,1 Mio ; aucun programme nouveau.

## Lieu assemblé (T923, paquet v4)

- **Devantures** : 36 clefs, toutes posées ; 27 dessinées par les 18 fichiers `numeros/montmartre_*.py`. Neuf restent ordinaires, faute de fichier : `mon14-ferme` (fermée, baies vitrées depuis T945), `mon16-livres` (non lue sur photo), et sept commerces des 15, 18 et 23 jamais commandés (B1412). Musée du 10 : notable, sans clef.
- **B1400, l'écart de 67 320 octets** : pas un défaut. Sur un relevé frais et sans aucun fichier de `numeros/`, le paquet est identique à l'octet au v3 commité (1 356 568) ; avec les 11 fichiers déjà là avant le 11 Montmartre, il fait 1 423 888, soit l'écart exact. Le relevé n'y est pour rien : le paquet n'avait pas été rebâti depuis T873.
- **Un défaut d'assemblage corrigé** : la porte du 11 Montmartre n'était en creux que de 0,27 m ; portée à 0,31, comme au 13 (`t873-facades-montmartre` exige 0,3 et rougissait).
- **Budgets** (contrôle du lieu, v3 puis v4) : fichier 1 356 568 puis 1 457 900 octets sur 2 097 152 ; téléchargés 1 010 492 puis 1 087 036 sur 1 600 000 ; triangles au pire 35 090 puis 32 567 sur 60 000 ; appels 23 puis 23 sur 40 ; textures 19,1 puis 21,1 Mio sur 24 ; aucun programme nouveau.
- **Reste, et partage proposé** (non mesuré) :

| Suite | Triangles | Fichier | Téléchargés | Textures | Appels |
|---|---|---|---|---|---|
| Notables (musée de cire, Variétés, deux passages) | 12 000 | 250 000 | 200 000 | 1,2 Mio | 6 |
| Sept commerces restants (B1412) | 840 | 28 672 | 25 000 | 0,5 Mio | 0 |
| Arbres et vie | 5 000 | 60 000 | 50 000 | 0,3 Mio | 3 |
| Raccord et rue suivante | 4 000 | 63 488 | 55 000 | 0,3 Mio | 6 |
| Marge | 5 593 | 237 092 | 182 964 | 0,6 Mio | 2 |
| Total restant | 27 433 | 639 252 | 512 964 | 2,9 Mio | 17 |

- **Vu en jeu** (36 devantures à 8 m et 4 m, avant et après, et 22 vues de biais ; rendu logiciel, de jour) : ni devanture absente, ni trou, ni recouvrement entre voisines, ni vrai nom. Petite enseigne rouge de Chipotla : entière, au ras du bout du store.
- **Restes à l'œil** : panneaux beiges sans rien au 9 Italiens (banque) ; des troncs cachaient des noms (10, 13, 20 et 21 Montmartre), décalés en T939 ; barrière basse devant le 5 et le 8 Montmartre, déjà là avant, à ôter au raccord ; de côté, le store du KFD cache en partie son second nom.

## Théâtre des Variétés et passage des Panoramas (T926 ; `tools/lieux/commun/notables_montmartre_sud.py`)

Mesures sur des vues Panoramax redressées (Etalab 2.0 : 19 févr. 2025, 29 oct. 2026), à 0,3 à 0,5 m près. Wikimedia Commons non consultée.

| Hauteurs (m) | Théâtre, 7 Montmartre (large de 7,40) | Passage, 11 Montmartre (large de 4,36) |
|---|---|---|
| Bas | trois marches 0,46 ; colonnes lisses et piles jusqu'à 4,8 ; porche profond de 2,6 | piles de pierre grise 6,6 ; ouverture 3,36 ; couloir de 9 |
| Milieu | nom doré 5,1 à 5,6 ; corniche 6,06 ; balustrade 6,86 ; loge profonde de 1,7 | nom 6,6 à 7,3 ; denticules, corniche et consoles jusqu'à 8,33 |
| Haut | colonnes ioniques 10,45 ; écran 7 à 8 ; lettres rouges 9 à 9,5 ; fronton 11,4 à 12,85 | balcon filant de la maison, laissé |

- **Méthode** : `Ruban` de T914, tout en couleurs de sommet dans les blocs du mobilier, lettres comprises (traits de géométrie). `Maisons.front` dessine le long front entier, puis `evider` le taille entre deux bornes : toute la hauteur au théâtre, sous le balcon au passage ; les pignons des voisines restent. Ce mur est toujours à l'ombre : le modelé des colonnes est posé dans leurs couleurs (`fut`), sinon elles se lisaient comme des planches.
- **On n'entre ni dans l'un ni dans l'autre** : l'aire s'arrête devant. La grille du passage est donc **fermée** (repliée sur la photo) : ouverte, on butait sur rien (`marche-mur-invisible`, 6 cases).
- **À nous** : deux affiches en aplats, écran « CE SOIR », enseignes rondes sans nom, vitrines du couloir. Aucun titre, logo ni visage repris.
- **Déplacés** : le salon de thé du 11 glisse de 4,35 m vers l'est (`MAISONS`, `LISTE`), l'ordre des photos (boulangerie, passage, thé, wagon) ; la porte de la maison du 11 n'a plus de place et disparaît. Le théâtre prend 7,40 m au lieu de 11 : la maison du 5 gagne le reste.
- **Supposé** : fond du couloir et de sa verrière, fond de la loge, toit de zinc, flancs des voisines au-dessus du toit.
- **Limites** : de loin (vue simplifiée d'un autre lieu) et dans l'ombre portée, l'ancienne maison reste ; lettres dorées illisibles au-delà d'environ 10 m ; un platane cache une colonne en face ; caissons, lustres et masques réduits à des aplats.
- **Coût** (contrôle du lieu, v4 puis rebâti ; le paquet se commite en T927) : 1 961 et 864 triangles, 165 ôtés ; au pire point de vue 32 567 puis 35 198 sur 60 000 ; fichier 1 457 900 puis 1 484 856 octets ; téléchargés 1 087 036 puis 1 106 821 ; appels 23 et textures 21,1 Mio inchangés ; aucun programme nouveau. Temps d'image non mesuré.
- **Essai** : `t926-notables-montmartre`, sur le paquet commité depuis la v5.

## Musée de cire et passage Jouffroy (T925 ; `tools/lieux/commun/notables_montmartre_nord.py`)

- **Où** : 10-12 bd Montmartre, y de marche 322,6 à 364,9. Le musée est à l'est de l'arche, pas à l'ouest comme le disait la liste des notables : arche (1069 ; 1301), porche (1081 ; 1304), corrigés.
- **Photo** : Panoramax, 19 févr. 2025, CC BY-SA 4.0, regardée et mesurée, rien copié. Prise à 10 m du mur ; largeurs et hauteurs calées sur les arêtes des immeubles ; au-dessus de 11 m la profondeur est estimée. Wikimedia Commons : accès refusé, rien vu.
- **Passage** : arcade de 3,04 m, naissance à 4,25, clef à 5,77, profonde de 2,4 m ; au fond, la galerie peinte en perspective (verrière, vitrines allumées, damier). Socles bleu nuit de 2,2 m qui avancent de 0,42 m et arrêtent les pas (`solide`), colonnes jumelles, dalle arrondie à 0,98 m du mur. Un portillon bas ferme l'arcade : **ajouté**, il montre pourquoi on s'arrête (`marche-mur-invisible`), la photo n'en a pas.
- **Hôtel** : bandeaux de fenêtres, terrasse à 10,95 m, corps en retrait de 4,5 m (corniche 18, attique 20,2), deux ailes à 17,5 m. Son nom n'est pas repris : « HÔTEL » seul. L'aile gauche n'a que 2,5 m contre environ 5,5 : le café du 12, déjà posé, tient le reste.
- **Musée** : porche de marbre rose en arc surbaissé (2,04 m, clef à 3,35), profond de 1,7 m, relief d'or, nom sous une marquise noire à 1,05 m, bannière rouge, porte bleu nuit et devanture rouge au pied de la maison suivante. **Inventés** : le rideau d'or (la photo a deux figures), les deux lignes de l'arc, l'affiche au masque, le fond du porche.
- **Comment** : `Nord.prendre` retire l'hôtel des maisons du front (`FA.propres`) et garde ses deux commerces ; `Nord.noyau` abaisse son volume plein sous la terrasse ; onze plaques entrent dans la feuille des commerces. Aucune matière, aucun appel, aucun programme de plus.
- **Coût** (paquet v4 rebâti sans, puis avec) : 1 982 triangles à la pièce, + 1 446 au paquet (elle remplace un pan de façade), + 26 744 octets au fichier, feuille des commerces de 552 à 616 lignes (0,33 Mio), de − 1 à + 2 appels selon la vue (sept vues). Temps d'image non mesuré.
- **Essai** : `t925-entrees-montmartre`, sur le paquet commité depuis la v5.
- **Limites** : les deux petites affiches sont la même, retournée. Platane devant le nom du musée et colonne à spectacles (B1416) : faits en T939.

## Quatre édifices de T927 (paquet v5 ; `tools/lieux/commun/notables_montmartre_est.py`)

Photos Panoramax (Etalab 2.0 : 29 oct. 2026, 5 nov. 2017 ; CC BY-SA 4.0 : 19 févr. 2025), redressées et regardées, rien copié.

| Édifice | Dessiné | Supposé |
|---|---|---|
| Hôtel de Mercy-Argenteau, 16 bd Montmartre (39 m) | treize travées, portail, balcon filant à 5,35 m sur consoles, portes-fenêtres, deux corniches, lucarnes, comble de zinc ; corniche à 21 m, sous les 25 des voisines | pied derrière les arbres, portail, souches |
| Bureaux des 3-5 Italiens (40,4 m, façade de 2003) | cadre de béton clair, dalles beiges, grandes vitres décalées, dernier étage de verre en retrait, sans corniche | teinte des vitres, toit plat |
| 2 bd Haussmann | dix travées blanches, deux niveaux vitrés entre des piles, entresol à arcs, corniche à modillons, attique, lucarnes ; deux coins ronds de 4,5 et 4,4 m de rayon, tambour, terrasse et mât | entrée du milieu, tambour, flancs des coins |
| Opéra-Comique | ses deux flancs seulement, rues de Marivaux (12 travées) et Favart (8) : pied à refends, balcon de pierre sur consoles, étage à baies en arc, corniche, attique | tout ce qui est au-dessus du balcon (contre-jour), nombre de travées |

- **Opéra-Comique** : la façade à colonnes de la place Boieldieu n'est pas dessinée, on ne la voit de nulle part dans la rue jouable. Du boulevard, on n'aperçoit que l'amorce des flancs.
- **Ancien siège de banque** : non visible. Il est à plus de 70 m avant la porte d'entrée, et `capucines` le dessine (`lyonnais`) ; du bout ouest, on voit l'horizon fermé. L'hôtel des ventes et lui passent en rang 3, seul rang qui admet « pas visible ».
- **Méthode** : comme T926, `Ruban` et `evider`, tout dans les blocs du mobilier ; les commerces gardent leur place, `evider` s'arrête au-dessus d'eux. `Est.verifier` arrête la construction si une pièce manque. Les bornes de trois maisons ont bougé (`MAISONS`) pour tomber sur celles des édifices.
- **Piège** : `pignons.degager` prend un triangle de mur nu de plus de 6 m² pour un pignon et le perce ; `Ruban.bande` découpe donc ses murs en panneaux de moins de 11 m².
- **Coût** (contrôle du lieu, avec T925 et T926 puis avec T927) : paquet de 50 288 à 58 018 triangles, fichier de 1 511 724 à 1 569 280 octets, textures 21,5 Mio inchangées, solides 241 inchangés. v5 : 44 374 triangles au pire, 23 appels, 1 169 866 octets téléchargés. Réserve : 15 626 triangles, 527 872 octets, 17 appels, 2,5 Mio. Temps d'image non mesuré.
- **Essai** : `t927-notables-montmartre` (`T927_PAQUET=<fichier>` lit un autre paquet) ; sur un paquet sans ces pièces, quatre cas sur cinq rougissent. `t873-facades-montmartre` n'attend plus que trois arêtes en creux au lieu de quatre, par 8 m, devant les grandes vitres des bureaux.
- **Limites** : les arbres cachent beaucoup de Mercy et des bureaux depuis le trottoir d'en face ; de près, on ne voit que leur pied. Un pan de rue Favart manque vu de (856 ; 1094), hors d'atteinte ; il manquait déjà en v4, cause non cherchée.

## Arbres et vie (T939, paquet v7 ; bloc « T939 » de `boutiques_montmartre.py`)

- **Troncs** (`DECALES`) : 21 sur 79 glissent le long du trottoir, 2 m au plus, sauf un (332,5 au nord, 2,65 m), tenu entre deux noms du 12 et du 14. Aucun n'est ôté. Le rythme se resserre par endroits : 3,67 m au moins entre deux troncs sur le bd Montmartre (4,9 au relevé), 4,12 m aux Italiens (4,7).
- **Trottoirs percés** (`TROTTOIRS`) : de part et d'autre de la rue de Marivaux, la chaussée débordait jusqu'à 2,5 m des murs (même cause que `docs/lieux/clichy.md`, T730). Six arbres étaient dans le bitume et des voitures garées contre les maisons. Deux polygones rendent le trottoir.
- **Terrasses** (`TERRASSES`) : 11 Italiens ; 9 (deux), 11, 12, 17, 18 et 19 Montmartre : 22 tables, 42 chaises où l'on s'assied, 1,2 m au moins de passage jusqu'à la chaussée. Assise et dossier rouges au 18 et au 11 Italiens, orange au 19, posés sur la chaise du jeu, dont les pieds et le cadre restent verts.
- **Mobilier du relevé** (`RELEVE`, `BANCS`) : trois abris sans affiche, deux kiosques, trois colonnes (dont celle du musée), deux bancs ; 13 réverbères de plus au bd Montmartre (`LAMPES`), entre les noms. Le kiosque du 23 est posé 14 m plus loin, devant le 21, sans enseigne : à sa place il cachait Le Phénix. Kiosque relevé devant le 13 (327,5 au sud) laissé : il cacherait Boemia.
- **2 bd Haussmann (B1430)** : le mur repart du haut du magasin (`haussmann(…, bas)`), plus de ciel ; essai dans `t927`, rouge sur la v6.
- **Coût** (contrôle du lieu, v6 puis v7) : 43 490 → 47 171 triangles au pire ; 1 590 220 → 1 624 428 octets ; téléchargés 1 185 535 → 1 210 832 ; appels 23 → 25 ; textures 21,9 Mio. Aucun matériau nouveau. Temps d'image non mesuré.
- **Vie** : 150 passants, par cinquième de profondeur 32, 26, 25, 29, 38, jusqu'à 364 m sur 367 ; 38 voitures garées (40), dont l'essai vérifie qu'on sort.
- **Limites** : le feu du 12 (333,3 au nord) coupe encore LE CAFÉ ZÉPHYR ou BRASSERIE de biais ; il tient à son passage piéton. En marchant, un tronc repasse devant un nom : l'essai juge de face, de l'axe et de la file opposée. Les noms des 9 et 9 bis (Kilo Chop) et du 16 ne sont pas mesurés, seulement regardés. Les feux ne comptent pas dans l'essai.
- **Essai** : `t939-arbres-montmartre` ; cinq cas sur six échouent sur la v6 (`T939_PAQUET`), le sixième porte son contre-exemple.

## Raccord avec `capucines` (T941, paquet v8)

- **Porte** : barrière, voitures admises, `proto` 20, `aCote`. Ni `prendA` ni `cedeA` : le contrôle ouvre à 38 m (8 m/s), 74 m (14 m/s) et 34 m à pied ; au retour 37, 74 et 33 m ; deux lieux chargés au plus.
- **Près de la porte** : quatre arbres du relevé et trois voitures garées à moins de 20 m ne sont plus posés (`arbres_releve`, `sans_garees`) ; `t939` applique la même règle au relevé.
- **Rue de Marivaux** : elle repasse derrière la ligne de porte, hors du cadre du parent ; `repli.sol_garde` y garde le sol d'ici. Sans lui, trou de sol ou trottoir posé sur la chaussée.
- **Bout de la rue de Marivaux (T944, v9)** : l'aire finissait aux bornes ; la caméra, 4,7 m derrière le joueur, en sortait, et `devant.ts` ouvre alors tout ce qui est devant lui, façades de côté comprises. L'aire va maintenant 5,5 m plus loin (`style.aire`, `style.sans_fermeture`) et un solide bas entre les bornes arrête le joueur où il s'arrêtait (`style.bornes_liees`). Essai `t944-marivaux` : 0 défaut, contre 9 010 sur 735 poses avec la v8 (`T944_PAQUET`). À moins d'un mètre d'une façade, elle s'ouvre encore, comme partout.
- **Les autres bouts de rue (T945, v10)** : même cause, même remède, fait par le moteur (`style.recul`, 5,5 m). Feuille de sol élargie de 4 m à l'ouest (`cadre` à -79) pour la caméra au nord du boulevard Haussmann. Essai `t945-bouts` : huit bouts, tous en échec avec la v9 (`T945_PAQUET`).
