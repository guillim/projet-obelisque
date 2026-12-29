# Devantures en haute définition (T736, T737, T741, T744, T758)

Demande du propriétaire, 28 déc. : « autoriser chaque devanture de magasin / rez-de-chaussée à se charger en haute définition indépendamment si le joueur s'en approche », pour contourner le plafond par quartier (19 lieux sur 35 à 95 % ou plus d'au moins un plafond). Essai accepté le 28 déc. sur trois boutiques, avec photos avant et après.

## Décisions de l'essai
- **Où** : lieu `havre`, trottoir s, trois devantures qui se suivent : Théma (`helmia`, 18,2 à 30,9), Edenne (`marceau`, 31,2 à 40), Paulo (`paulino`, 42 à 50,4).
- **Quand** : téléchargée et bâtie à 30 m : à pied à toute allure (T744), dans ou sur un véhicule à moins de 15 km/h (4,2 m/s) ; montrée à 12 m ; retirée au-delà de 15 m. La vitesse décide seulement de lancer le chargement, jamais de retirer une devanture montrée. Mémoire rendue au-delà de 45 m ou quand le lieu se ferme.
- **Remplacer, pas ajouter** : la part de la devanture simple qu'elle couvre quitte le dessin (`coupes` d'`annexes.ts`). Même contour, mêmes teintes, même lumière : l'échange ne doit pas se voir.
- **Bornes** : trois montrées au plus ; par devanture montée 6 000 triangles, 2 appels (3 quand son dedans est à un métier), 4 Mio de textures, 400 000 octets par paquet ; aucun programme de rendu nouveau.
- **Sans elle** (absente, réseau lent, échec) : la devanture simple reste, rien ne bloque.

## Contrat entre le moteur (T736) et les paquets (T737)
- Paquet : `client/public/zones/havre-pres-<cle>-v<n>.txt`, même format qu'une annexe (T600) : ni modèle ni copie.
- Fiche du lieu : `paquet.pres` ; catalogue généré : `pres: [{ cle, version, x, y, nx, ny, demi, octetsMax? }]` (milieu du bas de la devanture et normale vers la rue, repère du jeu en mètres ; `demi` : demi-longueur). Distance mesurée au segment, pas au milieu.
- Paquet du lieu : bouts retirés sous la clé `pres/<cle>` dans `coupes`.

Précisions du contrat, posées par le moteur :
- `cle` : lettres minuscules et chiffres seulement. Le champ `nom` écrit dans le paquet est `havre-pres-<cle>`, sa `version` celle de la fiche.
- `octetsMax` peut abaisser le plafond d'une devanture, jamais le relever. D'autres champs (la recette du constructeur) peuvent suivre dans `paquet.pres` : ils ne vont pas au catalogue.
- Un matériau ou une texture que le paquet nomme sans le porter est cherché dans le paquet du lieu, puis (matériau) sur la place : une feuille du lieu se réutilise sans être recopiée.
- `coupes` peut porter `pres/<cle>` sur plusieurs maillages du lieu, à côté des clés d'annexes. Sans aucun, la devanture n'est jamais demandée (les deux se dessineraient l'une sur l'autre).

