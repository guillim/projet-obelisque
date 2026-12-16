# Avancement

## 2026-12-15 — M0 + M1
Fait :
- Simulation 2D partagée : voiture arcade (dérapage au frein à main), collisions, limites, chrono du Tour. 7 tests unitaires verts.
- Client Three.js : décor provisoire de la place, voiture, caméra de poursuite, contrôles tactiles (joystick dynamique + 3 pédales), clavier de debug, son synthétisé, panneau de réglages avec export JSON, compteur i/s, résolution dynamique, écran « tourne ton téléphone ».
- Build en un seul fichier HTML (559 Ko, 145 Ko compressé), publié comme page d'essai.
- Captures Playwright (émulation iPhone paysage, rendu logiciel) : `qa/m1-*.jpg`. 49–65 draw calls, ~11 000 triangles, aucune erreur console.

Non vérifié (impossible sans téléphone) : fluidité réelle, plaisir de conduite, comportement tactile multi-doigts sur Safari iOS, son sur iOS.

Limites connues :
- Dimensions et décor provisoires (pas encore de données OpenStreetMap : sites bloqués dans l'environnement cloud).
- Marquages au sol flous de près (texture unique de 2048 px pour toute la place).
- Pas encore de manifeste web app ni de service worker (viendront avec le déploiement sur serveur en M2).
- Dépôt git local uniquement (accès GitHub invalide dans cet environnement).

Prochaine étape : essai sur iPhone → intégrer les réglages renvoyés → M2.

## 2026-12-15 (soir) — essai humain n° 1 validé + mode à pied
- Essai iPhone n° 1 : « incroyable fluidité », conduite et gameplay validés ; réglages par défaut conservés.
- Ajouté : personnage à pied (simulation 2D, animation de marche par code, caméra au pouce droit avec recentrage automatique), monter / sortir avec fondu, 3 voitures, chocs entre voitures, réglages « À pied ». 10 tests verts.
- Écart au plan : personnage en volumes simples animé par code au lieu d'un modèle riggé CC0 (sites d'assets inaccessibles depuis le cloud ; cohérent avec le style maquette, à réévaluer en M4).
- Draw calls : jusqu'à 101 à pied (voitures et personnage non fusionnés) — à fusionner avant d'ajouter d'autres joueurs.
- Non vérifié sur téléphone : contrôles à pied, bouton MONTER / SORTIR.
- Bloquant pour le multijoueur : accès GitHub + serveur.

## 2026-12-16 — essai humain n° 2 (à pied) validé + M2 multijoueur
- Essai iPhone : marche, caméra, MONTER / SORTIR et fluidité validés.
- M2 construit : serveur relais (`ws`, 200 lignes) qui sert aussi la page ; pseudos, salles de 12, joueurs visibles à pied et en voiture avec étiquette, voitures partagées (une seule personne par voiture), voitures libres poussées synchronisées, classement des tours, reconnexion automatique avec reprise de sa voiture.
- Écart au plan : relais maison avec `ws` au lieu de Colyseus (le modèle « chaque client fait autorité » n'utilise rien de Colyseus ; moins de dépendances et d'API à risque).
- Maillages fusionnés : 5 draw calls par voiture, 6 par personnage ; 44 draw calls avec 3 joueurs et 6 voitures.
- Tests : 10 tests unitaires ; `multi.mjs` 10/10 (3 clients, écart de position vu ≈ 2 m à 12 m/s, soit ~180 ms de retard d'affichage ; redémarrage du serveur → reconnexion) ; 12 bots → 7 Ko/s reçus par joueur, CPU serveur négligeable.
- Non vérifié : sur de vrais téléphones et un vrai réseau mobile (latence, coupures 4G), chocs entre deux voitures de joueurs (chacun rebondit de son côté, sans arbitre).
- Pas encore fait de M3 : jeu du chat, emojis, mini-carte. Pas de manifeste web app / icône.
- Bloquant : push GitHub refusé (application GitHub Claude non installée sur le dépôt) → pas de déploiement possible depuis le cloud.

## 2026-12-16 (nuit) — refonte graphique + câlin
- Demande : aller beaucoup plus loin en réalisme en gardant la fluidité ; ajouter un câlin entre joueurs (5 s de léthargie, cœurs).
- Graphismes (tout en code, aucun fichier externe) : sol pavé net de près (grande texture × pavés répétés dans le shader), ombres du décor peintes et adoucies, une ombre dynamique 1024 px qui suit le joueur, ciel avec soleil et nuages servant de carte de reflets, palais à arcades / colonnade / frontons / balustrade, rue bordée d'immeubles, obélisque gravé à pointe dorée, fontaines tournées avec eau réfléchissante et jets animés, colonnes rostrales, pavillons et statues, chevaux cabrés, grilles, alignements d'arbres, fleuve, silhouettes lointaines (temple, palais, arc, tour). Voitures profilées à peinture réfléchissante (3 types), personnages arrondis.
- Garde-fous de fluidité : résolution dynamique, puis coupure automatique de l'ombre dynamique si les i/s restent bas.
- Mesures (émulation) : 31 à 118 draw calls selon la vue, ~100 000 triangles. NON MESURÉ sur iPhone : c'est le point à vérifier en premier.
- Câlin : bouton à moins de 2,3 m d'un joueur à pied ; cible ralentie à 12 % pendant 5 s, ne peut pas monter en voiture ; cœurs visibles par tous ; délai de 8 s entre deux câlins et 5 s d'immunité après la léthargie (validés par le serveur). Hors ligne : un mannequin d'entraînement qui rend le câlin.
- Tests : 10 unitaires, multi.mjs 15/15 (dont câlin à trois), y compris avec la variante légère du client.
- Déploiement : toujours bloqué. Sans push GitHub, le seul autre chemin (script de premier démarrage du serveur) exigerait de recopier ~57 Ko de données à la main dans un appel d'outil : écarté car non fiable.
- Limites visuelles honnêtes : ce n'est pas du photoréalisme. Sculptures et voitures restent stylisées ; dimensions de la place toujours provisoires (données ouvertes inaccessibles d'ici).

