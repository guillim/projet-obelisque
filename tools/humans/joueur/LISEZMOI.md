# Têtes de joueurs pour les plans rapprochés (T1402, T1450, T1452, T1456 à T1460, T1463, T1465, T1466)

Hors du jeu : rien ici n'est lu par `client/`. Fabrique les 22 têtes du match (deux dernières sections) à partir de deux têtes inventées (`a`, peau foncée, cheveux crépus en dégradé ; `b`, peau claire, cheveux texturés) et la page Three.js qui les dessine en temps réel.
Il faut Python avec `numpy`, `scipy`, `numba`, `pillow`, `opencv-python-headless`, `npm ci` dans `client/`, et environ 6 Go de mémoire libre : **une seule tête à la fois**, deux `peau.py` ensemble sont tués.

Ordre, dans un dossier de travail hors du dépôt : `stade.py`, `iris.py` (une fois), puis par tête `forme.py`, `report.py` (peau d'origine ramenée sur notre maille), `cuit.py` (ombre propre, épaisseur, tangentes), `peau.py` (cartes de couleur et de relief), `poils.py` (un ruban par brin), `maillot.py`. `page/` se réunit avec esbuild ; `capture.mjs` prend les images.

Pour le jeu (T1451) : `python3 tools/humans/joueur/jeu/ranger.py <dossier>/page/d/l` écrit les fichiers `client/public/match/tete-*` (jamais commis) de toutes les têtes de `joueurs.json` ; règles dans `docs/domaines/jeu/match-tetes.md`.

À savoir :
- **L'implantation se juge d'abord en carte** : `cheveux`, `pavillon`, `fondu`, `sourcil`, `barbe`, `cou` (`peau.py`) donnent une densité de 0 à 1, lue à la fois par la teinte du cuir chevelu et par les brins. La dessiner sur la tête nue avant tout rendu : les défauts de l'étape 2 (carré nu sur l'oreille, arrière chauve, ligne front-joue, points du cou) y étaient tous visibles.
- **La peau est validée par le propriétaire.** `dessous` et `GRAINS` la tiennent en place, les tirages des poils ont leur propre générateur (`rp`) : changer une coupe ne la déplace pas.
- Les pentes du relief s'annulent au bord de chaque carte, sinon un pli marque la couture du cou.
- Brins opaques, jamais fondus par l'échantillonnage multiple : au loin on en retire au hasard, sinon ils disparaissent ou scintillent. Les brins ras vus par la tranche sont retirés (`uRas` : 1 pour la barbe, 0,9 pour un crâne ras), sinon la mâchoire porte un trait noir et le crâne un liseré.
- Côtés et dessus se peignent dans le même sens, depuis l'épi : deux sens contraires ouvrent une raie.
- **Palier léger** (celui qui tient dans les plafonds du jeu) : après les étapes ci-dessus, `peau.py <nom> <nu> nu` (peau sans poils), `leger.py <nom> <plein> <sortie>` puis `cartes.py <nom> <plein> <nu> <sortie>`, et `&tete=bl` dans la page. Peau non subdivisée avec le relief dans la carte ; un poil sur trois livré loin des bords, les autres semés sur l'appareil ; ombre des cheveux par la peau gonflée à la hauteur de la coupe ; teinte nue partagée et petit calque par joueur ; normales livrées au cou seulement. Il faut `npm ci` dans `tools/humans/` et `astc-encoder-py`.

## Les 22 joueurs (T1450)

`joueurs.py` : une ligne par rang d'`ALLURES` (`client/src/match/allures.ts`), têtes `j00` à `j21` (le 14 a quitté la tête `a` en T1492, le 12 la tête `b` en T1499). **Visages inventés**, sauf les rangs 1 à 5 et 7 à 21 (sections suivantes) : une graine et des mesures choisies ici. Le teint, les cheveux, la coupe, la barbe et la couleur des yeux viennent seuls de la table d'allures.

Pour un joueur : `forme.py jNN <vue>`, `cuit.py jNN <plein>`, `coupes.py jNN <plein> <sortie>` (forme légère, densités et guides ; un quatrième nom de fichier donne la vue d'argile), `calque.py jNN <sortie>`. Une fois : `peau.py m <nu> nu` (teinte moyenne, `m-forme.npz` et `m-peaux.npz` étant des copies de ceux de `b`), `calque.py partage <nu> <sortie>` (teinte `m`, iris `c` et `d`), `calque.py reglages <sortie>` (`joueurs.json`). `&tete=j07` dans la page. Ni `report.py`, ni `peau.py`, ni `poils.py` par joueur : la peau nue est partagée, le calque est tiré directement.

**Format livré** (chaque `.json` décrit les tableaux de son `.bin` : début, longueur, type, pas, échelle) :

| Fichier | Contenu |
|---|---|
| `commun`, `blanc`, `maille`, `iris-{a,b,c,d}` | comme en T1402, pour tous |
| `{a,b,m}-teinte{0,1}`, `{a,b}-relief{0,1}` | peau nue partagée : foncée, claire, moyenne ; deux reliefs |
| `joueurs.json` | par rang : `nom` (fichiers `tete`, `poils`, `calque`), `teinte`, `relief`, `oeil` à prendre, `gain` de teinte, huile, force du relief, iris, couleurs des poils ; `poils.cheveux.ras` (crânes ras) : valeur à donner à `uRas` pour cette sorte. Seul fichier à lire avant de choisir les autres |
| `<nom>-tete` | comme en T1402 |
| `<nom>-calque{0,1}` | comme en T1402, mais divisé par 1,15 pour pouvoir éclaircir : `gain` le rend (`uGain`, 1 pour `a` et `b`) |
| `<nom>-poils` | `<sorte>D0` et `D1` : densité sur la peau, 512² devant et 256² derrière ; `<sorte>I` et `P` : sommets qui portent un poil guide (écarts) et ses trois points ; `cils*` : cils livrés. `brins.<sorte>` : poils par cm² (`par`), segments (`pas`), largeur, longueur, désordre, boucle, mèche. Une sorte qui a un tableau `<sorte>F` garde les poils livrés de T1402 (tout `b`, et `a` sauf ses boucles serrées, que `leger.py` change en densité et guides) |
| `maillot` | maillot commun à tous |

- `page/coupe.js` (`pousse`) fait naître les poils, sans import : même tirage à chaque fois, 21 nombres par poil comme avant. `cheveux` et `cheveux2` (duvet qui cache le crâne) lisent la même carte.
- **Plafond** : `budget` (`coupes.py`) tient les poils sous 160 000 triangles en éclaircissant et en élargissant les brins à plusieurs segments ; le reste de la tête en compte 53 519.
- L'oreille bouge d'une forme à l'autre : `pavillon` (`coupes.py`) la prend sur les sommets de `b`, jamais par une boîte, sinon un carré nu reparaît au-dessus d'elle.
- `doublure` (`page/leger.js`) colle la doublure du col au cou de chaque joueur. Le cou de `a`, plus fin, s'évase sous la ligne du col (`base_du_cou`, `leger.py`) : rien ne bouge au-dessus.
- **Cheveux longs et oreille** : `contourne=1` dans `COIFFES` (`joueurs.py`). Le peigne glisse le long du bord du pavillon (`sens`), un guide qui y entrerait encore est raccourci (`coupe_oreille`), les cheveux proches sont plus courts et collés, la patte est un duvet court (`cheveux2`) que `patte` prolonge dans la barbe. Sans cette option, le calcul d'avant est inchangé. Un rang coiffé par `coiffures.json` passe ses cheveux derrière l'oreille par ses guides, sans ce glissement.

### Coiffer une tête (T1463, T1465, T1468 ; rangs 10, 15, 16, 18 et 21)

`coiffures.json` porte une entrée par rang ; `coiffure.py` la lit, `coupes.py` et `calque.py` s'en servent. Aucun code par rang. Un rang absent garde le peigne calculé de `COIFFES` (rangs 2 et 9, par exemple : poils et calque identiques à l'octet). Le format livré et `pousse` ne changent pas. Pour un rang présent, le peigne, le volume, `net` et la longueur de `COIFFES` ne jouent plus sur les cheveux ; l'ancienne implantation sert encore au tirage de la peau, pour qu'une nouvelle coupe ne déplace ni grain de beauté ni racine de barbe.

