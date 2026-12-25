# Positions dérivées pour le plan détails (T16)

Quatre CSV de positions, en **coordonnées du jeu** (mètres ; origine = obélisque ; `x` vers l'est / Tuileries, `y` vers le nord / rue Royale ; repère tourné de 25,83° comme `shared/map-data.ts`, mêmes formules que `tools/map/extract.py`). Filtrés sur la boîte jouable élargie |x| ≤ 114, |y| ≤ 172. Extraits le 17 décembre 2026. Petits fichiers dérivés : ils sont commités (contrairement à `tools/map/data/`, qui reste ignoré par git). Le plan qui les exploite est `docs/details-concorde.md`.

| Fichier | Source | Licence | Colonnes |
|---|---|---|---|
| `bornes_in.csv` | opendata.paris.fr, jeu `plan-de-voirie-mobiliers-urbains-bornes-barrieres-potelets`, couche BORNE (plan CAO de voirie de la Ville) | ODbL (lue au catalogue le 25 déc. 2026) — crédit « © Ville de Paris » | `x`, `y`, `symbol_len_m` (longueur du symbole CAO : 0,44 m = borne, 1,3 m = potelet), `layer`. 579 traits dont beaucoup se recouvrent : 256 bornes distinctes après fusion à 0,35 m |
| `lamps_paris_in.csv` | opendata.paris.fr, jeu `eclairage-public` | ODbL (lue au catalogue le 25 déc. 2026) — crédit « © Ville de Paris » | `x`, `y`, `ouvrage` (Candélabre / Projecteur / Eclairage Poste…), `support` (modèle de fût), `height` (0 = non renseigné), `luminaire` (modèle de lanterne), `lampe` (puissance et température, ex. `2800K`), `voie` |
| `signals_paris_in.csv` | opendata.paris.fr, jeu `signalisation-tricolore` | ODbL (lue au catalogue le 25 déc. 2026) — crédit « © Ville de Paris » | `x`, `y`, `ouvrage` (Feux Tricolores / Musoir / Borne Haute / Bande Somaro / Potelet Carré), `support` (`Fut "N"` = fût gris standard), `luminaire` (Phare = tête, Répétiteur = feu bas, CP = caisson piéton), `voie` |
| `osm_points_in.csv` | OpenStreetMap, API `/api/0.6/map`, bbox 2.3185–2.3245 E / 48.8640–48.8675 N | ODbL — crédit déjà présent (« © les contributeurs d'OpenStreetMap ») | `category` (bollard, waste_basket, metro_entrance, crossing, tactile, kerb_node, street_lamp, artwork_memorial, bus_stop…), `id` (nœud OSM, préfixe `w` = chemin), `x`, `y`, `lat`, `lon`, `edited` (date de dernière édition), `tags` (clé=valeur séparés par `;`) |

Règles :

- Positions seulement. Aucune image, aucun dessin, aucun texte de ces jeux de données n'entre dans le jeu.
- Si une position issue des trois CSV « Paris » est utilisée dans `shared/` ou `client/`, ajouter dans `README.md` la ligne de crédit : « Positions du mobilier d'éclairage, de signalisation et des bornes : © Ville de Paris, opendata.paris.fr, licence ODbL. »
- Le plan de voirie (bornes) est une base CAO non datée : là où il contredit OSM (édité 2025-26) ou les photos, OSM et les photos gagnent.
- Ne pas éditer ces fichiers à la main ; relancer l'extraction (voir `osm.md` du dossier de recherche, scripts à rapatrier dans `tools/map/` si on régénère).
