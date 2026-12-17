# Projet Obélisque

Jeu de ville en monde ouvert pour smartphone, dans le navigateur, sur une seule place faite avec soin : la place de la Concorde à Paris, à ses dimensions réelles. À pied et en voiture, plusieurs joueurs sur la même place, tour du terre-plein chronométré, pièces à ramasser, câlin et jeu du chat. Jeu original « inspiré d'un genre » : aucune marque, aucun logo, aucun personnage ni asset d'un jeu existant ; les voitures n'ont ni badge ni nom.

Priorités : fluidité sur iPhone, puis réalisme, mobile uniquement (une URL, paysage, tactile), multijoueur par défaut, contacts physiques toujours visibles et jamais violents.

## Arborescence
- `shared/` — simulation 2D déterministe sans import de rendu (voiture arcade « bicyclette », piéton, collisions, chrono, trafic automatique, piétons) et protocole ; `map-data.ts` est généré depuis OpenStreetMap.
- `client/` — Three.js 0.187.0 (WebGLRenderer) + Vite + TypeScript strict, une seule page HTML (`vite-plugin-singlefile`). `main.ts` (boucle, modes, câlin, impacts, pièces, chat), `scene.ts` (place et véhicules), `people.ts` (personnages), `humans-data.ts` et `anim-data.ts` (générés, ne pas éditer).
- `server/` — serveur HTTP statique + relais WebSocket (`ws`), port 2567. `bots.mjs` pour la charge.
- `tools/map/` — `extract.py` : OpenStreetMap → `shared/map-data.ts` (téléchargement brut dans `tools/map/data/`, non versionné).
- `tools/humans/` — `bake.py`, `decim.mjs`, `pack.py`, `profiles.json` : 10 profils de personnages cuits hors ligne → `client/src/humans-data.ts`.
- `tools/anim/` — `retarget.py` : recalage des clips CC0 sur nos 22 os → `client/src/anim-data.ts` (pack brut dans `tools/anim/data/`, non versionné).
- `deploy/setup.sh` — installation sur un petit serveur Ubuntu avec Caddy (en attente).
- `CLAUDE.md` (décisions et règles), `PLAN.md` (tâches partagées), `PROGRESS.md` (journal technique), `locks/` (verrous), `docs/design.md`.

## Commandes
```
cd client && npx tsc --noEmit && npx vitest run && npx vite build   # → client/dist/index.html
cd server && npm run build && npm start                              # → dist/server.mjs, port 2567
cd tools/humans && python3 bake.py && python3 pack.py                # nécessite un clone de mpfb2 (chemin dans mh.py)
```
Tests : `client/test/sim.test.ts` (vitest, 31 tests), `shots.mjs`, `cast.mjs`, `anim.mjs` (captures Playwright dans `qa/`), `multi.mjs` (3 téléphones émulés + reconnexion, 30 vérifications). Playwright utilise Chrome avec `--use-angle=swiftshader` en mode `#test`, piloté par `window.__game`.

## Travail en parallèle
Plusieurs agents peuvent travailler dans le même dépôt. Chaque tâche de `PLAN.md` est réclamée par un fichier `locks/<ID>.md` listant les fichiers qu'elle modifiera, commité et poussé avant le travail ; deux verrous actifs ne partagent jamais un fichier, et la suite Playwright se prend avec `locks/checks.md` (non commité). Règles complètes dans `locks/README.md` et en tête de `PLAN.md`.

## Réseau
Chaque téléphone fait autorité sur son propre joueur ; le relais diffuse les états à 15 Hz, les clients interpolent 130 ms en arrière. Le serveur vérifie le bon sens des déplacements et possède l'état partagé (voitures, trafic, chat, câlin, impacts, mobilier renversé). Suffisant entre amis, pas anti-triche. La page publiée en artefact est solo (WebSocket bloqué par l'hôte).

## Crédits du plan de la place
Dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Ce crédit figure aussi sur l'écran de départ.

Schéma de circulation : celui de la place réaménagée en 2024, telle que relevée dans OpenStreetMap — moitié est piétonne (esplanade entre le terre-plein et la terrasse des Tuileries), voitures sur la moitié ouest seulement (chaussée à double sens le long du terre-plein, pourtour ouest, voies nord et sud, accès de la rue Royale et du pont). Les voies des voitures automatiques (`LANES` dans `shared/world.ts`) suivent les axes relevés ; le joueur, lui, peut rouler partout.

## Crédits des personnages
Corps, visages, mains et squelette (rig « game_engine ») : maillage de base et cibles de morphologie et d'expression MakeHuman / MPFB2 (makehumancommunity), publiés en CC0. Textures, vêtements, chaussures et coiffures : générés par le code de ce dépôt.

Animations (attente, marche, jogging, sprint, se relever, torpeur) : clips de la « Universal Animation Library » de Quaternius, publiés en CC0, recalés hors ligne sur notre squelette par `tools/anim/retarget.py`. Les bras du câlin et la chute restent calculés. Aucun pack brut n'est versionné ni embarqué.

Tout le reste (textures, géométrie, ciel, sons) est produit par le code du dépôt. Aucune géométrie ne provient de Google Maps ni des tuiles 3D Google.
