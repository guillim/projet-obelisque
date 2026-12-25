# Fiches de lieux et bibliothèque commune (T362, T363)

## Dossiers

- `tools/lieux/<nom>/fiche.json` : tout ce qui est donnée ; `empreinte.json` à côté (écrite par la construction).
- `tools/lieux/commun/` : bibliothèque ; `fiches.py` (lecture, génération, empreinte).
- `shared/lieux/<nom>.ts` et `index.ts` : **générés**, jamais à la main.
- Le code propre aux deux lieux reste dans `tools/map/zones_royale*.py` et `zones_tuileries*.py`, qui appellent la bibliothèque : après y avoir touché, reconstruire les deux et comparer (`git status` ne doit montrer aucun paquet).

## Champs de la fiche

`//` notes ; `rang` ; `paquet` : `version` (à monter à chaque changement du paquet), `constructeur`, `releve` (`bbox`, `cadre`), `osm_bbox` (rue Royale), `style` ; `catalogue` : les champs de `ZoneCat` sauf nom et version ; `exports` : constantes publiées. `style` d'un brouillon : `genre`, `gorge` (demi-largeur de la porte), `hauteur` (corniche des immeubles sans étages au relevé), `allege` (crans d'allègement), `main` (champs du catalogue tenus à la main : `aire`, `voile`, `coiffes`, `ecran`, sinon réécrits à chaque construction).

Champs de `style` propres à un brouillon tenu à la main (T382, `tronchet`) : `aire` (boîtes [x0, y0, x1, y1], à la place du plan), `maisons` (les fronts de l'axe à la hauteur de chaque immeuble), `etages_max`, `arbres_releve` [x0, x1, y0, y1] (tous les arbres de la Ville, à leur grandeur), `mats` et `bancs` [x, y], `passages` [y], `chaussee` (demi-largeur), `paves` [y0, y1], `sans_bout`, `rangees_jusqu`, `fond` (tour d'angle à dôme, `commun/fond_angle.py`), `garees`, `sol` [W, H] (feuille de sol plus petite). T383 : `chaussee_droite` { `axe` : [x0, y0, x1, y1] roulable, `net` : boîte où rien d'autre ne l'est }, `ilots` (contours de refuges), `batis` ([x0, y0, x1, y1, étages] ajoutés au relevé), `clarte`, `passages_axe`, `repli` ("madeleine" : l'église vue de derrière, `commun/raccord.py`). T384 : `fronts` [[côté -1 ou 1, début, fin, corniche m, étages au-dessus du rez-de-chaussée, genre `h` `l` `r` `a` `t`, ton 0-4]] (maisons distinctes, `commun/maisons.py`), `ombre_fronts` (part de leur hauteur qui porte ombre côté dos au soleil), `couvert` (sol sous arbres continus, grilles, branches à l'ombre).

## Commandes

```
python3 tools/lieux/lieu.py <nom> [--releve]     # paquet, shared/lieux/, compte rendu (--releve : retélécharge)
python3 tools/lieux/lieu.py <nom> --nouveau --style rue|boulevard|jardin --cadre=x0,x1,y0,y1 --releve [--porte=x,y,nx,ny] [--hauteur 20]
python3 tools/lieux/lieu.py --catalogue          # fiche changée hors paquet : sans relevé
```

`LIEUX_RACINE=<dossier>` : essai hors du jeu. `client/test/lieux.test.mjs` échoue si catalogue ou paquet ne suivent pas la fiche. Repère : origine = obélisque, y vers la Madeleine.

## Premier jet (`--nouveau`)

Cadre jusqu'à 250 × 500 m, posé contre une sortie de la place, d'où viennent porte, fermeture et pièces remplacées. L'aire vient du relevé. Visé : 75 % des octets et des triangles au plus (sinon allégé tout seul) ; textures jusqu'à 21 Mo sur 24.

