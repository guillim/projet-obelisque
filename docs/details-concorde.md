# Plan détails — Place de la Concorde (état réel, automne–hiver 2026)

Rédigé le 17 décembre 2026 pour la tâche T16 de `PLAN.md`. But : lister les petits détails vrais (sols, mobilier, usure, couches temporaires) qui feront paraître la place réelle, avec position, source, confiance, coût et gain, puis les ranger en sous-passes D-1 … D-6 tenables par un builder chacune.

Conventions : coordonnées du jeu en mètres, origine = obélisque, `x` vers l'est (Tuileries), `y` vers le nord (rue Royale). Confiance : **H** vu sur plusieurs photos ou donnée officielle, **M** vu une fois ou donnée ancienne, **F** déduit. Gain : **fort / moyen / faible**. Coût : `tex` = pixels dans la texture de sol (0 draw call), `inst` = instances d'un mesh existant ou nouveau (1 draw call par nouveau mesh), `géo` = géométrie nouvelle fusionnée dans un statique (0 à 2 draw calls).

## 1. Sources, trous et licences

Sources lues (toutes consultées le 17 déc. 2026 ; dossiers de recherche hors dépôt : `presse.md`, `osm.md`, `stock.md`, `commons.md`) :

- Ville de Paris : fiche d'expertise patrimoniale DHAAP, mars 2024 (https://cdn.paris.fr/paris/2024/04/08/expertise-patrimoniale-place-de-la-concorde_mars-2024-vf-K6Nx.pdf) ; charte des manifestations, 23 janv. 2026 (https://cdn.paris.fr/paris/2026/01/23/charte-des-manifestations-sur-la-place-de-la-concorde-UWT1.pdf) ; panneaux de chantier 2023 (fontaine des Mers https://cdn.paris.fr/paris/2023/03/15/panneau-de-la-fontaine-des-mers-concorde-2I0T.pdf, guérites https://cdn.paris.fr/paris/2023/03/15/panneau-guerites-concorde-3QKe.pdf) ; communiqué du 27 mars 2025 ; page « La Concorde, une place aux multiples facettes » (https://www.paris.fr/pages/la-concorde-une-place-aux-multiples-facettes-22106) ; Magie de Noël des Tuileries 2026 (https://www.paris.fr/evenements/edition-2026-de-la-magie-de-noel-des-tuileries-127134).
- Presse : Le Bonbon 4 juin 2026, Sortiraparis 23 sept. / 23 oct. / 31 oct. 2026, ICI sept. 2026, lautomobiliste.fr 5 déc. 2026, Mairie du 8e (URL dans `presse.md`).
- OpenStreetMap, API `/api/0.6/map` (3 749 nœuds, 521 chemins), éditions jusqu'au 17 déc. 2026 ; opendata.paris.fr (éclairage-public, signalisation-tricolore, plan de voirie bornes / passages piétons / terre-pleins / îlots, chantiers-a-paris, les-arbres, modules sonores). Positions converties dans `tools/map/data-details/*.csv`.
- Panoramax (https://panoramax.xyz/#pic=<id>, licences etalab-2.0 et CC-BY-SA-4.0) : 57 images après le 15 sept. 2026, toutes en périphérie (angle Rivoli / Hôtel de la Marine, mur des Tuileries, Orangerie, Cours-la-Reine) ; sur la place même, panoramas du 2 déc. 2025, 17 et 8 juil. 2025, 8 mai 2025.
- Wikimedia Commons : série juillet 2026 (fontaine, obélisque, guérites, 14 juillet), août 2026 (obélisque), février 2026 (terrasse des Tuileries en hiver), tunnel 21 nov. 2026.
- 15 vignettes et recadrages regardés par l'auteur de ce plan pour confirmer sols, lampes, jardinières, bornes et usure.

Ce qui n'a **pas** été trouvé : aucune photo de la surface de la place datée après septembre 2026 (seuls les angles Panoramax) ; l'état de Noël 2026 sur la place (seul le Crillon aurait un décor, titres Flickr non visualisables) ; la géométrie exacte de la ligne jardinières + blocs de granit qui ferme la demi-place est ; la couleur de nuit réelle des lanternes après la rénovation 2020-2025 ; si le bassin sud est à sec en décembre ; Flickr, Openverse, Unsplash, Pexels, Pixabay, Mapillary inaccessibles (murs anti-robots ou clés), rien n'a été contourné.

Licences : le plan reste dérivé d'OpenStreetMap (crédit ODbL déjà dans `README.md` et sur l'écran d'accueil). Si des positions des trois CSV « Paris » entrent dans le code, ajouter dans `README.md` : « Positions du mobilier d'éclairage, de signalisation et des bornes : © Ville de Paris, opendata.paris.fr, licence ODbL » (fait ; licence lue au catalogue le 25 déc. 2026 : ODbL, pas Licence Ouverte). Les photos ont servi à prendre des notes ; aucun pixel, aucune forme décalquée, aucune marque (bus, vélos en libre-service, enseignes, affiches) n'entre dans le jeu. Les lions, chevaux ailés et statues restent des formes originales « dans l'esprit ».

## 2. Ce qui est faux aujourd'hui dans le jeu

Comparé à `shared/world.ts` et `client/src/scene.ts` (grep, pas lecture complète) :

1. **Un seul matériau de chaussée** (`groundTexture` : fond `#928d88` + `settTexture` répétée partout par `onBeforeCompile`, y compris sous les dallages). Réel : trois à cinq matériaux (pavés en éventail, pavés en rangs droits, dalles de granit, asphalte, gravier) avec rustines d'asphalte et joints sombres.
2. **Anneau de 70 potelets autour du terre-plein** (`makeProps`, tous les 4,2 m, vert foncé à boule 0x2e3d36). Le plan de voirie n'en connaît aucun sur le bord du terre-plein ; OSM n'en a que 3 sur l'axe (2025-26). Les photos 2025 montrent en revanche de **courts potelets blancs en béton** (~70 cm, tous les ~3 m) le long du tablier des fontaines et du bord ouest du terre-plein : il y a donc bien une ligne, mais blanche, basse, irrégulière et plus serrée, et pas sur tout le tour. Les 256 vraies bornes (noires à bande blanche, trottoir de la Marine ; lignes de l'allée est) manquent.
3. **Passages piétons** : 4 zèbres inventés à x = ±73 et y = ±121. Réel : 23 polygones dans la boîte, dont deux bandes de 40 m à y 28..38 et deux de 27 m à x ±63 ; marquages « dashes » et pictogrammes ailleurs.
4. **Aucune bordure visible** : terre-plein, aires et refuges sont de la peinture plate (B10). Réel : bordure granit 10-15 cm, abaissée avec bande podotactile à 28 endroits.
5. **Couleurs des candélabres** : colonnes rostrales vert sombre 0x3c5a4c + or (bon), réverbères du pourtour vert 0x2e4a3e à lanterne 4 pans claire (plausible), mais aucune famille à 3 lanternes, pas de fût cannelé, pas de socle de pierre, lanternes trop propres ; halos corrects (chaud).
6. **Statues et guérites uniformément crème** (0xefe5d0 / 0xe0cea6). Réel : 2 restaurées claires au nord-est (Lille, Strasbourg), 6 noircies.
7. **Fontaines** : bronze vert uni 0x35584b, bassin sans mur de pierre à pilastres ni pommes de pin, pas de dorures sur les figures.
8. **Ligne de départ à damier** peinte sur le pavé : artefact de jeu, à garder mais à rendre discret (peinture usée).
9. **Bancs et kiosques inventés** (`BENCHES`, `KIOSKS` à y ±167) : aucun banc ni kiosque réel dans la boîte ; seules 3 poteaux d'arrêt de bus et un abri existent (section 5).
10. Rien de temporaire, rien d'usé, pas de feuilles mortes, pas de flaques : la place lit « neuve ».

