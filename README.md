# Projet Obélisque

Démo de jeu multijoueur pour smartphone (navigateur) sur une place stylisée : à pied et en voiture, tour de l'obélisque chronométré.

- `shared/` — simulation 2D déterministe (voiture arcade, piéton, collisions, chrono) et protocole réseau.
- `client/` — Three.js 0.187.0 + Vite + TypeScript. `npm run dev`, `npm run build` (un seul fichier HTML), `npm test`.
- `server/` — relais WebSocket (`ws`) qui sert aussi la page. `npm run build && npm start` (port 2567).
- `deploy/setup.sh` — installation sur un serveur Ubuntu avec HTTPS automatique.
- Tests : `client/test/sim.test.ts` (simulation), `client/test/multi.mjs` (3 téléphones émulés + reconnexion), `server/bots.mjs` (charge).

Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde et vérifie le bon sens. Voir `docs/design.md`, `docs/plan.md`, `PROGRESS.md`.

## Crédits des personnages
Corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), publiés en CC0. Textures, vêtements, coiffures et animation : générés par le code de ce dépôt.
