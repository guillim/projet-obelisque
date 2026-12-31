# Boulevard Saint-Denis et portes Saint-Denis et Saint-Martin (`saintdenis`, T804)

Premier brouillon du 29 décembre 2026, hors du jeu (`horsJeu`), pas raccordé : le parent `bonnenouvelle` n'existe pas encore. Porte d'entrée (1797 ; 1416,5), normale (0,996 ; 0,091) ; sortie vers `saintmartin` (2128,6 ; 1458), normale (0,993 ; 0,121). Les deux sont sur l'axe OSM de la chaussée : non déplacées. Au raccord : `parent`, `fermeture: barriere`, `porte` -2. Repère du lieu : (1797 ; 1416,5), 7,13° ; s = le long du boulevard, v = en travers, v positif au sud.

## Mesures (relevé, pas à l'estime)

| Objet | Valeur | Source |
|---|---|---|
| Façades (s 140 à 222) | N à v -15 à -18, S à +15,8 : 31 à 33 m ; évasement aux arcs, N jusqu'à -30 | OSM |
| Chaussée | bordures à v -9,4 à -9,7 et +6 (s 150 et 260) : 15,4 à 15,7 m ; 2 ou 3 voies, double sens (sens unique vers Strasbourg) | Ville, OSM |
| Trottoirs | déduits : N environ 7,5 m, S environ 10 m | idem |
| Hauteurs à l'égout | médiane 21,5 m (17 au 10e centile, 22,5 au 90e, max 24,5) ; 22 bâtiments du bord | OpenCities (IGN) |
| Arbres | 41 platanes, hauteur médiane 12 m (4 à 23) ; rang S à v +7,6 à partir de s 126, rang N à v -11 | Ville, les arbres |
| Métro (s, v) | (38, -12), (100, 8), (160, -12), (165, 8), (176, ±), (230, ±) ; sanisette (151, 7) | OSM |
| Kiosques | emprises relevées (Ville), non dessinés à leur place | Ville |

Non mesurés : travées, rez-de-chaussée, enseignes, teintes des façades (celles du style boulevard).

## Les deux arcs (`tools/lieux/commun/saintdenis.py`)

| | Porte Saint-Denis (Blondel, vers 1672, MH PA00086512) | Porte Saint-Martin (Bullet, 1674, MH PA00086513) |
|---|---|---|
| Centre (s, v) | (80,55 ; -14,05) | (309,65 ; -15,7), entière dans le lieu (emprise s 300,6 à 318,7) |
| Largeur, hauteur, épaisseur | 24,65 × 25 × 5 m (fr.wikipedia) ; emprise OSM 24 × 7,3 m avec piédestaux | 18 m de haut (en.wikipedia) ; OSM 18 × 5 m |
| Arches | une de 8 m, 15,35 m sous clef ; deux portes de 1,7 × 3,3 m fermées | mesurées sur photo à ±0,5 m : centre 5 × 10 m, côtés 2,5 × 5,5 m à ±5,7 m |
| Haut | frise dorée « LUDOVICO MAGNO » à 21,3-22,3 m, corniches jusqu'à 25 m | corniche 14-15 m, attique jusqu'à 18 m |
| Décor | deux pyramides à trophées (6,3 à 19,2 m), relief à 16,3-19,7 m (Michel Anguier : passage du Rhin au sud, Maastricht au nord) | bossages tous les 0,62 m, quatre écoinçons sculptés (Le Hongre, Desjardins au sud ; Marsy, Le Gros au nord) |
| Teintes (estimées sur photo) | pierre crème (208,194,162), or (196,160,74) | pierre brune (132,112,85), attique (172,163,143) |

Sculptures du XVIIe siècle, auteurs morts depuis plus de 300 ans : aucun droit. Les figures sont des volumes simples, les inscriptions des traits dorés. On passe à pied sous les arches ; des bornes devant les grandes et petites arches y arrêtent les voitures. La chaussée du boulevard passe au sud des deux arcs.

## Œuvre à signaler

OSM relève une mosaïque d'Invader (artiste vivant) près de (1803,8 ; 1401) : non dessinée.

## Photos regardées (Panoramax)

Etalab 2.0 ou CC BY-SA 4.0, identifiants : 67e1afd0 et 3af9db35 (porte Saint-Denis, sud), 1beb938a et 371a7a14 (nord), 461ed551, 382809ab et d3656a90 (porte Saint-Martin, sud), 10d151e2 (nord). Relevé : OpenStreetMap, Ville de Paris, OpenCities.

## Reste à faire

Raccords, façades et devantures une à une, sculptures plus fines, rang nord des arbres à vérifier, terrasses et kiosques à leur place, circulation, théâtres après la porte Saint-Martin (`saintmartin`).
