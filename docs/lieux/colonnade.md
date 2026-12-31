# Colonnade du Louvre et place du Louvre (lieu `colonnade`)

Demande du propriétaire, 29 décembre 2026 : « mapper depuis le Louvre jusqu'à l'église Notre-Dame de Paris ». La branche à pied de cette suite, enfant de `carree` : on y entre par la voûte du pavillon central. Faits, cotes, sources et état de chaque étape : `docs/details-colonnade.md`.

| Tâche | Étape | État |
|---|---|---|
| T823 | 1. Volumes, lumière, sol | fait, à relire |
| T823 | 2. Façade de la Colonnade | fait, à relire |
| T823 | 3. Saint-Germain-l'Auxerrois, beffroi, ancienne mairie | fait, à relire |
| T823 | 4. Arbres, grille, mobilier, autocars | fait, à relire |
| T823 | 5. Horizon au sud, branchement des boutiques | fait, à relire |
| T823 | 6. Arcs-boutants, chapelles, pelouses | fait, à relire |
| T823 | 7. Raccord à `carree`, voisins, catalogue | fait, à relire |

## Ce qui est en jeu (`carree` v7, `colonnade` v11)

- Porte ouest (1464,6 ; 53,19), à pied, sous la voûte de la cour Carrée. En ligne : il faut un serveur au niveau de `ZONES_PROTO` (`shared/proto.ts`), que ce lieu suit.
- Au sud, vers `pontneuf` (1549,1 ; -36,4) : pas encore ouvert.
- Correction après relecture (v11) : bouche de métro, stèle de verre, bouts du fossé, autocars (`details-colonnade.md`, fin).

## Voisins à l'ouverture (T823, étape 7, 29 déc.)

- `louvre` (v13) : rebâti avec la cour Carrée d'aujourd'hui. Sa maille lointaine `loin-carree-carree` ne montre plus la grille fermée du passage est.
- `carree` (v7) : coin noir du passage et colonnes coupées corrigés (`details-colonnade.md`, étape 7).
- `galerie` et `arts` : non rebâtis.
- Résultats des bancs : `PROGRESS.md`, « T823 : `colonnade`, étape 7, voisins, catalogue et docs ».

## Limites

Celles de `details-colonnade.md`, étape 7. Non vérifié : iPhone, temps d'image, nuit, neige, jeu en ligne (serveur à redéployer).
