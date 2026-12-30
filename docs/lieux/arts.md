# Quai François-Mitterrand et passerelle des Arts (lieu `arts`)

Demande du propriétaire, 29 décembre 2026 : « mapper depuis le Louvre jusqu'à l'église Notre-Dame de Paris ». Premier des lieux de cette suite (`arts`, `pontneuf`, `orfevres`, `notredame` ; `colonnade` par la cour Carrée), enfant de `galerie`, en voiture et à pied. Faits, cotes, sources et état de chaque étape : `docs/details-arts.md`. Raccord vu de `galerie` : `louvre.md`, « `galerie` raccordée à `arts` ».

| Tâche | Étape | État |
|---|---|---|
| T822 | 1. Volumes, lumière, sol : Seine, quais, pont (`style.fleuve`) | fait, à relire |
| T822 | 2. Façades du palais, grille de l'Infante, rive gauche (`style.facade_seine`) | fait, à relire |
| T822 | 3. Palais de l'Institut, passerelle (`style.institut`) | fait, à relire |
| T822 | 4. Arbres, quai bas, bouquinistes, bancs, passants (`commun/quai_vie.py`) | fait, à relire |
| T822 | 5. Raccord à `galerie` (`style.partage`), ouverture, voisins | fait, à relire |
| T827 | Place rendue dans `galerie` avant le raccord | fait, à relire |

## Ce qui est en jeu (v12)

- Porte ouest (1110,5 ; -145,7), au bout est de `galerie`, qui devient un carrefour : `galerie`, `louvre` et `arts` se dessinent ensemble. En ligne : serveur de niveau 18.
- Porte est (1500 ; -63,6), ouverte sur `pontneuf` (T824 ; en ligne : serveur de niveau 21) ; barrière `porte-pontneuf` tant que son paquet manque.
- **v12 (T824, 30 déc.)** : plus rien des barrières fixes au ras du sol chez `pontneuf` ni chez `galerie` ; la chaussée prend sur 60 m le ton de la sienne (`style.paves_vers`) ; un étage de baies de plus aux maisons de `loin-pontneuf`. Détail : `pontneuf.md`, « Raccords ».
- Sur la carte : « Quai François-Mitterrand » (le nom que porte aussi `galerie`, écrit une fois à l'échelle de la ville) et « Passerelle des Arts ». Aucun repère, aucun commerce.

## Voisins à l'ouverture (T822, étape 5, 29 déc.)

Rien corrigé : aucun défaut trouvé, aucun paquet rebâti.

- **Outils** : `node test/lieu.mjs arts galerie quai louvre`, code 0 ; `npm run raccord -- galerie arts --sans-bati` : bon sur 16, un avis (`poches` : 5 redans sur 60 départs, aucun arrêt sans issue) ; `galerie louvre` : bon sur 16, quatre avis d'ouverture tardive, les mêmes mot pour mot sur `origin/main` (ca9a30e9), sauf « 3 lieux chargés » au lieu de 2 (le carrefour).
- **Regardé, porte fermée** (`lieu.mjs --vue`, caméra de jeu) : de `galerie` à 25 m de la porte (1085 ; -146), seul et avec ses voisins : le palais continue derrière la barrière, l'Institut, la rive gauche et ses arbres sont là, rien en l'air ; de `galerie` à (800 ; -165) ; de la cour de `louvre` par les guichets (1064 ; -100, cap 300) : rive gauche et barrières dans l'arche, pas de trou ; de `quai` (400 ; -165) et de la place (80 ; -165) : rien de doublé ni en l'air, l'est y est trop loin pour en dire plus (non comparé à `origin/main`).
- **Porte ouverte** : la sonde `--vue` pose le joueur sans marcher et `arts` n'y est pas ouvert à la prise de vue ; les vues ouvertes sont celles de la planche du raccord (`raccord --images`, étape 5) : arbres, candélabres et palais une seule fois. Au banc, à pied, le lointain d'`arts` n'est plus dessiné à moins de 77 m.
- **Faible à l'image** : porte fermée, au-delà du palais, le quai se perd dans une brume claire, sans la grille de l'Infante ni les arbres du trottoir.

## Limites

Celles de `details-arts.md`, « État après l'étape 5 ». Non vérifié : iPhone, temps d'image, nuit, neige, jeu en ligne (serveur à redéployer).
