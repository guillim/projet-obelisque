# Rue Tronchet (lieu `tronchet`)

## T382, le brouillon (25 déc.)

x ±14 m, y 662 à 960 (±11,4 jusqu'à y 688 : un front en saillie à l'ouest). Style `rue` (et non `boulevard` : rue étroite, pas de bancs doubles ; les deux n'ont pas été comparés à l'image). Cotes : `docs/details-haussmann.md`.

- Du relevé : 74 arbres de la Ville (42 à l'ouest, 32 à l'est, grandeur d'après la hauteur), étages des immeubles. Écrits dans la fiche : 18 mâts de 7 m (éclairage public, ceux de la voie Tronchet ; le relevé T380 en compte 19), 4 bancs (rapprochés ou tournés pour garder le devant libre), 5 passages, pavés de y 682 à 976.
- Fond : tour d'angle ronde à dôme à (-1, 1039), 45 m, et un bout de façade, sans nom (`commun/fond_angle.py`).
- Aire à ±14 et non ±14,2 : à 14,2 la caméra passait à moins de 45 cm d'une face sur 46 ‰ des poses (seuil 40).
- `lieu.mjs tronchet --neuf` : 786 356 octets (37 %), 21 268 triangles au pire (35 %), 20 appels, 17,8 Mio de textures (74 %), aucun `ATTENTION`. Feuille de sol de 512 × 1280 pour tenir ce budget (46 cm par texel en travers).
- Image : cinq vues à la caméra de jeu, avec `royale` retiré à la main de `shared/lieux/index.ts` le temps de la sonde (sinon la zone ne s'ouvre pas). Jamais vue enchaînée à la rue Royale ; temps d'image non mesuré ; rien sur iPhone.

## Pas branché (B736)

Sans le moteur T381 la fiche garde la porte d'un brouillon (`grille`, -1, celle des Tuileries) : **ne pas fusionner tel quel**. À mettre : `catalogue.parent` "royale", `fermeture` "barriere", `porte` -2, `sansPlace` ; retirer alors `remplace` ["lointain-ville"] (sans lui le lointain de la place traverse la rue). `test/zones-cycle.test.ts` « T288 » reste rouge : il suppose chaque porte au bord de la place.
