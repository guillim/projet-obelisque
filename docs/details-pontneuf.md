# Pont-Neuf (`pontneuf`, T824) : faits, cotes et sources

Quai du Louvre après le pont des Arts, Pont Neuf, statue d'Henri IV, square du Vert-Galant, place Dauphine. En jeu ; ce qui est dessiné, décisions, budgets et limites : `docs/lieux/pontneuf.md`. Coordonnées du jeu (obélisque, x est, y nord, tourné de 25,8°). Sauf mention, mesuré sur OSM (29 déc. 2026) à environ 1 m ; **supposé** = de mémoire ou estimé.

## Portes et cadre
- Ouest, vers `arts` : (1500 ; -63,6), normale (0,9672 ; 0,2541) ; bordures y -74,6 et -50,4 à x 1500.
- Est, vers `orfevres` : (1850 ; -271), normale (0,886 ; -0,463) ; bordures y -274,8 et -264,9, façades -262,7, parapet -278,7.
- Cadre x 1490 à 1880, y -330 à -10 ; praticable en bandes étroites.
- **Revêtement** (OSM) : le quai est en pavés (`surface=sett`) jusqu'à (1550,8 ; -51,4), en enrobé ensuite ; la rue de l'Amiral-de-Coligny est en pavés. Aucun joint à la porte.

## Dimensions
| Élément | Mesure |
|---|---|
| Quai | axe (1500,-63) (1580,-46) (1660,-33) (1748,-18) ; chaussée 16 à 18 m ; parapet côté Seine y -52 à -38 ; quai bas en dessous |
| Grand bras (nord) | 154 m, sept arches de 16,40 à 19,40 m d'ouverture (W) ; axe penché ~2,5°, contour OSM 22,7 m hors demi-lunes ; dessiné : 16,6 à 19,3 m entre piles |
| Petit bras (sud) | 78 m, cinq arches de 9 à 16,70 m (W) ; contour OSM 23,1 m ; dessiné : 13,5 à 15,3 m pour les trois du milieu, les deux des culées coupées par le quai |
| Demi-lunes | saillie ~2,5 m sur OSM, 2,8 dessinée ; 6 par côté au grand bras, 4 au petit ; les deux côtés d'une pile sont décalés de 3 à 5 m |
| Pont entier | 238 m ; 20,50 m de large : chaussée 11,50 et deux trottoirs de 4,50 (W) ; l'emprise OSM, plus large, gagne en plan (23,0 et 22,6 m dessinés) ; 381 mascarons (W) |
| Candélabres | dessinés en 1854 par Victor Baltard (W) : noirs, lanterne unique à couronne, deux par demi-lune, à ses coins, sur un dé de pierre (Panoramax) ; hauteur **supposée** |
| Statue | (1714,5, -201), emprise 5 × 2 m ; bronze de F.-F. Lemot ; socle blanc ; inaugurée en 1818 (W) |
| Terrasse | x 1701 à 1729, y -222 à -182, murée ; deux volées de 33 marches à x 1703 |
| Square | x 1603 à 1691, y -212 à -184 (~88 × 28 m) ; deux pelouses x 1624 à 1684 ; 24 arbres OSM (tilleuls 6, marronniers 4, charmes 2, arbres de Judée 2...) ; 1 642 m² (W) ; dessiné à -4,85 m, d'après les 33 marches |
| Place Dauphine | triangle sablé x 1798 à 1881, base ~50 m à l'est ; 43 marronniers ; entrée ~6 m entre x 1764 et 1778 (102 × 67 m hors tout, W) |
| Façades Dauphine | sud : égout 19 à 25,5 m, 5 à 7 niveaux ; nord : 16 à 20,5 m |
| Statue dessinée | socle 3,8 m et cavalier 4,15 m, lus sur photos à environ 10 % (aucune source chiffrée trouvée : **supposés**) ; quatre marches grises de 16 cm ; grille et solide 14,3 × 12,4 m |
| Eau | jeu : -6,5 m (comme `decor/sud.ts`, x > 110) |

## Teintes (lues sur photos, **supposées** au rendu)
Pierre du pont et du quai : beige clair grisé. Pavés du pont et de la place : gris foncé ; trottoirs en dalles gris beige. Candélabres et grilles : noir vert. Statue : bronze presque noir, socle blanc crème. Pavillons de l'entrée Dauphine : brique rouge orangé, chaînes de pierre claire, toits d'ardoise. Sol de la place : sable beige. Eau : vert sombre.

## Sources
- **W** : Wikipédia en français, « Pont Neuf », « Place Dauphine » et « Square du Vert-Galant » (lues le 29 déc. 2026, faits seulement).
- OSM (ODbL) par `lieu.py --releve` ; OpenCities ; BD TOPO (58 bâtiments, 42 rapprochés).
- Panoramax : d8b258f5-3de7-4bf4-8397-6da4eba867fd et bdd2812c-a415-4838-9ea7-ae157810a334 (pont, statue, pavillons, 1er juil. 2025), 3ef9707b-c444-4227-9e72-594560e3a205 (Dauphine, 1er juil. 2025), 8eaf610b-1ba5-41b1-815f-2bc667f6100f (28 juin 2026 : **installation temporaire bâchée sur le pont**, à ne pas dessiner), bb4b59b8-fed7-4793-a741-93075d4df658 (Saint-Germain-l'Auxerrois, 8 mai 2025), 2b68ef4e-ab24-4c58-a22c-5e8ca74d50d0 (quai des Orfèvres, 25 juil. 2025 : chantier avec bâches publicitaires).
- Place du pont : nom OSM officiel « Place du Pont-Neuf - Christo et Jeanne-Claude ».
