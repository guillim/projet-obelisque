# Projet Obélisque — conception technique

Version courte ; les règles communes sont dans `CLAUDE.md`, les décisions et leurs raisons dans `docs/domaines/` (un fichier par domaine), l'état et les tâches dans `PLAN.md`, l'historique dans `PROGRESS.md`.

## Principes
1. Fluidité sur iPhone d'abord : tout gain visuel se paie par une astuce qui garde la cadence.
2. Réalisme poussé à chaque passe (environnement, puis personnages), sans copier de jeu existant.
3. Sensation de jeu : zéro latence sur ses propres commandes ; rien ne traverse rien.
4. Mêmes règles pour tout le monde : chaque geste entre personnes est écrit une fois, sans savoir qui le fait ni qui le reçoit.
5. Tout est procédural ou CC0 ; simple partout où la simplicité ne se voit pas.

## Architecture
- `shared/` : simulation 2D déterministe, sans import de rendu, utilisée par le client et le serveur. Repère : origine = obélisque, y le long du grand axe de la place (vers la rue Royale), x en travers, repère tourné de 25,8° par rapport au nord ; mètres. Cap 0 = est, sens trigonométrique. Les constantes du plan viennent de `shared/map-data.ts` (OpenStreetMap), `marks-data.ts` et `furniture-data.ts` (Ville de Paris).
- `client/` : Three.js 0.187.0 (`WebGLRenderer`, WebGL2), Vite, TypeScript strict, une seule page HTML autonome (`vite-plugin-singlefile`). Rendu 3D de la simulation 2D : (x, y) → (x, 0, −y). Pas fixe de 1/60 s, rendu interpolé.
- `server/` : relais `ws`, port 2567 par défaut, sert aussi la page. Chaque client fait autorité sur son joueur ; instantanés à 15 Hz (`SEND_HZ`), interpolation des autres 130 ms en arrière (`INTERP_MS`). Le serveur vérifie le bon sens des déplacements et des gestes (portée, cône, délais, protection de la cible, ancrage du plaquage, amis, émoji, noms) et possède l'état partagé : voitures, trafic, chat, câlin, relais des coups, objets renversés. Suffisant entre amis, pas à l'épreuve de la triche. La page publiée comme artefact est solo (l'hôte bloque WebSocket).

## Monde
- Place aux dimensions réelles (aire de jeu ≈ 213 × 344 m) ; îlot central, fontaines à jets animés, pavillons, balustrades, colonnes rostrales, candélabres, palais du nord, quai et pont. Figures sculptées par fonctions de distance polygonisées (`sculpture.ts`), construites après le chargement, proches seulement ; texture gravée de l'obélisque (`pierre.ts`).
- Marquages peints dans la texture du sol (aucun draw call), bordures de granit (`marks.ts`) ; mobilier renversable (bornes, feux, barrières Vauban) ; usure, arbres en feuilles (été, T36), drapeaux (`saison.ts`) ; chantiers, clôtures Heras, tranchée du tunnel (`temporaire.ts`).
- Circulation réelle de la place : 12 voitures sur les voies (`traffic.ts`), deux carrosseries originales sans marque (`cars.ts`) partagées par les joueurs et le trafic ; on peut prendre n'importe quelle voiture.
- Animations du lieu : concert (scène, chanteuse, 150 spectateurs, musique procédurale ; règle dans `shared/concert.ts`), camion à crêpes avec vendeur et file d'attente (`shared/crepes.ts`), ballons cœur à l'hélium (`shared/balloon.ts`), 14 pièces, tour chronométré.

## Rendu et budget mobile
- Cible : cadence maximale sur iPhone récent, environ 100 à 140 draw calls, 290 à 350 k triangles en vue ordinaire.
- Géométrie fusionnée avec couleurs de sommets, `InstancedMesh` partout, un matériau métal commun (`vcMetal`) dont l'alpha des sommets porte dorure et verre, ombres du sol cuites, une seule ombre dynamique de 1024 px qui suit le joueur, silhouettes pour les monuments lointains, nuages de points pour les halos, carte d'environnement tirée du ciel peint, niveaux de détail réassignés quand le joueur bouge.
- Page légère (T11) : données binaires compactes (`tools/blob.py` → décodeur synchrone `client/src/blob.ts`), textures en luminance + chrominance à demi-résolution (`ycc.ts`), textures des personnages en WebP.
- Garde de performance, dans l'ordre : baisse du ratio de pixels (de 2 au plus à 0,75 au moins), arrêt de l'ombre dynamique, foule réduite à 12.

## Personnages
Dix profils cuits hors ligne (`tools/humans/`) à partir du maillage MakeHuman / MPFB2 (CC0) : morphologie, vêtements, chaussures, cheveux, textures peintes par code ; simplification partagée (environ 11 700 triangles de près, 3 700 de loin). Rendu en skinning instancié : 22 os dont les matrices sont dans une petite texture flottante, un draw call par profil et niveau de détail. Visages : clignement, regard, sourire pendant le câlin, surprise et grimace sur un choc. Animation par clips CC0 (Quaternius) recalés hors ligne (`tools/anim/`) et mélangés selon la vitesse ; clips du plaquage à deux écrits par code (`prise.py`). La foule du concert est une foule légère à part (`tools/humans/foule.mjs` → `crowd-data.ts`) : trois niveaux de détail, boucles de danse précalculées, éclairage par sommet.

## Gestes et comportements
- Règles communes dans `shared/` : `punch.ts`, `kick.ts`, `takedown.ts` (portée, délais, immunité), `duo.ts` (plaquage au sol à deux et étranglement : ancrage, place libre, séquence), `actor.ts` (côté attaquant, commun à tous les corps). Le joueur, les promeneurs et les autres joueurs passent par les mêmes fonctions et subissent les mêmes effets.
- `npc.ts` : décisions des promeneurs (riposte quand on les provoque, groupe qui réagit, câlins spontanés rares, jamais d'attaque spontanée). `friend.ts` : un câlin fait un ami qui suit et défend 2 min. `emote.ts` : huit émoji, cadence limitée ; `names.ts` : noms générés, seuls acceptés par le serveur.
- Contenu non violent : personne n'est blessé, tout le monde se relève.

## Voitures
Modèle « bicyclette » arcade écrit à la main, réglages figés par défaut depuis T54 (pas de panneau, lectures seulement avec `?debug`), conduite au joystick seul. Collision commune de 4,5 × 2 m.

## Tests
`cd client && npm run check` lance la passe rapide, `-- --profond` toute la liste (`CLAUDE.md` §7, `docs/domaines/tests.md`) : tsc, vitest (simulation, gestes, amis, concert, crêpes, émoji, noms, décodeur), captures Playwright en mode `#test` (Chrome, rendu logiciel SwiftShader, pilotage par `window.__game`), mesure du temps d'image (`perf.mjs`) et multijoueur à plusieurs téléphones émulés (`multi.mjs`, indépendant de l'ordre de connexion). `server/bots.mjs` pour la charge.
