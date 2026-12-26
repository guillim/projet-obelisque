# Fiches de lieux et bibliothèque commune (T362, T363)

## Dossiers

- `tools/lieux/<nom>/fiche.json` : tout ce qui est donnée ; `empreinte.json` à côté (écrite par la construction).
- `tools/lieux/commun/` : bibliothèque ; `fiches.py` (lecture, génération, empreinte).
- `shared/lieux/<nom>.ts` et `index.ts` : **générés**, jamais à la main.
- Le code propre aux deux lieux reste dans `tools/map/zones_royale*.py` et `zones_tuileries*.py`, qui appellent la bibliothèque : après y avoir touché, reconstruire les deux et comparer (`git status` ne doit montrer aucun paquet).

## Champs de la fiche

`//` notes ; `rang` ; `paquet` : `version` (à monter à chaque changement du paquet), `constructeur`, `releve` (`bbox`, `cadre`), `osm_bbox` (rue Royale), `style` ; `catalogue` : les champs de `ZoneCat` sauf nom et version ; `exports` : constantes publiées. `style` d'un brouillon : `genre`, `gorge` (demi-largeur de la porte), `hauteur` (corniche des immeubles sans étages au relevé), `allege` (crans d'allègement), `main` (champs du catalogue tenus à la main : `aire`, `voile`, `coiffes`, `ecran`, sinon réécrits à chaque construction).

