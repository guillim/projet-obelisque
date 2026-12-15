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
