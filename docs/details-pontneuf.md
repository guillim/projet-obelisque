# Pont-Neuf (`pontneuf`, T824) : relevé, étapes 1 à 3

Quai du Louvre après le pont des Arts, Pont Neuf, statue d'Henri IV, square du Vert-Galant, place Dauphine. `horsJeu` ; étapes 1 (volumes, lumière, sol), 2 (façades, grain des pavés) et 3 (pont et statue de près) faites, vues sur six vues. Coordonnées du jeu (obélisque, x est, y nord, tourné de 25,8°). Sauf mention, mesuré sur OSM (29 déc. 2026) à environ 1 m ; **supposé** = de mémoire ou estimé.

## Portes et aire
- Ouest, vers `arts` : (1500, -63), normale (0,968 ; 0,250), chaussée du quai du Louvre (bordures y -74,6 et -50,4 à x 1500).
- Est, vers `orfevres` : (1850, -271), normale (0,886 ; -0,463), quai des Orfèvres (bordures y -274,8 et -264,9, façades -262,7, parapet -278,7). L'aire s'arrête vers x 1858. Pas encore posée dans la fiche : `catalogue` n'a que la porte d'entrée.
- Cadre x 1490 à 1880, y -330 à -10 (390 × 320 m) ; praticable en bandes étroites.

## Dimensions
| Élément | Mesure |
|---|---|
| Quai | axe (1500,-63) (1580,-46) (1660,-33) (1748,-18) ; chaussée 16 à 18 m ; parapet côté Seine y -52 à -38 ; quai bas en dessous |
| Grand bras (nord) | 154 m, sept arches de 16,40 à 19,40 m d'ouverture (W) ; axe penché ~2,5°, contour OSM 22,7 m hors demi-lunes ; dessiné : 16,6 à 19,3 m entre piles |
| Petit bras (sud) | 78 m, cinq arches de 9 à 16,70 m (W) ; contour OSM 23,1 m ; dessiné : 13,5 à 15,3 m pour les trois du milieu, les deux des culées coupées par le quai |
| Demi-lunes | saillie ~2,5 m sur OSM, 2,8 dessinée ; 6 par côté au grand bras, 4 au petit ; les deux côtés d'une pile sont décalés de 3 à 5 m |
| Pont entier | 238 m ; 20,50 m de large : chaussée 11,50 et deux trottoirs de 4,50 (W) ; l'emprise OSM, plus large, gagne en plan (23,0 et 22,6 m dessinés) ; 381 mascarons (W) |
| Candélabres | dessinés en 1854 par Victor Baltard (W) : noirs, lanterne unique à couronne, deux par demi-lune, à ses coins, sur un dé de pierre (Panoramax) ; hauteur **supposée** |
| Statue | (1714,5, -201), emprise 5 × 2 m ; bronze de F.-F. Lemot ; socle blanc ; inaugurée en 1818 (W) |
| Terrasse | x 1701 à 1729, y -222 à -182, murée ; deux volées de 33 marches à x 1703 |
| Square | x 1603 à 1691, y -212 à -184 (~88 × 28 m) ; deux pelouses x 1624 à 1684 ; 24 arbres OSM (tilleuls 6, marronniers 4, charmes 2, arbres de Judée 2...) ; 1 642 m² (W) ; dessiné à -4,85 m, d'après les 33 marches |
| Place Dauphine | triangle sablé x 1798 à 1881, base ~50 m à l'est ; 43 marronniers ; entrée ~6 m entre x 1764 et 1778 (102 × 67 m hors tout, W) |
| Façades Dauphine | sud : égout 19 à 25,5 m, 5 à 7 niveaux ; nord : 16 à 20,5 m |
| Statue dessinée | socle 3,8 m et cavalier 4,15 m, lus sur photos à environ 10 % (aucune source chiffrée trouvée : **supposés**) ; quatre marches grises de 16 cm ; grille et solide 14,3 × 12,4 m |
| Eau | jeu : -6,5 m (comme `decor/sud.ts`, x > 110) |