| Style | Donne |
|---|---|
| `rue` | ordonnance de pierre sur les fronts de l'axe, immeubles ordinaires ailleurs, trottoirs surélevés, passages, candélabres, bornes, terrasses, kiosques |
| `boulevard` | avenue, platanes au bord, bosquets taillés, pelouses et allées, bancs, arceaux, pavillons ; façades si elles bordent un cinquième des rives |
| `jardin` | murs à balustres, haie au fond, bassins avec reflet et jet, bosquets, orangers, chaises, statues, buvettes |

Partout : ombres cuites, bancs tournés vers la voie la plus proche, devant des sièges libre.

**À faire à la main** : monuments (emprise en pierre nue), statues et œuvres précises, grilles, détails signature, enseignes, couleurs réelles, dénivelés (monde plat), quai et pont (pas de style). Vers l'ouest et le sud, découper d'abord le lointain de la place (`lointain-ville`, `t210-massifs`, chaussée de `decor/bords.ts`) : il passe à travers le lieu. Un cadre de rue s'arrête avant une place à monument (essayé jusqu'à 672 au nord : fronts et voitures manquent autour de l'église).

Ensuite : `cd client && node test/lieu.mjs <nom> --images` (`controle.md`).

## Bibliothèque (dessin et solide ensemble ; dans `commun/` sauf mention)

| Pièce | Où, paramètres |
|---|---|
| Façades à relief, boutiques, bannes, combles | `facades.py` `Facades(O, F, rebond, ordre, comble).rangee(x0, y0, x1, y1, nx, ny, 'S' ordonnée / 'N' / 'P', relief 0-2, graine, coupes, maisons, toit)` |
| Fronts de maisons distinctes, baies renfoncées | `maisons.py` `Maisons(O, F, rebond).front(x0, y0, x1, y1, nx, ny, maisons, toit, graine)` |
| Terrasse, étal de fleurs, touffe, gerbe | `commerces.py` `Commerces(F, solide, mobilier)` : `terrasse(px, s, y0, y1, toile)`, `hutte` |
| Métro, édicule, rampe, chaînes | `voirie.py` |
| Rives, caniveaux, roues, pied de mur, enrobé | `sol_rue.py` |
| Feuille de sol, dalles, bordures, peinture | `sol_lieu.py` `FeuilleLieu(cadre, fond)`, `rendre_sol(nom, Fe, sol, aretes, traits, plaques)` |
| Sol de jardin, ombres du mobilier, sol percé | `sol_jardin.py` |
| Mur à balustres | `jardin.py` `mur_balustre(T, G, a, b, n, za, zb)` |
| Bassin, jet, bord | `jardin.py` `Bassins(T, solide)` : `bassin(poly, h, large, creux)`, `jet_eau`, `clore` |
| Buvette, pavillon | `jardin.py` `buvette(F, solide, x0, y0, x1, y1, vers)`, `pavillon(T, G, x0, y0, x1, y1, z0, aveugle)` (solide à part) |
| Haie, arceaux de pelouse, massif | `jardin.py` `buis`, `haie_basse(G, solide, segs, ferme)`, `arceaux`, `massif_solide` |
| Bosquet taillé, atlas ; statues | `map/zones_tuileries_feuil.py` `bosquet(pts, bas, haut)`, `map/zones_tuileries_statues.py` |
| Troncs ; copies, socles | `troncs.py`, `copies.py` `modele`, `Moules.cuire`, `socle_statue` |
| Mobilier de rue ; de jardin | `mobilier_rue.py` `rue`, `deux_roues` ; `mobilier_jardin.py` |
| Pièce droite posée de biais | `repere.py` `Repere(F, x, y, rot, poser)` |
| Plan : masques, aire, fronts | `plan_lieu.py` `Plan` |

Restés dans leur lieu (propres à lui, ou mêlés à ses tirages) : église, ses marches et ses grilles, terrasses à parterres et rampes, usure du sable, semis des chaises et des statues, choix des platanes.
