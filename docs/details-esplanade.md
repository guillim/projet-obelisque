# `esplanade` : esplanade des Invalides (T784, 29 déc.)

Deuxième des trois lieux de la Concorde aux Invalides, derrière `bourbon`. Repère du lieu : origine à la tête sud du pont Alexandre III (jeu −379 ; −510), **u** vers le dôme, **v** vers l'est. Origine des cotes : **OSM** / **Ville** (relevé, `tools/lieux/esplanade`), **web**, **photo** (vue, non mesurée), **estime**.

## Sources vues

- Wikimedia Commons (regardées, non commitées) : « Pelouse @ Les Invalides @ Paris (34892260185).jpg » (G. Vellut, CC BY 2.0, 2017, dôme) ; « Pelouse-Invalides-pont-AlexandreIII(Paris).jpg » (Celette, CC BY-SA 3.0, 2011, pont) ; « Esplanade des Invalides, Succursale of Air France, Paris.jpg » (Britchi Mirela, CC BY-SA 3.0, 2011, aérogare) ; « Paris 75007 Avenue du Maréchal-Gallieni 01.jpg » (Freepenguin, CC BY-SA 3.0, 2012) ; « Paris 20140417 - Esplanade des Invalides 1.jpg » (G. Baviere, CC BY-SA 2.0, mail et pétanque) ; « 18 rue Fabert, Paris 7e.jpg » et « Rue Fabert, Paris 7e 1.jpg » (Polymagou, CC BY-SA 4.0, 2021) ; « P1200248 Paris VII rue Fabert rwk.jpg » (Mbzt, CC BY-SA 3.0, 2013).
- Pages : Wikipédia « Esplanade des Invalides » et « Pont Alexandre-III ». **Aucune photo de la rue de Constantine vue.**

## Dimensions

- Esplanade : 487 m sur 275 m (web) ; façade Fabert v −136, façade Constantine v +135 (OSM).
- Pelouses : six parterres (web), de chaque côté de l'axe, v ±15 à 65 ; bandes u 59–189, 210–317, 327–482 ; la suivante (504–644) est à `invalides` (OSM). Bordure de pierre basse et allée de gravier (photo).
- Avenue du Maréchal-Gallieni : |v| < 11 environ, chaussée et deux trottoirs, lampadaires en bordure (OSM, photo). Rue de l'Université à u ≈ 199, rue Saint-Dominique (en biais) à u ≈ 322, rue de Grenelle à u ≈ 494, quai u −10 à 0, rond-point du Bleuet u ≈ 472 (OSM). Douves des Invalides dès u ≈ 505.
- Mails de tilleuls argentés (web) : quinconces |v| 65–120 sur u 200–480, et v −185 à −135, 150 à 185 (OSM). Sol stabilisé clair, pétanque (photo). 1203 arbres OSM et 1061 Ville dans le relevé ; hauteur des troncs sous la couronne environ 3 m (photo, estime).
- Aérogare des Invalides : u 31–127, v 86–111, égout 12 m, plus une aile v 83–87 (7 m) (OSM, BD TOPO). Corps bas en pierre claire, hautes baies en plein cintre, pavillon à grand arc et horloge, balustrade (photo). Perrons et murets devant ; graffitis et enseigne de compagnie : à ne pas reproduire.
- « Ailes ouest » : u 48–76 (v −114 à −67) et u 92–107 (v −112 à −71) (OSM). Ce ne sont pas des ailes : terrasse plantée et dessus du commissariat, logé dans l'ancienne tranchée (photo, étape 3). Bloc du ministère : u 52–188, v 136–231, égout 11 m (OSM).
- Fabert : égouts 16 à 26 m ; Constantine : 13,5 à 21,5 m (BD TOPO). Fabert : haussmannien en pierre claire, balcons de fer noir, stores, persiennes gris clair, terrasses à jardinières (photo).
- Mobilier relevé : 208 lampadaires, 18 bancs, 2 bassins, 67 kiosques (ponctuels, non vérifiés). Lampadaires de fonte sombre à lanterne, environ 5 à 6 m (photo, estime).
- « Tranchée » : la tranchée de la gare (1897–1900) est couverte depuis 1937, entièrement depuis les années 1970 (web, Wikipédia « Gare des Invalides ») ; il reste un volume sous dalle entre Fabert et l'aérogare, desservi par deux descentes depuis la rue Fabert, u ≈ 86 et 117, pente 16 %, murets de béton clair, bouche sombre (DRIEAT, dossier F01122P0189, 2022). Largeurs, profondeur et hauteur des murets : estime.
- Bleuet : îlot ovale centré à u ≈ 472, environ 47 × 31 m, pelouse 37 × 21 m (OSM).

