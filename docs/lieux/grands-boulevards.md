# Grands Boulevards, de l'Opéra à la place de la République

Demande du propriétaire, 29 déc. 2026. Sept lieux chaînés après `garnier`, environ 2,3 km, tous fermés (`horsJeu`) jusqu'à leur raccord. Portes : tableau « Rues en cours » de `PLAN.md`. Une PR par lieu une fois raccordé ; `ZONES_PROTO` passera à 16 et le serveur sera redéployé à la main.

| Tâche | Lieu | Tronçon | État |
|---|---|---|---|
| T800 | `capucines` | bd des Capucines, début du bd des Italiens | dessin 1 (volumes, ombres, sol : T828) ; commerces à recouper (T846), puis façades |
| T801 | `montmartre` | fin du bd des Italiens, carrefour Drouot, bd Montmartre | brouillon ; dessin 1 en cours (T847) |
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
| B1217 | `capucines`: 13 glazed terraces to redraw with the shop fronts |
| B1218 | `capucines` → `montmartre`: empty horizon at the east end, to close when connecting |
| B1203 | Buildings under 100 m² get no solid (people walk through), and two touching `aire` boxes leave a gap (T801, `montmartre`) |
| B1207 | `bonnenouvelle`: draw the big cinema and the raised south pavement (wall, railing, steps) (T803) |
| B1204 | `poissonniere` to `republique`, at each connection: write `parent`, `fermeture` barrier and `porte` -2 (T802–T806) |
| B1212, B1213 | République: monument (15,000 triangles), water mirror, basin; check shops |
| B1208 | `saintdenis`: traffic around the two arches not modelled; driving through the arch bollards never tried (T804) |
| B1209 | `saintdenis`: shops marked "independent (real)" as a block, new names not searched: `qui_est_la.py` before the shop fronts (T804) |
| B1211 | `saintmartin`: low walls and railings of the raised pavements, up to 3 m above the roadway (T805) |
| B1216 | Connection `garnier` → `capucines`: remove the `garnier` façade that closes the boulevard des Capucines and its line in `CONNUS` of `t715-murs` |
| B1205 | `poissonniere` drafted, left to draw: own façades and shop fronts, cinema and theatre of no. 24, kiosks, Morris column, cycle lane; cobbles of the east end to check |