## Teintes (lues sur photos, **supposées** au rendu)
Pierre du pont et du quai : beige clair grisé. Pavés du pont et de la place : gris foncé ; trottoirs en dalles gris beige. Candélabres et grilles : noir vert. Statue : bronze presque noir, socle blanc crème. Pavillons de l'entrée Dauphine : brique rouge orangé, chaînes de pierre claire, toits d'ardoise. Sol de la place : sable beige. Eau : vert sombre.

## Square en contrebas (sol du jeu plat)
- Décision du propriétaire (29 déc.) : **option B**. Square en contrebas du pont, vu depuis le parapet, sans y descendre (non praticable : un solide).

Choix par défaut de l'orchestrateur, non décisions du propriétaire : ne pas dessiner « Hautes Herbes » (T823) ni le monument à Jean-Paul II (T826), sans doute protégés ; « Souvenirs de la Cité » pour le nom douteux.

## État après l'étape 1 (29 déc., paquet v3)
- **Dessiné** : la Seine, quais et parapets, les deux bras avec arches, avant-becs, voûtes et vingt demi-lunes où l'on entre (`commun/pont_pierre.py`), le terre-plein, la statue en volume sur son socle dans sa grille (`commun/cavalier.py`), les deux escaliers et le square en contrebas (ni bancs ni arbres), la place Dauphine sablée, ses maisons et leurs combles en volumes percés de baies plates, l'horizon.
- **Praticable** : le quai, les deux bras (le petit jusqu'à y -302), le terre-plein, la place et sa rue d'entrée, en 52 boîtes. Le parapet arrête au-dessus du square, des escaliers et de l'eau ; la grille arrête devant la statue (`t824`).
- **Eau** : `z-seine`, dessinée par le jeu avec la Seine de la place (`docs/lieux/fiche.md`, « L'eau »).
- **Budget (v3)** : 31 822 triangles au pire, 16 appels, 4,3 Mio de textures.
- **Faible à l'image** : quai nu et bout de l'île vide, repris à l'étape 4.
- **Reste** : vraies devantures (54 clefs sur 58, ci-dessous), les deux raccords. Au raccord : l'horizon double celui d'`arts` (Louvre, Institut) ; la passerelle des Arts n'est pas dessinée d'ici ; la porte est s'écrit dans la fiche d'`orfevres`.

## Étape 2, les façades (29 déc., paquet v4)
- **Dessiné** (`commun/facade_dauphine.py`) : les deux pavillons d'entrée (brique orangée, chaînes et encadrements de pierre, arcades, comble d'ardoise à lucarnes), puis les maisons de la place, de sa rue et des quais : 54 fronts, 16 modèles, 7 familles de mur. Deux voisines n'ont jamais le même modèle, ni à la fois le même mur et la même croisée. Baies en retrait vrai de 0,38 m, encadrements en saillie de 0,07 m, volets, corniches, rez-de-chaussée ouverts. L'autre rive n'a qu'une peinture variée.
- **Sourcé** : arcades et logis au-dessus, brique, pierre et ardoise, pavillons d'angle conservés (W) ; teintes et rythme des pavillons d'après Panoramax. **Supposé** : hauteurs d'étage, modèle donné à chaque maison, volets, emplacement et largeur de chaque devanture.
- **Devantures** : 58, ordinaires sauf quatre depuis la v7 (« Vraies devantures »), une clef chacune (`dauphine-n`, `orfevres-n`, `quai-n`, des rangs et non des numéros de rue). `python3 tools/lieux/commun/boutiques_dauphine.py` les donne avec leur position ; une facade de `numeros/` au même nom prend la place (essayé avec deux).
- **Pavés** : `style.grain_vrai` ; pierres de 10 cm au lieu de 37.
- **Budget (v4)** : 39 986 triangles au pire, 20 appels, 10,1 Mio de textures, 946 924 octets.
- **Devant la statue** : 80 appels et 152 000 triangles viennent surtout de la foule proche, non du paquet (20 appels, 39 986 triangles au plus) : sans personne à quelques mètres, 34 à 40 appels ; déduit des vues, non isolé.
- **Faible à l'image** : étages hauts peints à plat ; portes toutes du même brun ; objets des vitrines grossiers ; ni cheminées ni descentes d'eau ; pignons de cour nus.

## Étape 3, le pont et la statue de près (29 déc., paquet v5)
- **Pont** (`commun/pont_sculpture.py`, images de `commun/pont_atlas.py`) : 381 consoles à mascaron, 244 au grand bras et 137 au petit, une tous les 2 m au plus ; huit têtes composées, aucune copiée. Corniche en saillie de 0,46 m. Dans chaque demi-lune, un banc courbe où l'on s'assoit (deux assises, le devant libre) et deux candélabres noirs sur leur dé ; les lampes de rue du tablier sont ôtées.
- **Statue** : cheval au pas vers l'est, antérieur gauche levé, cavalier tête nue, bâton bas ; socle de marbre, deux bas-reliefs de bronze (le pain porté aux assiégés, l'entrée dans Paris), quatre marches, grille à pointes.
- **Vue du quai** : neuf voitures garées ôtées côté fleuve ou à l'entrée du pont (`garees_main`, 27 restent). Celle de x 1698 reste : `vie-autos` en demande une dans cette tranche.
- **Parapet ouvert devant la caméra** : `decor/devant.ts` garde ce qui est sous 8 mm. Le dessus de la corniche rejoint donc le pavé sous le parapet, sinon une bande de pierre flottait au-dessus de l'eau.
- **Budget (v5)** : 45 981 triangles au pire, 24 appels, 12,3 Mio de textures, 1 094 000 octets. Reste 14 000 triangles et 16 appels sous les plafonds du lieu.
- **Faible à l'image** : du quai, les mascarons se lisent comme des consoles, pas comme des visages ; les huit têtes ont le même type ; le bronze à contre-jour est presque une ombre ; les marches se perdent derrière la grille ; candélabres sans figures au pied.
- **Non vu** : le pont depuis la berge, non praticable ici ; le passage du candélabre fin au simple (13 m) image par image.

