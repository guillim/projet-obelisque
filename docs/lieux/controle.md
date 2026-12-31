# Contrôle d'acceptation d'un lieu (T361)

Depuis `client/` : `node test/lieu.mjs <nom> [--json] [--images]` (sans nom : toutes les zones de `ZONES`). Les mêmes règles passent dans `--fast` (`test/lieu-1` à `lieu-10.test.mjs`, banc `lieu-banc.mjs` ; `lieu-defauts-banc.mjs` montre chaque règle en défaut). **À lancer dès le premier paquet d'un lieu**, avant toute passe de détail. Aucun code par lieu : catalogue et paquet suffisent.

| Règle | Refuse |
|---|---|
| `marche-mur-invisible` | un arrêt sans rien de dessiné à 1,2 m |
| `marche-corps`, `marche-genou` | une face traversable à 1 m (0 case de 25 cm) ou 0,5 m (amas > 4) |
| `marche-poches` | 4 m² ou plus inatteignables, hors pelouses déclarées (`vie.pelouses`) |
| `solide-sans-dessin`, `marche-eau` | un solide touchable sans dessin ; marcher sur l'eau (à plus de 3 m sous le sol, elle ne compte que là où rien de dessiné ne porte : un tablier de pont, T824) |
| `budget-*` | plus de `octetsMax` ou de 1 600 000 octets téléchargés en gzip, 60 000 triangles au pire endroit (exception du propriétaire, 30 déc. : 80 000 pour `notredame` seul, `exceptions.mjs`), 40 appels, 24 Mio de textures, attributs d'un matériau de la place non respectés (avec la marge et la part de chaque sorte) |
| `porte`, `raccord`, `catalogue` | zone non jointe à la place ; murs remplacés décalés (> 0,75 m en plan ou 4 m au faîte sur plus de 10 % des tronçons de 8 m) ; version, aire ou pièce remplacée fausses |
| `camera-pres`, `-derriere`, `-coupe`, `-masse` | pose tous les 3 m, 8 caps, distance et hauteur lues dans `src/tuning.ts`, `glisseMur` du jeu : à moins de 3 m du joueur ; hors de l'aire malgré la place derrière le joueur ; face à moins de 45 cm (≤ 40 ‰) ; dans un bloc haut (≤ 20 ‰) |
| `vie-*` | passants et voitures absents d'un cinquième de la profondeur ou loin du fond ; sièges tous près de la porte ; quelqu'un dans un solide |

**Modèle à l'échelle (T826).** Une copie d'échelle supérieure à 2 (un monument aux cotes divisées par 5) est échantillonnée aux cotes du jeu, hauteur de pose comprise (`dessiner`, `lieu/monde.mjs`). Avant, ses murs ne comptaient pas comme dessinés : arrêts « sans dessin » à tort, et passages au travers non vus.

Un défaut vrai et accepté va dans `client/test/lieu/exceptions.mjs` (zone, règle, valeur maximale, raison) : la règle échoue s'il empire, l'essai aussi quand la ligne ne sert plus.

