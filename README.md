<p align="center">
  <a href="https://guillim.github.io/projet-obelisque/"><img src="docs/marketing/banniere.jpg" width="100%" alt="Projet Obélisque : Paris en monde ouvert, dans le navigateur de ton téléphone. Capture du jeu, joueur à pied devant l'obélisque de la Concorde."></a>
</p>

# Projet Obélisque

**Paris en monde ouvert, dans le navigateur de ton téléphone.** Un jeu de rue original, aux dimensions réelles : de l'Arc de triomphe à Notre-Dame, des Invalides à la place de Clichy, on se promène, on conduit, on saute les pyramides du Louvre, on fait un câlin aux passants. Tout part de l'obélisque de la Concorde, qui donne son nom au jeu. Une adresse, rien à installer.

### [Jouer maintenant : guillim.github.io/projet-obelisque](https://guillim.github.io/projet-obelisque/)

Sur téléphone, tenu en paysage, commandes tactiles. En solo tout de suite, ou à plusieurs avec SE CONNECTER.

> **In English.** Projet Obélisque is an original open-world street game for phones that runs in the browser. It is Paris at real size, starting from the obelisk of the Place de la Concorde: the Champs-Élysées up to the Arc de Triomphe, the Tuileries and the Louvre, Notre-Dame, the Opéra and the Grands Boulevards, the Invalides, the Saint-Lazare station, the Place de Clichy. Not every street is there yet. Walk, drive, ride a bike or a scooter, jump off the Louvre pyramids, take the double loop, hug passers-by, race against the clock. Nothing to install: [open the link](https://guillim.github.io/projet-obelisque/) on a phone held in landscape. The interface follows your browser's language (ten languages, English included). Play solo, or join other players with the online button (a free server that may take about a minute to wake up; multiplayer has not been tried between real phones yet). Want to help? Start with [`CONTRIBUTING.md`](CONTRIBUTING.md); it is in French, like the code comments and most of the docs. The code is under the MIT licence; the map and other third-party data keep their own. The rest of this page is in French.

## En images

<p align="center">
  <img src="docs/marketing/captures/01-place.jpg" width="49%" alt="À pied sur la place, l'obélisque et les palais de la rue Royale au fond">
  <img src="docs/marketing/captures/02-conduite.jpg" width="49%" alt="Au volant d'une voiture rouge dans la circulation, à 52 km/h, l'obélisque à droite">
  <img src="docs/marketing/captures/03-looping.jpg" width="49%" alt="La moto de course monte dans la première boucle du double looping, à 92 km/h">
  <img src="docs/marketing/captures/04-fontaine.jpg" width="49%" alt="La fontaine sud, ses jets d'eau, l'obélisque derrière">
  <img src="docs/marketing/captures/05-concert.jpg" width="49%" alt="Le concert : la foule des spectateurs devant la scène">
  <img src="docs/marketing/captures/06-nuit.jpg" width="49%" alt="Le festival de nuit : ciel violet, guirlandes sur l'obélisque, un groupe de personnes sous les candélabres">
  <img src="docs/marketing/captures/07-arc.jpg" width="49%" alt="Au volant en haut des Champs-Élysées, à 48 km/h, l'Arc de triomphe devant">
  <img src="docs/marketing/captures/08-louvre.jpg" width="49%" alt="À pied dans la cour Napoléon, la pyramide du Louvre en face">
  <img src="docs/marketing/captures/09-tremplin.jpg" width="49%" alt="Une voiture rouge monte sur le verre de la pyramide du Louvre, à 99 km/h">
  <img src="docs/marketing/captures/10-notre-dame.jpg" width="49%" alt="À pied sur le parvis, la façade de Notre-Dame">
</p>

Captures du jeu telles quelles, interface comprise, sans retouche. Les six premières (la Concorde) datent du 23 déc. 2026, version `e58c2ff` de `main` ; les quatre dernières (Arc de triomphe, Louvre, Notre-Dame) du 31 déc. 2026, versions `0134402` et `65c1dec`, avec la caméra d'aujourd'hui, plus proche. `docs/marketing/README.md` dit comment les refaire. Plan de Paris : © OpenStreetMap contributors.

## Où l'on va

On commence sur la place de la Concorde. Au bord, les rues s'ouvrent quand on s'en approche ; 50 lieux sont ouverts aujourd'hui, à pied et en voiture sauf mention contraire. Tout Paris n'y est pas : il s'agrandit lieu par lieu.

| Direction | Lieux |
|---|---|
| **Vers l'ouest** | les Champs-Élysées et leurs jardins, le Rond-Point, l'avenue George-V, la place de l'Étoile et l'Arc de triomphe |
| **Vers l'est** | le jardin des Tuileries (à pied, avec sa fête foraine), le Carrousel et la Cour Carrée (à pied), la Colonnade et la place du Louvre (à pied), la cour Napoléon et ses pyramides, la rue de Rivoli, la place Vendôme, les quais, la passerelle des Arts, le Pont Neuf et la place Dauphine, le quai des Orfèvres, Notre-Dame et son parvis (à pied) |
| **Vers le nord** | la rue Royale, la Madeleine, le boulevard Haussmann et les grands magasins, l'Opéra, les Grands Boulevards (Capucines, Italiens et Montmartre), les rues La Fayette et Le Peletier, la rue de Maubeuge jusqu'au boulevard de la Chapelle |
| **Vers le sud** | le pont de la Concorde, le palais Bourbon, le quai d'Orsay, l'esplanade et l'hôtel des Invalides (à pied) |
| **Vers le nord-ouest** | la gare Saint-Lazare et ses trains (à pied), les rues de Rome et de la Pépinière, la rue d'Amsterdam, la place de Clichy, le boulevard des Batignolles, le boulevard Malesherbes, la place Saint-Augustin, la gare de Pont-Cardinet (à pied), le boulevard de Courcelles jusqu'au parc Monceau |
| **Par la carte** | la Butte Montmartre : la basilique du Sacré-Cœur, son square et son funiculaire (à pied ; un appui long sur la carte y téléporte) |

Il y a aussi des passages secrets vers des mondes parallèles. On ne dit pas où : cherche.

La liste exacte est dans `shared/lieux/`, l'histoire de chaque lieu dans `docs/lieux/`.

## Ce qu'on y fait

- **Se déplacer.** 8 véhicules partagés, dont une monoplace et une moto de course bien plus rapides ; les voitures garées et celles de la circulation se prennent aussi. Vélos, scooters et trottinettes garés se prennent partout ; dans les Tuileries, rosalies, quads et motos tout-terrain.
- **Faire des figures.** Double looping, à prendre à plus de 71 km/h en voiture ; frein à main pour déraper (trop serré, c'est le tonneau) ; roue arrière et roue avant à moto ; les pyramides du Louvre servent de tremplins.
- **Croiser du monde.** Sur la place, 36 promeneurs qui ont leurs buts et leur mémoire, une foule de 200 personnes, un concert et ses 150 spectateurs, un camion à crêpes et sa file, des pigeons.
- **Gestes entre personnes**, avec les mêmes règles pour tout le monde (joueur, autre joueur, promeneur) : câlin (la personne devient un ami qui te suit et te défend 2 min), coup de poing, coup de pied, plaquage. Personne n'est blessé, tout le monde se relève.
- **Franchir les obstacles** à pied, sans bouton : bornes, barrières, voitures, scène. On peut aussi s'asseoir sur les bancs.
- **S'amuser.** Grande roue, autos tamponneuses et montagnes russes aux Tuileries ; ballon cœur qui t'emporte à 10 m ; neuf émoticônes, dont le selfie.
- **Se mesurer.** Tour chronométré, courses de ski et de patinage, avec un classement des meilleurs temps ; jeu du chat à plusieurs.

<details>
<summary>Le détail des chocs de voitures</summary>

Le choc est dosé par la vitesse. À plus de 11 km/h, étincelles, poussière et bruit de tôle ; à plus de 29 km/h, le moteur fume, des débris volent, la voiture pivote. Au troisième choc entre voitures, ou d'un seul coup à plus de 100 km/h, c'est l'épave : boule de feu, souffle qui renverse les personnes proches, conducteur éjecté (tous se relèvent), puis une voiture neuve au bout de 20 s. Heurter un mur ou un poteau abîme aussi la voiture : tôle, vitres, pneus, direction. Une batte de baseball existe, pour les voitures seulement.

</details>

Jeu original : aucun nom, logo, personnage ni ressource d'un jeu existant ; voitures sans marque, enseignes connues sous un nom déformé. Projet indépendant, sans lien avec la Ville de Paris.

## Comment jouer

| Pour | On fait |
|---|---|
| Commencer | JOUER (seul, tout de suite) ou SE CONNECTER (à plusieurs) |
| Marcher, courir, sprinter | le joystick : plus on le pousse, plus on va vite |
| Prendre une voiture, un vélo, une trottinette | MONTER, qui apparaît à côté ; puis SORTIR ou DESCENDRE |
| Conduire | le joystick seul ; FREIN À MAIN pour déraper ; KLAXON |
| Agir avec quelqu'un | CÂLIN, POING, PIED, PLAQUER |
| Se repérer | le bouton carte, à côté des émoticônes : plan de Paris et lieux ouverts |

Les textes suivent la langue du navigateur : français, anglais, espagnol, allemand, italien, portugais, russe, arabe, chinois simplifié, hindi ; anglais pour les autres. En solo, on reprend là où l'on s'était arrêté.

**À plusieurs.** Le serveur public est sur une offre gratuite : il s'endort sans joueur et met environ une minute à se réveiller. 48 joueurs au plus en tout. On choisit un pseudo de 2 à 16 caractères ; il n'y a pas de texte libre entre joueurs, seulement les émoticônes. Un lieu tout neuf peut rester fermé en ligne tant que le serveur, mis à jour à la main, ne le connaît pas ; en solo il est ouvert.

**Téléchargement.** La page pèse 5,1 Mo (2,6 Mo compressée). Ensuite arrivent, pendant la partie, les photos de façades et de ciel (1,6 Mo), les personnes détaillées (jusqu'à 10,8 Mo) et chaque lieu quand on s'en approche (2 Mo au plus environ). Mieux vaut le Wi-Fi la première fois.

## Où en est le projet

- Le jeu change presque chaque jour : tout ce qui est fusionné dans `main` et passe les vérifications est publié automatiquement.
- Il est pensé pour l'iPhone, où la fluidité passe avant tout le reste. Le propriétaire l'essaie sur le sien, mais **la plupart des nouveautés récentes n'ont jamais été vérifiées sur un vrai téléphone**, et le multijoueur jamais entre deux vrais téléphones.
- Rien n'est promis sur ordinateur, même si un clavier marche (flèches ou ZQSD).
- Limites connues : en tête de chaque fichier de `docs/domaines/`. Tâches en cours et idées : `PLAN.md`.

## Contribuer

Les pull requests sont bienvenues, écrites à la main ou avec un agent. [`CONTRIBUTING.md`](CONTRIBUTING.md) donne le chemin : par où commencer, comment prendre une tâche, quoi lancer avant d'ouvrir une PR.

## Lancer le jeu chez soi

```
# clone léger (un clone complet pèse environ 2 Go)
git clone --filter=blob:none https://github.com/guillim/projet-obelisque.git
cd projet-obelisque/client && npm ci
npm run dev                      # développement
npx vite build                   # → client/dist/index.html, une seule page (jeu solo)

# vérifications courantes, depuis client/
npx tsc --noEmit
node test/docs.mjs
npx vitest run <essais touchés>  # la liste entière tourne sur GitHub, à chaque PR

# serveur multijoueur (relais WebSocket qui sert aussi la page), depuis server/
npm ci && npm run build && npm start     # port 2567
```

Technique : Three.js 0.187.0, Vite, TypeScript strict. Chaque téléphone fait autorité sur son propre joueur ; le serveur relaie les états 15 fois par seconde, vérifie le bon sens des déplacements et des gestes, et possède l'état partagé. Vue d'ensemble : [`docs/design.md`](docs/design.md).

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `shared/` | simulation déterministe et protocole, sans rendu ; commun au client et au serveur |
| `client/` | le jeu (`src/`), ses vérifications (`test/`), les paquets chargés en jeu (`public/`) |
| `server/` | relais WebSocket, classement (et la page, en local) |
| `tools/` | générateurs hors ligne (plan, lieux, personnages, animations, textures) |
| `docs/` | `domaines/` (règles et décisions de chaque partie du jeu), `lieux/` (les lieux et comment les bâtir), `design.md` (conception technique), `marketing/` (logo, captures, textes prêts à poster) |
| `deploy/`, `render.yaml` | publication de la page ; serveur sur Render |

Règles communes : `CLAUDE.md` et `docs/regles/` ; tâches ouvertes : `PLAN.md` ; tâches finies : `PLAN-archive.md` ; historique technique : `PROGRESS.md`.

## Licence

Le code et les visuels faits dans ce dépôt sont sous licence MIT (`LICENSE`). Ce qui vient de tiers garde sa propre licence, détaillée dans « Crédits » : le plan et le mobilier tirés d'OpenStreetMap (ODbL, dont `shared/map-data.ts` et `tools/map/concorde.json`), les données de la Ville de Paris (ODbL elles aussi, dont `shared/marks-data.ts`, `shared/furniture-data.ts` et `tools/map/data-details/`), les modèles Microsoft Rocketbox (MIT, © Microsoft), la base de visage ICT-FaceKit (MIT, © USC Institute for Creative Technologies), les corps, animations et photos en CC0.

## Crédits

**Plan et données de carte : © [les contributeurs d'OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL.** Aussi : © Ville de Paris (ODbL), © IGN (Licence Ouverte 2.0), modèles Microsoft Rocketbox et ICT-FaceKit (MIT), sculptures d'après des scans CC BY 4.0. Le détail, source par source, est dans les volets.

**Remerciements** — Guillaume Lancrenon.

<details>
<summary>Plan, voirie et carte</summary>

**Plan de la place** — dimensions et positions (terre-plein, anciens fossés, fontaines, pavillons, balustrades, colonnes rostrales, candélabres, feux, arbres, façades, quai et pont) : © les contributeurs d'OpenStreetMap, données sous licence ODbL (https://www.openstreetmap.org/copyright). Extraction : `tools/map/extract.py` ; le fichier dérivé `shared/map-data.ts` et `tools/map/concorde.json` restent sous ODbL. Le téléchargement brut n'est ni versionné ni embarqué.

**Voirie et mobilier** — passages piétons, îlots directionnels, positions de l'éclairage, de la signalisation et des bornes : © Ville de Paris, opendata.paris.fr, données sous licence ODbL (https://opendatacommons.org/licenses/odbl/ ; jeux `plan-de-voirie-passages-pietons`, `plan-de-voirie-ilots-directionnels`, `plan-de-voirie-mobiliers-urbains-bornes-barrieres-potelets`, `signalisation-tricolore`, `eclairage-public` : licence lue dans le catalogue le 25 déc. 2026, qui ne donne la Licence Ouverte pour aucun d'eux) ; les tables dérivées restent sous ODbL, le téléchargement brut n'est ni versionné ni embarqué (`tools/map/marks.py` → `shared/marks-data.ts`, `tools/map/furniture.py` → `shared/furniture-data.ts`, `tools/map/data-details/`). Bordures abaissées, corbeilles, arceaux, bouches de métro et caméras : © les contributeurs d'OpenStreetMap, ODbL.

**Fond de la carte du joueur (T471)** — contour de Paris, jardin du Luxembourg et jardin des Plantes : © les contributeurs d'OpenStreetMap (ODbL) ; voies, voies d'eau, espaces verts et îlots : © Ville de Paris, opendata.paris.fr, jeux `voie`, `plan-de-voirie-voies-deau`, `espaces_verts`, `plan-de-voirie-emprises-ilots-prives` (ODbL). Simplifiés par `tools/map/carte.py` dans `client/src/jeu/carte-data.ts` ; les relevés bruts ne sont pas versionnés.

</details>

<details>
<summary>Rues et lieux autour de la place</summary>

**Arbres de la rue Tronchet (T382) et du boulevard Haussmann jusqu'à la place Saint-Augustin (T454)** — positions et hauteurs : © Ville de Paris, opendata.paris.fr, jeu `les-arbres`, licence ODbL ; le relevé brut n'est pas versionné.

**Pont de la Concorde, palais Bourbon et quai d'Orsay (T783, T788)** — plan, emprises et voies : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures et mobilier relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO® (Licence Ouverte 2.0) ; le relevé brut n'est pas versionné. Photos et plaquettes regardées, aucune copiée : `docs/details-bourbon.md`.

**Quais du Louvre, passerelle des Arts, Pont Neuf et place Dauphine (T822, T824)** — plan, emprises, voies et commerces : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures et murs : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO®, Licence Ouverte 2.0 ; le relevé brut n'est pas versionné.

**Quai des Orfèvres, Palais de Justice et Sainte-Chapelle (T825), parvis et cathédrale Notre-Dame (T826)** — plan, emprises, voies et commerces : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures, murs et volumes bâtis : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO®, Licence Ouverte 2.0 ; le relevé brut n'est pas versionné. Photos Panoramax (CC BY-SA 4.0) et articles de Wikipédia (CC BY-SA 4.0) consultés pour les faits, aucun copié : `docs/details-orfevres.md`, `docs/details-notredame.md`.

**Esplanade des Invalides (T785, T789)** — plan, emprises et voies : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures et mobilier relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO® (Licence Ouverte 2.0) ; le relevé brut n'est pas versionné. Photos regardées, aucune copiée : `docs/details-esplanade.md`.

**Boulevard des Capucines et des Italiens (T800, T924)** — plan, emprises, voies, commerces et kiosques : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures et mobilier relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO® (Licence Ouverte 2.0) ; le relevé brut n'est pas versionné. Photos regardées, aucune copiée : `docs/details-capucines.md`.

**Fin du boulevard des Italiens et boulevard Montmartre (T801, T941)** — plan, emprises, voies, commerces et kiosques : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures et mobilier relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO® (Licence Ouverte 2.0) ; le relevé brut n'est pas versionné. Photos regardées, aucune copiée : `docs/details-montmartre.md`.

**Hôtel des Invalides (T786, T787, T789)** — plan, emprises et voies : © les contributeurs d'OpenStreetMap (ODbL) ; arbres relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; hauteurs : © IGN, BD TOPO® (Licence Ouverte 2.0), lues par OpenCities (ci-dessous) ; le relevé brut n'est pas versionné. Documents du musée de l'Armée, photos et Wikipédia consultés, rien copié : `docs/details-invalides.md`.

**Basilique du Sacré-Cœur (`tools/lieux/commun/sacre_coeur.py`)** — contour du mur extérieur, centres des absidioles, plan du campanile et altitudes du sol : © IGN, BD TOPO® et RGE ALTI® (Licence Ouverte 2.0), et plan cadastral (DGFiP, Licence Ouverte 2.0), relevés dans `tools/lieux/butte/sacre-coeur-cotes.json` ; les autres cotes sont publiées ou mesurées sur des photos qui ne sont pas versionnées.

**Butte Montmartre (T1243 à T1249)** — plan, voies et volées : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, murs et mobilier relevés : © Ville de Paris, opendata.paris.fr (ODbL) ; altitudes du sol, aplanies au droit des murs et des paliers : © IGN, RGE ALTI® (Licence Ouverte 2.0) ; le relevé brut n'est pas versionné.

**Boulevard Malesherbes (T583)** — plan, bâtiments, voies et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures, kiosques, murs et portes : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Rues Vignon, des Mathurins, Godot-de-Mauroy et de Sèze (T589)** — plan, bâtiments, voies, commerces et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; volumes bâtis, arbres, bordures, kiosques, murs et portes : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Rue de la Pépinière, rue de Rome et rue de l'Arcade (T585)** — plan, bâtiments, voies, commerces et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; volumes bâtis, bordures, kiosques, murs et portes : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Rue des Mathurins et rue Pasquier (T587, T710)** — plan, bâtiments, voies, commerces et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; volumes bâtis, bordures, arbres, murs et portes : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Bas des Champs-Élysées et avenue Winston-Churchill (T490)** — plan, bâtiments, voies et mobilier : © les contributeurs d'OpenStreetMap (ODbL) et © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Tour de l'Opéra Garnier (T620)** — plan, emprise et parties du palais, bâtiments, voies et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; arbres, bordures, kiosques, murs et portes : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Rue d'Amsterdam et place de Clichy (T616, T617)** — plan, emprises, voies, commerces et mobilier : © les contributeurs d'OpenStreetMap (ODbL) ; volumes bâtis, trottoirs, bordures, arbres et mobilier : © Ville de Paris, opendata.paris.fr (ODbL) ; le relevé brut n'est pas versionné.

**Boulevard Haussmann vers l'ouest et place Saint-Augustin (T454, T470)** — hauteurs des immeubles et des monuments : © IGN, BD TOPO®, Licence Ouverte 2.0 (https://geoservices.ign.fr/bdtopo) ; le relevé brut n'est pas versionné.

**Rue Le Peletier et suite de la rue La Fayette (T652)** — hauteurs des immeubles : © IGN, BD TOPO®, Licence Ouverte 2.0 (https://geoservices.ign.fr/bdtopo) ; le relevé brut n'est pas versionné.

**Rue de Maubeuge, de Châteaudun à la Chapelle (T711 à T715)** — hauteurs des immeubles et de la gare du Nord : © IGN, BD TOPO®, Licence Ouverte 2.0 (https://geoservices.ign.fr/bdtopo) ; orthophoto de l'IGN (même licence) regardée, non copiée ; le relevé brut n'est pas versionné.

**Hauteurs d'égout des immeubles des lieux neufs (T633)** — carte : [OpenCities](https://opencities.dev), © [les contributeurs d'OpenStreetMap](https://www.openstreetmap.org/copyright), données sous licence [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) ; hauteurs : © IGN, BD TOPO® (https://geoservices.ign.fr/bdtopo), Licence Ouverte 2.0. Seuls les nombres sont lus (`tools/map/opencities.py`, `docs/lieux/opencities.md`) : ni leurs modèles ni leurs façades ; les fichiers téléchargés ne sont ni versionnés ni livrés.

**Photos de référence** — des photos libres de Panoramax (Licence Ouverte 2.0, CC BY-SA 4.0) et de Wikimedia Commons ont été regardées pour dessiner les lieux ; aucune n'est copiée, ni dans le dépôt ni dans le jeu. Sources, lieu par lieu : `docs/details-concorde.md`, `docs/details-royale-tuileries.md`, `docs/details-haussmann.md`, `docs/details-augustin.md`, `docs/details-pepiniere.md`, `docs/details-amsterdam.md`, `docs/details-clichy.md`, `docs/details-louvre-*.md`, `docs/details-rivoli-commerces.md`, `docs/details-fayette.md`, `docs/details-maubeuge-sud.md`, `docs/details-maubeuge-nord.md`, `docs/details-bourbon.md`, `docs/details-esplanade.md`, `docs/details-orfevres.md`, `docs/details-notredame.md`, `docs/details-capucines.md`, `docs/details-montmartre.md`.

</details>

<details>
<summary>Personnages et animations</summary>

**Personnages proches (paquet facultatif, T74) et corps des foules, inclus dans la page (T78)** — modèles Microsoft Rocketbox (https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft, licence MIT : texte dans `tools/humans/proches/LICENCE-Rocketbox-MIT.md` et, à côté du paquet, `client/public/tex/LICENCE-Rocketbox-MIT.txt`. Les fichiers d'origine ne sont pas dans le dépôt ; `tools/humans/proches/pack.py` les ramène sur nos 22 os et efface les imprimés. Aussi, inclus dans la page (T1121) : la marche des joueurs et des promeneurs, tirée de neuf de ses clips de marche (`tools/anim/marche.mjs`). Dans le paquet facultatif (T1471, T1494) : 46 clips tirés de 45 captures d'homme et de femme (départs, arrêts, marches, virages, attentes ; `tools/anim/mouvements.mjs`), nommées dans la notice.

**Tête sculptée du héros (paquet facultatif, T1230)** — forme de base et expressions : ICT-FaceKit (https://github.com/ICT-VGL/ICT-FaceKit), Copyright (c) 2020 USC Institute for Creative Technologies, licence MIT : texte dans `tools/humans/tete/LICENCE-ICT-FaceKit-MIT.md` et, à côté du paquet, `client/public/tex/LICENCE-ICT-FaceKit-MIT.txt`. Les fichiers d'origine ne sont pas dans le dépôt. Le visage est un mélange inventé qui ne représente personne ; peau, yeux, cheveux et barbe sont produits par `tools/humans/tete/`.

**Personnages** — corps, visages, mains et squelette : maillage de base et cibles MakeHuman / MPFB2 (makehumancommunity), CC0. Textures, vêtements, coiffures et expressions : générés par le code de ce dépôt.

**Animations** — clips de la « Universal Animation Library » 1 et 2 de Quaternius, CC0, recalés hors ligne sur notre squelette de 22 os (`tools/anim/retarget.py` → `client/src/anim-data.ts`). Les clips du plaquage au sol à deux sont écrits par code (`tools/anim/prise.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués.

</details>

<details>
<summary>Sculptures, œuvres et enseignes</summary>

**Sculptures du Louvre** — sculptures du Louvre d'après des scans 3D sous licence CC BY 4.0, réduits et modifiés : HoangHiepVu (Louis XIV ; arc du Carrousel et ses soldats), pattarrian (Montaigne), Pholution (Goethe et Schiller), B.CHAMPIER (François Rude), percapto (La Montagne, Les Trois Nymphes, L'Action enchaînée, Hommage à Cézanne), 3Dystopia (La France victorieuse, Faune au chevreau), iceb (Thésée), crlnvl (Retour de chasse), via Sketchfab ; sources et modèles : `tools/lieux/commun/scans/LICENCES.md`. Licence : https://creativecommons.org/licenses/by/4.0/. Les quatre façades de l'arc sont peintes d'après le même scan. Les sculptures de l'Arc de triomphe de l'Étoile sont composées par le code à partir de ces mêmes modèles réduits. Places des hommes illustres de la cour Napoléon d'après le plan « Hommes illustres - Palais du Louvre.svg », Paris 16, Wikimedia Commons, licence CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).

**Œuvres représentées, gare Saint-Lazare (T453)** — « L'Heure de tous » et « Consigne à vie », Arman, 1985 : œuvres protégées, © leurs ayants droit, redessinées par le code de ce dépôt (`tools/lieux/commun/oeuvres.py`) sans fichier de tiers ; la licence MIT ne couvre pas ces deux œuvres.

**Œuvre représentée, jardin des Tuileries (T568)** — « L'Arbre des voyelles », Giuseppe Penone, 1999 : œuvre protégée, © l'artiste, redessinée par le code de ce dépôt (`tools/lieux/commun/arbre_voyelles.py`) sans fichier de tiers ; la licence MIT ne couvre pas cette œuvre.

**Œuvres représentées, jardins des Champs-Élysées (T575)** — « Bouquet of Tulips », Jeff Koons, 2019, © Jeff Koons, et « Salon », Alison Saar, 2024, © Alison Saar : œuvres protégées, redessinées par le code de ce dépôt (`tools/lieux/commun/oeuvres_champs.py`) sans fichier de tiers ; la licence MIT ne couvre pas ces deux œuvres.

**Enseignes** — lettres et emblèmes dessinés pour ce jeu (`tools/lieux/commun/enseignes.py`, `enseignes_rue.py`), sans aucun logo réel. Les marques connues portent un nom volontairement déformé, clin d'œil parodique, sans lien ni affiliation avec elles. Des petits commerces indépendants apparaissent sous leur vrai nom, à leur vraie adresse, d'après OpenStreetMap et des photos libres, sans affiliation, partenariat ni approbation de leur part.

</details>

<details>
<summary>Photos, écorces, logo et le reste</summary>

**Photos du paquet facultatif** (pierre des façades et des monuments, ciel) — ambientCG « Tiles143 », Poly Haven « Beige Wall 002 » et « Kloofendal 48d Partly Cloudy (Pure Sky) », CC0 (`tools/tex/pack.py`, `tools/tex/ciel.py`). Les fichiers d'origine ne sont ni versionnés ni embarqués ; seul le paquet encodé l'est (`client/public/tex/`).

**Écorce des arbres (T302)** — relief tiré de la photo « Bark Brown 02 » de Rob Tuytel, Poly Haven (https://polyhaven.com/a/bark_brown_02), CC0 1.0 : `tools/arbres/ecorce.py` → `client/src/decor/ecorce-data.ts` ; la photo d'origine n'est pas dans le dépôt. Écorce des platanes de la rue Royale : photo « Bark Platanus » de Dimitrios Savva, Poly Haven (https://polyhaven.com/a/bark_platanus), CC0 1.0 : `tools/map/zones_royale_platanes.py` → paquet `client/public/zones/royale-v13.txt` ; photo d'origine hors dépôt.

**Logo et visuels** (`docs/marketing/`) : dessinés et composés par le code de ce dépôt, à partir de captures du jeu (on y voit donc aussi les photos et les personnes créditées plus haut) ; lettrage du logo tracé à la main, sans police.

**Tout le reste** (textures, sculptures, voitures, musique, sons) est généré par le code de ce dépôt.

</details>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marketing/logo/logo-fond-sombre.svg">
    <img src="docs/marketing/logo/logo-fond-clair.svg" width="260" alt="Projet Obélisque">
  </picture>
</p>