**`catalogue.carte`** (obligatoire, T471) : ce que la carte du joueur écrit sur le lieu, dont elle lit déjà l'aire. `noms` : `[nom français en toutes lettres, x, y]`, le principal d'abord, le point dans l'aire ; pour une rue courte sur la carte, son bout libre (le nom s'écrit à côté). `jardin` : vert. `reperes` : `[signe de SIGNES (jeu/carte-plan.ts), nom, x, y]`. `dessin` : `eau` (x, y, rayon), `bati`, `allee`, `pelouse` (boîtes comme `aire`). Jamais rien du passage secret. Puis `lieu.py --catalogue` ; `carte.test.ts` refuse un nom hors du lieu ou qui en couvre un autre à l'ouverture. Facultatif : `tools/map/carte.py` (`--fetch`) étend les pâtés de maisons gris autour du lieu neuf.
`style.sel` (T451, 1 d'office) : le sel du paquet, à changer si `docs.mjs` y trouve un nom refusé.

**Relief des façades (T451).** `maisons` vrai (d'office pour un lieu neuf, sauf `jardin`) : relief 2 pour un front que l'aire longe à 16 m au plus, 1,5 (atlas, balcons et corniche) pour ceux d'une rue de côté, 0 derrière d'autres immeubles. `relief` : plafond pour tout le lieu ; 1,5 dans `augustin`, où 2 coûtait 29 000 triangles de plus.

Champs de `style` propres à un brouillon tenu à la main (T382, `tronchet`) : `aire` (boîtes [x0, y0, x1, y1], à la place du plan), `maisons` (les fronts de l'axe à la hauteur de chaque immeuble), `etages_max`, `arbres_releve` [x0, x1, y0, y1] (tous les arbres de la Ville, à leur grandeur), `mats` et `bancs` [x, y], `passages` [y], `chaussee` (demi-largeur), `paves` [y0, y1], `sans_bout`, `rangees_jusqu`, `garees`, `sol` [W, H] (feuille de sol plus petite). T383 : `chaussee_droite` { `axe` : [x0, y0, x1, y1] roulable, `net` : boîte où rien d'autre ne l'est }, `ilots` (contours de refuges), `batis` ([x0, y0, x1, y1, étages] ajoutés au relevé), `clarte`, `passages_axe`, `repli` ("madeleine" : l'église vue de derrière, `commun/raccord.py`). T384 : `fronts` [[côté -1 ou 1, début, fin, corniche m, étages au-dessus du rez-de-chaussée, genre `h` `l` `r` `a` `t`, ton 0-4]] (maisons distinctes, `commun/maisons.py`), `ombre_fronts` (part de leur hauteur qui porte ombre côté dos au soleil), `couvert` (sol sous arbres continus, grilles, branches à l'ombre).

**Lieu en biais (T385, `haussmann`).** `repere` [x, y, cap] : tout le brouillon se dessine dans un repère dont l'origine est (x, y) et l'axe y le cap (degrés) ; x va à droite. Relevé, soleil et ombres y sont tournés, maillages, solides, vie, copies et aire en sont ramenés à l'écriture (`commun/repere.py`, `RepereLieu`). Les cotes de `style` y sont donc aussi, sauf `passerelles` (mètres du jeu) ; `releve.cadre` reste dans le jeu, `cadre` [x0, x1, y0, y1] dit celui du dessin. Champs qui vont avec : `aire` (boîtes [x0, y0, x1, y1], un cinquième nombre la tourne autour de son milieu), `bordures_depuis` [x, y] (la chaussée est ce qu'on atteint de là sans passer une bordure de la Ville), `portee` (jusqu'où les fronts sont bâtis autour de l'aire, 30 m sinon), `etages` [x, y, étages] (un immeuble corrigé), `pas_bornes`, `volumes` { `dans` : un point par immeuble, `genre` : `ancien`, `falaise` ou `opera` (T452 : `axe` [x, y, cap], le milieu du fond de la cour et le sens de la façade), `haut`, `tours` [x, y, pointe], `entrees` et `statues` (rangs de travées du front), `double` (deux saillies par travée) }, `grain_route` [plaques, gravier] et `ombrage` [fond, creux, netteté] (sol), `passerelles` { `a`, `b`, `z0`, `z1`, `large`, `niveaux` }, `ouverts` (points où le bord du cadre reste ouvert) ; dessin dans `commun/volumes.py`, `grand_magasin.py`, `atlas_magasins.py` et `fermetures.py` (T386). `sol` [W, H] : la feuille est repliée en deux colonnes (un cadre de 131 × 592 m tient à 0,46 m par texel).

**Raccord de deux lieux en chaîne (T389).** Dans le `style` du parent : `voisin` { `nom`, `coupe` (y où le parent s'arrête), `zone` [x0, y0, x1, y1] d'où vient la vue lointaine, `atlas`, `pixels` (plus petit triangle gardé, vu de la rue), `dehors` (yeux) } tire `loin-<enfant>-*` du paquet de l'enfant ; `fond_loin` { `x`, `y`, `corps`, `haut`, `ailes` } : la tour vue de deux lieux plus loin ; `chaussee_droite` accepte une liste. Dans les deux : `fronts_au_voisin` [x0, y0, x1, y1] (mètres du jeu, les fronts laissés à l'autre). Dans celui de l'enfant : `repli` : `"tronchet"` (la rue du parent vue de la porte) et `pans` [x0, y0, x1, y1] (façade ajoutée, rue à droite ; T442 : à la hauteur de l'immeuble qui est derrière, son comble en onglet avec ses voisines).

**Grands magasins (T386, T530, `haussmann`).** `volumes[]`, genre `ancien` ou `recent` (façades ordinaires, maisons de genre `m` : rien sous 6,1 m). `front` : `baies` [[y le long du front, largeur, décor de `BELLES` ou `porte`]], le reste se remplit de vitrines simples ; `bannieres` (rang de travée en `ancien`, y en `recent`) ; `fleurs` (rangs de travée, `ancien`) ; `corniche`, `etages`, `ton`, `rouge` (bandeau rouge), `pied` (`laque` ou `granit`), `auvent` [début, profondeur, profondeur sur les côtés], `maisons` [[début, fin, corniche, étages, genre, ton]] (`recent`).

**Raccord à une porte en biais (T402, `haussmann` et `havre`).** Les deux vues lointaines et leur sol sortent du paquet de l'autre (`voisin.py`, `raccorder`). Dans le `style` du parent `voisin`, dans celui de l'enfant `repli` : { `nom` de l'autre lieu, `zone` et `sol` [x0, y0, x1, y1] (ce qu'on y prend ; mètres depuis la porte, y vers l'autre lieu), `yeux` [près, loin, écart] (où est le joueur, pris dans l'aire), `pixels` (plus petit triangle gardé, tous yeux compris), `fin` [x, y, hauteur, rayon] (tout garder autour d'un cadran), `facades` : true (prendre l'atlas de l'autre) }, et `barriere` [x0, x1, y] dans `voisin`, [x0, x1] à la racine du style de l'enfant. `volumes` de genre `voisin` : l'ombre seule d'un immeuble que l'autre lieu dessine. Au premier raccord, chaque construction lit le paquet de l'autre au numéro de sa fiche : renommer d'abord les anciens paquets, puis bâtir enfant, parent, enfant, parent ; deux tours de suite doivent rendre les mêmes octets. T442 : le sol change de paquet à `sol[1]` m de la porte (7 dans `voisin`, -7 dans `repli`) : mettre cette ligne hors de tout passage et de tout refuge, qu'un seul paquet dessine alors. `voisin.fonds` [[x0, y0, x1, y1, haut]] : un fond sombre derrière une rangée lointaine dont les petites pièces sont tombées. `elaguer` retire de chaque lieu en chaîne les faces qui tournent le dos à toutes les places possibles de la caméra : l'aire, celle du parent et des enfants (moins le parent pour `repli-`, moins l'enfant pour `loin-`).

**Deux voisins et un lieu qui s'agrandit (T455, `haussmann` et `augustin`).** `voisin` accepte une liste ; par voisin, `front_ici` : true (pas de barrière le long de sa façade près de la porte), `demi` (textures de moitié), `fondre` { matière : matière }. À la racine du style : `fronts_net` [[x0, y0, x1, y1]] (où ce lieu dessine ses fronts), `fronts_par_immeuble` (coupe un long front par immeuble), `barrieres_basses` (barrière de ville au lieu d'une fermeture haute), `terrasses` (nombre), `fondre` [[maillage, cible]], `relief_plein` [[x0, y0, x1, y1]] (relief 2 malgré le plafond), `sans_boutique` [[x, y]] (immeuble public), `essences` (houppier et teinte par genre), `bancs_releve` [[x0, y0, x1, y1, pas]], `pas` { attribut : crans par unité } et `pas_sol` (paliers de clarté du sol), pour le poids. Deux boîtes d'`aire` qui se suivent se recouvrent de 3 m, sinon une voiture bute. Une façade retrouvée dans `rangees.json` garde son numéro et son dessin.

