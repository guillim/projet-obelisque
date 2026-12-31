# Relevé : quai François-Mitterrand et passerelle des Arts (lieu `arts`, T822)

Repère du jeu (m) : origine l'obélisque, x vers l'est, y vers le nord. Parent `galerie`. Les cotes en plan viennent d'OpenStreetMap et des données de la Ville (bordures, murs), mesurées à 1 ou 2 m près ; hauteurs, teintes et mobilier lus sur photos sont des **estimations (supposé)**.

## Portes
- Ouest (vers `galerie`) : (1110,5 ; -145,7), normale (0,994 ; 0,11). Déplacée de 2,5 m à l'est de la porte provisoire (1108 ; -146), que l'aire de `galerie` dépasse.
- Est (vers `pontneuf`) : **(1500 ; -63,6)**, milieu de la chaussée, normale (0,9672 ; 0,2541), vers l'est, en voiture, déclarée par `pontneuf` depuis la v11 (T824 ; `PROGRESS.md`, raccord (i)).

## Profil du quai (du sud au nord)
| x | parapet de Seine y | bordure sud | bordure nord | façade ou grille | axe de la chaussée |
|---|---|---|---|---|---|
| 1150 | -156,7 | -144 à -146 | -129 | -121 | -137 |
| 1200 | -151 | -141 | -126 à -124 | -117 | -131 |
| 1265 | -144 | -132 | -116 | -108,5 | -123 |
| 1340 | -126 | -120 à -122 | -103 à -107 | -86 à -104 (grille) | -110 |
| 1420 | -101 | -93 à -95 | -78 | (fossé) | -84 |
| 1500 | -78 | -72 à -75 | -50 à -54 | -47 (mur) | -64 |

- Trottoir sud 10 à 12 m, chaussée environ 15,4 m, trottoir nord environ 8 m. OSM : voie primaire, 4 files, sens unique, pavés (`sett`).
- Palais (Grande Galerie, puis aile sud de la Cour Carrée) jusque vers x 1320 ; ensuite grille sombre à pointes dorées, fossé de gazon et jardin de l'Infante jusque vers x 1495.
- Une rangée de platanes (tous les 6 à 9 m) et les candélabres sur le trottoir sud, juste derrière la bordure.
- Parapet de pierre bas, environ 1 m (supposé). Boîtes vertes de bouquinistes vues vers x 1490 ; leur étendue exacte : supposée. Bancs de bois. Barrière grise de chantier ou de foule près du pont (juillet 2025).
- Teintes (photos, supposé) : pierre claire striée de bossages au palais, pavés gris en éventail, bordure de piste cyclable en pierre claire, trottoir clair.

## Passerelle des Arts
- Axe OSM : de (1416,8 ; -102,1) à (1436,0 ; -252,5), 151,6 m. Wikipédia (« Pont des Arts ») donne deux jeux de cotes : 155 m sur 11 m dans l'encadré ; 157,50 m sur 10 m dans le paragraphe qui décrit l'ouvrage de 1804 à neuf arches (16,80 m d'ouverture). Tranché (étape 3) : 155 sur 11 m, le pont actuel (1981 à 1984, sept arches alignées sur celles du pont Neuf) ; en plan, l'emprise OpenStreetMap l'emporte.
- Tablier de bois (bilinga, refait en 2023), teinte vers `#b9a78e` (supposé). Sept arches d'acier sur piles de maçonnerie (reconstruction de 1984) ; portées et flèche non relevées.
- Garde-corps d'environ 1,1 m (supposé) : montants et main courante bronze sombre, croisillons en X par travées de 2,5 à 3 m, verre derrière.
- Lanternes noires à couronne le long des garde-corps (paires vues vers y -107, -99 et -282) ; bancs courts à assise de bois, par paires sur l'axe.
- Emmarchement de pierre à chaque bout : quelques marches côté Conti (38 marches descendent aussi au quai bas, vers y -255) ; au nord, escaliers vers le quai bas vers x 1360 à 1377 (27 et 29 marches).
- Eau : niveau du jeu, -6,5 m (`SEINE_EST`), supposé ; tablier supposé au niveau du quai.

## État après l'étape 1 (29 déc. 2026) : volumes, lumière, sol
- **Dessinés** (`style.fleuve` de la fiche, `commun/fleuve.py`) : Seine, parapets et murs de quai des deux rives, quais bas, escaliers du nord, passerelle (tablier de lames, sept arches, piles, garde-corps, lanternes, bancs), volumes du palais, de l'Institut et sa coupole, de la rive gauche, grille et fossé, Pont Neuf et maisons au loin. Le parapet et le garde-corps sont des solides : on ne va pas sur l'eau (`test/t822-banc.mjs`).
- **Supposé** : toutes les hauteurs et teintes ; l'eau et les rives prolongées à l'ouest jusqu'à x 900 (vue de retour depuis l'étape 5) ; les masses lointaines ; les sept travées égales. Le tablier est au niveau du quai, alors que le vrai pont monte par quelques marches ; la rampe de x 1229 à 1274 est simplifiée ; les escaliers du quai bas sont fermés.
- **Appels** : 21 pour le paquet, 5 matières. Par vue, personnages et ville compris (avant, après) : quai est (1200 ; -143 ; 6°) 55, 53 ; quai ouest (1320 ; -120 ; 190°) 66, 67 ; pont (1427 ; -178 ; 97°) 43, 36 ; Institut (1428 ; -190 ; 277°) 32, 26 ; parapet à 4 m 32, 29 ; à 8 m 53, 52. `galerie` n'a que 6 appels libres : il faudra fondre ou masquer des blocs au raccord.
- **Faible à l'image** : pas d'arbres sur les quais bas. L'eau vert olive de cette étape est remplacée (`z-seine`, T824).