`--images` (sonde, hors `--fast`) : construit `dist/`, ouvre le jeu en rendu logiciel et écrit `qa/lieu/<nom>.jpg`, douze vues à la caméra de jeu avec appels et triangles. La 12e est la sortie dans la nuit de fête, forcée (aucune zone n'y ouvre).

T364 : `--court` écrit `<nom>-court.jpg`, cinq de ces vues sans la nuit ; `--vue x,y,cap` (répétable, `--net` : vues en 1688 × 780 gardées une à une, T748 ; mètres et degrés, 0 = est, 90 = vers la Madeleine) écrit `<nom>-vues.jpg`, les vues demandées dans une seule sonde, et prévient si une pose n'est pas atteinte à pied. La sonde passe 20 images de jeu après chaque pose (à 6, le personnage était pris couché). `--neuf` (d'office pour un paquet v1) écrit `ATTENTION` au-dessus de 75 % d'un budget, sans échouer.
T1244 : le contrôle suit le relief du paquet (`solDe`, `lieu/monde.mjs`) : hauteurs de corps et de genou, caméra et copies se comptent depuis le sol en pente. Un lieu `sansRue` ne s'ouvre pas à l'approche : la sonde y reprend la partie, comme en solo.
T626 : `--seul`, avec `--vue` ou `--court`, monte le lieu sans son parent ni ses enfants (le catalogue d'essai des lieux hors jeu) : on voit ses vues `repli-*`, et la porte fermée d'un enfant.

**Entre deux photos, rien n'est dessiné (T1027, `lieu/voile.mjs`)**, pour `--images` de `lieu.mjs` et de `raccord.mjs` : le jeu tourne sans dessiner, à l'horloge pressée (0,1 s de jeu par image), puis la sonde dessine trois images et photographie. Après chaque pose elle attend (60 s au plus, sinon `ATTENTION` dans la sortie) les voisins et devantures en chargement ; les vues « porte fermée » du raccord n'attendent pas. Mesuré sur 4 cœurs, `dist/` compris : esplanade 5 vues 73 → 50 s, 12 vues avec la nuit 175 → 97 s, malesherbes (chaîne de 6 lieux) 153 → 73-78 s.

**La page vit dans une fenêtre de 104 × 48 (T1041)**, agrandie à 844 × 390 le temps de chaque photo : les trois images d'avant se dessinent en petit, une seule en grand. La finesse est imposée (1, ou 2 avec `--net`) : le jeu, mesuré lent, restait à 0,75 point par pixel et toutes les vues étaient floues ; `ATTENTION … floue` si cela revenait. Mesuré sur `havre`, 4 vues `--net`, 4 cœurs, une mesure de chaque : 162 → 135 s et 305 → 224 s de processeur ; avec `--seul`, 94 → 93 s et 190 → 164 s. Le gain est surtout la netteté ; reste le départ du jeu (44 à 50 s).
Chaque attente va jusqu'à 10 min au lieu de 3 (départ mesuré à 136 s à charge 6 sur 4 cœurs, même en petite fenêtre). Un échec s'écrit `ÉCHEC de la capture` avec l'étape, la durée, la charge de la machine, les erreurs de page, les vues déjà prises et quoi faire ; `temps :` donne la durée de chaque étape d'une capture réussie.

- **Les chiffres peuvent monter** : avant, un voisin encore en chantier était parfois photographié et sous-compté (malesherbes « fond » : 45 appels et 92 k triangles, en vrai 82 et 174 k). Une vue peut donc dépasser 150 appels ou 350 000 triangles alors qu'elle passait.
- **Ne se voit plus** : une erreur qui ne naîtrait qu'en dessinant une position intermédiaire. Une erreur de page reste toujours rapportée.
- `IMAGES=anciennes` rend l'ancienne façon (tout dessiné, sans horloge ni attente), pour comparer un doute.

`npm run check -- --lieu <nom> [<nom>…]` (depuis `client/` ; tous les noms donnés sont contrôlés, T506) : le contrôle du lieu, les essais des zones (`vitest`, plus `<nom>.*` et les anciens du lieu), tsc et docs, en parallèle : 14 s (rue Royale), 20 s (Tuileries) sur 4 cœurs. `--fast` en entier une fois à la fin. Pour une seule devanture, plus court : `--devanture <nom>` (T1041, `docs/domaines/tests.md`).

Limites : le dessin est échantillonné par cases de 25 cm, les faces transparentes comptent comme dessinées ; la caméra à pied n'a pas de collision (dos au mur elle passe dedans : compté, pas jugé, B712) ; rien ici ne juge l'aspect : regarder la planche.

## Maillages à portée (T624)
`budget-triangles` et `budget-appels` ne comptent un maillage qui a une `portee` que là où le moteur le dessine : à moins de cette distance de sa boîte (`enPortee` de `regles.mjs`, même calcul que `aPortee` de `client/src/zones/zones.ts`). Les lots de copies étaient déjà comptés ainsi. De même pour une pièce qui a un `haut` (T1283, `aHauteur` de `regles.mjs`, avec `reglerHaut` du moteur) : comptée pour une caméra à 3 m. Un lieu qui se voit d'en haut borne le reste dans son essai (`t1283-sommet` pour l'Étoile).

## Raccord de deux lieux (T720b)

Depuis `client/` : `npm run raccord -- <parent> <enfant> [--sans-bati] [--images] [--ref=<git>] [--tout]`. Ne pas réécrire de script de raccord : un contrôle qui manque s'ajoute à `client/test/lieu/passage.mjs`, avec son défaut injecté dans `t720b-raccord.test.mjs`. Tout est lu du catalogue et des paquets ; l'ordre des noms est libre, toutes les portes de la paire (`parent` et `liens`) sont jugées. Code 0 : bon, avis compris ; 1 : un défaut bloque ; 2 : l'outil n'a pas pu juger.

**Deux niveaux.** `FAIL` bloque et se corrige. `AVIS` se dit et ne bloque pas : **ne le corriger que si c'est vite fait.** `DÉJÀ` : le même défaut est sur la référence, pas plus nombreux ni pire ; il ne bloque pas cette livraison (`--tout` : il bloque). La référence, nommée avec son commit dans chaque message, est `origin/main` (ou `--ref`) ; si le code jugé y est déjà (après une fusion), l'état d'avant la fusion qui l'a apporté, une branche de plusieurs commits comprise ; sur la ligne principale, celui d'avant le dernier commit qui a changé le jeu (`lieu/reference.mjs`, B1065). Elle se choisit avant l'étape 1 : un paquet refait salit le dossier. La branche de référence n'est contrôlée que si un défaut bloque (une vingtaine de secondes de plus).

