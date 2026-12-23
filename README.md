# Projet Obélisque

Jeu de rue en monde ouvert pour smartphone, dans le navigateur, sur une seule petite carte très soignée : la place de la Concorde à Paris, aux dimensions réelles. Une adresse, rien à installer, en paysage avec des commandes tactiles. Jeu original : aucun nom, logo, personnage ni ressource d'un jeu existant ; voitures sans marque.

## Ce qu'on y fait
- Se promener à pied ou conduire : 8 véhicules partagés dont une monoplace et une moto de course bien plus rapides, un double looping à prendre à plus de 71 km/h, un frein à main pour déraper (trop serré, c'est le tonneau), roue arrière et roue avant à moto, 14 voitures de circulation sur les voies réelles (on peut aussi prendre l'une d'elles), 36 promeneurs.
- Gestes entre personnes, mêmes règles pour tout le monde (joueur, autre joueur, promeneur) : câlin (la personne câlinée devient un ami qui vous suit et vous défend 2 min), coup de poing, coup de pied, plaquage au sol à deux. Rien de violent : personne n'est blessé, tout le monde se relève.
- Une voiture qui en heurte une autre : choc dosé par la vitesse. À plus de 11 km/h, étincelles, poussière, éclats et bruit de tôle ; à plus de 29 km/h, davantage, le moteur fume, des débris volent, la voiture se soulève du côté touché et pivote. Personne ne tombe. Au troisième choc, ou d'un seul coup à plus de 100 km/h, la voiture est une épave : alors seulement la boule de feu, le souffle qui renverse les personnes proches (elles se relèvent), le conducteur éjecté (il se relève), la voiture noire, en feu, inutilisable, remplacée par une neuve au bout de 20 s.
- Émoticônes au-dessus des têtes (jamais de texte libre) ; pseudo tapé par le joueur dans le parcours SE CONNECTER (2 à 16 lettres, chiffres, espaces, tirets, apostrophes ; un nom tiré au sort est proposé).
- Ballon cœur à l'hélium qui emporte à 10 m, petit concert avec 150 spectateurs et sa musique, camion à crêpes avec sa file d'attente.
- Tour chronométré de l'îlot, 14 pièces d'or, jeu du chat en multijoueur.
- Décor : obélisque, fontaines animées, pavillons et statues sculptés, colonnes rostrales, candélabres, palais, mobilier urbain renversable, marquages, chantiers de l'hiver 2026.

## Jouer
Une fois GitHub Pages activé sur le dépôt, chaque push sur `main` qui passe les tests publie le jeu (solo) à l'adresse https://guillim.github.io/projet-obelisque/.

## Lancer
```
# récupérer le dépôt : clone léger (tout l'historique, mais les anciens fichiers ne sont téléchargés qu'au besoin ; un clone complet pèse environ 2 Go)
git clone --filter=blob:none https://github.com/guillim/projet-obelisque.git

# client (Three.js 0.187.0, Vite, TypeScript strict)
cd client && npm ci
npm run dev                      # développement
npx vite build                   # → client/dist/index.html, une seule page autonome (jeu solo)
npm run check -- --fast          # vérifications courantes (tsc, vitest, build, docs) ; les tests de rendu, longs, seulement sur demande

# serveur multijoueur (relais WebSocket qui sert aussi la page)
cd server && npm ci && npm run build && npm start     # port 2567
```
Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde, vérifie le bon sens des déplacements et des gestes, et possède l'état partagé. `deploy/setup.sh` installe le serveur sur une petite machine Ubuntu avec HTTPS automatique (pas encore déployé).

Règles communes et organisation du dépôt : `CLAUDE.md` ; décisions, carte des fichiers et vérifications de chaque partie du jeu : `docs/domaines/` ; conception technique : `docs/design.md` ; tâches ouvertes : `PLAN.md` ; tâches finies et journal : `PLAN-archive.md` ; historique : `PROGRESS.md`.

## Crédits
**Plan de la place** — dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Le téléchargement brut n'est ni versionné ni embarqué.

**Personnages proches (paquet facultatif, T74) et corps des foules, inclus dans la page (T78)** — modèles Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft, licence MIT : texte dans `tools/humans/proches/LICENCE-Rocketbox-MIT.md` et, à côté du paquet, `client/public/tex/LICENCE-Rocketbox-MIT.txt`. Les fichiers d'origine ne sont pas dans le dépôt ; `tools/humans/proches/pack.py` les ramène sur nos 22 os et efface les imprimés.

**Voirie et mobilier** — passages piétons, îlots directionnels, positions de l'éclairage, de la signalisation et des bornes : Ville de Paris, opendata.paris.fr, Licence Ouverte v2 (`tools/map/marks.py` → `shared/marks-data.ts`, `tools/map/furniture.py` → `shared/furniture-data.ts`, `tools/map/data-details/`). Bordures abaissées, corbeilles, arceaux, bouches de métro et caméras : © les contributeurs d'OpenStreetMap, ODbL.

**Personnages** — corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), CC0. Textures, vêtements, coiffures et expressions : générés par le code de ce dépôt.

**Animations** — clips de la « Universal Animation Library » 1 et 2 de Quaternius, CC0, recalés hors ligne sur notre squelette de 22 os (`tools/anim/retarget.py` → `client/src/anim-data.ts`). Les clips du plaquage au sol à deux sont écrits par code (`tools/anim/prise.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués.

**Tout le reste** (textures, sculptures, voitures, musique, sons) est généré par le code de ce dépôt.
