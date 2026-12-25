# Contrôle d'acceptation d'un lieu (T361)

Depuis `client/` : `node test/lieu.mjs <nom> [--json] [--images]` (sans nom : toutes les zones de `ZONES`). Les mêmes règles passent dans `--fast` (`test/lieu.test.mjs`). **À lancer dès le premier paquet d'un lieu**, avant toute passe de détail. Aucun code par lieu : catalogue et paquet suffisent.

| Règle | Refuse |
|---|---|
| `marche-mur-invisible` | un arrêt sans rien de dessiné à 1,2 m |
| `marche-corps`, `marche-genou` | une face traversable à 1 m (0 case de 25 cm) ou 0,5 m (amas > 4) |
| `marche-poches` | 4 m² ou plus inatteignables, hors pelouses déclarées (`vie.pelouses`) |
| `solide-sans-dessin`, `marche-eau` | un solide touchable sans dessin ; marcher sur l'eau |
| `budget-*` | plus de `octetsMax`, 60 000 triangles au pire endroit, 40 appels, 24 Mio de textures, attributs d'un matériau de la place non respectés (avec la marge et la part de chaque sorte) |
| `porte`, `raccord`, `catalogue` | zone non jointe à la place ; murs remplacés décalés (> 0,75 m en plan ou 4 m au faîte sur plus de 10 % des tronçons de 8 m) ; version, aire ou pièce remplacée fausses |
| `camera-pres`, `-derriere`, `-coupe`, `-masse` | pose tous les 3 m, 8 caps, distance et hauteur lues dans `src/tuning.ts`, `glisseMur` du jeu : à moins de 3 m du joueur ; hors de l'aire malgré la place derrière le joueur ; face à moins de 45 cm (≤ 40 ‰) ; dans un bloc haut (≤ 20 ‰) |
| `vie-*` | passants et voitures absents d'un cinquième de la profondeur ou loin du fond ; sièges tous près de la porte ; quelqu'un dans un solide |

Un défaut vrai et accepté va dans `client/test/lieu/exceptions.mjs` (zone, règle, valeur maximale, raison) : la règle échoue s'il empire, l'essai aussi quand la ligne ne sert plus.

`--images` (sonde, hors `--fast`) : construit `dist/`, ouvre le jeu en rendu logiciel et écrit `qa/lieu/<nom>.jpg`, douze vues à la caméra de jeu avec appels et triangles (mesuré : 92 s depuis T364, 4 cœurs). La 12e est la sortie dans la nuit de fête, forcée (aucune zone n'y ouvre).

T364 : `--court` écrit `<nom>-court.jpg`, cinq de ces vues sans la nuit (52 à 53 s mesurés) ; `--vue x,y,cap` (répétable, mètres et degrés, 0 = est, 90 = vers la Madeleine) écrit `<nom>-vues.jpg`, les vues demandées dans une seule sonde, et prévient si une pose n'est pas atteinte à pied. La sonde attend 20 images après chaque pose (à 6, le personnage était pris couché). `--neuf` (d'office pour un paquet v1) écrit `ATTENTION` au-dessus de 75 % d'un budget, sans échouer.

`npm run check -- --lieu <nom>` (depuis `client/`) : le contrôle du lieu, les essais des zones (`vitest`, plus `<nom>.*` et les anciens du lieu), tsc et docs, en parallèle : 14 s (rue Royale), 20 s (Tuileries) sur 4 cœurs. `--fast` en entier une fois à la fin.

Limites : le dessin est échantillonné par cases de 25 cm, les faces transparentes comptent comme dessinées ; la caméra à pied n'a pas de collision (dos au mur elle passe dedans : compté, pas jugé, B712) ; rien ici ne juge l'aspect : regarder la planche.
