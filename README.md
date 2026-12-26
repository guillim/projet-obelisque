<p align="center">
  <a href="https://guillim.github.io/projet-obelisque/"><img src="docs/marketing/banniere.jpg" width="100%" alt="Projet Obélisque : la place de la Concorde en monde ouvert, dans le navigateur de ton téléphone. Capture du jeu, joueur à pied devant l'obélisque."></a>
</p>

# Projet Obélisque

**La place de la Concorde en monde ouvert, dans le navigateur de ton téléphone.** Un jeu de rue original sur une seule petite carte très soignée, aux dimensions réelles : on s'y promène, on conduit, on prend un double looping, on fait un câlin aux passants. Une adresse, rien à installer.

### [Jouer maintenant : guillim.github.io/projet-obelisque](https://guillim.github.io/projet-obelisque/)

Sur téléphone, tenu en paysage, commandes tactiles. En solo, ou à plusieurs avec SE CONNECTER.

> **In English.** Projet Obélisque is an original open-world street game for phones that runs in the browser, on one small, carefully made map: the Place de la Concorde in Paris, at real size. Walk or drive around the obelisk, take the double loop, hug passers-by, find the concert and the night festival. Nothing to install: [open the link](https://guillim.github.io/projet-obelisque/) on a phone held in landscape. Play solo, or join other players with SE CONNECTER (a free server that may take about a minute to wake up; multiplayer has not been tried between real phones yet). The code is under the MIT licence; the map and other third-party data keep their own. The rest of this page is in French.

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
- **Double looping**, à prendre à plus de 71 km/h, et **frein à main** pour déraper, même sur place (trop serré, c'est le tonneau) ; roue arrière et roue avant à moto.
- **Gestes entre personnes**, mêmes règles pour tout le monde (joueur, autre joueur, promeneur) : câlin (la personne câlinée devient un ami qui te suit et te défend 2 min), coup de poing, coup de pied, plaquage au sol à deux. Rien de violent : personne n'est blessé, tout le monde se relève.
- **Chocs de voitures dosés par la vitesse**, jusqu'à l'épave en feu, remplacée par une voiture neuve au bout de 20 s. Une batte de baseball aussi, pour les voitures seulement.
- **Lieux et rencontres** : petit concert avec 150 spectateurs et sa musique, camion à crêpes avec sa file d'attente, ballon cœur à l'hélium qui emporte à 10 m, et des passages secrets : l'un vers un festival de nuit, l'autre vers une place gelée de Noël (patins, skis, biathlon).
- **Défis** : tour chronométré de l'îlot, 14 pièces d'or, jeu du chat en multijoueur (voir « Jouer »).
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

**https://guillim.github.io/projet-obelisque/** : le jeu, sur téléphone, en paysage. Rien à installer ; la page pèse 3 Mo environ, puis deux paquets facultatifs (photos et ciel, 1,5 Mo ; personnes détaillées, 6 Mo) arrivent une fois la partie commencée. Chaque push sur `main` qui passe les tests met cette page à jour.

- **Multijoueur** : bouton SE CONNECTER. Le serveur public est sur une offre gratuite : il s'endort sans joueur et met environ une minute à se réveiller ; 24 joueurs au plus en tout. Il n'a pas encore été essayé entre de vrais téléphones. On peut aussi lancer son propre serveur (commandes ci-dessous).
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
Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde, vérifie le bon sens des déplacements et des gestes, et possède l'état partagé. Le serveur public est décrit par `render.yaml` (`docs/domaines/reseau.md`).


## Contribuer

`CONTRIBUTING.md` dit ce qu'un contributeur, ou son agent, lance avant une pull request (les vérifications rapides, moins d'une minute). À lire d'abord : `CLAUDE.md`, surtout §3 (règles strictes : jeu original, ressources libres, pas de marque) et §7 (vérifications), puis le fichier de `docs/domaines/` de chaque chemin touché.

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `shared/` | simulation déterministe et protocole, sans rendu ; le client et le serveur l'utilisent tous les deux |
| `client/` | le jeu (`src/`), ses vérifications (`test/`) |
| `server/` | relais WebSocket (et la page, en local) |
| `tools/` | générateurs hors ligne (plan, personnages, animations, textures) |
| `docs/` | `domaines/` (décisions, carte des fichiers et vérifications de chaque partie du jeu), `design.md` (conception technique), `marketing/` (logo, captures, visuels et textes prêts à poster) |
| `deploy/`, `render.yaml` | publication de la page ; serveur sur Render |

Règles communes : `CLAUDE.md` ; tâches ouvertes : `PLAN.md` ; tâches finies et journal : `PLAN-archive.md` ; historique technique : `PROGRESS.md`.

## Licence

Le code et les visuels faits dans ce dépôt sont sous licence MIT (`LICENSE`). Ce qui vient de tiers garde sa propre licence, détaillée dans « Crédits » : le plan et le mobilier tirés d'OpenStreetMap (ODbL, dont `shared/map-data.ts` et `tools/map/concorde.json`), les données de la Ville de Paris (ODbL elles aussi, dont `shared/marks-data.ts`, `shared/furniture-data.ts` et `tools/map/data-details/`), les modèles Microsoft Rocketbox (MIT, © Microsoft), les corps, animations et photos en CC0.

## Crédits
**Enseignes** — les noms et emblèmes des grands magasins du boulevard Haussmann sont inventés et dessinés pour ce jeu (`tools/lieux/commun/enseignes.py`) : enseignes inventées, sans lien avec des marques existantes.

**Plan de la place** — dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Le téléchargement brut n'est ni versionné ni embarqué.

**Personnages proches (paquet facultatif, T74) et corps des foules, inclus dans la page (T78)** — modèles Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft, licence MIT : texte dans `tools/humans/proches/LICENCE-Rocketbox-MIT.md` et, à côté du paquet, `client/public/tex/LICENCE-Rocketbox-MIT.txt`. Les fichiers d'origine ne sont pas dans le dépôt ; `tools/humans/proches/pack.py` les ramène sur nos 22 os et efface les imprimés.

**Fond de la carte du joueur (T471)** — contour de Paris, jardin du Luxembourg et jardin des Plantes : © les contributeurs d'OpenStreetMap (ODbL) ; voies, voies d'eau, espaces verts et îlots : © Ville de Paris, opendata.paris.fr, jeux `voie`, `plan-de-voirie-voies-deau`, `espaces_verts`, `plan-de-voirie-emprises-ilots-prives` (ODbL). Simplifiés par `tools/map/carte.py` dans `client/src/jeu/carte-data.ts` ; les relevés bruts ne sont pas versionnés.

**Arbres de la rue Tronchet (T382) et du boulevard Haussmann jusqu'à la place Saint-Augustin (T454)** — positions et hauteurs : © Ville de Paris, opendata.paris.fr, jeu `les-arbres`, licence ODbL ; le relevé brut n'est pas versionné.

**Bas des Champs-Élysées et avenue Winston-Churchill (T490)** — plan, bâtiments, voies et mobilier : © les contributeurs d'OpenStreetMap (ODbL) et © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Boulevard Haussmann vers l'ouest et place Saint-Augustin (T454, T470)** — hauteurs des immeubles et des monuments : © IGN, BD TOPO®, Licence Ouverte 2.0 (https://geoservices.ign.fr/bdtopo) ; le relevé brut n'est pas versionné.

**Écorce des arbres (T302)** — relief tiré de la photo « Bark Brown 02 » de Rob Tuytel, Poly Haven (https://polyhaven.com/a/bark_brown_02), CC0 1.0 : `tools/arbres/ecorce.py` → `client/src/decor/ecorce-data.ts` ; la photo d'origine n'est pas dans le dépôt. Écorce des platanes de la rue Royale : photo « Bark Platanus » de Dimitrios Savva, Poly Haven (https://polyhaven.com/a/bark_platanus), CC0 1.0 : `tools/map/zones_royale_platanes.py` → paquet `client/public/zones/royale-v13.txt` ; photo d'origine hors dépôt.

**Voirie et mobilier** — passages piétons, îlots directionnels, positions de l'éclairage, de la signalisation et des bornes : © Ville de Paris, opendata.paris.fr, données sous licence ODbL (https://opendatacommons.org/licenses/odbl/ ; jeux `plan-de-voirie-passages-pietons`, `plan-de-voirie-ilots-directionnels`, `plan-de-voirie-mobiliers-urbains-bornes-barrieres-potelets`, `signalisation-tricolore`, `eclairage-public` : licence lue dans le catalogue le 25 déc. 2026, qui ne donne la Licence Ouverte pour aucun d'eux) ; les tables dérivées restent sous ODbL, le téléchargement brut n'est ni versionné ni embarqué (`tools/map/marks.py` → `shared/marks-data.ts`, `tools/map/furniture.py` → `shared/furniture-data.ts`, `tools/map/data-details/`). Bordures abaissées, corbeilles, arceaux, bouches de métro et caméras : © les contributeurs d'OpenStreetMap, ODbL.

**Personnages** — corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), CC0. Textures, vêtements, coiffures et expressions : générés par le code de ce dépôt.

**Animations** — clips de la « Universal Animation Library » 1 et 2 de Quaternius, CC0, recalés hors ligne sur notre squelette de 22 os (`tools/anim/retarget.py` → `client/src/anim-data.ts`). Les clips du plaquage au sol à deux sont écrits par code (`tools/anim/prise.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués.

**Photos du paquet facultatif** (pierre des façades et des monuments, ciel) — ambientCG « Tiles143 », Poly Haven « Beige Wall 002 » et « Kloofendal 48d Partly Cloudy (Pure Sky) », CC0 (`tools/tex/pack.py`, `tools/tex/ciel.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués ; seul le paquet encodé l'est (`client/public/tex/`).

**Œuvres représentées, gare Saint-Lazare (T453)** — « L'Heure de tous » et « Consigne à vie », Arman, 1985 : œuvres protégées, © leurs ayants droit, redessinées par le code de ce dépôt (`tools/lieux/commun/oeuvres.py`) sans fichier de tiers ; la licence MIT ne couvre pas ces deux œuvres.

**Tout le reste** (textures, sculptures, voitures, musique, sons) est généré par le code de ce dépôt.

**Logo et visuels** (`docs/marketing/`) : dessinés et composés par le code de ce dépôt, à partir de captures du jeu (on y voit donc aussi les photos et les personnes créditées plus haut) ; lettrage du logo tracé à la main, sans police.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marketing/logo/logo-fond-sombre.svg">
    <img src="docs/marketing/logo/logo-fond-clair.svg" width="260" alt="Projet Obélisque">
  </picture>
</p>
