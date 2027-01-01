# Lieu `bourbon`

Pont de la Concorde, palais Bourbon, quai d'Orsay : dessiné en quatre étapes (T783, 29 déc.), ouvert à pied depuis la place (T788, niveau 16). Relevé, mesures, limites et backlog : `docs/details-bourbon.md`.

## Dessiné à l'étape 1 (T783, 29 déc.)

Tout est dans `tools/lieux/commun/bourbon.py` ; l'aire est écrite à la main dans la fiche (11 boîtes, au ras des parapets et des grilles).

- **Pont** : tablier à 0, demi-largeur 19, chaussée 21 m (web), trottoirs de 7,85 m jusqu'au parapet. Cinq arches de 25, 28, 31, 28, 25 m, quatre piles, un dé par pile. Parapet de 1,1 m (ajouré à l'étape 2).
- **Hauteurs resserrées** : l'eau de la place est à −2,6 m (environ 6 m en vrai). Naissance des arches à −2,35, clef à −0,55, port à −1,9. Les arches sont donc plus plates qu'en vrai.
- **Seine** : celle de la place, plus une nappe de même matière au sud-ouest, où la vraie rive s'écarte. `pont-loin` caché retire aussi le coin de sol lointain qui la couvrait (`decor.md`, « The far south in named pieces »).
- **Palais et hôtels** : volumes, toits, perron de 30 marches, douze fûts lisses, entablement et fronton nus, en pierre lisse (`vcFlatP`) ; pont, quais et grilles en pierre appareillée (`t111-quai`).
- **Socles** des quatre statues assises entre les grilles, aux places OSM.
- **Photos** : aucune nouvelle vue. Commons a répondu 429 à chaque essai du 29 déc. ; les cotes « estime » restent donc des estimations.

## Dessiné à l'étape 2 : les façades (T783, 29 déc.)

Fichiers : `commun/bourbon_facades.py` (les ordonnances), `commun/bourbon_atlas.py` (feuille peinte 512 × 640, son masque, feuille des fers), `commun/bourbon.py` (où elles se posent). Essai : `client/test/t783-facades.test.mjs`.

Photos regardées, aucune copiée ni commitée (Commons : 429 à chaque essai) :

- **Ministère** : diplomatie.gouv.fr (façade nord), paris-promeneurs.com (deux). Treize travées entre deux pavillons ; colonnes doriques puis ioniques, marbre rouge sombre et médaillons blancs ; porte cintrée, balcon et niches aux pavillons ; corniche à modillons, balustrade ; grille à pointes dorées.
- **Hôtel de Lassay** : plaquette de l'Assemblée nationale (PDF, pages 2, 11, 12). Refends et baies cintrées en bas, fenêtres droites entre pilastres, balustrade à vases, ardoise, lucarnes cintrées, souches de brique.
- **Palais, cour, pont, quais, immeubles** : Flickr, numéros dans `notables.json` ; immeubles de l'est : 7526494078, 52079518008, 52076722987.

Décisions :

