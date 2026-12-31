# Gare de Pont-Cardinet (`cardinet`)

Zone piétonne autonome (`rang: 65`, `proto: 5`, sans parent de voirie) construite dans son repère local au sud du quai A (`repere: [-1560.0, 2033.6, 158.56]`, 145 rue Cardinet, 75017 Paris).

## Niveaux et architecture

- **Quais en contrebas (`z = 0,10 m`, ballast à `-0,78 m`)** : tranchée ferroviaire à 3 voies principales (voies 1, 2 et 3), murs de soutènement en meulière, portail sud du tunnel des Batignolles, passerelle piétonne Marcelle-Henry au nord, caténaire 25 kV, quai A marchable (abri acier anthracite + verrière, panneaux bleu nuit `PONT-CARDINET`, écran des départs, bancs) et quai B décoratif. La rame stationnée sur la voie 2 est isolée dans `rame-v2-brut` / `rame-v2-metal` pour son remplacement dynamique en PR 5.
- **Liaison verticale (`y = 48..58 m`, `+3,60 m`)** : escalier (24 marches) et escalator inox montant du quai A vers la passerelle vitrée, assortis à `PLATEAUX[1]` dans [shared/pentes.ts](../../shared/pentes.ts), flanqués d'une cage d'ascenseur PMR vitrée.
- **Passerelle vitrée (`x = -2,4..8,5 m`, `z = 3,70 m`)** : extension 2024 en acier anthracite et grandes baies panoramiques surplombant la tranchée ferroviaire, couverte d'une verrière zénithale.
- **Bâtiment voyageurs 1922 (`x = 8,5..21,5 m`, `z = 3,70 m`)** : murs en brique claire et pierre de taille, hall à voûtes en croix et frise de mosaïque, portiques de validation ouverts au centre, automates, tableau des départs, deux commerces intégrés (`CAFÉ CARDINET`, `KIOSQUE DU PONT`), marquise d'entrée vitrée et horloge d'angle sur la façade est.
- **Parvis rue Cardinet (`x = 21,5..35,0 m`, `z = 3,70 m`)** : pavage clair, garde-corps métallique du pont Cardinet surplombant les voies, bancs, lampadaires parisiens, jardinières et façades Batignolles en décor de fond (le parc Martin-Luther-King est reporté à une PR ultérieure).

## Trajet à bord

- **Une seule heure par image (T1221, `jeu/train.ts`)** : `preparerTrain`, avant tout le reste du rendu, donne la même heure à la rame, au joueur à bord et à la caméra, et place le joueur entre deux pas de simulation. Le corps marche dans la rame (`Pose.porteX/porteY`, `docs/domaines/personnages/marche.md`) ; sans cela il tremblait de dizaines de centimètres à 80 km/h.

## Budget et rendu

- **0 programme de shader nouveau** : réutilise uniquement `sol`, `t38-vitres`, `nappe-eau`, `vcFlat` et `vcMetal` (7 appels de dessin, ~3 000 triangles, ~210 Ko, 12,2 Mo de textures).
- **Aucune marque réelle** ni logo ferroviaire (`docs/lieux/enseignes.md`).