## 3. Sols et revêtements

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| Pavés granit en **éventail** (arcs de 1,2-1,5 m, pierres ~10 cm, gris-beige, joints sombres), chaussée ouest et nord, anneau autour du terre-plein en **rangs concentriques** | chaussée ouest x -100..-20, nord y 100..146, pourtour terre-plein | Panoramax 001e90f6, 4fa97aa8, 833b6148 (8 mai 2025) ; Commons `15_` (juil. 2026) | H | tex : 2e texture détail (512 px) + masque dans `groundTexture` | fort |
| Pavés en **rangs droits** plus clairs et variés autour du tablier des fontaines et sur les bandes transversales | couronne 3-6 m autour des fontaines (0, ±64) | Commons `12_`, `13_` (juil. 2026) | H | tex (même texture détail, autre orientation) | moyen |
| **Dalles de granit** 1 × 0,6 m à joints 1 cm, gris moucheté, dalles de teinte inégale, auréoles humides | terre-plein (OSM_ISLAND), 8 aires d'angle, refuges, trottoirs nord | Commons `06_`, `11_` ; Panoramax 92f4aad2, 1b5ae591 ; OSM `surface=paving_stones` | H | tex : remplacer les joints de grille par des dalles à appareil décalé, teinte par dalle | fort |
| Bandes transversales de dalles **plus claires** (reposées après 1953) | traversées est-ouest à y ≈ ±33 et nord-sud à x ≈ ±63 | expertise DHAAP 2024 | M | tex | faible |
| **Asphalte sombre** avec rustines plus claires et plaques d'égout rondes alignées | chaussée ouest/sud-ouest près des colonnes rostrales (x -90..-40, y -60..0), rampes du tunnel (x -125..7, y -161..-97), pont | Commons `16_`, `17_` (juil. 2026), `14_` (août 2026) ; OSM `surface=asphalt` sur `primary_link` | H | tex | fort |
| **Rustines d'asphalte** à bords nets dans le pavé (tranchées), bande épaisse d'asphalte au carrefour | devant l'Hôtel de la Marine (x -20..60, y 140..150), angle Rivoli | Panoramax cb9d5ebe (15 oct. 2026), 5ab498ba | H | tex : 8-15 rectangles sombres | fort |
| **Demi-place est piétonne** : surface plate gris clair sans pavés, traces de pneus pâles, marques de craie, tablier de dalles autour de la fontaine | x 20..100, y -130..130 (hors terre-plein) | Panoramax 1b5ae591, 70608c6e (2 déc. 2025) ; état déc. 2026 non vérifié | H (2025) | tex ; **attend T15** | fort |
| Zone de pavés **« smoothness=bad »** (affaissés, disjoints) | sud-ouest, x -117..-21, y -169..-80 | OSM 2026-04 | M | tex : bruit basse fréquence + pierres manquantes | moyen |
| **Gravier compacté beige** avec feuilles, brindilles, flaques | promenade sud y < -144 ; allées des jardins hors boîte | Commons `30_`, `25_` (févr. 2026) ; OSM `compacted` | H | tex | moyen |
| **Pistes cyclables 2025-26 en béton clair lisse** (traversées) et en pavés | y -23..-22 x -55..35 ; y 25 x -15..16 ; x -90..-55 y 19..25 | OSM 2025-11 à 2026-06 | M | tex : bandes claires 1,5-2 m | moyen |
| Cours-la-Reine en **cobblestone** (galets bombés, autre texture que les pavés) | x -148..-12, y -174..-163 (bord sud, visible du quai) | OSM | M | tex | faible |
| **Voies polies** par les roues (pierres luisantes, joints creux) | files de `LANES` sur la chaussée ouest | Panoramax 001e90f6, 33103bd7 | H | tex : baisse de rugosité dans le canal G de la texture détail le long des files | moyen |
| **Pavés affaissés / manquants** rebouchés à l'asphalte, joints encrassés | ponctuel, surtout sud-ouest et devant la Marine | Panoramax 001e90f6, 5ab498ba | H | tex : 20-30 taches | moyen |

## 4. Bordures, trottoirs, passages piétons et marquages

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **Bordures granit** 10-15 cm (terre-plein, 8 aires, refuges, trottoirs), chanfrein poli, joints visibles | contours `OSM_ISLAND`, `BLOCKS`, `ISLETS`, `EDGE` | Commons `12_`, `29_` ; Panoramax 92f4aad2 | H | géo : extrusion fusionnée 0,12 m de haut, ~1 draw call ; ou tex seule (ombre portée + liseré) si B10 n'est pas tranché | fort |
| **Bateaux + bandes podotactiles** (plots blancs/gris, parfois brunis) | 28 nœuds `kerb=lowered` : x 22 y 127..155 ; x -55/-62 y ±14/±32 ; refuges ouest (-87, ±1 / -14), (-90, -24 / -89), (-106.6, 25.5), (104.4, 100.1) | OSM 2025-26 ; Panoramax d0e6525c, a33154d2 | H | tex : 28 rectangles 1,2 × 0,6 m | moyen |
| **Zèbres blancs sur pavés**, bandes épaisses à bords irréguliers, usés dans les files | 23 polygones (CSV e4) ; les 2 grandes bandes y 28..38 (x -55..-15 et 16..56), les 2 de l'axe x ±63 (y -14..13), x -87 (y -14..14), angle nord-ouest (-98, 163), (-84, 126), (-80, 106), (21.5, 132 / 146 / 162), (53.6, 91.6), (98, 96.6), (53.7, -92), (±21.7, -136), (-98, -88), (-98, 20 / -24), (-79.5, -106) | Paris plan de voirie + OSM `crossing:markings` ; Panoramax a33154d2, 33103bd7 ; Commons `24_` | H | tex : remplacer les 4 zèbres inventés | fort |
| Passages en **« dashes »** (deux lignes de carrés) et **pictogrammes** piétons | y ≈ 33 / -31 à x -46..-18 et 34..35 ; pictogrammes à y 25 / -22 x -45..-18 | OSM | H | tex | moyen |
| **Lignes de voies** blanches en tirets courts, double ligne jaune continue au débouché ouest (couloir bus), flèches `turn:lanes` rue Royale (gauche ×3, tout droit ×4) et sortie Champs-Élysées | chaussée ouest `busway:right` x -45..-10 ; rue Royale y 146..162 | Panoramax 5ab498ba ; OSM | H | tex | moyen |
| **Hachures jaunes** de carrefour (box junction), larges, délavées, coupées par les joints | devant la Marine (x 60..110, y 150..165) et angle Rivoli | Panoramax cb9d5ebe, 9f62d4af (15 oct. 2026) | H | tex | fort |
| **Marquages fantômes** : anciennes lignes grattées laissant des rectangles gris pâle, grande zone décapée | asphalte de l'angle Rivoli (hors boîte), rampes sud | Panoramax 0b52f3fe (29 oct. 2026) ; Commons `17_` | H | tex | moyen |
| **Peinture jaune de bordure écaillée** (interdiction de stationner) | trottoir ouest x ≈ -63, y -16 ; refuges ouest | Panoramax d0e6525c | H | tex | moyen |
| **Pointillés vert-turquoise** de piste cyclable, pictos vélo + chevrons blancs | traversée ouest y -22 ; entrée est ; angle Rivoli | Panoramax d0e6525c, 0b7c099d, f58ffaa4 | H | tex | moyen |
| **Séparateurs Somaro** blancs 6 m, 3 pièces | (-36.6, -155.7), (-50.1, -153.2), (-33.6, -156.5) | Paris signalisation | H | inst : 1 box | faible |
| **Îlots directionnels** peints / surélevés | (26.7, 153.9), (26.7, 139), bande nord (-67.6, 156) de 136 m, (-94.8, 134), petits îlots de 9 m (-37.1, 39.1) et (35.5, 26.9), (-104.3, -132.7) | Paris plan de voirie | H | tex (+ bordure si D-2 fait la géo) | moyen |
| **Grilles d'avaloir** rectangulaires 40 × 60 cm, **plaques rondes** fonte, parfois enfoncées, cadre béton carré | 1 égout OSM à (103.4, -16.5) ; sinon par jugement : au fil des bordures tous les 25-40 m, alignées dans l'asphalte sud-ouest | Panoramax 92f4aad2, 0939ea7a, 56789d56 ; Commons `30_` | H | tex (décals sombres) | moyen |
| **Cadran solaire** : centre et lignes horaires gravées au nord de l'obélisque | centre (12.1, -24.1), lignes vers y > 0 | OSM `amenity=clock display=sundial` | M | tex : traits fins | faible |

