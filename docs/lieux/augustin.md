# Boulevard Haussmann vers l'ouest et place Saint-Augustin (lieu `augustin`)

## T454, le relevé et le brouillon (26 déc.)

Cotes, choix de la porte et sources : `docs/details-augustin.md`. Hors du jeu (`horsJeu`) jusqu'au raccord.

- **Constructeur** `augustin` (`tools/lieux/commun/augustin.py`), une croisée de rues avec en plus : `pieces` `eglise`, `chapelle`, `cavaliere` (dessin : T470) et `grille` { `haut`, `pts` } ; `sable` (contours en sable, hors pelouses) ; les rues fermées par la barrière basse de la rue du Havre d'un bout à l'autre (11 000 triangles de moins que barrières et potelets de T386).
- **Origine du repère à la porte** : le balayage des fronts part de (0, 0) ; hors du cadre, aucun front n'est trouvé et le lieu n'a que des murs nus.
- **Deux constructions** quand l'aire change : `elaguer` lit l'aire écrite par la précédente ; avec une aire vide il retire les façades du fond.
- `elaguer` ignore maintenant les enfants `horsJeu` : le paquet du parent ne change pas pour un brouillon. `haussmann` et `havre` rebâtis avec et sans ces changements : mêmes octets.
- **Budgets** (`lieu.mjs --neuf`) : 1 409 504 octets (67 %), 44 738 triangles au pire (75 %), 26 appels (65 %), textures 18,5 Mio (77 %, seul `ATTENTION` : le sol n'a déjà que 0,55 × 0,65 m par texel). Neuf vues, le lieu seul : 102 appels et 228 892 triangles au plus, dans le square.
- **Exception** `catalogue` dans `exceptions.mjs` : l'aire de `haussmann` ne va pas encore à la porte. À retirer au raccord.

## T470, les monuments (26 déc.)

- **Fichiers** : `monuments.py` (église, enclos, chapelle, socle), `cavaliere.py` (cheval et cavalière, deux niveaux), `atlas_monuments.py` (une image de 1024 × 512 : pierre, saints, frise, rose, baies, coupole, pignons). Matériaux dérivés de ceux des murs vitrés et des troncs : aucun programme nouveau.
- **La lumière est peinte dans l'atlas** : le front de l'église, son flanc droit et l'entrée de la chapelle sont à l'ombre toute la journée du jeu ; sans creux noircis ni arêtes claires, la sculpture y disparaît. Les sous-faces prennent un morceau bleuté et sombre : le renvoi chaud du matériau à l'ombre les dorait.
- **Une corniche avancée laisse voir le ciel par-dessous** si le mur s'arrête à son pied : monter le mur derrière elle (fait aux flancs et aux piliers).
- **Statue** : 2 646 triangles à moins de 32 m, 848 au-delà, marge de 2 m du moteur ; les deux boîtes se recouvrent à 5 cm près (`augustin.test.mjs`).
- **Cour ouverte** : on entre par le passage de 2,5 m du pavillon. Galeries, chapelle, perron, haies et bancs arrêtent. En vrai le pavillon a des marches : le sol du jeu est plat.
- **Budgets** : 1 685 940 octets (80 %), 51 718 triangles au pire (86 %), 28 appels (70 %), textures 21,2 Mio (88 %). Vues du jeu, lieu seul, avant puis après : place 31 appels et 66 760 triangles, 32 et 74 548 ; cour 44 et 70 566, 43 et 88 155 ; boulevard Malesherbes 37 et 80 542, 39 et 86 667.
- **À l'estime** : décor du fond du porche, apôtres et saints (figures génériques), grilles des galeries, rosiers, pierres tombales, intérieurs noirs. Le bas des deux tourelles du chevet n'est pas dessiné : on ne le voit de nulle part dans l'aire. Six bancs sur les 38 du relevé, où personne ne s'assied : les passants assis de `assis.ts` ne connaissent en rue que le long banc double.

## Pour le raccord à `haussmann`

- **Ce qui ferme aujourd'hui** : l'aire du boulevard s'arrête à la rue Tronchet (y 0) ; à l'ouest, barrières et potelets, les deux fronts dessinés sur 70 m, puis une façade nue. `tronchet` s'arrête à sa porte (0, 960). Aucune aire jouable ne touche ce côté.
- **Deux enfants ouverts** : l'arbre et le cycle les admettent, deux lieux chargés, trois si l'un est occupé. **Aucune pièce de moteur nécessaire**, à une condition, essayée sur la règle seule (`defautsChaine`, aire de `haussmann` prolongée) : entre y -4 et 20, l'aire ne doit pas dépasser x 5 (essayé : 5 passe, 8 non). Au-delà, on voit la porte de la rue du Havre depuis celle de la rue Tronchet, à 112 m, et aucune des deux zones ne céderait la place. L'angle nord-ouest du carrefour (trottoir et refuge) reste donc derrière une barrière.
- **Place à trouver dans `haussmann`** : 40 appels sur 40, 58 068 triangles. Il lui faut une barrière, une vue lointaine du boulevard et 67 m d'aire. Les fronts y sont déjà. C'est le vrai obstacle.
- **Ici**, gardés pour la vue du retour : 3 000 triangles et 11 appels au moins (reste 8 282 et 12, dont 3 000 triangles pour les façades de T451).
- `proto` 6 : `ZONES_PROTO` à monter, serveur à redéployer à la main.

## Limites

Caserne et cercle en façades ordinaires, avec boutiques ; platanes partout, le square a seize genres ; lampadaires à lanternes remplacés par des mâts simples ; sol plat. Le dos de la chapelle n'a pas été regardé. Temps d'image non mesuré, rien sur iPhone, jamais vu enchaîné, jamais de nuit.

## T451 (26 déc.)

Façades de l'atlas sculpté, `relief` plafonné à 1,5 : 48 162 triangles (51 718 avant). À relief 2 partout, 77 573 : hors budget. T455 peut monter à 2 les fronts proches de la porte.