## Moteur (T736)
- **Fichiers** : `shared/zones.ts` (`PresCat`, `PRES` : toutes les distances et bornes, `coupePres`, `paquetPres`), `client/src/zones/pres.ts` (la règle, sans rendu), `client/src/zones/zones.ts` (téléchargement, chantier, échange, mémoire), `tools/lieux/commun/fiches.py` (catalogue, empreintes), `deploy/publication.mjs` (fichiers publiés).
- **Règle**, à chaque image, pour toutes les devantures des lieux montrés : une seule en route à la fois, la plus proche d'abord. À plus de trois, une nouvelle ne prend la place d'une montrée qu'en étant plus proche de plus de 3 m : deux devantures à égale distance ne battent pas.
- **Chargement** : comme une annexe (cache, basse priorité, taille contrôlée avant de décoder, deux essais), abandonné après 20 s de jeu (`PRES.ATTENTE`) pour que la suivante ait son tour. Un paquet hors des bornes est refusé. Après un échec : « Reprises », plus bas.
- **Reprises** (T744 ; `noterEchec`, `noterPage`) : les délais des lieux (`REGLES`). Réseau coupé, serveur en panne (5xx, 408, 429), transfert abîmé ou trop long : nouvel essai après 30 s de jeu, sans avoir à s'éloigner ; 150 s à partir du troisième échec de suite. Fichier absent (404 et autres 4xx) ou contenu refusé : une demande, plus aucune de la partie. L'échec d'un métier est au métier : aucune autre devanture ne le redemande avant son heure, les sans-métier passent. Page passée en arrière-plan pendant le transfert : rien de compté ; au retour au premier plan, ce qui attendait un délai repart tout de suite, une devanture à la fois. Les échecs restent notés quand la devanture est rendue : aller et venir ne redemande rien plus tôt.
- **Téléphone qui peine** (T744 ; `menager`) : après 20 s de finesse au minimum (`PRES.PEINE`), les devantures simples reviennent toutes dans la même image, puis devantures et métiers gardés sont rendus, un par image. 20 s (T749, 10 avant) : entre 26 et 49 images par seconde, constantes ou à ± 5 %, le garde-fou reste jusqu'à 11 s au minimum, le temps de retirer photos, ombre et foule, puis remonte ; 10 s auraient retiré les devantures dans ces creux-là. Un creux peut durer davantage vers 24 images par seconde, ou si alléger relève un peu la cadence : dans une simulation à 5 % de gain et ± 5 % de bruit, 2,3 % des parties à creux finis en ont un d'au moins 20 s. Chaque seconde sans peine en retire une au compte. Permises de nouveau 60 s après le retrait au plus tôt (`TREVE`, doublé à chaque retrait), et après 10 s de suite sans peine (`CALME`). `?zones=1` n'est jamais tenu pour en peine.
- **À pied** (T744 ; `surMesJambes`, `jeu/jambes.ts`) : faux dans une voiture, sur tout engin, aux ballons, sur un manège, dans le traîneau, et projeté ou à terre.
- **Chantier** : dans la tranche de 4 ms des lieux, seulement quand aucun lieu ne se bâtit ; une texture par image, puis deux images à taille nulle. Les maillages suivent ensuite ceux du lieu (cadrage, caméra).
- **Échange** : les maillages proches et les triangles de la devanture simple changent dans le même appel, donc dans la même image.
- **Mémoire** : géométries, matériaux et textures rendus au-delà de 45 m et quand le lieu se ferme ou n'est plus montré ; les matériaux quittent aussi la règle des objets devant la caméra (`desinscrire`, `decor/devant.ts`).
- **Photos avant et après** : `__game.presZones(false)` retire les devantures proches à la même pose sans rien rendre, `presZones(true)` les remet. État de chacune : `__game.zones().zones[k].pres` (`etat` : `repos`, `charge`, `chantier`, `prete`, `echec` ; `montree`, `d` en mètres, `raison` d'un échec, `attente` : secondes avant le prochain essai).
- **Contrôle** : règle `budget-pres` de `node test/lieu.mjs havre` ; essais `t736-devantures-hd.test.mjs`, `t744-reprises-hd`, `t744-paquets-reels` (les vrais paquets dans le vrai moteur), `t744-jambes`. Les budgets du lieu ne comptent pas les devantures proches : jusqu'à 6 maillages, 9 avec des métiers (autant d'appels : vitre d'une face, voir plus bas), et 18 000 triangles de plus que ce qu'ils annoncent.
- **Vitre** : `APPELS` compte les maillages. Un verre tiré de `nappe-eau` (transparent, deux faces) est dessiné en deux fois : une devanture d'un mur et d'une vitre fait alors 3 appels. T737 : `recto: 1` sur le matériau du paquet (`paquet.ts`, `zones.ts`) ne dessine que la face de la rue, sans programme nouveau : 2 appels, 6 pour trois.
- **Mémoire bornée** : 24 Mio en tout (`PRES.MEMOIRE`, T741, plus bas).

## Devantures (T737)
**Ce qu'on voit de plus** : 128 texels par mètre contre 45, lettres d'enseigne en volume, bandeau, cadres, poignées, plinthe et seuil en relief, boutique de 3 m de fond derrière la vitre (rayonnages, comptoir, pains, paires de chaussures, bazar en volume, mur du fond peint, suspensions), reflet léger sur la vitre, affiches et horaires inventés, usure du bas, ombre de contact cuite. La devanture simple montre derrière ses glaces le mur gris de `havre-volumes2`, posé devant sa toile peinte.

**Fichiers** : `tools/lieux/commun/devanture_pres.py` (atelier : atlas, relief, lettres, lumière cuite), `tools/lieux/commun/etalages_pres.py` (marchandises), `tools/lieux/havre/pres.py` (les trois recettes, `RECETTES`), `tools/lieux/commun/pres_paquets.py` (paquets et coupe du lieu). Essais : `t737-devantures-havre.test.mjs`.

**Refaire** : `python3 tools/lieux/lieu.py havre --pres` (paquets proches, puis coupe du paquet du lieu ; même fichier à chaque fois). `--annexes` et la construction entière refont la coupe à leur suite.

**Une autre boutique** : une recette dans `tools/lieux/<nom>/pres.py` ; une ligne de `paquet.pres` (`cle`, `version`, `x`, `y`, `nx`, `ny`, `demi`, `haut` : plafond de la pièce) ; les maillages qui cèdent dans `paquet.pres_coupe` : `entiers` (triangle par triangle), `tailles` (murs coupés aux côtés et au plafond), `fonds` (toile cachée derrière ces murs, sur toute sa hauteur). Le lieu change de version.

**Les bouts et la teinte (B1108)**, à vérifier à chaque adresse :
- **Le retour de chaque bout entre de 3 cm dans la pierre voisine**, du sol au haut du bandeau. La pierre n'est pas partout au même fond : à zéro rue du Havre, rue Vignon et boulevard Malesherbes, à 6 ou 7 cm derrière la façade rue d'Amsterdam (`PIERRE`), où des retours arrêtés à 3 cm laissaient voir le ciel. Le bout des moulures se ferme aussi (`A.face`). Essai : `b1108-retours.test.mjs` lit toutes les adresses de `pres`, une nouvelle y entre seule ; il ne voit ni les moulures ni un jour de moins de 5 cm de haut.
- **Les teintes se règlent sur photo**, HD éteinte puis allumée à la même pose, jamais d'après le RVB de la fiche : l'affichage éclaircit les tons sombres. Comparer sous le même ciel : le lambrequin simple ne bouge pas avec les nuages, la HD si.
- **L'enseigne reprend `LETTRES` de `enseignes_rue.py`** (graisse, espacement) et la hauteur de lettre du simple : sinon le nom change de largeur à l'échange.
- **Dessous de store** : le faire suivre la pente. À plat, il dépasse sous la joue et y ouvre un cran, vu de côté ; les deux Paulo ont ce même dessin (lu dans leurs recettes, pas photographié), non repris.

| | Triangles | Octets | Textures | Appels |
|---|---|---|---|---|
| Théma | 5 842 | 223 948 | 3,88 Mio | 2 |
| Edenne | 4 346 | 166 012 | 3,88 Mio | 2 |
| Paulo (v1, avant T741) | 5 968 | 197 624 | 3,88 Mio | 2 |
| Paulo, bd Malesherbes (T742) | 5 987 | 78 184, plus le métier (131 132) | 3,34 Mio, dont métier 1,95 | 3 |
| Le Roi du Pot-au-Feu, rue Vignon (T750) | 5 984 | 65 492, plus le métier (184 220) | 3,48 Mio, dont métier 1,95 | 3 |
| Land&Donkeys, rue d'Amsterdam (T745) | 5 613 | 86 680, plus le métier (131 132) | 3,34 Mio, dont métier 1,95 | 3 |

`havre` v22 : 2 017 708 octets (v21 : 2 015 724). **Éteintes, 80 triangles de plus qu'avant** (59 867 au pire endroit, 59 787 en v21) : les murs et la toile qui passent d'une boutique à l'autre sont partagés au bord de chaque pièce. L'image éteinte est celle de `origin/main` aux cinq poses : seuls passants, voitures, ombres et personnage diffèrent, comme entre deux photos de `main`.

**Fluidité.** Rendu logiciel, 844 × 390 à x1, éteint puis allumé en alternance dans la même page, 12 ou 13 paires, médiane des rapports :

| Vue | Éteint | Allumé | Rapport |
|---|---|---|---|
| Paulo plein cadre (caméra libre) | 133 ms | 235 ms | **×1,77** (quartiles 1,73 à 1,80) |
| Trois boutiques à 10 m | 200 ms | 219 ms | **×1,11** (1,09 à 1,12) |

- Bien au-delà des 5 % de la règle 3b. Cause lue dans les matériaux, pas isolée par une mesure : derrière la glace, un mur gris sans texture (`vcFlat`) laisse la place à la matière des façades (`t38-vitres`), sur plusieurs couches de marchandises.
- Avant le tri des triangles de la rue vers le fond : ×2,08 et ×1,14 (une passe). Une seule passe aussi après le tri : l'écart entre les deux n'est pas confirmé.
- Le rendu logiciel peint tout au processeur ; la part d'un iPhone n'est pas connue, **rien n'y a été mesuré**.
- Piste suivie par T743 (section suivante) ; elle y donne les rapports remesurés.

**Limites** : à 12 m, contour, bandeau et enseigne ne bougent pas, mais **l'intérieur de la vitrine change d'un coup** (Edenne : rideau sombre, puis rayonnages éclairés) ; pas de store (ces trois devantures n'en ont pas), pas de version de nuit propre, intérieur sans vendeur ni client. Première arrivée devant les trois : 8 à 9 s avant que tout soit montré, en rendu logiciel.

## Intérieur sans éclairage (T743, 29 déc.)
L'atlas du métier porte déjà lampes et ombres ; la matière éclairée du jeu n'y ajoutait que le ciel, sur sept lectures de texture par pixel (compté dans le code, pas mesuré). `zones/pres-lumiere.ts` calcule ce gain une fois, par sommet, à l'arrivée ; la salle se dessine ensuite avec une lecture. Mêmes triangles, même atlas, mêmes paquets. **L'image n'est pas identique** : à la relecture, au plus 15 sur 255 et 1,7 en moyenne sur le gros plan de Land&Donkeys, et jusqu'à 80 sur les tiges en laiton, dont le reflet ne suit plus l'œil (mesures plus bas).

- **Quand** : intérieur partagé d'un métier (son maillage est déjà à part) **et** salle que le soleil n'atteint pas (sa normale tourne le dos au soleil). Aujourd'hui : les deux Paulo et Land&Donkeys.
- **Reste éclairé, image inchangée** : le Roi du Pot-au-Feu (soleil et ombres de nuages passent dans sa salle, cela ne se cuit pas). Théma, Edenne et toute boutique à part (dehors et salle en un seul maillage) l'étaient jusqu'à T767, qui fige leur salle sans les séparer (« Salle figée sans métier »).
- **Aucun programme de plus** : la salle emprunte celui des façades du lointain, lié au chargement (`BASE_DEDANS`, `lointain-plat`). 123 programmes avant et après, devanture montrée (142 et 142 avec le paquet photo) ; 3 appels par devanture avant et après. Conditions du partage : `color` en trois flottants, carte, brouillard, opaque, une face ; en changer une crée un programme à l'arrivée (`t743-paquets-reels.test.mjs`, qui compare aux vraies matières du lointain, montées par `buildLointain`, sans carte graphique : il ne compte pas les programmes).
- **Mémoire** : le masque de l'atlas (quatre canaux, environ 90 ko par métier) reste relu à chaque devanture qui arrive ; `peseMetier` le compte.
- **Ce qui est cuit** : gain du ciel par normale ; reflet du ciel sur le laiton, pour un œil à 3 m de la vitrine et 1,7 m de haut ; voile du ciel sur la matière mate, une seule valeur par boutique (`uVoile`).

Écart avant / après, mêmes poses, zone de l'intérieur, 844 × 390 à x2, rendu logiciel, nuages arrêtés dans les deux pages, sans les paquets photo ni personnes ; moyenne R / V / B sur 255, puis part des pixels au-delà de 8 :

| Boutique | Face, 3 m | 45° | Près, 1,2 m | 11,5 m (passants compris) |
|---|---|---|---|---|
| Paulo, `havre` | 0,41 / 0,27 / 0,41 ; 0,06 % | 0,34 / 0,27 / 0,33 ; 0,34 % | 0,33 / 0,20 / 0,49 ; 0 % | 0,57 / 0,41 / 0,59 |
| Paulo, `malesherbes` | 0,33 / 0,21 / 0,41 ; 0,04 % | 0,31 / 0,29 / 0,42 ; 0,29 % | 0,25 / 0,20 / 0,46 ; 0 % | 0,68 / 0,46 / 0,62 |
| Land&Donkeys | 1,10 / 1,35 / 1,31 ; 0,59 % | 0,98 / 1,13 / 1,14 ; 0,96 % | 1,15 / 1,62 / 1,55 ; 1,89 % | 1,13 / 1,40 / 1,31 |
| Roi du Pot-au-Feu (reste éclairé) | 0 | 0 | 0 | 0,64 / 0,61 / 0,34 |

- Écart maximal, de face à 3 m : 80 (Paulo `havre`), 45 (Paulo `malesherbes`), 62 (Land&Donkeys), sur la tige en laiton des présentoirs, dont le reflet ne suit plus l'œil. Autre reste visible seulement sur l'écart amplifié : les fruits de Land&Donkeys, 10 à 15 au plus de près.
- Avec le paquet photo (Paulo `havre` et Land&Donkeys) : de 0,2 à 1,6 aux trois poses proches, comme sans.
- **Temps d'image, mesuré le 29 déc. avec l'accord du propriétaire** (Paulo `havre`, rendu logiciel, 844 × 390 à x1, sans les paquets photo ni personnes, avant et après en paires alternées, l'autre page gelée ; deux passages de 10 et 7 paires, pages neuves à chaque fois ; médiane en ms) :

| Vue | Avant | Après | Rapport (passage 1, passage 2) |
|---|---|---|---|
| Paulo plein cadre | 122 | 105 | **×0,858, ×0,859** |
| Trois boutiques à 10 m | 116 | 111 | **×0,958, ×0,958** |
| Témoin, devantures éteintes, mêmes vues | 78 ; 99 | 77 ; 99 | ×1,003 à ×1,006 |

- Le surcoût d'une devanture allumée sur la même vue éteinte passe d'environ ×1,57 à ×1,36 plein cadre et de ×1,17 à ×1,13 à 10 m. **Démenti par T767 pour Paulo** : ce ×1,36 est l'ordre de dessin du rendu logiciel ; sans les pixels cachés, ×0,98 à ×1,00 plein cadre et ×1,13 à ×1,14 à 10 m. C'est ce second chiffre, à 10 m, qu'il faut compter avant d'équiper des rues entières. Machine et version du jeu différentes de T737 : comparer les rapports, pas les millisecondes.
- `ab.mjs` ne sait pas aller devant une devanture : la mesure demande une sonde à part (hors dépôt).
- **Pas vérifié** : iPhone, nuit, temps d'image de Land&Donkeys et de Paulo `malesherbes`.

## Où part le temps, et ce qui se gagne sans rien montrer (T767, étape A, 29 déc.)
Diagnostic seul, rien de livré : prototypes jetables dans la page, `havre`, rendu logiciel, 844 × 390 à x1, sans les paquets photo ni personnes, nuages arrêtés, modes alternés dans la même page, médiane des rapports. Deux mesures à chaque fois :

- **logiciel** : l'image telle quelle, où tout ce qui est peint puis recouvert se paie ;
- **tuiles** : une première image remplit la profondeur, seule la seconde est chronométrée, donc chaque pixel opaque visible n'est peint qu'une fois, comme sur une puce de téléphone qui écarte les pixels cachés. C'est une imitation : sommets et processeur y pèsent plus que sur une vraie puce. Aucun iPhone mesuré.

| Surcoût d'une devanture allumée sur la même vue éteinte | plein cadre, 3 m | 10 m | 45° |
|---|---|---|---|
| Paulo, logiciel | ×1,36 à ×1,39 | ×1,14 à ×1,16 | ×1,35 à ×1,37 |
| **Paulo, tuiles** | **×0,98 à ×1,00** | **×1,13 à ×1,14** | **×1,12 à ×1,13** |
| Edenne, logiciel | ×1,29 à ×1,32 | ×1,23 à ×1,24 | ×1,22 à ×1,25 |
| **Edenne, tuiles** | **×1,19 à ×1,21** | **×1,22 à ×1,23** | **×1,19 à ×1,22** |

**Les 36 % de Paulo en plein cadre viennent de l'ordre de dessin du rendu logiciel** (Three.js trie par matière avant la distance : la rue derrière est peinte avant la vitrine). Ils disparaissent dès que les pixels cachés ne sont pas peints. Ce qui reste vrai partout : la salle encore éclairée d'Edenne et Théma, le dehors éclairé vu à 10 m, et ce que la façade cache mais qu'on dessine quand même (45 appels sur 49 et 110 000 triangles sur 117 000, Paulo plein cadre).

| Part de l'image, devanture allumée (tuiles) | Paulo plein | Paulo 10 m | Edenne plein | Edenne 10 m |
|---|---|---|---|---|
| Salle | 16 % | 3 % | 21 % (son éclairage seul) | 4 % (idem) |
| Dehors HD | 11 % (dont éclairage 6 %) | 14 % (dont éclairage 7 %) | voir la ligne suivante | |
| Salle et dehors, un seul maillage | | | 41 % (dont éclairage 28 %) | 25 % (dont éclairage 15 %) |
| Glace | 13 % | 2 % | 11 % | 3 % |
| Objets dont aucun pixel ne reste | 33 % | 16 % | 29 % | 10 % |
| Sommets et processeur (ciseau d'un pixel) | 31 % | 25 % | 27 % | 24 % |

Les parts se recouvrent (un objet caché est aussi des sommets) : elles ne s'additionnent pas. Couches peintes par pixel, tout compris : plein cadre 3,1 (Paulo) et 3,3 (Edenne) allumée, 3,3 et 4,1 éteinte ; 1,9 et 2,0 la devanture dessinée d'abord.

| Piste (rapport sur l'image d'aujourd'hui) | plein, tuiles | 10 m, tuiles | plein, logiciel | écart d'image | téléphone ? |
|---|---|---|---|---|---|
| **1. Salle d'Edenne et Théma figée, dans le même maillage** | **×0,78 à ×0,80** | **×0,96 à ×0,97** | ×0,87 à ×0,90 | moyenne 0,30 au plus ; max 5, sauf 13 sur 0,011 % des pixels (Théma, vue rasante) | oui : moins de calcul par pixel visible |
| **2. Ne plus dessiner ce qui est hors champ ou derrière la façade, par objet entier** | ×0,89 à ×0,91 | ×0,96 | ×0,95 à ×0,96 | **0** sur 6 vues, deux boutiques | oui, moins d'appels et de sommets ; le poids exact n'y est pas mesurable d'ici |
| 2 bis. La même, maillages de rue découpés en cases | ×0,79 à ×0,84 | ×0,87 à ×0,91 | ×0,87 à ×0,91 | 0, sauf 6 pixels à 45° chez Paulo (rectangle de façade trop large) | oui, mais indices renvoyés à la carte quand la vue tourne |
| 3. Devanture dessinée d'abord | ×0,99 à ×1,00 | ×0,99 à ×1,00 | **×0,55 à ×0,69** | 0, sauf 1 et 10 pixels à égalité de profondeur | **non** : gain du rendu logiciel |
| 4. Dehors figé, matières mates seulement | ≈ ×0,98 | ≈ ×0,97 | ≈ ×0,99 | 17 à 19, et 0,9 % des pixels au-delà de 8 de biais | oui, **mais se voit** : le reflet rasant suit l'œil |
| 5. Tout figé, laiton et laque compris | ×0,74 | ×0,86 | ×0,84 | 81 ; 2,4 % des pixels au-delà de 8 | oui, **mais se voit** |
| 6. Glace | rien | rien | rien | | elle couvre 86 % du plein cadre et change 99,6 % de ces pixels : son prix est celui de l'image |
| 7. Dos et dessous des devantures | pas mesuré | | | | presque rien à prendre : 952 à 5 434 triangles par devanture regardent la rue ; 34 et 56 le sol chez Paulo et Théma |

- **Piste 1, comment** : une branche au début de la matière `vitres` rend `atlas × gain + voile` et s'arrête là ; gain et drapeau tiennent dans `aFen` (nul dans toute zone, servi la nuit seulement), calculés à l'arrivée par `lumiereDedans`. **Aucun appel ni maillage de plus** ; aucun programme de plus si la branche entre dans la matière commune (le prototype, lui, en liait). Seuils retenus : sommet à plus de 0,3 m derrière la façade, rugosité d'au moins 0,5, aucun métal ; un triangle ne se fige que si aucun de ses sommets ne sert à un triangle resté éclairé, sinon le raccord se voit (écart de 35 à 75). La branche coûte 0 à 2 % là où rien n'est figé : remesuré à l'étape B sur les façades ordinaires, 1 % environ au pire. Réservée, comme T743, aux salles que le soleil n'atteint pas.
- **Avec la piste 1**, Edenne plein cadre passe sous la vue éteinte (×0,78 contre ×0,84) ; à 10 m il reste ×1,16 à ×1,18 sur l'éteinte.
- **Pistes 1 et 2 bis ensemble** : ×0,63 plein cadre et ×0,83 à ×0,86 à 10 m chez Edenne (tuiles), écart d'image de la piste 1 seule. Pistes 1 et 2 : ×0,70 et ×0,93.
- **À x2** (trois fois plus de temps par image, les pixels y pèsent davantage ; Edenne, tuiles, un seul passage de 3 tours) : piste 1 ×0,73 plein cadre, ×0,96 à 10 m, ×0,90 à 45°, écart max 5 (13 en vue rasante) ; piste 2 ×0,96, ×0,97, ×0,98 ; piste 2 bis ×0,91, ×0,93, ×0,94 ; pistes 1 et 2 ×0,68, ×0,92, ×0,90. La piste 1 y gagne plein cadre, **la piste 2 y perd plus de la moitié de son gain** : c'était surtout le poids des sommets en logiciel.
- **La piste 2 allège la vue éteinte autant que la vue allumée** : elle baisse l'image entière, pas le surcoût de la HD. Le rectangle opaque de la façade doit être prouvé par rue (les 6 pixels) ; `zones/ecran.ts` porte déjà ce genre de règle pour les places.
- **Paquets** : aucune piste retenue ne demande d'en rebâtir un.
- **Pas vérifié** : iPhone, nuit, paquets photo et personnes chargés, Théma en plein cadre, coût du test de visibilité par image, trafic d'indices de la piste 2 bis.

## Salle figée sans métier (T767, étape B, 29 déc.)
La piste 1, livrée. Une devanture sans métier (Edenne, Théma, une boutique à part, toute future boutique seule) garde un seul maillage ; à l'arrivée, `figerDedans` (`zones/pres-lumiere.ts`) calcule la lumière de sa salle par sommet, comme T743, et l'écrit dans `aFen` : gain en `xyz`, drapeau `FIGE` (−9) en `w`. Dans la matière commune (`decor/fenetres-nuit.ts`, `SORTIE_FIGEE`), un pixel figé rend `atlas × gain + voile` et sort avant masque, reflets et lumières. **Rien à régler, aucun paquet refait**, ni maillage, ni appel, ni programme, ni attribut de plus.

- **Ce qui se fige** (`FIGER`, `aFiger`) : à plus de 0,3 m derrière la façade, dos au soleil, sans métal, **rugosité d'au moins 160/255** sur tout le rectangle d'atlas, sans carte répétée, et aucun sommet commun avec un triangle resté éclairé. Edenne 1 806 triangles sur 4 334, Théma 1 302 sur 5 828. Dehors, glace, laiton et salle au soleil restent éclairés. Les boutiques d'un métier (Paulo, Land&Donkeys, Roi) n'y passent pas.
- **Pourquoi 160 et non 128** : les objets satinés pendus de Théma (rugosité 150 environ) montraient 13 sur 255 en vue rasante, un peu plus saturés à l'agrandissement ×4. Ils restent éclairés.
- **Condition, comme T743** : la lumière est celle de l'arrivée ; un monde qui la change ferme les lieux. Le Grand Prix la change sans fermer : pas de devanture HD, avec ou sans métier, dans ses cinq lieux (tenu par `t767-salle-figee.test.mjs`).
- **Limite** : si la lumière changeait devant une devanture déjà montée, sa salle garderait sa clarté de jour ; aucun chemin de jeu connu n'y mène (relecture du 29 déc.).
- **Clarté tenue par les essais** (t767, t743) : chaque sommet mat des vraies salles, à 2 % près, contre un calcul fait à part (`client/test/lumiere-attendue.mjs` ; pire écart mesuré 1,1 %) ; voile entre des bornes calculées de même ; rugosité de 160 ; formule du pixel. Pas tenus : le laiton des vraies salles, l'image rendue.

Écart avant / après, même page, 844 × 390 à x2, nuages arrêtés, moyenne puis maximum sur 255. Avec les paquets photo et personnes (« actif » tous deux), passants cachés pour la mesure : ils bougent d'une image à l'autre et le témoin sans changement varie autant (jusqu'à 239) ; cachés, le témoin est à 0.

| Boutique, paquets | Face, 3 m | 45° | Rasante, autre côté | Près, 1,2 m (deux poses) | 10 m |
|---|---|---|---|---|---|
| Edenne, sans | 0,29 ; 3 | 0,13 ; 3 | 0,13 ; 7 | 0,32 ; 3 | 0,07 ; 3 |
| Edenne, avec | 0,34 ; 3 | 0,15 ; 3 | 0,13 ; 9 | 0,32 ; 3 | 0,09 ; 3 |
| Théma, sans | 0,21 ; 3 | 0,09 ; 8 | 0,06 ; 4 | 0,28 ; 3 | 0,10 ; 3 |
| Théma, avec | 0,25 ; 3 | 0,10 ; 8 | 0,08 ; 6 | 0,28 ; 3 | 0,12 ; 3 |

Temps d'image (x1, sans les paquets, 12 tours, deux passages, modes alternés dans la même page ; témoin ×0,98 à ×1,01). « Éteint » : toutes les devantures HD coupées à la même vue.

| Vue | Après / avant, tuiles | Après / avant, logiciel | Surcoût sur l'éteint, tuiles | Surcoût, logiciel |
|---|---|---|---|---|
| Edenne, 3 m | **×0,84** | ×0,88 | ×1,25 à ×1,26 → **×1,04 à ×1,05** | ×1,38 à ×1,40 → ×1,21 à ×1,24 |
| Edenne, 45° | ×0,93 à ×0,94 | ×0,94 à ×0,95 | ×1,32 à ×1,33 → ×1,24 | ×1,39 à ×1,41 → ×1,32 à ×1,33 |
| Edenne, 10 m | ×0,97 | ×0,95 à ×0,96 | ×1,23 à ×1,25 → ×1,19 à ×1,20 | ×1,25 à ×1,26 → ×1,19 à ×1,21 |
| Théma, 3 m | **×0,87** | ×0,91 à ×0,92 | ×1,20 à ×1,23 → **×1,05 à ×1,07** | ×1,45 à ×1,46 → ×1,33 |
| Théma, 45° | ×0,94 à ×0,95 | ×0,94 à ×0,95 | ×1,24 → ×1,17 à ×1,18 | ×1,28 à ×1,30 → ×1,21 à ×1,23 |
| Théma, 10 m | ×0,96 | ×0,95 | ×1,28 à ×1,29 → ×1,22 à ×1,23 | ×1,32 → ×1,25 à ×1,26 |

- **Moins que le prototype** (×0,78 à ×0,80 chez Edenne) : seuil relevé et version du jeu différente ; la part de chacun n'est pas isolée. **À 10 m et de biais il reste 17 à 24 % de surcoût** : c'est le dehors éclairé, qu'on ne fige pas parce que cela se voit.
- **Façades ordinaires**, sans devanture HD, avec et sans la branche, deux passages (16 et 24 tours) : place ×0,991 à ×1,003 ; rue du Havre vue en rue ×0,998 à ×1,009 ; mur plein cadre ×1,000 à ×1,009 en logiciel et, le pire cas, **×1,006 à ×1,014 en tuiles** (quatre relevés, moyenne ×1,009) ; témoin ×0,990 à ×1,006 ; image identique (écart 0). Environ 1 % au pire, à peine au-dessus du bruit : pas de programme à part.
- **Programmes** 124 avant et après (143 avec les paquets), appels identiques à chaque vue. Page 4 586,60 → 4 589,08 ko.
- **Piste 2** (B1142, pas construite) : objets entiers hors de vue ou derrière la façade, écart d'image nul, petit gain.
- **Pas vérifié** : iPhone, nuit et Noël en jeu, temps d'image avec les paquets.

## Décisions du propriétaire (29 déc.)
- **En ligne** : les trois boutiques du pilote sont publiées telles quelles, malgré le coût mesuré ci-dessus (« Oui pour la mise en ligne de ces trois boutiques »).
- **La qualité ne paie pas la fluidité** : « Attention à l'allégement de l'intérieur car on perdrait probablement en qualité et rendu visuel ». Un allégement n'entre que si l'image reste la même, photos avant et après à l'appui.
- **Partager par métier, l'intérieur seulement** : « l'extérieur de l'enseigne reste customisé par emplacement ». Menuiserie, largeur, porte, store, teintes, enseigne et affiches restent propres à chaque adresse, d'après ses photos, même dans une chaîne. Salle, rayonnages, comptoir, marchandises et lumière viennent d'une base du métier. Deux boutiques différentes d'un même métier ne se ressemblent pas. Premier essai : la boulangerie.
- **Garder les plus courantes** : « garder en mémoire les vitrines les plus courantes pour éviter de les retélécharger ».
- **Deux agents dédiés** : `.claude/agents/builder-devanture.md` (dehors, pose), `.claude/agents/builder-interieur.md` (intérieurs ; Opus, effort faible, choix du propriétaire).
- **Des intérieurs à part, jamais écrasés** : « parfois on va vouloir créer des intérieurs d'une enseigne différente des autres et ça doit être possible et ça ne doit pas être écrasé par la suite : par exemple je peux te demander à un endroit précis de dessiner une vitrine paulo un peu différente de la standard ». Voir « Intérieurs à part ».

**Ce qui est déjà gardé.** Un paquet téléchargé est rangé sur le téléphone (`ranger`, `caches`, `zones.ts`) jusqu'à sa version suivante, ou jusqu'à ce que le navigateur fasse de la place : revenir devant Paulo ne le retélécharge pas, il est seulement remonté. Le paquet d'un métier est rangé de la même façon (T741).

## Intérieur partagé (T741)
Paulo de la rue du Havre est fait de deux paquets. Même photo qu'avant à 3 m de face, à 45 degrés et à 11,5 m : seuls les passants, leurs ombres et un grain plus faible que le bruit de la compression changent.

- **Paquet du métier**, `metier-boulangerie-v1.txt` : un atlas (matières, mur du fond peint, ardoise) et 14 pièces à leur taille réelle, dans leur repère (x à droite vu de la rue, y en haut, z vers la rue), lumière cuite dans une boutique modèle, sans adresse. Rien ne s'y dessine seul.
- **Paquet de l'adresse**, `havre-pres-paulino-v2.txt` : son dehors, sa vitre, ses affiches, **sa salle**, et la liste des pièces posées `[pièce, s, d, z, angle]`.
- **Pourquoi la salle reste à l'adresse** (la première idée la mettait au métier) : sol, murs, plafond, mur du fond et comptoir suivent la largeur et le plafond de chaque boutique. Étirés, les briques et les pains se déforment ; répétés par travées, la lumière montre les raccords. Ils sont donc bâtis aux vraies cotes et éclairés sur place, mais peints avec l'atlas du métier : ils ne coûtent que leurs triangles.
- **Au chantier** : l'atlas d'abord s'il n'est pas déjà là, une texture par image ; puis les pièces, une par étape, réunies avec la salle en un maillage trié de la rue vers le fond. Aucun programme nouveau (123 avant et après).
- **Un métier manque, tarde, ou n'est pas de la version attendue** : la devanture simple reste entière. L'adresse porte la version et l'empreinte du métier pour lequel elle est faite ; le moteur vérifie la version, l'essai l'empreinte. Une adresse gardée sur le téléphone et faite pour une autre version est effacée et redemandée une fois au réseau (T749).

| Mesuré | Avant | Après |
|---|---|---|
| Un Paulo : octets | 197 624 | 66 580 + 131 132 (métier) = 197 712 |
| triangles, appels | 5 968, 2 | 5 970, 3 |
| textures | 3,88 Mio | 0,97 + 1,95 (métier) = 2,92 Mio |
| gardé en mémoire, en tout | 7,74 Mio | 4,16 Mio |
| **Deux Paulo voisins** (calcul) : octets | 395 248 | 264 292 |
| triangles, appels | 11 936, 4 | 11 940, 6 |
| textures | 7,75 Mio | 3,90 Mio |
| gardé en mémoire, en tout | 15,48 Mio | 6,10 Mio |

Page : 4 352 514 → 4 357 019 octets. Temps d'image non mesuré : la même surface est peinte, avec un appel de plus.

**Mémoire (ferme B1085).** Une image décodée est rendue dès qu'elle est envoyée à la carte (contexte perdu : la page se recharge), le reste du paquet à la fin du chantier : Théma et Edenne y gagnent aussi, sans que leur fichier change. Ce qui reste est compté (`pese`, `peseMetier`, `pres.ts`) : textures, et géométrie deux fois, dans le jeu et dans la carte.
- `PRES.MEMOIRE`, 24 Mio pour toutes les devantures et tous les métiers, dont `PRES.ARRIVEE`, 8 Mio, pour celle qui arrive avec ses images décodées (Théma, la plus lourde : 7,50). Trois montrées au pire permis y tiennent. Le texte téléchargé, le temps d'être décodé, n'y est pas.
- Avant un chargement, une chose est rendue par image : le métier inutilisé le plus ancien, puis la devanture cachée la plus lointaine, si elle l'est de plus de 3 m que celle qui arrive. Sinon celle-ci attend.
- `PRES.RESERVE` : trois métiers restent prêts sans que personne ne s'en serve ; au-delà, le plus ancien part. Une devanture de plus dans la rue reprend l'atlas sans téléchargement.

**Fichiers** : `tools/lieux/commun/metier_boulangerie.py` (palette, pièces, salle, boutique modèle), `tools/lieux/commun/metiers.json` (version et empreinte par métier), `shared/lieux/metiers.ts` (généré), `pres_paquets.py` (les deux paquets), `client/src/zones/pres.ts` (`assembler`, `placePres`), `zones.ts` (`demanderMetier`, `rendreMetier`). Essais : `t741-interieur-partage.test.mjs`, `t749-interieurs-a-part.test.mjs` (intérieurs à part).

### Une seconde boulangerie (T742)
1. Son dehors, d'après ses photos, dans `tools/lieux/<lieu>/pres.py`, comme `paulino` : `Atelier(...)` avec **sa** palette (enseigne, menuiserie, store, affiches) et `metier=BO.palette()`.
2. Sa salle : `BO.salle(A, etals=[(s0, s1)], comptoir=(s0, s1), ardoises=[(s0, s1, z0, z1)], depart=0, prof=3.0, haut=2.95)`, en mètres le long de sa façade. `depart` décale le mur du fond, pour ne pas revoir le même.
3. Ses pièces : `BO.poser(A, [('gradin-miches', s, d, z, angle), …])` ; `d` négatif derrière la glace, `z` : 0,42 sur l'étal (`ETAL`), 1,03 sur le comptoir (`COMPTOIR`), 2,2 pour une suspension. Une liste à elle : deux boutiques ne se ressemblent pas.
4. Sa ligne de `paquet.pres` avec `"metier": "boulangerie"`, ses `pres_coupe`, puis `lieu.py <lieu> --pres`.

**Ce que la première a montré** (Paulo, boulevard Malesherbes, `tools/lieux/malesherbes/pres.py`, essais `t742-paulo-malesherbes.test.mjs`) : aucun code ajouté au métier.
- **11 m tiennent sous 6 000 triangles** : 21 pièces, la pâtisserie dans la grande vitrine, le pain dans celle du coin, un seul panier de baguettes (468 triangles). Rien n'est aminci ; il reste 13 triangles.
- **Une ardoise peinte sur le mur est vide** : elle revient à chaque tour du mur du fond. Si une glace la montre, poser dessus une feuille de l'adresse (ici « THÉS »), jamais un second « PAINS ».
- **Une suspension à gauche d'une ardoise** la cache au joueur placé plus à gauche encore. La reculer d'un mètre du bord de l'ardoise dégage le titre de face et à 8 m ; de biais, à hauteur d'œil, il en reste un point de vue.
- **La glace s'arrête au plafond de la pièce** (2,95 m) : une vitrine plus haute reçoit une imposte pleine.
- **Refaire la même version** : le téléphone et le banc gardent l'ancien paquet en cache ; vider `caches` et `indexedDB` avant la photo.

**Un autre nom, au soleil** (T745 : Land&Donkeys, `tools/lieux/amsterdam/pres.py`, essais `t745-land-donkeys.test.mjs`) : aucun code ajouté au métier.
- **Ce qui la distingue des Paulo** : pas de store, bandeau bleu clair, porte au milieu, comptoir haut en lattes à droite et gradins à gauche, tartes et gâteaux au lieu du pain, plantes, tasses, ardoises « CAFÉS » et « TARTES », posées sur les ardoises vides du mur peint.
- **Façade au soleil (B1087)** : le dedans, cuit pour l'ombre, blanchit. Trois gestes dans la recette, sans toucher au métier : la matière du dehors prend le gain du soleil (`SOLEIL`) ; la normale de la salle est retournée (`A.mailles`) ; les pièces rondes sont posées tournées de 115 à 250°, leur normale suit. **Limite** : gradins, baguettes et autres pièces sans dos ne peuvent pas être tournés, donc ne servent pas au soleil. Remède général, à faire dans le métier ou le moteur : une marque « au soleil » par adresse qui retourne la normale des pièces sans les tourner.
- **Ce que le métier n'a pas** : gâteau à étages, second mur du fond (toutes les boulangeries montrent les mêmes étagères de pain), pièces avec un dos, comptoir haut, plantes, tasses, pains de formes irrégulières, corbeille lisible de côté.

**Un dedans commun refait : une commande, et rien à retenir (T758).**

    git fetch origin && python3 tools/lieux/lieu.py --metier boulangerie

Elle refait le paquet du métier, celui de chaque adresse, la coupe de chaque lieu **et l'image à plat de chaque devanture simple**. Elle monte elle-même la version de tout ce qui change et qui est déjà en ligne (métier, adresses, lieux), efface les anciens paquets, et finit par « versions montées : … ». Les intérieurs à part gardent leur paquet à l'octet près. Une seule boutique refaite : `python3 tools/lieux/lieu.py <lieu> --pres`, même règle ; son ancienne version ne peut plus être réécrite sous le même nom.

À la main, sans `--metier`, l'outil refuse, sans rien écrire (T749) :
- une adresse restée à sa version alors que son paquet est fait pour une autre version du métier : il les nomme toutes ;
- un métier **en ligne** qui change sous le même nom, même d'une seule adresse. En ligne veut dire que son paquet est sur `origin/main`, d'où le jeu est publié : rien à cocher, donc rien à oublier. `git fetch origin` d'abord ; sans Git, tout paquet présent compte comme en ligne ;
- un métier pas encore en ligne dont plusieurs devantures se servent. À une seule adresse, il se refait librement.

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `baguettes-1`, `baguettes-2` | 468 | 0,42 × 0,77 × 0,40 |
| `gradin-miches` | 324 | 0,82 × 0,33 × 0,56 |
| `gradin-viennoiseries` | 440 | 1,48 × 0,24 × 0,62 |
| `gateaux-1`, `gateaux-2` | 478, 448 | 0,44 × 0,48 × 0,44 |
| `tarte-framboise`, `-citron`, `-chocolat` | 225 | 0,30 × 0,20 × 0,29 |
| `corbeille-croissants`, `corbeille-comptoir` | 150, 120 | 0,30 × 0,15 × 0,30 |
| `miche` | 51 | 0,27 × 0,09 × 0,28 |
| `caisse` | 10 | 0,40 × 0,33 × 0,31 |
| `suspension` (globe et fil) | 50 | 0,22 × 0,86 × 0,22 |

**À savoir** : Paulo est à 30 triangles du plafond, une boutique de 11 m devra compter ses pièces. Le fil des suspensions est fait pour un plafond de 2,95 m. La lumière d'une pièce est la moyenne de ses places dans la boutique modèle : près d'une porte ou au fond, elle ne varie plus.

### Le restaurant (T750)
Deuxième métier : `metier-restaurant-v1.txt`, 26 pièces, 4 160 triangles, 184 220 octets, atlas de 1,95 Mio (`tools/lieux/commun/metier_restaurant.py`, essais `t750-restaurant.test.mjs`). Première adresse : `tools/lieux/vignon/pres.py`.
- **Se lit de loin** par les tables mises, la banquette rouge sous les miroirs, les bouteilles sur trois étagères, le comptoir, les cloches et les appliques, l'ardoise.
- **Mur du fond peint**, tous les 8,28 m : miroirs à 0,6, 2,2 et 3,8 m, bouteilles de 5,0 à 8,28. `depart` choisit ce qui tombe derrière la vitrine ; le comptoir se met sous les bouteilles, la banquette sous les miroirs.
- **Salle** : `RE.salle(A, banquettes=((s0, s1),), comptoir=(s0, s1), ardoises=((s0, s1, z0, z1),), depart=…)`, toujours avant les pièces (le damier du sol se cale sur la première matière).
- **Tables** : `RE.dresser(s, d, table, couvert_gauche, couvert_droit, milieu, chaises=(g, d))` rend la table, ses couverts et ses chaises ; `chaises=(0, 0)` contre la banquette. `RE.appliques(depart, largeur)` les met entre les miroirs. Hauteurs : `RE.T` sur la table, `RE.C` sur le comptoir, 1,95 pour une cloche.

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `table-vichy` (typée : bistrot, trattoria) | 164 | 0,80 × 0,73 × 0,80 |
| `table-nappe` | 98 | 0,82 × 0,73 × 0,82 |
| `table-bois`, `table-ronde` | 68, 124 | 0,72 × 0,73 × 0,72 ; 0,61 × 0,73 × 0,61 |
| `chaise` (bois courbé) | 256 | 0,42 × 0,90 × 0,44 |
| `couvert-1` et `-3`, `couvert-2` et `-4` | 160, 138 | 0,33 × 0,17 × 0,35 |
| `carafe`, `pain`, `bouteille` | 90, 195, 117 | 0,10 × 0,24 ; 0,18 × 0,10 ; 0,08 × 0,31 |
| `epices`, `bougie` | 84, 24 | 0,08 × 0,08 ; 0,07 × 0,07 |
| `suspension`, `applique` | 148, 130 | 0,34 × 1,00 × 0,34 ; 0,39 × 0,22 × 0,21 |
| `cadre-1` à `-3`, `chevalet` | 22, 28 | 0,40 × 0,50 ; 0,60 × 1,16 |
| `machine-cafe` | 392 | 0,73 × 0,53 × 0,48 |
| `bouteilles-1`, `-2`, `verres` | 364, 260, 326 | 0,51 × 0,34 ; 0,37 × 0,32 ; 0,48 × 0,15 |
| `tireuse` (typée : brasserie, café) | 196 | 0,40 × 0,47 × 0,18 |
| `marmite` (typée : cuisine française) | 434 | 0,44 × 0,25 × 0,34 |

Les autres sont neutres. Trattoria : `table-vichy`, `bougie`, `carafe`. Brasserie : `table-nappe` ou `-ronde`, `tireuse`, `verres`. L'ardoise « LE MIDI » du `chevalet` porte des plats français : ailleurs, une ardoise de l'adresse. Le damier du sol, la banquette rouge et les boiseries sont communs à tous.

**11 m** : un essai non gardé (trois tables à la vitre, une au fond, une ronde, comptoir, tireuse) tient en 5 847 triangles et 52 236 octets, sans trou aux murs ni au plafond ; photographié avec des pièces un peu plus légères (5 711), refusées ensuite. La chaise coûte le plus : quatre suffisent, et une grande salle paraît alors un peu vide.

**Défauts** : nappes blanches du fond presque nues ; reflets des miroirs peints, donc fixes ; l'ardoise cache un peu le comptoir ; comptoir et banquette clairs, unis ; chaises aux tubes anguleux de très près ; `table-ronde`, `table-bois`, `bouteilles-1`, `tireuse` vues dans le jeu au seul essai de 11 m ; `verres`, `bougie`, `cadre-3` jamais vues dans le jeu telles que publiées. À l'échange, le dedans change d'un coup ; le dehors garde ses teintes (B1108), à un peu près : le store HD fonce sous un nuage, le simple non.

### Les vêtements (T777)
Métier prêt, sans adresse (29 déc.) : `metier-vetements-v1.txt`, 50 pièces, 10 384 triangles, 370 396 octets, atlas 704 × 608 de 2,31 Mio (`tools/lieux/commun/metier_vetements.py`). Environ 100 boutiques le porteront : il se décline par les panneaux, les couleurs de la salle et les pièces.
- **Se lit de loin** par les mannequins habillés, les portants, le linge plié en couleurs, les casiers éclairés, la cabine à rideau, le comptoir, les spots.
- **Salle** : `VE.salle(A, panneaux=(…), estrades=((s0, s1),), comptoir=(s0, s1), mur=…, meuble=…, sol=…, estrade=…, tapis=(s0, s1, d0, d1, couleur))`, toujours avant les pièces. Pas de `depart` ici : le mur du fond est fait de **panneaux** de 1,66 m choisis par leur nom, de gauche à droite ; `None` laisse un mur nu (place d'une cabine, d'une glace), un `~` au bout retourne le panneau. Au plus `(largeur − 0,12) / 1,656`. **Ne pas répéter un panneau dans une boutique**, même retourné : l'ourson des `couleurs` se reconnaît.
- **Hauteurs** : `VE.VITRINE` sur l'estrade, `VE.TABLE` sur les tables, `VE.COMPTOIR` ; 2,15 pour une suspension, `VE.HAUT − 0.01` pour les `spots`. Étagère contre un mur de côté : 90° à gauche, −90° à droite. Un angle positif tourne la pièce vers la droite.

| Boutique | Panneaux | Mur, meuble | Pièces |
|---|---|---|---|
| Femme chic, luxe | `niches`, `robes` | `mur`, `mur` ou `c-nuit`, `c-noyer` | `mannequin-manteau`, `-jupe`, `-robe`, `portant-robes`, sacs, `escarpins`, `cabine-sable`, `miroir` |
| Homme, tailleur, chemisier | `chemises`, `costumes` | `c-sauge`, `c-noyer` | `mannequin-costume`, `-maille`, `portant-vestes`, `chemises-*`, `souliers`, `etagere-noyer` (démonstration étroite) |
| Décontracté | `couleurs`, `robes` | `mur`, `c-laque` | `mannequin-jean`, `portant-couleurs`, `pile-jeans`, `tennis`, `etagere-vive` (démonstration large) |
| Enfant | `couleurs` | `c-ciel` ou `mur`, `c-laque` | trois `buste-enfant-*`, `portant-enfant`, `cube-*`, `bottines-enfant` |
| Maille, lingerie | `niches` | `mur`, `chene` | `buste-maille`, `pile-mailles`, `etagere-claire`, `cabine-sable` ; pas de sous-vêtement porté |

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `mannequin-robe`, `-manteau`, `-jupe` | 548, 656, 673 | 0,69 × 1,77 × 0,54 au plus |
| `mannequin-costume`, `-maille`, `-jean` | 518, 512, 636 | 0,66 × 1,85 × 0,40 au plus |
| `buste-maille` | 355 | 0,53 × 1,56 × 0,38 |
| `buste-enfant-robe`, `-salopette`, `-cire` (sans tête) | 313, 317, 371 | 0,50 × 1,04 × 0,41 au plus |
| `portant-robes`, `-vestes`, `-couleurs` | 428, 450, 506 | 1,36 × 1,61 ; 1,26 × 1,56 ; 1,52 × 1,51 ; 0,50 de profondeur |
| `portant-enfant` | 468 | 1,06 × 1,06 × 0,46 |
| `pile-mailles`, `-vive` ; `-sombre`, `-jeans` | 82 ; 66 | 0,36 × 0,20 × 0,30 environ |
| `chemises-blanches`, `-bleues` | 56 | 0,31 × 0,18 × 0,40 |
| `sac-cuir`, `-noir`, `-vif` | 101 | 0,31, 0,25, 0,23 de large |
| `escarpins` ; `souliers`, `tennis` ; `bottines-enfant` | 64 ; 52 ; 76 | 0,25 × 0,10 × 0,28 environ |
| `chapeau-paille`, `-feutre` | 156 | 0,38 ; 0,32 de large |
| `sacs-papier`, `caisse` | 88, 196 | 0,47 × 0,39 ; 0,74 × 0,44 |
| `table-chene`, `table-blanche` | 48 | 1,30 × 0,76 × 0,70 ; 1,20 × 0,76 × 0,65 |
| `gradin-chene`, `cube-corail`, `-canard`, `-blanc` | 12, 8, 8, 20 | hauteurs 0,42, 0,30, 0,44, 0,20 |
| `miroir`, `cabine-sable`, `-verte`, `-corail` | 60, 168 | 0,57 × 1,68 × 0,36 ; 1,04 × 2,34 × 0,55 |
| `etagere-claire`, `-noyer`, `-vive` | 250, 302, 306 | 1,00 × 2,05 × 0,34 |
| `pouf-terre`, `-vert` ; `spots` ; `suspension-*` | 104 ; 86 ; 74 | 0,49 × 0,39 ; rail de 1,30 ; 0,34 à 0,40 de large |

**Budget** : une boutique de 11 m tient deux mannequins, quatre bustes, un portant, une table, une cabine et une glace (4 481 triangles dedans, sur 4 500) ; compter un second portant à la place d'un mannequin. Étroite : 2 774.

**À part** : `MATIERES` (9 bandes) et `COULEURS` (2 bandes) prennent 11 des 12 bandes d'un atlas d'adresse. Ôter les tissus que ses pièces ne portent pas ; `VE.peindre(A)` saute les motifs absents. Essai de bâti (sans photo) : 3,88 Mio de textures sur 4.

**Au soleil (B1087)** : mannequins, bustes, chapeaux, sacs de cuir, souliers, poufs et suspensions sont fermés tout autour et peuvent être tournés. Les vêtements des portants, piles, étagères, cabines, tables, cubes et sacs de papier n'ont pas de dos. Jamais essayé au soleil.

**Défauts** : bras et manches à cinq pans, mains en fuseau sans doigts, visibles de très près ; reflet de la glace peint, donc fixe ; estrade `chene` sur sol `chene` : son bord ne se voit pas ; panneaux un peu flous à 3 m de biais ; les rayures d'une bande ne courent que dans un sens (la hauteur est la lumière), donc pas de tissu à fleurs. `tennis`, `souliers` : blocs fermés, sans ouverture pour le pied ni semelle d'une autre couleur, visible à moins de 1 m.

### Le café et le salon de thé (T778)
Pas encore d'adresse : `metier-cafe-v1.txt`, 38 pièces, 10 341 triangles, 390 428 octets, atlas de 2,19 Mio (`tools/lieux/commun/metier_cafe.py`). Le paquet est près des 400 000 octets : une pièce de plus se paie d'une autre, ou va dans la recette de l'adresse.
- **Trois genres, un atlas.** Café au zinc : damier, lambris vert, miroir et sirops, percolateur, guéridons, rotin tressé vert et crème. Coffee shop : lames et tasseaux de chêne, zelliges, machine et moulin, ardoise. Salon de thé : papier sauge, niches à théières, fauteuils, gâteaux.
- **Mur du fond choisi morceau par morceau** : `murs=((s0, s1, 'zinc' | 'coffee' | 'salon', départ),)`, large de 2,84, 2,76 et 2,68 m ; plus long, il repart en miroir. Le reste est un mur nu (`ton`), à garnir de `carte`, `horloge`, `cadre`, `journaux`, `etagere-*`, posés à `d` = `CA.FOND`. Deux cafés voisins : ni le même morceau, ni le même comptoir.
- **Salle** : `CA.salle(A, comptoir=(s0, s1), facade='zinc' | 'chene' | 'metro', dessus='zinc' | 'c-marbre', murs=…, ton='c-creme', lambris=('vert', 1.05) ou None, sol='carreau' | 'chene', banquettes=((s0, s1),), coussins=(…))`, avant les pièces.
- **Tables** : `CA.dresser(s, d, table, gauche, droite, milieu, jeu)` rend la table, ses chaises et ce qui est dessus. Hauteurs : `CA.T` sur la table, `CA.C` sur le comptoir, 1,95 pour une lampe. Le comptoir tient de `d` = -2,2 à -1,55 : pièces vers -1,85.

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `chaise-rotin`, `-chene`, `-bois` | 212, 86, 256 | 0,42 × 0,85 à 0,90 × 0,44 à 0,50 |
| `fauteuil`, `tabouret` | 191, 200 | 0,65 × 0,78 × 0,63 ; 0,41 × 0,78 × 0,41 |
| `gueridon`, `table-chene` | 180, 68 | 0,61 × 0,73 × 0,60 ; 0,68 × 0,73 × 0,68 |
| `creme`, `express`, `flat-white` | 192, 198, 138 | 0,26 × 0,10 × 0,36 ; 0,36 × 0,05 × 0,26 ; 0,19 × 0,06 × 0,29 |
| `the`, `gouter` | 305, 111 | 0,39 × 0,13 × 0,31 ; 0,23 × 0,08 × 0,19 |
| `journal`, `bouquet` | 8, 138 | 0,25 × 0,01 × 0,30 ; 0,12 × 0,29 × 0,12 |
| `machine-cafe`, `percolateur`, `moulin` | 392, 427, 161 | 0,73 × 0,53 × 0,48 ; 0,50 × 0,69 × 0,53 ; 0,19 × 0,55 × 0,25 |
| `piles-tasses`, `tireuse`, `sirops` | 533, 196, 260 | 0,50 × 0,22 × 0,22 ; 0,40 × 0,47 × 0,18 ; 0,36 × 0,32 × 0,14 |
| `vitrine-viennoiseries`, `-gateaux` | 622, 622 | 0,93 × 0,43 × 0,40 |
| `gateau-carotte`, `-chocolat`, `cloche` | 266, 266, 415 | 0,34 × 0,24 × 0,33 ; 0,34 × 0,37 × 0,33 |
| `bocaux` | 474 | 0,38 × 0,22 × 0,15 |
| `plante-haute`, `plante-tombante` | 272, 340 | 0,60 × 1,27 × 0,42 ; 0,36 × 0,53 × 0,26 |
| `carte`, `chevalet`, `cadre` | 36, 40, 36 | 1,16 × 0,82 ; 0,53 × 1,13 ; 0,52 × 0,70 |
| `horloge`, `journaux` | 124, 48 | 0,38 × 0,38 ; 0,72 × 0,40 |
| `etagere-tasses`, `-theieres` | 970, 894 | 0,96 × 0,68 × 0,21 |
| `globe`, `cone`, `abat-jour` | 212, 142, 310 | 0,25, 0,38 et 0,47 de large, tige jusqu'au plafond |

**11 m** : la démonstration large (10,6 m) atteint juste les 4 500 triangles du dedans. Y préférer un mur peint aux `etagere-*`, `cone` à `abat-jour`, `table-chene` et `chaise-chene` au bistrot, une seule vitrine.

**Au soleil (B1087)** : pièces de mur et de comptoir dessinées des deux côtés, à tourner de 180° ; jamais essayé au soleil. **Intérieur à part** : `CA.MATIERES` (8 bandes), `CA.COULEURS` (2 bandes), `CA.peindre(A)` ; il ne reste que deux bandes au dehors, à fondre avec `vert`, `chene`, `laiton`. Non essayé.

**Défauts** : mur peint du fond un peu flou à 3 m ; viennoiseries sombres et peu lisibles à 3 m ; cloche de verre rendue par ses arêtes (l'atlas est opaque) ; anses et pieds anguleux de très près ; mur nu derrière la porte si l'adresse n'y met rien.

### La beauté (T779)
Parfumeries, cosmétiques, savons et soins (pas les pharmacies) : `metier-beaute-v1.txt`, 32 pièces, 6 833 triangles, 246 932 octets, atlas de 1,95 Mio (`tools/lieux/commun/metier_beaute.py`). Aucune adresse ne le porte encore : boutiques d'essai au banc (T776).
- **Se lit de loin** par les rayons de flacons éclairés par derrière, l'image à la fleur, les flacons géants et le gradin en vitrine ; à 3 m par le nuancier et ses rouges, le miroir lumineux, le plateau d'essai et ses languettes, les coffrets noués.
- **Deux décors** : `BE.salle(A, style='clair' | 'ancien', vitrines=((s0, s1),), comptoir=(s0, s1), depart=…)`. `clair` : laque et chêne, travées de parfum, maquillage, soins. `ancien` : armoires de noyer, bocaux d'ambre et de cobalt, tiroirs, glace. `meuble`, `caisson` (comptoir) et `sol` prennent une autre matière : `sol='marbre', meuble='laque', caisson='chene'` donne une boutique de soins.
- **Mur peint** : 8,28 m sur 1,5 m de haut par décor, repris du début au-delà ; les murs de côté montrent les mêmes rayons, pris ailleurs. L'image à la fleur est à 3,8 m, la glace ancienne à 3,7, le maquillage à 1,7 : `depart` les place. Meubles bas, corniche et podium de vitrine sont en volume.
- **Verre** : peint (`verre`), même programme que le reste : bord sombre, fond épais, niveau du parfum, deux reflets. Les étiquettes ne portent que des filets.
- **Hauteurs** : `BE.V` sur le podium, `BE.T` sur une table, `BE.C` sur le comptoir ; 2,4 pour une suspension, 2,3 pour un lustre, 1,65 à 1,9 pour un cadre ou le miroir mural (posés à 90 ou -90 degrés sur les murs de côté).
- **Dos** : toutes les pièces de vitrine sont peintes derrière aussi et se tournent de 180 degrés (vu de près : `maquillage`, `gradin-clair`). À l'ombre, une pièce tournée de 180 degrés, de tout métier, sort plus claire et orangée : ne la tourner ainsi que sur une façade au soleil. `miroir-mural` n'a pas de dos.
- **Intérieur à part** : `MATIERES`, `COULEURS` et `peindre(A)`, comme la boulangerie (essayé hors du jeu : l’atlas et la lumière se font ; aucune photo).

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `flacon-geant-rose`, `-noir` ; `-goutte` | 56 ; 250 | 0,27 × 0,43 × 0,12 ; 0,30 × 0,44 × 0,29 |
| `bonbonne` ; `vaporisateur-1`, `-2` | 215 ; 208 | 0,27 × 0,46 × 0,26 ; 0,24 × 0,16 × 0,12 |
| `plateau-clair` ; `plateau-ancien` | 226 ; 314 | 0,54 × 0,18 × 0,30 ; 0,54 × 0,21 × 0,33 |
| `gradin-clair` ; `gradin-ancien` | 812 ; 1 712 | 0,84 × 0,46 × 0,43 |
| `maquillage` ; `tabouret` | 478 ; 194 | 0,56 × 0,32 × 0,33 ; 0,38 × 0,56 |
| `miroir` ; `miroir-mural` | 160 ; 86 | 0,34 × 0,44 × 0,16 ; 0,68 de diamètre |
| `coffrets-1`, `-2` ; `sac-clair`, `-sombre` | 76 ; 26 | 0,31 × 0,28 × 0,23 ; 0,22 × 0,31 × 0,11 |
| `bouquet` ; `caisse` | 254 ; 22 | 0,34 × 0,35 × 0,32 ; 0,28 × 0,29 × 0,16 |
| `savons` ; `savons-emballes` ; `soins` | 160 ; 70 ; 552 | 0,60 × 0,22 × 0,26 ; 0,54 × 0,24 × 0,19 ; 0,64 × 0,24 × 0,19 |
| `socle-bas`, `-haut`, `-noyer` | 18 | 0,31 de côté ; 0,14, 0,32, 0,20 de haut |
| `table-claire`, `table-noyer` | 110 | 1,20 × 0,80 × 0,56 |
| `image-fleur`, `image-rose` | 28 | 0,64 × 0,94 × 0,04 |
| `suspension` ; `lustre` | 50 ; 216 | 0,20 × 0,65 ; 0,46 × 0,67 × 0,42 |

**Mesuré au banc** (dedans / total avec la devanture neutre) : 4,5 m ancienne 4 407 / 4 757 triangles, 42 024 octets ; 11 m claire 4 470 / 4 916, 49 656 octets ; 2,92 Mio. Il ne reste que 30 à 90 triangles sous le plafond de 4 500 : un seul gradin par boutique, et retirer une pièce avant d'en ajouter une.

**Défauts restants** : à 3 m le mur peint montre ses pixels sur les bouchons ronds ; les flacons ronds en volume ont des facettes visibles de près ; le bouquet reste simple ; au-delà de 8,28 m les mêmes travées reviennent ; les deux flacons géants carrés ont la même forme.

### Bijoux et montres (T780)

`tools/lieux/commun/metier_bijoux.py`, métier `bijoux` : grands joailliers, horlogers, bijoutiers de quartier, montres à petit prix. Aucune adresse encore ; vu au banc seulement.

- **Ce qui se lit** : à 8 m, niches éclairées ou rayons de montres, étal cerclé de laiton, lustre ou pendules ; à 3 m, bustes, plateaux, montres, comptoir éclairé.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `feutre` (boiseries vertes à filets dorés, niches, acajou, velours nuit) et `clair` (mur pâle, rayons de montres, marbre, laque blanche). Le mur peint fait 4,14 m par style, lu en aller et retour depuis `depart`.
- **`salle`** : `etals` [(s0, s1)], tables de vitrine, dessus à `ETAL` (0,86 m) ; `dossiers` [(s0, s1, z)], écran tendu derrière un étal ; `comptoirs` [(s0, s1)], vitrines-comptoirs garnies et éclairées, dessus à `COMPTOIR` (1,06 m) ; `cotes=False`, murs de côté unis, à garnir de pendules.
- **Deux voisines différentes** : changer de style, puis `depart`, `cotes`, l'écran, et la marchandise de tête (bustes, gradins de montres ou bracelets).
- **Contraste** : buste sombre devant l'écran clair, montres sur velours. Clair sur clair, la marchandise disparaît à 3 m (premier essai).
- **L'éclat** : un bijou est plus petit que la maille de la lumière cuite ; `luit` impose la lumière de chaque facette. L'or, l'argent et l'or rose sont des couleurs passées en métal (`METAL`). Aucun programme nouveau.
- **Façade au soleil (B1087)** : poser `pendule-*-soleil` ou `applique-soleil` à 180° au même endroit : mêmes points, normale vers le fond. Vérifié par le calcul, pas dans une rue au soleil.
- **À part** : `Atelier(…, {**BI.MATIERES}, {**BI.COULEURS}, …, chaud=BI.CHAUD, **BI.ATLAS)`, puis `BI.peindre(A)`, `BI.salle`, `BI.poser`. Essayé hors ligne, sans paquet.

| Pièces | Triangles | Largeur × hauteur × profondeur de la première (m) | Quoi |
|---|---|---|---|
| `buste-emeraude`, `buste-or`, `buste-perles`, `buste-rubis` | 322 à 431 | 0,22 × 0,31 × 0,19 | bustes parés : rivière et émeraude, sautoir d'or, deux rangs de perles, plastron de rubis |
| `cones-1`, `cones-2` | 327 | 0,14 × 0,09 × 0,07 | trois cônes et leurs bagues |
| `potence-1`, `potence-2` | 378 à 414 | 0,27 × 0,16 × 0,10 | boudin et ses bracelets |
| `montre-cuir`, `montre-acier`, `montre-sport`, `montre-doree`, `montre-verte`, `montre-rose`, `montre-sobre`, `montre-claire` | 84 à 92 | 0,05 × 0,11 × 0,07 | une montre sur son C, huit cadrans, huit heures |
| `plateau-bagues` | 90 | 0,29 × 0,13 × 0,17 | plateau penché, image et six pierres en relief |
| `plateau-montres`, `plateau-pendentifs`, `plateau-joncs` | 12 | 0,29 × 0,13 × 0,17 | plateau penché, tout dans l'image |
| `ecrin-bleu`, `ecrin-rouge` | 110 | 0,07 × 0,08 × 0,09 | écrin ouvert et sa bague |
| `boucles` | 128 | 0,09 × 0,12 × 0,03 | pendants d'oreilles sur velours |
| `socle-1`, `socle-2`, `socle-3` | 18 | 0,24 × 0,10 × 0,20 | cubes de velours de 10, 20 et 32 cm |
| `socle-clair-1`, `socle-clair-2`, `socle-clair-3` | 18 | 0,30 × 0,09 × 0,20 | cubes blancs de 9, 19 et 30 cm |
| `gradin-velours`, `gradin-suede` | 44 | 0,84 × 0,24 × 0,38 | trois marches de 8, 16 et 24 cm |
| `colonne` | 377 | 0,52 × 1,92 × 0,42 | vitrine haute, se voit de tous les côtés |
| `bureau` | 262 | 1,14 × 0,77 × 0,61 | table de vente |
| `fauteuil` | 172 | 0,62 × 0,85 × 0,57 | le dossier vers la rue |
| `miroir` | 132 | 0,20 × 0,38 × 0,14 | miroir de comptoir |
| `orchidee` | 204 | 0,34 × 0,50 × 0,20 | fleurs |
| `rideau` | 168 | 0,54 × 2,53 × 0,09 | pan de velours, fermé derrière |
| `lustre` | 556 | 0,56 × 0,96 × 0,63 | à z = 2,0, plafond à 2,95 |
| `suspension` | 83 | 0,24 × 0,85 × 0,24 | à z = 2,1, plafond à 2,95 |
| `rampe` | 112 | 0,90 × 0,12 × 0,07 | trois spots, à z = 2,5 |
| `pendule-1`, `pendule-2`, `pendule-3` | 88 | 0,35 × 0,34 × 0,05 | murales ; `-soleil` : voir plus bas |
| `applique` | 74 | 0,15 × 0,26 × 0,17 | murale ; `-soleil` : voir plus bas |

**Mesures** (`banc_metier.py`) : 48 pièces, 290 372 octets, atlas 704 × 640, 2,43 Mio. Démonstration de 4,6 m : 4 402 triangles dedans, 4 752 en tout ; de 10,6 m : 4 452 et 4 950 ; 3,41 Mio chacune. Il reste donc peu de place dedans : un buste coûte autant que quatre montres, un plateau peint presque rien.

**Défauts** : les bouts du comptoir vitré sont pleins, gris bleu, et non transparents ; les bagues en relief ne se voient qu'à 1 m ; au-delà de 4,14 m, le mur du fond se répète en miroir ; les plateaux peints sont quatre, à alterner ; l'or en relief est plus pâle que l'or peint. Toutes les pièces ont été vues de près au banc (29 déc.).

## Intérieurs à part
Un intérieur demandé par le propriétaire pour une adresse précise, différent du standard de son métier. Il n'appartient qu'à cette adresse.
- **Il ne dépend plus du métier** : tout est dans le paquet de l'adresse (pas de `metier`), comme Théma et Edenne. Tant qu'on ne la rebâtit pas, rien de ce qui change ailleurs ne l'atteint. La rebâtir, en revanche, relance sa recette avec le code du moment, métier compris : l'outil le dit et s'arrête (ci-dessous). Prix : son propre téléchargement et son propre atlas, comptés dans les mêmes bornes.
- **Il est figé** : seuls les mots du propriétaire sur cette boutique permettent d'y toucher. Ni nouvelle version du métier, ni reconstruction du lieu, ni économie, ni harmonisation.
- **Verrou de l'outil** (T749). La marque, dans son entrée de `paquet.pres` : `"aPart": {"demande": "les mots du propriétaire", "date": "2026-12-29"}`, sans `metier` (l'outil le refuse). L'outil y écrit `sha256`, et à côté de la fiche `a-part-<cle>.json` (à commiter avec le paquet) : l'entrée telle que le paquet a été bâti et l'empreinte du code qui la dessine (tout ce que `tools/lieux/<lieu>/pres.py` importe, de proche en proche, dans `tools/lieux/commun` et `tools/map`).
  - **Faire une boutique à part** d'une standard : ôter `metier`, monter `version`, poser la marque ; dans sa recette, ôter `metier=…`, `taille`, `y0`, `libres`, passer `{**BO.MATIERES, …}` et `{**BO.COULEURS, …}` à `Atelier`, puis `BO.peindre(A)` : salle et pièces vont dans son atlas. Il tient 12 bandes, celles du métier comprises : fondre au besoin deux matières du dehors. Dehors et salle ne font plus qu'un maillage : une recette qui retourne la normale de la salle (Land&Donkeys, B1087) est à reprendre. Bâtir avec la commande ci-dessous, puis effacer le paquet de l'ancienne version (`git rm client/public/zones/<lieu>-pres-<cle>-v<ancienne>.txt`, sinon `lieux.test` échoue). Aucun essai n'est à retoucher : ils la cherchent par sa clé et passent ceux du métier (`client/test/apart-essai.mjs`).
  - **La bâtir, ou la changer à la demande du propriétaire** : `python3 tools/lieux/lieu.py <lieu> --pres --refaire-a-part <cle>` ; `git fetch origin` d'abord : déjà en ligne, sa version monte toute seule et l'ancien paquet s'efface (T758).
  - **Le code a changé depuis son paquet** (B1109 ; métier, atelier, marchandises…) : l'ordre ci-dessus n'écrit rien et nomme les fichiers. Si le propriétaire veut ces changements ici, ajouter `--accepter-les-changements`. Garder l'ancien dedans en ne changeant que le dehors n'est pas automatisé (il faudrait bâtir avec ces fichiers tels qu'ils étaient ; non essayé).
  - **Tout autre passage** la saute et le dit ; il s'arrête si son paquet manque ou n'a plus l'empreinte (le reprendre dans Git), ou si un champ de son entrée de `paquet.pres` a changé, `aPart` excepté (B1115 : `x`, `y`, `demi`, `haut`, `version`…) : remettre la valeur, ou la rebâtir sur ses mots. `--catalogue` refuse de même ce changement de champ. Elle reste coupée du lieu et publiée. La marque ne s'enlève que sur ses mots.
- **Ce que le verrou ne voit pas** : sa recette dans `pres.py` (c'est elle qu'on change sur demande, y compris les aides qu'elle partage avec les voisines du même fichier), `pres_coupe`, la mise en paquet (`zones.py`) et les versions de Python, numpy et pillow. À l'inverse il peut s'arrêter pour un fichier qu'une voisine de la même recette importe et pas elle.

| Boutique | Lieu | Demande du propriétaire | Date |
|---|---|---|---|
| (aucune pour l'instant) | | | |

## Un métier sans adresse (T776)

Un intérieur partagé se fait avant qu'une boutique le porte. Il coûte au joueur la ligne de `METIERS` dans la page ; son paquet n'est jamais téléchargé (le jeu ne demande que les métiers de ses adresses).

1. `tools/lieux/commun/metier_<nom>.py`, sur le modèle de la boulangerie (`NOM`, `PIECES`, `MODELE`, `salle`, `poser`, `palette`, `LAMPES`…), plus `DEMOS` : `'etroite'` (4 à 5 m) et `'large'` (9 à 11 m), deux agencements différents, chacune `largeur`, `salle`, `pieces`, au besoin `porte` et `lampes`.
2. `python3 tools/lieux/lieu.py --metier <nom>` : paquet, ligne de `metiers.json` et de `metiers.ts` (inscrit seul au premier passage) ; refait librement tant qu'il n'est pas sur `origin/main`.
3. `cd client && node test/banc-metier.mjs <nom> [--sortie <dossier>]` : les chiffres, puis les deux boutiques dans le jeu (3 m de face, 3 m à 45°, 8 m, 11,5 m), planche `banc-<nom>.jpg`. Sans navigateur : `python3 tools/lieux/commun/banc_metier.py <nom>`.

Bornes du banc : 6 000 triangles dont 4 500 au plus dedans, 4 Mio dont 1,4 laissé au dehors, 400 000 octets par paquet. Les démonstrations de la boulangerie ont 2 226 et 4 600 triangles, celles du restaurant 3 518 et 4 145 (dehors neutre : 350 à 418 ; une vraie devanture en demande environ 1 500).

- Le banc habille `paulino` de malesherbes (11 m, à l'ombre) dans une copie temporaire du dépôt, port à part : plusieurs bancs à la fois, rien d'écrit dans le jeu. Il lui faut numpy, pillow et Chrome.
- Fichiers : `tools/lieux/commun/banc_metier.py` (devanture neutre et mesures), `client/test/banc-metier.mjs` (photos).
- Essais : `client/test/t776-metiers.test.mjs`, pour tout métier de `metiers.json` sans y toucher. Démonstrations et outil ne tournent qu'avec numpy et pillow (pas sur GitHub).
- Plusieurs branches : chaque métier est son module et une ligne de `metiers.json` et `metiers.ts`, fusionnés en union (`.gitattributes`) ; le test refuse un doublon. Ne pas retoucher le dessin partagé (`devanture_pres.py`, `etalages_pres.py`) pour un métier.
- Limite : le banc ne montre ni le soleil ni une façade de biais à la rue ; la devanture neutre n'a ni store ni enseigne.

## La devanture simple suit la HD (T758)

**Règle (propriétaire, 29 déc.) : « à chaque fois ».** Au-delà de 12 m, une boutique qui a une devanture HD montre une photo de cette HD, faite par l'outil. On ne la dessine ni ne la retouche plus à la main : on change la HD, puis on relance. L'enseigne, le relief et les affiches du dehors restent ceux du constructeur du lieu.

**Quand ça ne tient pas (propriétaire, 29 déc.) : on baisse le détail de la photo, jamais le budget.** Ni octet, ni triangle, ni texture de plus pour le lieu ; les couleurs passent d'abord, le nom reste aussi net. La HD, elle, ne perd rien.

**Commande.** `python3 tools/lieux/lieu.py <lieu> --pres` (`git fetch origin` d'abord : la version monte toute seule si le paquet est en ligne) ; tout un métier : `--metier`, plus haut. Aucun chemin n'écrit une HD sans son image : rebâti entier, `--annexes` et `--refaire-a-part` passent par la même étape. L'outil (`tools/lieux/commun/simple_pres.py`, après la coupe) relit les paquets HD livrés, sans y toucher :

1. photo de la salle vue de la rue (œil à 14 m), sur un plan à 0,60 m derrière chaque glace, juste derrière le verre aux portes (vantail et affiches compris) ;
2. rangée en morceaux dans les trous de la feuille `boutiques` du lieu ; les cartes dessinées à la main, leurs rampes et l'huisserie de porte s'en vont ; les joues des baies ont leur propre photo, prise de biais, là où on les voit ; les affiches collées sur la glace sont dans la photo (B1129) ; sol et plafond des baies prennent la teinte du bord de la photo, le relief peint du dehors celle de la HD, et sa normale regarde la rue comme elle ;
3. l'enseigne peinte est refaite d'après la HD, aux mêmes texels, si elle ne sert qu'à cette boutique ;
4. au soleil (B1087), les photos passent d'elles-mêmes dans la maille à l'ombre, dos tourné ;
5. si le lieu pèse plus que sans ses photos, il recommence moins fin, toujours depuis 42 texels par mètre, par pas de 5 % jusqu'à 28, puis trois fois à mi-chemin entre le dernier essai trop lourd et le premier qui tient ; à 28 et encore trop lourd, il écrit `ATTENTION`. Le poids ne baisse pas tout à fait régulièrement avec la densité : c'est la meilleure des densités essayées, pas la meilleure possible.

**Refaire ne dépend que du lieu bâti et de la HD du moment (B1161, B1162)**, jamais du nombre de fois.

- **Source** : `tools/lieux/<lieu>/avant-photos.zon` (à commiter, avec le paquet) garde le lieu d'avant ses photos : son document, et les seuls morceaux que les photos changent (`boutiques`, feuilles cédées, maillages touchés). Le reste est lu dans le paquet livré ; l'ensemble est vérifié par son empreinte. 290 633 octets pour `havre`, 277 356 pour `amsterdam`, 404 861 pour `vignon`, 322 497 pour `malesherbes`, soit 1,30 Mo contre 7,1 pour quatre paquets entiers. Rien n'en part vers le joueur.
- **`--pres` et `--metier`** en repartent et ne la changent pas. **Un bâti entier et `--annexes`** écrivent un lieu sans photo, qui devient la source : rien à faire à la main. Si le paquet et sa source ne vont pas ensemble (l'un repris de Git sans l'autre, paquet retouché), l'outil s'arrête sans rien écrire et dit quoi faire.
- **Référence** : le poids de ce lieu-là, coupé et sans photo (`avant` de `simple.json` : octets, triangles, texture décodée). Un immeuble ou une boutique de plus compte des deux côtés ; 32 octets sont laissés au numéro de version, qui change la taille du paquet sans rien changer au lieu.
- **Essais** (`t758`) : l'état commité partout, GitHub compris ; l'outil relancé (deux fois la même HD ; une HD, une autre, la première) seulement où numpy est.

`tools/lieux/<lieu>/simple.json` (à commiter) garde l'empreinte de chaque paquet HD photographié : `client/test/t758-devantures-simples.test.mjs` tombe dès qu'une HD change sans que sa devanture simple suive. `pres_coupe.cede` (facultatif) nomme une ou plusieurs feuilles à trous du même paquet, resserrées pour donner leurs rangées à `boutiques`, et dont les coins que rien ne lit sont aplatis pour gagner des octets : pas un texel de plus. Une feuille de sol du voisin (`repli-sol`, `loin-<lieu>-sol`) garde sa taille et chaque texel lu, à 8 texels près ; le reste répète son voisin et ne rend que des octets. **Refusé** si une annexe en place du lieu lit cette feuille (cas de `vignon`), ou si la fiche d'un autre lieu la prend ou la compare place par place (`facades`, `atlas_ici` : `fiches.prises`) : `facade` ne se cède ni à `amsterdam` ni à `havre`. `magasins`, `eglise` et `monuments` peuvent l'être : aucun autre lieu ne les lit avec d'autres places que les leurs.

Écart de couleur entre simple et HD, surface de la façade, 12,5 m, sans passants ni voitures (ΔE CIE76 moyen ; densité de la photo gardée ; ce que le paquet du lieu perd) :

| Boutique | De face, avant → après | À 45°, avant → après | Densité | Paquet du lieu : octets, triangles |
|---|---|---|---|---|
| Théma | 22,7 → 12,6 | 14,9 → 12,8 | 38,9 texels/m | `havre` v25 : 2 014 092 (−3 616 sur le lieu bâti), 64 843 (−276) |
| Edenne | 16,5 → 9,2 | 15,6 → 11,8 | 38,9 | même paquet |
| Paulo, rue du Havre | 19,0 → 9,5 | 22,6 → 17,6 | 38,9 | même paquet |
| Land&Donkeys | 21,8 → 11,2 | 13,5 → 12,4 | 40,4 | `amsterdam` v16 : 1 617 612 (−836), 46 680 (−32) |
| Le Roi du Pot-au-Feu | 24,1 → 11,1 | 10,7 → 7,7 | 34,2 | `vignon` v17 : 1 640 328 (−580), 55 900 (−68) |
| Paulo, bd Malesherbes | 11,3 → 6,5 | 12,1 → 9,4 | 37,6 | `malesherbes` v15 : 1 839 668 (−4 276), 43 524 (−13) |

ΔE mesurés à la première livraison. Refaites depuis le lieu bâti, les six devantures donnent le même écart qu'elle, à 0,4 près au plus (mêmes poses, même cadre pour les deux, un peu plus large que celui du tableau). Textures décodées : 13 312 octets de moins (`havre`), 16 384 de moins (`malesherbes`), autant qu'avant ailleurs. Appels de la vue, devanture simple, mêmes poses au Roi du Pot-au-Feu : 14, 16, 16, 15 avant comme après. Voisins : la feuille `boutiques` est encodée une seule fois de plus que le lieu bâti, quel que soit le nombre de reprises : sur les texels que lisent les autres boutiques, 3,4 à 4,4 sur 255 d'écart moyen au canal le plus touché, 62 au pire.

**Limites.** La photo est plate : de biais à 45°, étagères et lampes glissent encore à l'échange. La glace simple garde ses propres reflets. Sur l'enseigne, la moulure qui passe devant en vue de rue est ôtée le fond du nom et le reste du bandeau prennent la même teinte, celle de sa toile (les nuances de la toile dessinaient un cadre clair autour de LAND&DONKEYS) : l'accent de THÉMA, qui déborde de la carte, y est rogné. « VIENNOISERIE » et « SALON DE THÉ » du store de Malesherbes n'existent qu'en HD. Une seule densité par lieu.

**La nuit** : aucune boutique de ces lieux n'est dessinée, ni simple ni HD : tous les lieux sont fermés (`client/src/jeu/zones.ts`, `toutFermer`). Il n'y a donc pas d'échange de nuit.

## Reste à faire

En ligne depuis la PR #322 (29 déc.). Relue à froid après la fusion : rien à annuler ; ses points sur le réseau, le téléphone qui peine et le joueur qui court sont faits (T744). Dix allers-retours sans fuite, collisions inchangées. Rien vu sur iPhone.

| ID | Quoi | Quand |
|---|---|---|
| T750 | Dehors du restaurant redessiné d'après photo (`builder-devanture`) ; relu, teintes et enseigne accordées à la devanture simple (B1108) | quand un second restaurant est fait |
| B1107 | Intérieur à part pour un restaurant : `metier_restaurant.py` n'expose pas encore `MATIERES`, `COULEURS` et `peindre(A)`, les étapes ci-dessus ne valent que pour la boulangerie | à faire avant la première demande |
| B1114 | Joue du store des deux Paulo : même entaille que celle fermée au Roi du Pot-au-Feu (B1108), lue dans la recette, pas photographiée | avec la prochaine reprise d'un Paulo |
| B1164 | Une vue du voisin (`voisin.raccorder`) qui apporte une maille lisant une feuille du même nom que celle d'ici la dessine sur la feuille d'ici, sans comparer les places : juste tant que les deux feuilles sont pareilles. `fiches.prises` ne garde que `facade` ; aucun cas faux trouvé dans les feuilles cédées | si un lieu cède une feuille dont un voisin a l'homonyme |
| B1087 | Façade au soleil : vu et corrigé dans le paquet de l'adresse (T745) ; reste la marque « au soleil » pour les gradins et les baguettes | avant une seconde boulangerie au soleil |
| B1102 | Land&Donkeys : d'après des vues de rue d'octobre 2026, le vrai commerce est la devanture noire voisine (s 362 à 371) ; la bleu clair (s 374 à 382) en est un autre. Dessin du jeu gardé | décision du propriétaire |
| B1086 | Les murs de `havre-volumes2` passent devant la toile peinte : réglé pour Théma, Edenne et Paulo (T758) ; autres boutiques de la rue non regardées | gain visible même sans HD |
| B1129 | Devanture simple : pas de parallaxe de biais (affiches sur la glace : faites, T758) | si l'échange se voit encore |

Défauts vus sur les photos : marchandises lisses, un peu jouet ; ardoise « PAINS » en double chez Paulo, une suspension cache son titre ; lettres en relief d'Edenne dédoublées vues de biais ; drapeau de Théma, sac en simple et panier en HD ; voisins restés simples plus pauvres à côté. Paulo du boulevard Malesherbes : pas de terrasse et store qui ne tourne pas au coin, contrairement à la vraie boutique ; marchandise basse dans la vitrine ; un réverbère passe devant l'enseigne vue de face ; même mur de pain que les Paulo ; mur de droite nu.
