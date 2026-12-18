# Projet Obélisque — conception technique

Version courte ; les décisions et leurs raisons sont dans `CLAUDE.md` (sections 3 et 4), l'état et les tâches dans `PLAN.md`, l'historique dans `PROGRESS.md`.

## Principes
1. Fluidité sur iPhone d'abord : tout gain visuel se paie par une astuce qui garde la cadence.
2. Réalisme poussé à chaque passe (environnement, puis personnages), sans copier de jeu existant.
3. Sensation de jeu : zéro latence sur ses propres commandes ; rien ne traverse rien.
4. Tout est procédural ou CC0 ; simple partout où la simplicité ne se voit pas.

## Architecture
- `shared/` : simulation 2D déterministe, sans import de rendu, utilisée par le client et le serveur (monde, voiture arcade, piéton, trafic, chrono, protocole `proto.ts`). Repère : origine = obélisque, y le long du grand axe de la place (vers la rue Royale), x en travers, repère tourné de 25,8° par rapport au nord ; mètres. Cap 0 = est, sens trigonométrique. Les constantes du plan viennent de `shared/map-data.ts`, généré depuis OpenStreetMap.
- `client/` : Three.js 0.187.0 (`WebGLRenderer`, WebGL2), Vite, TypeScript strict, une seule page HTML (`vite-plugin-singlefile`). Rendu 3D de la simulation 2D : (x, y) -> (x, 0, -y). Pas fixe de 1/60 s, rendu interpolé.
- `server/` : relais `ws` (pas de Colyseus), port 2567 par défaut, sert aussi la page. Chaque client fait autorité sur son joueur ; envoi d'instantanés à 15 Hz (`SEND_HZ`), interpolation des autres 130 ms en arrière (`INTERP_MS`). Le serveur vérifie le bon sens des déplacements et des gestes (portée, ligne de vue, délais, protection de la cible) et possède l'état partagé : voitures, trafic, chat, câlin, relais des coups, objets renversés. Suffisant entre amis, pas à l'épreuve de la triche.

## Rendu et budget mobile
- Cible : cadence maximale sur iPhone récent, environ 100 à 140 draw calls, 260 à 350 k triangles en vue ordinaire (jusqu'à environ 375 k pour la foule ou le câlin).
- Géométrie fusionnée avec couleurs de sommets, `InstancedMesh` partout, ombres du sol cuites dans la texture, une seule ombre dynamique de 1024 px qui suit le joueur, silhouettes en panneaux pour les monuments lointains, nuages de points pour les halos, carte d'environnement tirée du ciel peint, texture de détail injectée par `onBeforeCompile`.
- Garde de performance, dans l'ordre : baisse du ratio de pixels (de 2 au plus à 0,75 au moins), arrêt de l'ombre dynamique, foule réduite à 12.
- Textures peintes sur canvas, aucune ressource externe au chargement.

## Personnages
Dix profils cuits hors ligne (`tools/humans/`) à partir du maillage MakeHuman / MPFB2 (CC0) : morphologie, vêtements, chaussures, cheveux, textures peintes par code ; simplification partagée (environ 11 700 triangles de près, 3 700 de loin). Rendu en skinning instancié : 22 os dont les matrices sont dans une petite texture flottante, un draw call par profil et niveau de détail. Animation par clips CC0 (Quaternius) recalés hors ligne (`tools/anim/`) et mélangés selon la vitesse, pas de marche piloté par la distance parcourue ; restent calculés les bras du câlin et la chute. Pas de doigts articulés (main détendue cuite).

## Voitures
Modèle « bicyclette » arcade écrit à la main, réglable dans le jeu (panneau enregistré en localStorage). Deux carrosseries originales sans marque (`client/src/cars.ts`), instanciées sur deux niveaux de détail ; collision commune de 4,5 × 2 m.

## Gestes et contacts
Câlin, poing et plaquage suivent le même schéma : bouton affiché seulement près d'une personne à portée et en vue, validation serveur pour les joueurs, conséquence physique visible, délais et protection de la cible. Contenu non violent : personne n'est blessé, tout le monde se relève.

## Tests
`client/test/sim.test.ts` (vitest, dont un test qui échoue si du mobilier solide se trouve sur la chaussée ou hors carte), captures Playwright en mode `#test` (Chrome, rendu logiciel, pilotage par `window.__game`), `multi.mjs` pour le multijoueur indépendant de l'ordre de connexion, `server/bots.mjs` pour la charge. Commande unique : `cd client && npm run check` (voir `README.md`).