- **Creux vrais** : 0,38 m aux hôtels et au palais, 0,36 aux immeubles (`style.creux_baies`, 0,27 sans la clé). À plat, faute de pouvoir s'en approcher : l'étage de Lassay (50 m au moins derrière la grille) et les fronts sur cour.
- **Ombre et soleil** : les fronts au nord et à l'est lisent la feuille peinte (`z-monument-fronts`, dérivée de `t38-vitres`), les murs au soleil restent en couleurs de sommet, baies percées. Aucun programme nouveau.
- **Balustres et barreaux** : deux feuilles découpées par panneau (`z-grille-bourbon`), balustres entre les dés du pont et par endroits sur les quais.
- **Pas de boutique** : `rdc_sobre: "retours"`, `voisines_distinctes: "fronts"`. `allege_hors_plein` garde leur relief aux fronts des boîtes `relief_plein` malgré `allege`.
- **Triangles jamais vus ôtés** (`tools/lieux/bourbon/caches.txt`, 4 284 sur 23 579). Les yeux du relevé sont ceux de la seule aire de `bourbon` : **refaire `python3 tools/lieux/commun/caches.py bourbon` puis `lieu.py bourbon` à toute retouche de forme** (yeux d'`esplanade` compris depuis T789), sinon des trous se verront.

Mesuré : 1 093 708 octets, 21 859 triangles au pire, 21 appels, textures 17,9 Mio.

Limites : ni les marches ni les deux sphinx de Lassay ; sa grille est dessinée sans photo ; niches du ministère peintes, pas sculptées ; bas-reliefs des murs pleins évoqués, pas copiés ; iPhone et temps d'image non vérifiés.

## Dessiné à l'étape 3 : le portique et ses sculptures (T783, 29 déc.)

Fichiers : `commun/bourbon_portique.py` (géométrie), `commun/bourbon_sculpture.py` (feuille peinte 512 × 512), `commun/figures_bourbon.py` (les six statues, modelées puis rangées dans `commun/figures/bourbon-*.json` ; données MPFB2 dans `MPFB_DATA`). Essai : `client/test/t783-portique.test.mjs`.

Vu : French Moments (cinq photos, dont deux du fronton nord) ; site de l'Assemblée, « Le Palais Bourbon, un palais pour la démocratie » (PDF, colonnade de jour, en contre-plongée et de nuit) et maquette de la façade nord (dessin au trait). **Pas vu de près** : les quatre statues assises, Thémis, Athéna, les deux bas-reliefs. Leur dessin vient des textes et reste à l'estime.

- **Colonnes** : fût de 1,49 à 1,29 m, galbé, douze pans ; cannelures peintes ; chapiteau en deux étages évasé vers les angles du tailloir. L'entraxe suit le relevé.
- **Entablement et fronton** : architrave 18,1 m, frise 19 à 19,9, corniche à 20,6 en saillie de 0,75, faîte à 27,4. Le relief est peint, façade à l'ombre toute la journée ; corniches et modillons sont en volume. Table aux lettres dorées au milieu, large de trois modules (10,35 m).
- **Fond** : mur 4 m derrière les colonnes, cinq portes, grecque, onze caissons au plafond.
- **Bas-reliefs** : 7,4 × 2,9 m ; à l'ouest Prométhée, à l'est l'Instruction publique (côtés déduits du texte).
- **Statues** : un seul modèle pour les six (`z-statue`), léger au-delà de 62 m du point (0,7 ; −384), donc à plus de 25 m de la plus proche. Modèle réduit au quart et agrandi par sa pose : le bois de la place, dont le matériau dérive, plie ce qui dépasse 3 m. Modelé peint dans les sommets ; visages sans traits.
- **Œuvres protégées** : pavés nus à la place d'Albert Ier, de Briand, de « Promesse de Bonheur » et de « La sphère ». Les deux dernières, dans les cours, sont retirées par `caches.py` : invisibles d'où l'on marche.
- **Drapeaux** : faîte, et cinq mâts à l'est, tricolore et bleu uni en alternance (estime ; pas d'étoiles).
- Aucun programme de shader nouveau. Limites : pas de personnages en relief au fronton, angles du fronton peu remplis ; drapeaux immobiles ; iPhone et temps d'image non vérifiés.

## Dessiné à l'étape 4 : arbres, mobilier, bateaux (T783, 29 déc.)

Fichier : `commun/bourbon_decor.py`. Essai : `client/test/t783-decor.test.mjs`.

