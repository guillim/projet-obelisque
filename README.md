# Projet Obélisque

Jeu de navigateur pour smartphone (paysage, commandes tactiles, rien à installer) : la place de la Concorde à Paris, à ses dimensions réelles, en monde libre. Une petite place très bien faite plutôt qu'une grande ville vide. Jeu original « dans l'esprit » d'un genre, sans aucun nom, logo ou asset d'un jeu existant.

## Ce qu'il y a dans le jeu aujourd'hui

- **La place** : plan réel tiré d'OpenStreetMap (octogone et ses angles, terre-plein de 30 × 158 m environ, zone jouable d'environ 213 × 344 m, grand axe nord-sud) : obélisque, deux fontaines avec jets animés, pavillons et statues, colonnes rostrales, candélabres, palais nord, rue, pont, arbres, bancs, kiosques, bornes et feux que l'on peut renverser.
- **À pied et en voiture** dans la même session : 6 voitures partagées, 12 voitures de trafic automatique, 36 piétons. Deux modèles de voiture originaux et sans marque (SUV électrique compact, petite citadine des années 2000). Trafic seulement sur les chaussées ouest ; la moitié est est piétonne.
- **Collisions avec conséquences visibles** : piétons, mannequin, autres joueurs et mobilier sont projetés ou renversés, puis se relèvent. Rien n'est violent : personne n'est blessé.
- **Gestes de rue** (boutons visibles seulement près de quelqu'un, à portée et en vue) : **CÂLIN** sur n'importe qui (joueur, mannequin, piéton ; la personne est apaisée 5 s avec des cœurs et vous rend le câlin), **POING** (la cible vacille et se remet), **PLAQUER** (poussée à deux mains, la cible s'assoit puis s'allonge 3 s et se relève).
- **Chrono** du tour de l'île, **14 pièces d'or** à ramasser, jeu du « chat » en multijoueur.
- **Personnages** : 10 profils sur de vrais maillages humains, animés par clips (attente, marche, course, chute, relevé), visages qui clignent et sourient.
- **Multijoueur** en monde libre, **contre un serveur local uniquement** : aucun serveur n'est déployé.

## Construire, lancer, vérifier

```
# client (Three.js 0.187.0, Vite, TypeScript strict)
cd client && npm ci
npm run dev                    # développement
npx tsc --noEmit && npx vitest run && npx vite build   # -> client/dist/index.html (un seul fichier)

# serveur multijoueur local (relais WebSocket + page)
cd server && npm ci && npm run build && npm start       # http://localhost:2567
```

**Vérification complète** : `cd client && npm run check` (9 à 17 minutes ; journaux dans `qa/.logs/`, résumé court à l'écran). Elle enchaîne tsc, vitest, build client et serveur, puis les captures et tests Playwright (`shots`, `cast`, `looks`, `env`, `cars`, `anim`, `multi`). Options : `--fast` (tsc, tests, build, environ 15 s), `--only=a,b`, `--skip=a,b`, `--seq=<séquences d'animation>`, `--keep=<motifs d'images à garder>`, `--par` (captures en parallèle). Pour regarder les captures sans ouvrir de grandes images : `node test/sheet.mjs ../qa/a.jpg ../qa/b.jpg` (options `--crop x,y,w,h --zoom 2`, `--diff <rév> <image>`), sortie dans `qa/.sheets/`.

Autres outils : `server/bots.mjs` (test de charge), `tools/map/` (OpenStreetMap -> `shared/map-data.ts`), `tools/humans/` (cuisson des personnages -> `client/src/humans-data.ts`), `tools/anim/` (recalage des clips -> `client/src/anim-data.ts`), `deploy/setup.sh` (installation sur un serveur Ubuntu avec HTTPS ; en attente, non utilisé).

## Limites, honnêtement

- Tout a été testé **en émulation** (Chrome avec rendu logiciel, téléphones simulés). **Jamais vérifié sur un vrai appareil** : la place à taille réelle, l'animation par clips, et tout le multijoueur entre vrais téléphones (câlin, coups, objets partagés, chat). La fluidité sur iPhone a été jugée très bonne par le propriétaire sur des versions précédentes, pas sur chaque nouvelle passe.
- Aucun serveur déployé : la page publiée est solo (l'hébergeur d'artefacts bloque WebSocket).
- Réalisme encore partiel : cheveux stylisés et rigides de près, visages trop petits pour être lus à la caméra normale, pieds qui glissent un peu dans les virages, bancs et kiosques posés à la main, rues qui se terminent sur une limite invisible, fleuve masqué.

## Fonctionnement en bref

Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde, vérifie le bon sens (déplacements, portée et ligne de vue des gestes, délais) et possède l'état partagé (voitures, trafic, chat, objets renversés). Détails : `docs/design.md`, `CLAUDE.md`, `PLAN.md`, `PROGRESS.md`.

## Licences et crédits

Le code du dépôt et les textures, vêtements, coiffures, voitures et décors, générés par code, sont à nous. Aucune marque, enseigne ni publicité.

- **Personnages** : maillage de base, cibles morphologiques, squelette et poids de MakeHuman / MPFB2 (makehumancommunity), CC0. Textures, vêtements et coiffures : générés par le code de ce dépôt.
- **Animations** : clips de la « Universal Animation Library » 1 et 2 de Quaternius, CC0, recalés hors ligne sur notre squelette de 22 os. Les fichiers d'origine ne sont ni versionnés ni embarqués. Les bras du câlin et la chute restent calculés.
- **Plan de la place** : © OpenStreetMap contributors, données sous licence ODbL (https://www.openstreetmap.org/copyright) : dimensions et positions du terre-plein, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont. Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Le téléchargement brut n'est jamais versionné.
