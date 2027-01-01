# `notredame` : relevé (T826)

Repère du jeu (m, origine l'obélisque). « R » : relevé OpenStreetMap ; « W » : article Wikipédia « Cathédrale Notre-Dame de Paris » (lu le 29 déc. 2026) ; « F » : article Wikipédia « Flèche de Notre-Dame de Paris » (même date) ; « P » : photo Panoramax ; « (supposé) » : de mémoire, à vérifier.

## Cathédrale, état rouvert (7-8 déc. 2024)
| Pièce | Cotes (m) | Où (jeu) | Source |
|---|---|---|---|
| Ensemble | long. 127, larg. 48 ; emprise relevée 135,5 × 80 (sacristie) | x 2438 à 2573,5 ; axe y -328,6 | W, R |
| Façade ouest | larg. 43,5 (relevé 42) ; 45 sans les tours | x 2438 ; y -350 à -308 | W, R |
| Deux tours | haut. 69 ; nord 16 de large à la base (dessinée 15,2) ; deux baies hautes par face (P) | x 2438-2452 | W, P |
| Trois portails | Jugement (centre, le plus large), Vierge (nord), Sainte-Anne (sud) ; haut. 9 à 12 (supposé) ; Jugement : 12 apôtres (2 × 6) ; Sainte-Anne : 8 statues (2 × 4), saint Marcel au trumeau ; statues de la Vierge et thèmes des voussures (supposé) ; P 9f84e93c | face ouest | W, P |
| Galerie des rois | 28 statues de 3,5 (supposé), entre 16,5 et 20,6 (mesuré sur photo) | toute la façade | W, P |
| Rose ouest | diam. 9,70 ; centre 27,5 (mesuré sur photo) ; galerie à colonnettes au-dessus, vers 45 | (2442 ; -330) | W, P |
| Roses du transept | diam. 13,10 ; 19 de verrière avec la claire-voie | nord (2508 ; -304), sud (2509 ; -353) | W, R |
| Nef | vaisseau 13, collatéraux doubles 5,9 ; voûte 33, faîte 43 (dessiné 45, à 5 % près) ; chœur 38 × 12 ; transept 48 × 14 dans œuvre (dessiné 51,8 hors œuvre) | | W |
| Flèche | 96 (W) ; 93 dans F : on garde 96 ; plomb ; 16 statues de cuivre au pied ; coq doré de 2023, pas dessiné | croisée (2507,5 ; -328,6) | W, F |
| Arcs-boutants | une seule volée, portée jusqu'à 15 ; 14 autour du chœur, dont 6 au chevet (4 dessinés, relevé) | nef et chevet | W, R |
| Chevet | pans arrondis, déambulatoire et chapelles ; rayon 23,5 | x 2550 à 2573,5 | R |
| Sacristie | basse, au sud du chœur | vers (2545 ; -380) | R |

Teintes : pierre nettoyée (214, 201, 176) (supposé ; médiane mesurée sur la vignette de P 0ca5d80e, ombres comprises : 160, 162, 155) ; dalles mesurées 115, 117, 118 par temps gris (P 7e4a7e2c) ; plomb gris (126, 132, 137) (supposé) ; portes brun sombre (P 7e4a7e2c).

## Parvis (photos de février à juillet 2025)
- Dalles gris clair, plates, grande foule ; bancs de pierre en blocs côté Hôtel-Dieu (P bc3059b1) ; massifs de buis taillés à hauteur de banc (P 8cf17a79).
- Charlemagne et ses leudes, au sud du parvis (2390 ; -374) : bronze vert des frères Rochet, 1878, fondu par Thiébaut, d'environ 7 m ; socle de pierre claire où est gravé « Charlemagne et ses Leudes » (Wikipédia) ; hauteur du socle, environ 5 m, et ensemble dessiné à 10 m (supposé) (P 174b5861). Grands arbres derrière.
- Point zéro des routes de France : médaillon de bronze au sol (2412 ; -325), R.
- Travaux : grue au sud-est et palissades vers le square (P dcab37ce, 35db8e7c, 7e4a7e2c). Le réaménagement des abords (parvis planté, lame d'eau ; agence Bas Smets ; livraisons 2027-2030) est (supposé) : on dessine l'état de 2025, sans grue ni palissade.

## Autour
- Hôtel-Dieu, côté nord du parvis (x 2282-2418, au nord de y -287) : pierre claire, six niveaux au relevé, soubassement à refends, grandes arcades grillées (P aef7fa2b, bc3059b1).
- Préfecture de police, au fond à l'ouest (x 2178-2283, y -353 à -234), cinq niveaux, pierre, haut comble d'ardoise (supposé).
- Square Jean-XXIII : à l'est du chevet, fontaine de la Vierge (2624 ; -326), tilleuls en rangs (supposé) ; promenade le long du flanc sud (Maurice-Carême), monument à Jean-Paul II (2510 ; -391), buste de Goldoni (2590 ; -347).
- Mobilier : réverbères, potelets, barrières de ville (P bc3059b1) ; rue du Cloître : boutiques de souvenirs et cafés (`commerces.md`).

## Arrivée, voitures, limites du brouillon
- Porte ouest : bout est du quai du Marché-Neuf, milieu de chaussée (2270 ; -360,4), normale (0,999 ; -0,034), celle d'`orfevres` ; l'aire commence 3 m avant. Lieu `pietons` : **les voitures s'arrêtent à cette porte**, avant la rue de la Cité (le parent `orfevres` porte la chaussée).
- Cadre x 2240 à 2640, y -402 à -230 ; au-delà, le petit bras, les deux ponts et la rive gauche (`style.fleuve`, `style.fonds`), jamais praticables.
- **Étape 1 (volumes, lumière, sol), dessinée** : `commun/cathedrale.py` (genre `cathedrale` : tours, portails en ébrasement, balustrades, rose, nef, transept, arcs-boutants simples, chevet à pans, toits, flèche), `commun/ile_cite.py` (genre `masse` : Hôtel-Dieu, préfecture, presbytère), sol dans `commun/notredame.py`.
- Niveaux de la façade ouest, mesurés sur une photo de 2025, à ±0,5 m : portails 16,5 ; galerie des rois 16,5-20,6 ; balustrade 22,6 ; rose, centre 27,5, diamètre 9,5 ; cordon 35,3-36,2 ; arcature 36,2-44,7 ; baies des tours jusqu'à 63,6 ; parapet 68,8.
- Égout et faîte des masses (OpenCities, OSM) : Hôtel-Dieu 12 et 15, ailes 9 et 12, entrée 6 et 9 (trop bas de 3 à 7 m : étape 4) ; préfecture, pavillons 30 et 40, ailes 25 et 30, centre 15 et 20 ; presbytère 9,5 et 12,5.
- (supposé) : égout des tribunes (19,5), toutes les teintes, tracé droit et large de 7 m de l'ancienne rue Neuve-Notre-Dame (pavés), parcelles des maisons disparues (traits sombres).
- **Étape 2 (cathédrale sculptée, v4), dessinée** : `commun/cathedrale_atlas.py` (feuille de 1024 × 640 dessinée par le code : statues, tympans, voussures, frises, remplages, vitrail) et `commun/cathedrale_sculpture.py` (maillages en relief qui la portent, lumière et creux cuits). Portails, rois, galerie de la Vierge, roses, verrières, arcature, chimères, gargouilles, abat-son, statues et crochets de la flèche. Les ombres portées des contreforts et corniches sont découpées dans les murs de l'ouest et du sud (`Taille.porter`).
- Faible : visages et mains stylisés ; thèmes des tympans simplifiés ; ombres du plomb en larges bandes ; bas du flanc du massif ouest peu orné ; portail Rouge absent ; coq absent.
- **Étape 3 (bord sud, v5), dessinée** : parapet de pierre continu de x 2256 à 2668, sur la ligne d'`orfevres` à la porte ouest (y -372,5 à x 2265), interrompu aux deux têtes de pont, que ferment potelets et barrières ; mur de quai, quai bas pavé entre les deux ponts (à -5,15 m), eau à -6,5 m, mur et berge de la rive gauche ; Petit-Pont (2295,5) et pont au Double (2428) en silhouettes d'une arche ; cinq files de maisons de l'atlas en face, trouée au square Viviani. Tracés du relevé OSM ; étages, dessin des façades d'en face et profil des arches (supposé).
- **Charlemagne** : cheval tourné vers l'ouest (supposé), roi couronné, barbe, cape, sceptre levé, un homme d'armes à pied de chaque côté ; ni harnais ni visage ; depuis la v11, socle appareillé et mouluré, inscription gravée sur les deux longues faces (Wikipédia en donne le texte et une face ; aucune photo du socle trouvée : assises, moulures, lettres et seconde face (supposé)). **Point zéro** : pierre ronde et rose de bronze à huit pointes, sans inscription (dessin des quartiers supposé).
- **Sol net** : la feuille n'est plus pliée (`FeuilleCroisee`) : 0,29 m du sud au nord sur 0,40 d'ouest en est, au lieu de 0,58 sur 0,47, et moins de mémoire. Le bord des pelouses reste un peu flou.
- Faible : la rive gauche est une suite de façades de l'atlas, pas les vraies maisons ; les ponts n'ont ni voûte appareillée ni passants.
- **Étape 4 (façades, v6), dessinée** : `commun/facade_parvis.py` (Hôtel-Dieu, préfecture, presbytère), `commun/boutiques_notredame.py` (commerces). Rien de neuf en matière ni en texture : fenêtres et grilles tiennent dans la bande libre de l'atlas des maisons.
- **Hôtel-Dieu** : cotes lues sur quatre photos (P 436c547a, 06b9d577, b9b37dea, 0898e614), hauteur d'appareil 2,4 m supposée, donc à ±0,5 m : ailes 15,5 m, deux tours 18,8 m, entrée 8 m à sept arcades, avec sa plaque ; arcades au pas de 3,4 m environ, imposte 5,1, extrados 6,9 ; mezzanine 7,9 à 9,6 ; cordon 10,2. Baies 32 cm derrière les piles (mesuré dans le paquet), ombre portée découpée dans le creux. Teintes à l'œil d'après ces photos.
- **Préfecture et presbytère** (supposé) : baies en creux jusqu'au premier étage, peintes à plat au-dessus.
- **Rues d'Arcole et du Cloître** : deux maisons voisines n'ont jamais le même dessin ; premier étage percé, les suivants à plat (`perces` 1, 1 075 triangles rendus). Seize devantures ordinaires. Stores vus sur photo rue d'Arcole (P e345214c, 3864090b, f2f7a366), à La Rosace et au Jongleur (P 608aba1f) ; les six autres, tous les bois et les présentoirs sont supposés.
- **Clefs pour `numeros/`** (`python3 tools/lieux/commun/boutiques_notredame.py` donne places et largeurs) : rue d'Arcole `tours`, `galerie`, `cite-a`, `cite-b`, `cadeaux`, `cadeaux-s`, `label`, `touch` ; rue du Cloître `ombre`, `chimeres`, `creperie`, `rosace`, `jongleur`, `amr`, `forever`, `flan`.
- **Vraies devantures (v7)** : 23, rue d'Arcole (`galerie`, `tours`), 8, rue du Cloître (`rosace`, `jongleur`), dans `commun/numeros/`. Les quatre ensemble, contre v6 : 66 triangles de moins au pire (54 316), 2 appels de plus (25), 62 592 octets (1 640 296), 1,7 Mio de textures (21,1). Appels et feuille se paient à la première (B1332) ; la feuille est rangée la plus longue plaque d'abord (`serrer`) : 1024 × 256 au lieu de 336, mêmes texels. Un fond sombre à 0,12 m derrière chaque baie bouche le jour qui se voyait de biais au 23, rue d'Arcole. Reste 2 684 triangles sous 57 000 : en garder 1 900 pour les arbres et la vie.
- **À confirmer** : « L'anal Souvenirs » (nom d'OpenStreetMap, faute probable) ; stores, bois et enseignes des douze autres commerces ; Au Jongleur et La Rosace d'après des photos du 25 juillet 2025.
- **Refaire `caches.txt`** (`caches.py notredame`, puis `lieu.py`) après tout changement de volume : périmé, il ne fait pas de trou mais ne rend plus ses triangles.
- Faible : verre des arcades très sombre ; préfecture nue ; devantures de remplissage voisines des commerces, un peu semblables ; deux pignons aveugles au renfoncement du Cloître (x 2499 et 2512).
- **Étape 5 (arbres et vie, v8), dessinée** : `commun/vie_notredame.py`. Arbres du relevé, copies du modèle du hub (`fleuve.arbres`) : marronniers, tilleuls étroits, cerisiers larges et plus clairs ; deux bandes de terre stabilisée avec bordure sous les rangs du parvis. Massifs de buis taillés, pleins. Huit blocs de pierre côté Hôtel-Dieu (y -300,4), bancs verts à dossier sur les flancs. File d'attente, groupes et curieux (`style.gens`), comptés dans les 150 passants.
- Faible : un seul modèle d'arbre à trois largeurs, dessous sombre ; le moteur ne montre que les 75 passants les plus proches, loin de la foule des photos.
- **Étape 6 (square Jean-XXIII, v9), dessinée** : `commun/square_notredame.py`. Pelouse centrale de 24,5 m sur 16,7 à coins coupés, clôture de fer de 50 cm, un mètre d'herbe, une ceinture de massifs, puis l'herbe jusqu'à la fontaine ; allées de stabilisé ; neuf bancs sous les tilleuls ; grille et haie du jardin privé du chevet (x 2587), qui ferment l'aire ; grille du nord, ouverte à x 2593 ; pelouses du flanc sud derrière leur grille (y -383).
- Fontaine de la Vierge (1845) : bassin en hexagone du relevé (10 m sur 11), second bassin, piédestal triangulaire à arcatures et trois anges, trois faisceaux de colonnettes autour de la Vierge, gâbles, pinacles, flèche à crochets, 13,4 m en tout. Margelle pleine, en plus de la clôture : on s'en approche à 4 m, comme au vrai square.
- Supposé : hauteur de la fontaine (les panoramas donnent de 10 à 17 m selon la vue, positions GPS incertaines) et son plan en triangle ; limites de la pelouse et des massifs, à un mètre près ; places des bancs ; stabilisé de la promenade du flanc sud, aucune photo lue ; état de 2016, pas de 2025.
- Bancs du parvis : les cinq du relevé, à y -312,8, à découvert, sont remis (v10, B1386) ; ce sont des sièges, devant libre. Leur sens, tourné vers le sud, est supposé.
- **Raccord avec `orfevres` (v10, en jeu)** : porte (2270 ; -360,4), enfant à pied, niveau serveur 17. Ligne de partage, vues et cathédrale vue du quai : `details-orfevres.md`. Vues d'ici vers le quai : `repli-volumes`, `-seine`, `-mur`, `-mur-dos`. Clarté du sol ramenée à celle du quai à la porte, rendue à la sienne 30 m plus loin (`style.clarte_porte`). Les deux premières files de la rive gauche (`fonds`) sont avancées de 9 à 16 m pour prolonger celle du quai (supposé : le relevé de la Ville s'arrête avant).
- Budget v10 : 55 898 triangles, 35 appels, 1 637 208 octets, 20,7 Mio de textures (v9 : 55 091 triangles, 32 appels, 1 654 680 octets, 20,7 Mio).
- Faible : massifs en pavés de feuilles, tilleuls ronds et non taillés en rideau, anges et Vierge en silhouettes, eau plus sombre que sur les photos.
- **Bouts de rue ouverts (v11)** : plus aucune façade en travers. Potelets ou barrière à la limite, sol, trottoirs et arbres prolongés derrière. Rue de la Cité : marché aux fleurs, Hôtel-Dieu, pont Notre-Dame et rive droite ; rue d'Arcole : pont d'Arcole et rive droite ; rue du Cloître : pont Saint-Louis et maisons de l'île Saint-Louis ; square et promenade : grille et haie du square, jardin de la pointe, quais, pont de l'Archevêché. Tracés du relevé OSM. (supposé) : hauteurs, étages et dessin des maisons et de l'arrière de l'Hôtel-Dieu, pavillons du marché, profil et nombre des arches, hauteur des arbres.
- **Coin du quai (v11)** : le coin au nord de la porte d'`orfevres`, vers (2270,6 ; -353), est coupé en biais ; le marcheur ne s'y arrête plus.

