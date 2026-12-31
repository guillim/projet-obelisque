# Marketing du Projet Obélisque

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/logo-fond-sombre.svg">
    <img src="logo/logo-fond-clair.svg" width="420" alt="Logo horizontal du Projet Obélisque">
  </picture>
</p>

Premier jet (T150, 23 déc. 2026) sur la seule place de la Concorde ; depuis T1262 (31 déc. 2026), l'angle est **Paris en monde ouvert**, la Concorde en tête. Tout ce dossier est fait par le code de `source/` : rien n'est retouché à la main, tout se refait par trois commandes.

Les images montrent le plan de Paris : le crédit **© OpenStreetMap contributors** les accompagne toujours (il est écrit sur les compositions ; à côté d'une capture seule, l'ajouter dans la légende).

## Les fichiers

| Fichier | Taille | Pour quoi |
|---|---|---|
| `logo/icone.svg` | carré | icône sur fond clair ou coloré (avatar, favicon, pastille) |
| `logo/icone-fond-sombre.svg` | carré | la même avec un filet clair, pour les fonds sombres |
| `logo/icone-512.png` | 512×512, fond transparent | là où le SVG n'est pas accepté (avatar d'un réseau social) |
| `logo/logo-fond-clair.svg` | horizontal | icône et nom, texte sombre |
| `logo/logo-fond-sombre.svg` | horizontal | icône et nom, texte clair |
| `banniere.jpg` | 1280×480 | en tête du `README.md` du dépôt |
| `apercu-github.jpg` | 1280×640 | aperçu du dépôt dans les liens partagés : GitHub, Settings → General → Social preview (à envoyer par le propriétaire) |
| `carre.jpg` | 1080×1080 | publication carrée (Instagram, LinkedIn, Mastodon) |
| `story.jpg` | 1080×1920 | story verticale ; le logo, l'adresse et le crédit tiennent entre 250 et 1670 px de haut, hors des zones que les applications recouvrent |
| `captures/01-place.jpg` … `10-notre-dame.jpg` | 1280×720 | captures du jeu : six de la Concorde, quatre d'ailleurs, à poster telles quelles avec le crédit |
| `client/public/partage-v1.jpg` | 1200×630 | carte d'aperçu quand on envoie le lien du jeu : la moto de course en roue arrière sur les pavés, l'obélisque entier, les palais. Publiée avec le jeu. Crédit écrit dans l'image |
| `source/` | | ce qui fabrique tout le reste |

<p align="center">
  <img src="banniere.jpg" width="98%" alt="La bannière du README">
  <img src="apercu-github.jpg" width="49%" alt="L'aperçu GitHub, 1280×640">
  <img src="carre.jpg" width="24%" alt="Le carré, 1080×1080">
  <img src="story.jpg" width="13.5%" alt="La story, 1080×1920">
  <img src="logo/icone-512.png" width="9%" alt="L'icône">
</p>

Chaque image reste sous 200 Ko (limite de `client/test/docs.mjs`, sans exception pour ce dossier) et le dossier sous 2,5 Mo environ (2 Mo avant les quatre captures de T1262).

## Le lien à partager

**`https://guillim.github.io/projet-obelisque/jouer`** : une page de 2 Ko qui porte l'image, le titre et la description, puis ouvre aussitôt le jeu. L'adresse du jeu porte les mêmes balises et marche aussi, mais sa page pèse 5 Mo : une messagerie qui limite la taille lue peut renoncer à l'aperçu. L'image se refait depuis `client/`, après un build, par `node ../docs/marketing/source/captures.mjs --only=partage`. Les messageries gardent l'ancienne image : pour la changer, passer à `partage-v2.jpg` partout où le nom est écrit (`source/vues.mjs`, `client/index.html`, `client/public/jouer.html`, `deploy/publication.mjs`) ; `client/test/partage.test.mjs` le contrôle.

## Le logo

L'idée : **l'aiguille dans l'anneau, sur le plan de la place.** L'octogone est le plan de la place de la Concorde ; l'obélisque est au centre, pierre claire et pyramidion doré ; l'anneau doré est la chaussée qui en fait le tour, celle du tour chronométré. Dans le nom, le I d'OBÉLISQUE est une petite aiguille dorée. Trois pistes ont été dessinées et comparées à 200, 64, 32 et 16 px : l'octogone avec une ombre de cadran solaire (ombre illisible en petit), l'obélisque devant un soleil dans un carré arrondi (lisible mais banal), l'aiguille dans l'anneau sur un disque (net en petit). La version gardée réunit l'octogone de la première et l'anneau de la troisième.

