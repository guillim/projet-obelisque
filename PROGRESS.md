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

