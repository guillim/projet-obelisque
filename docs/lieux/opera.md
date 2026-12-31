# Boulevard Haussmann, côté Opéra (lieu `opera`)

## T1270, la saleté des façades (31 déc., v20)

Même saleté que `haussmann` (`haussmann.md`, section T1270), par `style.salete`, même dosage.
- **Paquet** : 1 859 976 → 1 846 504 octets ; 54 139 triangles et 40 maillages, comme v19 ; textures 23,2 → 23,3 Mio.
- **Atlas des façades** : 1024 × 1740 → 1812. Les rangs 1207 à 1264, où est le pied éclaboussé, étaient dans la bande ôtée (`partage.VIDE`) ; ils reviennent, 0,38 Mio. Payés par la texture `vitrine`, que le paquet portait deux fois (0,33 Mio).
- **Octets** : l'atlas relu était réencodé en qualité 90 ; à 86, sa qualité d'origine, il pèse 33 ko de moins et s'écarte moins de celui de `haussmann` (1,57 niveau contre 1,72).
- **Vu à l'écran** (rendu logiciel, de jour) : la porte depuis le trottoir d'en face, puis 15 et 30 m plus loin, une façade au soleil, une à l'ombre, le pied du mur : ni saut à la porte, ni trait au pied, vitres propres.
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,93 à l'ombre, dans `opera` ; 0,70 et 0,73 à la porte, où v19 dessinait en plus deux teintes l'une dans l'autre.
- **Temps d'image** (`ab-zones.mjs`, A = `main` 0dfc15429, 6 paires) : `facades-soleil` - 0,3 %, `facades-trottoir` + 0,1 %, `facades-porte` + 4,7 % (quartiles + 1,3 à + 8,2, machine occupée) ; refaite à 16 paires, - 0,3 %. Limite + 5 %.
- **Grands magasins** : `partage.magasins` repeignait leur atlas sans passer `salete`, et il était resté propre (relecture de la PR 483). À la porte, le magasin de `haussmann` vu d'ici puis le vrai : 28 % des 1 265 triangles à plus de 12 niveaux sur 255 ; 1 % maintenant, comme quand tout était propre (v23 / v19). Deux fiches propres redonnent l'atlas de v19 à l'octet.
  Vu à l'écran, `haussmann` fermé puis ouvert : les piliers noircissaient à l'ouverture, plus maintenant ; vitres propres. Les rez-de-chaussée d'`opera` sont en granit sombre : la saleté s'y voit à peine.
  Temps d'image (A = `main`) : `magasins-longs` + 0,3 % (12 paires) ; `magasins-face` + 6,6 % (12 paires, quartiles + 1,0 à + 11,3), refaite à 24 paires, - 2,8 % (- 4,7 à + 4,8) ; témoin A contre A, - 1,7 % (- 5,1 à + 0,5). Mêmes appels (57 et 81) et triangles : cette vue mesure à quelques % près, pas mieux.
- **Limites** : les feuilles `est` et `opera` (la Maison, le siège de la banque) ne sont pas salies ; `garnier` et `fayette` sont salis depuis T1291 ; aucune vue de nuit, un lieu ne s'ouvre que de jour ; pas vérifié sur un iPhone.

## T1291, `garnier` et `fayette` salis (31 déc., v21)

