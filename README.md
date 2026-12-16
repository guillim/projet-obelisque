# Projet Obélisque

Démo de jeu multijoueur pour smartphone (navigateur) sur la place de la Concorde, aux dimensions réelles : à pied et en voiture, tour de l'obélisque chronométré.

- `shared/` — simulation 2D déterministe (voiture arcade, piéton, collisions, chrono) et protocole réseau.
- `client/` — Three.js 0.187.0 + Vite + TypeScript. `npm run dev`, `npm run build` (un seul fichier HTML), `npm test`.
- `server/` — relais WebSocket (`ws`) qui sert aussi la page. `npm run build && npm start` (port 2567).
- `tools/map/` — extraction hors ligne du plan de la place depuis OpenStreetMap (`extract.py` → `shared/map-data.ts`).
- `deploy/setup.sh` — installation sur un serveur Ubuntu avec HTTPS automatique.
- Tests : `client/test/sim.test.ts` (simulation), `client/test/multi.mjs` (3 téléphones émulés + reconnexion), `server/bots.mjs` (charge).

Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde et vérifie le bon sens. Voir `docs/design.md`, `docs/plan.md`, `PROGRESS.md`.

## Crédits des personnages
Corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), publiés en CC0. Textures, vêtements, coiffures et animation : générés par le code de ce dépôt.

## Crédits du plan de la place
Dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL.