Le lettrage est dessiné trait par trait dans `source/logo.mjs` : aucune police, donc aucune licence de police, et le SVG s'affiche pareil partout.

| Couleur | Code | Emploi |
|---|---|---|
| Encre | `#2a2233` | fond de l'icône, texte sur fond clair, fond des compositions |
| Pierre | `#f4e7cc` | l'aiguille, texte sur fond sombre |
| Or | `#e9b548` | pyramidion, anneau, le I du nom, boutons |
| Or sombre | `#c58f2a` | face à l'ombre du pyramidion, « PROJET » sur fond clair |
| Sable | `#f0c998` | couleur de l'écran d'accueil du jeu ; fond possible derrière l'icône |
| Ombre de pierre | `#d7ae78` | face à l'ombre de l'aiguille |

Encre, pierre, or et sable sont les teintes de l'interface du jeu (`client/index.html`) ; or sombre et ombre de pierre ont été ajoutées pour le logo.

Usage, en bref :

- fond clair ou coloré : `icone.svg`, `logo-fond-clair.svg` ; fond sombre : les deux fichiers `-fond-sombre` ;
- laisser autour du logo un vide d'au moins un quart de sa hauteur ;
- icône : 16 px au moins (les trois formes restent lisibles à 32 px) ; logo horizontal : 140 px de large au moins, en dessous prendre l'icône seule ;
- ne pas déformer, recolorer, pencher, ni poser le logo directement sur une photo chargée (mettre un aplat encre dessous, comme dans les compositions).

## Les captures

Ce sont de vraies images du jeu, interface tactile comprise, à la caméra du jeu derrière le joueur. Page servie en http avec ses deux paquets (photos et ciel, personnes détaillées), finesse la plus haute du jeu, fenêtre de 960×540 points à 2 pixels par point.

