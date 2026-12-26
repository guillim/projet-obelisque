# Boulevard Haussmann vers l'ouest et place Saint-Augustin (lieu `augustin`)

## T454, le relevé et le brouillon (26 déc.)

Cotes, choix de la porte et sources : `docs/details-augustin.md`. Hors du jeu (`horsJeu`) jusqu'au raccord.

- **Constructeur** `augustin` (`tools/lieux/commun/augustin.py`), une croisée de rues avec en plus : `pieces` `eglise`, `chapelle`, `cavaliere` (volumes simples, aux proportions du relevé) et `grille` { `haut`, `pts` } ; `sable` (contours en sable, hors pelouses) ; les rues fermées par la barrière basse de la rue du Havre d'un bout à l'autre (11 000 triangles de moins que barrières et potelets de T386).
- **Origine du repère à la porte** : le balayage des fronts part de (0, 0) ; hors du cadre, aucun front n'est trouvé et le lieu n'a que des murs nus.
- **Deux constructions** quand l'aire change : `elaguer` lit l'aire écrite par la précédente ; avec une aire vide il retire les façades du fond.
- `elaguer` ignore maintenant les enfants `horsJeu` : le paquet du parent ne change pas pour un brouillon. `haussmann` et `havre` rebâtis avec et sans ces changements : mêmes octets.
- **Budgets** (`lieu.mjs --neuf`) : 1 409 504 octets (67 %), 44 738 triangles au pire (75 %), 26 appels (65 %), textures 18,5 Mio (77 %, seul `ATTENTION` : le sol n'a déjà que 0,55 × 0,65 m par texel). Neuf vues, le lieu seul : 102 appels et 228 892 triangles au plus, dans le square.
- **Exception** `catalogue` dans `exceptions.mjs` : l'aire de `haussmann` ne va pas encore à la porte. À retirer au raccord.

## Pour le raccord à `haussmann`

- **Ce qui ferme aujourd'hui** : l'aire du boulevard s'arrête à la rue Tronchet (y 0) ; à l'ouest, barrières et potelets, les deux fronts dessinés sur 70 m, puis une façade nue. `tronchet` s'arrête à sa porte (0, 960). Aucune aire jouable ne touche ce côté.
- **Deux enfants ouverts** : l'arbre et le cycle les admettent, deux lieux chargés, trois si l'un est occupé. **Aucune pièce de moteur nécessaire**, à une condition, essayée sur la règle seule (`defautsChaine`, aire de `haussmann` prolongée) : entre y -4 et 20, l'aire ne doit pas dépasser x 5 (essayé : 5 passe, 8 non). Au-delà, on voit la porte de la rue du Havre depuis celle de la rue Tronchet, à 112 m, et aucune des deux zones ne céderait la place. L'angle nord-ouest du carrefour (trottoir et refuge) reste donc derrière une barrière.
- **Place à trouver dans `haussmann`** : 40 appels sur 40, 58 068 triangles. Il lui faut une barrière, une vue lointaine du boulevard et 67 m d'aire. Les fronts y sont déjà. C'est le vrai obstacle.
- **Ici**, gardés pour la vue du retour : 3 000 triangles et 11 appels au moins (reste 15 262 et 14).
- `proto` 6 : `ZONES_PROTO` à monter, serveur à redéployer à la main.

## Limites

Monuments nus, sans dessin fin ; caserne et cercle en façades ordinaires, avec boutiques ; platanes partout, le square a seize genres ; lampadaires à lanternes remplacés par des mâts simples ; sol plat. Dans le square, le dos de la chapelle et l'angle sud-ouest n'ont pas été regardés. Temps d'image non mesuré, rien sur iPhone, jamais vu enchaîné, jamais de nuit.
