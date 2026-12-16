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