## Points faibles repris (T993, 30 déc., paquet v12)

- **Sol derrière les barrières** (`style.suites`, `commun/sol_suite.py`) : le motif du bord de la feuille (dalles, bordures, chaussée) continue jusqu'à y -118 rues de la Cité et d'Arcole, x 2648 au moins côté Cloître, square et promenade. Il s'arrête un peu avant le bord : la lumière cuite du dernier rang faisait une raie claire.
- **Arrière de l'Hôtel-Dieu** (`arriere`, `commun/hotel_dieu_arriere.py`) : emprises du relevé OpenStreetMap ; deux longs corps, ailes, cours, mur de soubassement à balustrade, portail bleu rue d'Arcole. **Supposé** : hauteurs d'étage et de baie, lues sur des photos libres sans cote ; aucun détail ajouté hors photo.
- **Horizon** depuis la promenade : maisons et arbres lointains au bout des vues. Le voile clair qui reste au ras du ciel est celui du ciel commun à tous les lieux, laissé tel quel.
- **Un seul mur par endroit avec `orfevres`** : les pavillons d'angle sont dessinés ici, la longue façade de la caserne là-bas (`docs/details-orfevres.md`). Le pavillon a un retour nu au ressaut de la caserne (`retours` du genre `masse`), d'un seul tenant pour que `caches.py` n'en ôte pas de morceaux.
- **Portails** : statues des ébrasements en ronde bosse au lieu de reliefs.
- **Dessin** : la cathédrale et les masses sont deux modèles (`cathedrale`, `masses`) ; le sol passe après les volumes (`performance.md`).
- **Budget v12** : 67 946 triangles au pire (exception du propriétaire : 80 000, ce lieu seul, `docs/lieux/controle.md`), 36 appels, 1 772 264 octets, 20,7 Mio de textures.
- Faible : ombre en marches sur le mur de terrasse arrière, près de la barrière de la Cité ; socle de Charlemagne à l'ombre ; au loin, l'ouest du pont Notre-Dame n'a pas le grand bras ; jour vertical entre deux maisons de la rive gauche, vu de (2285 ; -360), déjà là avant.
- Reste : douze vraies boutiques, monument à Jean-Paul II.