## 5. Mobilier urbain

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **Bornes noires fonte à bande blanche réfléchissante**, certaines penchées, en lignes | trottoir de la Marine et traversées nord ; les 256 positions du plan de voirie (`bornes_in.csv`) : allée est y = +15.5 et -15.5, x 58..106 (pas 1,3-1,6 m) puis x = 95.5 sur y -10..10 ; nord-ouest x -112, y 157..172 ; ouest x -98..-92, y 130..158 ; sud-est x 55..89 y -84..-124 ; Cours-la-Reine x -114..-107 y -164..-168 | Paris plan de voirie ; Commons `25_`, `26_` (févr. 2026) | H (positions M : CAO non datée) | inst : remplacer l'anneau de 70 par ~200 instances du même mesh recoloré | fort |
| **Potelets blancs béton** courts (~70 cm, tronconiques, sales au pied), tous les ~3 m | bord ouest du terre-plein et tabliers des fontaines (2025) ; état 2026 inconnu | Panoramax 001e90f6, 4fa97aa8, 5ab498ba (mai 2025) | M | inst : 1 mesh, ~60 instances, renversables comme aujourd'hui | moyen |
| **Bornes hautes blanches** BH2 à réflecteur aux pointes d'îlot | (0.3, -118.2), (0.3, 107.3) | Paris signalisation | H | inst : 2 | faible |
| **Musoirs lumineux** (caissons blancs en nez d'îlot) | (0.6, -118.5), (0, 107.5), (-85, -0.8), (-89.3, -0.8), (-65.8, -0.7), (-60.9, -0.3), (-113.1, -0.5), (6.3, -157.2), (6.2, -147.4) | Paris signalisation | H | inst : 1 box émissif, 9 | moyen |
| **Jardinières** cubes ~1,2 m en lattes de bois gris (teintes inégales) avec petit arbre d'ornement (nu ou persistant en déc.), en rangs, flaque au pied ; **blocs de granit brut** entre elles | ligne qui ferme la demi-place est : bord nord y ≈ 100..110 x 20..100 et bord ouest du terre-plein ; géométrie exacte inconnue | charte Ville Jan 2026 (« bacs plantés et blocs granits ») ; Panoramax 1b5ae591, 70608c6e (déc. 2025) | H (existence) / F (tracé) | inst : 1 bac (12 tri) + 1 arbuste billboard, ~40 ; **attend T15** | fort |
| **Barrières Vauban** galvanisées 2 m, laissées de travers, enchaînées, parfois lampe orange clipsée ; pieds rouillés | quelques-unes en permanence près de la grille des Tuileries (108, ±5) et au nord (y 150) ; autour de la fontaine sud en été | Panoramax 56789d56, 70608c6e ; Commons `11_`, `12_`, `13_` (juil. 2026) | H | inst : 1 mesh grille (tubes, ~40 tri), 10-15 | fort |
| **Blocs de pierre cubiques** ~60 cm, calcaire pâle, par paires (anti-véhicule) | devant l'entrée de la Marine (hors boîte, x ≈ 170) ; par analogie aux entrées des aires est | Panoramax cb9d5ebe, 0b7c099d (oct. 2026) | H | inst | faible |
| **Corbeilles** grises à cendrier (type anneau + sac translucide) | (104.2, -16.7), (104.2, -17.2) grille des Tuileries ; (-59.2, -15.8) refuge ouest ; près de la bouche de métro Tuileries | OSM ; Panoramax cb9d5ebe | H | inst : 1 mesh, 4-6 | moyen |
| **Arceaux vélos** | (48.4, 133.5) ; (57.6, -131.6) promenade sud (2026-07) | OSM | H | inst : 2 × 5 arceaux | faible |
| **Poteaux d'arrêt de bus** (flamme ronde 1 m, sans abri ni banc) et un **abri** vitré | poteaux (-83, 155.3), (-67, 155.2), (-50.5, 155.2) ; abri (-27, 117..121) ; arrêt temporaire refuge ouest (-75.9, -15.4) | OSM + Paris TRANSPORT | H | inst (poteau) + géo (abri, ~1 draw call) ; sans logo | moyen |
| **Bouches de métro** : rampe de pierre + garde-corps noir, 17 marches, plaque rouge « METRO » sur blanc dans le mur des Tuileries, totem | (-34.3, 171.3) av. Gabriel, (34.5, 171.5) rue Royale, (108.1, 35.5) Orangerie (dans le mur de soutènement) | OSM ; Panoramax 0b52f3fe, cb9d5ebe | H | géo : 3 trémies (ouverture dans le sol + garde-corps), ~1 draw call | fort |
| **Caméras dôme** sur mât, lampe ou feu | (-105.9, 171.7), (13.6, 169.4), (-90.9, 135.3), (-111.9, 113.4), (-108, -27.9), (-90.5, -144.9) ; 2 dans l'enclos de l'obélisque | OSM | M | inst : 1 petit dôme | faible |
| **Colonnes Morris / colonnes publicitaires** (Ø 1,26 m) | (-55.6, 21.4) refuge Champs-Élysées ; (11.6, 170.9) trottoir rue Royale | Paris CONCESSIONS | M | géo ; affiches abstraites, sans marque | moyen |
| **Armoire électrique** grise dans l'enclos de l'obélisque (angle NE) ; coffrets au pied des feux | (≈ 2, 2) | Commons `07_` | M | inst | faible |
| **Trappes** affleurantes : accès aux locaux sous les fontaines, bornes d'énergie escamotables au pied des colonnes rostrales côté Tuileries, bouches d'incendie souterraines (plaques fonte) | autour de (0, ±64) ; (85, ±50) ; (63.1, 171.3), (-85.8, 168.3), (-101.9, -166.1) | charte 2026 ; OSM | M | tex | faible |
| **Mâts d'événement** nus (acier, ~8 m) | terre-plein, 2-3 | Panoramax 001e90f6 | M | inst | faible |
| **Panneau directionnel** sur mât haut, panneaux « P » parking, sens interdits, bloc de signaux « zone piétonne » sur barrière | grille des Tuileries (108, 0) ; rampes parking ouest (-99..-122, y 34..138) | Panoramax 47c7c46f, 4fa97aa8 | H | inst ; textes génériques | faible |
| **Mobile grandstand / escalier et tentes blanches** | nord, entre obélisque et Marine (déc. 2025, oct. 2026) | Panoramax 70608c6e, cb9d5ebe | M | voir section 11 | — |

À supprimer ou déplacer : les 4 `KIOSKS` et les `BENCHES` inventés (aucune source) ; garder éventuellement 2 bancs hors boîte visibles sur la promenade sud si le gameplay en a besoin.

## 6. Éclairage

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| Famille **A — petit réverbère** : fût cannelé fonte vert très sombre / noir-brun, chapiteau corinthien, base moulée sur socle de pierre bas, **une lanterne carrée R4** (4 pans, couronne ajourée, fleuron pointu), ~4-5 m, bandes laiton au chapiteau | 185 positions `EDGE_LAMPS` déjà réelles ; modèles `LENZI-R4` / `INDAL-R4` sur fût « CH ELYSEES L 4 m » | Paris éclairage ; Commons `09_`, `33_` ; Panoramax | H | inst : nouveau mesh (~300 tri) à la place du poteau actuel, même nombre de draw calls | fort |
| Famille **B — candélabre à 3 lanternes** (centrale plus haute, bras à volutes) | angles de la grille des Tuileries et devant la Marine ; terrasse Rivoli | Commons `26_`, `27_` (févr. 2026) ; Panoramax 70608c6e | H | inst : 1 mesh, 6-10 | moyen |
| Famille **C — colonnes rostrales** : fût cannelé **vert-de-gris** + proues, globes, ancres et acanthes **dorés**, lanternes Durenne, socle de pierre grise à **panneaux de marbre vert serpentine** veiné blanc, un panneau fissuré / fragment manquant, court tronçon de balustrade à côté | 10 relevées + 2 miroir (`ROSTRAL`) ; 2 des 20 d'origine manquent (le projet les recréera) | expertise p. 29 ; Panoramax 92f4aad2, 1b5ae591 ; Commons `17_` | H | géo : socle recolorié + panneaux verts (couleur sommet), 0 draw call | fort |
| Contraste voulu : réverbères **marron + or** (expertise) vs colonnes **vert-de-gris + or** ; sur photo les réverbères lisent noir-vert-brun avec laiton | — | expertise 2024 vs Commons `10_`, `11_` | M (contradiction, voir §12) | tex/couleur sommet | moyen |
| **Lumière chaude 2800 K** (iodures métalliques 70/100 W), quelques **sodium 2000 K orangés** côté Champs-Élysées | `lamps_paris_in.csv` colonne `lampe` | Paris éclairage | H | couleur des halos : déjà chaud ; 5-8 points plus orangés à l'ouest | faible |
| **Verre des lanternes sale**, reflet du ciel, légère poussière intérieure | toutes | Commons `10_`, `33_` | H | tex 64 px sur la lanterne | moyen |
| **Projecteurs LED** sur monuments et **mâts de 8,2 m** aux portails du tunnel | mâts x -82..-105, y -117..-135 et autour de (0, -152) ; 56 projecteurs dans le CSV | Paris éclairage | H | inst : 1 mât, ~8 ; projecteurs = 0 (hors cadrage) | faible |
| **Feux tricolores** : fût gris « N », tête 3 feux, **répétiteur bas** (en cours de retrait à Paris), **caisson piéton**, base rayée jaune/noir sur certains, bouton gris, autocollants | 45 nœuds OSM / 348 pièces Paris (`signals_paris_in.csv`) | Paris signalisation ; Panoramax 833b6148, d0e6525c | H | inst : enrichir `sigMesh` (répétiteur + caisson), même draw call | moyen |
| **Mât noir à miroir convexe et panneau** sur socle granit rond (caméra / radar) | îlot nord-ouest ≈ (-37, 39) | Panoramax d0e6525c | M | inst | faible |
| **Lanternes à console** en fer forgé à volutes sous les arcades de la Marine et du Crillon, par paires ; lanterne bronze dans le porche | façades nord y ≈ 168, tous les 7-8 m | Panoramax 0b52f3fe ; Commons `29_` | H | géo : plaquées sur la façade, 0 draw call ; halos dans le nuage de points | moyen |

## 7. Obélisque et fontaines

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **Pyramidion doré** neuf, poli miroir, avec **pointe-paratonnerre** effilée (2022-23) ; granit rose-gris, hiéroglyphes lisibles, **bande claire** (appareils d'éclairage) à la jonction fût / piédestal | (0, 0) | paris.fr 2025 ; Commons `07_`, `14_` | H | tex : `obeliskTexture` + cône doré métallique (envMap) | fort |
| **Piédestal** granit gris, **schémas d'érection dorés** sur une face, inscriptions dorées, marche basse en granit | (0, 0) | Commons `07_` | H | tex | moyen |
| **Enclos** : grille noire basse à **pointes dorées** et **frise de palmettes dorée** à la base, sur plinthe granit ; plateforme nue de granit pâle | carré ≈ 9 m autour | Commons `07_` | H | géo : rails existants recolorés + bande dorée | fort |
| **Fontaines** : figures fonte **brun bronze florentin / vert antique** (lisent bleu-vert sombre), **dorures généreuses** sur poissons, proues, guirlandes, coquilles, couronnes, rostres ; vasques à bord vert-de-gris et dessous godronné doré ; **taches plus vives** là où regilé récemment | (0, ±64) | panneau 2023 ; Commons `06_`, `10_` ; Panoramax c3b3b40e | H | couleur sommet + or métallique sur `figGeo` ; 0 draw call | fort |
| **Mur de bassin** calcaire chaud à **pilastres** surmontés de **pommes de pin** bronze-vert, panneaux à **médaillons circulaires** sculptés, pierres de teinte inégale, coulures grises | couronne du bassin | Commons `06_` | H | géo : lathe + 12 pilastres fusionnés, 0-1 draw call | fort |
| Bassin **parfois à sec** (fond pâle, buses, débris) ; jets fins en brume qui dérive au vent quand il marche | sud à sec en juil. 2026 ; déc. inconnu | Commons `06_`, `09_` vs Panoramax 4fa97aa8 | M | option `dry` par fontaine ; jets : particules plus fines | moyen |
| **Patine minimale** (cire 2023) : pas de grandes coulures vertes ; bord de bassin granit rosé souvent mouillé | — | panneau 2023 ; Panoramax | H | tex | faible |
| **Herbes dans les joints** au pied du mur de bassin et de la bordure | sud surtout | Commons `08_`, `12_` | H | tex | moyen |
| **Sac de personnel, tabouret pliant, planche** oubliés au pied du mur | fontaine sud, ouest | Commons `12_`, `13_` | M | inst : 2-3 petites boîtes | faible |

## 8. Balustrades, statues, guérites

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **2 guérites et statues restaurées** (pierre crème claire, menuiseries neuves, plaques de marbre) : **Lille** (68.1, 120.6) et **Strasbourg** (86.2, 86.7) ; **6 noircies** : croûtes noires, mousses, algues sur le socle et les corniches — Rouen (-66.7, 120.7), Brest (-84.6, 86.7), Nantes (-84.4, -87.6), Bordeaux (-66.6, -121.7), Lyon (86.4, -87.1), Marseille (68.5, -121.2) | — | panneau 2023 ; Mairie du 8e 2025 ; Commons `08_` | H | tex / couleur sommet : 2 jeux de teintes sur le même mesh, 0 draw call | fort |
| Guérite : socle rustiqué à **tore**, pilastres doriques à gouttes, fronton en **anse de panier**, **médaillon ovale** à couronne de laurier sur les flancs, **portes blanches à panneaux losangés** (peinture écaillée en bas), petites fenêtres carrées, reprise de mortier près de la porte, feu vert bas au pied | 8 | Commons `08_` | H | géo : enrichir `pav` (médaillon, portes, fronton), tex 256 px | fort |
| Statue : figure assise sur bloc brut à feuillage, pierre gris-brun plus sale que la balustrade | 8 | Commons `08_`, `27_` | H | couleur sommet | moyen |
| **Balustrades** : balustres en vase entre dés carrés, couronnement mouluré, **coulures de pluie grises**, taches de lichen, éclats, mousse aux joints ; **sections manquantes** et coupées par les rampes du tunnel ; celle de Strasbourg restaurée (1998) | `BALUSTRADES` ; trous au sud-ouest le long des rampes | Commons `25_`, `26_`, `28_` ; expertise | H | géo : balustres instanciés (1 draw call) + tex coulures ; retirer 2-3 segments | fort |
| **Garde-corps métalliques noirs** à hauteur de taille aux angles et escaliers | angles des aires ; terrasse Tuileries | Panoramax 70608c6e | H | inst | faible |
| **Chevaux de Marly** (copies, marbre blanc strié de gris) sur hauts piédestaux ; **Renommée et Mercure sur Pégase** (copies, pierre blanche, trompette dorée) sur les piliers de la grille des Tuileries ; **lions** (Franchi 1806) sur les murs | (-108.1, ±15.6) ; (108.3, -15.6), (109.1, 16.3) ; lion (111.3, 140.7) | OSM ; Panoramax cb9d5ebe, 0939ea7a | H | géo : formes originales simplifiées (silhouette ailée, lion couché), 1 draw call | moyen |
| **Mur de soutènement des Tuileries** calcaire crème ~3 m : rangée de **niches carrées aveugles**, grille de ventilation, arche de rampe, bannières d'exposition sur le haut (sans texte) | x ≈ 108..113, y -140..145 | Panoramax 0b7c099d, 47c7c46f | H | tex 512 px sur le mur existant | moyen |

## 9. Façades et abords

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **Drapeaux** : grand tricolore sur mât au toit de la Marine ; trois petits (dont européen) sur le Crillon | toits nord, x ≈ +60 et -60, y ≈ 185 | Commons `24_`, `28_` (févr. 2026) | H | inst : plan animé par le vent dans le shader, 1 draw call | fort |
| **Horloge blanche sur console** à l'angle de la Marine côté Rivoli ; **consoles à volutes** avec lanternes à l'angle ; caméra sur mât noir | angle (≈ 113, 168) | Panoramax 0b52f3fe, b02d0894 | H | géo | faible |
| Marine : pierre propre mais **patinée** (pas blanchie), aucun échafaudage ; Crillon : rien de signalé (bâche publicitaire en juil. 2026, retirée) | façades nord | presse ; Commons `09_` vs `24_` | H | tex : variation de teinte | moyen |
| **Plaque « METRO »** rouge sur fond blanc dans le mur des Tuileries, deuxième plaque plus loin, porte sombre dans la pierre | (108.1, 35.5) et angle NE | Panoramax 0b52f3fe, cb9d5ebe | H | tex | moyen |
| **Grille des Tuileries** : barreaux noirs à **pointes dorées**, piliers de pierre à vases | (108.6, -0.5) | Panoramax 5a565d2c | H | géo | moyen |
| **Plaques de rue** émaillées (bleu, bordure verte, lettres blanches — norme Paris ; Panoramax lit vert foncé) | mur des Tuileries, angle Marine | Panoramax ; général | M | tex | faible |
| **Grue à tour** visible derrière les Tuileries (oct.–déc. 2026) et au nord-ouest derrière les palais | horizon est et nord-ouest | Panoramax 0b7c099d, 70608c6e ; Commons `03_` (19 nov. 2026) | H | silhouette billboard | moyen |
| **Grande roue** (~70 m) de la Magie de Noël des Tuileries, visible au-dessus du mur, allumée le soir (14 nov. 2026 – 3 janv. 2027) | derrière le mur est, côté Rivoli (x ≈ 250, y ≈ 120) | paris.fr ; non vue sur photo | M | silhouette billboard + points lumineux ; saisonnier | fort |
| **Pont de la Concorde** : asphalte gris à tirets blancs et flèches, parapets de pierre, barrières Vauban le long des trottoirs, lampadaires famille A ; Assemblée nationale et grue à l'ouest | sud, y < -175 | Commons `35_` (juil. 2026) | H | tex | moyen |
| **Tunnel sud** : murs béton gris tachés de coulures, **glissière béton blanche** éraflée avec un **tag rouge**, luminaires LED en caisson, main courante galvanisée, feuilles dans le caniveau ; **tranchée ouverte** [-93..-24] × [-168..-152] avec glissières Jersey (85.9, -159.5), (-81, -126.2) | bord sud | Commons `01_`, `02_` (21 nov. 2026) ; OSM | H | géo : tranchée creusée dans la promenade sud (B9/B11 voisins), ~2 draw calls | moyen |
| Monument Albert Ier, Batobus et quais (graffitis au pied des murs de quai) | sud-ouest, hors boîte | Panoramax 9fb1d59b ; Commons `36_` | M | hors périmètre | — |

## 10. Végétation et saison (décembre)

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **Arbres nus** (marronniers, platanes) : branches gris foncé, aucun feuillage ; couronnes jaune-brun encore le 29 oct., nues début déc. | 55 arbres dans la boîte (rangs x -108.5 et -113.6, hauteurs 5-14 m **inégales**, jeunes remplaçants) ; jardins | Paris les-arbres ; Panoramax 0b52f3fe, 70608c6e ; Commons `30_` | H | inst : variante « hiver » du mesh d'arbre (branches), tailles depuis le CSV | fort |
| **Charmilles taillées** restant denses le long de la terrasse des Tuileries | x > 115 | Panoramax 0b52f3fe | H | géo : haies boîtes vertes sombres | moyen |
| **Feuilles mortes** en tas aux bordures, pieds de lampes, caniveaux ; brindilles | partout sous le vent (sud-ouest des obstacles) | Panoramax 70608c6e ; Commons `30_`, `01_` | H | tex : décals brun-orangé | fort |
| **Flaques** aux points bas près des jardinières et bordures, dans les joints ; pavé mouillé reflétant le ciel | aléatoire, 15-25 | Panoramax 1b5ae591, 56789d56 | H | tex : taches sombres + rugosité basse dans le canal G | fort |
| **Ciel couvert** gris-bleu bas, soleil rasant → **ombres longues** ; lumière froide | — | Panoramax 2 déc. 2025 ; Commons févr. 2026 | H | `skyTexture` variante + angle `SH` ; attention aux ombres cuites | fort |
| Arbustes des jardinières : petits arbres d'ornement clairsemés (palmiers en caisses blanches en mai seulement) | ligne est | Panoramax 1b5ae591 vs 4fa97aa8 | H | voir §5 ; **attend T15** | moyen |
| Pigeons sur les bords de bassin et corniches | fontaines, guérites | pétition 2022 ; F | F | inst : 20 billboards | faible |

## 11. Usure, défauts et couches temporaires

Usure permanente :

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| Pavés **affaissés, descellés, manquants** bouchés à l'asphalte ; joints noirs de crasse | sud-ouest ; files | Panoramax 001e90f6, 5ab498ba | H | tex | moyen |
| **Dalles ébréchées**, coulures sombres, une dalle fissurée, **solins d'asphalte** entre dalles et bordure | trottoir ouest près de la colonne (-85, ±30) | Panoramax 92f4aad2 | H | tex | moyen |
| **Peinture jaune écaillée** des bordures | trottoir ouest | Panoramax d0e6525c | H | tex | moyen |
| **Coulures de pluie et lichen** sous les couronnements, mousse aux joints | balustrades, mur de bassin, guérites | Commons `26_`, `28_`, `06_` | H | tex | fort |
| **Herbes dans les joints** | pied des murs, bordures | Commons `08_`, `12_` | H | tex | moyen |
| **Panneau de marbre fissuré** et fragment manquant sur un socle de colonne rostrale ; papier au pied | (-85, 30) ou (85, 50) | Panoramax 1b5ae591 | H | tex | faible |
| **Tag** sur socle béton d'un mât de feu (angle Rivoli), **autocollants** sur fûts de feux et lampes, tag rouge sur la glissière du tunnel | angle NE ; tunnel sud | Panoramax 70608c6e ; Commons `02_` | M | tex : 3-5 décals abstraits (pas de texte lisible) | moyen |
| **Chewing-gums**, taches sombres rondes sur les dalles aux passages fréquentés | abords des bouches de métro, grille des Tuileries | F (pas vu de près) | F | tex : speckle sombre dense localisé | faible |
| **Marques de géomètre** orange et bleues (tirets, croix, flèches) sur pavés et bordures | plusieurs endroits, surtout ouest | Panoramax 56789d56, d0e6525c, 1b5ae591 | H | tex : 10-15 traits | moyen |
| **Câble noir** le long d'une bordure, **tuyau** en travers pendant un montage | nord | Panoramax 0b52f3fe, 320ac4e4 | M | tex | faible |
| Litière : papiers, feuilles au pied des lampes | — | Panoramax cb9d5ebe | H | tex | faible |

Couches temporaires (état réel de l'automne 2026 ; à poser en dernier, faciles à retirer) :

| Détail | Position | Source | Conf. | Coût | Gain |
|---|---|---|---|---|---|
| **5 emprises de chantier Ville de Paris** (DPE, « aménagement ou entretien de l'espace public »), du 27 juil. 2026 au 31 mai 2027 : clôtures Heras grises sur plots béton, panneaux « chantier interdit au public », barrières, parfois une pelle ou des palettes | (27.4, 112.6) 257 m² chaussée + trottoir ; (21.9, 120.0) 12 m² ; (12.8, 64.1) 72 m² ; (40.7, -104.5) 334 m² ; (11.5, -50.8) 188 m² ; + (1.1, 199.5) rue Royale hors boîte | opendata chantiers-a-paris | H (existence) / M (contenu) | inst : panneau Heras (1 mesh, ~60 instances) + plots ; pas de géométrie creusée | fort |
| **Panneau grillagé abandonné** sur pied béton, seul sur l'asphalte | nord-est près du pavillon de Lille (≈ 60, 135) | Commons `24_` (févr. 2026) | H | inst : 1 | moyen |
| **Barrières Vauban** laissées de travers, stockées enchaînées (fin de manifestations d'octobre, démontages d'événements) | nord y ≈ 150 ; près de la grille est | §5 | H | inst | fort |
| Clôture grillagée « chantier » le long de la balustrade des Tuileries (déc. 2025) | x ≈ 105, y 60..130 | Panoramax 70608c6e | M | inst | moyen |
| **Tentes blanches** et tribune mobile au nord (oct. 2026, déc. 2025) : salons d'art, montages ; la charte interdit l'axe central | nord-est, hors axe | Panoramax cb9d5ebe, 70608c6e | M | hors plan par défaut ; option « mode événement » plus tard | faible |
| Fourgons de police / barrière levante rouge-blanc sur bloc béton, guérite grise | angle NO (rue Boissy-d'Anglas), Cours-la-Reine | Commons `04_` (17 oct. 2026) ; Panoramax 9fb1d59b | M | hors boîte | — |
| Rien à Noël sur la place même ; grande roue et marché **dans les Tuileries** ; patinoire bas des Champs-Élysées | — | paris.fr | H | voir §9 | — |

## 12. Contradictions entre sources

1. **Potelets du terre-plein** : plan de voirie = aucun ; OSM = 3 sur l'axe ; Panoramax mai 2025 = ligne de potelets blancs bas le long du tablier des fontaines et du bord ouest. Lecture retenue : potelets blancs temporaires posés après 2024, absents de la CAO. Le jeu garde donc une ligne, mais blanche, basse, irrégulière, côté chaussée seulement.
2. **Couleur des réverbères** : expertise 2024 « teinte marron et dorure » ; photos 2026 : noir-vert très sombre à bandes laiton. Retenu : vert-brun très sombre (0x24302a env.) + laiton, la nuance marron se lit au soleil rasant.
3. **Surface de la demi-place est** : OSM `surface=sett` partout ; Panoramax déc. 2025 : surface plate gris clair sans pavés (chaussée asphaltée ?). Retenu : asphalte gris clair avec tablier de dalles ; à confirmer sur photo 2026 (T15).
4. **Chaussée ouest** : OSM `sett` ; Commons juil. 2026 montre de l'asphalte sombre à plaques d'égout près des colonnes rostrales sud-ouest. Retenu : patchwork, asphalte sur les rampes et le quart sud-ouest.
5. **Bassin sud** : jets en mai 2025, à sec en juil. 2026. Décembre inconnu : option par fontaine.
6. **Date des travaux** : 2027 (charte) ou 2028 (Le Bonbon juin 2026). Sans effet sur le jeu : rien n'a commencé, les 5 chantiers ponctuels sont de l'entretien.
7. **Lumière des lanternes** : presse suppose LED blanc après rénovation ; inventaire Paris = iodures 2800 K + quelques sodium 2000 K. Retenu : 2800 K.
8. **Plaques de rue** : norme Paris bleu / bordure verte ; Panoramax lit « vert foncé ». Détail minuscule, bleu retenu.
9. **Jardinières** : charte « bacs plantés et blocs granits » ; photos : cubes de lattes gris + quelques blocs de pierre devant la Marine. Compatible.

## 13. Plan de réalisation (D-1 … D-6)

Chaque sous-passe = une tâche builder ; ordre imposé par les dépendances de la texture de sol. Budget global : ≤ ~150 draw calls (aujourd'hui 44-126), ≈ 290-350k triangles, texture de sol inchangée en taille (3072 px max) ; chaque passe doit annoncer son delta en draw calls, triangles et Ko de page.

**D-1 — Sols : 3 matériaux + usure cuite** (§3, §11 usure sol)
- Fichiers : `client/src/scene.ts` (`groundTexture`, `settTexture`, `onBeforeCompile`), éventuellement `shared/world.ts` (`surfaceAt` si l'asphalte devient une zone).
- Faire : texture détail à 3 tuiles (pavés éventail, pavés droits / dalles, asphalte) sélectionnées par un **masque peint dans le canal B** de la texture de sol (ou une 2e texture 512 px) ; dalles à appareil décalé et teinte par dalle sur terre-plein, aires, refuges, trottoirs ; asphalte sombre sur rampes sud, quart sud-ouest, bande devant la Marine ; rustines, pavés affaissés, voies polies (rugosité), gravier sur la promenade sud ; damier de départ assombri et usé.
- Fini quand : `qa/` shots montrent trois matériaux distincts de près et une place plus sombre et plus variée de loin ; aucun draw call ajouté ; texture détail ≤ 1 Mo ; FPS inchangé en émulation.
- Vérif : `node test/shots.mjs` (vue haute + vue piéton), draw calls et triangles dans le rapport.
- Astuce fluidité : tout est cuit dans la texture existante ; un seul `texture2D` de plus dans le shader.

**D-2 — Marquages et bordures** (§4)
- Fichiers : `client/src/scene.ts` (`groundTexture`, nouveau statique « bordures »), `shared/world.ts` (export des polygones de zèbres depuis `tools/map/data-details/` via un petit tableau dans `map-data.ts`, régénéré par `tools/map/extract.py`), `tools/map/extract.py`.
- Faire : remplacer les 4 zèbres inventés par les 23 polygones réels, dashes et pictogrammes, lignes de voies et double jaune du couloir bus, flèches rue Royale, hachures jaunes devant la Marine, 28 bateaux podotactiles, peinture jaune écaillée, avaloirs et plaques, marques de géomètre, cadran solaire ; bordure granit 12 cm extrudée le long des contours réels (1 draw call fusionné, ou liseré + ombre cuite si B10 reste ouvert).
- Fini quand : les zèbres coïncident avec les feux déjà placés ; test unitaire : aucune bordure solide sur une file (`sim.test.ts`, règle existante) ; +1 draw call max.
- Vérif : shots vue haute (lecture des bandes) ; `npx vitest run`.
- Astuce : géométrie de bordure fusionnée avec couleurs sommet, pas de matériau nouveau.

**D-3 — Mobilier manquant et correction des bornes** (§5, partie de §6 feux)
- Fichiers : `shared/world.ts` (`makeProps`, `KIOSKS`, `BENCHES`, nouveaux tableaux), `shared/map-data.ts` + `tools/map/extract.py` (bornes, corbeilles, arceaux, arrêts, métro, caméras depuis `data-details/`), `client/src/scene.ts` (meshes), `client/test/sim.test.ts`.
- Faire : anneau de 70 → ~60 potelets blancs bas côté chaussée + ~200 bornes noires à bande blanche aux positions réelles (toujours renversables) ; musoirs, bornes hautes, Somaro ; corbeilles, arceaux, poteaux et abri de bus, 3 trémies de métro avec garde-corps, colonnes Morris, caméras, armoire ; retirer kiosques et bancs inventés ; feux enrichis (répétiteur + caisson piéton). Crédit « Ville de Paris » dans `README.md`.
- Fini quand : rien de solide sur la chaussée (test existant) ; ≤ +6 draw calls ; collisions des nouveaux objets vérifiées en voiture dans `shots.mjs`.
- Vérif : vitest (22 + nouveaux), shots, `multi.mjs` 17/17 (props partagés).
- Astuce : un `InstancedMesh` par famille, tous < 60 triangles.

**D-4 — Éclairage et dorures** (§6, §7, §8 colonnes, grilles)
- Fichiers : `client/src/scene.ts` (meshes lampes, obélisque, fontaines, enclos), `client/src/effects.ts` si les halos changent.
- Faire : réverbère famille A détaillé (fût cannelé, lanterne R4, socle), famille B à 3 lanternes aux angles, socles de colonnes rostrales à panneaux verts et plus d'or, verre sale ; pyramidion + pointe dorés métalliques, dorures du piédestal, enclos à pointes et palmettes dorées ; fontaines : figures brun-vert + or vif, mur de bassin à pilastres, pommes de pin, médaillons, option bassin à sec ; 5-8 halos sodium à l'ouest ; lanternes à console sur les façades nord.
- Fini quand : captures piéton au pied d'un réverbère, de la fontaine sud et de l'obélisque ; triangles ≤ 350k ; draw calls ≤ +4.
- Vérif : shots (jour) + une capture en mode nuit si disponible ; comparer visuellement aux notes (pas aux photos).
- Astuce : l'or = `MeshStandardMaterial` métallique partagé, une seule instance de matériau ; LOD existant des lampes gardé.

**D-5 — Usure, salissures et saison** (§8 patine, §9 drapeaux / grue / roue, §10, §11 usure)
- Fichiers : `client/src/scene.ts` (textures pavillons, balustrades, mur des Tuileries, `skyTexture`, arbres), `tools/map/extract.py` (hauteurs d'arbres depuis le CSV, optionnel).
- Faire : 2 guérites claires / 6 noircies, portes losangées, médaillons, balustrades à balustres instanciés avec coulures et 2-3 trous ; herbes, chewing-gums, tags abstraits, autocollants ; arbres nus à tailles inégales, charmilles, feuilles mortes et flaques cuites, ciel couvert et ombres longues ; drapeaux animés ; grue et grande roue en silhouettes (roue allumée le soir, désactivable après le 3 janvier) ; mur des Tuileries à niches et plaque METRO.
- Fini quand : la place lit « décembre » dans les shots ; la différence 2 / 6 guérites est visible de la chaussée ; triangles ≤ 350k.
- Vérif : shots jour et crépuscule ; perf guard non déclenché en émulation.
- Astuce : balustres en `InstancedMesh` à la place des boîtes, salissures peintes dans les textures des pavillons (256-512 px), roue et grue en billboards.

**D-6 — Couches temporaires** (§11 temporaire) — **fait le 18 déc. (branche `t16-d6`)** : 5 emprises Heras avec contenu, clôture du mur des Tuileries, panneau seul, tranchée du tunnel sud creusée avec glissières Jersey et tag rouge, 14 barrières Vauban renversables, 4 blocs de pierre ; drapeau `TEMP_LAYER`. Pas fait : emprise de la rue Royale (hors aire de jeu), tentes et tribune (mode événement), fourgons et barrière levante (hors boîte), barrières stockées enchaînées → `PLAN.md` B36, B37.
- Fichiers : `shared/world.ts` (props temporaires, renversables ou solides selon le cas), `client/src/scene.ts`, `shared/proto.ts` si partagés en multijoueur.
- Faire : clôtures Heras + plots aux 5 emprises de chantier, panneau grillagé seul au nord-est, 10-15 barrières Vauban de travers (nord, grille est), clôture le long de la balustrade est, tranchée du tunnel sud avec glissières et tag rouge, blocs de pierre aux entrées ; un drapeau `TEMP_LAYER` pour tout retirer d'un coup.
- Fini quand : aucune emprise ne coupe une file de circulation IA ; multi 17/17 ; ≤ +4 draw calls.
- Vérif : vitest, shots, multi.
- Astuce : un seul mesh de panneau grillagé instancié ; collisions par boîtes dans `STATICS`.

Dépendances : D-1 avant D-2 (même texture). Les éléments **en attente de T15** : surface de la demi-place est, ligne de jardinières + blocs, arbustes des bacs, potelets blancs côté est (D-1 et D-3 les prévoient en option ; T15 décide du tracé). **Recouvrement avec T7** (réalisme environnement 2) : D-4 et D-5 font la part « objets et textures » de T7 pour les lampes, fontaines, statues, balustrades ; T7 garde façades en relief, eau, voitures, végétation d'été et qualité générale des textures. Le refuge de l'orchestrateur : si T7 démarre d'abord, lui passer les sections 6-8 de ce document comme cahier des charges.

## 14. Questions ouvertes

1. Tracé exact de la ligne jardinières + blocs de granit fermant la demi-place est, et présence d'une piste cyclable peinte dessus (aucune photo datée sept.–déc. 2026 sur la place).
2. Les potelets blancs bas de 2025 sont-ils toujours là en décembre 2026, et sur quelle longueur ?
3. Bassin sud : en eau ou à sec en décembre ?
4. Style de chaque bouche de métro dans la boîte (garde-corps + mât ou simple totem « M »), escaliers mécaniques.
5. Couleur de nuit réelle des lanternes (2800 K selon l'inventaire, LED selon la presse).
6. Décor de Noël sur le Crillon (titres Flickr seulement) ; nuit : la grande roue est-elle vraiment visible depuis le terre-plein ?
7. Contenu réel des 5 emprises de chantier (clôtures, engins, surface ouverte ?).
8. Position d'une station de taxis, de sanisettes, d'un kiosque sur la place (aucune dans les données ; les plus proches sont hors boîte).
9. Les répétiteurs bas des feux ont-ils déjà été retirés ici ?
10. Hauteur des bordures du terre-plein (10 ou 15 cm) et décision B10 (ralentir ou bloquer les voitures).

## Commerces vus de la place

Relevé T552, 26 décembre 2026 ; règle : `lieux/enseignes.md` ; noms, tri, budgets et ordre : `lieux/commerces.md`. Rang **P** = vitrine profonde, **E** = enseigne et teintes propres, **T** = devanture teintée. Positions au nu du mur, en mètres ; longueurs à ±2 m, déduites des points du relevé et des photos. Teintes prises sur la photo, donc salies par son jour : à éclaircir au dessin. « charte » = façade non vue, couleurs connues de la marque. **Aucune devanture ne donne sur la place** : hôtel, ministère, cercles, ambassade. On ne voit que ceci, de loin et sous arcades ; les maisons de la rue Royale sont dans `details-royale-tuileries.md`. Sources : OpenStreetMap (ODbL, date du dernier passage), Panoramax (Ville de Paris / Immergis et nassigny, Licence Ouverte ; amicklew et benoitdd, CC BY-SA), photos regardées, aucune gardée.

| (x, y) | m | Métier | Réel | Jeu | Devanture, store, enseigne | Vitrine | Rang | Source |
|---|---|---|---|---|---|---|---|---|
| **Vus de la place** | | | | | | | | |
| (44, 172) | 8 | café | Café Lapérouse | Café Lapérousse | sous l'arcade de l'hôtel de l'est : lettres dorées, lauriers en bac, parasols | tables | E | OSM 04/26, façade non vue |
| (224, 186) | 12 | librairie | Smith&Son | Smith&Sun | sous les arcades de la rue de Rivoli, bois vert sombre | livres | T | OSM 09/26, façade non vue |
| (173 à 258, 186) | 85 | cafés, mode | Le Marly, Hilditch and Key et d'autres | (sans nom) | mêmes arcades, stores et fonds teintés | ordinaire | T | OSM 2023 à 2026 |

## Rive gauche et angle nord-ouest : ce que le jeu retient (T558, 26 déc.)

Repère du jeu (x vers l'est, y vers la rue Royale, m). Plans : OpenStreetMap ; hauteurs mesurées sur des vues Panoramax redressées (à 1 m près environ). Le lieu qui redessine un de ces édifices de près reprend ces chiffres, pour que rien ne saute quand il remplace le lointain. Constantes : `ORSAY`, `AMBASSADE`, `VRAIS` dans `client/src/decor/notables-loin.ts`. Teintes linéaires, avant la lumière cuite.

- **Musée d'Orsay** (way 63178753), maillage `orsay-loin`, replié avec `rive-loin` quand un lieu redessine la rive gauche. Façade de la Seine à y = −350,9 dans le jeu (`farBankY` − 14 + 1 ; relevé : −342 à −346), de x 528 à 716, 64 m de profondeur. Pavillons d'horloge à x 582 (20 m de large) et 705 (22 m), en saillie de 2,5 m. Sept baies à x 599,5, 614, 628,5, 644,6, 657,6, 672,2 et 686,7, larges de 9,8 m (relevé : 10,25), appui à 5 m, naissance de l'arc à 8,6 m, sommet à 13,5 m. Corniche à 17,5 m, faîte de la verrière à 30 m, centre des cadrans à 24 m (rayon du verre 4,2 m, cercle de pierre jusqu'à 5,3 m, fronton cintré jusqu'à 7,1 m), toits des pavillons à 35 m, flèches à 41,5 m. Hôtel de x 528 à 572 : mur à 20,5 m, comble à 24,3 m, neuf travées.
  Teintes : pierre `[0.8, 0.73, 0.6]`, moulures 1,1 à 1,25 fois plus claires, vitres `[0.25, 0.42, 0.46]`, ardoise `[0.3, 0.34, 0.42]`, zinc `[0.42, 0.47, 0.52]`, marquises `[0.62, 0.62, 0.6]`, verre du cadran `[0.09, 0.12, 0.17]`, chiffres et aiguilles `[1.1, 1.04, 0.91]`. La façade regarde le nord : lumière d'appoint `[0.36, 0.335, 0.285]`.
- **Voisins sur le quai** : immeubles ordinaires de x 430 à 527 et de 717 à 800, dans la ville lointaine (`lointain-ville`), 18 à 22,5 m. L'hôtel de Salm (Légion d'honneur) n'est pas dessiné.
- **Ambassade des États-Unis** (way 67106856) : façade sud à y = 189, de x −170 à −116, treize travées, quatre rangs de fenêtres (1,5, 6,5, 11,1 et 16,1 m), corniche à 14,8 m, balustrade à 20,2 m, avant-corps des cinq travées du milieu, porte en plein cintre au centre. Aile basse à l'ouest (7 m). Grille de (−197,8 ; 161,7) à (−117 ; 167), portail entre x −147 et −138,6. Pierre `[0.84, 0.79, 0.68]`.
- **Dôme des Invalides** : (−62 ; −1325), 107 m. De la place il est en partie derrière le fronton du palais Bourbon, comme en vrai ; du débouché du pont, le palais le cache.

