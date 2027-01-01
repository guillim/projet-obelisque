# Place de la Madeleine (lieu `madeleine`)

## T556, `royale` coupé en deux (26 déc.)

`royale` v22 était plein (il lui manquait 5 200 triangles et 4,5 Mio pour ses boutiques). La rue reste `royale` (v23) ; la place et l'église deviennent `madeleine` (v1), enfant de `royale`, parent de `tronchet`. L'histoire d'avant : `royale.md`.

**La porte est à y = 443, pas à 457.** À 457, il n'y a que 205 m jusqu'à la porte de Tronchet (y 662), sous les 210 m de la règle `catalogue`, et la barrière ferait toute la largeur de la place. À 443 :
- 219 m jusqu'à Tronchet, 273 m jusqu'à la porte de la place de la Concorde : à 14 m/s on passe les deux sans attendre ;
- l'ouverture ne fait que ±21,4 m, et la barrière basse (la même qu'ailleurs) passe entre deux platanes (438 et 444,5), avant les feux et la traversée ;
- à l'ouest c'est la limite de deux maisons ; à l'est la maison d'angle commence à 439 et va entière à la place (`MAISON_E`).

**Une seule construction, deux paquets** (`tools/map/zones_madeleine.py`, `partager`). `zones_royale.py` bâtit la rue et la place d'un tenant, lumière comprise ; `partager` répartit. Rien n'est redessiné : la vue lointaine de l'autre lieu est faite de **ses propres triangles**, ceux qu'on voit d'où l'on peut être (`VERS_PLACE`, `VERS_RUE`), avec les mêmes couleurs. Seul ajout : un prisme pour le tronc des arbres lointains.
- `loin-madeleine-*` dans `royale` (l'église sud, la place, ses arbres), que `madeleine` remplace ; `repli-royale-*` dans `madeleine` (la rue vue des marches).
- L'église garde tout triangle vu ne serait-ce que d'un pixel : avec le seuil commun de 14, on voyait le ciel au fond de ses galeries depuis la Concorde.
- **Le sol est la même feuille entière dans les deux paquets** (elle est lue par la position dans le monde) : rien ne change sous les pieds à la porte. Prix : 12 Mio et environ 405 ko dans chacun.
- Pour gagner des Mio : `facade-m` à 256 × 512 ; dans `madeleine`, les rangs de 24 à 40 m de l'atlas des façades sont serrés quatre fois (`serrer`) ; dans `royale`, l'atlas de l'église est à moitié (on n'en est jamais à moins de 55 m).
- L'église n'est plus coupée en deux blocs (B580) : deux appels de moins.
- `releve_de: "royale"` (fiche) : `madeleine` lit le relevé de la rue. `lieu.py madeleine --notables` aussi.
- **Bâtir les deux** à tout changement de `zones_royale*.py` ou `zones_madeleine.py`.

**Moteur** (`client/src/zones/zones.ts`, `montrer`) : deux lieux remplacent maintenant les mêmes pièces de la place. Elles ne reviennent que quand le dernier des deux part ; avant, libérer la rue depuis le nord de la place y ramenait le vieux lointain.

**Téléchargement** : 17,24 Mo pour tous les paquets, Champs-Élysées et boutiques de Tronchet compris ; la coupe en ajoute 0,79. Plus de plafond pour toute la carte, un par lieu (`louvre.md`, « Poids »).

**La place reste dessinée** : `sansPlace` 225 est au-delà de l'aire (219 m), donc `sansMurs` (`shared/zones.ts`) n'en fait pas une chaîne sans murs malgré LOIN_M (180) ; sinon la place serait partie avec la rue à y 623, en pleine vue.