## T1342 : la saleté des façades (1er janv. 2027), paquet v13
`"salete": true`, même dosage que le boulevard (`docs/lieux/haussmann.md`, T1270). Salies : les maisons au nord de la cathédrale et les façades lointaines des deux rives. Ni la cathédrale, ni l'Hôtel-Dieu et son enseigne, ni la caserne.

| | v12 propre | v13 sale |
|---|---|---|
| Fichier (octets) | 1 772 264 | 1 794 440 (+22 176) |
| Triangles, maillages, modèles | 66 166, 29, 5 | pareil |
| Textures, matériaux | 17, 20 | pareil |
| Programmes, appels (8 vues) | 133, 39 à 73 | pareil |

- Mobilier, potelets, arbres : ceux de v12 (le rebâti propre est identique à l'octet). `orfevres` rebâti contre v13 : identique, pas de version nouvelle.
- À regarder : rue du Cloître, de (2480 ; -294,5) vers l'est, dessous des balcons ; arcades à l'ombre, de (2560 ; -294,5) vers l'ouest ; maisons à gauche de la cathédrale, au soleil, du parvis (2385 ; -330).
- Temps d'image non mesuré, décision du propriétaire (1er janv.). Non vérifié : iPhone, nuit.


## Sources
Panoramax (instance OpenStreetMap France, photos de 2025) : 0ca5d80e, 174b5861, 9f84e93c, 8cf17a79, 35db8e7c, 7e4a7e2c, dcab37ce, bc3059b1, aef7fa2b ; square, 26 mai 2016 : d1b2002e, b9b7a6b6, 7baf7b65, cd854c18, 05d152d4, 4452c59c. © les contributeurs d'OpenStreetMap (ODbL), Ville de Paris (ODbL), OpenCities.
Wikipédia (CC BY-SA, faits et cotes seulement, aucun texte repris) : « Cathédrale Notre-Dame de Paris », « Flèche de Notre-Dame de Paris », « Square Jean-XXIII », « Charlemagne et ses Leudes », lus les 29 et 30 déc. 2026.
