# Bas des Champs-Élysées et avenue Winston-Churchill (lieu `champs`)

## T490, premier jet (26 déc.)

Cotes et sources : `docs/details-champs.md`. Première sortie à l'ouest de la place (porte 2) : on y entre à pied, en voiture, à moto, en quad.

- **Constructeur** `champs` (`tools/lieux/commun/champs.py`) : le brouillon `boulevard`, plus les deux palais posés sur leur façade du relevé (`PALAIS`), le reste de leur tour (`_flancs`) et leur dedans en solides rentrés sous les murs en biais (`_emplir` : les boîtes de 2 m du brouillon dépassaient d'autant que le mur penche).
- **Dessin des palais** : `palais.py`, en couleurs de sommet, sans texture ni programme : `mur` (baies cintrées à vraie embrasure), `colonne`, `entablement`, `balustrade`, `perron`, `dome`, `verriere` ; façades dans `petit_palais.py` et `grand_palais.py`. Réutilisable pour tout palais à colonnade.
- **Le lointain de l'ouest est découpé** (B716, moitié ouest) : maillage `champs-loin`, images `champs-massifs`, chaussée `champs-chaussee`, que le lieu remplace. L'ordre des tirages est gardé : le reste de la ville ne bouge pas. Deux appels de plus en regardant l'ouest, lieu fermé (trois avant `lieux-loin`, `decor.md`), et `champs-massifs` est écarté quand on lui tourne le dos.
- **T618 (27 déc.)** : `champs-massifs` est devenu un témoin sans dessin ; ses images partagent un maillage, `ouest-massifs`, avec celles du lieu `rondpoint` (`docs/domaines/decor/lointain.md`, « The west cut »). Rien ne change pour ce lieu ni dans son `remplace`.
- **Le lointain ment moins** : des îlots haussmanniens bordaient l'avenue de x -446 à -770 ; le relevé y a des jardins. Ils sont tirés sans être dessinés, des massifs prennent leur place. Le pont doré est dans l'axe de l'avenue Winston-Churchill.
- **Seine et quai gardés** : `voile` sans `t38-seine` ni `t111-quai` (l'avenue finit sur eux), par `style.main`.
- **Feuille du sol au pas de 4 niveaux** sur 256 : 70 Ko de moins. Le même arrondi avant la mise en forme alourdissait le paquet (les teintes `sol-c` ne se compriment plus).
- **Budgets** (`lieu.mjs`) : voir la dernière ligne ci-dessous. Au-dessus des 75 % conseillés à un premier paquet : ce premier jet contient déjà les palais, il n'est pas suivi d'une passe de monuments.
- **Écorce des platanes** : `zones_royale_platanes.py` reprend celle du paquet `royale` quand le site de la photo est injoignable.
- **Essai** : `client/test/champs.test.mjs` (aller et retour en voiture par la place Clemenceau et entre les palais, silhouettes, pont dans l'axe).
- `proto` 7 (`ZONES_PROTO` 8 depuis les lieux du Louvre) : **un serveur pas redéployé laisse la sortie fermée en ligne** ; hors ligne elle s'ouvre. (6 est à `augustin`.)

**Mesures v1** : 1 920 360 octets (92 %), 36 appels sur 40, textures 17,0 Mio sur 24, 150 passants, 44 voitures garées.

**Poids** : avec ce paquet (1,43 Mo en gzip sur les 1,6 permis à un lieu), plus de plafond commun à la carte (propriétaire, 26 déc.). Aucun joueur ne télécharge tout d'un coup : une zone ne se charge qu'à son approche. `augustin`, compté lui aussi, pèse 1,31 Mo.

**Non vérifié** : iPhone, temps d'image. **À l'estime** : tout le décor des palais. **Reste** : sculptures des porches et quadriges, théâtre et restaurant d'après photos, l'avenue au-delà de x -606.

## T561, édifices notables (26 déc.)

Liste : `tools/lieux/champs/notables.json`. **Reconnus en jeu** : Petit Palais, chevaux de Marly, Arc de triomphe au bout de l'axe.
- **Grand Palais** : colonnade, mosaïque et nef de verre y sont ; le porche est faux (trois arches, alors que le vrai est droit, à colonnes, entre deux massifs à groupes sculptés).
- **Pont doré** : pylônes nus à bloc jaune, sans figures ni candélabres ; ramenés à x -509, ils se dressent devant les porches vus d'en face.
- **Absents** : théâtre Marigny (un front d'immeubles inexistant à sa place), grille du Coq, Clemenceau, de Gaulle, mémorial Jean Moulin. **Méconnaissables** : les quatre pavillons des jardins, les trois bassins sans vasque. Ordre : B864 (fait, T562), puis B865.
- **Œuvres encore protégées** : Bouquet of Tulips et `Salon`, artistes vivants, dessinées sur accord du propriétaire (T575) ; de Gaulle et le mémorial Jean Moulin, sculpteurs morts en 2020 et 2013.
- **Photos** : Panoramax, liens dans la liste. Wikimedia a refusé presque toutes les demandes (429) ; les traits donnés de mémoire portent une `note`.

## T562, les notables dessinés (26 déc.)

D'après des photos Panoramax (liens dans `notables.json`), regardées et non gardées. Pièces posées par `style.pieces` de la fiche.
- **Grand Palais** (`commun/grand_palais.py`) : porche droit de trois baies à colonnes jumelées, deux massifs à niche sculptée et groupe au faîte, quadriges de bronze aux deux angles, pignon à arc de fer. Volumes calés sur l'emprise relevée.
- **Pont** (`client/src/decor/pont-or.ts`, dans la page) : quatre pylônes à colonnes et chevaux ailés dorés, candélabres, arche d'acier, culée de 75 m (`docs/details-champs.md`, écarts). La silhouette (138 triangles) est dans `lointain-ville` ; le détail, qui l'enveloppe, est un maillage à part (`pont-dore`), montré à moins de 320 m et caché passé 335. Raison : `lointain-ville` se dessine par secteurs entiers, et les vues de la place sont au ras des plafonds de `t391`, `t432` (triangles) et `t390` (maillages), qui n'ont pas été relevés. Reste local : aucun autre objet de `lointain.ts` n'a bougé, sauf les deux faux fronts d'immeubles à la place de Marigny, devenus des arbres.
- **Marigny, grille du Coq, bassins** (`commun/jardins_champs.py`) : la grille est fermée, on ne la passe pas. Les trois bassins (B865) ont la même vasque.
- **Statues** (`commun/sculptures.py`, `commun/marcheur.py`) : copies d'un modèle, fondues à 110 m ; elles arrêtent, comme le massif de fleurs.
- **Retirer de Gaulle** : ôter la ligne `marcheur` de `style.pieces` dans `tools/lieux/champs/fiche.json`, puis son édifice de `notables.json`, son essai dans `client/test/champs.test.mjs` et `marcheur.py`, et rebâtir le paquet, version montée.
- **Piège** : la verrière tournée contre le soleil ne reçoit que le ciel et vire au bleu ; `_verre` (`palais.py`) l'éclaircit.
- **Place prise** : colonnes à 7 pans et travées des flancs tous les 7 m (au lieu de 5,5) pour tenir sous 60 000 triangles.

**Mesures v2** : 1 998 124 octets sur 2 097 152 (95 %), 59 601 triangles sur 60 000 au pire (reste 399), 35 appels sur 40, textures 17,0 Mio sur 24, 12 matériaux ; 1 491 838 octets téléchargés sur 1 600 000.
**Limites** : à la caméra du jeu, la haie cache le bas de Marigny, on n'en voit que le haut et la coupole ; sculptures en silhouettes ; fronton et entrée de Marigny, canne de Clemenceau, figures des bassins de mémoire. Restent (B865) les quatre pavillons et Jean Moulin.

## T572, corrections de la relecture du 27 déc.

Pièces : `commun/champs_bords.py`. Mesures v4 : 1 996 352 octets sur 2 097 152, 1 490 387 téléchargés sur 1 600 000, 58 973 triangles au pire sur 60 000, 36 appels sur 40, textures 17,0 Mio, aucun matériau de plus.
- **Porche du Grand Palais** : la haie de l'aire (y -176) coupait ses marches. L'aire gagne une troisième boîte, tournée (le parvis : 53 m sur 12,6), jusqu'au bout du massif sud, fermée d'un muret de 85 cm contre la culée du pont. Au bout sud, l'aire passe le muret de 7,5 m, pleins : la caméra qui recule au-delà reste dans l'aire, et l'aile du palais ne s'efface pas. Son sol relit en miroir la feuille d'avant la berge : ni texture ni couture de plus. Les marches arrêtent (monde plat, B904). Le porche du Petit Palais était déjà dégagé ; ses marches aussi arrêtent.
- **La caméra n'entre plus dans les palais** : leurs solides de plus de 2 m portent `zone-palais` (`TAGS_PALAIS`, `zones/camera-mur.ts`) ; à pied, elle reste du côté du joueur, comme contre les terrasses du jardin (T573 : elle longe le mur et monte, il ne sort plus de l'image ; `moteur.md`), et un mur longé ne s'efface plus (`decor/devant.ts`). Poses dans un bâtiment (`camera-masse`) : 1 085 avant, 162 après, sur 111 000.
- **Pont en vue** : entre les deux palais, haie de 85 cm et barrières rouges et blanches en travers de l'avenue. Ailleurs au sud (jardins du Cours la Reine), la haie de 3,4 m reste.
- **Ouverture vue de la place** : les masses d'arbres étaient des blocs taillés de 9,6 m. Le bloc s'arrête à 7 m, assombri, et des houppiers ronds en sortent : les images d'arbres du lointain (`arbre-loin`, un appel), au bord des masses seulement. `lointain.ts` n'a pas bougé. Restent, de part et d'autre de l'avenue, quelques platanes que le lointain ne montre pas.
- **Murs nus** : soubassement, pilastres, chambranles et bandeaux sur les flancs tournés au nord des deux palais ; baies à meneaux sur les volumes nus (théâtre des jardins, restaurant, petit pavillon) et à l'entrée de Marigny, vue en entier par-dessus une haie de 1,25 m ; bouts des haies basses fermés.
- **Piège** : le retour d'un relief sur un mur à l'ombre prenait le soleil, d'un trait blanc : ses faces ont la normale du mur (`saillie`).
- **Triangles repris** : murs que l'on ne voit d'aucun endroit (dos et sud du Grand Palais, cour du Petit derrière son aile), rideaux des bosquets au pas de 10 m.
- **T687 (v10) : le tour du Grand Palais est fermé.** Du Rond-Point, vers (-660 ; -60), on voyait au travers : toit et nef en l'air, piles seules. Tout pan de l'emprise relevée que `_flancs` ne dessine pas (dos, sud, bout nord-ouest au-delà de x -646, retours des redents) reçoit `champs_bords.pan_nu` : soubassement, mur nu dans la pierre du palais, corniche du tour, sans baie ni décor (aucune façade relevée de ce côté) ; 10 triangles par pan. Un pan rasé par le soleil (le nord-ouest, 24 m) sortait gris entre ses voisins à l'ombre, réchauffés par le renvoi : il en prend une part, réglée à l'estime sur une capture. Solides inchangés (1 859, un par pan depuis T572). Budgets : 59 936 triangles sur 60 000, 39 appels, 2 043 364 octets ; aucune exception. Essai : `champs.test.mjs`, « T687 », vu échouer sur le paquet v9. Non vérifié : iPhone, temps d'image, teinte au pixel ; le palais d'Antin (ouest) n'avait que ce mur nu (façade : T703).
- **Limites** : un serveur pas redéployé ramène sur la place, chez les autres, le joueur qui marche sur le parvis (l'aire est plus grande que la sienne) ; temps d'image et iPhone non mesurés.

## T575, « Bouquet of Tulips » et « Salon » (27 déc.)

Deux œuvres encore protégées, **dessinées sur décision du propriétaire** (27 déc. : oui aux deux, artistes crédités), sous la même règle que l'arbre de bronze (T568, `tuileries.md`). L'accord ne vaut que pour elles ; **à revoir si le jeu rapporte un jour de l'argent**. Crédit dans `README.md` seulement : le propriétaire ne veut plus de crédits sur l'écran de départ (27 déc.).
- **Pour en ôter une** : sa ligne `tulipes` ou `salon` dans `style.pieces` de la fiche, version montée, paquet rebâti ; une de nos statues reprend la place. Puis le crédit, `t575-oeuvres.test.mjs` et `notables.json`.
- **Le bouquet** (Jeff Koons, 2019) : 12,62 m socle compris, onze tulipes (la douzième manque exprès, en mémoire des victimes des attentats), bronze, inox et aluminium peints, calcaire (paris.fr). Couleurs comptées sur les photos : deux jaunes, deux rouges, deux blanches, une bleue, une bleu ciel, une rose, une verte, une orange. Places des fleurs mesurées sur trois vues droites de l'œuvre (noirmontartproduction.com) ; bras penché vers l'est, d'après le Petit Palais derrière lui.
- **`Salon`** (Alison Saar, 2024, inaugurée le 23 juin ; artiste et date dans OpenStreetMap, le CIO et culturetype.com) : femme de bronze sur une roche volcanique, flamme d'or sur la paume gauche, rameau d'olivier ; six sièges : tabouret d'honneur d'Afrique de l'Ouest, chaise d'enfant d'Amérique centrale, tambour de Chine, chaise en bois courbé, tabouret de traite, siège curule. **Les anneaux olympiques du sol ne sont pas dessinés** (emblème protégé). Cap 225 déduit des ombres d'une photo, cotes estimées sur l'artiste debout à côté : à l'estime.
- Photos regardées, aucune gardée ni versée. Tout est tracé par `commun/oeuvres_champs.py`, en tubes.
- **Matière** : `vcMetal`, celle des ornements de la place ; quatrième composante 2 pour la laque des tulipes (reflets et légère lueur), 0,32 pour le bronze, 1 pour l'or. 128 programmes avant et après l'ouverture. Ce qui regarde le ciel y tire au bleu : dalle et bordure sont peintes plus chaudes.
- **Niveaux** : tulipes 4 810 triangles, 1 484 passé 42 m, rien passé 250 ; `Salon` 3 790 et 1 404 passé 26 m, rien passé 110. Posées à 10 cm, la hauteur du sol des jardins.
- **Solides** : dalle, bloc (`zone-palais`, la caméra n'y entre pas), roche, jambes, chaque siège. On fait le tour des deux et on entre dans le cercle. Sol de gravier pris sur la pelouse.
- **Triangles repris** : `caches.py` sert maintenant aussi à un lieu droit ; 2 188 triangles jamais vus ôtés (`champs/caches.txt`). À refaire quand le bâti change (6 min).
- **Réparé en route** : depuis T557, le constructeur `champs` s'arrêtait sur une erreur (`self.FA`, absent d'un parc) ; réparé, il redonnait la v4 à l'octet près.

**Mesures v5** : 2 062 988 octets sur 2 097 152 (v4 : 1 996 352), 1 540 731 téléchargés sur 1 600 000, 59 000 triangles au pire sur 60 000 (v4 : 58 973), 38 appels sur 40 (v4 : 36), textures 17,0 Mio, aucun matériau ni texture de plus. Page inchangée : aucun code du jeu n'a bougé, sauf le numéro de version du catalogue.
**Limites** : depuis l'avenue, les bosquets cachent les deux œuvres ; le bouquet se voit depuis les pelouses du sud, et un arbre du relevé, à 27 m, le masque par endroits en venant de l'est. On ne s'assoit pas sur les six sièges (B908). iPhone et temps d'image non mesurés.

## Petit Palais d'après photos (27 déc., demande de Paul)

Façade : `commun/petit_palais.py`. Cotes et photos : `docs/details-champs.md`. Le Grand Palais reste celui de T562 et T572.
- **Dessin** : grand arc à trois ressauts, grille dorée cintrée, marches en éventail, groupes sculptés, colonnade à pots à feu, pavillons à toit bombé, dôme et lanterne derrière l'arc. Avant : petit porche, dôme trop bas de 7 m.
- **Maillage `champs-palais-fin`, `portee` 230** : chapiteaux, bases, balustres, joints et petites figures, écrits dans `R.fin` ; au-delà le jeu ne les dessine plus. `lieu.mjs` les compte quand même partout.
- **`_flancs`** ne couvre plus ce qui est à moins de 3,2 m de cette façade : ses ailes sont en retrait de 2,7 m, le mur du tour cachait colonnes et fenêtres.
- `caches.txt` refait. **À refaire si la façade change** : sans lui le lieu passe le plafond de triangles.

**Mesures v6** : 2 083 800 octets sur 2 097 152, 1 556 227 téléchargés sur 1 600 000, **59 983 triangles au pire sur 60 000**, 39 appels sur 40, textures 17,0 Mio, aucun matériau de plus. Rien ne s'ajoute sans retirer.
**Limites** : flancs et dos à l'estime, figures en silhouettes ; iPhone et temps d'image non mesurés.

## T629, place rendue pour la vue lointaine de `rondpoint` (27 déc., v7) — **objectif tenu à moitié**

Demandé : 3 500 triangles, 8 appels, 90 000 octets et 60 000 téléchargés de moins, sans perte visible. **Tenu : les octets. Pas tenu : 108 triangles et 7 appels manquent.**
- **Départ** : la v6 rebâtie au commit de son auteur (b06ae4a4) avec le relevé de la session est identique à l'octet (sha256). **Le bâti n'est pas tout à fait celui de la v6** : depuis que le paquet `rondpoint` existe, `pignons.py` (T571) taille trois pignons de 17,6 m, larges de 4 m, vers (-636 à -649 ; -93 à -99), à 36 m et plus hors de l'aire, devant les façades de ce voisin ; il n'en reste que des éclats de 2 mm (6 triangles de la v6 remplacés par 6 autres, le reste de `pierre` égal au mm). Tant que `rondpoint` n'est pas dessiné avec `champs`, ces trois murs manquent : **non regardé en jeu**. À rebâtir si `rondpoint` change.
- **Bancs en copies**, `style.bancs_copies` [portée, lots] = [100, 2] : 177 bancs cuits pesaient 5 664 triangles où qu'on soit. Une copie ne sait pas où est le soleil, et le renvoi des faces à l'ombre est cuit : un lot par jeu de faces à l'ombre (4 jeux : 77, 54, 23 et 19 bancs, plus 4 isolés). Les deux plus grands (131 bancs) sont des lots, les 46 autres restent cuits. Solides, ombres au sol et sièges inchangés (`sim` et `vie` du paquet identiques). Sommets des copies à 2,1 mm au plus de ceux de la v6 (poses arrondies à l'écriture). **Seule perte : un banc n'est plus dessiné passé 100 m** (il rétrécit de 80 à 100 m) ; avant, tous l'étaient à moins de 200 m de leur bloc.
- **Blocs fondus**, `style.fondus` : `pierre3` dans `pierre2`, `feuillage1` dans `feuillage2`, `mobilier2` dans `mobilier3` ; mêmes triangles (ensembles comparés au mm : 0 écart pour le feuillage), les coupes restent où elles étaient, celle du Petit Palais comprise. Trois appels rendus, deux repris par les lots de bancs.
- **Pages `route-ij` allégées**, `style.pages_utiles` [4, 8] : bordures et peinture n'en lisent que 6 211 texels sur 294 912. Les pavés de 8 texels à plus de 4 texels d'un triangle qui les lit prennent leur moyenne (56 448 texels gardés tels quels). C'est l'essentiel du poids rendu.
- **Identiques à l'octet dans le paquet** : `champs-palais-fin`, les modèles des statues et des deux œuvres, leurs lots, le sol, l'eau, les houppiers, toutes les textures sauf les trois pages.
- **Mesures v7** (`test/lieu.mjs`) : 1 956 176 octets (v6 : 2 083 800, soit 127 624 de moins), 1 460 230 téléchargés (95 997 de moins), **56 591 triangles au pire** (3 392 de moins), **38 appels** (1 de moins), textures 17,0 Mio, 12 matériaux.
- **Coût en vue, à dire** (une sonde par version, rendu logiciel, sept poses, passants compris ; v7 d'avant la dernière fusion, à 2 triangles près) : appels 96 → 94, 38 → 38, 47 → 48, 68 → 68, 79 → 78, 103 → 103, 54 → 55 ; triangles 192 774 → 195 115, 66 828 → 68 113, 85 387 → 84 781, 106 265 → 105 839, 122 802 → 120 332, 207 579 → 210 416, 89 122 → 93 511. Un bloc fondu se dessine là où sa moitié était derrière la caméra : jusqu'à 4 389 triangles de plus dans une vue.
- **Différence d'images non concluante** : entre les deux sondes, 19,7 % des pixels s'écartent de plus de 12 niveaux, pelouses et pavés entiers compris ; le héros n'a pas la même tenue d'une sonde à l'autre et la clarté du sol diffère. Bruit de la sonde non mesuré (il faudrait deux sondes de la même version). La preuve tient à la comparaison des paquets ci-dessus.
- **Bout ouest (x -600)** : les bacs qui ferment l'avenue rendront 156 triangles de `mobilier` au raccord (x < -596, y de -30 à 24) ; ni feuillage ni pierre à cet endroit. Aucun appel.
- **Écarté** : les six appels des bordures et de la peinture (trois pages lues par la position repliée : les fondre demande du code dans la page) ; `palais-fin` versé dans `pierre1` (le Petit Palais changerait passé 230 m) ; réverbères en copies (1 900 triangles de moins, deux appels de plus).
- **Leviers restants, non faits** : un troisième lot de bancs (triangles tenus, un appel de plus) ; `platane-moyen` ôté (un appel, quelques centaines de triangles de plus) ; `lampe-loin` ôté (un appel, jusqu'à 1 032 triangles de plus) ; `mobilier` en un seul bloc (un appel, 10 000 triangles toujours dessinés) ; `caches.py` non refait (le bâti n'a pas changé).
- **Non vérifié** : iPhone, temps d'image, aucune suite de rendu ; la sortie des bancs à 100 m image par image ; l'égalité des couleurs des copies et des bancs cuits (même formule, non comparée en jeu).

## T680, la porte vers le Rond-Point (27 déc.), paquet v8

- **Bord ouest ouvert dans la gorge** (y -14 à 8) : plus de bacs ni de haie en travers de l'avenue ; barrière `porte-rondpoint` à x -600,45 ; hors de la gorge, haie basse (1,25 m). Sol coupé à x -600.
- **`loin-rondpoint-*`** (4 appels, 1 874 triangles, `Champs.vers_rondpoint`) : le Rond-Point tant que son paquet n'est pas là, tiré de ce paquet par `vue_lointaine.poser` ; `rondpoint` les nomme dans son `remplace`. `remplace` d'ici : aussi `rondpoint-loin`, `-massifs`, `-chaussee`.
- **Payé par** `platane-moyen` et `lampe-loin` ôtés, et `champs-feuillage2` fondu dans `-feuillage3`. **Mesures v8** : 2 076 492 octets (reste 20 660), 1 550 542 téléchargés, 59 949 triangles au pire, 40 appels : plus aucune marge.
- **Limites** : façades dos au soleil de la vue lointaine plus froides que les vraies (il faudrait un cinquième appel) ; sol lointain à 3,1 m par texel, sans peinture ; trottoirs fermés hors de la gorge. Détail : `PROGRESS.md`, « T680 — La porte ».

## T684, la porte prend les promenades (27 déc.), paquet v9

- **Porte entière** : `style.porte_large` de la fiche du Rond-Point, y -40 à 37 (77 m). Au relevé : axe de la chaussée à y -1,4, « Promenade des Champs-Élysées » d'axes y -24,0 et 22,3, rangées d'arbres extérieures vers y -38 et 34. `hors_porte` n'y laisse ni haie ni bac ; hors d'elle le bord ouest garde sa haie.
- **Barrière `porte-rondpoint`** (`raccord.barriere_large`) : entière sur les 22 m de chaussée, plus longue (4,2 m) et sans barreaux sur les promenades : 884 triangles (416 avant, sur la chaussée seule).
- **Teinte des façades lointaines** : cinquième appel `loin-rondpoint-mur-dos` (`vue_lointaine.poser`, `a_part`), le matériau `z-mur-dos` du Rond-Point avec son gain (2,3 ; 1,95 ; 1,6). Non comparé au pixel porte fermée contre ouverte.
- **Payé par** : `champs-mobilier1` fondu dans `-mobilier3` et `champs-pierre2` dans `-pierre1` (un bloc fondu se dessine dès qu'une de ses moitiés est en vue : jusqu'à 16 537 triangles de pierre de plus dans une vue tournée vers la place, non mesuré en temps d'image) ; mobilier au pas de 1/128 m, vue lointaine au pas de 1/64 m et seuil `PIXELS` 50 (1 429 triangles, 1 874 avant) ; troncs : prisme à 28 m (32), plus rien à 115 m (130) ; bancs en copies jusqu'à 85 m (100).
- **Mesures v9** (`node test/lieu.mjs champs`) : 2 035 988 octets (reste 61 164), 1 520 378 téléchargés, 59 444 triangles au pire, 39 appels, 16 matériaux dérivés. La marge visée (38 appels, 59 000 triangles) n'est pas atteinte ; le propriétaire a relevé les plafonds pour cette PR (69 000 triangles, 46 appels), sans qu'une exception soit nécessaire.
- **Vues** (une sonde, rendu logiciel) : porte fermée 42 à 45 appels, 81 590 à 82 507 triangles ; ouverte 66 à 71 appels, 120 197 à 122 302.

## T689, l'horizon de la porte fermée du Rond-Point (27 déc.), paquet v12

- **Cause** : `vue_lointaine` garde les triangles vus en assez de pixels ; les façades en relief du rond-point, à 350 m et plus, sont faites de triangles trop petits : aucune n'était gardée, et l'horizon peint se voyait entre les arbres.
- **`_fronts_lointains`** (`champs.py`) : un pan et un brisis par maison du relevé du Rond-Point (`rangees.json`), 0,6 m derrière le vrai mur, dans les deux maillages de façade existants (aucun appel de plus) ; et les façades de l'avenue tirées de l'image d'`elysees` que porte `rondpoint` (`poser`, `au_dela`).
- **Mesures** : dans `PROGRESS.md`, « T689 » ; exception bornée de triangles (accord du propriétaire, 27 déc.). Reste un cap ouvert de 1° au sud (débouché de la rue du sud-ouest). Essai : `client/test/t689-bouches.test.mjs`.

## T703, le côté ouest du Grand Palais (29 déc.), paquet v13

- **D'où on le voit** : seulement des jardins du Rond-Point, `champs` restant ouvert jusque vers x -750. Les immeubles de fond de `rondpoint` (front vers y -118) cachent la cour et tout le Palais d'Antin (Palais de la Découverte) ; il reste l'angle nord-ouest : pan de 24,3 m, pilier de 6,6 m, creux de 5 et 6,4 m, et le porche nord (x -636 à -649).
- **`grand_palais_ouest.py`** : table `PANS`, un dessin par pan du relevé, posé sur le mur nu de T687. En relief là où l'on passe : deux étages de baies (cintrées, puis droites) entre pilastres ioniques cannelés, corniche à modillons en saillie de 1,12 m, balustrade, pilier au cartouche sous son bloc d'attique, niche à coquille, porche nord entre pilastres jumelés. À plat, une dizaine de triangles par travée, là où personne ne va : bout de la nef, cour, Antin.
- **Tons** : la pierre prend le renvoi de son mur (`Pan.ton`), la pierre claire aux trois quarts, le verre et le fer pas du tout (les vitres viraient au vert, vu sur la première capture).
- **Relief sous la tête** : 25 cm au plus ; les solides sont inchangés (1 859), au nu du mur.
- **Maillage à part, `champs-palais-ouest`, portée 130 m** : hors de portée au point le plus chargé, donc le pire ne bouge pas. Au-delà, le mur nu ; il se dresse entre 130 et 104 m de sa boîte. Les pans à l'est de x -636, essayés, allongeaient la boîte : 62 071 triangles à 150 m de portée, 61 547 à 100 ; ôtés, leur corniche reste celle de T572.
- **Mesures** (`node test/lieu.mjs champs`, v12 puis v13) : 2 050 896 puis 2 075 972 octets (reste 21 180) ; 1 530 811 puis 1 549 833 téléchargés ; 60 308 triangles au pire, inchangé ; 39 puis 40 appels (plafond) ; textures 17,8 Mio. Maillage : 2 567 triangles. En vue, aux six mêmes poses des jardins : 38 à 61 appels puis 39 à 62 ; 102 061 à 128 021 triangles puis 108 008 à 133 968.
- **`caches.py`** : ses yeux étaient ceux de `champs` seul ; il aurait ôté ces pans, vus de `rondpoint`. Réglé par T855 (`vus_de`) : on peut le relancer.
- **`repli-volumes` de `rondpoint`** (refait par T701b, relief compris) : il prend tout ce que `champs` dessine à l'ouest de x -606, donc ce maillage aussi au prochain rebâtissage. `rondpoint` v13 pèse 2 092 212 octets, reste 4 940 : écarter `champs-palais-ouest`, ou n'en garder que quelques aplats. À x -746 puis -758, la bascule est derrière le théâtre : aucune différence vue.
- **Relevé** : OSM et les arbres de la Ville ont bougé depuis la v12 ; le relevé d'alors a été reconstitué. Seul écart : un réverbère à 40 cm près, (-170,0 ; 11,79), et les textures du sol autour.
- **Limites** : groupes sculptés d'Antin, son porche et son toit non dessinés ; ornements du cartouche et de la niche à l'estime, sans copie des originaux. Non vérifié : iPhone, temps d'image, nuit, dressement image par image entre 130 et 104 m.

## T701b, le Rond-Point vu de la porte fermée (29 déc.), paquet v14

- `loin-rondpoint-*` relu dans `rondpoint` v15 : arbres en rideaux, haies, théâtre.
- **Défaut trouvé** : porte fermée, il n'y avait plus de sol derrière la barrière, on voyait le ciel. Le tri qui ôte les bordures de pelouse partait du point le plus bas du sol ; les bandes de T688, 3 cm plus bas, lui faisaient jeter la feuille entière. Il part maintenant de 0 (`champs.py`, `raccord_loin.py`) : 2 triangles de plus. Un sol lointain se vérifie en surface, pas en nombre de triangles.
- Le mur du bout de l'avenue (-1006 ; -69), que les feuilles des rideaux faisaient compter pour caché, est gardé par `fins`.
- **Coût** : 2 075 972 → 2 069 144 octets, 60 071 triangles au pire (60 308 en v13), 40 appels. Temps d'image non mesuré.
- Contrôle : `raccord` ne prend plus un rideau de feuilles pour un mur (`regles.mjs`) ; la barrière se mesure à moins de 5 m de sa porte (`passage.mjs`), les cloisons des haies du Rond-Point faussaient son centre depuis la v14.

## T855, le théâtre Marigny entier (29 déc.), paquet v15

- **Défaut** : des jardins du Rond-Point, le théâtre n'était que des bouts de mur et de toit en l'air. **Cause** : `caches.py` ne regardait que de l'aire de `champs` ; 128 triangles du côté ouest, vus de `rondpoint` seul, étaient partis comme « jamais vus ».
- **`style.caches.vus_de`** [lieux] : on regarde aussi depuis eux, derrière leurs murs. À remplir dès qu'un lieu se voit d'un autre (`docs/lieux/fiche.md`).
- **Pans de l'ouest** : bandeau, table lisse et trois fenêtres comme ailleurs (murs nus avant), sans pilastres ni auvents.
- **`champs-palais-ouest` et `champs-palais-fin` ne cachent plus rien au relevé** (`creux`) : ils s'effacent au-delà de leur portée, le mur nu derrière doit rester. `tenus` : le mur ouest de la cour du Grand Palais, caché par le Rond-Point, reste quand même (T687).
- **Mesures** (`node test/lieu.mjs champs`) : 2 071 068 octets (2 069 144 en v14), 60 033 triangles au pire (60 308), 40 appels.
- Essai : `client/test/t855-marigny.test.mjs` (tombe sur v14 et sur `rondpoint` v15). D'`elysees`, le théâtre ne se voit pas à pied au bord nord de la porte (une capture).
- Ordre : `caches.py champs`, `lieu.py champs`, `caches.py rondpoint`, `lieu.py rondpoint`, puis les deux `lieu.py` : mêmes octets.