## Étape 4, les arbres et la vie (29 déc., paquet v6)
- **Arbres** (`fleuve.arbres`, `lots` de `commun/quai_vie.py`) : ceux du relevé de la Ville, à leur place, en vrais arbres de la place : rangée du quai du Louvre et trottoir d'en face, quais bas, 43 marronniers de la place Dauphine, 25 arbres du square à -4,85 m et -5,7 m. Au niveau de la rue, chaque tronc est plein. Rien avant x 1521 : c'est à `arts`.
- **Vie** : 11 bancs sur la place, 4 sur le quai, 10 dans le square ; étals de bouquinistes sur le parapet du quai, de x 1516 à 1689, fermés pour la plupart, sans nom ; haies, buissons et six bittes sur le bas de l'île ; 40 passants posés (quai, pont, terrasse, place), 150 en tout.
- **Sable de la place** : plus sombre que le gravier d'un jardin, et l'ombre s'y referme sous les arbres.
- **Sourcé** : place des arbres (Ville de Paris, ODbL) ; boîtes vertes de x 1600 à 1690, marronniers taillés sur sable, haies du square (Panoramax). **Supposé** : place et état de chaque étal, place et sens des bancs, taille des arbres au-delà des hauteurs du relevé, haies et buissons un par un. Ceux du trottoir d'en face, x 1560 à 1605, sont décalés de 2,7 m vers les maisons : au relevé, ils tombent parmi les voitures garées du jeu.
- **Défaut corrigé** : les lignes d'un quai bas étaient prolongées au-delà de ses bouts ; des arbres du trottoir d'en face étaient plantés à -5,15 m, houppier à hauteur de tête.
- **Budget (v6)** : 50 771 triangles au pire, 27 appels, 12,3 Mio de textures, 1 170 296 octets. Les triangles des arbres, en copies, ne sont pas dans ce compte.
- **Faible à l'image** : un seul modèle pour toutes les essences ; ni terrasses ni parasols sur la place ; les potelets serrés à sa pointe datent du brouillon ; quai peu peuplé (15 passants sur 150 dans les deux premiers cinquièmes) ; le square se voit surtout comme des houppiers.
- **À savoir** : une vue posée par `--vue` ne montre pas les passants à moins de 45 m devant la caméra (`APPARAIT_D`, `jeu/vie-zones.ts`) ; en marchant, ils sont là.

