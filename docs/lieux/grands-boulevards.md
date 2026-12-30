# Grands Boulevards, de l'Opéra à la place de la République

Demande du propriétaire, 29 déc. 2026. Sept lieux chaînés après `garnier`, environ 2,3 km, fermés (`horsJeu`) jusqu'à leur raccord ; `capucines` est ouvert depuis T924. Portes : tableau « Rues en cours » de `PLAN.md`. Une PR par lieu une fois raccordé ; `ZONES_PROTO` est passé à 20 avec T924 (21 : `pontneuf`, `orfevres`, `notredame` ; 19 : `invalides` ; 17 : `esplanade`, 18 : `arts` et `colonnade` ; à revoir à chaque fusion de `main`), une fois pour les sept, et leurs fiches aussi, sans rebâtir un paquet, sauf `montmartre`, encore à 16 : à monter à son raccord. Le serveur est à redéployer à la main.

| Tâche | Lieu | Tronçon | État |
|---|---|---|---|
| T800 | `capucines` | bd des Capucines, début du bd des Italiens | dessin 1 (volumes, ombres, sol : T828) ; commerces recoupés (T846, `capucines-commerces.md`) ; façades (T853 ; rue de Marivaux T865 ; paquet v4) ; toutes les devantures faites et lieu assemblé (T912, paquet v5, `capucines.md`) ; notables et arbres (T914, T921, v7) ; raccord avec `garnier`, géométrie et budgets (T924, v8, `garnier` v11) ; voisins, catalogue et documents (T929) ; reste : traversées et leurs essais (T928) |
| T801 | `montmartre` | fin du bd des Italiens, carrefour Drouot, bd Montmartre | dessin 1 (T847) ; commerces recoupés (T866, `montmartre-commerces.md`) ; façades (T873) ; devantures faites et lieu assemblé (T923, v4) ; notables (T925, T926, T927, v5) ; 15, 18 et 23 bd Montmartre posés, mur du 16 fermé (T938, v6) ; restent arbres et vie, raccord |
| T802 | `poissonniere` | fin du bd Montmartre, bd Poissonnière | brouillon |
| T803 | `bonnenouvelle` | grand cinéma, bd de Bonne-Nouvelle | brouillon |
| T804 | `saintdenis` | portes Saint-Denis et Saint-Martin | brouillon, deux arcs |
| T805 | `saintmartin` | théâtres, bd Saint-Martin | brouillon |
| T806 | `republique` | place de la République | brouillon |

Ordre par lieu : volumes et sol, commerces recoupés, façades, devantures (un numéro par agent), notables, arbres et vie, raccord, relecture.

## Backlog

| ID | Reste à faire |
|---|---|
| B1200 | `brouillon.py` (about line 120): `genre: boulevard` with `repere` loses the hand-kept `aire` and buildings; the new places use `genre: rue` (T800, T801, T805) |
| B1217, B1226 | `capucines`: 13 glazed terraces (tried as plain volumes in T853: opaque boxes, removed; positions in `capucines-commerces.md`) and the open-air tables, removed too, to put back in front of the real cafés |
| B1410 | `capucines`, cinema at no. 2 (T922; recognised blind, "probable"): the real glazed canopy covers the whole front and turns the corner (ours is a flat olive band); widen the entrance beyond 4.6 m; light, warm glazing and tight white doors instead of near-black panes; larger poster boxes; cream stone. "PALACE" was not read on the photo |
| B1248 | `capucines`: the far façade of rue de Marivaux (T865) stands on ground since T924. When `montmartre` is connected: remove this `fonds`, put `style.cadre` back from 396 to 364 (the 32 m of ground and the closing façade go), remove `capucines > montmartre` (352) from `CONNUS` of `t715-murs` |
| B1261 | `boutiques_capucines.py` and `boutiques_montmartre.py` share duplicated code: one common file |
| B1262 | `montmartre`: side streets repeat their ground floors (about 7,000 triangles to vary them), no dormers on the boulevards (t847 should measure at the cornice); thin slit of sky between two houses at 8 bd Montmartre; 16-18 Italiens reads as an ordinary house, the real one is white with tall pilasters |
| B1420 | `montmartre`: the Opéra-Comique has only its two side walls (T927), upper parts guessed: re-read them on better-lit photos; draw the front on place Boieldieu if that square ever becomes playable |
| B1421 | `pignons.degager` pierces any bare wall triangle above 6 m² as if it were a gable: let a piece declare its walls instead of cutting them into small panels (T927) |
| B1412 | fait (T935 to T938, `montmartre` v6): the shops of 15, 18 and 23 bd Montmartre have their own fronts |
| B1422 | `capucines`: three parked cars removed near the gate with `garnier` (T940); surveyed plane trees still stand at the edge of the outer lane (d = -8.4) |
| B1423 | fait (T938, `montmartre` v6): the wall of 16 bd Montmartre now starts at the top of the shop front, no sky above the blue awning |
| B1430 | `montmartre` v6 (already in v5): same hole at 2 bd Haussmann, 0.4 m of sky between the shop front `mhau2-bazar` (top at about 3.7 m) and the wall above (from 4.16 m). Same cause as B1423: `haussmann` in `notables_montmartre_est.py` takes `H_VIT` instead of the height of the shop in `FA.vides` |
| B1225 | `_barrer` puts no barrier within 4.5 m of the gate line, even far from the gate (worked around with bollards in `montmartre`) |
| B1227 | `capucines`: street lamps nearly black, side streets flat, painted windows above the first floor; `style.caches` once the place is finished |
| B1218 | `capucines` → `montmartre`: closed for now by the façade at the frame edge, about 35 m behind the barrier (T924); goes with B1248 |
| B1203 | Buildings under 100 m² get no solid (people walk through), and two touching `aire` boxes leave a gap (T801, `montmartre`) |
| B1207 | `bonnenouvelle`: draw the big cinema and the raised south pavement (wall, railing, steps) (T803) |
| B1204 | `poissonniere` to `republique`, at each connection: write `parent`, `fermeture` barrier and `porte` -2 (T802–T806) |
| B1212, B1213 | République: monument (15,000 triangles), water mirror, basin; check shops |
| B1208 | `saintdenis`: traffic around the two arches not modelled; driving through the arch bollards never tried (T804) |
| B1209 | `saintdenis`: shops marked "independent (real)" as a block, new names not searched: `qui_est_la.py` before the shop fronts (T804) |
| B1211 | `saintmartin`: low walls and railings of the raised pavements, up to 3 m above the roadway (T805) |
| B1205 | `poissonniere` drafted, left to draw: own façades and shop fronts, cinema and theatre of no. 24, kiosks, Morris column, cycle lane; cobbles of the east end to check |
| B1245 | `montmartre`: corner return and blue windows of the Mati shop to redo |
| B1247 | `npm run check -- --lieu <name>`: the "lieu" step can pass its 180 s on a loaded machine; `--resume` |
| B1265, B1290 | `relais.test.mjs` fails now and then on the return of a shared car (T190) |
| B1266, B1267, B1306 | `photo_devanture.py` returns the same views for several street numbers |
| B1376 | `capucines`: beige blinds of 6 and 8 bd des Capucines read as empty panels |
| B1436 | `capucines`, review of 30 Dec, left aside: no. 38 bd des Italiens has three identical bays; cinema at no. 32 has pale panels and blurred posters at 4 m; the kiosk near (683 ; 1054) cuts the camera |