**Croisée de rues (T387, `havre`)** : `constructeur` "croisee" (`commun/croisee.py`, sous-classe du brouillon ; pièces dans `commun/gare.py`) pour un lieu à plusieurs tronçons dans un seul `repere`. Chaque boîte d'`aire` porte son angle ; le mobilier suit toutes les bordures ; ce qui ferme est une barrière de ville, jamais un bac ; la feuille de sol n'est pas repliée. Champs en plus : `bordures` [[x0, y0, x1, y1]] ajoutées à celles de la Ville, `bordures_aussi` [x, y] (autres voies), `trottoirs_aussi` (contours rendus au trottoir), `retirer` [x, y] (édicules du relevé dessinés à la main), `mats_cap` [x, y, degrés], `garees_lignes` [[x0, y0, x1, y1]] dans le sens des voitures, `volumes` de genre `gare`, `hotel`, `bas`, `passage`, `pieces` { `genre` : `passerelle`, `lentille`, `horloges` et `valises` { `x`, `y`, `cap` } (T453, œuvres protégées : `havre.md`), `potelets` { `a`, `b`, `n` }, `edicule`, `abri`, `autocar` }. Une barrière qui apparaît au milieu d'une rue montre un trou entre deux boîtes. T388 : façades de gare, d'hôtel, de front bas et de passage dans `commun/facade_gare.py` ; `fronts` aux tons 0 à 2 ; `calepins` [[x, y, demi-largeur, demi-profondeur, degrés, pas]] (bandes de pierre des cours), `bancs_cap` [[x, y]], `kiosques` [[x, y]], `taxis` [x0 des `garees_lignes` à voitures claires]. Constructeur `augustin` (T454) : la même, plus église, chapelle, cavalière, grilles et `sable` (`augustin.md`).

**`horsJeu`** (à la racine, avec la raison) : le lieu est bâti, contrôlé (`lieu.mjs`, `check --lieu`, `lieu.test.mjs`) et regardé (`--vue` l'ouvre seul, sans son parent), mais `shared/lieux/index.ts` le range dans `HORS_JEU` et non dans `LIEUX` : le jeu et le serveur l'ignorent. L'enlever, puis `lieu.py --catalogue`, l'ouvre.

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
| Atlas des immeubles : pierre, ferronnerie, vitres, devantures sculptées en hauteurs et éclairées une fois (T451) | `facade_relief.py` `pieces(T, …)`, `garde_corps`, `ardoises` ; `FEN` : place des croisées de chaque dessin, `BALCON` : ses balcons filants |
| Fronts de maisons distinctes, baies percées, consoles, balcons, corniche à modillons | `maisons.py` `Maisons(O, F, rebond).front(x0, y0, x1, y1, nx, ny, maisons, toit, graine, coupes, fixe)` ; `rangee(…, 'N', 2, …)` y mène |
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
| Grand magasin, tour ronde, passerelle vitrée ; son atlas | `grand_magasin.py` `grand_magasin(E, FA, c, v, vu)`, `passerelle` ; `atlas_magasins.py` |
| Vitrine profonde, devanture, store, auvent, bannière ; silhouettes ; enseignes inventées | `devantures.py` `rez(…)`, `store`, `auvent` ; `silhouettes.py` ; `enseignes.py` |
| Monuments sculptés d'`augustin` (église, enclos, cavalière de bronze) ; leur atlas, à copier pour un autre | `monuments.py` `Taille` (un `Sculpte` à son propre atlas : `nappe`, `bande`, `coque`), `cavaliere.py` `verser(m, pres)` ; `atlas_monuments.py` |
| Palais à colonnade (`champs`) : mur à baies cintrées, colonnes ioniques, balustrade, perron, dôme, verrière | `palais.py` `aile`, `pavillon_bout`, `petit`, `grand` : couleurs de sommet, aucune texture |
| Rue fermée : barrières basses, potelets | `fermetures.py` `fermer(F, solide, route, a, b, poser, leger)` ; `potelet` : modèle à copies, vu jusqu'à 40 m |
| Plan : masques, aire, fronts | `plan_lieu.py` `Plan` |

Restés dans leur lieu (propres à lui, ou mêlés à ses tirages) : église, ses marches et ses grilles, terrasses à parterres et rampes, usure du sable, semis des chaises et des statues, choix des platanes.
