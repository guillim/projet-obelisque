# Rue Tronchet (lieu `tronchet`)

## T382, le brouillon (25 déc.)

x ±14 m, y 662 à 960 (±11,4 jusqu'à y 688 : un front en saillie à l'ouest). Style `rue` (et non `boulevard` : rue étroite, pas de bancs doubles ; les deux n'ont pas été comparés à l'image). Cotes : `docs/details-haussmann.md`.

- Du relevé : 74 arbres de la Ville (42 à l'ouest, 32 à l'est, grandeur d'après la hauteur), étages des immeubles. Écrits dans la fiche : 18 mâts de 7 m (éclairage public, ceux de la voie Tronchet ; le relevé T380 en compte 19), 4 bancs (rapprochés ou tournés pour garder le devant libre), 5 passages, pavés de y 682 à 976.
- Fond : tour d'angle ronde à dôme à (-1, 1039), 45 m, et un bout de façade, sans nom (`commun/fond_angle.py`).
- Aire à ±14 et non ±14,2 : à 14,2 la caméra passait à moins de 45 cm d'une face sur 46 ‰ des poses (seuil 40).
- `lieu.mjs tronchet --neuf` : 786 356 octets (37 %), 21 268 triangles au pire (35 %), 20 appels, 17,8 Mio de textures (74 %), aucun `ATTENTION`. Feuille de sol de 512 × 1280 pour tenir ce budget (46 cm par texel en travers).
- Image : cinq vues à la caméra de jeu, avec `royale` retiré à la main de `shared/lieux/index.ts` le temps de la sonde (sinon la zone ne s'ouvre pas). Jamais vue enchaînée à la rue Royale ; temps d'image non mesuré ; rien sur iPhone.

## T383, le raccord à la place de la Madeleine (25 déc.)

Paquets `tronchet` v2 et `royale` v18, à bâtir dans cet ordre (`rangees.json`). `ZONES_PROTO` 3 : **un serveur pas redéployé laisse la rue fermée en ligne** ; hors ligne elle s'ouvre.

- **Porte** à y 662, `sansPlace` 0 : passé la porte, rien de la place de la Concorde n'est dessiné. Fermée : une barrière de ville basse (`porte-tronchet`, descend en 1,2 s) et, derrière, la rue vue de loin (`loin-tronchet-*`, 822 triangles) : mêmes fronts, mêmes faîtes, mêmes platanes, sans relief ni voitures.
- **Retour** : `repli-*` redessine le nord de l'église (coupée à y 590), les fronts, platanes, candélabres et sol de la place. Relais à 180 m de la porte.
- **Sol** : la feuille commence 3 m avant le cadre ; au bord même elle se répétait et tirait un trait clair en travers de la chaussée.
- **Angles** : `batis` ferme l'angle de deux fronts, immeuble du bout compris (27 cm de ciel sur toute la hauteur avant).
- **Îlot** : trapèze de ±3,5 m à y 664 à ±1,1 à 675,5 ; 3,5 m de chaussée de chaque côté.
- **Mesuré (émulation, x 1, regard vers l'église)**, y 670 / 690 / 720 / 800. Église réelle : 65 / 68 / 73 / 64 appels, 153 à 174 milliers de triangles. Repli, ou paquet royale en cours de reprise : 67 / 90 / 62 / 62 appels, 118 à 165 milliers. Au pire du trajet à pied : 135 appels, 296 089 triangles à (4,8, 657,3), regard au sud.
- **Parcouru au clavier** : à pied de la rue Royale au bout de Tronchet et retour ; à la moto de la rue Royale à y 895, puis demi-tour au fond et retour par l'autre côté de l'îlot (deux trajets).
- Limites : temps d'image non mesuré, rien sur iPhone. La vue lointaine n'a ni voitures ni marquage : ils apparaissent quand la barrière descend.

## T384, maisons, sol sous couvert, tour (25 déc.)

Paquet `tronchet` v3. Outils communs : `commun/maisons.py` (neuf), `brouillon.py` (`fronts_de`, `user_sol`, `grilles`, `seuil`), `fond_angle.py`.

- **Maisons** : 36 dans `style.fronts` ; coupes en y lues sur les volumes de la Ville qui touchent le front (le relevé n'a qu'une emprise de 194 m à l'est). Corniches de 19 à 26,3 m, réparties d'après les étages de ces volumes : la hauteur de chaque maison est à l'estime. Cinq genres, cinq tons de pierre. Croisées à 0,32 m derrière le mur, vitrines à 0,35, portes à 0,26 ; sous un balcon ou une corniche, une bande de mur à l'ombre.
- **N° 7** (y 715,6 à 733,4) : palais toscan, trois étages, arcades au rez-de-chaussée, fenêtres cintrées, corniche à modillons. Ses bossages se lisent mal à l'ombre.
- **Atlas** : les pièces prennent la rangée de l'ordonnance de la rue Royale (24 à 40,2 m), que ce lieu ne lit pas. Même mémoire.
- **Soleil** : à 30° de hauteur, des maisons de 22 m ombrent toute la rue. Celles de l'ouest ne portent que le quart de leur ombre (`ombre_fronts`) : **choix d'image, pas la réalité**. Sans lui, ni façade ni sol au soleil en bas.
- **Sol** : feuille de 640 texels en travers (37 cm par texel au lieu de 46) ; taches de soleil sous les couronnes, filet d'eau, usure, cadre et grille au pied des arbres. Usure et chaleur montent sur 12 m depuis la porte (`seuil`).
- **Branches** : assombries au-dessus de la fourche par les couleurs du modèle ; encore claires de près.
- **Aire** : première boîte à x 13,45, une quatrième à 14,1 (y 803 à 867, front de biais). Bannes rares : elles seules faisaient dépasser `camera-coupe`.
- **Mesuré** (`lieu.mjs`) : 50 935 triangles (85 %), 31 appels, textures 21,1 Mio (88 %), 1 398 812 octets (67 %). Vers l'église depuis (4,8, 657,3) : 135 appels, 305 046 triangles (296 089 avant).
- **Reste** : la rue vue de la place (`loin-tronchet-*`, paquet royale v18) garde les anciens faîtes, jusqu'à 1,4 m d'écart et plus : `t383-raccord` échoue tant que `royale` v19 n'est pas bâti. Essayé hors du dépôt : l'essai passe, royale à 91 % des octets et 98 % des triangles. Temps d'image non mesuré, rien sur iPhone.

## T389, la porte du boulevard (25 déc.)

Paquet v4. La rue s'arrête à y 960 ; au-delà, `loin-haussmann-*` et `porte-haussmann` (`haussmann.md`, T389). `fond_angle.py` est parti. Rue des Mathurins : l'angle de deux fronts se ferme jusqu'à 1 m d'écart et 60° d'ouverture, plus de ciel entre eux. Arbres triés par y : l'ordre de la réponse de la Ville changeait le paquet d'un jour à l'autre. 39 appels sur 40 : **plus de place pour un matériau de plus**.

## T402 (25 déc.)

Paquet v5 : la vue lointaine du boulevard suit ses pignons corrigés. Rien d'autre ne change.

## T442, la porte fermée et le retour (25 déc.)

Paquet v6.

- **Fente de ciel** à gauche de la grande tour : c'était la rue du Havre, que le boulevard montre lui-même en vue lointaine ; `au_loin` prend maintenant aussi ces vues-là, avec un fond sombre derrière ses boutiques (`voisin.fonds`).
- **Pan brun** à l'angle de l'est : la première travée du boulevard, à 13,8 m de l'axe, tombait sous la règle « rien avant la porte à moins de 14 m » ; 13,6 m.
- **Troncs carrés** : les arbres du boulevard à moins de 34 m de la porte sont de vraies copies du modèle de tronc, dans le même lot (aucun appel). Porte ouverte, le boulevard pose les mêmes au même endroit.
- **Chaussée en bandes floues** au retour, église pas encore chargée : `repli-sol` étirait 1 m de rue sur 207 m. Le morceau le plus uni et le mieux éclairé de la rue (5,5 m par 9 de pavé, 3,9 m par 7,7 de dalle) est posé à sa vraie taille, en miroir d'un pavé à l'autre ; avant y 600, au loin, un seul texel.
- Mesuré (`lieu.mjs`) : 39 appels sur 40, 50 306 triangles au pire (84 %), 1 459 296 octets (70 %).

## T451 (26 déc.)

Paquet v7 : fronts redessinés (`haussmann.md`, T451). Vue lointaine du boulevard à 32 pixels au lieu de 20 (`voisin.pixels`). `royale` v22 : même mobilier allégé (rebâti), et sa vue de la rue.
