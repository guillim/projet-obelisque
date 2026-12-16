# Projet Obélisque — design (M0)

## Principes
1. Sensation de jeu d'abord (zéro latence sur ses propres commandes).
2. Fluidité mesurée sur un vrai iPhone.
3. Stylisé et cohérent (« maquette d'architecte vivante »), pas de photoréalisme.
4. Simple partout où la simplicité ne se voit pas.

## Architecture
- `shared/` : simulation 2D déterministe sans dépendance (voiture arcade, collisions cercles/boîtes, chrono du Tour). Repère x = est, y = nord, origine = obélisque, mètres.
- `client/` : Three.js 0.187.0 (WebGLRenderer), Vite, TypeScript strict. Rendu 3D d'une simulation 2D : (x, y) → (x, 0, −y).
- `server/` (M2) : Colyseus en relais ; chaque client fait autorité sur son joueur, envoi d'état à 15 Hz, interpolation des autres à ~100 ms.
- Pas fixe de 1/60 s, rendu interpolé. État des entités = objets simples sérialisables.

## Dimensions (PROVISOIRES — à recaler sur OpenStreetMap / données ouvertes en M4)
- Emprise jouable : 213 × 344 m (grand axe nord-sud, repère tourné de 25,8° par rapport au nord géographique). Terre-plein central 30 × 158 m. Fontaines à ±64 m de l'obélisque. Cotes issues d'OpenStreetMap (`tools/map/extract.py`).
- Obélisque ≈ 23 m + piédestal ; pyramidion doré.

## Palette
Pierre blonde #e6d5b0, asphalte gris-bleu #8a93a0, granit rose #cf9f86, or #f0bf4a, bronze vert #5c9480, ardoise #5a6072, brume chaude #f3cfa4.

## Budget mobile
60 i/s sur iPhone récent (plancher 30), ≤ 150 draw calls, ≤ 300 000 triangles, ratio de pixels ≤ 1,5 avec baisse automatique, aucune ombre dynamique, aucun post-traitement.