## État après l'étape 2 (29 déc. 2026) : façades
- **Dessinées** (`style.facade_seine`, `commun/facade_seine.py`, clé décrite dans `lieux/fiche.md`) : Grande Galerie reprise de `galerie` (mêmes lignes, travée de 9,6 m, mêmes images, donc même pierre au raccord), fenêtres en creux de 0,36 m ; deux pavillons à attique et comble ; aile sud de la cour Carrée en travées de 4,6 m, creux de 0,38 m, pilastres, corniche et balustrade, fronton à l'avant-corps ; grille de l'Infante à pointes dorées sur son mur bahut ; maisons de la rive gauche à travées et combles variés, sans relief (à 80 m ou plus du tablier).
- **Potelets** : ceux du palais venaient de la clôture automatique, l'aire s'arrêtant à plus d'un mètre du mur ; elle va maintenant jusqu'au mur (x 1183 à 1322) et ils sont partis. Près du pont, les relevés (x 1400 à 1425, y -80 à -72) sont en potelets seuls (`potelets_seuls`).
- **Coût du paquet** (v3, v4) : 690 044 puis 886 700 octets ; 31 909 puis 38 061 triangles au pire ; 21 puis 23 appels ; textures 5,1 puis 9,9 Mio (l'atlas `rue` ; `galerie` a les siennes, à partager au raccord) ; 5 puis 7 matières.
- **Supposé** : hauteurs (corniche, 21,4 m à l'aile sud), rythme des travées, dessin du fronton et des pavillons. Wikipédia (« Palais du Louvre ») : la Grande Galerie, 450 m sur 13 m, deux niveaux, 1594 à 1610 ; la façade sud de la cour Carrée est de Claude Perrault.
- **Faible à l'image** : vermiculures très contrastées et vitres bleu nuit et unies (images de `galerie`, à reprendre pour les deux lieux à la fois) ; fronton petit ; sculpture peinte, pas en relief. Le lieu s'ouvre seul dans la planche : le bloc beige au nord-ouest et le Louvre massif sont `louvre-massifs` de la place, que `galerie` remplace déjà en jeu.
- Aucun commerce dans l'aire.

## État après l'étape 3 (29 déc. 2026) : palais de l'Institut et passerelle
- **Institut** (`style.institut` : `centre`, `axe` ; `commun/institut.py`) : portique à colonnes, entablement et fronton, attique, tambour percé, coupole à côtes, lanterne ; ailes courbes à balustrade ; pavillons carrés à pilastres, pots et haut comble. Plan OpenStreetMap ; un atlas à lui de 1024 sur 832. Les faces à contre-jour vont dans `arts-institut-dos`. Il remplace les volumes nus et `domes` de l'étape 1.
- **Hauteurs supposées**, lues sur photo à 1 m près : corniche des pavillons 14,6 m, ailes 11,4 m, sommet du fronton 16,1 m, tambour 16,4 à 26,4 m, coupole 33,8 m, girouette 45,2 m. Sculptures, horloge et drapeau sont peints.
- **Passerelle** : lames en travers, grises et blondes, en deux files de chaque côté du joint d'axe ; verre derrière les croisillons ; lanternes à couronne ; bancs brun-rouge par paires dans l'axe. Clés facultatives des ponts dans `lieux/fiche.md`.
- **Marches des bouts : non faites.** Le sol du moteur est plat ; le tablier reste au niveau du quai.
- **Coût du paquet** (v4, v5) : 886 700 puis 1 036 556 octets ; 38 061 puis 42 162 triangles au pire ; 23 puis 26 appels ; textures 9,9 puis 14,7 Mio ; 7 puis 11 matières.
- **Faible à l'image** : verre à peine visible ; du bout nord, l'Institut est à 200 m et ses détails se perdent ; combles plats derrière les ailes ; quai bas vu du pont en gris uni ; escaliers sous les ailes absents. Le lieu seul montre au nord des arbres nus et un bloc beige : ce sont ceux des voisins.

## État après l'étape 4 (29 déc. 2026) : arbres et vie du quai
- **Arbres** (`style.fleuve.arbres`, `commun/quai_vie.py`, clés dans `lieux/fiche.md`) : 111 vrais arbres de la place en un seul lot, à la hauteur du relevé (échelles posées de 0,4 à 1,3 environ). 61 sur le trottoir sud de x 1122 à 1517, 42 sur les quais bas, 8 au jardin de l'Infante. Ils remplacent le kit de platanes. `galerie` v9 n'en dessine aucun sur la rive droite passé x 1031 : rien n'est doublé.
- Écarts au relevé : les troncs de x 1122 à 1167 tombaient sur la chaussée du plan et reculent vers le parapet ; les grands arbres des quais bas avancent de 2,5 m au plus vers l'eau et sont plafonnés à 0,95, sinon leur houppier traversait le parapet. Même modèle pour toutes les essences (peupliers et aulnes compris).
- **Quai bas** : pavé nuancé de x 1270 à 1530, bittes, deux péniches sans nom (x 1322 et 1375). **Bouquinistes** : cinq étals de quatre boîtes sur le parapet, de x 1461 à 1513, trois ouverts. **Bancs** : neuf, face au fleuve. **Passants** : 38 places fixes (clients, accoudés, promeneurs du pont) sur les 150. Candélabres : 37 déjà en place, aucun ajout.
- **Supposé** : étendue et nombre des étals (vus « vers x 1490 »), péniches, bancs du trottoir, et tout le jardin de l'Infante (pelouses, haies, buissons, arbres : le relevé n'y a rien).
- **Coût du paquet** (v5, v6) : 1 036 556 puis 986 064 octets ; 42 162 puis 43 827 triangles au pire ; 26 puis 26 appels ; textures 14,7 puis 14,0 Mio. Un lot d'arbres coûte six appels ; le kit ôté et deux blocs fondus les rendent.
- **Faible à l'image** : houppiers taillés droit par-dessous vus de près ; près du pont, les arbres du quai bas cachent une bonne part du pavé ; mur de quai toujours uni ; livres et gravures en aplats ; trottoir peu peuplé entre x 1200 et 1260. Personne ne marche sur le quai bas.
- **Pour `pontneuf`** : les arbres et les étals vont jusqu'à x 1520, passé la porte est (1500 ; -63,6) : `pontneuf` ne doit pas les redessiner.

## État après l'étape 5 (29 déc. 2026) : raccord à `galerie`
- **En jeu.** On marche du Louvre au quai et au pont des Arts ; en ligne, il faut un serveur de niveau 18 (`ZONES_PROTO`), donc un redéploiement.
- **Qui dessine quoi** : les deux lieux sont taillés à la même ligne en travers du fleuve, de (1094,65 ; -128,4) à (1113,3 ; -301,5), eau à x 1076, sous le pont du Carrousel (coupe droite : `rives.ts` lit des quadrilatères à colonnes ; à l'ouest, `repli-seine` prend `t38-seine`), sol à x 1137 (`style.partage`, `commun/partage_quai.py`). L'autre côté est rangé chez `galerie` dans `loin-arts`, `-dos`, `-volumes`, chez `arts` dans `repli*` : chacun s'efface quand l'autre lieu est montré, l'horizon reste entier porte fermée.
- **Devant l'Infante** : le trottoir est rouvert (boîte d'aire essayée à l'étape 2), la clôture est partie. Treize passants à place fixe ont bougé de 0,9 m au plus (la grille des places suit le coin de l'aire). Quatre bornes à moins de 0,35 m de la grille ôtées (`sans_potelets`), puis les quatre voitures garées devant elle (`sans_garees`, v10) : elles ne laissaient que 0,34 à 0,39 m à un piéton de 0,84 m (B1319).
- **Porte est** (v12, T824 ; `lieux/pontneuf.md`, « Raccords ») : ouverte sur `pontneuf`. Barrière `porte-pontneuf` 1,2 m après la porte, enfoncée quand il est chargé ; l'aire finit moins de 1 m après elle. Ce qu'on voit de `pontneuf` de loin (chaussée, maisons, arbres, Vert-Galant, Pont Neuf) est dans les vues `loin-pontneuf*`, éteintes dès qu'il est montré. La place du Louvre et la façade de la Colonnade y sont des masses vues de loin : à éteindre aussi quand `colonnade` ouvrira sa porte sud.
- **Dos au parapet, plus de ciel** (v9, `style.sol_tenu`, `commun/sol_tenu.py`) : le trottoir et le tablier, versés dans la pierre des quais et les volumes, partaient avec le parapet qui s'ouvre devant la caméra. Un sol plat à part, jamais effacé, les tient ; il bouche aussi l'épaisseur des parapets et l'angle du mur au pied du pont. Coût : un appel, 155 triangles, 3 624 octets (1 003 408 en tout, 35 appels au pire).
- **Coût** (v6, v8) : 986 064 puis 999 784 octets ; 43 827 puis 42 592 triangles ; 26 puis 34 appels ; textures 14,0 Mio. `galerie` (v9, v11) : 54 382 puis 55 803 triangles, 34 puis 38 appels, 1 575 644 puis 1 590 208 octets, 17,8 Mio.
- **Coût** (v12, v13, T824 : le même bâti que `pontneuf` derrière la porte est) : 1 039 920 puis 1 056 724 octets ; v13 : 48 379 triangles au pire, 37 appels, 14,0 Mio.
- **Correction après relecture** (v10) : le trottoir au sud du pont n'est plus en pierre à joints mais du même sol uni que ses voisins, dans `arts-sol-tenu` : plus de plaque qui change quand le parapet s'ouvre. Un pont du Carrousel à trois arches et un pont Royal (posé à x 891, 40 m trop à l'est) dans `repli*`, montrés quand `galerie` ne l'est pas. Hôtel de la Monnaie en silhouette sur son emprise OSM (`masses`, clé `colonnes`), port des Saints-Pères avec pavé nuancé, bittes et deux péniches, pointe du Vert-Galant plantée, deux pavillons pâles de la place Dauphine au lieu de deux blocs nets. Deux arceaux sur quatre ôtés en (1220 ; -148) (`sans_arceaux`) : leur écart de 0,8 m retenait un piéton. Coût : 1 044 084 octets, 44 962 triangles et 35 appels au pire, textures 14,0 Mio.
- **Supposé (v10)** : hauteurs, travées, colonnes et figures de la Monnaie ; péniches de la rive gauche ; arbres et niveaux du Vert-Galant (`pontneuf` les refait, T824).
- **Faible à l'image** : trottoir sud du pont en gris uni, sans joints ; la chaussée passe d'un enrobé lisse (`galerie`) à un pavé net (`arts`) à x 1137 ; les fenêtres du mur d'`arts` sont plus simples que celles de `galerie` ; au-delà de la porte est, le palais n'est qu'un bloc et le quai est vide.
- **Traversées en essais** (`t822-banc.mjs`, vrai moteur et vrais paquets) : de `galerie` à la bande rouverte de l'Infante et retour (à pied, en sprint, à 8 et 14 m/s), pont aller et retour, porte est ouverte (fermée tant que le paquet manque ou que le serveur est de niveau 18), serveurs de niveau 15 à 17 (fermé), 18 (ouvert). Deux lieux au plus, trois au carrefour `louvre`/`galerie`/`arts`. Devant la grille de l'Infante, une poussée droite fait 60 m dans les deux sens, à sept écarts, sans se coincer (v10).
- Voisins (`quai`, `louvre`, `galerie`, la place) regardés à l'ouverture, rien à corriger : `lieux/arts.md`.
- Reste : iPhone, nuit, neige et temps d'image non vérifiés.

## Sources
- OpenStreetMap (© les contributeurs, ODbL) : pont `w176396893`, voie `454298362`, quai, escaliers ; données de la Ville de Paris (ODbL) : bordures, murs, arbres.
- Panoramax : `668bdb2f-0d08-419e-a159-de6938ce8fe0`, `d8a068f5-f676-4389-9265-7fa759c7f962`, `e15ac0cb-104f-4790-a7e0-82b9fa983bdf`, `c97b1e7e-f730-42cc-a10c-45749a3d8bb5` (2025) ; `fdb3ecd2-f5f0-4880-9414-2719b2bd562b`, `71d90214-bf16-4dd0-9245-f274118f2b10` (2025) ; `7f2b2243-44ca-467a-a64e-1047c2e20fd2` (2026).
- Ville de Paris, paris.fr, page 23624 (passerelle des Arts) et ses photos ; Wikipédia, « Passerelle des Arts ». Wikimedia Commons : refusé (trop de requêtes), non consulté.