## Teintes (médianes de pixels, photo)

Pelouse au soleil `#627d1c` (plus sombre, 2011 : `#3f5e10`) ; pierre de l'aérogare `#c0b997` ; chaussée par temps gris `#676a5e`. Gravier beige clair, toits de zinc gris, ors du pont : estime.

## Dessiné à l'étape 1 (T785, paquet v2)

Dans le code, x = −v (positif vers l'ouest, côté Fabert). Tout est dans `tools/lieux/commun/esplanade.py` et le `style` de la fiche.

- **Sol** : six parterres et l'ovale du Bleuet, bordure de pierre de 27 cm ; allées de gravier, mails en terre stabilisée, parvis dallé, avenue en enrobé, rues traversantes. Sous les bâtiments et derrière les fronts la feuille est à plat : 127 Ko de moins avec un grain plus doux.
- **Volumes** : aérogare (corps 9,9 m, pavillons 11,1 m, garde-corps plein de 0,9 m), ses marches, ailes ouest et petit bâtiment voisin, ministère à comble, les deux descentes creusées, pavillon bas du quai recoupé à u = 2 (le quai de `bourbon` le recouvre jusqu'à u ≈ 1,5). `elaguer` (T442) retire les toits hauts : d'en haut, l'aérogare paraîtrait ouverte.
- **Axe** : plus de façade qui ferme les deux bouts (`sans_bout`). **Au sud**, le dôme doré du lointain est centré et lisible depuis l'avenue, net depuis le Bleuet, entre les deux pavillons d'entrée en volumes de 5 m. **Au nord**, on ne voit qu'une masse basse et pâle : ni l'arche ni les pylônes du pont Alexandre III (B1185).
- **Triangles** (feuille de route des coupes) : au départ, mobilier 48 % et arbres 40 %. Lampadaires et bancs retirés jusqu'à l'étape 4, barrières à travées larges d'une seule face, un arbre par 6,9 m au plus.
- **Limites** : deux rampes de service de parking (Constantine u 351–389, Fabert u 365–408) et les murets de bord de dalle (|v| ≈ 45, u 50–145) ne sont pas dessinés ; à la sortie, sol plat et bande pâle au-delà de la barrière (`invalides`) ; à la porte, les couronnes des arbres de `bourbon` pendent très bas.
- Essai : `client/test/t785-volumes.test.mjs` (6, dont 5 rougissent sur le paquet v1).

## Façades (T785, étape 2, paquet v3)

`tools/lieux/commun/facade_aerogare.py` (aérogare, pavillon, ministère) et `esplanade.py` ; rues : `maisons.py`, clés de style de la fiche.

- **Photos vues de l'aérogare** : page « The hidden history of the Gare des Invalides » (bonjourparis.com) : carte postale des années 1900 (de biais, nord-ouest), vue de biais de Pat Hallam, vue de face de 2013 en basse définition. Onze arcades entre deux portails, une travée de plus à chaque bout, horloge, balustrade, aucune marquise. Hauteurs ramenées au garde-corps de l'étape 1 (10,8 m ; la photo ferait plutôt 9,9 m). La grille et la pelouse devant la façade attendent l'étape 4. Deux images d'un PDF public (DRIEAT) avaient l'air de captures d'un service de vues de rue : écartées, rien n'en vient.
- **Aérogare** : arcades en creux de 0,42 m, archivolte, clé, refends, balustrade à jour, portails à pilastres et arc plein, horloge. Ni enseigne ni graffiti. La face arrière, sur une rue où l'on n'entre pas, est à plat.
- **Pavillon du quai** : travées à pilastres, fenêtres en creux de 0,36 m, corniche, garde-corps à dés. **À l'estime**, aucune photo.
- **Ministère** : pas d'arcade de ce côté. La longue façade à arcades vue en ouvrant `esplanade` seule est le décor de la place, qui disparaît quand `bourbon` est ouvert. Deux rangs de fenêtres, bandeau, corniche ; percées au sud de u = 130, là où l'on longe le mur, à plat plus loin. **À l'estime** : « arcades et colonnes » du relevé ne sont pas recoupées, il reste « à faire » dans `notables.json`.
- **Fabert et Constantine** : rez-de-chaussée à refends, soubassement, fenêtres en creux de 0,36 m et portes cochères de 0,42 m, encadrements en relief de trois dessins ; `voisines_distinctes: "fronts"`. **À l'estime**, aucune photo d'un numéro.
- **Barrières** : l'aire va jusqu'aux façades (côté Fabert, une boîte de plus jusqu'à x = 135,6 entre u 130,6 et 264, là où les fronts reculent) ; les barrières qui les longeaient sont parties. Les autres sont dessinées par `fermer_rue` : travées de 8 m, poteaux et deux lisses, une seule face.
- **Reliefs fins** : six maillages `esplanade-fin-*` (`portee` 80 m) portent encadrements, appuis, soubassements, joints de refend, menuiseries et modillons ; murs, creux, balustrade, horloge et portails restent toujours dessinés. Aérogare coupée à u = 46, rues à u = 265 : d'un seul tenant, la boîte d'une rue, droite dans le repère du jeu, atteindrait l'autre rue. Entre 64 et 80 m le relief s'aplatit vers le sol (`partPortee`) : les éventails blancs de l'aérogare glissaient sur les vitres, corrigé à l'étape 3.
- **Budget** (`lieu.mjs`, au pire) : 41 995 triangles, 28 appels, 1 711 280 octets, 17,6 Mio de textures. Étapes 3 et 4 : la place prise se rend d'abord dans les arbres (42 % du pire cas), les pires points sont près de Constantine (u ≈ 175) et de Fabert (u ≈ 260).
- **Payé par** : appuis de fenêtre absents des murs à plus de 28 m de l'aire, volets sur deux étages, souches sans dos (`leger`), étages à plat (`perces: 0`).
- **Limites** : vu de `bourbon`, son mur de bord x = −299,7 barre encore l'esplanade (T788).
- Essai : `client/test/t785-facades.test.mjs` (3, tous rouges sur le paquet v2).

## Édifices notables (T785, étape 3, paquet v4)

`tools/lieux/commun/notables_esplanade.py`, une fonction par édifice ; `esplanade.py` les place (`EDIFICES`, `HOTELS`).

- **Photos vues** : Panoramax (IGN, Licence Ouverte 2.0), rues Fabert et de Constantine, 2024–2025, regardées et non copiées. Histoire de l'hôtel autrichien : sortiraparis.com. Égouts : BD TOPO, sauf l'Autriche (corniche à 12,1 m d'après la photo, 16,0 au relevé). **Toutes les autres hauteurs, largeurs de baie et profondeurs sont à l'estime.**
- **Autriche** : hôtel isolé, cinq travées, chaînes d'angle, baies basses grillées en arc surbaissé, persiennes closes à balustres, modillons, lucarnes de pierre ; mur de jardin au sud, cour à grille au nord. Les flancs et le fond de la cour sont à l'estime, sans relief.
- **Finlande** : immeuble de 1961, architecte Jean Ginsberg (mort en 1983), donc peut-être protégé : **volume blanc et trame régulière génériques, aucun détail repris**. À garder ainsi.
- **Commissariat** : de la rue, un bandeau blanc à son nom, un garde-corps et une guérite ronde. L'aile voisine est une **terrasse plantée**. Leurs boîtes d'arrêt font 3 m de haut au lieu de 8.
- **Centre canadien** (quitté en 2018 : ni drapeau ni nom), **Haut-commissariat**, **Cour de justice** : portes, grilles, volets, balcon et drapeaux d'après les photos.
- **Aérogare** : bout sud à cinq arcades et menuiserie complète, bout nord allégé, petits corps accolés dessinés ; éventails des baies dans le maillage toujours dessiné, ils ne glissent plus entre 64 et 80 m. Sur la photo une des arcades du sud est une baie droite : non dessinée.
- **Postes du sud** : murs à corniche et toit en croupe, à l'estime. **Rue latérale de Constantine** : le pan brun était le volume nu entre l'arrêt des façades (x = −164,5) et l'écran du fond (−169,7) ; deux fronts à fenêtres le couvrent.
- **Arbres** : le dessus de la nappe basse part partout, la carte du coeur dès deux voisins à moins de 10,5 m, une charpentière dès quatre (`alleger_houppiers`) : 13 380 triangles, puis 10 128, haies de la terrasse et du jardin comprises.
- **Budget** (`lieu.mjs`, au pire) : 45 306 triangles, 30 appels, 1 749 284 octets, 17,6 Mio de textures. **Il reste 1 694 triangles et 1 appel à l'étape 4** sous les plafonds de T785 (47 000 et 31) : à reprendre dans les reliefs de Fabert (3 418 triangles au nord) ou `murs-dos` (3 649).
- **Limites** : pierre unie des hôtels, moins fouillée de près que les façades peintes voisines ; ministère et pont Alexandre III toujours « à faire ».
- **Fente claire** entre deux immeubles, de (−262 ; −450) vers le sud : elle n'est pas d'ici. Vérifié dans la scène : les deux bords sont `bourbon-murs-dos`, et derrière on voit le panorama ; trou vers x −263 à −261, y ≈ −505, visible tant qu'`esplanade` est fermé. Bouché dans `bourbon` v7 (B1199, T788).
- Essai : `client/test/t785-notables.test.mjs` (7, tous rouges sur le paquet v3).

## Dessiné à l'étape 4 (T785, paquet v5)

`tools/lieux/commun/esplanade_decor.py` (`mails`, `meubler`, `petanque`), appelé par `esplanade.py`. Aucun code commun modifié, aucun programme de shader nouveau.

- **Mails** : 842 tilleuls dessinés, contre un arbre par 6,9 m au plus avant ; au pas du relevé (5,25 m) dans les deux sens. Une voûte continue, pas des couronnes : par arbre, un dessous sombre et quatre cartes, au coeur si le voisin la prolonge, en rive et au soleil sinon. Cime tenue entre 9,4 et 11,6 m, à l'estime. Aucune feuille de tilleul sous 4,4 m ; un ailante du mail descend à 4,06 m.
- **Troncs** : modèle `tilleul` (trois charpentières), `tilleul-loin` (fût à trois pans) au-delà de 20 m, rien au-delà de 260 m ; matière `bois-arbre` de la place. Les charpentières disparaissent donc à 20 m (marge du moteur) : l'étendre à 28 m coûterait plus que la place qui reste.
- **Ombre peinte** des mails renforcée (`style.ombrage` 0,78) : terre à l'ombre, percée de taches de soleil.
- **Mobilier** : 129 candélabres aux points du relevé (les deux files de l'avenue se répondent), 33 bancs (un tous les quatre arbres au rang de la pelouse, tournés vers elle, deux par terrain de pétanque), devant libre sur 1,5 m, 8 corbeilles, 2 potelets, 52 bornes aux bouts des mails, arceaux et 16 vélos. Bancs et bornes à l'estime.
- **Pétanque** : trois terrains dans les clairières (Fabert u 244 et 380, Constantine u 237), cinq personnes debout, rond, boules et cochonnet. **Personne ne lance** : le moteur n'a pas ce geste.
- **Voitures garées : aucune.** Dans une zone `pietons`, le moteur n'en pose pas ; changer le catalogue est une décision de raccord (T788).
- **Triangles repris** : `murs-dos` n'est pas caché, c'est le front visible de la rue Fabert, celui qui tourne le dos au soleil ; seuls 80 de ses 3 649 triangles ne font face à aucun oeil. À la place, `caches.txt` (`caches.py`) retire les 1 825 triangles jamais vus de 60 196 yeux. À refaire si les volumes changent.
- **Budget** (`lieu.mjs`, au pire) : 52 992 triangles sur 53 000, 32 appels sur 32, 1 836 984 octets, 17,6 Mio de textures. **Plus rien à prendre** sans rendre ; les 2 400 triangles et 5 appels du raccord d'`invalides` restent sous les plafonds de zone.
- **Limites** : pelouses et bords inchangés, faute de marge ; ombre du joueur nette sous la voûte ; grille devant l'aérogare non dessinée. La rue latérale de Constantine se voit mais ne se parcourt pas : l'aire s'arrête à sa barrière (x = −134,2).
- Essai : `client/test/t785-decor.test.mjs` (5, tous rouges sur le paquet v4).

## Devantures ordinaires (T785, étape 5, paquet v6)

`tools/lieux/commun/boutiques_esplanade.py` (`LISTE`, `numeros/` branché), `kiosque` dans `esplanade_decor.py`. Aucun code commun modifié, aucun programme de shader nouveau.

- **Posées** : Le Nusa (36, rue Fabert ; 9 m, piles de pierre, menuiseries brun foncé, longue banne rouge) ; la sandwicherie (**40 bis, rue Fabert**, trouvée par `qui_est_la.py` ; 3,4 m, bois gris, cadres noirs, banne rouge) ; le kiosque de bois brun (6 × 2,5 m, comptoir et banne vers la rue de Grenelle, solide). Largeurs et orientation du kiosque à l'estime, d'après Panoramax. **Aucun nom peint.** Divellec (18) reste un mur.
- **Portée** : décor des vitrines, verre et relief (versé dans `fin-fabert`) jusqu'à 80 m ; au-delà, des bandes de teinte ferment le trou, 1 m derrière la façade. Une façade de `numeros/` ne creuse donc pas plus de 0,95 m.
- **Feuille** : 512 texels de large (1024 ailleurs) ; plaque de 500 texels au plus, le constructeur s'arrête sinon. Elle fait 256 de haut, presque vide ; chaque 256 de plus coûte 0,67 Mio.
- **Dessiner un numéro** : un fichier `numeros/fabert_036.py` avec `LIEU = 'esplanade'`, `FACADES = {'nusa': …}`, `LOIN`, `images()` ; puis `python3 tools/lieux/commun/boutiques_esplanade.py` et `python3 tools/lieux/lieu.py esplanade`. Clef du 40 bis : `sandwicherie`. Le kiosque n'est pas un numéro.
- **Budget** (`lieu.mjs`, au pire) : 53 262 triangles sur 54 400, 32 appels sur 33, 1 860 936 octets sur 1 900 000, 18,6 Mio de textures sur 20. Reste pour les deux numéros : 1 138 triangles, 1 appel, 39 064 octets, 1,4 Mio.
- Essai : `client/test/t785-devantures.test.mjs` (7, tous rouges sur le paquet v5).

## Le Nusa et la Sandwicherie à leur numéro (T785, B1270, B1271, paquet v7)

- `numeros/fabert_036.py` et `fabert_040bis.py`, reconnus par le témoin, enseignes masquées, puis retouchés : larges baies à petits carreaux, porte à panneaux bruns, deux grandes cartes, « BISTRONOMIE » et « INDONÉSIENNE » une fois chacun ; au 40 bis, banne bordeaux, cartes basses, lanternes à volute, la droite plus basse.
- Plus de pièce derrière les glaces de ces deux boutiques : un fond sombre à reflets peints, comme sur les photos (les autres commerces du jeu ne changent pas). Bannes à 0,65 et 0,6 m.
- **Budget** (`lieu.mjs`, au pire) : 53 280 triangles sur 54 400, 32 appels sur 33, 1 897 136 octets sur 1 930 000, 19,2 Mio de textures sur 20.
- **À confirmer** : Le Nusa a peut-être été remplacé fin 2025 (les photos sont de septembre 2024) ; l’emplacement du 40 bis est incertain.

## Raccord (T788)

- Porte vers `bourbon` (bout du quai de `bourbon` v3) : (−264,7 ; −451,3), normale (−0,885 ; −0,466). Sortie vers `invalides` (T786) : (−196 ; −975,2), normale (0,365 ; −0,931), soit u ≈ 500. Depuis l'étape 2 l'aire va jusqu'à u = 499,6 par un passage de 13,6 m de large, rien de fixe en travers sur 6 m : le maillage `porte-invalides`, sans solide, est la barrière que le jeu lève et couche à la porte d'un enfant. T715 et la règle « porte dans l'aire du parent » (`lieu/chaine.mjs`) passent tous les deux.
- Il faudra rebâtir `bourbon` avec la porte de l'enfant. Son pan `murs-dos` à x = −299,7 (y −520 à −338) traverse le passage : `remplace` masque tout `zone-bourbon-bourbon-murs-dos` (effet à l'écran non vérifié) ; n'ôter plutôt que ce pan.
- `ZONES_PROTO` à 16 et serveur à redéployer à la main. Porte à 3049 m pour une borne à 3500 m.
- `--raccord bourbon` (v3) : POSSIBLE ; marges du parent 47 727 tri / 4 000, 21 appels / 6, 1 194 236 octets / 62 000 ; enfant à garder 2 400 tri et 5 appels ; atlas identique.

## Commerces, œuvres

`docs/lieux/commerces.md` et `tools/lieux/esplanade/notables.json`. Peut-être protégés (auteur non établi) : buste du général Gouraud, stèle Taine (tous deux hors de l'aire).

## Backlog

- B1181 : T784 : le brouillon genre `rue` ne rend pas solide un bâtiment compris dans l'aire (contourné dans `tools/lieux/commun/esplanade.py`, `arbres_releve`) : le faire dans `brouillon.py`.
- B1185 : T785 : d'`esplanade`, le pont Alexandre III ne se lit pas : le dessiner au lointain ou au raccord.
