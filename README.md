<p align="center">
  <a href="https://guillim.github.io/products/obelisque/"><img src="docs/marketing/banniere.jpg" width="100%" alt="Projet Obélisque : la place de la Concorde en monde ouvert, dans le navigateur de ton téléphone. Capture du jeu, joueur à pied devant l'obélisque."></a>
</p>

# Projet Obélisque

**La place de la Concorde en monde ouvert, dans le navigateur de ton téléphone.** Un jeu de rue original sur une seule petite carte très soignée, aux dimensions réelles : on s'y promène, on conduit, on prend un double looping, on fait un câlin aux passants. Une adresse, rien à installer.

### [Jouer maintenant : guillim.github.io/products/obelisque](https://guillim.github.io/products/obelisque/)

Sur téléphone, tenu en paysage, commandes tactiles. En solo.

> **In English.** Projet Obélisque is an original open-world street game for phones that runs in the browser, on one small, carefully made map: the Place de la Concorde in Paris, at real size. Walk or drive around the obelisk, take the double loop, hug passers-by, find the concert and the night festival. Nothing to install: [open the link](https://guillim.github.io/products/obelisque/) on a phone held in landscape. The public page is solo; multiplayer works against a local server and no server is deployed yet. The rest of this page is in French.

## En images

<p align="center">
  <img src="docs/marketing/captures/01-place.jpg" width="49%" alt="À pied sur la place, l'obélisque et les palais de la rue Royale au fond">
  <img src="docs/marketing/captures/02-conduite.jpg" width="49%" alt="Au volant d'une voiture rouge dans la circulation, à 52 km/h, l'obélisque à droite">
  <img src="docs/marketing/captures/03-looping.jpg" width="49%" alt="La moto de course monte dans la première boucle du double looping, à 92 km/h">
  <img src="docs/marketing/captures/04-fontaine.jpg" width="49%" alt="La fontaine sud, ses jets d'eau, l'obélisque derrière">
  <img src="docs/marketing/captures/05-concert.jpg" width="49%" alt="Le concert : la foule des spectateurs devant la scène">
  <img src="docs/marketing/captures/06-nuit.jpg" width="49%" alt="Le festival de nuit : ciel violet, guirlandes sur l'obélisque, un groupe de personnes sous les candélabres">
</p>

Captures du jeu telles quelles, interface comprise, prises le 23 déc. 2026 sur la version `e58c2ff` de `main`, paquets de photos et de personnes chargés ; aucune retouche (`docs/marketing/README.md` dit comment les refaire). Plan de la place : © OpenStreetMap contributors.

## Ce qu'on y fait

- **Se promener ou conduire.** 8 véhicules partagés, dont une monoplace et une moto de course bien plus rapides ; 14 voitures de circulation sur les voies réelles (on peut aussi prendre l'une d'elles) ; 36 promeneurs, une foule d'ambiance, des pigeons.
- **Double looping**, à prendre à plus de 71 km/h, et **frein à main** pour déraper (trop serré, c'est le tonneau).
- **Gestes entre personnes**, mêmes règles pour tout le monde (joueur, autre joueur, promeneur) : câlin (la personne câlinée devient un ami qui vous suit et vous défend 2 min), coup de poing, coup de pied, plaquage au sol à deux. Rien de violent : personne n'est blessé, tout le monde se relève.
- **Chocs de voitures dosés par la vitesse**, jusqu'à l'épave en feu, remplacée par une voiture neuve au bout de 20 s. Une batte de baseball aussi, pour les voitures seulement.
- **Lieux et rencontres** : petit concert avec 150 spectateurs et sa musique, camion à crêpes avec sa file d'attente, ballon cœur à l'hélium qui emporte à 10 m, et un passage secret vers un festival de nuit.
- **Défis** : tour chronométré de l'îlot, 14 pièces d'or, jeu du chat en multijoueur (serveur local, voir « Jouer »).
- **Émoticônes** au-dessus des têtes (jamais de texte libre) et pseudo choisi par le joueur.
- **À pied, on franchit les obstacles** (bornes, barrières, blocs) sans bouton.
- **Décor** : obélisque, fontaines animées, pavillons et statues sculptés, colonnes rostrales, candélabres, palais, mobilier urbain renversable, marquages, chantiers de l'hiver 2026.

<details>
<summary>Le détail des chocs et du pseudo</summary>

- Une voiture qui en heurte une autre : choc dosé par la vitesse. À plus de 11 km/h, étincelles, poussière, éclats et bruit de tôle ; à plus de 29 km/h, davantage, le moteur fume, des débris volent, la voiture se soulève du côté touché et pivote. Personne ne tombe. Au troisième choc, ou d'un seul coup à plus de 100 km/h, la voiture est une épave : alors seulement la boule de feu, le souffle qui renverse les personnes proches (elles se relèvent), le conducteur éjecté (il se relève), la voiture noire, en feu, inutilisable, remplacée par une neuve au bout de 20 s.
- Pseudo tapé par le joueur dans le parcours SE CONNECTER (2 à 16 lettres, chiffres, espaces, tirets, apostrophes ; un nom tiré au sort est proposé).

</details>

Jeu original : aucun nom, logo, personnage ni ressource d'un jeu existant ; voitures sans marque. Projet indépendant, sans lien avec la Ville de Paris. Les règles de chaque partie du jeu et leurs limites connues sont dans `docs/domaines/`.

## Jouer

**https://guillim.github.io/products/obelisque/** : le jeu en solo, sur téléphone, en paysage. Rien à installer ; la page pèse 3 Mo environ, puis deux paquets facultatifs (photos et ciel, 1,5 Mo ; personnes détaillées, 6 Mo) arrivent une fois la partie commencée.

- Cette adresse est une copie posée à la main sur le site du propriétaire. Au 23 déc. 2026 elle porte la version `ee9c285` (23 déc., 16 h 30). Il lui manque les dernières nouveautés de `main` : le franchissement des obstacles à pied, les véhicules et sculptures lumineux du festival de nuit, la lumière de jour plus contrastée et les palais plus clairs, les cheveux et oreilles refaits des personnes détaillées, la netteté dès la première seconde.
- **Dernière version de `main`** : https://guillim.github.io/projet-obelisque/ (GitHub Pages ; chaque push sur `main` qui passe les tests met cette page à jour).
- **Multijoueur** : il marche contre un serveur local (commandes ci-dessous) ; aucun serveur public n'est déployé, les deux pages en ligne sont donc en solo.
- Pensé pour l'iPhone, où la fluidité passe avant tout le reste. Tout ce qui est récent n'a pas encore été vérifié sur un vrai téléphone : la liste est dans `CLAUDE.md` §2.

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


## Contribuer

`CONTRIBUTING.md` dit ce qu'un contributeur, ou son agent, lance avant une pull request (les vérifications rapides, moins d'une minute). À lire d'abord : `CLAUDE.md`, surtout §3 (règles strictes : jeu original, ressources libres, pas de marque) et §7 (vérifications), puis le fichier de `docs/domaines/` de chaque chemin touché.

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `shared/` | simulation déterministe et protocole, sans rendu ; le client et le serveur l'utilisent tous les deux |
| `client/` | le jeu (`src/`), ses vérifications (`test/`) |
| `server/` | page statique, relais WebSocket |
| `tools/` | générateurs hors ligne (plan, personnages, animations, textures) |
| `docs/` | `domaines/` (décisions, carte des fichiers et vérifications de chaque partie du jeu), `design.md` (conception technique), `marketing/` (logo, captures, visuels et textes prêts à poster) |
| `deploy/` | publication et installation du serveur |

Règles communes : `CLAUDE.md` ; tâches ouvertes : `PLAN.md` ; tâches finies et journal : `PLAN-archive.md` ; historique technique : `PROGRESS.md`.

## Crédits
**Plan de la place** — dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Le téléchargement brut n'est ni versionné ni embarqué.

**Personnages proches (paquet facultatif, T74) et corps des foules, inclus dans la page (T78)** — modèles Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft, licence MIT : texte dans `tools/humans/proches/LICENCE-Rocketbox-MIT.md` et, à côté du paquet, `client/public/tex/LICENCE-Rocketbox-MIT.txt`. Les fichiers d'origine ne sont pas dans le dépôt ; `tools/humans/proches/pack.py` les ramène sur nos 22 os et efface les imprimés.

**Voirie et mobilier** — passages piétons, îlots directionnels, positions de l'éclairage, de la signalisation et des bornes : Ville de Paris, opendata.paris.fr, Licence Ouverte v2 (`tools/map/marks.py` → `shared/marks-data.ts`, `tools/map/furniture.py` → `shared/furniture-data.ts`, `tools/map/data-details/`). Bordures abaissées, corbeilles, arceaux, bouches de métro et caméras : © les contributeurs d'OpenStreetMap, ODbL.

**Personnages** — corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), CC0. Textures, vêtements, coiffures et expressions : générés par le code de ce dépôt.

**Animations** — clips de la « Universal Animation Library » 1 et 2 de Quaternius, CC0, recalés hors ligne sur notre squelette de 22 os (`tools/anim/retarget.py` → `client/src/anim-data.ts`). Les clips du plaquage au sol à deux sont écrits par code (`tools/anim/prise.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués.

**Tout le reste** (textures, sculptures, voitures, musique, sons) est généré par le code de ce dépôt.

**Logo et visuels** (`docs/marketing/`) : dessinés et composés par le code de ce dépôt, à partir de captures du jeu ; lettrage du logo tracé à la main, sans police.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marketing/logo/logo-fond-sombre.svg">
    <img src="docs/marketing/logo/logo-fond-clair.svg" width="260" alt="Projet Obélisque">
  </picture>
</p>