Le paquet change par sa vue de la rue La Fayette (`loin-fayette-volumes`, cuite dans l'atlas de `fayette`), plus une allège d'`opera-murs` qui lit maintenant le pied éclaboussé. 1 846 504 → 1 848 468 octets ; mêmes 53 899 triangles, 40 maillages et 23,27 Mio de textures. Détail et temps d'image : `garnier.md` et `fayette.md`, sections T1291.

## T569, le siège de la banque, la Maison et les commerces (27 déc., v2)

Relevé, vrais noms et sources : `details-haussmann.md`, section 8.
- **Société Généreuse** (`tools/lieux/commun/siege_banque.py`) : tout le côté sud de s 363 à 448, au contour du relevé. Le dessin de la pierre, des arcs et des étages est une feuille peinte ; ce qui se découpe est en volume : rotondes, arcades creusées de 42 cm (75 aux portes), balcon, corniche, fronton, lucarnes, haut toit. Trois façades ordinaires de l'angle et l'immeuble tiré du relevé sont retirés.
- **Lafayotte Maison et Lafayotte Gourmet** (`boutiques_est.py`, `Est.magasin`), s 224 à 297 et le retour vers la rue Scribe : piles de pierre, baies de fonte noire, intérieurs de 1,3 m, marquise plate de fer et de verre (4 m de haut), panneaux et bannières rouges des magasins d'en face. Le petit bout à l'ouest de 223,9 est à `haussmann` (T570).
- **Au-delà du carrefour**, H&N, Étame, Séphola et Bodega Veneta ont en plus leur nom en grand sur l'entresol (1 à 1,5 m) : à 30 m de la barrière, l'enseigne à sa vraie taille ne se lisait pas.
- **Où ça se dit** : `style.commerces_est` et `style.volumes` de la fiche d'`opera` ; `partage.entiere` les ajoute à la fiche du boulevard, sans toucher à celle de `haussmann`. Une feuille à part, `est` : les pièces vues de l'autre lieu sont cuites en couleurs de sommet (`CUITS`), sans feuille ni appel de plus là-bas.
- **Payé par** l'atlas de façades : deux bandes de rangs vides retirées au lieu d'une (`VIDE`), 0,6 Mio.
- **Un pan coupé** de moins de 7 m n'avait pas de vides : sa boutique laissait un trou où l'on voyait le ciel. Corrigé pour ces commerces-là ; essai dans `t569-siege`.

**Mesuré** (`lieu.mjs`), v1 puis v2 :

| | Octets | Téléchargés | Triangles au pire | Appels | Textures |
|---|---|---|---|---|---|
| v1 | 1 485 792 | 1 111 183 | 29 382 | 22 | 20,0 Mio |
| v2 | 1 666 044 (reste 431 108) | 1 245 413 | 39 922 (20 078) | 25 (15) | 23,1 Mio (0,9) |

À la caméra du jeu, huit vues avant puis après : 31 à 78 appels devenus 34 à 79, 67 000 à 145 000 triangles devenus 73 000 à 149 000 ; 128 programmes dans les huit vues d'après.

**v3 (T570)** : même lieu ; vue de l'ouest avec ses vrais commerces, en plat. 1 658 776 octets, 39 087 triangles au pire, 25 appels, 23,4 Mio.

**Vérifié** : deux constructions identiques à l'octet ; `t569-siege.test.mjs` (sept essais, qui échouent avec le paquet v1) ; aucun programme de shader nouveau.
**À refaire à la fusion** : `haussmann`, dont la vue d'ici et la feuille de sol (ombres du siège et de la marquise) sont périmées, puis `augustin`. D'ici là, deux essais de `t559-raccord` échouent.
**Limites** : platanes devant la façade : de la chaussée, le fronton ne se voit qu'entre deux arbres ; les figures du fronton sont peintes, pas sculptées ; l'intérieur de la banque est un fond peint ; pas vérifié sur un iPhone, temps d'image non mesuré.

## T559, `haussmann` coupé en deux (26 déc.)

`haussmann` était plein (v10 : 203 triangles, aucun appel, 0,3 Mio ; v12, sans les vélos cuits : 0,3 Mio). L'ouest garde le nom `haussmann` (v13 : Le Printanier, portes de `tronchet`, `havre` et `augustin`) ; l'est devient `opera` (v1 : Galeries Fayolette, leur Gourmet, l'arrière de l'Opéra, le futur siège de banque), enfant de `haussmann`. L'histoire d'avant : `haussmann.md`.

**La porte est à 223,9 m de l'origine du boulevard, (201,96 ; 1073,52)**, barrière basse rouge et blanche d'un trottoir à l'autre.
- Aucun grand magasin n'est coupé : au nord un immeuble ordinaire (205,1 à 236,6) entre Le Printanier (fini à 193) et les Fayolette ; au sud la boulangerie finit et le Gourmet commence (223).
- 232 m jusqu'à la porte de Tronchet, 245 m jusqu'à celle du Havre, 290 m jusqu'à celle de l'ouest (règle : 210).
- L'immeuble du nord est tout entier dans `haussmann` ; `opera` a en double ses faces de 220,9 à 236,6, là où l'on passe à son pied (sinon un mur arrêtait sans être dessiné). Mêmes triangles, mêmes teintes, mêmes points de l'atlas (essai de `t559-raccord`, T1270) : rien ne se voit quand les deux sont là.

**Une seule construction, deux paquets** (`tools/lieux/commun/partage.py`, constructeur `partage`, champ `style.partage` de `haussmann`). Le boulevard se bâtit d'un tenant, lumière comprise, puis se répartit ; rien n'est redessiné.
- La vue lointaine de l'autre bout est faite de ses propres triangles, ceux qu'on voit d'où l'on peut être (`loin-opera-*` et `repli-*`). Ajouts : un prisme pour les troncs au-delà de 34 m, les bandes des passages piétons en couleur de sommet.
- Les feuilles vues au loin sont versées dans le maillage des arbres d'ici et n'en sortent plus : ouvert, l'autre lieu dessine les mêmes triangles à la même place. Un appel de moins par porte (celles de `augustin` aussi).
- Le sol est la même feuille entière des deux côtés. L'aile de l'Opéra vue de l'ouest est cuite en couleurs de sommet (pas de texture `opera` dans `haussmann`).
- `vcFlatP` est versé dans `vcFlat` : dans un lieu, c'est le même matériau sans la photo de la place. Un maillage par matière.
- `opera` a son atlas de grands magasins, 1024 × 624 (ce qui ne sert qu'au loin y est à moitié), et un atlas de façades sans les rangs vides.
- `opera` a `releve_de: "haussmann"` ; `augustin` (v7) voit `loin-opera-*` comme le reste du boulevard (`voisin.py`).
- **Bâtir** `haussmann`, `opera`, puis `augustin` à tout changement du boulevard. `havre` v10 et `tronchet` v14 n'ont pas été rebâtis : leurs vues du boulevard ne changent que par la découpe de quelques triangles.

**Rien de perdu** (`t559-raccord`) : 273 solides, 78 arbres, 141 meubles, 44 voitures garées (24 + 20) et 6 vélos à conduire (3 + 3, T563), comme en v12. `LANES` et `AI_CARS` inchangés. Vitrines à enfants : six à l'ouest, quatre à l'est (`enfants.ts`, `PORTE_X`). Une partie enregistrée à l'est reprend dans `opera` : on garde la position, pas le lieu.

**En ligne** : `proto` 4, comme `haussmann` ; `ZONES_PROTO` ne bouge pas. Un relais en place connaît ces positions par l'ancienne aire de `haussmann`.

**Mesuré** (`lieu.mjs`), avec ce qui reste sous le plafond :

| | Octets | Triangles au pire | Appels | Textures |
|---|---|---|---|---|
| `haussmann` v10 | 1 897 928 (reste 199 224) | 59 797 (203) | 40 (0) | 23,7 Mio (0,3) |
| `haussmann` v13 | 1 709 896 (387 256) | 48 683 (11 317) | 38 (2) | 21,6 Mio (2,4) |
| `opera` v1 | 1 485 792 (611 360) | 29 382 (30 618) | 22 (18) | 20,0 Mio (4,0) |

Téléchargé, en plus de la limite par lieu (1 600 000) : 1 277 959 et 1 111 183.

**À la caméra du jeu, les deux lieux ouverts près de la porte** (six vues, v10 puis v11 et `opera`, avant l'arrivée des vélos) : 36 à 72 appels devenus 38 à 83, 73 000 à 122 000 triangles devenus 64 000 à 133 000. Temps d'image non mesuré.

**Vite** (`t550-portes`) : à 8 et 14 m/s, dans les deux sens, de Tronchet, du Havre et de l'ouest, la porte est ouverte à temps, deux lieux au plus.

**Pas vérifié** : sur un iPhone ; la fluidité quand les deux paquets sont montés (deux feuilles de sol et deux atlas en mémoire).

## T571 (27 déc.)

Paquet v4 : pignons taillés (`tronchet.md`, T571), comme dans `haussmann` v15, dont il montre les mêmes maisons. 1 661 452 octets, 39 097 triangles au pire, 25 appels, 23,4 Mio.

## T625 (27 déc.)

Paquet v5 (1700232 octets) : bras d'aire de la rue Scribe jusqu'à la porte de `garnier`, barrière `porte-garnier`, et ce qui est au sud de la ligne des deux lieux rangé dans `loin-garnier-*` (`style.aire`, `sans_fermeture`, `limite` ; `docs/lieux/garnier.md`, T625). Le dos de la banque est gardé (il est vu du tour). `haussmann` et `augustin` non rebâtis.

Paquet v6 (1 694 528 octets, 40 072 triangles au pire, 37 appels, 23,4 Mio) : la ligne des deux lieux suit le trottoir de la rue Halévy puis passe à 45 m, les commerces à l'est du carrefour restent sous le nom d'`opera` ; les fonds dressés de la feuille de sol suivent leur façade (`docs/lieux/garnier.md`, « Corrections avant relecture »).
## T651, porte de la rue La Fayette (27 déc., v5)

`style.voisin` nomme `fayette` (`partage.entiere` l'ajoute à la fiche du boulevard). Le carrefour reste ici en entier, commerces compris (« Henri & Mila », le local à louer, le Bar de l'Églantier). Seuls changent : la barrière `porte-fayette` (à 0,55 m de la porte), la rue vue au loin en couleurs de sommet (`loin-fayette-volumes`, 8739 triangles, sans feuille ni matériau de `fayette`), le sol au-delà de la ligne de `fayette` rangé dans `loin-fayette-sol` et `loin-fayette-bordures-20`, et la borne du milieu de la chaussée, ôtée. `style.sel` 3. Paquet 1 755 284 octets. Les deux commerces du relevé à droite (83 et 92 m) sont dans `fayette` v10. Détail et mesures : `fayette.md`, étape 5.

Paquet v9 (T710, fusions du 28 déc.) : v6 plus la vue lointaine de `fayette` et la rue ouverte au bout. 39 appels sur 40 (41 en v7) : la vue de `garnier` perd deux petites mailles, `est-soleil` (13 triangles, une tranche de façade de 3 m que `garnier` ne dessine pas, gardée dans `opera-est-soleil` : elle bouche le trou qu'on voyait à l'angle du palais depuis (415 ; 1055), les deux lieux ouverts) et `vitrine` (6 triangles, trois glaces ; l'intérieur peint reste) : `limite.entiers`, `limite.sans`. 1 776 384 octets, 47 838 triangles au pire, 23,4 Mio sur 24.

Paquet v12 (T729) : les travées à l’ombre du dos de la banque ne prennent plus le vrai soleil en plus, un potelet ferme le coin ouest du bras de la rue Scribe ; `garnier.md`, « T729 ».

## T710, suites : rien n'accroche (28 déc., paquet v13)

Quatre redans le long des façades (274 ; 1107), (329 ; 1091), (374 ; 1104) et (389 ; 1108) arrêtaient un joueur qui longe le mur : pans coupés dans `style.aire_pans` (le parent `haussmann` garde son aire et n'est pas rebâti), cinq bornes au pied des pans (`bornes_plus`) pour que l'arrêt se voie. 46 989 (v11) puis 47 113 triangles (v13, T729 compris). Essai : `t710-suites.test.mjs` ; détail : `maubeuge.md`, « Restes ».

## T710, suites : `fayette` v16 vue de loin (29 déc., paquet v14)

Rebâti pour montrer les nouveaux dessins de façade de `fayette` ; comparé maille par maille au v13, seule `loin-fayette-volumes` change (20 614 sommets avant et après).

## T854 : la place Diaghilev dégagée (29 déc., paquet v15)

Défaut : `loin-fayette-volumes`, copie cuite de la façade que `fayette` invente au bout de sa rue, passait sur la place Diaghilev, de (425 ; 1058) à (458 ; 1093) : `garnier` ouvert, un pan de 45 m qu'on traversait.

- **Choix** : ses 828 triangles du côté de `garnier` (sur 6 986) sont rangés à la fin du maillage sous la clé `garnier/voisin` (`style.limite.rendre`) ; le moteur ne les dessine plus quand `garnier` est montré. Le reste de la rue La Fayette se voit toujours de la place.
- **Écarté** : le maillage dans `remplace` de `garnier` (plus de rue au loin) ; une maille à part (41 appels sur 40) ; le pan versé dans `loin-garnier-volumes` (dessiné deux fois, `fayette` ouvert, qui a le même).
- **`opera` seul et `fayette` ouvert** : mêmes triangles, mêmes sommets, mêmes textures qu'en v14, dans un autre ordre d'indices.
- **Paquet** : le v14 réécrit par `annexe.ecrire` avec `Limite.rendre`, pas rebâti : rebâtir reprend aussi `fayette` v17 (la vue passe de 6 986 à 8 794 triangles, 10 428 octets de plus, 1 324 triangles rendus). La fiche porte la clé ; rebâti depuis (T890).
- **Vérifié** par `t854-diaghilev` (vrai moteur, les deux ordres d'ouverture) et `t715-murs`.

## T890 : la rue La Fayette suit `fayette` v17 (29 déc., paquet v16)

Rebâti ; comparé maille par maille au v15, seule `loin-fayette-volumes` change. 1 780 564 octets (v15 : 1 772 884), 1 329 238 téléchargés, 49 275 triangles au pire (47 959), 40 appels, 23,2 Mio.

- **`paires`** : sans lui, le tri des triangles vus laissait des demi-panneaux, donc des trous de ciel au rez-de-chaussée du pan rendu à `garnier`. Un panneau dont une moitié est vue est gardé entier.
- **`ecarter`** : la vue contenait aussi la copie que `fayette` a de l'immeuble du coin de la rue Halévy (445 à 458 ; 1092 à 1115), que `opera` dessine déjà. `fayette` fermé, un mur brun sortait de la façade et bouchait le fond de la vitrine rouge. Deux contours l'ôtent ; `t854-diaghilev` compte zéro mur de la vue à cet endroit.
- **La vue** : 8 302 triangles (6 986), dont 1 180 rendus à `garnier` (828).
- **Écarté** : `pas: 3`, plus léger (1 770 760 octets, 6 938 triangles), mais le témoin de `t854` tombe à 136 points sur 200 demandés.
- **À la caméra du jeu**, `fayette` fermé : le coin de la rue Halévy est propre, le reste de la rue est presque le même. De la place de l'Opéra (432 ; 912), seul `garnier` est montré : cette vue n'y est pas dessinée. `fayette` ouvert, elle est cachée.
- **Limite** : au nord du carrefour (408 à 472 ; 1160 à 1208), la vue longe encore à moins de 1,2 m des façades de `opera` ; rien ne se voit sur les images (B1310 ; ôté par T991, v19).

## T960 : la rue La Fayette fermée n'est plus trouée, la banque n'a plus de fente (30 déc., paquet v17)

**B1396, la rue fermée en lambeaux** (398,7 ; 1122,3 et 405 ; 1118). Quatre causes, toutes dans la fabrication de la vue `loin-fayette` :

- **Tri trop sévère** : les murs lointains ou rasants tombaient sous le seuil de pixels. `pixels_murs` 40 donne aux murs leur propre seuil, et `yeux_aussi` ajoute dix points de vue au bord de la barrière.
- **Aucun sol passé 82 m** : l'horizon pâle descendait jusqu'à terre. `sol_loin` 82,2 cuit celui de `fayette`, en morceaux de 12 m au moins.
- **`partage.percer`** : le rectangle qui ouvre la vraie rue (`sans_fermeture`) ôtait aussi 20 m de façade dans son image. Il ne touche plus les murs cuits de `loin-*`. Il perce toujours le sol de la vue, qui porte le mur de fond de la façade ôtée : 6,5 m de haut en travers de la rue, à (478 ; 1198), resté dans un premier v17 et trouvé par `t652-raccord` ; il ne se voyait sur aucune capture (rue fermée, trois poses dans l'axe), rue ouverte la vue est cachée.
- **`pignons.degager`** prenait les façades cuites, posées dans le plan exact des vraies, pour des pignons nus. `entiere` 1 met la vue à l'abri des façades de ce voisin.
- Un troisième contour d'`ecarter` ôte un morceau de fenêtres sans mur, à 300 m.

**B1397, la fente de la banque** (346 ; 1096,5) : la dernière travée ouest s'arrêtait à 0,7 m de l'arc de la rotonde, et l'autre aile à 0,33 m. Les deux vont jusqu'à l'arc (`siege_banque.py`) ; les autres travées et les collisions ne bougent pas.

**Coût**, v16 puis v17 : 1 780 564 puis 1 856 464 octets sur 2 097 152 ; 1 329 238 puis 1 385 982 téléchargés sur 1 600 000 ; 49 275 puis 54 781 triangles au pire sur 60 000 ; 40 appels et 23,2 Mio, inchangés. La vue passe de 8 302 à 13 806 triangles. À l'écran, rue fermée : 3 224 à 3 226 triangles de plus aux trois poses de B1396, aucun appel de plus ; rue ouverte, la vue est cachée.

- **Réserve de poids** : `t559-raccord` gardait 300 ko libres, il en garde 220 ; la vue en a pris 76. Le plafond du lieu n'a pas changé.
- **Essayé et écarté** : arrondir les positions lointaines à 2, 5 ou 10 cm (le paquet grossit de 3 à 6 ko) ; un sol en morceaux de 6 m (4 099 triangles pour lui au lieu de 1 836 passé 100 m, à grain voisin, sans différence visible).
- **Autres paquets** : `haussmann` rebâti avec les outils communs modifiés, fiche d'`opera` et banque d'avant, est identique à l'octet. Avec elles, seules ses trois vues `loin-opera-*` bougent (17 triangles au plus) : son fichier publié n'est pas refait.

**Essai** : `t960-opera.test.mjs` (façade de droite pleine mètre par mètre, sol continu jusqu'à 130 m, aucun rayon à travers la banque) ; ses trois essais sont rouges sur le v16.

**Limites**. Rue ouverte, `fayette` dessine sa propre copie du coin de la rue Halévy (445 à 458 ; 1092 à 1115) par-dessus la boutique « Étame » d'`opera` : l'enseigne et la vitrine se mêlent au mur. Le défaut est dans le paquet `fayette`, antérieur (B1440). B1310 a une autre cause. Les deux sont réparés par T991, plus bas et dans `fayette.md`.

## T991 : le carrefour de la rue La Fayette (v18, v19)

**B1470, le pan de façade isolé** (448 ; 1152). C'est le **kiosque à journaux** du carrefour (12 m² au relevé), bâti comme un immeuble de 23 m : un « édicule » de moins de 60 m² n'était ôté que dans l'`aire`. Ni compléter, ni seulement ôter : `kiosques_releve` pose le kiosque du jeu à sa place, et `ilots` rend au carrefour le nez de trottoir de la Ville, que `fayette` dessinait déjà et `opera` non. L'immeuble derrière, que la tranche cachait, reçoit ses fenêtres du 2e au 4e étage (18 triangles). Rien d'autre ne change dans le lieu : mobilier, façades et collisions comparés triangle par triangle.

- **Voisins** : `fayette` (v18) et `haussmann` (v22) dessinaient la même tranche dans leur vue d'`opera` ; rebâtis. `haussmann` le devait aussi pour sa feuille de sol, la même que celle d'`opera` à l'octet (`t559-raccord`). Les outils d'aujourd'hui y changent autre chose, à l'identique quand on le rebâtit sans T991 : huit bornes et corbeilles se déplacent (cinq d'environ 0,8 m ; 1,6 m en (12,85 ; 1032,87), 1,2 m en (103,12 ; 1056,06), 0,4 m en (130,71 ; 1048,12)), deux potelets disparaissent, (-80 ; 1010) et (37 ; 1040), sa vue de `havre` se met à jour. `garnier` ne dessinait pas la tranche.
- **Essai** : `t991-carrefour.test.mjs`, rouge sur les anciens paquets.

**B1310, la vue doublée au nord du carrefour** (v19 ; 408 à 478 ; 1160 à 1200). Porte de `fayette` fermée, `loin-fayette-volumes` redessinait en murs nus les deux immeubles qu'`opera` dessine lui-même, dans le plan de ses propres fonds ou 0,6 m derrière ses façades. Deux contours d'`ecarter` les ôtent : 22 triangles.

- **Aucun trou** : 18 228 rayons tirés de huit points du carrefour rencontrent le même obstacle à la même distance, avec ou sans ; de 48 m de haut, 38 rayons sur 7 616 touchent le revers d'un mur 0,7 à 1,4 m plus loin, un seul passe une fente au ras d'un toit (419 ; 1174). Porte ouverte, la vue est cachée : rien ne change.
- **Gardé** : le relief de la vue de (469 ; 1203) à (475 ; 1210) et de (480 ; 1160) à (487 ; 1162), où `opera` n'a qu'un mur nu derrière ; et le pignon (478 ; 1170), visible par-dessus le toit.

**T996, le kiosque vu de `fayette`** (30 décembre). Un passant de `fayette` (rang 7 de son paquet, en (447,4 ; 1152,3)) traversait le kiosque : un lieu place ses passants avec les seuls solides de son paquet. `catalogue.solidesVoisins` (`moteur.md`, « Life in the zones ») les lui donne ; celui-ci est `plein` : `fayette` en dessine la face nord quand `opera` manque.

- **Sans `opera`** : il ne manque à `fayette` que pendant un chargement lent ou raté (le kiosque est à 42 m derrière la porte, côté `fayette`, que la barrière ne protège pas). Sans solide, le joueur l'aurait traversé ; avec, la face sud, non dessinée, l'arrête aussi (exception `marche-mur-invisible`, 7 cases).

