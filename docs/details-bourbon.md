# `bourbon` : pont de la Concorde, palais Bourbon, quai d'Orsay (T781, 29 déc.)

Premier des trois lieux de la Concorde aux Invalides. Relevé, limites et backlog ; histoire du dessin et du raccord : `docs/lieux/bourbon.md`. Repère du jeu (x est, y vers la rue Royale), mètres. Origine des cotes : **OSM** (relevé, `tools/lieux/bourbon`), **jeu** (déjà dessiné), **web** (page citée), **photo** (vu, à l'œil), **estime** (sans mesure).

## Sources vues

- Photos (Wikimedia Commons, regardées, non commitées) : « Pont de la Concorde Palais Bourbon Paris.jpg » (CC0, 2012) ; « Pont de la Concorde and Palais Bourbon, 17 August 2013.jpg » (CC BY 2.0). Photos au sol, hôtels et sculptures : `docs/lieux/bourbon.md`, étapes 2 et 3. Pas vues de près : statues assises, Thémis, Athéna, bas-reliefs.
- Pages : Wikipédia « Pont de la Concorde (Paris) » et « Palais Bourbon » ; résumé de recherche citant Structurae (travées).

## Le pont

- Longueur 153 m, largeur 34 à 35 m, chaussée 21 m, deux trottoirs de 7 m (web). Dans le jeu : 156 m (y −182 à −338), demi-largeur 18,96, trottoirs 3,6 (`decor/sud.ts`) ; les bordures de la Ville donnent une chaussée d'environ 23 à 27 m (x −12/−10 à 11/15).
- Cinq arches de pierre surbaissées : 25, 28, 31, 28, 25 m (web, non recoupé).
- Piles : une demi-colonne ronde à chapiteau, corniche à modillons, et au-dessus un dé de pierre massif au nu du parapet (photo). Dé du jeu : 1,1 × 1,35 × 1,5, tous les 16,5 m (jeu ; en vrai un par pile).
- Parapet : balustrade à balustres ventrus entre les dés, environ 1,1 m (photo ; hauteur estime).
- Lampadaires : fût de fonte brun-rouge, lanterne à chapeau, environ 6,5 à 8 m (photo ; le jeu les peint vert sombre, tous les 33 m en quinconce).

## Palais Bourbon (façade nord, Poyet, 1806-1810)

- Portique : 12 colonnes corinthiennes (web, photo) sur un perron de 30 marches (web). Emprise x −20 à 22 (OSM) ; entraxe environ 3,6 m (estime). Perron y −401 à −390, 4,6 m de haut ; sommet du fronton 27,4 m (OSM) ; comble en retrait à 22,7 m (2 ; −422).
- Fronton (Cortot) : la France debout devant son trône, la Force et la Justice, figures couchées aux angles (web, photo). Frise : « ASSEMBLÉE NATIONALE » en lettres dorées (photo). Drapeau tricolore au faîte.
- De part et d'autre : murs pleins plus sombres à bas-reliefs (Rude, Pradier) (web, photo).
- Statues (positions OSM) : sur le perron Thémis (−20 ; −391, Houdon) et Athéna (20 ; −392, Roland) ; assis devant la grille d'Aguesseau (−20 ; −380, Foucou), Colbert (−30, Dumont), L'Hospital (21, Deseine), Sully (31, Beauvallet). Moulages depuis 1989 (web).
- Grille : 3 m, x −48 à 33 à y ≈ −380, puis en courbe vers (55 ; −416) (OSM). Cinq mâts à (23 à 30 ; −386) (OSM).

## Quai d'Orsay et rive sud

- Chaussée à 3 ou 4 voies, axe de (75 ; −362) à (−379 ; −510) environ, en biais de 26,6° à l'ouest (OSM). Trottoirs : largeur non mesurée. 208 arbres relevés (platanes), 57 dans le paquet. Feux : (63 ; −356 à −378), (−23 ; −365), (−252 ; −444), (−258 ; −476), (−288 ; −462). Abribus (−40 ; −348).
- Mur de quai en pierre claire à balustrade, escaliers et rampe vers le port (photo) : parapet (−19 ; −337) → (−91 ; −336) → (−146 ; −360) → (−179 ; −378), second mur jusqu'à (−316 ; −460) ; côté est (21 ; −337) → (81 ; −336) (OSM). Port en contrebas avec muret, hauteur du quai environ 6 m (estime). Rangée de drapeaux français et européens au port, à l'est du pont vu de l'aval (photo).
- Hôtel de Lassay (−91 ; −456), égout 15 m ; hôtel du ministre des Affaires étrangères (−175 ; −479), 21,5 m ; immeubles à l'est (86 ; −365 à −420), 23 à 25,5 m (OSM, IGN). Corps de garde : non relevés.
- Est : débouché du boulevard Saint-Germain et de la rue Aristide-Briand (axe x 62 à 76).

## Teintes (photo, à l'œil, sRGB)

Pierre du pont et des colonnes `#d8d2c2`, pierre salie en pied `#9a907c`, mur derrière la colonnade `#a89a7e`, Seine `#66704f`, fonte des lampadaires `#6e3b32`, or de la frise `#c8a24a`.

## Mesures (paquet v10, `lieu.mjs`)

1 362 504 octets (65 %), 1 017 343 téléchargés ; 36 613 triangles au pire ; 27 appels ; textures 19,3 Mio (80 %) ; aucun programme de shader nouveau. Toutes les règles du contrôle OK.

## À tenir

- **Sol et tablier** : `remplace` éteint `pont-loin`, `bourbon-loin`, `bourbon-massifs`, `esplanade-loin` ; derrière, il n'y a que le socle nu. Le tablier reste **exactement à la hauteur actuelle** : les voitures du trafic y roulent.
- **Porte ouest** vers `esplanade`, vers (−262 ; −450) : à garder dégagée. L'aire du quai va jusqu'à x ≈ −272.
- **`caches.py`** : les triangles ôtés ne valent que pour la seule aire de `bourbon`. Refaire `python3 tools/lieux/commun/caches.py bourbon` puis `lieu.py bourbon` à toute retouche de forme et à l'ouverture d'`esplanade`.
- **Commerces** : aucun sur les fronts de l'aire. Le bar flottant Rosa Bonheur (−266 ; −395), indépendant, se voit du quai.
- **Droits**, « Silhouettes génériques » (propriétaire, 29 déc.) : Albert Ier (Armand Martial, † 1960), monument Briand (Landowski † 1961, Bouchard † 1960), « La sphère des droits de l'homme » (Walter De Maria † 2013), « Promesse de Bonheur » (M. Papa Rostkowska † 2008). Un volume simple à leur place, sans copier l'œuvre : ni pose, ni visage, ni détail reconnaissable (`notables.json`, champ `droits`).

## Limites

- **Hauteurs resserrées** : eau à −2,6 m (environ 6 m en vrai), arches plus plates qu'en vrai.
- Hôtels : ni les marches ni les deux sphinx de Lassay ; sa grille dessinée sans photo ; niches du ministère peintes ; bas-reliefs évoqués, pas copiés.
- Portique : fronton sans personnages en relief, angles peu remplis ; statues lourdes de près, visages sans traits ; drapeaux immobiles.
- Quai : emplacements du mobilier à l'estime ; fourches nues près de la porte ouest ; peu de passants (8 sur 150 entre le pont et le quai).
- Bout ouest : un rang de bacs de pierre à buis taillé, haut de 1,50 m, barre toute la sortie d'un bord à l'autre (axe de (−271 ; −441) à (−259 ; −463)) et arrête à pied comme en voiture ; derrière, l'immeuble d'angle et le quai. Ce n'est pas une barrière qui s'ouvre : `porte-esplanade` reste à faire (B1241).
- Bassin de l'hôtel de Lassay (−103 ; −422) : place et rayon relevés, margelle et jet à l'estime ; le jet ne bouge pas.
- À l'ouverture de la porte : restent un saut de détail et, à l'est, des immeubles plus bruns (B1240 fait : palais lointain aux cotes du vrai).
- Serveur au niveau 15 : barrière en place (à redéployer à la main). `--raccord` refuse la place comme parent.
- Non vérifié : rendu, deux joueurs, temps d'image, iPhone.

## Backlog

- B1241 : T788 : barrière `porte-esplanade` au bout ouest, dans le paquet de `bourbon` (relevé à refaire), au raccord d'`esplanade`.
- B1177 : T782 : halos et flaques de nuit des lampadaires du pont de la Concorde (`lampesPont`) ne se replient pas avec `pont-loin` : à faire si `bourbon` ouvre la nuit.
- B1183 : à l'ouverture d'`esplanade`, relancer `caches.py bourbon` puis `lieu.py bourbon`, sinon des trous se voient.
- B1197 : T783 : statues de `bourbon` à reprendre de près (visages, plis des draperies) ; elles tiennent à la distance de jeu, pas à 4 m.
- B1246 (close, paquet v9) : porte ouverte, les deux clôtures de la place glissent en 4 s hors du pont (|x| de 19 à 31,5, contre le quai) et leur solide avec elles ; on marche d'un parapet à l'autre. Refermée, chacune revient et repousse vers la place, sans saut. 18 bornes au lieu de 6 (|x| jusqu'à 17,6), 2,1 m libres entre celles des files automatiques, qui les traversaient avant. Tas, palettes et mini-pelle du pont retirés.
- B1247 (close, paquet v9) : ces bornes ont une largeur propre aux véhicules (`rv` du solide, 0,75 ou 1,05 m), la moto de course bute dessus et non sur le bord invisible ; un corps à pied passe toujours. Les autres lieux n'ont pas de `rv`.
