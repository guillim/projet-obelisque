# `bonnenouvelle` : fin du bd Poissonnière, bd de Bonne-Nouvelle (T803, brouillon)

Fiche : `tools/lieux/bonnenouvelle/`. Fermé (`horsJeu`), pas raccordé. Porte d'entrée (1466 ; 1366), porte suivante (1797 ; 1416,5) : toutes deux sur la chaussée relevée, non déplacées. 335 m, cap 8,67°. Ci-dessous, s = mètres depuis la porte le long de cet axe.

## Mesuré (OpenStreetMap, données de la Ville, OpenCities/IGN)

- Chaussée de bordure à bordure : 16,8 m à la porte, 14,4 m à la porte suivante, 14,4 à 17 m entre les deux ; 3 voies à double sens, piste cyclable côté nord. L'axe OSM se bombe de 3 m vers le nord (s 150-180).
- Façades, depuis l'axe : sud (2e) 13 à 17 m ; nord (9e puis 10e) 19 à 22 m de s 0 à 105, puis 23 à 45 m (pavillons d'un niveau devant des immeubles en retrait, esplanade plantée), 19 m de s 305 à 345.
- Trottoirs : sud et nord 9 à 10 m aux extrémités, jusqu'à plus de 25 m au nord au milieu.
- Égouts : 18 à 22 m le plus souvent (15,5 à 25).
- Arbres (Ville), à moins de 25 m de l'axe : 121, dont 112 sophoras, 7 platanes, 2 paulownias ; pas d'environ 6 m ; jusqu'à trois rangs au nord (s 132-260).
- Kiosques et édicules (environ 4,3 × 3 m) : s 9 (sud), 31 (nord), 229 (nord). Métro : Rue du Faubourg Poissonnière et Bonne Nouvelle (bouches à s 6, 21, 239-258). Abribus s 1, 25, 132, 319. Feux s 52, 113, 252, 293. Horloge s 61 (sud).
- Rues latérales (s au débouché) : faubourg Poissonnière N 43-52, Poissonnière S 52-58 (piétonne), Notre-Dame-de-Recouvrance S 80-83, Ville-Neuve S 113-116, Thorel S 143-146, Hauteville N 176-180, Notre-Dame-de-Bonne-Nouvelle S 193-200 (14 marches qui descendent), impasse Bonne-Nouvelle N 251, Mazagran N 286-293.

## Trottoir sud surélevé

- De s 295 à 316 : un escalier (5 lignes relevées à 0,33 m ; environ 8 marches comptées sur photo vers s 298).
- De s 316 à la porte suivante et au-delà (s 382) : mur de soutènement en pierre et grille de fer, à 8,3 m de l'axe ; hauteur 1,5 à 2 m **estimée sur photo, non mesurée**. Terrasse haute avec cafés ; en bas, 3,5 m de trottoir au niveau de la chaussée.
- Rendu possible en sol plat : mur, grille et marches en décor, la partie haute hors de l'aire (on ne monte pas), façades dessinées au-dessus. **Fait** : l'aire s'arrête à 8,2 m et le bord porte des potelets. **Pas fait** : ni mur, ni grille, ni marches ne sont dessinés.

## Repères

- **Grand Rex** (angle rue Poissonnière, s 0-58, sud) : voir `notables.json`. 1932, Auguste Bluysen (mort en 1952) et John Eberson (mort en 1954) ; sculptures de façade d'Henri-Édouard Navarre (mort en 1971, à confirmer) ; façades et toits inscrits en 1981. Tour d'environ 9 × 9 m au sol (volumes de la Ville), sommet vers 37 m (une seule photo).
- **Théâtre du Gymnase** (nord, s 100-135) ; **rotonde** du coin de Mazagran (nord, s 260-300), probablement l'ancien central des postes du 18-20 (aile de 1954, André Gutton et Joseph Bukiet, refait en 2025-2026 par PCA-Stream) : à confirmer, et droits à trancher avant de la détailler.

## Teintes et sources

À l'œil : pierre crème à blanche, toits de zinc gris, ferronneries noires, devantures surtout noires, stores rouges, ferronnerie verte du théâtre. Photos vues : Panoramax (`api.panoramax.xyz`), prises de 2024-07 à 2026-10 (voiture, Etalab 2.0 ; 360° de 2025-02, CC BY-SA 4.0 ; 360° de 2026-10, Etalab 2.0). Non mesurés : largeurs de travées, hauteurs des rez-de-chaussée.

## Le brouillon : limites

- Immeubles ordinaires : ni Grand Rex, ni théâtre, ni rotonde, ni kiosques propres, ni escalier de Bonne-Nouvelle, ni commerces nommés (37 relevés dans `commerces.md`).
- `aire` et `bornes` tenues à la main dans la fiche : les potelets des bords d'aire sans façade sont posés pour la règle des arrêts, pas relevés.
- Au raccord : `catalogue.parent` "poissonniere", `fermeture` "barriere", `porte` -2, et retirer `horsJeu`. `poissonniere` est en v2 (`style.ouverts` : la maison en travers de la porte suivante ôtée).
- Version 2 (`style.ouverts`) : plus de maison en travers au-delà de la porte suivante (elle barrait la rue de `saintdenis`) ; lieu montré seul, on y voit le vide derrière les potelets jusqu'au raccord.
