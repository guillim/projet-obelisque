# Rue Tronchet (lieu `tronchet`)

## T382, le brouillon (25 déc.)

x ±14 m, y 662 à 960 (±11,4 jusqu'à y 688 : un front en saillie à l'ouest). Style `rue` (et non `boulevard` : rue étroite, pas de bancs doubles ; les deux n'ont pas été comparés à l'image). Cotes : `docs/details-haussmann.md`.

- Du relevé : 74 arbres de la Ville (42 à l'ouest, 32 à l'est, grandeur d'après la hauteur), étages des immeubles. Écrits dans la fiche : 18 mâts de 7 m (éclairage public, ceux de la voie Tronchet ; le relevé T380 en compte 19), 4 bancs (rapprochés ou tournés pour garder le devant libre), 5 passages, pavés de y 682 à 976.
- Fond : tour d'angle ronde à dôme à (-1, 1039), 45 m, et un bout de façade, sans nom (`commun/fond_angle.py`).
- Aire à ±14 et non ±14,2 : à 14,2 la caméra passait à moins de 45 cm d'une face sur 46 ‰ des poses (seuil 40).
- `lieu.mjs tronchet --neuf` : 786 356 octets (37 %), 21 268 triangles au pire (35 %), 20 appels, 17,8 Mio de textures (74 %), aucun `ATTENTION`. Feuille de sol de 512 × 1280 pour tenir ce budget (46 cm par texel en travers).
- Image : cinq vues à la caméra de jeu, avec `royale` retiré à la main de `shared/lieux/index.ts` le temps de la sonde (sinon la zone ne s'ouvre pas). Jamais vue enchaînée à la rue Royale ; temps d'image non mesuré ; rien sur iPhone.

## T383, le raccord à la place de la Madeleine (25 déc.)

Paquets `tronchet` v2 et `royale` v18, à bâtir dans cet ordre (`rangees.json`). `ZONES_PROTO` 3 : **un serveur pas redéployé laisse la rue fermée en ligne** ; hors ligne elle s'ouvre.

- **Porte** à y 662, `sansPlace` 0 : passé la porte, rien de la place de la Concorde n'est dessiné. Fermée : une barrière de ville basse (`porte-tronchet`, descend en 1,2 s) et, derrière, la rue vue de loin (`loin-tronchet-*`, 822 triangles) : mêmes fronts, mêmes faîtes, mêmes platanes, sans relief ni voitures.
- **Retour** : `repli-*` redessine le nord de l'église (coupée à y 590), les fronts, platanes, candélabres et sol de la place. Relais à 180 m de la porte.
- **Sol** : la feuille commence 3 m avant le cadre ; au bord même elle se répétait et tirait un trait clair en travers de la chaussée.
- **Angles** : `batis` ferme l'angle de deux fronts, immeuble du bout compris (27 cm de ciel sur toute la hauteur avant).
- **Îlot** : trapèze de ±3,5 m à y 664 à ±1,1 à 675,5 ; 3,5 m de chaussée de chaque côté.
- **Mesuré (émulation, x 1, regard vers l'église)**, y 670 / 690 / 720 / 800. Église réelle : 65 / 68 / 73 / 64 appels, 153 à 174 milliers de triangles. Repli, ou paquet royale en cours de reprise : 67 / 90 / 62 / 62 appels, 118 à 165 milliers. Au pire du trajet à pied : 135 appels, 296 089 triangles à (4,8, 657,3), regard au sud.
- **Parcouru au clavier** : à pied de la rue Royale au bout de Tronchet et retour ; à la moto de la rue Royale à y 895, puis demi-tour au fond et retour par l'autre côté de l'îlot (deux trajets).
- Limites : temps d'image non mesuré, rien sur iPhone. La vue lointaine n'a ni voitures ni marquage : ils apparaissent quand la barrière descend.
