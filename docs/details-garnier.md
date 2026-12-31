# Le tour de l'Opéra Garnier (T620, 27 déc.)

Sources : OpenStreetMap (extrait du 27 déc., © les contributeurs, ODbL), plan de voirie de la Ville de Paris (bordures de trottoir, `opendata.paris.fr`, ODbL), une photo de rue Panoramax regardée (`da293bcf…`, 21 juin 2025, CC BY-SA 4.0, place de l'Opéra), cinq autres repérées et non ouvertes (8 nov. 2024, Licence Ouverte ; leur hébergeur est refusé par le réseau de la session). Wikimedia Commons (429) et Wikipédia (refusé) n'ont pas répondu : ce qui en viendrait est marqué « de mémoire ». Rien de copié ni gardé. Mètres du jeu.

## Tracé et porte
Rue Scribe (ouest), place de l'Opéra (sud-est, devant la façade), rue Halévy (est), rue Gluck et place Diaghilev (nord, devant la cour de l'administration) ; environ 550 m (somme des axes). Le palais est tourné de 41,6° dans le repère du jeu (27,6° dans celui du boulevard) : sa façade regarde le sud-est.
- **Une seule porte**, en haut de la rue Scribe, (299,5 ; 1059), normale (0,245 ; -0,969). `chaine.mjs` (ligne 55) refuse un lien vers la parente : vérifié.
- `opera` s'arrête 23,5 m au nord de la porte : le bras d'aire dans la rue Scribe et la barrière viennent avec le raccord (T625).

## Cotes mesurées
| Élément | Mesure | Source |
|---|---|---|
| Emprise | 174 sommets, x 316 à 451, y 921 à 1064 | OSM w54667456 |
| Terrasses basses, rotondes | 26 m, 29 m ; dômes des rotondes 36,5 m | OSM `building:part` |
| Corps (foyer, salle) | corniche 31 m, comble 35 m | OSM |
| Coupole de la salle | tambour 31 à 44 m, calotte 51 m, lanterne 56,5 m | OSM |
| Cage de scène | 58 m au faîte, pignon | OSM, `details-haussmann.md` |
| Façade sud | 67 m entre les angles du relevé | OSM |
| Rue Scribe | chaussée 14,1 m ; trottoirs 5,1 m (palais) et 3,9 m | bordures de la Ville, deux coupes |
| Rue Halévy | chaussée 13,1 m ; trottoir est 3,9 m | une coupe |
| Rue Gluck | chaussée 13,8 m ; trottoir nord 4,3 m | une coupe |
| Devant le perron (ouest) | chaussée 16,0 m ; trottoir sud 4,7 m | une coupe |
| Place de l'Opéra | 38,1 m de chaussée d'une bordure à l'autre | une coupe |
| Métro | édicule Guimard (333 ; 911), bouches (337 ; 916) et (469 ; 896) | OSM |

## La façade sud (photo de juin 2025, et de mémoire)
- **Vu sur la photo** : sept arcades au rez-de-chaussée, des statues entre elles ; deux avant-corps aux bouts, chacun une porte cintrée, deux colonnes jumelées de chaque côté d'une baie, un fronton courbe à médaillon ; un perron de quelques marches ; pierre beige chaude, colonnes plus rosées. En juin 2025 la loggia était cachée par une bâche de chantier à publicité : le jeu dessine la façade nue, sans affiche.
- Candélabre à trois lanternes sur le refuge central ; en face, l'hôtel à stores verts et sa brasserie (drapeaux au balcon filant).
- **T623, photos cherchées de nouveau** : six Panoramax ouvertes (CC BY-SA 4.0 : `88da79d3`, `922f2371`, juin 2025 ; `e8523c3e`, `eeec5586`, janv. 2021 ; `22af67e8`, `e6cd05f1`). Aucune ne montre de près la loggia ni un pavillon ; rue Halévy on voit le mur à refends et un candélabre sur dé. Photos de l'IGN (hébergeur refusé) et Commons (429) : rien.
- **Reste supposé, de mémoire** : sept travées en tout, cinq à loggia entre deux avant-corps (le relevé donne 57 m et des avant-corps de 10,4 m) ; seize colonnes jumelées, balustres verts, bustes dorés en œil-de-bœuf, masques dorés de l'attique, groupes dorés (Gumery), Apollon (Millet), coupole et dômes vert-de-gris, double rampe du pavillon de l'Empereur (ouest), pavillon des abonnés (est), femmes-lampadaires de la balustrade. Colonnes rostrales, monument à Garnier : ni vérifiés ni dessinés.
- **« La Danse »** : original de Carpeaux (mort en 1875, domaine public) ; en place, copie de Paul Belmondo (mort en 1982, protégé) : toujours de mémoire. Le jeu dessine la composition de Carpeaux, à l'avant-corps de droite.