- **`01` à `06`, la Concorde** : 23 déc. 2026, version `e58c2ff` de `main`, Chrome sur un Mac (puce graphique). Gardées à la demande du propriétaire (31 déc. 2026 : la place est à ses yeux la mieux faite) : une nouvelle ne les remplace que si elle est nettement meilleure. La caméra du jeu s'est rapprochée depuis.
- **`07` à `10`, ailleurs dans Paris** : 31 déc. 2026, version `0134402` de `main`, Chrome sous Linux sans puce graphique (rendu logiciel : lent, la qualité de l'image tient à côté des premières) ; `09` refaite le même jour, version `65c1dec`.

La seule transformation est la réduction de 1920×1080 à 1280×720 et la compression JPEG. Elles ne disent rien de la fluidité, ni du rendu exact sur un téléphone donné.

<p align="center">
  <img src="captures/01-place.jpg" width="32%" alt="01-place"> <img src="captures/02-conduite.jpg" width="32%" alt="02-conduite"> <img src="captures/03-looping.jpg" width="32%" alt="03-looping">
  <img src="captures/04-fontaine.jpg" width="32%" alt="04-fontaine"> <img src="captures/05-concert.jpg" width="32%" alt="05-concert"> <img src="captures/06-nuit.jpg" width="32%" alt="06-nuit">
  <img src="captures/07-arc.jpg" width="24%" alt="07-arc"> <img src="captures/08-louvre.jpg" width="24%" alt="08-louvre"> <img src="captures/09-tremplin.jpg" width="24%" alt="09-tremplin"> <img src="captures/10-notre-dame.jpg" width="24%" alt="10-notre-dame">
</p>

Plan de Paris : © OpenStreetMap contributors.

| Fichier | Ce qu'on voit |
|---|---|
| `01-place.jpg` | à pied sur la place, l'obélisque, les deux palais et la rue Royale |
| `02-conduite.jpg` | au volant dans la circulation de la voie ouest, à 52 km/h |
| `03-looping.jpg` | la moto de course qui monte dans la première boucle, à 92 km/h |
| `04-fontaine.jpg` | la fontaine sud et ses jets |
| `05-concert.jpg` | le concert et ses spectateurs, un bord du looping à gauche |
| `06-nuit.jpg` | le festival de nuit, derrière le passage secret |
| `07-arc.jpg` | au volant en haut des Champs-Élysées, à 48 km/h, l'Arc de triomphe |
| `08-louvre.jpg` | à pied dans la cour Napoléon, la pyramide en face |
| `09-tremplin.jpg` | la voiture à 8 m du sol sur le verre de la pyramide, à 99 km/h |
| `10-notre-dame.jpg` | à pied sur le parvis, la façade de Notre-Dame (le haut des tours sort du cadre) |

## Refaire

```
node docs/marketing/source/logo.mjs                               # les quatre SVG du logo
cd client && npm ci && npx vite build                             # la page du jeu et ses paquets
node ../docs/marketing/source/captures.mjs                        # les quatre captures 07 à 10 (vues : source/vues.mjs)
node ../docs/marketing/source/compose.mjs                         # bannière, aperçu, carré, story, icône PNG
```

`captures.mjs` et `compose.mjs` ouvrent Chrome par `client/test/navigateur.mjs` ; ce ne sont pas des tests. Les textes des compositions utilisent la police du système : sur une autre machine que le Mac d'origine, leur dessin change un peu. Une capture se règle dans `source/vues.mjs` (position, cap, véhicule) ; `--only=07-arc` n'en refait qu'une. **Les six de la Concorde, marquées `gardee`, ne sont refaites que nommées** (`--only=01-place`), ou vers un autre dossier ; une vue avec `lieu` se prend ailleurs que sur la place : la partie reprend en ce point ; `--essai` les sort en petit dans un dossier temporaire (ou `--out=<dossier>`), sans toucher aux captures suivies.

## Ce qu'on peut dire, et ce qu'on ne dit pas

- **La carte.** L'angle est « Paris en monde ouvert » : écrire Paris, puis nommer des lieux ouverts (Concorde, Champs-Élysées, Arc de triomphe, Louvre, Notre-Dame, Opéra, Grands Boulevards, Invalides, gare Saint-Lazare, place de Clichy). Ne jamais dire que toutes les rues y sont : 50 lieux au 31 déc. 2026, en plus de la place (la liste qui compte est `LIEUX`, `shared/lieux/index.ts`). Ne pas citer un lieu de `HORS_JEU` ni un lieu encore en chantier. L'obélisque reste le point de départ et le nom du jeu : une phrase, pas plus.
- **Multijoueur.** En ligne depuis le 24 déc. 2026 (SE CONNECTER, serveur gratuit, 48 joueurs au plus, une minute environ pour se réveiller), mais jamais essayé entre de vrais téléphones. Ne pas en faire l'accroche avant cet essai.
- **Téléphone, en paysage.** Le jeu est fait pour cela ; ne rien promettre sur ordinateur.
- **Fluidité.** Le seul chiffre relevé : sur l'iPhone du propriétaire, le rapport du jeu a donné 60 images par seconde dans ses quatre vues de mesure, les deux paquets chargés (23 déc. 2026, version `1f921fd` ; `docs/domaines/livraison/histoire/copies.md`). Le citer avec ce contexte, jamais comme une promesse pour tous les téléphones.
- **Jeu original.** Ne le comparer à aucun jeu existant, ne nommer ni jeu ni studio, pas même « dans le style de » (`CLAUDE.md` §3). Pas de marque de voiture.
- **Paris.** Le plan vient d'OpenStreetMap et des données ouvertes de la Ville de Paris ; le projet est indépendant, rien ne doit laisser croire à un partenariat.
- Pas de nombre de joueurs, de citation, de note ni de prix : il n'y en a pas.
- **Ce qui est fait par le code.** Le décor, les voitures, les sons et la plupart des textures ; mais le jeu, et donc les captures, montrent aussi des photos libres (pierre, ciel, CC0) et les personnes Microsoft Rocketbox (MIT). Ne pas écrire que tout est généré par le code.
- **Le code.** Il est public sur GitHub, sous licence MIT depuis le 24 déc. 2026 : on peut écrire « open source ». Le plan de Paris reste sous ODbL et les autres ressources de tiers gardent leur licence (`README.md`, « Licence »).
- **L'adresse.** Un texte à coller porte `https://guillim.github.io/projet-obelisque/jouer`, qui se déplie en carte (« Le lien à partager », plus haut) ; les visuels, où l'on tape l'adresse, gardent la courte, `https://guillim.github.io/projet-obelisque/` (`ADRESSE` dans `source/compose.mjs`), comme le lien du dépôt. Même jeu au bout (GitHub Pages, remis à jour à chaque push sur `main` qui passe les tests). Sensible à la casse : toujours en minuscules.

## Textes prêts à coller

### Phrase d'accroche

- FR : Paris en monde ouvert, dans le navigateur de ton téléphone.
- EN : Paris as an open world, in your phone's browser.

### Description du dépôt GitHub (moins de 350 caractères)

- FR : Paris en monde ouvert, dans le navigateur de ton téléphone. Concorde, Champs-Élysées, Louvre, Notre-Dame, Opéra, Invalides : à pied ou au volant, aux dimensions réelles. Double looping, pyramides en tremplin, câlins aux passants, festival de nuit. Rien à installer, se joue en paysage. Jeu original, écrit avec Three.js.
- EN : Paris as an open world, in your phone's browser. Concorde, Champs-Élysées, Louvre, Notre-Dame, Opéra, Invalides: walk or drive, at real size. Double loop, pyramids as ramps, hugs for passers-by, a night festival. Nothing to install, played in landscape. Original game, built with Three.js.

### Publication courte

- FR : Projet Obélisque : Paris en monde ouvert, dans le navigateur de ton téléphone. On part de la Concorde, on remonte les Champs-Élysées, on saute les pyramides du Louvre en voiture, on flâne devant Notre-Dame, on fait un câlin aux passants. Rien à installer, téléphone en paysage : https://guillim.github.io/projet-obelisque/jouer
- EN : Projet Obélisque: Paris as an open world, in your phone's browser. Start at the Concorde, drive up the Champs-Élysées, jump the Louvre pyramids, stroll up to Notre-Dame, hug a passer-by. Nothing to install, phone in landscape: https://guillim.github.io/projet-obelisque/jouer

### Paragraphe

- FR : Projet Obélisque est un jeu de rue en monde ouvert qui tient dans une page web et se joue sur téléphone, en paysage. C'est Paris, aux dimensions réelles : on part de l'obélisque de la Concorde, et les rues s'ouvrent en avançant, jusqu'à l'Arc de triomphe, au Louvre, à Notre-Dame, à l'Opéra et aux Grands Boulevards, aux Invalides ou à la place de Clichy. On s'y promène à pied, on prend une des voitures, la monoplace ou la moto de course, on tente le double looping, on saute les pyramides du Louvre. Les passants ont leur vie : on peut leur faire un câlin et s'en faire des amis, se chamailler sans que personne soit blessé, écouter le concert, faire la queue au camion à crêpes, s'envoler avec un ballon cœur, et trouver le passage secret vers un festival de nuit. Rien à installer : une adresse suffit. On y joue en solo ou à plusieurs. Le code est ouvert (licence MIT), sur GitHub ; le plan vient d'OpenStreetMap et des données ouvertes de la Ville de Paris.
- EN : Projet Obélisque is an open-world street game that fits in one web page and plays on a phone held in landscape. It is Paris, at real size: you start at the obelisk of the Place de la Concorde, and the streets open as you go, as far as the Arc de Triomphe, the Louvre, Notre-Dame, the Opéra and the Grands Boulevards, the Invalides or the Place de Clichy. Walk around, take one of the cars, the single-seater or the race motorbike, try the double loop, jump the Louvre pyramids. The passers-by have a life of their own: hug them and make friends, squabble without anyone getting hurt, listen to the concert, queue at the crêpe truck, fly away with a heart balloon, and find the secret passage to a night festival. Nothing to install: one link is enough. Play solo or with others. The code is open source (MIT) on GitHub, and the map comes from OpenStreetMap and City of Paris open data.

### Sujets GitHub proposés

`game`, `browser-game`, `mobile-game`, `open-world`, `threejs`, `webgl`, `typescript`, `vite`, `procedural-generation`, `openstreetmap`, `paris`

Commande, à lancer par le propriétaire s'il est d'accord (elle change les réglages du dépôt ; `--homepage` aligne le lien du dépôt sur l'adresse des visuels) :

```
gh repo edit guillim/projet-obelisque --homepage https://guillim.github.io/projet-obelisque/ --description "<la description choisie>" --add-topic game,browser-game,mobile-game,open-world,threejs,webgl,typescript,vite,procedural-generation,openstreetmap,paris
```
