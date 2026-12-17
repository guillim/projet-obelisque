# Projet Obélisque — design

État au 17 décembre 2026. Les raisons de chaque choix sont dans `CLAUDE.md` ; ce document résume l'architecture et les budgets.

## Principes
1. Fluidité sur iPhone d'abord : chaque gain visuel se paie par une astuce qui garde la cadence.
2. Réalisme poussé passe après passe (environnement, puis personnages), vers le niveau des jeux monde ouvert récents, sans rien leur copier.
3. Sensation de jeu : zéro latence sur ses propres commandes.
4. Crédibilité physique : rien ne traverse rien, tout contact a une conséquence visible ; impacts non graphiques, tout le monde se relève.
5. Simple partout où la simplicité ne se voit pas : pas de moteur physique, pas de WASM, pas de WebGPU.

## Architecture
- `shared/` : simulation 2D déterministe sans import de rendu, utilisée telle quelle par le client et le serveur. Repère : origine = obélisque, y le long du grand axe (vers la rue Royale), x en travers, tourné de 25,8° par rapport au nord ; mètres. Cap `h` : 0 = est, sens trigonométrique. Pas fixe de 1/60 s, rendu interpolé.
- `client/` : Three.js 0.187.0 (WebGLRenderer, WebGL2), Vite, TypeScript strict. Rendu 3D d'une simulation 2D : `(x, y) → (x, 0, −y)`, meshes construits face à +x, `rotation.y = h`. Une seule page HTML.
- `server/` : relais `ws` minimal (pas de Colyseus). Chaque client fait autorité sur son joueur ; états à 15 Hz, interpolation des autres 130 ms en arrière ; le serveur vérifie le bon sens des déplacements et possède l'état partagé (voitures, trafic, chat, câlin, impacts, mobilier). Au plus 12 joueurs, entre amis.

## La place
- Plan tiré d'OpenStreetMap par `tools/map/extract.py` (constantes dans `shared/map-data.ts`) : octogone et pans coupés, terre-plein ≈ 30 × 158 m, emprise jouable ≈ 213 × 344 m, grand axe nord-sud. Obélisque, deux fontaines à jets animés, pavillons, statues, colonnes rostrales, palais nord, rue, Seine et pont, arbres, bancs, kiosques, bornes et feux renversables.
- Circulation de la place réaménagée en 2024 : moitié est piétonne (esplanade en dalles claires, sans marquage), chaussées à l'ouest seulement. Les 12 voitures automatiques suivent deux boucles fermées (`LANES`) le long de ces axes ; le joueur roule où il veut. 6 voitures partagées garées à l'ouest, 40 piétons.
- Limites connues : bancs et kiosques placés à la main, les quatre débouchés de rue finissent sur une limite invisible, la Seine est cachée.

## Personnages
- Corps réels : maillage de base, cibles et rig MakeHuman / MPFB2 (CC0). 10 profils cuits hors ligne (`tools/humans/bake.py`) : morphologie, vêtements par gonflement et lissage de la surface, chaussures, cheveux, lunettes, textures peintes par le code (corps 1024 px, visage 512 px). Une seule simplification partagée : ≈ 11 700 triangles de près, 3 700 de loin.
- Rendu par skinning instancié : 22 os, matrices dans une petite texture flottante (une ligne par personne), un appel de rendu par profil et par niveau de détail. Les doigts ne sont pas des os.
- Animation par clips Quaternius (CC0) recalés hors ligne par `tools/anim/` : trois attentes, marche, jogging, sprint, allongé, relever, mélangés sur la vitesse, cycle de pas piloté par la distance parcourue. Bras du câlin et chute calculés.

## Fluidité (toutes en vigueur)
- `InstancedMesh` partout, géométrie statique fusionnée avec couleurs par sommet, ≈ 100 à 140 appels de rendu, ≈ 290 à 350 k triangles.
- Ombres au sol cuites dans la texture du sol ; une seule ombre dynamique de 1024 px qui suit le joueur.
- Silhouettes en panneaux pour les monuments lointains, nuages de points pour les halos des lampes ; carte d'environnement tirée du ciel peint ; texture de détail injectée par `onBeforeCompile`.
- Personnages : test de frustum par instance (sphère), rien au-delà de 14 m, au plus 10 personnes au niveau de détail proche, ombre portée comprise.
- Garde-fou de performance, dans l'ordre : ratio de pixels (max 2, min 0,75), puis arrêt de l'ombre dynamique, puis foule réduite à 12.

## Assets et droits
Tout est généré par le code du dépôt ou CC0 (MakeHuman / MPFB2, Quaternius) ; plan sous ODbL avec crédit « © OpenStreetMap contributors » dans `README.md` et sur l'écran de départ. Les packs bruts ne sont ni versionnés ni embarqués. Jeu original : pas de marques, de logos, de personnages ni d'assets de jeux existants ; voitures sans badge, pas de répliques exactes ; jamais de géométrie Google.

## Méthode de travail
Un orchestrateur garde la mémoire longue (`CLAUDE.md`, `PLAN.md`) et délègue chaque tâche à un agent court. Les agents travaillent en parallèle grâce aux verrous `locks/<ID>.md` (fichiers disjoints, commités avant le travail ; `locks/checks.md` pour la suite Playwright) : voir `locks/README.md`. Vérifications avant tout rapport : `tsc`, `vitest`, `shots`/`cast`/`anim`, `multi`, puis regard sur les images de `qa/`. Rien n'est déclaré fonctionnel sur un vrai iPhone sans test du propriétaire.
