# OpenCities dans le relevé d'un lieu neuf (T633)

Décision du propriétaire (27 déc.) : brancher sur l'outil de brouillon les hauteurs d'immeubles et la liste des commerces de la carte 3D de Paris d'OpenCities (opencities.dev, dépôt `william-wei-zhu/opencities`). **On ne reprend ni leur ville, ni leurs façades, ni leurs modèles** : deux tableaux de nombres, lus par `tools/map/opencities.py`.

## Ce qui est pris
- **Hauteur d'égout par immeuble** (`scene.json`, `buildings` et `parts`). Elle vient chez eux de la BD TOPO de l'IGN (hauteur à la gouttière). Cotes en demi-mètres depuis (48,8635 ; 2,3225), 111 320 m par degré. Une section à toit porte une montée de comble qu'ils estiment : égout = (haut - montée) / 2. Seules les sections qui partent du sol comptent.
- **Commerces** (`street.json`, `shops`) : nom, métier, position, parfois adresse et date. Ce sont les mêmes objets OpenStreetMap que notre relevé, que `releves.py` garde sans nom.
- Version figée par `COMMIT` dans `opencities.py` : un lieu se rebâtit à l'identique tant que la ligne ne bouge pas. Les fichiers (15 Mo) vont dans `tools/map/data/opencities/`, hors de Git, une fois pour tous les lieux.

## Comment ça entre dans un lieu
- `paquet.releve.opencities: true` dans la fiche. `lieu.py --nouveau` l'écrit ; **aucun lieu existant ne l'a**, donc leurs relevés, paquets et versions ne bougent pas (vérifié : `augustin` retéléchargé et rebâti avec l'outil modifié rend `augustin-v9.txt` à l'octet près).
- `releves.py` joint alors chaque bâtiment du relevé à sa section : par identifiant OpenStreetMap (`w…`, `r…`), sinon par position (la plus grande section dont le milieu tombe dans son contour). Il écrit `egout` (mètres) sur le bâtiment et les comptes dans `opencities` (`par_id`, `par_position`, `sans`, `refuses`, `ecart_median_m`, `commerces`).
- **Règle de bon sens** (`plausible`) : un égout sous 3 m ou au-dessus de 50 m, ou sous 7 m pour plus de 1 000 m² au sol (une halle de gare y est donnée à 4 m), n'est pas cru. Sur tout Paris : 356 sections hors bornes et 169 grandes trop basses, sur 46 546.
- `Brouillon.etages` lit `egout` avant l'étiquette `building:levels`, la hauteur du relevé, les volumes de la Ville et `style.hauteur`, qui restent le repli. `style.etages` (à la main) l'emporte toujours.
- **Les commerces** sortent dans `tools/map/data/<lieu>-commerces.md`, au format du tableau d'`enseignes.md` (position, adresse, métier, nom réel, colonnes vides pour le nom du jeu, les teintes, l'enseigne, la vitrine). C'est un point de départ à recouper (photos de moins de deux ans, site du commerce), puis à porter dans `docs/details-<lieu>.md`. Les vrais noms ne vont nulle part ailleurs : ni relevé JSON, ni fiche, ni code, ni paquet.

## Crédit et licence
**Crédit dans `README.md` seulement** (propriétaire, 27 déc. : « pas de crédit ailleurs que le readme »), pour OpenCities comme pour l'IGN. À savoir : leur guide (`ATTRIBUTION.md`) demande aussi, pour un jeu, un crédit facile à trouver dans le jeu ; point signalé au propriétaire. Le crédit OpenStreetMap de la carte, lui, reste (`CLAUDE.md` §3). Données OpenCities : ODbL ; BD TOPO : Licence Ouverte 2.0. Les fichiers téléchargés ne sont ni versionnés ni livrés.

## Essai : place Vendôme (27 déc., hors de Git)
`LIEUX_RACINE=<dossier> python3 tools/lieux/lieu.py vendome --nouveau --style rue --cadre=340,570,240,570 --porte=422,242,0.137,0.991 --releve` : premier jet seul, 44 s de construction, paquet de 910 800 octets (913 420 sans les hauteurs). Rien n'est versionné : un premier jet brut à 80 % du budget de textures ajouterait un paquet au dépôt et un lieu à tous les essais du catalogue pour une place qui n'a pas encore sa tâche.

| Mesure | Valeur |
|---|---|
| Bâtiments du relevé joints | 75 sur 76 par identifiant, 0 par position, 1 sans section, 0 refusé |
| Écart médian des milieux de contours joints | 1,5 m |
| Étages sans OpenCities | 42 par `building:levels`, 33 par les volumes de la Ville ou le style |
| Immeubles dont le nombre d'étages change | 58 sur 75 (+1 : 18 ; +2 : 21 ; +3 à +5 : 10 ; -1 ou -2 : 9) |
| Corniche dessinée, déplacement | 4,46 m en moyenne, médiane 3,1 m, 15,5 m au plus |
| Corniche dessinée contre égout mesuré | 4,43 m d'écart moyen avant (16,7 au plus), 0,78 m après (1,6 au plus), avant le plafond de 7 étages |
| Commerces préremplis | 75 (relevé OpenStreetMap seul : 67 boutiques et 7 cafés, sans nom) ; 15 avec adresse, 7 avec date |

## Limites
- **Accord, pas exactitude** : leurs hauteurs et notre tableau du boulevard Haussmann viennent de la même BD TOPO. Aucune hauteur n'a été recoupée par une autre mesure.
- **La façade reste faite d'étages de 3,1 m** sur un rez-de-chaussée de 4,3 m : la corniche tombe à 1,6 m près de l'égout, et le nombre d'étages dessiné n'est pas le vrai (place Vendôme : six rangs de fenêtres pour une ordonnance qui en a moins, plus hauts). Plafond de 7 étages (3 immeubles de 27 m). B929.
- Une section sans toit dont ils ont réduit la montée garde 0,4 fois cette montée dans son haut : égout surestimé d'autant, non mesuré.
- Forme et couleur des toits, matériaux : non repris. Monuments (la colonne), ordonnances, enseignes, teintes : toujours à la main.
- Paris seulement, dans les 3,3 km autour de leur centre.

Essai : `client/test/t633-opencities.test.mjs` (extrait inventé : demi-mètres, montée retirée, jointure, repli, refus, tableau, crédit).