**En ligne** : `proto` 1, comme `royale` ; `ZONES_PROTO` ne bouge pas pour ce lieu. Le relais en place connaît déjà ces positions (son aire de `royale` va jusqu'à y 662).

**Mesuré** (`lieu.mjs`) :

| | Octets | Triangles au pire | Appels | Textures |
|---|---|---|---|---|
| `royale` v23 | 1 306 756 (62 %) | 25 965 (43 %) | 27 | 19,8 Mio |
| `madeleine` v1 | 1 653 076 (79 %) | 44 435 (74 %) | 36 | 18,8 Mio |
| Reste, `royale` | 790 396 | 34 035 | 13 | 4,2 Mio |
| Reste, `madeleine` | 444 076 | 15 565 | 4 | 5,2 Mio |
| Reste, `royale`, boutiques posées | 582 ko | 29 330 | 10 | 1,7 Mio |
| Reste, `madeleine`, boutiques posées | 296 ko | 12 563 | 1 | 3,0 Mio |

- (Fait, T566 ci-dessous.) Le dernier appel libre de `madeleine` est **réservé au dôme de Saint-Augustin** au bout du boulevard Malesherbes, vu de (-65 ; 522) (B856 : 600 à 900 triangles, 0 à 1 appel). Le front à ouvrir est tout entier dans `madeleine` (`madeleine-murs*`) : le découpage n'y ajoute rien. Pour plus de place : fondre `mur-b` dans `mur`, comme le repli.
- Rien de perdu : 267 solides, 86 arbres, 147 meubles, comme v22. Voitures garées 47 et 65 ; 150 passants dans le lieu où l'on est ; 122 sièges, tous sur la place.
- Exceptions du contrôle (`exceptions.mjs`) : `camera-masse` 34,7 ‰ (les 576 poses qu'avait `royale` parmi les baraques, rapportées à une aire plus petite), `camera-coupe` 47 ‰ (même raison), `raccord` (il ne reste que 4 tronçons à comparer).
- `t550-portes` : la porte neuve dans les deux sens, tout droit et en venant des côtés de la place, à 8 et 14 m/s : aucun coup de frein, deux lieux au plus. À 140 images de paquet au lieu de 75, seul Tronchet pris de la rue Royale attend, à 14 m/s.

**Essais** : `client/test/t556-raccord.test.mjs` (triangles, silhouette de l'église par rayons depuis six points, sol, comptes, marges), `zones-moteur.test.mjs` (pièces de la place), `t550-portes`. Les essais d'avant (`t260`, `t271`, `t282`, `t284`, `t302`) lisent les deux paquets réunis (`blocs-zone.mjs`, `rueEtPlace`).

**Limites** : la vue lointaine n'a ni passants ni voitures garées de l'autre côté de la barrière tant que le lieu n'est pas ouvert ; depuis la rue, 1 ou 2 rayons sur 496 passent encore au bord de l'église. Temps d'image non mesuré, rien vu sur iPhone.

## T566, commerces et boulevard Malesherbes (26 déc.)

Paquet v3 (v2 : T563, vélos sortis des paquets). Trente emplacements, mêmes outils que la rue (`royale.md`, T566). Soignés : le restaurant Art nouveau de l'angle (`r_carafon`, bois verni, coups de fouet, lanternes), la grande enseigne de sport, les épiceries fines de l'ouest. Trois terrasses, devant les trois cafés du relevé ; les quatre d'avant étaient au hasard, l'une devant le magasin de sport.

**Le boulevard est ouvert** (`tools/lieux/commun/malesherbes.py`) : le front ouest s'interrompt de y 493,4 à 563, l'angle sud est coupé, des chaînes ferment l'entrée. On n'y va pas.
- **Bout de rue à sa vraie place à l'écran.** Passé 190 m, façades, sol et église glissent vers l'œil (-65 ; 522 ; 2,4) le long de leur ligne de visée (`rapprocher`) : les droites restent droites, l'image de ce point ne change pas, l'église tient à environ 310 m et la brume ne la mange pas. Vue d'ailleurs sur la place, elle se décale un peu. Premier jet, façades arrêtées à 200 m : horizon nu de part et d'autre d'une petite coupole.
- **Saint-Augustin au loin** (`eglise`) : 896 triangles, d'après `details-augustin.md` ; les moitiés de tours tournées de l'autre côté ne sont pas dessinées. Fondue dans `madeleine-mobilier-no` : aucun appel de plus, l'appel réservé reste libre.
- **`lointain.ts`** : trois îlots de la ville lointaine étaient dans l'axe et cachaient tout ; ils passent dans `lointain-royale`, que les deux lieux remplacent.
- **Piège** : deux rangées qui se touchent à angle droit ont chacune un pignon dans le plan de la façade de l'autre ; il apparaissait en aplats beiges sur le mur. Décaler l'une de quelques centimètres.
- Vu de l'autre lieu, un commerce tient en deux aplats (glace, bandeau).

**Mesuré** (v1 puis v3) : 44 435 → 56 033 triangles (93 %), 36 → 39 appels, 18,8 → 21,4 Mio, 1 653 076 → 1 988 524 octets (95 % ; 1 449 617 téléchargés sur 1 600 000). **Le lieu est plein.** Solides 283 pour les deux lieux (272 avant). Le relief des commerces est taillé aux mêmes plans que le mobilier (y 536, x 0), sinon rien n'en sort du champ.

**Essais** : `t566-commerces.test.mjs` (noms lisibles et sans étirement, glace et profondeur, porche, coupole à sa vraie place par rayons, îlots lointains, bout de rue fermé), `t553-commerces.test.mjs` (aucun vrai nom dans les fichiers neufs), `t556-raccord.test.mjs`.

**Limites** : la vue simplifiée de la place que garde `tronchet` (tant que `madeleine` n'est pas chargé) montre encore le front ouest fermé ; ouest de la place vu en juin 2024 seulement, plusieurs façades jamais vues (tableau). Temps d'image non mesuré, rien vu sur iPhone.

## T571, relecture du 27 décembre

Paquet v5. Pignons taillés (`tronchet.md`, T571). Les cinq épiceries de l'ouest avaient le même fond de boîtes : casiers à vin, banc de glace, velours paon, boîtes à thé, bocaux. L'ascenseur du métro (60,3 ; 630,4), une boîte grise nue, a montants, verre fumé, portes et bouton d'appel ; il reste opaque.
Mesuré (`lieu.mjs`) : 2 004 464 octets (1 460 790 téléchargés), 39 appels, 21,5 Mio ; 55 755 triangles au pire.

## T601, porte du boulevard Malesherbes (27 déc.) : pas fini

Paquet v6 : la géométrie de v5, les indices rangés autrement (`coupes`), et une annexe `madeleine-malesherbes-v1.txt` (`moteur.md`, « Gate annexes »).

- **La coupe** : ce qui passe la porte (x -64,3) dans le débouché, de y 497,4 à 562,9, et au nord ce qui est à l'ouest de x -79,6 : façades sans relief, sol, houppiers, Tesselia et Samsonnet, l'église lointaine, les chaînes. 3 581 triangles rangés ; 6 solides de chaînes ôtés (`coupe.marge` 0 : ils bordaient l'aire sans y être). Le pan coupé du sud reste à la place.
- **L'annexe** : barrière de 69 m, vue lointaine tirée du paquet `malesherbes` (sol, volumes, murs au soleil et à l'ombre, houppiers, Saint-Augustin au bout par `repli` et `fin`) : 357 648 octets sur 400 000, 3,92 Mio sur 4, 8 937 triangles, 7 maillages. Sa construction prend 8 min (la `zone` va jusqu'à l'église, à 600 m).
- **Carrefour** `["royale", "malesherbes"]` : la porte du boulevard est à 94 m de celle de la rue Royale, en vue. **Il retient la rue Tronchet** (`malesherbes.md`, « T601 », reste 1).
- **Contrôle rouge** : `budget-triangles` 61 129 sur 60 000 (les volumes de l'annexe font 5 424 : monter `pixels` ou ôter des pièces) ; `budget-appels` 46 sur 40 (la règle additionne les vues de remplacement des trois voisins, 7, 8 et 7 maillages, que le jeu ne dessine pas avec leurs lieux : exception à décider, ou ranger `loin-tronchet-*` en bouts coupés des maillages de même matériau, sept appels de moins, ce qui demande au moteur un bout coupé sans annexe) ; `marche-corps` 3 cases (non situées).
- Un carrefour prend trois voisins : avec `vignon` la place en aura quatre.

## T609, porte du boulevard Malesherbes : contrôle vert avec une exception (27 déc.)

Paquet v6 inchangé, annexe `madeleine-malesherbes-v2.txt`.

- **Triangles** : 61 129 → 56 548 au pire (94 %). L'annexe plantait un tronc à chacun des 602 potelets du boulevard (`malesherbes.md`, « T609 ») : ses volumes passent de 5 424 à 849 triangles. Annexe : 331 524 octets (83 %), 3,92 Mio, 7 maillages (754, 849, 101, 207, 272, 873 et 1 300 triangles pour la barrière).
- **`marche-corps`** : 0 case. Les 3 cases étaient un de ces faux troncs, en (-64,5 ; 497,0), dans l'aire de la place.
- **Appels : 46, exception écrite** (`exceptions.mjs`, décision de `rues-liaison.md`). 39 du paquet et 7 de l'annexe ; rien à fondre sans changer un ton (murs au soleil et à l'ombre) ou reconstruire `royale` et `madeleine` ensemble. Condition tenue sur les vues mesurées : 76 à 110 appels, 269 252 triangles au plus (porte fermée, 4 poses), 86 et 87 appels porte ouverte.
- La boîte `retirer` [-65,6 ; 493,5 ; -64,9 ; 497,4] de T601 ne sert plus à rien ; la retirer change la coupe, donc le paquet : à la prochaine version.

## T673, annexe du boulevard v3 ; `t556-raccord` (27 déc.)

Paquet v6 inchangé à l'octet, annexe `madeleine-malesherbes-v3.txt` (331 528 octets, 4 356 triangles), refaite sur `malesherbes` v6.

- **`t556-raccord`, deux rouges, rien de perdu.** (1) La coupe de T601 taille le sol de la place au plan de la porte du boulevard (x -64,3), aussi au nord du débouché (ce qui est à l'ouest de x -79,6) : la vue lointaine de `royale` v26, bâtie avant, garde ces triangles entiers. Un triangle de 455 m² ((-38,6 ; 516,1), (-30,4 ; 526,2), (-84,8 ; 570,2)) échappait à la dispense de l'essai, écrite pour y 493 à 563,5 ; la place le dessine en trois morceaux de même aire (454,98 m²), dont un dans le bout fermé. L'essai juge maintenant par recouvrement, où que ce soit : un triangle de la vue absent de la place n'est admis que si des triangles de la place, même matériau, même plan, le couvrent en 78 points ; témoin : sans le bout fermé, le recouvrement manque. `royale` n'est pas reconstruite : sa vue montre la même surface. (2) « expected 0 to be 6 » : les six solides de chaînes en travers du débouché, ôtés exprès par T601 ; l'essai attend qu'aucun solide n'y soit, et que les chaînes restent dessinées dans le bout fermé. Somme des solides des deux paquets : 276.
- **Voitures garées en travers du débouché** : `malesherbes.md`, « T673 », reste 1. À corriger ici (trottoir ouest d'un seul tenant).

## T678, trottoir ouvert au débouché du boulevard : `madeleine` v7 (27 déc.) ; boucle en voiture PAS FINIE

Paquet v7 (2 004 348 octets, 95,6 % ; v6 : 2 003 996), annexe `madeleine-malesherbes-v3.txt` refaite et identique à l'octet (même empreinte), `royale` v26 et `tronchet` v19 inchangés.

- **Cause.** Le trottoir ouest était un seul rectangle de `sim.trottoirs` (x -64,8 à -59,3 ; y 465 à 658) : `garer` rangeait des voitures le long de toute sa bordure. Mesuré sur v6 : six voitures en travers du débouché, à 6,0 m du plan de la porte (x -58,3 ; y 500,9, 507,3, 513,5, 520,5, 541,6 et 548,0).
- **Correction.** `style.debouches` de la fiche (`[[x, y0, y1], …]`, ici `[-64.3, 497.4, 562.9]`) : `deboucher` (`zones_madeleine.py`) ouvre dans `sim.trottoirs` le trottoir que traverse le plan x. 15 trottoirs au lieu de 14 ; les deux morceaux vont de y 465 à 497,4 et de 562,9 à 658. Le sol dessiné ne change pas : une bande de dalles et sa bordure traversent encore le débouché à l'image.
- **Autres débouchés de la place** (`t678-debouches.test.mjs`, toutes les portes du catalogue) : rue Royale et rue Tronchet sans voiture en travers ni à moins de 1,25 m du plan d'une porte. La rue de Sèze n'a pas de porte au catalogue : non vérifié ; le trottoir est a la même forme, il lui faudra sa ligne de `debouches` avec la porte (T591), l'essai le dira.
- **Ce que la reconstruction a changé d'autre**, les voisins ayant bougé depuis T601 : (1) `madeleine-pierre` 1 694 → 1 695 triangles : le pignon au nord du débouché (plan y 563, x -76,8 à -64,8) commence à 19,9 m au lieu de 12, `degager` (T571) le taillant autour de la façade de `malesherbes` v6 qui s'y adosse ; (2) la vue de remplacement de la rue Tronchet suit `tronchet` v19 (`loin-tronchet-murs` 184 → 198 triangles, `-murs-b` 82 → 80). Les autres maillages gardent leur nombre de triangles (sommets comparés pour `pierre` et `mobilier-no` seulement).
- **`t556-raccord`** : la vue lointaine de `royale` v26, tirée du brouillon sans voisin, garde ce pignon entier depuis 12 m ; admis par son plan, tant que la place en garde le haut. À l'ouverture de la place, la bande de 12 à 19,9 m passe du pignon beige à la façade du boulevard, à 150 m de la rue. `royale` reconstruite pour voir : sa vue ne change pas (elle ne connaît pas `malesherbes`) et ses feuillages ne reviennent pas à l'octet ; reconstruction abandonnée.
- **En voiture, aux touches** (sonde hors du dépôt, rendu logiciel, `zones=1&proches=0&hd=0`) : montée rue Royale (y 420), place, débouché, entrée du boulevard jusqu'à (-90 ; 539) : **aucun arrêt**, `malesherbes` déjà ouvert à l'arrivée (aucune attente à la barrière), au plus 128 appels et 189 378 triangles en (-7 ; 425). Dans le boulevard, au plus 92 appels et 142 145 triangles ; **arrêt en (-347,2 ; 752,8)** (337 m après le repère du lieu, 5,8 m à droite de l'axe : la file des voitures garées, aucun solide du paquet à cet endroit), puis le joueur est à pied et la voiture à sa place de la Concorde (27 ; -44) 14,5 s plus tard : un accident contre une voiture garée de `malesherbes`, sans doute. Non établi : si elle était sur la chaussée ou si le pilote de la sonde a serré à droite (la vue d'entrée montre deux voitures arrêtées dans les voies, vers 60 à 80 m). **Non roulé** : porte de Saint-Augustin, demi-tour, retour, rue Tronchet, à fond, à moto ; la boucle à pied n'a pas été refaite. 0 erreur de page jusqu'à l'arrêt de la sonde.
- **La grue** : `decor.md` (« North-west crane »). `GRUE_Y` 800 → 280. Dans la bande du seuil, même pose, carte entière puis repliée : 119 à 574 pixels changent sur 184 836, contre 179 à 488 entre deux images de suite sans rien replier (5 poses, d'un trottoir à l'autre) : rien au-dessus du bruit de l'animation. Repliée en y 420 ; dessinée de la place de la Concorde.
- **Reste** : rouler la boucle entière (voiture, à fond, moto) et la marcher ; dire ce qui a arrêté la voiture en (-347 ; 753) ; la boîte `retirer` [-65,6 ; 493,5 ; -64,9 ; 497,4] de T601, toujours là ; le sol dessiné du débouché.

**Non vérifié** : iPhone, temps d'image, suite de rendu, vitest entier, la vue de la place de la Madeleine vers le boulevard (l'image « sans grue » est prise de l'entrée du boulevard), nuit, deux téléphones.

## T709, le coin nord-est et la rue de Sèze (28 déc.)

Paquet v8 : le front nord-est à sa place du relevé (y 672,7), deux boîtes d'aire de plus, le bout fermé de la rue de Sèze dans la coupe de l'annexe `madeleine-vignon-v1.txt` (barrière seule, 2 284 octets), `sansPlace` 225 → 231 (l'aire va maintenant à 229,7 m de la porte). Annexe `madeleine-malesherbes-v6.txt` identique à l'octet. Appels : 47 (exception écrite). `royale` v27 : sa vue lointaine de la place suit. Détail : `vignon.md`, « T709 ».

## T715 (28 déc.)

Paquet v9 : les étages du bout fermé de la rue de Sèze ont le rythme et les balcons filants de `vignon` (`vignon.md`, « T715 »).

## T726 (28 déc.)

Paquet v10 : les deux potelets de la traversée de la rue de Sèze (61 et 63,9 ; 664,9) sont ôtés, la voiture qui sort de la rue les accrochait. 59 386 triangles au pire, 47 appels (exception connue).

Paquet v11 (T1022) : le bateau de la voie de service, au nord de l'église (B651) ; 57 055 triangles, 2 044 020 puis 2 046 644 octets (97,6 %). L'annexe `madeleine-malesherbes-v6.txt` est gardée telle quelle.

Paquet v12 (T1313) : 12 boutiques à intérieur, posées par `pres_auto.py madeleine --rue`, photos de leurs pièces dans la vue de loin ; 2 047 412 octets, 56 491 triangles. Boutiques laissées et raisons : `tools/lieux/madeleine/devantures.json` (`ecartee`), `PROGRESS.md` (T1313).