1. **Bâtit** l'enfant et le parent jusqu'à ce que rien ne bouge (`lieu.py --tours`), et nomme les maillages qui oscillent encore. Il faut les relevés (`lieu.py <nom> --releve`). `versions` : un paquet qui diffère de la référence sous le même nom doit monter de version.
2. **Juge**, une ligne par contrôle, avec l'endroit et quoi corriger :

| Contrôle | Bloque | Avis |
|---|---|---|
| `porte` | barrière d'un des deux paquets absente, hors de son créneau (parent : -1 à 2 m de la porte du catalogue ; enfant : -4,5 à -2,2 m), ou décalée de l'autre de plus de 2,5 m en travers | |
| `passage`, `facade` | aucun chemin de 40 m de chaque côté ; un mur coupé à 1,5 m et à 3 m de haut par ce chemin (158 m de part et d'autre), vues lointaines remplacées exclues | |
| `largeur` | moins de 3,5 m de chaussée libre d'un seul tenant, à 60 m de la porte | moins de 4,9 m |
| `poches` (les aires seules) | arrêt avant la porte en poussant droit, de 8 et 15 m, sur l'ouverture et un mètre de plus, qu'un écart de deux secondes ne débloque pas | redan : l'écart suffit |
| `voiture 8 m/s`, `14 m/s`, `à pied`, chaque sens | choc, arrêt, barrière encore fermée devant un marcheur ou une voiture à 8 m/s, plus de deux lieux chargés (quatre à un carrefour), façade lointaine dessinée à 15 m ou moins ; vrai moteur, vrais paquets (`porte-voiture.mjs`) | ouverture tardive sans choc à 14 m/s, ou juste devant soi ; façade lointaine à 35 m ou moins |
| `budgets`, `lieu` | les règles ci-dessus pour les deux lieux, exceptions connues comprises | |

3. **`--images`** : `qa/raccord/<parent>-<enfant>.jpg`, huit vues (porte fermée et ouverte, face, biais, retour), une seule sonde ; la planche d'avant devient `-avant.jpg` et les deux sont mises l'une sous l'autre. Les deux lieux sont seuls au catalogue (sauf porte d'un lien) : leurs autres voisins n'y sont pas.

Mesuré sur 4 cœurs, trois processus à la fois : 15 à 22 s sans bâtir (31 s pour trois portes), 48 s en bâtissant `maubeuge3` et `maubeuge4`, 95 s `opera` et `fayette`, environ 70 s de plus avec `--images`.

Limites : l'outil ne voit ni trou de ciel ni pan en l'air, regarder la planche ; un seul chemin par porte et par mode, au plus large ; un `déjà ouvert au départ` ne juge pas l'ouverture ; pas de trafic au banc ; un lieu `horsJeu` est refusé (retirer le champ, puis `lieu.py --catalogue`). Un reflet posé derrière une vitrine (`vitrage.py`) qui traverse une rue est un vrai défaut : `facade` le voit (`havre-verre` jusqu'à la v20, corrigé par T731).

## Avant de dessiner un raccord (T716)
`node test/lieu.mjs --raccord <parent> [--porte x,y,nx,ny] [<enfant>]`, **avant tout dessin** (5 s, sans navigateur). Il dit ce qui reste au pire point sous chaque plafond (triangles, appels, octets, téléchargés, textures), l'écart d'atlas de façades (python3, numpy, Pillow), les deux voisins à moins de 210 m de la porte, la marge à `BORNE_M` et `ZONES_PROTO`. Dernière ligne et sortie : `POSSIBLE` (0), `À ALLÉGER D'ABORD` (1, combien), `IMPOSSIBLE` (3, pourquoi) ; 2 : erreur. `--paquet <…-vN.txt>` juge une ancienne version du parent sortie de Git (sans ses annexes).

Réserve demandée, médianes des raccords publiés le 28 déc. (`RESERVE`, `test/lieu/raccord-avant.mjs`) :

| | Triangles | Appels | Fichier | Téléchargé | Textures |
|---|---|---|---|---|---|
| Parent (20 raccords : 179 à 8 161 triangles, 2 à 13 appels) | 4 000 | 6 | 62 000 | 47 000 | 0,5 Mio |
| Enfant (sa vue du parent) | 2 400 | 5 | 55 000 | 42 000 | - |

Limites : une médiane, pas un minimum (un raccord serré tient dessous : `havre` vers la rue d'Amsterdam, 2 576 triangles). La part de sol d'où un voisin reste en vue ne change pas le verdict ; rien ne remplace la marche à la porte.