- **Arbres** : 96 au lieu de 48 (la fonction commune en ôtait un sur deux au-delà de 90), chacun à la hauteur du relevé de la Ville. Couronne en coque de 10 à 14 touffes tournées vers le dehors, autour de trois cartes sombres : pleine vue d'en dessous.
- **Bas des couronnes** : 4,3 m au moins ; 6,98 m au moins à moins de 40 m de la porte ouest (6,36 avant). Les fourches y paraissent nues : c'est le prix du dégagement.
- **Porte ouest** : aucun mobilier ni tronc à moins de 7 m de l'axe, de 1,5 à 28 m avant la porte ; bacs de pierre bas et fleuris des deux côtés. Au-delà, seuls les trois arbres que `esplanade` connaît.
- **Mobilier** : 23 réverbères (`vcFlat-efface` : ils s'effacent devant la caméra), 14 bancs tournés vers le fleuve, 5 corbeilles, 13 bornes devant le perron. Emplacements à l'estime.
- **Seine** : trois péniches sans nom, à quai, avec passerelle et ducs-d'Albe ; vues du quai et du pont.
- **Voitures garées** : aucune ; vie en `pietons`, donc aucune sortie à prévoir.
- **Mesuré** (`lieu.mjs`), avant puis après : 1 276 804 puis 1 354 108 octets ; 29 550 puis 35 638 triangles au pire ; 24 puis 26 appels ; textures 19,3 Mio, inchangées. Aucun programme de shader nouveau.
- **Limites** : statues lourdes de près, visages sans traits, draperies raides ; angles du fronton toujours peu remplis (marge de triangles gardée pour le raccord) ; peu de passants entre le pont et le quai (8 sur 150 dans ce cinquième).

## Raccord 1 avec la place (T788, 29 déc.)

- **Ouvert** : `horsJeu` retiré, `proto` 16 (`ZONES_PROTO` 16) ; porte nord (0 ; −170,3), à pied. `esplanade` puis `invalides`, fermés alors, sont ouverts depuis T789 (niveaux 17 et 19).
- **Vieux serveur** (niveau 15) : barrière en place, rien n'est demandé. À redéployer à la main.
- **Circulation** : demi-tour au milieu du pont, porte ouverte (B1175 close, `docs/domaines/voitures.md`).
- **Vues** (sans passants proches ni photos) : au plus 114 appels et 281 570 triangles, au retour vers la porte. Marge restante pour `esplanade` (paquet v7) : 24 360 triangles et 14 appels.
- **Fente du bout ouest bouchée** (B1199, paquet v7, 2 triangles et 60 octets de plus) : un décroché de 1,35 m d'un immeuble, à (−262 ; −505), trop court pour recevoir un front, laissait voir le ciel. Un mur nu de trois étages le ferme (`bourbon.py`). Écarté : `style.fonds`, dont le toit dépassait en pointe.
- **Traversées** (2e brief, `client/test/t788-traversee.test.mjs`) : aller et retour à pied simulé (trottoirs, deux bouts du quai) sans accroc ; promeneurs du lieu hors des solides ; flanc d'une voiture en demi-tour : on bute, 5 cm de recouvrement au plus ; rechargement au milieu du pont : la place attend le lieu.
- **Porte à pied** (paquet v8, puis v9) : une voiture butait sur le bord de la place, sans rien de dessiné. 18 bornes d'un parapet à l'autre (y = −170,8), un corps passe entre deux, la moto de course bute dessus (B1247). Deux-roues de ville : entrent, par règle. Les « Vues » ci-dessus sont celles du v7.
- **Trottoirs ouverts** (B1246, v9) : porte ouverte, les clôtures de la place glissent hors du pont en 4 s ; on passe sur les 38 m de large. Paquet v9 : 1 358 100 octets, 36 028 triangles au pire, 27 appels.
- `esplanade` puis `invalides` ouverts en T789 (`docs/lieux/esplanade.md`, `invalides.md`) ; paquet v14 (v15 : T1060, `docs/lieux/esplanade.md`). Non vérifié : rendu, deux joueurs, iPhone.
- **`--raccord` refuse la place comme parent** (« parent inconnu ») : raccord vérifié à l'image seulement.
- **Bout ouest** : un rang de bacs de pierre à buis taillé, haut de 1,50 m ; ouvert à la porte d'`esplanade` en T789 (`docs/details-esplanade.md`).
- **Corrections de relecture** (paquet v10, `client/test/t788-corr.test.mjs`) : 1 362 504 octets, 36 613 triangles au pire, 27 appels (v9 : 1 358 100, 36 028, 27).
  - Grilles et socles du quai portent le solide `zone-terrasse`, comme les murs du jardin : dos à la grille, la caméra reste du côté du joueur ; collée contre elle, elle monte et regarde vers le bas. Aucun autre lieu ne change. Le point (−0,1 ; −380) est dans la grille : on ne l'atteint pas en marchant, l'image y garde les barreaux.
  - Bassin de l'hôtel de Lassay : place et rayon (4,2 m) du relevé ; margelle à 0,58 m, eau à 0,40 m et jet de 3,5 m **à l'estime**, aucune photo trouvée. Eau sur le matériau de la Seine, jet immobile en pierre blanche : aucun appel de plus.
- **Raccord à l'ouverture (B1240, fait)** : porte fermée, le lointain a le palais, le quai en biais et les platanes à leur vraie place et au même ton ; restent un saut de détail et, à l'est, des immeubles plus bruns. Le sol « plus sombre » est l'ombre des nuages, qui dérive : à la même heure, il est identique.
- **Voisins** (3e brief) : `lieu.mjs` OK sur `royale`, `tuileries`, `champs`, `quai`, `rivoli` et `bourbon` ; nom « Pont de la Concorde » et « Quai d'Orsay » sur la carte (les noms de lieux ne se traduisent pas) ; crédits ajoutés à `README.md`.

## T1342 : la saleté des façades (1er janv. 2027), paquet v16
`"salete": true`, même dosage et même image d'atlas que le boulevard (`docs/lieux/haussmann.md`, T1270). Salies : les maisons à l'est du palais (x ≥ 76 m), et quelques murs derrière lui (x < 75 m, environ 790 m²), hors de la zone où l'on marche. Le palais, le pont, les statues et les grilles n'ont pas bougé.

| | v15 propre | v16 sale |
|---|---|---|
| Fichier (octets) | 1 547 964 | 1 562 868 (+14 904) |
| Triangles, maillages, modèles | 40 040, 36, 7 | pareil |
| Textures, matériaux | 22, 20 | pareil |
| Programmes, appels (6 vues) | 133, 36 à 49 | pareil |

- Mobilier, feux, arbres : ceux de v15 (le rebâti propre est identique à l'octet).
- `esplanade` reste propre, pas rebâti : les 47 sommets de saillie qu'il copie d'ici restent clairs chez lui.
- À regarder : angle du quai vu de (45 ; -362) ; premier étage au soleil, rue de (66 ; -425), coulures sous les appuis ; palais vu du pont, inchangé.
- Temps d'image non mesuré, décision du propriétaire (1er janv.). Non vérifié : iPhone, nuit.