## Dans le jeu (paquet v3, hors jeu)
`tools/lieux/commun/garnier.py` : façades sur l'atlas en relief `garnier` (T623) ; `garnier_tour.py`, `boutiques_garnier.py` : rues du tour (T622) ; histoire, mesures et limites : `docs/lieux/garnier.md`.

**T622, ce qui vient d'une source et ce qui est supposé.** Source : places et métiers des commerces, bouches du métro et mention « Édicule Guimard » (OpenStreetMap), bordures (Ville). Supposé, de mémoire : la forme de l'entourage Guimard (garde-corps à écussons, deux candélabres en tige, panneau jaune), le monument à Garnier au pied de la rampe côté Scribe et sa composition (stèle, buste doré, plaque, deux figures), les deux colonnes rostrales et leur place, l'ordre de pilastres de la place, les teintes des devantures. Restaurants de la rue Auber, noms inventés choisis : « Le Rideau Rouge » en (371 ; 901), « Les Trois Coups » en (413 ; 890) ; opticien de l'angle : « Optique du Foyer ». Aucun de ces noms n'a été cherché sur le web ni à l'INPI : à vérifier à la main.

## Commerces du tour (OSM, dates de la donnée ; noms du jeu : `docs/lieux/commerces.md`)
| Où | Métier | Réel | Jeu | Rang |
|---|---|---|---|---|
| 12 rue Halévy (466 ; 1066) | électronique | Apple Store Opéra, 10/26 | Appel Store | P |
| place de l'Opéra, sud (442 ; 867) | brasserie d'hôtel | Café de la Paix, 05/26 | Café de la Paie | P |
| bd des Capucines (500 ; 914) | maroquinerie | Lancel, 01/26 | Lancelot | P |
| 9 rue Scribe (307 ; 896) | parfumeur, musée | Fragonard, 07/26 | Dragonard | E |
| rue Scribe (297 ; 992), (299 ; 956) | chocolat ; café | Lindt, 05/26 ; Nespresso, 12/25 | Linda ; Nespressé | E |
| rue Scribe (299 ; 1002) | cinéma | Paris Story, 03/26 | Paris Storia | T |
| rue Halévy (478 ; 938) à (472 ; 979) | mode, beauté | Zara, Sephora, Intimissimi, Caroll | Zaza, Séphola, Intimissimo, Carole | E |
| place de l'Opéra, est (482 ; 929), (488 ; 924) | montres ; chaussures | Swatch, 12/26 ; Camper, 01/26 | Smatch ; Campeur | E |
| rue Halévy nord (456 ; 1079) | mode | Manoukian, 01/15 (à revoir) | Malounian | T |
| rue Auber (418 ; 889), (427 ; 888) | glacier ; chocolat | Amorino ; Le Chocolat Alain Ducasse | Amorina ; Alain Ducarré | T |
| rue Auber (371 ; 901), (413 ; 890) | restaurants | Le Relais Paris Opéra, L'Entracte | Le Relais Paris Opéra, L'Entracte (réel) | T |
| rue Auber (382 ; 898), (402 ; 893) ; Scribe (315 ; 855) | banques, pharmacie | BRED, CCF, Pharmacie de l'Opéra | « Banque », « Pharmacie » | T |
| bd des Capucines (548 ; 982) | cinéma | Pathé Palace | Épathé Palace | E |

Indépendants relevés, métier et teinte seulement : Exaltation, Michino, Maison Maïssa, Operle, bonboncha, MEA, un opticien, deux bureaux de change. Aucun nom cherché sur le web ni à l'INPI : à vérifier à la main. Teintes, enseignes et longueurs de façade : non relevées (T624).