Angles en degrés vus du centre du crâne : azimut (0 au front, 90 à l'oreille gauche du joueur, 180 à la nuque), hauteur (90 au sommet).

| Clé | Rôle |
|---|---|
| `guides` | 22 courbes : `points` (racine, milieu, bout), `long` et `haut` en cm, `dens` (part de densité), `meche` (0 : pas de mèches, pour une patte ou un côté court), `portee` (la sienne, pour une mèche étroite), `force` (1,5 : l'emporte sur ses voisins), `onde` (part de l'ondulation : 0,45 devant, 1 derrière) |
| `portee` | largeur d'influence d'un guide, en degrés ; 17 convient, moins fait des cassures entre guides |
| `pli` | angle (degrés) au-delà duquel un guide est détendu, par huitième de longueur : 13 court, 18 long ; 14 par défaut |
| `nuque`, `fondu_nuque` | bord du bas, de 0 (devant) à 180 (nuque), le même des deux côtés, et sa largeur de dégradé en cm ; remplace le bord calculé, pour des cheveux courts. Le premier point vaut pour tout l'azimut d'avant : le mettre sous la patte, sinon elle est coupée |
| `lisiere` | ligne d'implantation, d'une patte à l'autre ; absente, le contour `cheveux` de `visages.json` |
| `golfes`, `fondu`, `duvet` | irrégularité de la ligne (large, fine), montée de la densité et bande de poils courts, en cm |
| `mou` | inertie du brin : haut, il suit vite le guide |
| `tombe` | hauteur (cm) sous laquelle les cheveux longs pendent droit au lieu de coller au cou |
| `meches` | `des` (longueur à partir de laquelle il y a des mèches), `taille` (cm), `etire` (longueur sur largeur), `sens`, `onde` (degrés), `longueur`, `hauteur` (écarts), `serre` (convergence des pointes), `creux`, `sillon` (force et largeur du vide entre mèches) |

Avec elle, dans `joueurs.py` : `brins.cheveux` (longs, `min` et `epais` : épaisseur inégale, bouts fins), `brins.cheveux2` (un triangle, `court` : duvet de la racine et des côtés) ; dans `PEAUX`, les couleurs `poils.cheveux` et `cuir` (teinte du cuir sous des cheveux clairs, sinon gris). `sous_menton` (`COIFFES`) raccourcit les poils épars de la mâchoire.

Ordre : lisière et guides d'après les photos regardées, `coupes.py`, `calque.py`, `calque.py reglages`, puis juger sur le rendu de face, de trois quarts des deux côtés, de profil, et au plan d'un but. Une boucle prend environ 75 s de machine, captures comprises.

Point de départ :

| | Court (rang 10) | Long (rang 15) |
|---|---|---|
| `brins.cheveux` | `pas` 6, `large` 1,3, `jit` 0,04, `lg` (0,85 ; 1,05), `meche` (26 ; 0,45 ; 0,92) | `pas` 7, `large` 1,4, `jit` 0,02, `meche` (34 ; 0,45 ; 0,92), `frise` (0,34 ; 0,07) |
| `brins.cheveux2` | `par` 115, `court` 1,5 | `par` 60, `court` 1,5, `max` 99 : du duvet sous toute la coupe |
| `golfes` | 0,07 ; 0,20 | 0,14 ; 0,20 |
| `PEAUX` | `fond` 1,4 | `fond` 1,4 et `cuir` (0,95 ; 0,96 ; 0,97) |

`budget` tient le plafond en retirant des brins longs et en élargissant ceux qui restent : lire `par` et `large` dans `jNN-poils.json`, pas dans `joueurs.py`. Plus de `cheveux2` ou de barbe fait donc des traits plus épais sur le dessus.

Pièges :
- Un guide du front qui monte tout droit refait la brosse : le coucher de côté ou vers l'arrière dès le deuxième point. Deux guides voisins du front qui s'écartent l'un de l'autre font une touffe au milieu : un seul guide au centre.
- Front qui paraît dégarni : d'abord la ligne trop haute (33 à 34 degrés au milieu pour le rang 15) et les tempes trop en arrière, puis le cuir trop clair sous les racines (`fond`, `cuir`), le duvet en dernier.
- Une encoche dans la ligne du front vient de la part large de `golfes` ou d'un point de `lisiere` en escalier.
- Mèche pliée sur la silhouette : trop peu de segments (`pas`), un guide qui tourne court (`pli`), ou `meche` et `jit` trop forts. Plus de `pas` coûte des triangles, donc des brins.
- `frise` : au moins six segments par tour et un rayon de 0,35 au plus, sinon les brins longs font des zigzags ; ce qu'il reste d'ondulation vient de `onde`.
- Pointes qui s'écartent du cou : guide de derrière l'oreille long de 15, `haut` 3,2, dernier point ramené vers l'avant (azimut 82).
- Des cheveux clairs montrent le cuir entre les mèches : régler `cuir`, un rouge s'y voit tout de suite.
- Poids : les guides et la densité de la barbe d'un rang coiffé sont livrés plus gros (argument `pas` de `guides`, 14 niveaux), sans différence vue au rendu. Le reste se gagne sur la surface de cuir teinté (`lisiere`, `nuque`).
- Ne convient pas aux boucles (section suivante) ni aux cheveux crépus (garder `crepu`). Cheveux attachés ou bandeau : « Attacher, mettre un bandeau ».
- Des pointes vraiment ondulées ne tiennent pas dans le budget : un tour de plus demanderait environ le double de segments (estimé, pas essayé).

### L'implantation du front (T1491 ; rangs 16, 18 et 21)

**Cause du « peigne ».** Près de la ligne, les brins longs n'ont que 16 % de leur longueur, donc passent sous leur `min` : il n'y pousse que des `cheveux2`, un triangle droit chacun, d'une seule épaisseur et d'une seule couleur, dressés jusqu'à 53 degrés, avec des traits peints debout dans le calque et la peau nue entre eux. Les pointes gardaient 70 % de leur hauteur : touffes et cheveux isolés sur la silhouette.

La clé `racines` d'un rang de `coiffures.json` change ce départ. Sans elle, rien ne change, à l'octet près.

| Clé de `racines` | Rôle (défaut) |
|---|---|
| `bande` | largeur, en cm, où la densité monte de rien à pleine ; irrégulière d'elle-même (0,7) |
| `cuir` | fin de la teinte du cuir, en cm ; elle commence 0,3 cm avant la ligne (1,25) |
| `recul` | distance à la ligne où sortent les premiers brins longs ; devant, le duvet seul (0,45) |
| `depart`, `volume` | part de la longueur à la ligne, et distance où longueur, hauteur et angle sont entiers (0,55 ; 1,6) |
| `angle` | angle du départ avec la peau, en degrés, à la ligne puis plus loin (18 ; 50) |
| `colle` | longueur, en cm, où le brin longe la peau avant de monter (0,5) |
| `retombe` | part de la hauteur perdue à la pointe ; 1 : elle se recouche (1) |
| `ras` | longueur du duvet couché, en cm ; un guide peut porter le sien (1,1) |
| `tons` | écart de clarté d'une mèche à l'autre, de 0 à 0,6 (0) |

`oreille` (à côté de `racines`) : centimètres de pavillon couverts par les mèches, écartées du crâne pour passer devant. Il faut des guides « côté » et « sur l'oreille » longs de 6 au moins.

Avec elle, dans `joueurs.py` : `brins.duvet` **remplace** `brins.cheveux2` (même nombre d'appels), `PEAUX` reçoit `poils.duvet` (un peu plus clair que les cheveux ; plus foncé pour un blond à racines brunes), `cuir` et `fond` 1,1.

Départs à recopier (`racines`, puis les guides du front) :

| | Plaqué en arrière, boucles à la nuque (rang 11) | Mi-long en arrière, avec volume (rang 16) | Mèche qui retombe sur le front (rang 21) | Vagues par-dessus l'oreille |
|---|---|---|---|---|
| Essayé | oui | oui | oui | `oreille` au rang 16 ; l'`onde` vient du rang 15 |
| `angle` ; `colle` ; `volume` | 10, 22 ; 0,6 ; 1,2 | 18, 50 ; 0,5 ; 1,8 | 16, 45 ; 0,4 ; 1,6 | 18, 50 ; 0,5 ; 1,8 |
| `retombe` ; `ras` ; `tons` | 1 ; 0,7 ; 0,35 | 1 ; 1,1 ; 0,45 | 1 ; 1 ; 0,45 | 1 ; 1,1 ; 0,45 |
| front : points | (10, 46) (16, 64) (50, 80), et son miroir | (0, 38) (-12, 57) (-44, 72) | (0, 37) (20, 42) (52, 20) | comme le mi-long |
| front : `long` ; `haut` | 9 ; 0,35 | 9 ; 2,6 | 8 ; 2,7 | 9 ; 2,6 |
| côté | 9 ; 0,4 | 6 ; 1,5 | 4,6 ; 1,8 | (60, 18) (78, 13) (108, -8), 6 ; 1,5, `oreille` 1,2, `onde` 1 |

Un volume balayé d'un côté à l'autre (rang 18) : trois guides du front presque parallèles à la ligne, le plus haut du côté d'où part la mèche.

**Boucler la nuque seule** (rang 11) : `frise` vaut pour toute une sorte, donc pour tout le crâne. Son rayon est borné à 9 % de la longueur du poil : la mettre sur `brins.duvet` (`pas` 4), avec `ras` de 6,5 à 7 sur les guides de la nuque et 0,7 ailleurs. Le dessus reste lisse. En plus, `meches.onde` haute (95), `onde` 1 à la nuque et 0,12 ailleurs, `pli` 40 (à 17, `adoucit` redresse l'ondulation), `tombe` -8.

Pièges :
- Ligne du front relevée sur une photo au menton levé : elle part trop haut et trop en arrière sur les tempes. Écrire une `lisiere` lisse et la vérifier sur l'autre photo.
- `cuir` trop fort ou trop étroit (0,96 sur 0,6 cm) : un bonnet peint, au bord net. Trop faible dans le rouge : reflets roux entre les mèches ; les trois valeurs doivent rester voisines.
- `retombe` à 0,5 avec plus de `haut` : des piques sur toute la silhouette. Monter `haut` et `long` ensemble, `retombe` à 1, `hauteur` des `meches` à 0,08.
- Deux guides du front qui s'écartent ouvrent un épi entre eux ; un guide du milieu plus haut que ses voisins fait une crête.
- Le duvet coûte des triangles : `budget` les reprend aux brins longs. `dens` 0,5 à l'arrière et à la nuque en rend au front.

### Cheveux souples et mi-longs (T1498 ; rangs 7, 15 et 20)

- **Départs** : coiffures des rangs 16 et 18 (`long`, `racines`, `duvet`). Court sur les côtés, volume dessus : rang 20. Masse ébouriffée qui passe sur le haut de l'oreille : rang 7. Mi-long rejeté en arrière : rang 15.
- **Ligne du front** : les brins naissent environ 0,45 cm derrière la lisière tracée. Rentrer les racines des guides de 3 à 4° depuis `visages.json`, sinon une bande nue ou sombre reste au bord.
- **Ondes** : `frise` = (rayon en cm, tours par cm), et le rayon est borné à 0,5 cm à l'écriture : rester sous 0,40. Il faut au moins 6 segments (`pas`) par tour, sinon l'onde se casse en angles. Une mèche partage le rayon et la phase de son chef : petite et très serrée (`meche` 26, 0,75, 1) elle fait une vague, lâche (34, 0,45, 0,92) du crépu.
- **Le budget décide** : plus de `pas`, c'est moins de brins. Au rang 15, `pas` 13 creuse de belles ondes mais laisse voir le fond à travers la chevelure ; `pas` 9 et rayon 0,42 font des angles ; `pas` 8 et brins épais (0,0030 à 0,0062) gardent la masse, avec des pointes presque droites. Masse et vraies vagues n'ont pas tenu ensemble sous 160 000 triangles.
- **Raccourcir le dessus** d'une chevelure longue (7 cm au lieu de 12) ouvre une tache sombre au milieu du front.
- **Mèches trop serrées sur des cheveux de 6 à 8 cm** : piques sur les côtés. Rang 7 : `meche` (24, 0,4, 0,88).
- **Genre `long`** : il faut une entrée `barbe`, même presque nulle (0,06), sinon `p` s'arrête.
- **Narine percée, suite** : elle peut venir de la pose et non du contour. Forcer `penche` à -0,10 avec `tenue` 0,1, abaisser le haut des narines ; au rang 20, `saillie` 2,45 rouvrait le trou et 2,6 le ferme.

### Coiffer des boucles (T1467, T1496 ; rangs 1, 2 et 8)

La clé `boucles` dans l'entrée du rang remplace `meches`, `pli`, `mou`, `duvet`. Une boucle est un paquet de 5 à 10 brins qui partagent le rayon, les tours et la phase de leur chef (`meche` et `frise` de la page et du jeu, inchangés). Le guide n'apporte que la place : il file vers le bout, s'y attarde, et l'anneau se forme là. Format livré, `pousse` et shaders inchangés ; une sorte `duvet` (ses guides, sa densité, sa couleur) remplace `cheveux2`, donc autant d'appels de dessin.

| Réglage | Rôle |
|---|---|
| guide : `boucle` | part de boucles à cet endroit ; 0 sur les côtés en dégradé, la patte et la nuque |
| guide : `long` | longueur du brin (cm), donc taille et tours de la boucle |
| guide : `haut`, `avance` | place du bout : cm au-dessus du crâne, cm le long du peigne. `long` bien plus grand que cette distance : anneau ; proche : mèche en vague. `avance` forte au front : les boucles y tombent |
| guide : `ras` | longueur des poils courts sous les boucles et dans le dégradé |
| `boucles.semis` | (écart, rayon) en cm des taches de racines : chaque boucle part d'un point et reste creuse |
| `boucles.retrait`, `fondu` | bande de poils courts devant les boucles |
| `boucles.net` | part de boucle en dessous de laquelle il n'y en a pas |
| `boucles.dresse`, `ecart`, `ombre` | départ du brin vers le haut, hauteur minimale au-dessus de la peau, part de la hauteur qui fait l'ombre du cuir |
| `nuque`, `fondu_nuque` | dégradé des côtés : 3 à 4 cm |
| `brins.cheveux` | `frise` (rayon en cm, tours par cm), `meche` (brins par chef, 1, 1,07), `par` (élevé : les taches ne couvrent qu'un quart du cuir), `pas` 10 |
| `brins.duvet` | obligatoire, même vide ; `par` 80 à 100, `large` 2 |
| `PEAUX`, `poils.cheveux` | pointes décolorées : `teinte` sombre, `pointe` claire, `racine` 0,12 ; `poils.duvet` garde la couleur d'origine |

Ordre : `lisiere`, `nuque` et part `boucle` ; puis place des bouts ; puis `frise` ; puis `semis`, `par` et `meche` ; la couleur en dernier. Partir du rang 8 (boucles courtes dressées) ou du rang 1 (boucles qui tombent) et juger aussi à 1,45 m, la distance d'un visage de but.

Pièges :
- Rayon livré : au plus 9 % de la longueur du brin. Un rayon de 0,4 demande `long` 4,5.
- Tours du brin : `long` fois le second nombre de `frise`, entre 1 et 1,7. Moins de 10 segments (`pas`) : des polygones.
- Sans `semis`, les brins d'une boucle partent de trop loin les uns des autres : l'anneau se remplit et se lit comme une touffe. Serrer davantage ne suffit pas : `meche` au-delà de 1,1 fait des piques sur la silhouette.
- Trop de boucles blondes se confondent : il faut voir le sombre entre elles (`semis` plus large, `ras` plus long, `racine` basse) ; `ras` au-delà d'environ 2 cm sort en brins droits sur la silhouette.
- Étoiles de brins sur la peau : `boucle` petite mais non nulle dans le dégradé. `boucles` ignore la ligne `nuque` : mettre 0 sur les guides qui la touchent.
- `budget` compte mal les taches et retire un peu trop de brins : de 132 000 à 145 000 triangles livrés pour 160 000 permis.

Appris sur trois têtes (T1496) :

- Trou de cuir au milieu des boucles : deux guides voisins dont les `avance` diffèrent trop ; les rapprocher (front 2,4, dessus 2,0).
- Boucles isolées au-dessus de l'oreille : remonter les guides des côtés et en ajouter un rang sans boucle (`boucle` 0, `long` 1,2) sur la ligne `nuque`.
- Poils raides qui dépassent : `ras` à 1,2 sur le dessus, pas 2,1.
- Barbe trop dense : elle mange les 160 000 triangles et éclaircit les boucles ; `pas=1` sur les brins de barbe et de sourcils d'abord, la densité ensuite.
- Cuir brun entre des boucles noires : `cuir` près de 1 l'assombrit, `fond` 1,5 le fond dans les cheveux.

### Attacher, mettre un bandeau (T1469 ; rangs 0 et 6)

`attaches.py`, lu par `coiffure.py`, `coupes.py` et `calque.py` ; trois clés de plus dans l'entrée du rang. Format livré, page, jeu, `pousse` et shaders inchangés, pas un appel de dessin de plus :

- **Chignon et cheveux fous** : sorte `cheveux2` livrée en brins explicites (`cheveux2F`, `W`, `P`, `N`, `G`), chemin qui servait déjà aux têtes `a` et `b` ; elle prend la couleur de `cheveux`.
- **Élastique et bandeau** : brins larges rangés avec les `cils`, dont la couleur devient presque noire. `poils.cils.gros` passe à 5 et le rayon des vrais cils est divisé d'autant ; `cilsP` est livré en `i2`. Le clignement ne les bouge pas (nul loin des yeux). Ils ont donc forcément la teinte sombre des cils : un bandeau clair demanderait autre chose.

| Clé | Rôle |
|---|---|
| `raie` | `x` (cm) : chaque brin n'écoute que les guides de son côté ; `large`, `creux` : trait de peau ; `fin` : jusqu'où il va vers l'arrière (z) |
| `attache` | `point` [azimut, hauteur] du nœud, `haut` au-dessus du crâne, `rayon` du nœud, `prise` (loin, près, en cm) : où le brin quitte le guide pour filer au nœud, où il s'arrête |
| `attache.chignon` | `brins`, `tour` et `gros` (rayons du tore), `plat`, `torons`, `pointes` qui dépassent et leur `long` |
| `attache.folles` | `brins`, `long` : petits cheveux à la lisière |
| `bandeau` | `ligne` [abs(azimut), hauteur], `haut` [abs(azimut), cm au-dessus du crâne], `large`, `pli`, `epais` ; `tenu` [abs(azimut), 0 à 1] : 1 où il passe par-dessus les cheveux et les écrase, 0 où ils tombent devant lui. L'ombre sur le front vient avec |
| `barbe` | contours de la barbe, même format que `visages.json`, pour un rang qui n'y a pas encore de visage : le contour de `visages.json` l'emporte dès qu'il existe |

Pièges :
- `cuir` est la part d'ombre, pas une teinte : 1 = noir, 0 = peau. Des cheveux bruns épais veulent 0,96 à 0,98 avec `fond` 1,9 ; le baisser pour assombrir fait l'inverse.
- Cheveux épais qui paraissent rares : lire `par` dans `jNN-poils.json`. Une barbe à deux pas et des sourcils trop denses (second nombre de `dense`) mangent le plafond ; il reste 11 brins longs par cm² au rang 6, 20 au rang 0. Au rang 6, c'est le cuir sombre qui fait la masse.
- Joints de tissu alignés d'un rang à l'autre : le ruban se raye de tirets. Ils sont décalés comme des briques.
- Mèches isolées dessinées sur le front : essayées au rang 6, elles se lisaient comme des griffures ; retirées.

## Une tête de bout en bout : `tete.sh` (T1466)

`tete.sh <rang> <étapes>` enchaîne les lettres dans l'ordre donné, pour n'importe quel rang ; il s'arrête à la première erreur et ajoute la durée de chaque étape au fichier `temps`.

| Lettre | Étape | Durée mesurée |
|---|---|---|
| `a` `m` `e` `t` | `ajuste`, porte à ±3 % (liste ce qui sort), `ecrit`, `trace` | 64 à 108, 2, 1 et 8 s |
| `f` `c` `p` `k` | `forme.py`, `cuit.py`, `coupes.py`, `calque.py` et `joueurs.json` | 11, 14, 35 et 37 s (moyennes, attente du verrou comprise) |
| `v` | face, trois quarts et profil à 1,45 m (la fin du plan du buteur), son début à 1,90 m, et la pose de chaque photo : `planche-<rang>.jpg` | 12 s |
| `w` | photo et rendu, même échelle, yeux alignés : `paire-<rang>.jpg`, à garder pour soi | 1 s |
| `z` | poids gzip des fichiers de la tête ; échoue au-dessus de 600 Ko | 0 s |
| `l` | copie dans `livre/`, pour `jeu/ranger.py` | 0 s |

Variables : `TRAVAIL` (dossier de travail), `PHOTOS` (une image par vue, recadrée à la main), `ICT`, `MPFB_DATA`, `RESSEMBLE_OUTIL`, `PYTHON`, `NAVIGATEUR` ; facultatives : `VERROU` (fichier pris le temps de `f`, `c`, `p`, `k`, quand une autre cuisson tourne), `CAMERA_BUT` (cm, champ). Le dossier de travail contient déjà les fichiers communs (`a-*`, `b-*`, `m-*`, `formes.npz`, `etalon.npz`, `page/d/l` avec les cartes partagées).

Marche à suivre pour un nouveau rang :

1. `vues.py grille <rang> <sortie> 1000 <vue>:<x>,<y>,<demi>[:<gamma>]` agrandit un coin de photo avec sa grille en pixels : y lire le contour, les paupières, les lèvres, le nez, la ligne des cheveux, les sourcils, et les écrire dans `sujet-<rang>.json`. Relancer : les relevés se dessinent sur la photo.
2. `tete.sh <rang> aefm`, avant d'écrire la ligne `REGARD` du rang (elle resserre les paupières : 13 à 24 % d'ouverture en moins sur ces trois têtes, à juger à l'œil), corriger les relevés qui sortent de la porte ; deux photos d'un même joueur se contredisent parfois de 5 % (expression, focale) : garder le portrait de face.
3. Lignes `COIFFES`, `PEAUX`, `REGARD` du rang dans `joueurs.py`, et son entrée dans `coiffures.json` s'il a des cheveux : partir de celles d'un rang de même type (long : 10 ou 16 ; court relevé : 21 ; mi-long porté sur le côté : 18 ; ras : 3 ou 9).
4. `tete.sh <rang> tfcpkvwz`, regarder `paire-<rang>.jpg` puis `planche-<rang>.jpg`, régler, recommencer. Après un changement : sujet `aetfcpkvwz`, `REGARD` ou `retouches` `etfcpkvwz`, coiffure `pkvwz`, teinte `kvwz`.

Pièges de ces trois têtes : une vue à 60 cm déforme le visage (grand nez, yeux écarquillés), le jeu ne descend jamais sous 1,45 m ; un changement de `REGARD` sans `f` ne se voit pas ; les trop nombreux poils courts (`cheveux2`, `barbe`) mangent le plafond de 160 000 triangles et `budget` éclaircit alors les longs (`brins.cheveux.par` du `-poils.json` livré : rester au-dessus de 20) ; sans points qui reviennent derrière l'oreille, `lisiere` laisse les pattes descendre à la mâchoire .

### Le nez et les lèvres (T1468, T1496 ; rangs 1, 2, 3, 8, 16, 18 et 21)

`ajuste` pose les repères et des bosses de 8 mm : il place le nez mais ne le dessine pas. `nez.py` prend la suite, dans `ecrit` : chaque trait relevé sur la photo tire les sommets de la maille qui lui répondent, et le reste suit par la surface la plus lisse qui passe par ces ancres. Elles vont dans `visages.json` (clé `nez`, environ 250 sommets par tête) ; `forme.py` refait le même déplacement. Un rang sans cette clé garde sa forme au bit près.

Ce que l'ajustement tient : centre et largeur du bout, bord de chaque narine, bas du bout, pied et largeur des ailes, plans de l'arête, arc et épaisseur de la lèvre haute, ligne entre les lèvres, bord de la lèvre basse. Il ne tient pas l'avancée du bout sur une seule photo de face : elle vient du réglage `saillie`.

Relever, sur un gros plan de `vues.py grille` (le côté gauche de l'image d'abord), dans la clé `nez` d'une vue de `sujet-<rang>.json` ; le format exact est en tête de `nez.py` :

1. `bout` : centre du reflet du bout. `boule` : où le bout se détache des ailes, à cette hauteur.
2. `narines` : 8 à 11 points autour de chaque ouverture, `null` si elle est cachée. C'est le relevé qui compte le plus.
3. `bas` (bas du bout), `sous` (où la cloison rejoint la lèvre), `ailes` (point le plus large), `aile_bas` (pied de chaque aile).
4. `arete` : bords de la bande claire, à deux hauteurs.
5. `haut`, `fente`, `bas_levre` : d'un coin à l'autre, 9 à 13 points, avec les deux sommets de l'arc et leur creux.
6. À la racine, clé `nez` : `saillie` 2,45 à 2,8 cm, `creux` et `plan` 0,08 à 0,13, `lippe` 0,02 à 0,05, `jour` si les lèvres sont entrouvertes.

`mesures.py` (étape `m`) plante si une vue secondaire n'a pas `sous_nez` et `aile_bord`, et `tete.sh` s'arrête là : la lancer à part, sur un sujet réduit à la vue principale.

Puis `tete.sh <rang> etfcpkvw` (`ajuste` n'est pas à refaire) et `m`, qui dit si la lèvre haute sort de la porte.

Pièges : le nez se relève sur **une seule** vue, la plus nette ; deux vues dont les poses ne s'accordent pas déchirent la maille. Les lèvres peuvent venir d'une autre (rang 3 : lèvres de face, nez de trois quarts). Un contour de narine trop haut fait percer l'intérieur du nez au-dessus de l'aile : trou noir de trois quarts, abaisser le haut du contour. Sur un nez étroit cela ne suffisait pas : depuis T1496, `cloison` rentre tout seul ce qui sort de l'aile (rang 2 : 3,9 mm avant, 0,3 mm après). Un relevé d'`ailes` pris sur une photo de côté plie l'aile. Vider les `retouches` du nez écrites avant cette étape. Une `humeur` de sourcils copiée de la photo fait froncer la tête au stade : la réduire (rang 18).

### Cheveux ras et peaux foncées (T1492 ; rangs 3, 4, 13, 14 et 19)

- **Premier passage d'un rang neuf** : `aef` puis `tfcpkvwz` ; `t` lit la forme déjà écrite. Quand la forme change beaucoup, `eftfcpkvwz` : avec `etfc`, les sourcils et la ligne des cheveux sont projetés sur l'ancienne forme. `m` s'arrête si une vue n'a ni `machoire` ni `sous_nez` : s'en passer.
- **Coupe** : genre `crepu`, `peau` 0,60 et dégradé 2 à 2,9 : bord net fait de petits poils, fondu sur les tempes et la nuque. Dessus 0,4 cm (ras), 1 à 1,7 (court), 3 (afro court). `frise` de faible rayon et de pas serré (0,15 ; 2,3), sinon des piques.
- **Ligne des cheveux** : un contour complet, d'une oreille à l'autre ; avec `miroir`, un contour mal fermé couvre le front.
- **Crâne** : contours `crane` relevés sur la silhouette, et `poils` (épaisseur des cheveux en cm : côté, dessus, barbe), sans quoi la tête sort 6 à 8 % trop large.
- **Peau foncée** : `clarte` ne descend pas sous 0,30, c'est `sombre` qui fonce (0,38 à 0,70) ; nuance rouge 1,15 à 1,27, bleu 0,66 à 0,80. `huile` multiplie la rugosité : plus bas, plus luisant ; 1,15 pour des reflets larges. Plus foncée, la peau partagée montre ses poils peints en blanc : `uni` vers 0,75 les éteint, mais pèse 25 à 40 Ko (rang 3 : 581,8 Ko sans, 615,0 avec).
- **Narine percée** : garder une vingtaine de pixels de la photo agrandie entre le contour de la narine et le bord de l'aile, et en abaisser le haut.
- **Tête levée** : l'inclinaison et la longueur du visage se compensent. `penche` (radians, négatif menton levé) et `tenue` (écart-type du logarithme de la distance, 0,35 par défaut) tiennent la pose d'une vue ; `relectures` (4 par défaut) limite les corrections du détecteur quand une vue diverge. Trop d'inclinaison fait tomber le bout du nez ; trop peu raccourcit le visage et fait tomber les coins de la bouche ; ce qui en reste se corrige par `humeur` (`mouthSmile_L`, `mouthSmile_R`, `mouthShrugLower` à 0).
- **Peau mate** : sous `clarte` 0,55 la tête change de peau partagée (`m` pour `a`) et fonce d'un coup ; une peau hâlée reste à 0,57 ou plus et se règle par `nuance` (rang 17 : 1,41 et 0,72).
- **Relevé pour `m`** : `mesures.py` veut un seul contour `machoire` et les points `sous_nez`, `narine`, `aile_bas`, `aile_bord` sur chaque vue mesurée ; un contour en `machoire_g` et `machoire_d` le fait échouer (rangs 11, 12 et 17).
- **`ajuste` une tête à la fois** par dossier de travail : le détecteur écrit dans `tour/`, deux ajustements ensemble se cassent.

### Photo de biais ou menton levé, afro sur peau claire (T1497 ; rangs 4, 5 et 9)

- **Un seul côté bien visible** : ne relever que celui-là (`narines=[contour, None]`, `ailes=[point, None]`), avec `symetrie` (0 à 1) dans la clé `nez` à la racine : chaque ancre et sa jumelle se rejoignent à mi-chemin. La faire précéder d'une retouche `miroir` ; les retouches `miroir` passent avant les autres, qui exigent toutes `fois`.
- **Aucune photo de face bouche fermée** : ne pas relever les lèvres. Menton levé, la hauteur s'échange avec la profondeur : coins qui tombent, lèvres pincées, air boudeur. Clé `bouche` : `y` et `demi` (cm), puis `haut`, `fente`, `bas`, du milieu (0) au coin (1), en écart à `y`. Symétrique et fermée par construction. Ordre de grandeur pour des lèvres pleines : 1,15 au-dessus, 1,5 au-dessous, demi-largeur 2,6.
- **Joues creuses, pommettes, menton** : petites retouches de chaque côté (2 à 6 mm) ; elles ôtent l'air d'adolescent mieux que l'âge de la peau.
- **Vue qui diverge** (lacet absurde, tête trop large) : `tenue` 0,03 à 0,05, sans `iris` ni contour `crane` sur cette vue, `poids` 1,5.
- **Ligne des cheveux et bouc nets** : contour symétrique écrit en degrés (`pts` vide, points dans `bas`) plutôt que relevé sur une photo de biais.
- **Afro de 3 cm sur peau claire** : le cuir se voit entre les poils ; `fond` 1,4 et `cuir` (0,97, 0,975, 0,98) l'assombrissent.
- **Poids** : rang 9, calque du visage 283,6 Ko avec `uni` (0,3, 0,6), `age` 0,05 et `racines` 0,4, 269,5 Ko avec `uni` 0,9, `age` 0 et `racines` 0,25. Sur une peau foncée, un `uni` fort allège donc, à l'inverse du rang 3.
- **Un seul ajustement à la fois** : deux `a` en même temps s'écrasent dans `tour/`.

## Un visage d'après photos (T1452)

Rangs 9 et 10. Les photos servent à l'œil et aux mesures : **aucun pixel, aucune couleur, aucune texture de photo** n'entre dans une tête. Photos, repères relevés et fichiers `sujet-<rang>.json` restent hors du dépôt ; seul `visages.json` y est (poids de formes, bosses, contours en degrés). Ni nom de joueur, ni photo ici. Accord du propriétaire : `docs/personnes-autorisees.md`.

`ressemble.py` (en-tête : format de `sujet-<rang>.json`) ; `PHOTOS` = dossier des photos, `RESSEMBLE_OUTIL` = Python à part qui a le détecteur de repères (`reperes.py`, PyPI ; son modèle reste hors du dépôt).

1. `etalon`, une fois : 30 argiles à pose connue disent où le détecteur pose chaque repère sur la maille.
2. Écrire `sujet-<rang>.json` : deux ou trois vues, bas du menton et oreilles relevés à la main (le détecteur place mal un menton barbu).
3. `ajuste <rang>` : toutes les vues ensemble, 100 identités et des bosses de 8 et 14 mm, chaque vue gardant sa pose, son champ et son expression. Le détecteur relit l'argile rendue dans la même pose et la cible est corrigée de son biais, quatre fois. Regarder `argile-<rang>.jpg` avant toute la suite.
4. `ecrit <rang>`, `forme.py jNN <vue>`, `trace <rang>` (contours des cheveux, de la barbe et des sourcils dessinés sur la photo, rendus en azimut et hauteur), puis `cuit.py`, `coupes.py`, `calque.py` comme pour les autres.

Réglages nés ici, **tous par joueur** et sans effet quand ils manquent :

| Où | Réglage |
|---|---|
| `PEAUX`, peau | `uni` (éteint taches et poils peints de la peau partagée ; deux valeurs : visage, tour des yeux), `sombre` (facteur de clarté sous le plancher de `clarte`), `modele` (liste de taches `(x, y, rayon x, rayon y, (r, v, b))` en % de la carte du visage, posées des deux côtés avec un bord irrégulier : reflets, creux, rougeurs), `marge` (place du calque pour éclaircir), `ombre`, `ombre_sourcil` et `fond` (teinte et force de l'ombre sous les poils), `paupieres` (racines des cils), `levres` |
| `PEAUX`, page | `ecart` (ouvre chaque iris vers la tempe : 0 louche), `blanc` (clarté du blanc de l'œil), `creux` (1 : l'ombre des orbites et sous le nez prend la teinte de la peau) ; écrits dans `joueurs.json`, lus par `page/leger.js` |
| `COIFFES` | peignes `releve` et `vague` (masse souple, avec `raie`, `mou`), `remous` (mèches de sens et de longueurs inégaux ; au-delà de 0,3 les brins font des zigzags), `net` (bord du front), `nuque` (bord droit et peau nue derrière l'oreille), `cils` (haut, bas), `poil_sourcil` et `barbe_leve` (poils couchés), `peau`, `dense`, `brins.<sorte>` ; `lisiere` (irrégularité du front), `frange` (mèches qui retombent : x, largeur, longueur en cm), `derriere` (bornes du vide derrière l'oreille), `oreille_nue` |
| `sujet-<rang>.json` | points relevés à l'œil, plus forts que le détecteur : `points` (repère de la maille, x ou y, poids), `silhouette` (contour dense, dehors à main gauche), `iris`, `narine`, `aile_bas`, `aile_bord`, `sous_nez`, `machoire`, `reperes` ; `retouches` (centre, rayons, fois, glisse ; `miroir` rend une zone symétrique, à mettre en tête de liste) |

Lumière de comparaison : `studio: 1` dans une vue de la maquette (`rend`), face douce, deux contre-jours, fond gris ; `joueurs.json` et les cartes n'en savent rien.

- **Pièges** : les repères des sourcils creusent l'arcade (poids 0,12, les sourcils sont dessinés) ; la bouche d'une photo ne passe jamais dans la tête neutre (expressions de bouche retirées, lèvres refermées par `ferme`), d'où des lèvres à reprendre dans `retouches` ; une photo d'action au téléobjectif demande `dist` 1200, un portrait 350.
- Comparer à la même distance et au même champ que la photo : `rend({angle, d, fov, soleil})`. De près, la tête paraît loucher et le nez grossir.
- De face seulement, le profil n'est pas mesuré : il vient du modèle.
- **Une médiane de repères ne dit pas la ressemblance** : elle tient à 1 % sur une tête qu'on ne reconnaît pas. Regarder dans l'ordre le regard, les sourcils, le nez, la bouche, à la même échelle et yeux alignés, et trois hauteurs : cheveux-sourcils, sourcils-base du nez, base du nez-menton.
- **Orbites vert sombre** : ni l'occultation cuite ni les cils, mais la lumière renvoyée par la pelouse, seule à entrer sous l'arcade. `creux` la ramène à la teinte de la peau, à clarté égale.

### La silhouette d'abord (T1456, rang 9)

Repères du détecteur et retouches à l'œil plafonnent : la tête mesure juste et ne ressemble pas. Ordre à suivre, sans sauter d'étape :

1. **Relever le contour à la main** sur chaque vue (joue, mâchoire, menton, oreilles, crâne), plus paupières, lèvres, ailes et base du nez : clés `contour`, `points`, `bords`, `main`, `poils` de `sujet-<rang>.json`. `ajuste` y amène le bord apparent de la maille, toutes vues ensemble ; `retenue` tient les identités et les bosses et lisse, sans quoi une joue fait une marche. `retouches` reste vide.
2. **Porte** : `mesures.py <rang> [autre.npz …] jNN-forme.npz`, photo et maille dans la même pose et le même champ. Viser ±3 % avant toute peau. Ne jamais la quitter pour un réglage à l'œil.
3. **Classement** : `classe.py <rang> <portraits> <rendus…>`, le rendu parmi les portraits des joueurs. Peu sévère : la passe 3, qu'on ne reconnaissait pas, y sortait déjà première. Lire la distance, pas seulement le rang.
4. **Peau au niveau validé** : ni `uni`, ni `modele`, ni `fond`, qui lissent ; seulement teinte, reflets, coupe, barbe, sourcils.

- La porte lit la maille, pas l'image : ombre, cils et blanc de l'œil changent l'ouverture qu'on voit. Relire aussi le rendu fini avec le détecteur, et dire quand les deux se contredisent.
- `recul` (`sujet`, cm) recule le globe qui perce la paupière basse en dents de scie. Le bord sombre de l'iris se peint (`REGARD`, ci-dessous).
- Lisière des cheveux : la relever sur le front de face, sur les tempes de trois quarts ; un relevé de face projeté sur le flanc y fait un lobe.

### Le regard (T1459, rang 9 ; T1460, rang 10)

Table `REGARD` de `joueurs.py`, lue par `regard.py`. Un rang absent garde ses paupières et le blanc commun. Tout est dans la maille, le calque et une carte `<nom>-blanc.ktx2` propre à la tête : le jeu et la page d'essai montrent la même chose.

- **Paupières** : `couvre` (degrés, la haute descend sur l'iris), `monte` (la basse remonte), `pli` (degrés au-dessus des cils), `fond` (saillie, cm), `etire` et `leve` (coin externe, cm) ; `trait` et `lumiere` peignent le pli et le bombé.
- **Œil** : `blanc` (teinte), `limbe` (rayon sombre de l'iris, cm), `ombre` et `coins` (ombre de la paupière et des coins). Cette ombre est calculée, pas cuite : l'occultation cuite par sommet faisait les dents de scie contre la paupière basse.
- **Autre joueur** : 1. caler la silhouette (ci-dessus) ; 2. copier la ligne du rang 9 et relire sur l'image finie ouverture / largeur, iris caché en haut, iris / largeur, à la main sur un gros plan gradué, yeux alignés ; 3. régler `couvre` (ouverture), puis `pli`, puis `etire`, et finir par `blanc` et `limbe` ; 4. sourcils dans `sujet-<rang>.json`, `forme.py`, `cuit.py`, `calque.py`, captures.
- **Pièges** : le détecteur se trompe de 15 à 70 % sur l'iris caché de face, lire à la main ; un sourcil dont le coin bas atteint le creux sous l'arcade pend vers le nez ; le pli reste trop bas près du nez, où la maille a peu de rangs ; `trait` au-dessus de 0,7 environ rend une teinte négative (avertissement NaN).
- **Arcade déjà creuse** (rang 10) : `naturel=1` garde le creux et le pli de la forme ajustée, seul le bord de la paupière descend. Sans lui, `pli` et `bombe` gonflent l'orbite et cassent le sourcil.
- **Poids** : `carte=128` réduit la carte du blanc (26 → 8 Ko), `racines` (`PEAUX`) réduit les racines peintes sous une barbe et des cheveux denses, où elles ne se voient pas.
- **Autres clés de T1460** : `penche` (`COIFFES`, coiffure `releve`) incline la masse de côté ; `oreilles` (`PEAUX`) teinte le pavillon seul. Peigner en éventail depuis la racine donne une calotte de champignon : essayé, retiré.

- **Ressemblance : juger le rendu, pas l'argile** : ajustée sur la photo, l'argile arrive toujours première parmi les 22 portraits ; seul le rang de la tête finie, en poils et au repos, renseigne. Après `ajuste`, refaire `ecrit` et `forme.py` avant toute mesure, sinon elle porte sur la forme précédente.

### Essai : la forme lue dans les ombres (T1458), non retenu

`ressemble.py ombrage <rang>`, après `ajuste` : clarté de la peau = teinte par zone × lumière inconnue × ciel vu par chaque point ; l'écart à la photo entre dans la même somme que les repères et la silhouette (`ombrage.py`). 71 s pour deux vues. Il écrit `fit-<rang>-ombres.npz` et `ombrage-<rang>.jpg` (photo, argile des repères, argile des ombres) ; **`ecrit` ne lit pas ce résultat**.

- **Pourquoi non retenu** : sur quatre têtes connues, gardées hors des réglages, l'erreur sur l'arête, les orbites et les joues baisse de 22 % (il en fallait 33). L'arête gagne 37 %, les orbites 22 %, les joues 7 %. Une tête sur quatre ne gagne rien, et rien ne le signale.
- **Ce n'est pas la recherche** : partie de la forme vraie, elle finit aussi loin. Relâcher la régularisation ne gagne presque rien, puis aggrave. Une forme fausse explique déjà la clarté de la peau à 3 ou 4 % près.
- **Ne pas y revenir sans une information nouvelle** : un vrai profil, ou plusieurs photos sous des lumières différentes (non essayé).