## 2026-12-16 01h — essai iPhone : « fluidité parfaite » ; passe autonome n° 1 (option B, solo)
- Circulation : 12 voitures automatiques sur deux voies autour du terre-plein (3 draw calls en tout), freinent derrière un obstacle, repartent ; le joueur rebondit dessus. Locale à chaque téléphone (pas encore synchronisée en réseau).
- Dérapage : fumée de pneus et traces au sol.
- Mini-carte (terre-plein, fontaines, ligne de départ, voitures, joueurs, moi).
- Réalisme : sol en matériau physique (reflet du soleil rasant, rugosité variable par pavé), texture du sol portée à 3072 px, vaguelettes animées sur les fontaines et le fleuve, potelets, feux tricolores, passages de roue, montants et rétroviseurs, vignettage.
- Voitures garées déplacées hors des voies. Tests : 12 unitaires, multi 15/15.
- Mesures (émulation) : ≤ 115 draw calls, ≤ 135 000 triangles. À revérifier sur iPhone.
- Suite prévue (passes autonomes) : piétons d'ambiance, façades en relief, carrosseries plus galbées, ambiance sonore, phares, synchronisation de la circulation.

## 2026-12-16 01h30 — passe autonome n° 2
- Promeneurs : 36 piétons d'ambiance instanciés (6 draw calls) sur le terre-plein et les trottoirs ; ils flânent, s'écartent des joueurs et pressent le pas devant une voiture. Locaux à chaque téléphone.
- Façades en relief : piles entre les arcades, modillons sous la corniche, lucarnes, cheminées, balustrade ajourée.
- Carrosseries au profil lissé (courbes), flancs plus arrondis.
- Son : rumeur de ville, bruissement des fontaines selon la distance, klaxon du joueur (bouton en voiture), voitures bloquées qui klaxonnent.
- Circulation en réseau : simulée par le serveur et diffusée dans les instantanés ; les téléphones s'y recalent en douceur.
- Tests : 13 unitaires, multi 15/15. Émulation : ≤ 133 draw calls, ≤ 180 000 triangles (à vérifier sur iPhone : c'est la version la plus lourde à ce jour).

## 2026-12-16 08h — passe autonome n° 3 (dernière de la série)
- Note : la passe 2 était prête vers 1h30 mais sa publication est restée en attente ~7 h ; une seule passe a donc tourné pendant la nuit.
- Lumière : halo du soleil, lueur des lanternes, phares et feux arrière en halos (2 draw calls pour le tout), vitrages des façades réfléchissants (carte rugosité/métal assortie aux textures).
- Décor : pelouses sous les arbres, bancs, kiosques.
- Foule : tailles variées (0,90 à 1,08).
- Garde-fous de fluidité, dans l'ordre : résolution, puis ombre dynamique, puis foule réduite à 12.
- Tests : 13 unitaires, multi 15/15. Émulation : ≤ 140 draw calls, ≤ 181 000 triangles.
- Pas fait : manifeste web app / icône (inutile tant que le jeu n'est pas servi par son propre serveur).
- Arrêt des passes automatiques : la suite dépend de retours sur iPhone (fluidité de la version alourdie) et de l'accès GitHub pour la mise en ligne.

## 2026-12-16 08h30 — retour iPhone : fluidité toujours parfaite ; demande : plus rien ne doit être traversé
- Promeneurs percutés : projetés (vitesse héritée du choc, saut, chute), restent au sol 3 à 5 s puis se relèvent et regagnent leur zone. À très faible allure ils sont simplement repoussés. À pied, on les bouscule (ils cèdent).
- Joueurs à pied percutés par une voiture : le choc est relayé par le serveur (message `hit`), la victime se projette elle-même et diffuse sa pose (bascule, hauteur) aux autres. Le mannequin hors ligne réagit pareil. À pied, on peut aussi être renversé par la circulation.
- Mobilier : tout ce qui est visible dans la zone jouable a un volume de collision (réverbères du pourtour, bancs, kiosques, grille de l'obélisque). Potelets et feux tricolores : solides à faible vitesse, couchés au-delà de 18 km/h (la voiture perd de la vitesse).
- Les joueurs à pied ne se traversent plus entre eux.
- Tests : 16 unitaires, multi 15/15. NON TESTÉ de bout en bout : le relais `hit` entre deux vrais clients (seulement le mannequin en local).
- Limites : mobilier renversé et promeneurs restent locaux à chaque téléphone ; il reste un mur invisible ~6 m devant les façades nord et aux limites de la carte.

## 2026-12-16 09h — option C (solo, sans dépendance)
- Défi des pièces d'or : 14 pièces sur la place, chrono dès la première, record conservé sur l'appareil, pièces visibles sur la mini-carte, tintement.
- Jeu du chat (en ligne, dès 2 joueurs) : désigné par le serveur, passe au contact (1,4 m à pied, 3,4 m si une voiture est en jeu), 3 s de délai, pas de retour à l'envoyeur pendant 6 s ; couronne au-dessus du chat, bandeau à l'écran.
- Mobilier renversé partagé entre joueurs (mémorisé par salle, renvoyé aux nouveaux arrivants).
- Bug serveur corrigé : après un saut de position refusé (anti-téléportation), le joueur restait figé pour les autres indéfiniment ; un saut qui persiste est maintenant accepté.
- Correction d'une affirmation précédente : il n'y a pas de « mur invisible » devant les façades, les limites de la carte sont matérialisées par des murets bas.
- Tests : 16 unitaires, multi 17/17 (dont chat désigné et transmis).
- Restent locaux à chaque téléphone : promeneurs, pièces d'or.

## Passe personnages (16 déc.)
- `client/src/people.ts` : 10 profils originaux, visages peints (atlas), corps articulé (bassin, torse, tête, bras et avant-bras, cuisses et tibias), cinématique de marche, course, câlin, léthargie, chute.
- Tous les humains (joueur, mannequin, autres joueurs, 36 promeneurs) passent par ce rendu instancié ; profil tiré au hasard, couleur de haut variable ; `pf` ajouté au protocole.
- Vérifié : 16 tests unitaires, 17/17 multijoueur émulé, ≤ 139 appels de dessin, ~365k triangles (contre 186k avant). Non vérifié sur iPhone réel.

## Passe personnages 2 (16 déc.) — vrais corps humains
- Source : maillage de base, cibles de morphologie et squelette « game_engine » de MakeHuman / MPFB2 (dépôt GitHub, données CC0).
- `tools/humans/bake.py` : 10 morphologies, vêtements par gonflement lissé du corps, chaussures (enveloppe convexe du pied), coiffures, lunettes,
  textures peintes par code dans l'espace 3D (corps 1024, visage 512), simplification partagée (meshoptimizer) en deux niveaux : ~11 700 et ~3 700 triangles.
- `tools/humans/pack.py` → `client/src/humans-data.ts` (2,5 Mo). Régénérer : `python3 bake.py && python3 pack.py` (demande le clone de mpfb2 dans /home/claude/mh).
- `client/src/people.ts` : skinning instancié (matrices des 22 os dans une texture flottante, une ligne par personne), animation calculée, pieds posés au sol.
- Résolution : plafond du ratio de pixels porté de 1,5 à 2 (le garde-fou dynamique reste).
- Vérifié : 16 tests unitaires, 17/17 multijoueur émulé, ≤ 121 appels de dessin, 325–360k triangles. Page : 3,2 Mo (1,9 Mo compressée). Non vérifié sur iPhone.

## T6 — place aux dimensions réelles (16 déc.)
- Source : OpenStreetMap, API 0.6, emprise `2.3170,48.8632,2.3255,48.8680` (3,6 Mo, non versionné : `python3 tools/map/extract.py --fetch`). Overpass non utilisé. Licence ODbL, crédit dans `README.md` et sur l'écran d'accueil.
- `tools/map/extract.py` (bibliothèque standard ; `--preview` demande matplotlib) → `tools/map/concorde.json`, `shared/map-data.ts` (généré, 21 Ko), `tools/map/preview.png`. Lancer avec `python3 -I`.
- Repère : origine = centre de l'obélisque ; y = axe fontaine des Mers → fontaine des Fleuves → rue Royale ; rotation de 25,83° par rapport au nord géographique (`ROT_DEG`). Le « nord » du jeu reste le côté des palais.
- Avant → après : emprise 360 × 210 m → 213 × 344 m (l'ancienne carte avait le grand axe est-ouest, la vraie place l'a nord-sud) ; terre-plein 68 × 156 → 30,2 × 157,8 m ; fontaines à ±52 m, rayon 9,5 → ±63,8 m, rayon 7,7 ; pavillons (±150, ±60) et (±112, ±92) → (±85, ±87) et (±67, ±121) ; façades à y = 111 → 174,8 ; rue Royale large de 30 → 23 m ; berge à y = −182, pont large de 38 m.
- `shared/world.ts` : `WORLD`, `ISLAND` (stade simplifié de l'îlot réel), `BLOCKS` (8 anciens fossés, contours réels), `EDGE` (trottoirs et ouvertures), `surfaceAt()`, `laneDist()`, `LANES` (files à 31 et 45 m de l'axe, comme les deux files réelles de l'anneau), `ROSTRAL` (10 relevées + 2 par symétrie à l'ouest), `BALUSTRADES` (8, collisions), `EDGE_LAMPS` (204 candélabres réels, aucun ne tombait sur une file du jeu), `PED_ZONES` (13 zones : terre-plein, 8 fossés, trottoirs nord et sud). Feux : positions réelles hors files, un par carrefour.
- `shared/proto.ts` : 6 voitures garées le long du terre-plein et des fossés, 14 pièces replacées. `shared/peds.ts` : zones lues dans `PED_ZONES`.
- `client/src/scene.ts` : texture du sol en portrait (2 000 × 3 072 au lieu de 3 072 × 1 792), fossés et îlot peints d'après les contours réels, fontaines à l'échelle, balustrades (1 maillage), candélabres légers (1 maillage instancié, ~60 triangles), palais et rue Royale recalés, quai, pont et fleuve aux cotes relevées, mur des terrasses des Tuileries à l'est, grilles à l'ouest, chevaux aux positions relevées, 380 arbres aux positions réelles (les plus proches de la place). Mini-carte en portrait (70 × 113 px) avec les fossés.
- Tests déplacés parce qu'ils codaient d'anciennes coordonnées : `sim.test.ts` (lignes droites le long de la voie ouest, rayon du tour 60 → 40 m, fontaine lue dans la donnée, zones de promeneurs vérifiées par `surfaceAt`), `shots.mjs` (points de vue, + `v2-est`, `v2-fosse`, `v5-dessus`), `shot1.mjs`, `cast.mjs` (alignement déplacé dans un fossé), `multi.mjs` (deux positions). 3 tests ajoutés sur la carte (dimensions, voitures garées / apparitions / pièces hors files et hors obstacles, mobilier hors files).
- Vérifié en émulation : tsc, 19 tests unitaires, shots et cast sans erreur de page, 44 à 126 appels de dessin, 290 à 352k triangles en jeu, multi 17/17. Non vérifié sur iPhone : fluidité avec 250 volumes de collision (contre ~110) et la nouvelle texture de sol.
- Approximations : bancs et kiosques absents de la donnée (gardés pour le jeu) ; anneau de circulation complet alors que la moitié est est piétonne dans OSM ; chevaux de l'est par symétrie ; intérieur des fossés à plat (pas de dénivelé) ; trottoirs du pourtour en bandes droites ; arbres limités aux 380 plus proches ; le « v2-calin » des captures reste sans câlin (mannequin au sol à ce moment-là, comme avant).

## T6 — corrections après relecture (16 déc.)
- Bordures : `tools/map/extract.py` sort maintenant `OSM_ISLETS` (3 aires piétonnes fermées relevées : terre-plein nord-ouest, refuge de l'avenue Gabriel, refuge de l'entrée du pont) et `OSM_REF.kerbs`. Sud : bord nord des deux promenades du quai relevées comme surfaces, y = −144 (au lieu de −164) ; la voie Georges-Pompidou réelle passe dessous (`tunnel`, `layer=-1`), donc tout le sud de la bordure est une promenade, sauf l'accès au pont. Est : aucune surface relevée ; bordure droite à x = 101,2, soit 0,9 m devant le candélabre le plus à l'ouest de la file des Tuileries (au lieu de 103,5). Nord et ouest inchangés. `surfaceAt()` rend « walk » dans les refuges ; nouvelle fonction `offRoad(x, y, r)`.
- Candélabres : 204 relevés → 185 solides (`EDGE_LAMPS` : dans l'aire de jeu, pied du fût hors chaussée), 15 de décor sans collision (`SCENERY_LAMPS`, jardin derrière la grille ouest, visibles à travers), 4 abandonnés : 3 tombaient dans le mur des terrasses à l'est (x ≥ 106,87, invisibles), 1 sur la chaussée d'une bretelle de tunnel (−92,98 ; −128,06). Avant : 26 sur la chaussée, 18 hors de `WORLD` avec un volume de collision mort.
- Feux : dans OSM un feu est un nœud de l'axe de la chaussée. Chacun est reporté 0,5 m à l'intérieur de la bordure la plus proche (`toKerb`, 9 m au plus, sinon abandonné), à plus de 4,5 m d'une voiture garée, un par carrefour (5 m). 16 → 12 feux, tous sur trottoir, fossé, refuge ou terre-plein ; les deux du milieu de l'anneau et celui voisin de la voiture garée (−19,5 ; 34) ont disparu.
- Potelets : posés le long du contour réel `OSM_ISLAND`, 0,35 m en retrait de la bordure, tous les 4,2 m, pas à moins de 0,9 m d'un candélabre : 84 → 70. La liste commence toujours le long du bord est (les captures et un test s'en servent).
- Bancs des fossés : position calculée depuis la balustrade (dossier à 2 cm de la pierre) ; l'interstice de 0,77 m (ouest) et 0,98 m (est) a disparu.
- Traînées sombres de `qa/v2-fosse.jpg` : c'étaient les ombres des candélabres. Un fût de 14 cm était dessiné dans la couche d'ombres au quart de résolution (2,3 px/m), où il bavait en bande d'environ 0,9 m de large sur 13 m de long. Elles sont maintenant tracées en pleine résolution (trait de 1,5 px, opacité 0,2, tache de la lanterne au bout). Le quadrillage clair qui reste est celui des joints de dalles (2,5 m), voulu.
- Tests : 3 ajoutés dans `sim.test.ts` (22 au total) : aucun volume fixe ni mobilier renversable sur la chaussée ou hors de `WORLD` ; potelets sur le contour réel et feux en bordure, loin des voitures ; candélabres de décor sans collision et bancs sans interstice de 5 cm à 1,2 m. Vérifié par mutation : remettre les candélabres ou les potelets comme avant fait échouer les trois.
- Vérifié en émulation : tsc, 22 tests, shots et cast sans erreur de page (44 à 126 appels de dessin, 290 à 349k triangles), multi 17/17. Images regardées : `v2-sud`, `v2-fosse`, `v5-dessus`, `v2-depart`. Non vérifié sur iPhone.
- Reste approximatif : bordures du pourtour en lignes droites ; trottoir nord plus large que le vrai ; mini-carte et Tour sur le stade simplifié (B12).

## T2 — animations par clips (16 déc.)
- Source : « Universal Animation Library » 1 et 2 de Quaternius (CC0), téléchargées depuis opengameart.org dans `tools/anim/data/` (ignoré par git, jamais embarqué). Les deux packs ont le même squelette (pose de liaison en T, face à +z, 65 os avec les doigts), nommé à la Rigify dans le 1 (`DEF-…`) et à l'Unreal dans le 2.
- Outil : `tools/anim/glb.py` (lecteur glTF binaire, numpy seul), `retarget.py`, `preview.py` (planches en bâtons, `--preview dossier`, `--all` pour voir des clips candidats sans les embarquer). Lancer avec `python3 -I retarget.py`.
- Recalage : pour chaque os, rotation monde du clip relative à la pose en T de la source, passée dans le repère du jeu (avant +x). Le client la compose avec une correction fixe par profil (`corr` dans `people.ts`) : le plus petit arc qui amène la direction de repos de notre os (pose en A de MakeHuman) sur celle de la source (`ANIM.dirs`), pour bras, avant-bras, cuisses, jambes et pieds ; mains et orteils reprennent celle de l'os parent. On recale donc des rotations, les proportions de chaque profil sont gardées. Doigts abandonnés.
- Écarts de squelette corrigés dans l'outil : notre `spine_03` porte toute la cage thoracique (34 cm) alors que celui de la source n'en est que le haut (17 cm) et porte seul le dos rond du mannequin → moyenne des deux vertèbres source, sinon tout le buste penche de 15° ; roulis des mains de 24° (mesuré sur le maillage de base MakeHuman), dont 12° portés par l'avant-bras ; tête relevée de 6°.
- Retouches par clip (options de `CLIPS`) : `bras:adduction,balancier,coude` dans le repère du buste, `buste:redressement,tête`, `jambes:fraction gardée`. Mesuré sur la source : marche coude 32–41°, bras écartés de 14–22° ; sprint bras écartés de 27–45°, buste penché de 45° ; attentes en garde de combat. Après retouche : marche coude 18–27°, écart 7–14°, balancier −12…+15° ; course écart 7–25°, coude 85–100°, buste à 20–25° ; attentes pieds resserrés (35 % de la rotation des jambes).
- Données : par image 22 rotations (x, y, z en entiers 16 bits, w ≥ 0 reconstruit), bassin (x, y, z en hauteurs de hanche) et garde au sol du pied le plus bas ; 70 entiers par image. Attentes à 12 images/s, marche 24, course 36, relevé 20. 7 clips, 199 images, `anim-data.ts` 38 Ko. Page 3 201 669 → 3 241 047 octets.
- Client (`people.ts`, `pose()`) : état par personne (cycle, vitesse lissée, dernière position, chute). Le cycle avance de distance parcourue ÷ foulée ; foulée = vitesse naturelle du clip (vitesse de recul du pied d'appui, mesurée par l'outil : marche 1,13 m/s, sprint 6,61 m/s pour une hanche à 0,917 m) × durée × hauteur de hanche du profil. Marche seule jusqu'à 1,6 × sa vitesse naturelle, course seule au-dessus de 0,78 × la sienne, fondu entre les deux ; les deux clips sont recalés en phase (pied gauche en avant à 0). Attente ↔ marche fondue sur la vitesse. Appui : debout, le pied le plus bas est posé à la garde au sol voulue par le clip (la phase d'envol de la course est gardée) ; allongé, aucun os ne passe sous le sol (rayon par os).
- Renversé : `tilt` qui monte → fondu vers la première image de `LayToIdle` (allongé sur le dos) ; quand `tilt` redescend, le clip se joue sur l'horloge de `people.ts` à 1,5× (≈ 1 s), s'efface si la personne repart vite. La racine n'est plus basculée. Une chute de `tilt` de plus de 0,5 rad en une image est prise pour une remise à zéro (tests).
- Câlin : bras calculés comme avant, en fondu (≈ 0,2 s) sur la pose du clip. Torpeur : 30 % de `Zombie_Idle_Loop` (à 55 % la personne était pliée en deux).
- Écartés : `Jog_Fwd_Loop` (vitesse naturelle 5,85 m/s, foulée bondissante de 5,4 m, rebond de 24 cm) ; `Death01` (chute lente sur place, sans rapport avec un choc de voiture) ; `Idle_TalkingPhone_Loop` (main à l'oreille sans téléphone).
- `Pose` inchangée ; `phase` n'est plus lue (B13). `People.debug(i, cycle, up?)` ajouté pour les tests. Protocole, `shared/` et `main.ts` non modifiés.
- Tests : `test/cast.mjs` met en scène directement `people.pose` (8 exemplaires du même profil à 8 instants du cycle = une séquence par image) : `p-seq-marche-*`, `p-seq-course-*` (profil, face, dos, et profil féminin), `p-seq-trot-profil` (3,4 m/s, fondu), `p-seq-attente`, `p-calin`, `p-calin-face`, `p-torpeur`, `p-au-sol`, `p-seq-releve`. `test/anim.mjs` : jeu avancé image par image pendant 3 s puis vue du promeneur le plus rapide (`p-direct-promeneur`), et coût de 50 poses (0,2 ms sous Chrome de bureau). En mode test les rendus s'enchaînent en quelques ms : la vitesse lissée ne suit pas, d'où `debug()`.
- Vérifié en émulation : tsc, 22 tests, shots et cast sans erreur de page (44 à 125 appels de dessin, 292 à 351k triangles), multi 17/17. Images regardées : toutes les `p-seq-*`, `p-au-sol`, `p-calin`, `p-torpeur`, `p-direct-promeneur`, `v3-choc-pieton`, `v3-pieton-au-sol`. Non vérifié sur iPhone ; le glissement des pieds entre 2 et 5 m/s n'est pas mesuré.
- Limites : mains ouvertes et doigts à plat (pas d'os de doigts) ; pas de clip de chute, ni de virage, ni de départ/arrêt ; le relevé dure 0,4 s de plus que l'immobilisation de la simulation (B15).

## T2 — corrections après relecture (16 déc.)
- Mains (`tools/humans/bake.py`, `relax_hands`) : avant la fusion des poids des doigts dans l'os de la main, les doigts sont posés avec le squelette complet « game_engine » : phalanges fléchies (index 12/20/11° … auriculaire 24/27/15°), doigts ramenés à 80 % vers la direction du majeur, pouce tourné de 24° vers l'index, et main réalignée sur l'avant-bras (au repos MakeHuman elle est fléchie de 14,5°). Appliqué aux 10 profils et à la forme qui sert à la simplification. Nombre de triangles inchangé.
- Poignets (`retarget.py`, `wrists`) : dans le squelette source la torsion paume-vers-le-bas est portée par l'os de la main seul ; 65 % sont reportés sur l'avant-bras, et la cassure du poignet est plafonnée à 22°. Roulis des mains recalé à l'œil sur la nouvelle main (`HAND_ROLL` −20°, option `paume:` par clip pour les bras qui pendent).
- Bras de marche, de trot et de course : réécrits dans le repère du buste (`swing`, option `balancier:arrière,avant,coude arrière,coude avant,écart,rentrée`), calés sur la phase des bras du clip. Marche −24…+20°, coude 12…36°. Course −58…+16°, coude 80…112°, avant-bras rentré de 20° quand la main est devant. Sur les 8 images de `p-seq-course-profil`, une main est derrière la ligne du buste dans 4 images (mesure : −8, −12, −11, −10 cm), 6 à l'œil.
- Jambes (`steps`, option `pas:levée,foulée,rebond,hauteur,écart`) : cinématique inverse à deux os sur le squelette du profil 0, à partir des trajectoires de chevilles du clip. Genou dans le plan hanche-cheville tourné vers l'avant (il reste au-dessus du pied), levée du pied réduite (marche 0,5 : le genou ne monte plus à 88°), bassin relevé (course : creux de 13 cm → 6 à 8 cm), cheville à 8,5–10,5 cm de l'axe au moins. Le point d'appui (talon ou avant du pied, le plus bas) recule à vitesse constante, la même pour les deux pieds : c'est la vitesse naturelle écrite dans `anim-data.ts` (marche 1,10, trot 3,42, course 6,25 m/s pour le profil 0), mesurée maintenant sur notre squelette et plus sur celui de la source (l'ancienne médiane sous-estimait le sprint de 25 %).
- Posture (`upright`, option `dos:fraction`) : on ne garde qu'une fraction de l'inclinaison avant du bassin, de la colonne, du cou et de la tête. Mesuré sur la source : sprint bassin 22,7°, buste 41° ; marche buste 11°, cou 12°. Après : course buste 12°, trot 8°, marche 4°.
- Trot : dérivé de `Sprint_Loop` (foulée × 0,54, levée × 0,5), même cadence que le sprint (180 pas/min), donc fondu trot ↔ course sans glissement. `Jog_Fwd_Loop` reste écarté : 129 pas/min à sa vitesse, cuisse à 77°, creux de 21 cm.
- Attente bras croisés : `bras:0,-15,-12` (avant-bras descendus du niveau des clavicules au milieu du buste). Pose allongée (`settle`) : tant que le bassin est au sol, coudes puis poignets tombent jusqu'au sol ; rayon du tronc pour l'appui au sol 10,5 → 9 cm (client et outil).
- Client (`people.ts`) : trois allures (marche / trot / course) fondues sur la vitesse, seuils relatifs aux vitesses naturelles (1,55 vM → 0,74 vT ; 1,3 vT → 0,86 vC) ; avant-bras du câlin tournés vers l'intérieur ; `People.probe(i)` (articulations de la dernière pose, pour les tests). `Pose`, `shared/`, protocole et carte non modifiés.
- Tests : `__game.clock(ms | null)` dans `main.ts` fixe l'horloge des rendus de test (câlin, relevé, léthargie reproductibles). `shots.mjs` : `v2-course-dos` (joueur à 6,2 m/s, caméra du jeu), `v2-calin` et `v2-calin-profil` (le Mannequin est remis debout et tourné vers le joueur ; avant, `near` valait −1 parce que le test précédent l'avait renversé plus loin). `cast.mjs` : chaque personnage d'une séquence est tourné par rapport à la caméra (vrai profil, vraie face, vrai dos), image recadrée sur la bande utile à 3×, séquences de trot, `p-mains`. `anim.mjs` : glissement des pieds de 1 à 6,2 m/s. `tools/anim/mesure.py` : tableau par image (coude, bras, mains par rapport au buste, cuisses, genoux, bassin).
- Glissement mesuré dans la page (vitesse horizontale du point d'appui tant que le pied porte) : moyenne 0,08 à 0,23 m/s selon la vitesse (pire : 0,23 m/s à 6,2 m/s) ; 95e centile 0,6 à 1,45 m/s, sur les images isolées de la pose et du décollage du pied. Avant correction du calcul de vitesse naturelle : 2 m/s en moyenne à 6 m/s.
- Page : 3 241 047 → 3 249 670 octets (+8,6 Ko : un clip de plus). Coût : 0,19 ms pour 50 poses (Chrome de bureau).
- Vérifié en émulation : tsc, 22 tests, shots, cast et anim sans erreur de page (44 à 125 appels de dessin, 290 à 353k triangles), multi 17/17. Images regardées : `p-seq-course-profil/face/dos`, `p-seq-trot-profil`, `p-seq-marche-profil/face`, `p-seq-attente`, `p-mains`, `p-au-sol`, `p-seq-releve`, `v2-calin-profil`, `v2-course-dos`. Non vérifié sur iPhone.
- Limites : une seule forme de main (pas de poing fermé en course) ; en attente les paumes regardent un peu vers l'arrière ; allongé, les jambes restent légèrement au-dessus du sol ; le fondu marche ↔ trot (1,7 à 2,7 m/s) n'est pas un vrai clip ; pendant un câlin personne ne se tourne vers l'autre (B16).

## T1 — personnages, passe visuelle 3 (16 déc.)

Tout se passe dans `tools/humans/bake.py` (+ `profiles.json`), avec un petit changement de format lu par `client/src/people.ts`.

- **Coupe des vêtements** (`widen_limbs`, `drape`, puis détente dans `build`) : le tissu reste la surface du corps déplacée, mais (a) le haut tombe droit : sur une grille azimut × hauteur du torse, le rayon horizontal ne peut que décroître lentement vers le bas (maximum courant depuis l'aisselle) ; (b) la jambe du pantalon est ramenée vers une jambe droite entre la mi-cuisse et l'ourlet (rayon moyen par tranche le long de la chaîne hanche-genou-cheville) ; (c) la manche est élargie autour de l'axe du bras. Clés par profil : `top` et `leg` (0 = ajusté, 1 = ample). Le lissage de Laplace simple rétrécissait les membres d'environ 1 % par itération (d'où l'effet « legging ») : remplacé par un lissage de Taubin (0,55 / −0,57, 18 passes), précédé sur le torse d'un lissage gaussien dans l'espace (σ = 3 cm, 48 voisins) parce que les arêtes très serrées de la poitrine laissaient passer le relief fin ; le plancher « tissu au-dessus de la peau » est mesuré contre ce torse lissé. Bas du haut descendu de 3,5 cm (`HEM = PEL − 0,2`).
- **Revers** (`contour`, `cuffs`) : à chaque ourlet (manche, bas du haut, bas de jambe) les arêtes du maillage de base coupées par l'iso-ligne (paramètre le long du membre, ou hauteur) donnent un anneau de points sur la peau ; quatre rangs : haut (sous le tissu), bord extérieur à la distance réelle du tissu (lue sur une bande de sommets en amont, lissée le long de l'anneau), puis lèvre sombre qui revient vers la peau. Poids d'os interpolés sur l'arête, donc l'anneau suit l'animation. Teinte unie prise dans des échantillons de la carte (tissu, tissu sombre) ; la peinture du vêtement fond vers cette teinte près des ourlets. Un anneau au col a été essayé puis retiré (fragments autour du cou) : le col est une ligne nette (champ `collar`, ouvert vers le haut, plus serré sur la nuque).
- **Chaussures** (`shoes`) : 11 sections le long du pied (largeur, hauteur et centre mesurés sur le pied du profil), profil de section à 11 points avec semelle claire, bouts arrondis ; poids repris des sommets du pied les plus proches. Le pied « enveloppe convexe » reste dessous (seul visible de loin) ; sa simplification passe de 10 % à 5 %.
- **Chevelure** (`hair_shell`) : coque paramétrique construite sur la tête de base (rayon du crâne par moyenne gaussienne des directions, oreilles exclues par la normale), du bord de la chevelure au sommet, épaisseur selon le style (court : plus épais dessus, bord fin ; long : rideau de 3 rangs jusqu'aux épaules, double face ; chignon : coque fine + sphère), touffes par bruit, frange décalée au hasard, raie (`part`), cheveux crépus (`curl`). Portée sur chaque profil par le déplacement des sommets de tête voisins. Second niveau de détail : une maille sur deux de la même grille. Échantillon de cheveux déplacé en haut à droite de la carte (356 × 112 px au lieu de 120 × 180).
- **Visages** : `details` applique d'abord les traits du profil (`face` : cibles MakeHuman nommées, poids 0,2 à 0,7), puis 8 cibles au hasard à faible poids (les cibles d'angle des sourcils et du cou sont exclues : elles donnaient l'air fâché). **Relief cuit** : par profil, courbure fine (Laplacien · normale) + creux larges (écart au maillage lissé), portés dans les deux cartes par interpolation sur les 6 sommets voisins de chaque pixel ; les creux sont assombris et réchauffés. Taches de rousseur (`freckles`).
- **Tissus** (dans `paint`) : coutures de côté et d'entrejambe, poches arrière, braguette, plis au genou et sur la chaussure, cuisses délavées, bord-côte du col, motifs du haut (`pat` : 1 rayures, 2 manches contrastées, 3 patte boutonnée, 4 bande de poitrine). Les rayures suivent la hauteur réelle du tissu (déplacement vertical du profil interpolé par pixel).
- **Format** (`humans-data.ts`, lu par `people.ts`) : les ajouts sont des sommets propres au profil ; leurs triangles sont des blocs en indices locaux, dédoublonnés entre profils (`META.eblocks`, `eparts` = [premier sommet, bloc près, bloc loin ou −1]) ; UV des ajouts sur 8 bits ; poids sur 2 os pour les `nES` premiers ajouts (revers, chaussures), les autres sont rigides sur la tête. Le masque du haut est dilaté d'un pixel (plus de liseré blanc aux ourlets).
- **Coût** : près 12 030 à 13 034 triangles par profil (avant 11 702 à 12 782), loin 3 764 à 4 472 (avant 3 668 à 4 748) ; corps simplifié à 45 % au lieu de 50 %. Page 3 249 670 → 3 332 602 octets (+83 Ko) : binaire +65 Ko, cartes du corps en JPEG qualité 80 au lieu de 84. Un appel de dessin par profil et par niveau, comme avant.
- **Vérifié en émulation** : tsc, 22 tests, shots (44 à 126 appels, 288 à 349k triangles), cast, anim, looks sans erreur de page, multi 17/17. Images regardées à chaque passe : `p-portraits-1/2`, `p-profils-1/2`, `p-nuques-1/2`, `p-ourlets-haut/bas/marche`, `p-corps-1/2`, `p-dos-1/2`, puis `p-casting`, `p-dos` (niveau lointain), `v2-course-dos`, `p-calin-face`.
- **Limites** : coque de cheveux lisse et facettée (pas de mèches en silhouette) ; les revers se lisent comme une bande et leur bord haut peut marquer un léger pli ; pas de carte de normales ; yeux petits, pas d'expressions ; rayures un peu tremblées ; chaussures sans lacets ; de loin, anciens pieds et pas de revers aux manches ni à la taille. Rien n'a été vu sur un vrai iPhone.
- Note d'atelier : le dossier temporaire de session est partagé entre les ouvriers lancés en parallèle ; un script du même nom y a été écrasé par un autre ouvrier et lancé deux fois par erreur depuis ici (il ne fait que compiler et capturer dans son propre arbre). Nommer ses fichiers temporaires avec son identifiant.