## Vraies devantures (29 déc., paquet v7)
- **Dessiné** (`commun/numeros/`) : 13, place du Pont-Neuf (Taverne Henry IV et Raphaël Bedos, `dauphine-3` et le côté ouest) ; 15, place Dauphine (Restaurant Paul, `dauphine-30`) ; 19, place Dauphine (Le Caveau du Palais, `dauphine-27` et `-28`). Restent 54 devantures ordinaires.
- **Repris à l'assemblage** : lettres de Bedos foncées et agrandies ; « LE CAVEAU DU PALAIS » du store de gauche élargi de 26 à 44 % du store, en lettres pleines (cernées sur les photos, illisibles à cette taille).
- **Pierre des rez-de-chaussée** : `style.facade_dauphine.pierre_rez`, plus blonde et sans traînées, pour ce lieu seul ; seule la feuille est repeinte (ni triangle ni appel). Les étages gardent leurs teintes.
- **Relief versé deux fois** (B1306) : corrigé dans `boutiques_dauphine.py`, qui sert aussi `orfevres` (sans numéro dessiné : son paquet ne change pas).
- **Budget (v7)** : 50 949 triangles au pire (50 771 en v6), 28 appels (27), 15,5 Mio de textures (12,3), 1 232 308 octets (1 170 296).
- **À confirmer** : le numéro de Raphaël Bedos (OpenStreetMap n'en donne pas : déduit de sa place) ; la partie à deux arcs du 19 (`dauphine-27`), peut-être au 17 ; la position du 15 dans la rangée ; le bas du côté sud du 13, caché par un échafaudage sur les photos.
- **Faible à l'image** : le nom du store de gauche du 19 se lit du trottoir d'en face ; un peu plus loin (1819,8 ; -218,6), il se devine seulement.

## Sources
- **W** : Wikipédia en français, « Pont Neuf », « Place Dauphine » et « Square du Vert-Galant » (lues le 29 déc. 2026, faits seulement).
- OSM (ODbL) par `lieu.py --releve` ; OpenCities ; BD TOPO (58 bâtiments, 42 rapprochés).
- Panoramax : d8b258f5-3de7-4bf4-8397-6da4eba867fd et bdd2812c-a415-4838-9ea7-ae157810a334 (pont, statue, pavillons, 1er juil. 2025), 3ef9707b-c444-4227-9e72-594560e3a205 (Dauphine, 1er juil. 2025), 8eaf610b-1ba5-41b1-815f-2bc667f6100f (28 juin 2026 : **installation temporaire bâchée sur le pont**, à ne pas dessiner), bb4b59b8-fed7-4793-a741-93075d4df658 (Saint-Germain-l'Auxerrois, 8 mai 2025), 2b68ef4e-ab24-4c58-a22c-5e8ca74d50d0 (quai des Orfèvres, 25 juil. 2025 : chantier avec bâches publicitaires).
- Place du pont : nom OSM officiel « Place du Pont-Neuf - Christo et Jeanne-Claude ».
