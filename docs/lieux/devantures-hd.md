# Devantures en haute définition (T736, T737, T741, T744, T758)

Demande du propriétaire, 28 déc. : « autoriser chaque devanture de magasin / rez-de-chaussée à se charger en haute définition indépendamment si le joueur s'en approche », pour contourner le plafond par quartier (19 lieux sur 35 à 95 % ou plus d'au moins un plafond). Essai accepté le 28 déc. sur trois boutiques, avec photos avant et après.

## Métiers disponibles : où les trouver (T1048 à T1052, T1062, 30 déc.)

Pour un agent qui pose ou reprend une devanture : chaque métier ci-dessous a son intérieur (`metier_<clé>.py`) et sa garniture (`garnir_<clé>.py`, trouvée toute seule par `garnitures.py`). Trente métiers, dont quatorze de T1062 (de `bazar` à `quincaillerie`) prêts mais portés par aucune boutique : poser suffit, rien à cuire. La liste à jour est sortie par `python3 tools/lieux/commun/garnitures.py` (« attendent encore » : les lieux relevés sans métier).

| Clé (`metiers.json`) | Fichier intérieur + garniture | Variantes (genres, décors) | Largeurs admises |
|---|---|---|---|
| `cafe` | `metier_cafe.py`, `garnir_cafe.py` | `zinc`, `brun` (quartier), `chene`, `metro` (coffee shops) : 4 décors | 2,4 à 14 m |
| `restaurant` | `metier_restaurant.py`, `garnir_restaurant.py` | `bistrot`, `brasserie`, `soignee`, `trattoria`, cantine ; 3 teintes par genre | 2,4 à 14 m |
| `bijoux` | `metier_bijoux.py`, `garnir_bijoux.py` | `bijoux`, `or`, `joyaux` (joaillier, orfèvre), `montres` : 6 variantes | 2,4 à 14 m |
| `chaussures` | `metier_chaussures.py`, `garnir_chaussures.py` | `ville`, `baskets`, `bottines` | 2,4 à 14 m |
| `opticien` | `metier_opticien.py`, `garnir_opticien.py` | `optique` | 2,4 à 14 m |
| `epicerie` | `metier_epicerie.py`, `garnir_epicerie.py` | `primeur`, `fine`, `miel`, `vrac`, `superette` | 2,4 à 14 m (plus de 14 m refusé) |
| `chocolatier` | `metier_chocolatier.py`, `garnir_chocolatier.py` | `maison`, `confiserie` | 2,4 à 14 m |
| `boulangerie` | `metier_boulangerie.py`, `garnir_boulangerie.py` | `pain` | 2,4 à 14 m |
| `pharmacie` | `metier_pharmacie.py`, `garnir_pharmacie.py` | `moderne`, `ancien` | 2,4 à 14 m |
| `agence` | `metier_agence.py`, `garnir_agence.py` | `agence` (banques), `guichets` (poste, courrier) | 2,4 à 14 m |
| `rapide` | `metier_rapide.py`, `garnir_rapide.py` | `grec`, `burger`, `roti` (menus) | 2,4 à 14 m |
| `mcdonard` | `metier_mcdonard.py` (réglages), `chaine_rapide.py`, `garnir_mcdonard.py` | une chaîne, par clé de boutique (T1390) | 3,5 à 14 m |
| `quik` | `metier_quik.py` (réglages et pièces), `chaine_rapide.py`, `garnir_quik.py` | une chaîne, par clé de boutique (T1391) | 3,5 à 14 m |
| `kinq` | `metier_kinq.py` (réglages), `chaine_rapide.py`, `garnir_kinq.py` | une chaîne, par clé de boutique (T1392) | 3,5 à 14 m |
| `kfd` | `metier_kfd.py` (réglages et pièces), `chaine_rapide.py`, `garnir_kfd.py` | une chaîne, par clé de boutique (T1393) ; 20 bd Montmartre (T1482) | 3,5 à 14 m |
| `asiatique` | `metier_asiatique.py`, `garnir_asiatique.py` | `japon`, `chine`, `vietnam`, `grillades` : 4 décors (2 pour les grillades) | 2,4 à 14 m |
| `salonthe` | `metier_salonthe.py`, `garnir_salonthe.py` | `salon` (tables, gâteaux), `marchand` (boîtes, vrac, sans siège) : 4 décors chacun | 2,4 à 14 m |
| `vetements` | `metier_vetements.py`, `garnir_vetements.py` | `femme`, `maille`, `homme`, `enfant` | voir `metier_vetements.py` |
| `beaute` | `metier_beaute.py`, `garnir_beaute.py` | `parfum`, `savon` (`ongles` à part) | voir `metier_beaute.py` |
| `hotel` | `metier_hotel.py`, `garnir_hotel.py` | `salon` | voir `metier_hotel.py` |
| `bazar` | `metier_bazar.py`, `garnir_bazar.py` | `bazar` (petits prix), `tabac` (buraliste) ; 6 variantes | 2,4 à 14 m |
| `souvenirs` | `metier_souvenirs.py`, `garnir_souvenirs.py` | `souvenirs` ; 2 salles, 6 vitrines, 12 variantes | 2,4 à 14 m |
| `telephones` | `metier_telephones.py`, `garnir_telephones.py` | `telephones`, `televiseurs` ; 2 salles, 4 genres (téléphones, réparation, télévisions, ordinateurs), 9 vitrines | 2,4 à 14 m |
| `sport` | `metier_sport.py`, `garnir_sport.py` | `sport` ; 3 salles, 6 genres (course, football, yoga, vélo, montagne, tous sports), 12 vitrines | 2,4 à 14 m |
| `image` | `metier_image.py`, `garnir_image.py` | `image` ; 2 salles, 2 genres (photo, cinéma), 4 vitrines | 2,4 à 14 m |
| `coiffeur` | `metier_coiffeur.py`, `garnir_coiffeur.py` | `salon`, `barbier` : 4 décors chacun | 2,4 à 14 m |
| `maroquinerie` | `metier_maroquinerie.py`, `garnir_maroquinerie.py` | `sacs`, `bagages`, `malles` : 4 décors chacun | 2,4 à 14 m |
| `couture` | `metier_couture.py`, `garnir_couture.py` | `maison`, `mariee`, `atelier` : 4 décors chacun | 2,4 à 14 m |
| `lingerie`, `calecon`, `bas` | `metier_lingerie.py`, `garnir_lingerie.py` | `lingerie`, `calecon`, `bas` : 4 décors chacun | 2,4 à 14 m |
| `maison` | `metier_maison.py`, `garnir_maison.py` | `meubles`, `literie`, `rideaux`, `tapis` : 3 décors | 2,4 à 14 m |
| `table` | `metier_table.py`, `garnir_table.py` | `cuisine`, `cristal`, `porcelaine`, `couteaux`, `argenterie` : 4 décors | 2,4 à 14 m |
| `cave` | `metier_cave.py`, `garnir_cave.py` | `vin`, `eau-de-vie`, `bulles` : 3 décors | 2,4 à 14 m |
| `librairie` | `metier_librairie.py`, `garnir_librairie.py` | `livres`, `papier`, `jeux` : 3 décors | 2,4 à 14 m |
| `quincaillerie` | `metier_quincaillerie.py`, `garnir_quincaillerie.py` | `outils` (deux décors), `clefs` : 3 décors | 2,4 à 14 m |

Largeurs : « 2,4 à 14 m » est la plage des façades relevées et essayées à blanc (sonde), hors de laquelle l'outil refuse. La pharmacie refuse aussi 2,52 à 3,07 m, 3,72 à 4,06 m et 4,91 à 5,04 m (aucun nombre de travées ne tombe à 12 % près).

### Garnir une rue : tout ce qu'il faut

Cette section suffit à garnir une rue avec les métiers du tableau. Toutes les commandes partent de la racine du dépôt.

**Avant de commencer**
- La rue a ses devantures simples (bâties par `Devanture.boutique`). Une façade redessinée à son numéro (`commun/numeros/`) n'est pas relevée : elle se fait à la main. Marche à suivre : « Une façade refaite par numéro » (T1397).
- `git fetch origin` (l'outil monte de lui-même les versions déjà en ligne) et `npm ci` dans `client/` (photos des vitrines) et `server/` (`check` s'arrête sans lui).
- De la marge dans le budget du lieu : l'outil imprime les triangles ajoutés (`+70` aux Mathurins pour deux boutiques) ; `npm run check -- --lieu` refuse un lieu au-dessus de ses bornes. `ATTENTION` à l'écran se lit et se traite.
- Rien à écrire dans la fiche : `--poser` ajoute lui-même `pres`, `pres_coupe` et `tools/lieux/<lieu>/pres.py` s'ils manquent.

### Une rue entière : la commande (T1300)

```
git fetch origin                                                       # les versions déjà en ligne se lisent là
(cd client && npm ci) && (cd server && npm ci)                         # les essais que l'outil lance en ont besoin
python3 tools/map/releves.py <lieu> --dossier tools/map/data --fetch   # la carte brute, hors dépôt, une fois par copie de travail
python3 tools/lieux/commun/pres_auto.py <lieu> --rue                   # tout le reste
```

Rien par numéro, rien à retoucher. Dans l'ordre, `--rue` (`pres_rue.py`) :
0. **tri préalable** (T1350, seul : `--essai`), 2 à 4 min : les essais du lieu tel qu'il est et, pour une rue sans photos, trois boutiques, la coupe, les photos, `t758` ; il arrête avant la pose ce qui refuserait le lieu entier (`peletier` : l'écart de `t758`, trouvé en 3 min 25 s), puis remet les fichiers ;
1. relève les façades, trie, inscrit et bâtit toutes les possibles, coupe le lieu ;
2. passe les vrais essais (`t743`, `t995`, `b1108`). Une boutique refusée pour sa garniture essaie les autres `variante`, douze au plus, **seule** (puis tout repasse) ; refusée pour son mur, ou à bout de garnitures, elle est **laissée de côté** : hors de la fiche, vitrine peinte intacte, raison sous `ecartee` dans `devantures.json`. La rue est alors recoupée d'où elle est partie ;
3. coupe les murs des voisins, passe les essais de raccord et de porte de chaque lieu changé (raison `raccord`), les essais, puis ceux du lieu (`t715`, `t282`, `t556`, `t854`, `t666`) et `lieu.mjs` ;
4. la vue de loin : `pres_coupe.autos` et la photo de chaque pièce ; si rien ne tient sans alourdir le lieu, `VUE DE LOIN IMPOSSIBLE` et la rue garde sa vitrine peinte de loin ;
5. tous les essais encore, avec `t758` et `t1028`, puis le compte et le **temps par étape** (horloge et processeur, `pres_temps.py`).

Un délai dépassé relance les essais seuls, deux fois : ce n'est pas un refus. Une boutique qui fait planter l'outil est laissée de côté (raison `panne`). Pendant les reprises, `t995` ne sonde les murs cachés que de la rue et des lieux recoupés ; la dernière passe les sonde tous.

- **Il s'arrête sans rien écarter** si un essai refuse une boutique déjà livrée ou faite à la main, ou ne nomme aucune boutique : c'est l'outil ou le lieu qui est en cause. Aucune borne n'est dans l'outil : elles sont dans les essais, qu'on n'assouplit pas pour une rue.
- **Refus d'un lieu entier, causes levées (T1351)** : les photos d'une rue ôtent des joues que ses voisins gardaient dans leur vue lointaine (`vues_voisines.py` les leur ôte, après les photos et à chaque coupe d'un voisin ; une face doit rester derrière ou devant, sinon le triangle reste) ; les plats de porte vont au mobilier du pavé de leur boutique ; `t758` compresse son témoin comme l'outil ; un bout `<lieu>/voisin` dans une vue que ce lieu efface tout entière est admis par `t854`. Une rue dont les photos sont faites d'avant ne change qu'à son prochain rebâti.
- **Reprendre une boutique laissée de côté** : `--poser <clé>`, qui efface sa raison, puis `--rue`. Une façade qui a bougé ou changé de commerce est réessayée d'elle-même.
- **Deux rues qui se recoupent ne se posent pas en même temps** : l'une recoupe les murs de l'autre et monte sa version. Liste des couples : « Rues à poser », plus bas.
- Arrêté en route : remettre le lieu et ses voisins à leur état de Git avant de relancer (`tools/lieux`, `shared/lieux`, `client/public/zones`), sinon le départ serait une rue à moitié coupée.
- Ensuite : « Après le bâti », plus bas (l'image, `check`, et tout valider ensemble).

**Étape par étape, ou pour quelques boutiques**

```
python3 tools/map/releves.py <lieu> --dossier tools/map/data --fetch   # 1. une fois par copie de travail : la carte brute, hors dépôt ; rien de publié ne change
python3 tools/lieux/commun/pres_auto.py <lieu>                         # 2. relève les façades et dit, pour chacune, le métier ou le motif du refus
python3 tools/lieux/commun/pres_auto.py <lieu> --poser <clé> …         # 3. inscrit ces boutiques dans la fiche (sans clé : toutes les possibles)
python3 tools/lieux/commun/pres_auto.py <lieu> --batir                 # 4. bâtit leurs paquets, coupe le lieu et ses voisins, refait les vitrines simples
python3 tools/lieux/commun/pres_auto.py <lieu> --retirer <clé> …       # au besoin : ôte une boutique posée et son paquet, rend sa devanture simple
```

- **La 2 écrit un fichier**, `tools/lieux/<lieu>/devantures.json` (le relevé), et rien d'autre : à valider avec la pose, à effacer si l'on ne pose rien.
- **Jamais `lieu.py <lieu> --releve` pour cela** : il retélécharge la carte et rebâtit le lieu publié, parfois sans changer sa version.
- `madeleine` et `opera` se servent du relevé d'un autre lieu (`releve_de`) : télécharger `royale` et `haussmann`. `royale` a sa propre commande : `cd tools/map && python3 zones.py royale --fetch` (non essayée ici). Sans relevé, l'outil s'arrête et dit lequel manque.
- `lieu.py --metier <clé>` refait la pièce partagée : inutile pour poser.

**Ce que l'outil refuse, et quoi faire**
- *Aucune garniture pour « … »* : le métier n'existe pas encore, et aucun intérieur dessiné n'en est assez proche (fleurs, laverie, animaux, billard, bain, auto, garage, sculpture, écran) : la vitrine peinte reste.
- **Métier proche, choisi par l'outil (T1453, accord du propriétaire du 2 janv. pour cette passe)** : un commerce sans garniture à lui prend l'intérieur dessiné le plus proche, par la table `PROCHES` de `garnitures.py` (détail : « Rues à poser »). C'est une approximation voulue. Un fichier de garniture qui réclame le commerce passe toujours avant ; ne pas rattacher boutique par boutique.
- *Cantine asiatique* : les commerces étiquetés `comptoir-japonais` ont déjà la pièce `asiatique`, rien à faire. Seuls ceux que l'outil refuse sous le nom « cantine asiatique » attendent la tâche T1061 : ne pas les rattacher en passant.
- *Pharmacie* : elles sont rangées sous d'autres commerces. **Inscrire sa clé** dans `BOUTIQUES` de `garnir_pharmacie.py` (`moderne` ou `ancien`) **avant** de poser, sinon elle devient une parfumerie. Relire la liste de la commande 2 : toute enseigne de pharmacie doit y dire `pharmacie`.
- *Boutique d'angle* : plus rien à vérifier au plan. L'outil mesure la profondeur libre avant l'autre rue et refuse s'il manque de la place (il en faut 3 m).
- *Coin de rue : sa salle croise celle de …* (T1063) : une boutique d'angle a deux ou trois façades, et leurs salles de 3 m se traverseraient dans l'immeuble. L'outil garde celles déjà posées, puis la plus large ; le pan coupé garde sa vitrine peinte. Rien à faire.
- *Mur qu'on ne peut pas ôter*, ou `LAISSÉE DE CÔTÉ` pendant `--batir` : la boutique garde sa devanture simple, la rue continue.
- *Trop étroite ou trop large* : 2,4 à 14 m, et les trois plages de la pharmacie.
- *Faite à la main*, *à part* : on n'y touche jamais.
- *La façade a changé depuis la pose* (T1064). Déplacée, élargie, ou commerce changé : `--batir` refuse et la nomme, `--poser <clé>` met la fiche à jour et le dit ; un commerce changé y reçoit aussi la `variante` du nouveau métier. Disparue du relevé : la fiche la garde et l'outil le dit à chaque pose ; elle ne sort que par `--retirer <clé>`.

**Après le bâti**
1. Regarder chaque boutique à 3 m, de face et des deux biais, HD coupée puis montrée (`__game.presZones(false|true)`), **les rues voisines affichées** (`__game.zones()` : état `ouverte`) : un mur voisin ne se voit que de biais, et si sa rue est là. Un défaut se corrige dans l'outil, jamais au cas par cas ; puis reprendre à la commande 4.
   - Caméra libre : elle efface ce qui la sépare du joueur et montre des murs creux. Mettre `SUJET.value.w = 0` (`src/decor/efface.ts`) et photographier dans `avecTrame(false, …)` (`src/decor/devant.ts`) ; après `presZones`, quelques `imageDesZones` avant la photo, sinon la HD y est encore. Avant et après dans la même session.
   - Façade d'une rue de côté, hors de l'aire de jeu : poster le joueur devant la façade voisine, sinon le lieu se referme.
   - Mettre côte à côte les boutiques d'un même métier : deux hôtels se copiaient, seul l'essai `t995` l'a vu.
   - `npx vitest run t743` avant de croire la rue finie : l'outil pousse d'au plus 24 cm la pièce de laiton qui renvoie le soleil, et la laisse en étoile blanche s'il n'y arrive pas (cinq boutiques sur 16 aux Mathurins) ; `--batir` la nomme alors (`ATTENTION … garde une étoile de soleil`). Remède : une autre `variante` de la boutique dans `fiche.json`, puis `--batir` ; `--poser` ne retouche la `variante` d'une boutique déjà inscrite que si son commerce a changé.
2. `cd client`, puis `npm run check -- --lieu <lieu>` (et chaque voisin monté de version), `npx vitest run garnitures t736 commerces` (les autres essais des boutiques et des lieux sont passés par `--rue`), `node test/docs.mjs`.
3. Valider ensemble la fiche, `pres.py`, `devantures.json`, `simple.json`, les paquets et les versions des voisins.

Temps mesurés : « Une nouvelle rue : temps », plus bas. Essai d'une pose sur une adresse : `python3 tools/lieux/commun/banc_metier.py --adresse <lieu> <clé>`. Un métier neuf ne s'inscrit dans aucun lieu : sa pose vient après, rue par rue.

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

**Une autre boutique** : une recette dans `tools/lieux/<nom>/pres.py` ; une ligne de `paquet.pres` (`cle`, `version`, `x`, `y`, `nx`, `ny`, `demi`, `haut` : plafond de la pièce ; `devant`, facultatif, 1,3 m par défaut : jusqu'où la devanture simple s'efface côté rue, 1,6 au Café Madeleine pour son store et sa terrasse, 2,9 au Village Madeleine et au Week-end ; `drapeau`, facultatif : hauteur jusqu'où elle s'efface en avant du mur, T971 ; `perce`, `clair` et `garde`, facultatifs, T1396 : voir « Posé à la main ») ; les maillages qui cèdent dans `paquet.pres_coupe` : `entiers` (triangle par triangle), `tailles` (murs coupés aux côtés et au plafond), `fonds` (toile cachée derrière ces murs, sur toute sa hauteur). Le lieu change de version.

**Les bouts et la teinte (B1108)**, à vérifier à chaque adresse :
- **Le retour de chaque bout entre de 3 cm dans la pierre voisine**, du sol au haut du bandeau. La pierre n'est pas partout au même fond : à zéro rue du Havre, rue Vignon et boulevard Malesherbes, à 6 ou 7 cm derrière la façade rue d'Amsterdam (`PIERRE`), où des retours arrêtés à 3 cm laissaient voir le ciel. Le bout des moulures se ferme aussi (`A.face`). Essai : `b1108-retours.test.mjs` lit toutes les adresses de `pres`, une nouvelle y entre seule ; il ne voit ni les moulures ni un jour de moins de 5 cm de haut.
- **Les teintes se règlent sur photo**, HD éteinte puis allumée à la même pose, jamais d'après le RVB de la fiche : l'affichage éclaircit les tons sombres. Comparer sous le même ciel, **nuages arrêtés** : une ombre de nuage qui passe entre les deux photos les fait croire différentes (T901 ; rue Tronchet la simple et la HD pâlissent ensemble, ailleurs le lambrequin simple ne bouge pas).
- **L'enseigne reprend `LETTRES` de `enseignes_rue.py`** (graisse, espacement) et la hauteur de lettre du simple : sinon le nom change de largeur à l'échange.
- **Dessous de store** : le faire suivre la pente. À plat, il dépasse sous la joue et y ouvre un cran, vu de côté ; les deux Paulo ont ce même dessin (lu dans leurs recettes, pas photographié), non repris.

| | Triangles | Octets | Textures | Appels |
|---|---|---|---|---|
| Théma | 5 842 | 223 948 | 3,88 Mio | 2 |
| Edenne | 4 346 | 166 012 | 3,88 Mio | 2 |
| Paulo (v1, avant T741) | 5 968 | 197 624 | 3,88 Mio | 2 |
| Paulo, bd Malesherbes (T742) | 5 987 | 78 184, plus le métier (131 132) | 3,34 Mio, dont métier 1,95 | 3 |
| Le Roi du Pot-au-Feu, rue Vignon (T750) | 5 984 | 65 484, plus le métier (184 220) | 3,48 Mio, dont métier 1,95 | 3 |
| Land&Donkeys, rue d'Amsterdam (T745) | 5 613 | 86 684, plus le métier (131 132) | 3,34 Mio, dont métier 1,95 | 3 |
| Café Madeleine, rue Tronchet (T900, v3) | 5 985 | 134 748, plus le métier (390 904) | 3,72 Mio, dont métier 2,19 | 3 |
| Michel Croizel, rue Tronchet (T900, v3) | 5 520 | 64 804, plus le métier (380 720) | 3,96 Mio, dont métier 2,43 | 3 |
| Saint Jamais, rue Tronchet (T900, v3) | 5 731 | 64 720, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Centrale d'Optique, rue Tronchet (T901, v2) | 5 541 | 62 948, plus le métier (245 008) | 3,96 Mio, dont métier 2,43 | 3 |
| Pierre Cuvex, rue Tronchet (T901) | 5 894 | 181 988, plus le métier (300 576) | 3,96 Mio, dont métier 2,43 | 3 |
| Caramel, rue Tronchet (T901) | 5 328 | 135 372, plus le métier (236 440) | 3,99 Mio, dont métier 2,56 | 3 |
| Kuiten, rue Tronchet (T931, T934) | 4 758 | 94 372, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Cosy, rue Tronchet (T931, T934) | 5 845 | 146 216, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Village Madeleine, rue Tronchet (T931) | 5 999 | 189 488, plus le métier (390 904) | 3,72 Mio, dont métier 2,19 | 3 |
| Petit Gâteau, rue Tronchet (T962) | 5 990 | 144 952, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Kikks Junior, rue Tronchet (T962) | 5 972 | 142 524, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Jacadit, rue Tronchet (T962) | 5 363 | 141 096, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Le Week-end, rue Tronchet (T971) | 5 996 | 119 132, plus le métier (390 904) | 3,72 Mio, dont métier 2,19 | 3 |
| Rubber D, rue Tronchet (T971) | 4 801 | 107 108, plus le métier (300 576) | 3,96 Mio, dont métier 2,43 | 3 |
| Arthus, rue Tronchet (T971) | 5 376 | 141 476, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Étame, rue Tronchet (T991, T1010) | 5 813 | 167 284, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| Aubaine, rue Tronchet (T991, T1010) | 4 098 | 153 468, plus le métier (370 892) | 3,97 Mio, dont métier 2,31 | 3 |
| Sophie-flore, rue Tronchet (T991, T1010) | 5 940 | 194 252, plus le métier (370 892) | 3,84 Mio, dont métier 2,31 | 3 |
| McDonard's, Champs-Élysées (T1396) | 5 973 | 76 436, plus le métier (176 716) | 3,51 Mio, dont métier 2,43 | 3 |
| Quik, Champs-Élysées (T1454) | 5 517 | 57 452, plus le métier (191 248) | 3,51 Mio, dont métier 2,43 | 3 |
| Quik, boulevard des Italiens (T1456) | 5 871 | 75 584, plus le métier (191 248) | 3,99 Mio, dont métier 2,43 | 3 |
| McDonard's, rue de Rivoli, sous les arcades (T1399) | 5 077 | 57 144, plus le métier (176 716) | 3,95 Mio, dont métier 2,43 | 3 |
| **Posées toutes seules** (T995), rue Tronchet, quatorze | 1 331 à 5 897 | 13 880 à 26 428, plus le métier (370 892 ou 246 932) | celles du métier : 2,31 ou 1,95 Mio | 2 |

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
- **Condition, comme T743** : la lumière est celle de l'arrivée ; un monde qui la change ferme les lieux. Le Grand Prix la change sans fermer : de son entrée à sa sortie, aucune devanture HD n'est montrée, chargée ni assemblée, dans aucun lieu (`gelerPres`, `zones/zones.ts`, appelé par `jeu/gp.ts` avant le soir et après le retour du jour) ; un chantier en cours est abandonné, la vitrine peinte reste. Elles reviennent ensuite avec la lumière de la place (T1303, tenu par `t1303-gp-devantures.test.mjs`). Ses cinq lieux peuvent donc en porter.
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
5. **Sonder ses poses** (B1230) : `python3 tools/lieux/commun/banc_metier.py --adresse <lieu> <clé>`, quelques secondes, sans navigateur. À lancer dès l'étape 3, avant de cuire ; « rien », ou chaque ligne regardée en jeu.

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
Métier prêt, sans adresse (29 déc.) : `metier-vetements-v2.txt`, 50 pièces, 10 384 triangles, 370 892 octets, atlas 704 × 608 de 2,31 Mio (`tools/lieux/commun/metier_vetements.py`). Environ 100 boutiques le porteront : il se décline par les panneaux, les couleurs de la salle et les pièces.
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

**Budget** : une boutique de 11 m tient deux mannequins, quatre bustes, un portant, une table, une cabine et une glace (4 483 triangles dedans, sur 4 500) ; compter un second portant à la place d'un mannequin. Étroite : 2 778.

**Une cabine s'ouvre sur un passage (T850)** : 0,8 m libres devant son rideau, jamais derrière le comptoir (il occupe `d` = -1,66 à -2,23). Le `None` des panneaux va à la cabine ou à la glace ; derrière le comptoir, un panneau. `caisse` tient 0,43 m du côté de son vase et 0,33 m de l'autre : rien de posé là.

**À part** : `MATIERES` (9 bandes) et `COULEURS` (2 bandes) prennent 11 des 12 bandes d'un atlas d'adresse. Ôter les tissus que ses pièces ne portent pas ; `VE.peindre(A)` saute les motifs absents. Essai de bâti (sans photo) : 3,88 Mio de textures sur 4.

**Au soleil (B1087)** : mannequins, bustes, chapeaux, sacs de cuir, souliers, poufs et suspensions sont fermés tout autour et peuvent être tournés. Les vêtements des portants, piles, étagères, cabines, tables, cubes et sacs de papier n'ont pas de dos. Jamais essayé au soleil.

**Défauts** : bras et manches à cinq pans, mains en fuseau sans doigts, visibles de très près ; reflet de la glace peint, donc fixe ; estrade `chene` sur sol `chene` : son bord ne se voit pas ; panneaux un peu flous à 3 m de biais ; les rayures d'une bande ne courent que dans un sens (la hauteur est la lumière), donc pas de tissu à fleurs. `tennis`, `souliers` : blocs fermés, sans ouverture pour le pied ni semelle d'une autre couleur, visible à moins de 1 m.

### Le café et le salon de thé (T778)
Pas encore d'adresse : `metier-cafe-v2.txt`, 38 pièces, 10 341 triangles, 390 904 octets, atlas de 2,19 Mio (`tools/lieux/commun/metier_cafe.py`). Le paquet est près des 400 000 octets : une pièce de plus se paie d'une autre, ou va dans la recette de l'adresse.
- **Trois genres, un atlas.** Café au zinc : damier, lambris vert, miroir et sirops, percolateur, guéridons, rotin tressé vert et crème. Coffee shop : lames et tasseaux de chêne, zelliges, machine et moulin, ardoise. Salon de thé : papier sauge, niches à théières, fauteuils, gâteaux.
- **Mur du fond choisi morceau par morceau** : `murs=((s0, s1, 'zinc' | 'coffee' | 'salon', départ),)`, large de 2,84, 2,76 et 2,68 m ; plus long, il repart en miroir. Le reste est un mur nu (`ton`), à garnir de `carte`, `horloge`, `cadre`, `journaux`, `etagere-*`, posés à `d` = `CA.FOND` pour les étagères, `CA.PLAT` pour ce qui est plat (à `FOND`, une horloge ou un cadre flotte à 10 cm du mur, B1230). Deux cafés voisins : ni le même morceau, ni le même comptoir.
- **Salle** : `CA.salle(A, comptoir=(s0, s1), facade='zinc' | 'chene' | 'metro', dessus='zinc' | 'c-marbre', murs=…, ton='c-creme', lambris=('vert', 1.05) ou None, sol='carreau' | 'chene', banquettes=((s0, s1),), coussins=(…))`, avant les pièces.
- **Tables** : `CA.dresser(s, d, table, gauche, droite, milieu, jeu)` rend la table, ses chaises face à elle et ce qui est dessus (T850 : elles lui tournaient le dos). **Une chaise posée à la main a son dossier vers le fond à 0° : à gauche d'une table, +90 ; à droite, -90.** Un dossier va jusqu'à 0,8 m du milieu de la table (0,93 pour `fauteuil`) : deux tables à 1,65 m au moins si leurs chaises se tournent le dos. `tabouret` à `d` = -1,20, sinon son repose-pied entre dans la barre du comptoir ; `plante-tombante` au ras du bord (`d` = le bord − 0,085), ses tiges passent devant. Hauteurs : `CA.T` sur la table, `CA.C` sur le comptoir, 1,95 pour une lampe. Le comptoir tient de `d` = -2,2 à -1,55 : pièces vers -1,85.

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

`tools/lieux/commun/metier_bijoux.py`, métier `bijoux` : grands joailliers, horlogers, bijoutiers de quartier, montres à petit prix. Première rue : Pierre Cuvex (T901), au soleil. `metier-bijoux-v2.txt`, 49 pièces, 7 415 triangles, 300 576 octets.

- **Ce qui se lit** : à 8 m, niches éclairées ou rayons de montres, étal cerclé de laiton, lustre ou pendules ; à 3 m, bustes, plateaux, montres, comptoir éclairé.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `feutre` (boiseries vertes à filets dorés, niches, acajou, velours nuit) et `clair` (mur pâle, rayons de montres, marbre, laque blanche). Le mur peint fait 4,14 m par style, lu en aller et retour depuis `depart`.
- **`salle`** : `etals` [(s0, s1)], tables de vitrine, dessus à `ETAL` (0,86 m) ; `dossiers` [(s0, s1, z)], écran tendu derrière un étal ; `comptoirs` [(s0, s1)], vitrines-comptoirs garnies et éclairées, dessus à `COMPTOIR` (1,06 m) ; `cotes=False`, murs de côté unis, à garnir de pendules.
- **Deux voisines différentes** : changer de style, puis `depart`, `cotes`, l'écran, et la marchandise de tête (bustes, gradins de montres ou bracelets).
- **Contraste** : buste sombre devant l'écran clair, montres sur velours. Clair sur clair, la marchandise disparaît à 3 m (premier essai).
- **L'éclat** : un bijou est plus petit que la maille de la lumière cuite ; `luit` impose la lumière de chaque facette. L'or, l'argent et l'or rose sont des couleurs passées en métal (`METAL`). Aucun programme nouveau.
- **Façade au soleil (B1087)** : poser `pendule-*-soleil` ou `applique-soleil` à 180° au même endroit : mêmes points, normale vers le fond. Vérifié par le calcul ; Pierre Cuvex, au soleil, prend l'autre voie, `au_soleil` (« Rue Tronchet »).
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
| `socle-1`, `socle-2`, `socle-3` | 18 | 0,24 × 0,10 × 0,20 | cubes de velours de 10, 20 et 32 cm : `ETAL + 0.32` sur le troisième, pas 0,30 (T850) |
| `socle-clair-1`, `socle-clair-2`, `socle-clair-3` | 18 | 0,30 × 0,09 × 0,20 | cubes blancs de 9, 19 et 30 cm |
| `gradin-velours`, `gradin-suede` | 44 | 0,84 × 0,24 × 0,38 | trois marches de 8, 16 et 24 cm |
| `colonne`, `colonne-claire` | 377 | 0,52 × 1,92 × 0,42 | vitrine haute, se voit de tous les côtés ; acajou pour `feutre`, laque blanche pour `clair` |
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

### Les chaussures (T840)

`tools/lieux/commun/metier_chaussures.py`, métier `chaussures` : bottiers, chausseurs, boutiques de baskets. Première rue : Caramel (T901), au soleil.

- **Ce qui se lit** : à 8 m, les rayons du sol au plafond et leurs filets de lumière ; à 3 m, les souliers de la vitrine, le fauteuil ou le banc d'essayage, la glace basse, les boîtes.
- **La chaussure** : `forme` bâtit une coque ouverte (semelle, talon, doublure jusqu'au fond, languette, nœud ou bride) sur huit formes (`FORMES`). Sa peau est une image dépliée de 96 × 40 texels (`peau`) : du talon à la pointe en abscisse, de la semelle au col en ordonnée, la doublure et les petites couleurs au-dessus. Un modèle de plus : une ligne dans `MODELES`, une place dans l'atlas.
- **La peau porte sa lumière** : une image ne reçoit pas la lumière cuite. Un soulier noir y est peint gris, ses reflets avec.
- **Le mur du fond** : les mêmes chaussures, photographiées hors ligne par `cliche`. Panneaux `souliers`, `bottes`, `baskets`, `courses` (1,24 m) et `cartons` (0,50 m) ; `None` laisse 1,24 m de mur, un `~` au bout retourne l'image. `salle` ajoute en volume tiroirs, montants et bandeau : le plafond est à 2,95 m au plus, 2,57 m au moins.
- **`salle`** : `mur`, `meuble`, `sol`, `estrade`, `tapis` en changent l'ambiance ; dessus de l'estrade à `VITRINE` (0,36 m), marches des gradins à +0,12, +0,27 et +0,42.
- **Deux voisines différentes** : cuir et noyer contre toile et laque, autres panneaux, gradins contre podiums et cubes, autre modèle en tête.
- **Format** (m, le long de la façade) : `estrades=((s0, s1),)`, une par vitrine, jamais devant la porte ; `comptoir=(s0, s1)`, un seul, ou `None` ; `tapis=(s0, s1, d0, d1, matière)`, un seul, `d0` au fond, `d1` vers la rue.
- **Sens des sièges** : le fauteuil et le banc regardent la rue à 0° ; le repose-pied du tabouret pointe vers le client, la glace basse vers le siège.
- **Rayons de côté** : `etagere-bottier` et les `mur-*` se posent contre un mur (90° à gauche, -90° à droite). Le bas de l'autre flanc et le dos des languettes n'y sont pas bâtis : jamais de dos.
- **À part** : `Atelier(…, {**CH.MATIERES}, {**CH.COULEURS}, …, chaud=CH.CHAUD, **CH.ATLAS)`, puis `CH.peindre(A)`, `CH.salle`, `CH.poser`. Non essayé.

| Pièces | Triangles | Largeur × hauteur × profondeur de la première (m) | Quoi |
|---|---|---|---|
| `richelieu`, `derby`, `mocassin`, `boucle` | 122 à 134 | 0,29 × 0,11 × 0,08 | souliers de ville, une chaussure par pièce |
| `bottine`, `chelsea` | 122 à 134 | 0,29 × 0,22 × 0,08 | bottines à lacets, à élastiques |
| `escarpin`, `babies` | 126 à 138 | 0,26 × 0,14 × 0,07 | talon aiguille ; bride et boucle |
| `course-corail`, `course-bleue`, `course-menthe`, `ville-blanche`, `ville-rose`, `toile` | 124 | 0,29 × 0,13 × 0,09 | baskets basses |
| `montante-rouge`, `montante-noire` | 124 | 0,28 × 0,18 × 0,08 | baskets montantes |
| `presentoir-course`, `presentoir-escarpin` | 196 à 198 | 0,30 × 0,35 × 0,14 | tablette inclinée et sa chaussure |
| `fauteuil-cuir`, `fauteuil-vert` | 356 | 0,76 × 0,84 × 0,75 | fauteuil club |
| `tabouret-noyer`, `tabouret-clair` | 146 | 0,39 × 0,43 × 0,70 | tabouret du chausseur, repose-pied incliné |
| `banc-toile`, `banc-cuir` | 214 | 1,30 × 0,47 × 0,44 | banc d'essayage |
| `miroir-bas`, `miroir-clair`, `miroir-pied` | 40 | 0,52 × 0,57 × 0,29 | glaces penchées, reflet peint ; 1,61 m pour la troisième |
| `gradins-noyer`, `gradins-blancs`, `gradins-bouleau` | 24 à 70 | 0,90 × 0,42 × 0,61 | trois marches, deux pour le bouleau |
| `podium-noyer`, `podium-blanc`, `podium-haut` | 90 à 126 | 0,57 × 0,16 × 0,56 | ronds de 16, 10 et 34 cm de haut |
| `cube-corail`, `cube-canard`, `cube-noyer` | 20 | 0,36 × 0,30 × 0,36 | cubes de 30, 20 et 28 cm |
| `table-basse`, `table-bouleau` | 48 | 0,90 × 0,42 × 0,50 | dessus à `TABLE` |
| `boites-maison`, `boites-crues`, `boites-vives` | 60 à 100 | 0,36 × 0,46 × 0,23 | piles de quatre, trois et cinq boîtes |
| `boite-maison`, `boite-vive` | 214 à 216 | 0,37 × 0,22 × 0,34 | boîte ouverte, papier de soie, une chaussure |
| `cirage`, `embauchoirs`, `chausse-pieds` | 186 à 316 | 0,42 × 0,12 × 0,12 | le nécessaire du bottier |
| `cadre-patron`, `affiche-course` | 12 | 0,50 × 0,66 × 0,02 | au mur, le dos à `d` = 0 |
| `etagere-bottier` | 1 024 | 1,30 × 2,20 × 0,32 | rayonnage de mur, seize souliers |
| `mur-corail`, `mur-canard` | 814 | 1,50 × 1,80 × 0,17 | seize baskets sur tablettes, à 0,30 m du sol |
| `caisse`, `sacs-papier`, `spots`, `suspension-laiton`, `suspension-jaune` | 74 à 196 | 0,74 × 0,44 × 0,22 | repris des vêtements ; suspensions à z = 2,15, spots à 2,94 |

Défauts laissés : les reflets de la vitre tachent les murs de côté unis et le devant du comptoir blanc ; pointes et lacets à facettes, visibles à moins de 50 cm ; deux pans `cartons` voisins se ressemblent, même retournés ; vu à l'ombre seulement, jamais sur une façade au soleil.

### Opticiens (T841)

`tools/lieux/commun/metier_opticien.py`, métier `opticien` : enseignes claires, lunetiers de quartier, créateurs. Première rue : Centrale d'Optique (T901), à l'ombre.

- **Ce qui se lit** : à 8 m, le mur de montures rétroéclairé, la monture géante pendue, l'échelle de lecture ; à 3 m, présentoirs, têtes à lunettes, gradins, table de vente et sa chaise ; à 1 m, chaque monture a deux cercles ouverts, un pont, deux branches et un éclat sur le verre.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `clair` (rayons blancs et corail, miroirs, laque) et `lunetier` (noyer, bleu canard, petits tiroirs, échelle peinte). Le mur peint fait 3,45 m par style, repris du début au bout depuis `depart`, jamais à l'envers : il porte des lettres.
- **`salle`** : `etals`, `dossiers`, `comptoirs` comme les bijoux (`ETAL` 0,86 m, `COMPTOIR` 1,06 m). Au fond, les tiroirs avancent de 32 cm sous `MEUBLE` (0,92 m) : on y pose une tête ou une plante ; `meuble=False` les retire.
- **Garnir** : `rangee(noms, s, pas, d, z)`, une file de montures ; `portee(nom, 'bas' | 'moyen' | 'haut', s, d, z)`, une monture sur son pied ; `totem_garni('clair' | 'bois', s, d, z, noms)`, quatre montures au plus, les branches de part et d'autre de la planche. Une monture seule se pose à plat sur ses branches ; elle fait 14 cm de fond : sur un gradin centré à `d` = -0,42, les files vont à `d` = -0,175, -0,345 et -0,515. Le gradin des bijoux (marches de 12,5 cm) est trop court pour elle.
- **Deux voisines différentes** : changer de style, puis `depart`, la monture géante, et la marchandise de tête (gradin, totem, têtes, affiche).
- **Sièges** : dossier vers la rue, table ou bureau derrière, donc à un `d` plus petit : ils se regardent.
- **Façade au soleil (B1087)** : `echelle-murale-soleil`, `affiche-soleil`, `applique-soleil`, posées à 180° au même endroit. Pas vues dans une rue au soleil.
- **À part** : `MATIERES`, `COULEURS`, `ATLAS` et `peindre(A)`, comme les bijoux.

| Pièces | Triangles | Largeur × hauteur × profondeur de la première (m) | Quoi |
|---|---|---|---|
| `vue-ronde-or`, `vue-ronde-ecaille`, `vue-panto-miel`, `vue-panto-verte`, `vue-carree-noire`, `vue-papillon-rouge`, `vue-fine-bleue`, `vue-hexa-argent`, `vue-large-cristal` | 52 à 112 | 0,12 × 0,05 × 0,14 | de vue, cercles vides |
| `sol-aviateur-or`, `sol-aviateur-feu`, `sol-carree-noire`, `sol-papillon-ecaille`, `sol-ronde-bleue`, `sol-large-rouge`, `sol-large-blanche` | 92 à 128 | 0,14 × 0,05 × 0,14 | solaires, cinq teintes de verre |
| `porte-bas`, `porte-moyen`, `porte-haut` | 44 | 0,08 × 0,10 × 0,07 | pied de laiton et son nez, monture à 7, 14 et 22 cm |
| `totem-clair`, `totem-bois` | 100 | 0,20 × 0,68 × 0,14 | présentoir penché, quatre nez |
| `tete-claire`, `tete-corail`, `tete-bleue`, `tete-ivoire` | 328 à 356 | 0,18 × 0,37 × 0,21 | têtes et leurs lunettes |
| `etuis-1`, `etuis-2` | 84, 56 | 0,18 × 0,13 × 0,08 | piles d'étuis fermés |
| `etui-ouvert-1`, `etui-ouvert-2` | 154, 146 | 0,17 × 0,10 × 0,11 | étui ouvert, monture pliée |
| `echelle` | 110 | 0,38 × 0,84 × 0,24 | échelle de lecture sur pied |
| `echelle-murale`, `affiche` | 14 | 0,38 × 0,57 × 0,05 | murales ; `-soleil` : voir plus haut |
| `affiche-table` | 26 | 0,28 × 0,42 × 0,20 | portrait dessiné, à poser |
| `boite-essais` | 40 | 0,36 × 0,22 × 0,31 | verres d'essai, couvercle relevé |
| `geante-ecaille`, `geante-corail` | 164, 172 | 0,78 × 0,90 × 0,15 | à z = 2,05, plafond à 2,95 |
| `socle-1`, `socle-2`, `socle-3`, `socle-bois-1`, `socle-bois-2` | 18 | 0,30 × 0,10 × 0,24 | cubes de 10, 22, 36, 10 et 24 cm |
| `gradin-clair`, `gradin-velours` | 44 | 0,84 × 0,24 × 0,51 | trois marches de 8, 16 et 24 cm, 17 cm de fond |
| `table` | 62 | 1,30 × 0,75 × 0,65 | table de vente |
| `chaise-corail`, `chaise-bleue` | 169 | 0,45 × 0,83 × 0,49 | le dossier vers la rue |
| `plante` | 128 | 0,34 × 0,50 × 0,33 | en pot blanc |
| `bureau`, `fauteuil`, `miroir`, `orchidee`, `rampe`, `suspension`, `applique` | 74 à 262 | voir les bijoux | pièces du métier `bijoux` |

**Mesures** (`banc_metier.py`) : 57 pièces, 245 008 octets, atlas 704 × 640, 2,43 Mio. Démonstration de 4,6 m : 4 079 triangles dedans, 4 429 en tout ; de 10,6 m : 4 483 et 4 979 ; 3,41 Mio chacune. Une tête coûte autant que trois montures ; le mur peint porte le nombre.

**Défauts** : les montures des murs sont peintes, plates de biais et de près ; au-delà de 3,45 m le mur se répète, donc l'échelle peinte aussi : trois fois autour d'une boutique de 4,6 m, ne pas ajouter `echelle` devant l'une d'elles ; les fils de métal n'ont pas de tranche ; les bouts du comptoir vitré sont pleins, comme aux bijoux. Les pièces ont été vues de près au banc (29 déc.), sauf `rampe`, `suspension` et `applique`, reprises des bijoux et vues ici de loin, et les `-soleil`, vues nulle part.

### Les halls d'hôtel (T842)

`tools/lieux/commun/metier_hotel.py`, métier `hotel` : grands hôtels et petits hôtels de charme. Aucune adresse encore ; vu au banc seulement. C'est un salon vu à travers la vitre, pas un étalage.

- **Ce qui se lit** : à 8 m, l'escalier rouge entre deux rideaux ou la porte d'ascenseur en laiton, le lustre, le casier à clés ; à 3 m, comptoir, sièges, bouquet, lampes, damier ou parquet.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `palace` (damier de marbre, boiseries crème et or, comptoir d'acajou) et `charme` (parquet, papier peint bleu-vert, bibliothèque, comptoir à tasseaux). Le mur peint fait 4,14 m par style, lu en aller et retour depuis `depart`. Au palace, un miroir en arche de 1,62 m revient tous les 4,14 m : `depart` se règle pour que le `casier` tombe entre deux (démonstration large : 2,9 et s = 9,05).
- **`salle` d'abord** : elle s'appelle avant toute autre matière du dedans (le dallage se règle sur la première), donc avant `poser` ; sinon l'outil s'arrête et le dit.
- **`salle`** : `comptoirs` [(s0, s1)], dessus à `COMPTOIR` (1,18 m), de d −2,45 à −1,95, le réceptionniste derrière ; `tapis` [(s0, s1, d0, d1)] : ce qui est dessus se pose à `TAPIS`, et non à `SOL`.
- **L'axe de la porte** : `baie` (l'escalier peint en perspective) avec guéridon, bouquet et lustre devant, ou `ascenseur`. Laisser 0,7 m libre jusqu'à lui et jusqu'au comptoir.
- **Sièges** : ouverts vers la rue à 0° ; un angle positif les tourne vers la droite, négatif vers la gauche. Ils regardent leur table.
- **Deux voisins différents** : changer de style, puis `depart`, ce qui est dans l'axe, et les sièges.
- **Façade au soleil (B1087)** : poser les pièces murales en `-soleil`, à 180° au même endroit. Non essayé dans une rue au soleil.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) | Quoi |
|---|---|---|---|
| `lustre` | 550 | 0,88 × 0,87 × 0,92 | cristal et dix bougies, à z = 2,2, plafond à 2,95 |
| `grand-bouquet` | 632 | 0,64 × 1,02 × 0,61 | pivoines en vase, à `TABLE` sur le guéridon |
| `gueridon` | 289 | 1,00 × 0,76 × 1,00 | marbre et acajou |
| `baie` | 164 | 1,85 × 2,47 × 0,17 | murale ; escalier et rideaux |
| `ascenseur` | 167 | 1,26 × 2,27 × 0,12 | murale ; laiton, cadran d'étages |
| `casier` | 210 | 1,36 × 0,96 × 0,16 | mural, à z = 1,45 |
| `colonne` | 202 | 0,40 × 2,85 × 0,40 | marbre, du sol au plafond |
| `canape-rouge`, `canape` | 412, 532 | 1,60 et 1,90 × 0,84 × 0,85 | deux et trois places |
| `bergere`, `club` | 318, 191 | 0,65 × 1,06 × 0,67 ; 0,65 × 0,78 × 0,63 | fauteuils |
| `table-basse` | 424 | 0,78 × 0,67 × 0,78 | garnie : livres, tasses, fleurs |
| `chariot`, `bagages` | 404, 186 | 1,04 × 1,77 × 0,54 ; 0,79 × 0,60 × 0,35 | les bagages à z + 0,2 sur le chariot, même angle |
| `reception` | 217 | 0,79 × 0,07 × 0,27 | sonnette, registre, clés, à `COMPTOIR` |
| `lampe-or`, `lampe-terre` | 212 | 0,34 × 0,54 × 0,33 | lampes de comptoir |
| `lampadaire`, `suspension` | 180, 150 | 0,46 × 1,63 × 0,47 ; 0,43 × 0,85 × 0,43 | la suspension à z = 2,1 |
| `palmier`, `plante` | 348, 272 | 0,83 × 1,68 × 0,88 ; 0,60 × 1,27 × 0,42 | en pot |
| `pendules` | 234 | 1,10 × 0,30 × 0,04 | murales, trois fuseaux, sans nom de ville |
| `tableau-jardin`, `tableau-formes`, `tableau-mer` | 18 | 0,72 × 0,92 ; 0,66 × 0,84 ; 1,10 × 0,84 | muraux ; sur un mur de côté, à 90° et s = 0,062 (gauche) ou -90° et s = largeur - 0,062 (droite) : plus près du bord, le mur les cache |

**Mesures** (`banc_metier.py`) : 32 pièces, 273 924 octets, atlas 704 × 640, 2,43 Mio. Démonstration de 4,8 m : 2 993 triangles dedans, 3 343 en tout ; de 10,8 m : 4 410 et 4 904 ; 3,41 Mio chacune.

**Défauts** : au-delà de 4,14 m, le mur du fond se répète en miroir ; l'escalier et le miroir sont peints, sans parallaxe ; les corolles du bouquet et les deux tons des coussins montrent leurs facettes à moins de 1 m ; un grand mur uni près de la vitre prend les reflets de la rue en taches : y mettre un tableau ou une plante.

### L'épicerie, le primeur et le bio (T843)
Pas encore d'adresse : `metier-epicerie-v1.txt`, 37 pièces, 10 182 triangles, 380 280 octets, atlas de 2,56 Mio (`tools/lieux/commun/metier_epicerie.py` ; les fruits : `fruits_peints.py`, quinze espèces). Le paquet est près des 400 000 octets : une pièce de plus se paie par une pièce de moins.
- **Se lit de loin** par l'étal penché et ses taches de couleur, les rayons pleins, les jambons pendus ; à 3 m par les ardoises de prix, le vrac en silos, la vitrine à la coupe, les pyramides de conserves.
- **Un tas de fruits** : une nappe peinte qui bombe, et des fruits en volume serrés dessus, le bord d'abord (`GARNI` : combien par espèce). Ne pas baisser `GARNI` pour gagner des triangles : retirer un cageot.
- **L'étal** : `etals=((s0, s1, d, z, gradins),)` dans `salle`, garni par `*EP.ranger(s0 + 0.02, d, z, (rang de devant…), (rang de derrière…))`, un cageot tous les 41 cm, `None` laisse une place. Alterner les couleurs, jamais deux espèces voisines du même ton.
- **Mur peint** : `murs=((s0, s1, 'primeur' | 'fine' | 'frais', départ),)`, 6,4 m en tout ; `cotes=(('g' | 'd', d0, d1, morceau, départ),)` met les mêmes rayons sur un mur de côté, qui sinon reste nu et clair.
- **Comptoir et tables** : `comptoir=(s0, s1)`, un seul, avec `facade` et `dessus` du café ; `tables=((s0, s1, d0, d1, hauteur[, matière]),)`, `d0` au fond, `d1` vers la rue, hauteur `EP.TABLE` ; ce qui est dessus se pose à `EP.T`.
- **Hauteurs** : `EP.T` sur une table (`tables`), `EP.C` sur le comptoir, 1,95 pour ce qui pend (`cone`, `abat-jour`, `jambons`, `balance-pendue`), `EP.PLAT` en profondeur pour `carte`. Rien devant la carte : les jambons la cachent si elle est à leur hauteur, de face comme de biais (démonstration large : pendus 1,85 m plus loin, au-dessus du comptoir).
- **Primeur, bio** : chêne, carreaux de terre cuite, étal à deux gradins, vrac et balance. **Épicerie fine** : `facade='zinc'`, `sol='noyer'`, `lambris=('noyer', 0.95)`, vitrine, jambons, tables.
- **Supérette de quartier** : murs `frais` sur la moitié du fond et `fine` sur le reste, `cotes` des deux côtés, sol `carreau`, deux `gondole` en travers à 1,7 m de la vitre, un étal d'un seul gradin (six cageots) d'un côté de la porte, comptoir de chêne court et sa `balance` de l'autre, deux `cone`. Ni vitrine à la coupe ni jambons. Recette non photographiée.
- **Intérieur à part** : `MATIERES`, `COULEURS`, `ATLAS` et `peindre(A)`, comme la boulangerie.

| Pièce | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `cageot-orange` | 188 | 0,40 × 0,22 à 0,26 × 0,34 |
| `cageot-pomme-rouge`, `cageot-pomme-verte`, `cageot-tomate` | 216 | 0,40 × 0,22 à 0,26 × 0,34 |
| `cageot-citron`, `cageot-avocat`, `cageot-carotte`, `cageot-banane` | 224 ; 228 ; 248 ; 236 | 0,40 × 0,22 à 0,26 × 0,34 |
| `cageot-fraise`, `cageot-champignon` | 320 ; 256 | 0,40 × 0,22 à 0,26 × 0,34 |
| `cageot-salade`, `cageot-aubergine`, `cageot-courgette` | 66 ; 168 ; 188 | 0,40 × 0,22 à 0,26 × 0,34 |
| `cageot-raisin-noir`, `cageot-raisin-blanc` | 152 ; 158 | 0,40 × 0,22 à 0,26 × 0,34 |
| `corbeille-pommes`, `corbeille-citrons` | 276 ; 342 | 0,42 × 0,20 × 0,41 ; 0,42 × 0,19 × 0,41 |
| `sac-lentilles`, `sac-haricots`, `sac-riz` | 284 | 0,44 × 0,54 × 0,43 |
| `vrac` | 296 | 0,98 × 0,90 × 0,31 |
| `balance`, `balance-pendue` | 88 ; 226 | 0,36 × 0,50 × 0,33 ; 0,34 × 1,50 × 0,33 |
| `herbes` | 476 | 0,51 × 0,26 × 0,23 |
| `conserves-tomates`, `conserves-sardines` | 300 | 0,32 × 0,35 × 0,10 ; 0,32 × 0,35 × 0,11 |
| `confitures`, `huiles` | 488 ; 304 | 0,47 × 0,19 × 0,22 ; 0,50 × 0,31 × 0,10 |
| `caisse-vin` | 340 | 0,33 × 0,35 × 0,24 |
| `vitrine-coupe` | 902 | 1,73 × 1,25 × 0,70 |
| `jambons` | 680 | 1,30 × 1,18 × 0,17 |
| `trancheuse` | 296 | 0,54 × 0,40 × 0,30 |
| `gondole` | 408 | 1,26 × 1,30 × 0,40 |
| `chevalet`, `carte` | 40 ; 36 | 0,53 × 1,13 × 0,04 ; 1,16 × 0,82 × 0,04 |
| `cone`, `abat-jour` | 142 ; 310 | 0,38 × 1,00 × 0,38 ; 0,47 × 1,01 × 0,46 |

**Mesuré au banc** (dedans / total avec la devanture neutre) : 4,7 m primeur 4 498 / 4 848 triangles, 40 848 octets ; 10,6 m épicerie fine 4 484 / 4 950, 53 004 octets ; 3,53 Mio. Il ne reste presque rien sous le plafond de 4 500 : retirer une pièce avant d'en ajouter une.

**Défauts restants** : vus de près, les jambons finissent en pointe et leur couenne est un pan net ; les herbes sont pâles sur le noyer ; la tablette de verre de la vitrine est peinte, donc opaque ; le mur peint se répète au-delà de 2,3 m d'un même morceau (retourné). Un cageot penché repose sur une tablette penchée, que la sonde croirait traversée : `VOULUS` l'admet, à 1,5 cm près en hauteur.

### La pharmacie (T844)

`tools/lieux/commun/metier_pharmacie.py`, métier `pharmacie` : officines de quartier, parapharmacies, vieilles pharmacies à boiseries. Aucune adresse encore ; vu au banc seulement. La croix verte est dehors, elle appartient à la façade.

- **Ce qui se lit** : à 8 m, le bandeau vert et les murs d'étuis de toutes les couleurs, ou les boiseries et la faïence ; à 3 m, les mots des rayons, les postes de vente, le tube géant, les pyramides ; dans l'ancienne, pots, bocaux, tiroirs, alambic.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `moderne` (blanc et vert, postes de vente séparés) et `ancien` (noyer, laiton, comptoir à panneaux).
- **Le mur va par travées** de 1,06 m environ, `travees=(…)` de gauche à droite. `moderne` : `visage`, `corps`, `bebe`, `solaire`, `sante`, `ordonnance`. `ancien` : `faience`, `bocaux`, `tiroirs`, `chevrettes`, `etuis`, `niche`. `None` : pan uni à garnir d'une affiche. `-nom` : la même sans son mot au bandeau ; un mot ne se met qu'une fois par boutique. Deux travées pareilles côte à côte : l'une est retournée d'elle-même.
- **`gauche`, `droite`** : trois travées par mur de côté ; vide : mur uni. `vitrines` [(s0, s1)], podiums, dessus à `VITRINE` (0,42 m) ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR` (1,08 m), à couper en postes de 1,25 m dans le style moderne ; `ton` : la matière des pans unis ; `sol` : celle du sol, sans quoi `'dalle'` au moderne et `'chene'` à l'ancien.
- **Deux voisines différentes** : changer de style, sinon l'ordre des travées, la place des pans unis et la marchandise de tête (tube géant, pyramides, parasol, coin des bébés).
- **Lampes** : jamais devant un mot du bandeau. De la rue, une suspension à d = -1,35 se projette plus loin du milieu de la vue : la poser entre deux mots.
- **Façade au soleil (B1087)** : non essayé.
- **À part** : `Atelier(…, {**PH.MATIERES}, {**PH.COULEURS}, …, chaud=PH.CHAUD, **PH.ATLAS)`, puis `PH.peindre(A)`, `PH.salle`, `PH.poser`. Essayé hors ligne, sans paquet.

| Pièces | Triangles | Largeur × hauteur × profondeur de la première (m) | Quoi |
|---|---|---|---|
| `tube-geant` | 144 | 0,24 × 0,58 × 0,17 | tube de crème factice de 58 cm |
| `flacon-geant` | 218 | 0,20 × 0,59 × 0,20 | flacon à pompe factice de 59 cm |
| `etuis-vert`, `etuis-orange`, `etuis-bleu` | 60 à 100 | 0,45 × 0,58 × 0,08 | étuis en pyramide, un rang sur deux |
| `gamme` | 696 | 0,80 × 0,41 × 0,38 | trois marches : étuis, tubes, pots, flacons |
| `solaires` | 516 | 0,73 × 0,55 × 0,48 | plateau de sable, parasol, crèmes |
| `bebe` | 851 | 0,68 × 0,33 × 0,27 | biberons, boîtes de lait, ours |
| `tensiometre` | 138 | 0,39 × 0,12 × 0,12 | cadran et brassard ouvert |
| `pese-bebe` | 102 | 0,58 × 0,17 × 0,37 | coque creuse sur son socle |
| `cannes` | 404 | 0,26 × 1,03 × 0,33 | trois cannes, une béquille ; au sol |
| `gondole-soins`, `gondole-sante` | 140 | 0,96 × 1,31 × 0,40 | meuble bas, garni devant et derrière ; au sol, dessus à `GONDOLE` |
| `ecran` | 78 | 0,49 × 0,43 × 0,31 | poste de vente, dos vers le client |
| `pastilles` | 520 | 0,30 × 0,30 × 0,19 | présentoir de comptoir |
| `gel` | 210 | 0,30 × 1,25 × 0,29 | borne de gel ; au sol |
| `sac` | 30 | 0,20 × 0,30 × 0,11 | sac de papier à feuille verte |
| `aloes` | 324 | 0,29 × 0,40 × 0,35 | plante en pot |
| `cube-bas`, `cube-vert`, `cube-haut`, `socle-noyer` | 18 | 0,32 × 0,12 × 0,32 | socles de 12, 20, 30 et 16 cm |
| `affiche-soleil`, `affiche-feuille`, `cadre-plante` | 28 | 0,64 × 0,94 × 0,04 | images encadrées, à `AFFICHE` |
| `disque` | 98 | 0,54 × 0,50 × 0,54 | suspension, à z = 2,45 |
| `opaline` | 208 | 0,34 × 0,75 × 0,34 | suspension ancienne, à z = 2,2 |
| `albarello-bleu`, `albarello-vert` | 268 | 0,17 × 0,33 × 0,17 | pots droits à couvercle |
| `chevrette` | 360 | 0,32 × 0,28 × 0,21 | pot à sirop, bec et anse |
| `vase` | 476 | 0,29 × 0,62 × 0,29 | grand vase de montre |
| `bocal-herbes`, `bocal-fleurs`, `bocal-lavande` | 158 | 0,15 × 0,30 × 0,15 | bocaux d'herboriste |
| `mortier-bronze`, `mortier-blanc` | 434 | 0,24 × 0,28 × 0,22 | mortier creux, pilon dedans |
| `balance` | 564 | 0,46 × 0,46 × 0,19 | trébuchet et ses poids |
| `alambic` | 778 | 0,68 × 0,55 × 0,30 | cuivre, col de cygne, réfrigérant, fiole |
| `livre` | 58 | 0,36 × 0,18 × 0,20 | herbier ouvert sur son lutrin |
| `meuble` | 34 | 0,63 × 0,43 × 0,29 | seize tiroirs étiquetés ; porte un pot |
| `preparations` | 362 | 0,48 × 0,22 × 0,18 | flacons ambrés, étuis, pots |

Mesuré : paquet 371 364 octets, atlas 2,56 Mio ; vieille officine de 4,5 m, 4 662 triangles dont 4 312 dedans ; officine moderne de 11 m, 4 841 dont 4 395.

Défauts qui restent : les travées sont des images, un peu floues à 3 m et plates de biais ; sur les bas de meubles et comptoirs unis, le reflet de la vitre fait des taches ; `vase`, `alambic` et mortiers montrent leurs facettes à moins d'un mètre ; les pots en volume ne portent que deux noms de plantes.

### Le chocolatier (T845)

`tools/lieux/commun/metier_chocolatier.py`, métier `chocolatier` : chocolats, confiserie, macarons. Première rue : Michel Croizel (T900), à l'ombre.

- **Ce qui se lit** : à 8 m, le mur de coffrets ou de bocaux éclairé, la vitrine-comptoir, les pyramides ou la tablette géante ; à 3 m, bonbons décorés, tablettes, ballotins à ruban, sucettes.
- **Deux styles** dans le même atlas, `salle(A, style=…)` : `maison` (brun profond, laiton, marbre, chêne) et `confiserie` (menthe, rose, crème, sol en damier). Le mur peint fait 8,28 m, lu depuis `depart`, puis repris du début.
- **`salle`** : `vitrines` [(s0, s1)], podiums au ras des glaces, dessus à `VITRINE` (0,42 m) ; avec un troisième terme `True`, une marche arrière à `MARCHE` (0,62 m) ; `comptoir` (s0, s1), dessus à `COMPTOIR`, à poser à d = -1,85 ; `plateaux`, ses plateaux peints (0, 1 bonbons, 2 macarons, 3 pâtes de fruits) ; `sol`, `meuble` : autre sol, autre laque.
- **Deux voisines différentes** : changer de style, puis `depart`, `meuble`, `sol`, et la marchandise de tête.
- **Le chocolat se lit** par ses décors clairs, ses papiers dorés, et la lumière imposée à ses facettes (`luit`) ; le poser sur une nappe ou un plateau clair ; la cabosse sur `socle-haut`, brun sur brun, est la moins lisible de la démonstration.
- **À part** : `MATIERES`, `COULEURS`, `ATLAS`, `peindre(A)`, comme les bijoux. Pas essayé.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) | Quoi |
|---|---|---|---|
| `bonbons-noirs`, `bonbons-couleurs` | 248 | 0,41 × 0,05 × 0,32 | plateau de bonbons en relief, quelques places vides |
| `plateau-bonbons`, `plateau-ganaches`, `plateau-macarons`, `plateau-fruits` | 16 | 0,38 × 0,15 × 0,21 | plateau penché, tout dans l'image |
| `coffret-ouvert-brun`, `coffret-ouvert-rouge` | 50 | 0,33 × 0,25 × 0,32 | coffret garni, couvercle relevé |
| `coffrets-1`, `coffrets-2`, `coffrets-3` | 76 à 106 | 0,33 × 0,21 × 0,25 | coffrets fermés empilés, nœud |
| `ballotins-bruns`, `ballotins-pastel` | 114 | 0,36 × 0,17 × 0,24 | trois ballotins à ruban |
| `tablettes-1`, `tablettes-2` | 94 | 0,62 × 0,20 × 0,12 | sept tablettes sur un présentoir |
| `tablette-geante`, `tablette-geante-lait` | 166 | 0,42 × 0,58 × 0,18 | noir ou lait, papier doré déchiré |
| `cabosse` | 434 | 0,20 × 0,48 × 0,19 | cabosse de chocolat à demi dorée, sur pied |
| `rochers` | 882 | 0,31 × 0,26 × 0,30 | coupe de rochers en papier doré |
| `macarons-roses`, `macarons-verts` | 1 056 | 0,34 × 0,47 × 0,33 | pyramide, cinq rangs |
| `bocaux-1`, `bocaux-2` | 426 | 0,42 × 0,31 × 0,16 | trois bocaux, six sortes de bonbons |
| `sucettes` | 508 | 0,35 × 0,43 × 0,13 | pot de sucettes |
| `balance` | 542 | 0,49 × 0,36 × 0,15 | balance de laiton, plateaux garnis |
| `socle-bas`, `socle-menthe`, `socle-haut` | 18 | 0,37 × 0,12 × 0,37 | socles de 12, 20 et 30 cm |
| `table-brune`, `table-menthe` | 110 | 1,20 × 0,80 × 0,56 | table de vente, paquets dessous |
| `image-cacao`, `image-sucre` | 28 | 0,64 × 0,94 × 0,04 | cadre mural, sans texte ; le mur peint porte déjà le cacao (`maison`) ou les sucettes (`confiserie`) : y poser l'autre, ou aucun |
| `caisse` | 22 | 0,28 × 0,29 × 0,16 | écran de caisse |
| `sac-brun`, `sac-rose` | 26 | 0,22 × 0,31 × 0,11 | sac de la boutique, sans nom |
| `suspension` | 50 | 0,20 × 0,65 × 0,20 | à z = 2,4, plafond à 2,95 |
| `lustre` | 216 | 0,46 × 0,67 × 0,42 | à z = 2,3, plafond à 2,95 |

**Mesures** (`banc_metier.py`) : 37 pièces, 7 666 triangles, 380 720 octets sur 400 000, atlas 704 × 640, 2,43 Mio. Démonstration de 4,5 m : 4 112 triangles dedans, 4 462 en tout ; de 11 m : 3 764 et 4 210 ; 3,41 Mio chacune. Une pyramide coûte autant que quatre plateaux de bonbons : deux au plus par boutique.

**Défauts** : le globe des suspensions montre ses pans à 3 m ; la tablette géante pâlit sous le reflet de la glace, vue de face ; les sujets ronds (rochers, cabosse) restent à facettes à moins de 1 m ; les quatre plateaux peints sont à alterner ; il reste 19 280 octets au paquet pour d'autres pièces.

### La cantine asiatique (T1052)

`tools/lieux/commun/metier_asiatique.py`, métier `asiatique` : cantine à comptoir pour les japonais, chinois, vietnamiens et grillades coréennes (commerce `comptoir-japonais`). Aucun idéogramme, aucun nom : des images seulement.

- **Ce qui se lit** : à 8 m, le comptoir éclairé et ses tabourets, les lanternes, le noren, le mur de cuisine ou de tasseaux ; à 3 m, les bols fumants, la caisse à sushis, les paniers vapeur, le chat, l'ardoise aux dessins.
- **`salle(A, comptoir, facade, dessus, murs, ton, lambris, sol, banquettes, coussins)`** : `facade` 'bois', 'gres', 'laque' ; `dessus` 'chene', 'sombre', 'c-marbre' ; `murs` [(s0, s1, 'cuisine' (2,90 m) | 'cedre' (2,70) | 'laque' (2,68), départ)] ; `ton` 'c-creme', 'c-ocre', 'c-gris', 'c-sauge' ; `sol` 'carreau', 'chene', 'sombre'. Plats à `T` sur les tables, pièces du comptoir à `C`, d = -1,85 ; cadres à `PLAT`, `etagere` à `FOND`, lampes et noren à `LAMPE` (1,95).
- **La cuisine se choisit par les pièces** : `caisse-sushi`, `sakes`, `chat`, `noren-indigo`, `bento`, `sushis` (japon) ; `tour-vapeur-*`, `canards`, `vapeur`, mur `laque` (chine) ; `pho`, `chapeaux`, lanternes jaune et verte (vietnam) ; `table-grill`, `hotte`, `bibimbap` (grillades).

| Pièces | Triangles | Largeur × hauteur × profondeur (m) | Quoi |
|---|---|---|---|
| `tabouret`, `tabouret-bas` | 148, 132 | 0,34 × 0,73, 0,36 × 0,46 | de comptoir, de table |
| `chaise-claire`, `chaise-sombre` | 96 | 0,40 × 0,86 × 0,44 | chaise à barreaux, galette |
| `table-claire`, `table-sombre` | 74 | 0,74 × 0,74 × 0,64 | table de deux |
| `table-grill`, `hotte` | 236, 160 | 0,74 × 0,77 × 0,64 ; hotte 0,36 de large | braises au milieu, hotte de cuivre pendue |
| `ramen`, `pho`, `bibimbap` | 218, 349, 252 | 0,30 à 0,37 | bol servi, garniture en relief |
| `sushis`, `bento`, `vapeur` | 364, 458, 437 | 0,28 à 0,34 | planche, boîte, paniers ouverts |
| `the`, `pot-baguettes` | 186, 187 | 0,33, 0,22 | théière de fonte ; baguettes et sauces |
| `caisse-sushi` | 328 | 1,25 × 0,26 × 0,32 | caisse réfrigérée de comptoir |
| `tour-vapeur-1`, `tour-vapeur-2` | 356, 276 | 0,40 × 0,45, 0,40 × 0,31 | paniers de bambou empilés |
| `marmite`, `bols`, `sakes` | 255, 552, 413 | 0,48, 0,55, 0,52 | bouillon, piles de bols, bouteilles |
| `chat`, `canards` | 319, 512 | 0,18 × 0,26, 0,72 × 0,57 | chat porte-bonheur ; canards laqués pendus |
| `noren-indigo`, `noren-rouge` | 86 | 1,60 × 1,00 avec sa tige | rideau fendu, plis en relief |
| `lattes`, `estampe`, `lotus`, `eventail` | 52, 26, 26, 70 | 1,12, 0,52, 0,52, 0,94 | au mur |
| `chapeaux`, `etagere` | 294, 868 | 1,04 × 0,72, 0,96 × 0,96 | chapeaux de paille ; étagère garnie |
| `bambou`, `chevalet` | 376, 40 | 0,67 × 1,78, 0,54 × 1,13 | en pot ; ardoise à images |
| `lanterne-rouge`, `-papier`, `-jaune`, `-verte` | 180, 216, 174, 174 | 0,30 à 0,37 de large | suspendues |

**Mesures** (`banc_metier.py`) : 38 pièces, 9 146 triangles, 347 388 octets, atlas 2,43 Mio. Démonstration étroite : 4 104 triangles dedans, 4 454 en tout ; large : 4 451 et 4 917 ; 3,41 Mio chacune.

**Défauts** : un mur nu montre par endroits un reflet flou ; `etagere` et `bols` sont chers, une fois par boutique.

### Le salon et le marchand de thé (T1052)

`tools/lieux/commun/metier_salonthe.py`, métier `salonthe`, pour deux commerces qui ne se confondent pas : `salonthe` (on s'assoit) et `the` (on achète debout).

- **Ce qui se lit** : chez le marchand, à 8 m, le mur de boîtes ; à 3 m, la balance, le samovar, le thé en vrac et ses étiquettes. Au salon, à 8 m, les abat-jour, la vitrine à gâteaux et le papier à feuillage ; à 3 m, le serviteur, la porcelaine, les gâteaux.
- **`salle`** : comme la cantine ; `facade` 'peint', 'acajou', 'chene' ; `dessus` 'c-marbre', 'sombre', 'chene' ; murs `boites` (2,90 m, marchand), `vaisselier` (2,70) et `papier` (2,68, salon ; `banquettes` dessous) ; `ton` 'c-creme', 'c-rose', 'c-sauge', 'c-petrole' ; `lambris` ('vert' | 'sombre' | 'c-creme', hauteur) ; `sol` 'carreau', 'chene', 'sombre'.
- **`the-vert` va sur `table-degustation`**, à SOL + 0,933 quand la garniture pose (elle lève les tables de 12 mm), à SOL + 0,92 sinon.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) | Quoi |
|---|---|---|---|
| `fauteuil`, `chaise-medaillon`, `pouf` | 191, 191, 160 | 0,64 × 0,78 ; 0,42 × 0,97 ; 0,46 × 0,45 | sièges du salon |
| `gueridon`, `table-nappe`, `table-degustation` | 180, 150, 284 | 0,62 × 0,74 ; 0,76 × 0,74 ; 0,66 × 0,92 | marbre, nappe à plis, table haute du marchand |
| `the-porcelaine`, `the-vert`, `gouter`, `bouquet` | 293, 238, 239, 132 | 0,39, 0,40, 0,35, 0,12 | services de table |
| `presentoir` | 522 | 0,28 × 0,48 | serviteur à trois étages |
| `vitrine-gateaux` | 596 | 0,92 × 0,43 × 0,40 | vitrine de comptoir garnie |
| `gateau-fraise`, `cloche`, `macarons` | 254, 367, 435 | 0,34 × 0,24 ; 0,34 × 0,37 ; 0,30 × 0,18 | gâteaux entiers |
| `balance`, `samovar`, `bocaux-the` | 343, 426, 384 | 0,52 × 0,36 ; 0,42 × 0,61 ; 0,44 × 0,29 | comptoir du marchand |
| `pile-sombre`, `pile-pastel`, `coffrets` | 294, 294, 88 | 0,37 × 0,42 ; 0,53 × 0,24 | boîtes empilées, coffrets |
| `caisse-the`, `meuble-vrac`, `etage` | 52, 322, 503 | 0,48 × 0,49 ; 0,94 × 0,84 ; 0,84 × 0,84 | vitrine du marchand |
| `plante-haute`, `chevalet`, `chevalet-vrac` | 262, 40, 40 | 0,60 × 1,27 ; 0,54 × 1,13 | bouts trop courts pour une table |
| `theier`, `camomille`, `assiettes`, `etagere-boites` | 26, 26, 305, 654 | 0,46 × 0,62 ; 0,76 × 0,55 ; 0,96 × 0,73 | murs nus |
| `opaline`, `franges`, `lampe-laiton` | 122, 122, 146 | 0,34 à 0,40 de large | lampes |

**Mesures** (`banc_metier.py`) : 34 pièces, 8 681 triangles, 367 716 octets, atlas 2,43 Mio. Démonstration étroite (marchand) : 3 255 triangles dedans, 3 605 en tout ; large (salon) : 4 483 et 4 949 ; 3,41 Mio chacune.

### L'agence (T1051)

`tools/lieux/commun/metier_agence.py`, métier `agence` : banque, assurance, intérim, bureau de poste. Neutre : aucun nom, ni logo, ni taux, ni offre écrite.

- **Ce qui se lit** : à 8 m, le bureau de conseil et ses deux chaises, l'écran, les affiches ; à 3 m, dossiers, lampe de bureau, dépliants, borne, fontaine, coin d'attente.
- **Deux styles**, `salle(A, style=…)` : `clair` (chêne clair, tissu) et `boise` (noyer, cuir). `comptoirs` [(s0, s1)] : accueil ou guichets ; `depart`, `ton`, `bas`, `dalles` changent le mur et le sol.
- **`poste(s, d, table, siège, chaises, dessus, angle, écart)`** rend les pièces d'un bureau entier, à poser une par une.
- **Affiches** `pousse`, `equipe`, `horizon`, `ville` : sur pied, pendue ou en cadre ; une fois chacune par boutique, et une seule là où elle se voit double.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `table-chene`, `table-noyer` | 78 | 1,50 × 0,74 × 0,72 |
| `ordinateur` ; `dossiers` ; `banquier` (lampe) | 102 ; 144 ; 158 | 1,21 × 0,46 × 0,46 ; 0,50 × 0,17 × 0,47 ; 0,28 × 0,37 × 0,20 |
| `fleurs` ; `depliants` ; `revues` | 156 ; 26 ; 10 | posés sur un comptoir ou une table basse |
| `chaise-tissu`, `-laine`, `-cuir` | 100 | 0,53 × 0,82 × 0,55 |
| `siege-gris`, `siege-cuir` | 209 | 0,63 × 1,09 × 0,69 |
| `fauteuil-tissu`, `fauteuil-cuir` | 196 | 0,73 × 0,77 × 0,67 |
| `banc-attente` ; `table-basse` | 100 ; 114 | 1,72 × 0,86 × 0,53 ; 0,62 × 0,40 × 0,61 |
| `presentoir` ; `borne` ; `fontaine` ; `claustra` | 154 ; 38 ; 238 ; 110 | 1,55 ; 1,40 ; 1,32 ; 1,85 de haut |
| `plante-haute` ; `plante-lames` | 272 ; 108 | 1,27 ; 1,00 de haut |
| `barre`, `dome` (lampes) ; `horloge` | 26, 148 ; 50 | 1,20 ; 0,42 ; 0,34 de large |
| `pied-*` ; `pendue-*` ; `cadre-*` | 54 ; 48 ; 34 | 0,64 × 1,34 ; 0,54 × 1,62 ; 0,58 × 0,76 |

**Mesures** (`banc_metier.py`) : 38 pièces, 3 764 triangles, 146 900 octets, atlas 2,19 Mio. Étroite : 2 067 triangles dedans, 2 417 en tout ; large : 3 492 et 3 986 ; 3,16 Mio.

**Défauts** : le mur peint est un peu mou à 3 m.

### Le comptoir rapide (T1051)

`tools/lieux/commun/metier_rapide.py`, métier `rapide` : kebab, burger, poulet rôti. Aucune marque ; les panneaux montrent les plats, leurs lignes ne se lisent pas, aucun prix.

- **Ce qui se lit** : à 8 m, les panneaux de menu allumés, la broche ou la rôtissoire, le comptoir ; à 3 m, crudités, frites, sauces, plateaux, caisse, frigo.
- **Trois styles** dans le même atlas : `grec` (carreaux turquoise), `burger` (brique anthracite, métro blanc, passe-plat), `roti` (carreaux crème, frise verte).
- **`salle`** : `comptoir` (s0, s1), façade à d = -1,4, dessus à `COMPTOIR` (1,02 m) ; `plan` (s0, s1), plan de cuisine au fond, dessus à `PLAN` (0,9 m) ; `peint` borne le mur peint : dans une boutique large, sans lui, le passe-plat se répète. `BARRE` (1 m) : dessus de la `tablette` de vitrine. `ROTI` est la démonstration de la rôtisserie.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `broche` | 744 | 0,50 × 1,01 × 0,51 |
| `rotissoire` | 1 908 | 1,06 × 1,78 × 0,63 ; une au plus |
| `poulets-plat` ; `crudites` | 690 ; 502 | 0,64 × 0,18 × 0,34 ; 1,10 × 0,34 × 0,40 |
| `plateau-burger` ; `plateau-grec` | 420 ; 380 | 0,40 × 0,21 × 0,28 |
| `bac-frites` ; `plaque` ; `pains` | 408 ; 371 ; 292 | 0,56 × 0,57 × 0,40 ; 0,80 × 0,23 × 0,51 ; 0,48 × 0,20 × 0,32 |
| `sauces` ; `gobelets` ; `sacs` ; `caisse` | 224 ; 228 ; 44 ; 34 | 0,31 ; 0,33 ; 0,42 ; 0,43 de large |
| `frigo` | 713 | 0,64 × 1,95 × 0,61 |
| `tabouret-rouge`, `-noir`, `-sapin` | 116 | 0,36 × 0,71 × 0,36 |
| `chaise-turquoise`, `-rouge`, `-sapin` | 86 | 0,42 × 0,86 × 0,47 |
| `table-chene` ; `tablette` ; `plante-haute` | 68 ; 136 ; 272 | 0,68 × 0,73 × 0,68 ; 1,40 × 1,00 × 0,32 ; 0,60 × 1,27 × 0,42 |
| `cloche-rouge`, `-noire`, `-verte`, `-jaune` | 139 | 0,33 × 0,75 × 0,34 |
| `menu-*` ; `affiche-*` ; `pendue-*` | 48 ; 26 ; 32 | 1,33 × 0,83 ; 0,50 × 0,64 ; 0,44 × 1,46 |

**Mesures** (`banc_metier.py`) : 37 pièces, 8 962 triangles, 318 712 octets sur 400 000, atlas 704 × 640, 2,43 Mio. Étroite : 4 342 triangles dedans, 4 692 en tout ; large : 4 392 et 4 886 ; 3,41 Mio.

**Défauts** : la plaque se devine à peine derrière le comptoir ; le mur peint est mou à 3 m ; reflets gris sur les murs de côté (communs à tous les métiers).

**Piège** : `pres_auto.py` écarte de 24 cm au plus toute pièce qui étincelle au soleil ; dans une rangée serrée, elle entre dans sa voisine. Garder l'inox, l'acier et le laiton à 0,5 de rugosité au moins (`t1051` le vérifie).

**Garnitures** (`garnir_agence.py`, `garnir_rapide.py`) : bureau de conseil toujours présent, au fond et face à la porte quand la boutique est étroite et percée au milieu ; guichets pour `poste` et `am-courrier`. Un `grill` est kebab ou burger selon son enseigne (`BOUTIQUES`), sinon un voisin sur deux ; `cy-mangoustan` et `cy-delta`, cantines asiatiques, et `peio`, charcuterie basque aux jambons pendus, sont écartées. Essai à blanc sur 24 vraies façades de cinq lieux (3,5 à 8,9 m) : à la première garniture, aucun défaut à la sonde ; 10 bâties en entier, lumière cuite, 1 221 à 5 646 triangles, 3 à 7 s chacune.

### Les chaînes de restauration rapide (T1390)

`tools/lieux/commun/chaine_rapide.py` est la base ; une chaîne est un fichier `metier_<nom>.py` de **réglages** (`REGLAGES`), plus `CH.installer(globals(), REGLAGES)`. Comptoir, cuisine, caisses, sièges viennent de `metier_rapide.py`, non modifié. Première chaîne : `mcdonard` (« McDonard's », nom du jeu) : chêne clair, vert sombre, touches de jaune.

- **Jamais** d'emblème, de mascotte, de slogan, de produit réel, de prix, ni de grande forme jaune arrondie ; des plats en français (burger, frites, salade, muffin).
- **Ce qui se lit** : à 8 m, les menus allumés sous le caisson de bois, les bornes, le grand burger peint au-dessus des banquettes ; à 3 m, caisses, vitrine de desserts, fontaine, plateau servi, poubelle de tri.
- **Réglages** : `couleurs`, `matieres` ; `cuisine` et `salon` (un dessin de `MOTIFS` et ses teintes) ; `menus` (fond, encre, titre, plats de `PLATS`), `borne`, `affiche`, `panneaux` ; `bas` et `comptoir` (matière) ; `chaises`, `tabouret`, `lampe`. Un autre mur se dessine dans `MOTIFS`, un autre plat dans `PLATS`.
- **Chaîne suivante** : `metier_<nom>.py`, `garnir_<nom>.py` (ses clés dans `BOUTIQUES`, ôtées de `garnir_rapide.py`), une ligne dans `metiers.json`, puis `lieu.py --metier <nom>` et `pres_auto.py <lieu> --poser <clé>`.
- **`disposer(L, porte)`** range toute façade de 3,5 à 14 m : comptoir du côté le plus large, bornes face à la porte, salon de l'autre côté ; les pièces les moins utiles partent les premières quand les triangles manquent.
- **`disposer_large(M, L, porte, sans=())`** (T1396), au-delà de 14 m : quatre bornes en face de la porte, un comptoir de 5,7 m à côté avec les quatre menus et la hotte, le salon au bout, un second de l'autre côté de la porte s'il y a la place d'une table. `sans` : les pièces dont l'adresse se passe. Il faut environ 1,5 m de mur de plus que bornes et comptoir ; sinon il le dit. Essayé à 18,7 et 15,4 m, McDonard's et Quik ; vus en jeu : 18,7 m (McDonard's) et 15,4 m (Quik, T1454). Son bout sans table prend `tuile`, qui n'est qu'une bande de matière (des planches) : pour une chaîne à carreaux, l'adresse la remplace par `'mural'`.
- **Pas de pièce tournée de 90 ou 180 degrés** : à l'ombre elle sort orangée. `face_a` la dessine déjà tournée (chaises, `tri-droite`, `tri-gauche`).

| Pièce | Triangles | Taille (m) |
|---|---|---|
| `menu-0` à `menu-3` | 28 | 1,15 × 0,44 |
| `borne-a`, `borne-b` | 72 | 0,58 × 0,40 × 1,86 |
| `banquette` | 40 | 1,16 × 0,54 × 1,03 |
| `desserts` | 705 | 0,80 × 0,34 × 0,40 |
| `boites`, `fontaine` | 186, 246 | 1,00 et 0,60 de large |
| `tri-droite`, `tri-gauche` | 108 | 0,87 × 0,50 × 1,24 |
| `affiche`, `panneau-borne`, `panneau-retrait` | 26 | 0,56, 1,27 et 0,90 de large |
| `tambour` (lampe) | 76 | 0,48 × 0,85 |
| `chaise-verte`, `chaise-jaune`, `tabouret-vert` | 86, 86, 116 | 0,42 et 0,36 de large |

**Mesuré** : paquet du métier 176 716 octets, atlas 704 × 640 (2,43 Mio) ; bancs de 4,8 et 10,6 m : 3 305 et 4 967 triangles sur 6 000.

**Posé** : `wa-donard` (`wagram`, 9 m, paquet d'adresse 21 400 octets) ; `macadams-g` (`georgev`, 18,7 m, clé `macadamsg`, T1396, à la main : plus bas) ; `mcdonard` (`havre`, 119 rue Saint-Lazare, 9 m, T1397) et `mcdonard34` (`capucines`, 34 boulevard des Italiens, 6,6 m, T1398), à la main : « Une façade refaite par numéro ». `macadams` (`rohan`, sous les arcades de la rue de Rivoli, 14,3 m, T1399), à la main : plus bas.

**Posé à la main : `macadamsg` (T1396).** Au-delà de 14 m la pose automatique refuse, et son essai (`t995`) demande 330 triangles par mètre : 6 171 pour 18,7 m, plus que la borne. Une recette dans `tools/lieux/<lieu>/pres.py` : dehors aux cotes du relevé (`devantures.json`), dedans par `disposer_large`. Ce qu'il a fallu :
- **`"perce": true`** sur la ligne de la boutique : le mur de l'immeuble et celui d'un voisin passaient dans la salle ; ils sont ouverts comme pour une `auto` (il faut son relevé).
- **Façade au soleil rasant** : le gain d'ombre de l'atelier donnait une pierre orange. Le gain du dehors est réglé sur la devanture simple, à la même pose ; la salle, ses pièces et le bandeau tournent le dos au soleil, comme la carte d'enseigne de la simple. **`"clair": [r, v, b]`** : ce que le soleil ajoute aux faces du dehors, pour que la porte photographiée ait leur teinte.
- **`"garde": true`** : le relief du dehors garde ses teintes d'origine, au lieu de prendre celles de la HD. Il le faut quand un lieu voisin dessine aussi cette devanture (`etoile`, sa copie de loin) : sinon 11 triangles communs changent de teinte d'un seul côté (T1341, `t1270`). C'est alors à la HD de suivre la simple.
- **Enseigne écrite deux fois** : la photo prenait les deux noms d'un bloc dans la carte d'un seul (quatre noms serrés). `une_seule` (`simple_pres.py`) n'en photographie qu'une ; toutes la montrent.
- **Joues de baie au-delà de 17,7 m** : le bout de la salle passait derrière l'œil et rayait la photo de noir et blanc ; ces faces sont écartées.
- **Reflet de la glace** : `E.voiles(ciel=, fenetre=)` plus sourds, sinon la retombée de bois sort grise et les fenêtres d'en face font des taches carrées.
- **Les photos des voisines** : la sienne prenait leurs octets (11,2 texels/m tombés à 10,1). `serre` les rend, sans perte.

**Défauts** : un montant de la vitrine coupe un titre de menu selon l'angle ; deux menus seulement à 9 m ; les lampes passent devant le burger peint ; la photo de loin est floue. À `macadamsg` : le montant de la porte coupe « COMMANDEZ ICI » vu de face ; la porte de la photo est un peu plus bleue que la vraie.

#### Sous les arcades : `macadams` (T1399)

Rue de Rivoli, lieu **`rohan`** (pas `rivoli`), quatre travées de `galerie_rivoli.py`, 14,3 m. Recette : `tools/lieux/rohan/pres.py`. Une boutique de la galerie n'a pas de relevé : son dehors se redessine travée par travée (pas de L / 4). À reprendre pour une autre boutique des arcades :
- **Reste au lieu** : piles, pilastres et mur du dessus (`*-mur-ombre`, `*-mur-dos`), jamais dans `entiers`. **Cèdent** : `*-boutiques-ombre`, `*-boutiques-verre`, `*-pierre`, avec `haut` 3,37 (la corniche du bandeau s'arrête à 3,35).
- **Pas de `FM.a_lombre`** : les cartes de la simple reçoivent le soleil sans ombre, même sous la voûte. Avec elle, le bandeau tombait de 234 à 97 et la photo de loin, calée sur la HD, brûlait.
- **Le joint des piles** : la pile de maison avance de 2 cm sur la pierre du lieu ; de biais, la salle claire passait par là. Un pan sombre à -1,5 cm (`joints`), un autre à -30 cm tourné vers la salle (`dos`).
- **Les deux bouts** : un retour sombre à `s` = 0 et `s` = L, de -34 cm à +2 cm, caché sous le pilastre (`b1108` : la pierre du lieu y est à fleur).
- **L'embrasure de la porte** est celle d'`E.porte` : une joue de pierre au même plan clignotait.
- **Le nom est peint** (`bandeau`) : quatre fois dix lettres en relief prenaient 2 640 triangles. Pierre un ton plus sourde que la simple d'avant, ombre portée : blanc sur crème, il ne se lisait pas.
- `serre` : sans lui, la photo tombait à 28,0 texels/m et le lieu prenait 2 212 octets ; avec, 35,9.

**Défauts** : les piles de l'arcade cachent une partie des travées depuis la chaussée ; de très près et de biais, la simple montre encore un petit jour bleu au bout du bandeau (il y était avant) ; un montant coupe « COMMANDEZ ICI ».

#### « Quik » (T1391)

Friterie de burgers : carrelage blanc en relief sur le comptoir, les murs et derrière les bornes, rouge franc, anthracite, un peu de noyer. Ce qui la sépare de McDonard's d'un coup d'œil : disque rouge et grand cornet rayé gris et blanc au-dessus d'une frise à damier (pas de burger sur lames de bois), globes opale (pas de tambours), coques blanches ou grises sur pieds de noyer, banquette rouge à appui-tête blanc, hotte anthracite. Menus BURGERS, FRITERIE, DOUCEURS, BOISSONS. Le cornet n'est jamais rouge uni en grand : ce serait celui d'une autre enseigne.

**Réglages ajoutés à la base**, tous facultatifs (sans eux, le paquet `mcdonard` est le même à l'octet) : `pieces` (les siennes, à la place ou en plus), `caisson`, `paroi`, `tablette`, `bord` ; le matériau `'mural'` tend le bas du pan du salon sur `bas`, `comptoir` ou `paroi` (vrais carreaux pour deux triangles par 2,76 m, là où une bande de matière ne sait faire que des planches) ; un pan peint peut être une fonction.

| Pièce | Triangles | Taille (m) |
|---|---|---|
| `banquette` | 38 | 1,16 × 0,54 × 1,13 |
| `chaise-blanche`, `chaise-grise` | 78 | 0,43 de large, 0,83 de haut |
| `tabouret-rouge` (sur colonne) | 71 | 0,34 × 0,74 |
| `globe` (lampe) | 108 | 0,25 de diamètre |
| `tablette`, `flacons` (sauces) | 54, 136 | 1,40 et 0,24 de large |

Les autres pièces sont celles de la base. **Mesuré** : paquet du métier 191 248 octets, atlas 2,43 Mio ; bancs de 4,8 et 10,6 m : 3 249 et 4 949 triangles sur 6 000.

**Posé** : `cy-burger` (`clichy`, place de Clichy, 4,4 m) : 2 567 triangles, paquet d'adresse 20 052 octets. `vif` (`georgev`, Champs-Élysées, 15,4 m, T1454), à la main : 5 517 triangles, paquet d'adresse 57 452 octets. `quik27` (`capucines`, 27 boulevard des Italiens, 12,6 m, T1456), à la main : « Une façade refaite par numéro ». Leurs clés sont déjà dans `garnir_quik.py` (`ita27-rapide` pour la dernière).

**`vif` (T1454)** : même recette que `macadamsg` (`au_soleil`, `bandeau`, partagés dans `tools/lieux/georgev/pres.py`), rien d'ôté au dedans. Retombée de carreaux (`CH.mural`) : en `tuile`, blanche et unie, elle sortait en planches beiges, et brûlée dans la photo de loin (15,6 % de points trop clairs, 5,6 % après). **Sol** : sous 0,42 de rugosité, `Palette` classe une matière parmi les laques et lui laisse sa vraie normale ; `carreau` du Quik est à 0,40, le seul sol de chaîne dans ce cas : tourné vers le ciel, il prenait le soleil sous son plafond et l'écart de `t743` y montait à 0,026. `vif` lui rend la règle des matières mates, à l'adresse ; son sol est donc gris clair, à l'ombre, quand celui de Clichy, inchangé, reste crème. Une matière de sol neuve : 0,42 au moins.
Bandeau rouge à l'ombre : en peinture brillante (0,45) il renvoyait le ciel et sortait violet ; à 0,95, il a le rouge de la simple.

**Défauts** : à `vif`, la retombée s'arrête sans filet rouge au-dessus de la porte, et la photo de loin est un peu plus froide que la pièce ; celle de 10,6 m n'a été que mesurée ; le globe passe devant le cornet peint de face ; un montant coupe le titre du menu ; le sol carrelé sort crème sous les lampes ; photo de loin floue.

#### « Burger Kinq » (T1392)

Un grill à l'américaine : brique apparente, bois foncé, métal noir, cuir cognac, orange, plafond sombre. **Jamais** de couronne, ni de nom pris entre deux pains : ce serait l'emblème de l'enseigne vue.

- **Ce qui se lit** : à 8 m, la brique, le foyer peint (flammes, spatule et fourchette croisées dans un rond noir), les menus noirs et orange ; à 3 m, le grill allumé dans son passe d'acier noir, la hotte à filet de cuivre, le comptoir de brique, la lampe d'atelier.
- **Réglages ajoutés à la base**, tous facultatifs, le paquet `mcdonard` reste le même à l'octet : `comptoir` accepte une fonction ; `salle=dict(cotes=…, plafond=…, motif=…)` (haut des murs de côté, plafond, largeur du motif répété sur un mur long).
- **La brique hors du mur du fond** reprend le mur peint (`('fond', (u0, v0, u1, v1))`) : une matière de l'atlas est un dégradé de lumière, elle ne sait dessiner que des colonnes. Côtés : les 46 cm de chaque bord du salon, puis en miroir ; comptoir : le bas de la cuisine, caché derrière lui.
- **Pièces propres** : `atelier` (lampe) 90 triangles, 0,47 × 0,80 m ; `chaise-noire`, `chaise-orange` 86 ; `tabouret-cognac` 116. Les autres : tableau ci-dessus.
- **Mesuré** : paquet du métier 194 220 octets, atlas 2,43 Mio ; bancs de 4,8 et 10,6 m : 3 287 et 4 973 triangles sur 6 000 (dedans 4 495 sur 4 500 : toute pièce ajoutée en retire une autre).
- **Posé** : `wa-burger` (`wagram`, 5,8 m) : 3 105 triangles, 21 148 octets. **Refusés** : `marquis`, `marquisangle`, `marquisretour` (`havre`), `am-marquisam` (`amsterdam`) et le 36 bd des Italiens (`italiens_036`, `capucines`) ont une façade refaite par numéro, absente du relevé des devantures simples : l'outil n'a pas de place où poser.
- **Défauts** : à 5,8 m un seul menu, et le grill allumé est à demi caché par la fontaine et la vitrine ; un montant coupe le rond peint de face ; la photo de loin est floue (9,6 texels/m, budget du lieu ; celle de McDonard's passe de 14,7 à 9,6, les deux se partagent les octets).

#### « KFD » (T1393)

La ferme : clins de bois crème, planches bleu canard, jaune moutarde, tôle ondulée, osier, poulet doré partout. **Jamais** de raies rouges et blanches, de seau, de coq ni de portrait : ce serait l'enseigne vue. Nos morceaux sont en panier.

- **Ce qui se lit** : à 8 m, le bleu et la moutarde sur crème, le soleil peint et son panier de pilons (façades à salon), les menus ; à 3 m, la vitrine chaude et les étages de poulet, le comptoir de tôle, les tabourets en bidon à lait, les lampes d'osier.
- **La base n'a pas bougé** : tout passe par ses réglages facultatifs. Côtés et mur des bornes : la bande du salon de la 2e à la 3e planche (`bord`, `motif`), qui se répète ; les bords du panneau portent l'ombre de la cuisine et marquaient un joint tous les 55 cm. Comptoir : la tôle est peinte au bas de la cuisine, cachée derrière lui.
- **Pièces propres** (triangles ; mètres) : `suspension`, lampe d'osier, 133 ; 0,50 × 0,75 de haut, câble compris. `bidon`, tabouret, 146 ; 0,34 × 0,71. `table-chene`, plateau au miel, 66 ; 0,68 × 0,73. `tablette` 42 ; 1,40 × 1,00. `plateau-burger`, ici un panier de pilons et son pot de sauce, 382 ; 0,41 × 0,19. `desserts`, ici la vitrine chaude, 668 ; 0,80 × 0,45. `chaise-moutarde`, `chaise-canard` 86.
- **Mesuré** : paquet du métier 181 264 octets, atlas 2,43 Mio ; bancs de 4,8 et 10,6 m : 3 174 et 4 900 triangles sur 6 000 (dedans 2 824 et 4 422 sur 4 500 : une pièce ajoutée en retire presque une autre).
- **Refusés** : `crousti` (`havre`, 117 rue Saint-Lazare) et `mon20-rapide2` (`montmartre`, 20 bd Montmartre) ont une façade refaite par numéro, absente du relevé des devantures simples : `pres_auto.py` ne les voit pas. Les deux clés sont déjà à la chaîne (`garnir_kfd.py`). Recette à la main : section suivante (B1853, B1854).
- **Posé à la main (T1482)** : `kfd20` (`montmartre`, 20 bd Montmartre, `mon20-rapide2`), recette dans `tools/lieux/montmartre/pres.py` : 4 196 triangles, 53 640 octets plus les 181 264 du métier, 3,99 Mio de textures (presque au plafond : l'image « nom » se range en dernier dans l'atlas). La façade de `montmartre_boulevard_020.py` a perdu sa vitrine peinte pour une vraie glace devant une salle peinte à d -0,113 : c'est elle que `peint` remplace par la photo (40,9 texels par mètre). Le soleil rase la façade : `FM.a_lombre` ne couche pas les normales des pièces du métier, que le moteur pose ; `pieces_de_dos` donne le sens -1 à celles qu'il verrait (pas à une pièce tournée contre un mur, qui virerait au vif), sinon la salle reste en matière éclairée et `t743` refuse.
- **Défauts** : dans une façade étroite, pas de salon, donc ni soleil ni lampes d'osier ; le premier tiers de la cuisine est caché par la vitrine et la fontaine.

### Une façade refaite par numéro (T1397)

Une façade de `commun/numeros/` n'est ni dans le relevé, ni dans `pres_auto.py`. Son dehors se redessine en HD à la main, d'après ce fichier ; le dedans est celui du métier, sans une ligne nouvelle. Modèle : `mcdonard` de `tools/lieux/havre/pres.py`. Outils : `tools/lieux/commun/facade_main.py`.

1. **Mesurer** : `python3 tools/lieux/commun/facade_main.py <lieu> <x> <y> <nx> <ny> <demi>` donne, dans le paquet en ligne, le nu des murs aux deux bouts, et la saillie et la hauteur de chaque partie. Le milieu et la normale se lisent dans la parcelle du fichier de numéro.
2. **Photographier l'avant** aux mêmes poses que l'après, avant toute cuisson : 12,5 m, 3 m, biais, les deux bouts.
3. **Ligne de `fiche.json`** (`paquet.pres`), une seule fois :
   - `haut` au-dessus de la balustrade, `devant` au-delà du store, `drapeau` au-dessus de l'enseigne en potence : ce qui reste dehors se voit en double ;
   - `plaques: true` si le fichier pose plusieurs images au même plan (un M, puis un mot) : sans lui, « enseigne retournée » ; une image répétée ne compte qu'une fois (`une_seule`, T1396) ;
   - `flancs: true` si la voisine a un caisson ou un flanc sur le joint : sans lui, son côté disparaît (le nom latéral de Beykoz). Même règle que `style.flancs`, pour une seule adresse ;
   - `peint: true` (T1398) si la salle de la simple est une image collée derrière la glace, sans pièce : sans lui, aucune baie n'est trouvée. L'outil avance aussi de 2,2 cm la photo et le corps noir qui court derrière elle (`AVANCE`, `simple_pres.py`) : à 12 cm derrière la glace, `t758` prenait ce corps pour une carte oubliée ;
   - `peint: [s0, s1, z0, z1]` (T1456) si la simple n'a qu'un fond uni plus large que la glace, avec des lueurs collées dessus : où poser la photo. Les cartes collées à la glace (affiche, néon) partent : elles sont dans la photo ;
   - `expose: [r, v, b]` (T1456) : ce que la photo garde de sa lumière. À n'essayer que si, la même pose prise HD ouverte puis fermée, la photo sort trop claire ou jaune ;
   - `perce: true` si un mur d'immeuble, rangé avec le décor, traverse la pièce : sans lui, un mur gris derrière la glace (T1396 ; T1398 : une façade sans relevé l'a aussi, sur sa largeur).
4. **Déclarer `HD = ('<clé>',)`** dans le fichier de numéro, sinon rebâtir le lieu s'arrête (« a une devanture HD »).
5. **Recette** : `M.disposer(L, porte)` avec la porte de la simple, puis `FM.salle`. Teintes et dessins importés du fichier de numéro (`N119.CADRE`, `N119.mot`), jamais recopiés. Montants, porte et poignées aux mêmes `s` que la simple (`porte(prises=...)`) : ils restent dans la simple, un écart saute à l'échange.
   - `FM.trait` : une lettre en relief ; `FM.store` : un grand store ; `FM.mot` : un nom peint, rogné d'un texel (sans lui, un filet clair au-dessus) ;
   - `FM.a_lombre(A, (d0, z0, d1, z1))` : l'ombre sous le store seulement. Sur toute la façade, elle la rendait froide et sombre, l'échange se voyait ;
   - plusieurs stores : une liste de `(d0, z0, d1, z1, s0, s1)` ; tout est alors à l'ombre, sauf leurs toiles (T1398) ;
   - un pan sombre derrière le bas de la porte, un autre dans le jour contre la voisine.
6. **Cuire** : `python3 tools/lieux/lieu.py <lieu> --pres`, et lire la ligne « photos à … texels/m ». **Sous la valeur d'avant (`simple.json`, `densite`), les photos de toutes les autres boutiques perdent en finesse.** Dans l'ordre, dans `pres_coupe` :
   - trop d'octets : `"serre": true` (mêmes octets une fois ouvert ; `havre` passait le plafond sans lui, 2 104 244) ;
   - plus de place dans la feuille : `"petit": 6`, le plus petit côté d'un morceau de photo (12 d'ordinaire). `havre` est revenu de 40,4 à 42,0 texels/m.
7. **Vérifier** : `simple.json` garde les mêmes `hd`, `baies` et `joues` pour les autres clés, et leurs paquets ne changent pas.

**Mesuré (`mcdonard`)** : 5 899 triangles sur 6 000, 77 360 octets, 3,92 Mio ; lieu 2 055 364 octets sur 2 097 152 (marge 41 788, 2 512 avant), 42,0 texels/m.

**Le 34 boulevard des Italiens (`mcdonard34`, T1398, `tools/lieux/capucines/pres.py`)** : 4 801 triangles sur 6 000, 73 536 octets, 3,99 Mio. Première HD de `capucines` : lieu 1 895 932 octets sur 2 097 152 (marge 201 220), 57 514 triangles sur 60 000, 42,0 texels/m, feuille `boutiques` libre à 27 % (29 % avant). À savoir :

- **La normale se vérifie** : à 0,2 degré près, la simple se décalait de 2,6 cm d'un bout à l'autre ; `facade_main.py` doit donner le même nu aux deux bouts.
- **Ce qui cède avec le mobilier se redessine** : les deux tables de la terrasse partent avec la maille `mobilier2` ; les chaises restent.
- **Une plaque prise à ras lit son cadre** : l'image HD dépasse de 1,3 cm celle de la simple, sinon le vert de la borne sortait gris.
- **Défauts** : dans la simple, les joues des stores restent olive vues de côté (vertes en HD, et coupées en biais) et les mots de la carte ne se lisent pas ; le coffre du store gauche dépasse un peu, sombre, à son bout.

**Le 27 boulevard des Italiens (`quik27`, T1456, même fichier)** : 5 871 triangles sur 6 000, 75 584 octets, 3,99 Mio, 3 appels. Lieu 1 913 352 octets sur 2 097 152 (marge 183 800), 57 468 triangles sur 60 000, 42,0 texels/m comme avant. À savoir :

- **La clé d'une devanture HD** n'a ni tiret ni majuscule : `ita27-rapide` était refusé.
- **Allégé** : le plateau de burgers du comptoir (420 triangles), le seul objet de la chaîne ôté.
- **Cinq matières au plus** dans la palette quand une image commence à la ligne 192 : chaque bande fait 32 lignes, la rangée des couleurs vient après. À six, l'image du nom écrasait les couleurs : lettres rayées, néon gris.
- **Le soleil rase cette façade** : `dos_au_soleil` tourne tout ce qui regarde la rue, sinon le bronze sort brun et saute au violet de la simple à l'échange. Même teinte mesurée des deux côtés à 12,5 m, à six niveaux près sur 255. Le fond de la salle garde ses normales, sauf son sol et ses marbres : vus en biais au bout gauche, ils renvoyaient le ciel (`t743`). Retourner **avant** `FM.a_lombre`, jamais après : une normale couchée hors des rayons y rentrerait.
- **Essayé puis écarté** : tourner aussi le fond de la salle. La photo passait dans la maille à l'ombre, deux fois trop sombre : les blancs y butent sur le plafond de la matière, aucun réglage ne les remonte. D'où `expose`.
- **Défauts** : le néon du cornet cache un peu les bornes vu de face ; les montants sont un peu plus bleus que ceux de la simple ; dans la simple, l'imposte reste un verre noir (éclairée en HD) ; le rouge du mur de gauche y est plus profond.

**Défauts** : vus de bout, contre le mur, la menuiserie prend un reflet gris ; la simple garde un jour de quelques pixels contre Beykoz, comme avant ; un montant coupe un menu selon l'angle.

### Cinq commerces de passage (T1062, lot A)

`tools/lieux/commun/commerce_pres.py` porte ce que le bazar, les souvenirs, les téléphones, le sport et la photo ont en commun, sans aucune couleur : `coque` (la salle, avec la garde contre la boucle sans fin, `tour` : le mur peint fait les trois côtés, `lampes` : pavés lumineux), `balle`, `tourne_bloc`, `tuile`, `flacon`, `rangee`, `anneaux`, `caisse`, `tableau`. Chaque métier garde ses matières, son mur et ses marchandises. Contre un mur de côté, garder 8,5 cm (le mur est à 6 cm, son filet en prend 2,5). La `caisse` occupe s − 0,20 à + 0,40.

### Le bazar et le tabac (T1062)

`metier_bazar.py`, métier `bazar`, deux styles : `salle(A, style, comptoirs, depart, ton, bas)`.

- **`bazar`** : à 8 m, le mur rangé par couleurs qui fait le tour de la pièce ; à 3 m, seaux, balais, cage à ballons, bac « petits prix », gondoles en épi.
- **`tabac`** : à 8 m, la carotte rouge, l'acajou et le mur de paquets neutres ; à 3 m, armoire à cigares éclairée, jeux à gratter, pipes, briquets, presse, armoire à boissons. Unes de magazines, jeux et journaux sont inventés.
- **Hauteurs** : comptoir `C` ; `carotte` à 1,85, `tirage` à 2,2, `lampions` à 2,05, `reglette` et `opale` à 2,15.
- **Tri** (`garnir_bazar.py`) : `cy-tabac`, `mon17-tabac` et `tabac` (rangé sous les souvenirs) sont des buralistes ; supérettes, papeteries, maquettes, jouets et grand magasin sont refusés.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `gondole-menage` ; `gondole-jouets` ; `gondole-pastel` | 670 ; 390 ; 738 | 1,10 × 1,34 × 0,62 ; 1,10 × 1,34 × 0,62 ; 1,10 × 1,34 × 0,62 |
| `seaux-vifs` ; `seaux-doux` ; `bassines` | 288 ; 240 ; 276 | 0,32 × 0,43 × 0,32 ; 0,32 × 0,38 × 0,32 ; 0,51 × 0,31 × 0,50 |
| `balais` ; `ballons` ; `bac-soldes` | 340 ; 600 ; 428 | 0,72 × 1,65 × 0,53 ; 0,55 × 1,08 × 0,55 ; 0,92 × 1,42 × 0,64 |
| `parapluies` ; `escabeau` ; `paniers` | 450 ; 100 ; 324 | 0,31 × 0,83 × 0,29 ; 0,48 × 1,00 × 0,63 ; 0,52 × 0,60 × 0,46 |
| `arrosoirs` ; `boites` ; `flacons` | 399 ; 80 ; 306 | 0,65 × 0,33 × 0,35 ; 0,49 × 0,76 × 0,37 ; 0,38 × 0,31 × 0,22 |
| `peluches` ; `camions` ; `moulins` | 760 ; 185 ; 160 | 0,57 × 0,40 × 0,28 ; 0,42 × 0,15 × 0,21 ; 0,40 × 0,72 × 0,19 |
| `cabas` ; `lampions` ; `presse` | 168 ; 258 ; 138 | 0,75 × 0,47 × 0,40 ; 0,92 × 0,82 × 0,37 ; 0,90 × 1,50 × 0,34 |
| `grattage` ; `briquets` ; `pipes` | 24 ; 506 ; 504 | 0,48 × 0,37 × 0,20 ; 0,18 × 0,43 × 0,17 ; 0,44 × 0,16 × 0,14 |
| `cigares` ; `confiseries` ; `frigo` | 246 ; 382 ; 566 | 0,34 × 0,27 × 0,30 ; 0,67 × 0,17 × 0,19 ; 0,62 × 1,90 × 0,59 |
| `carotte` ; `tirage` ; `mange-debout` | 28 ; 24 ; 310 | 0,34 × 1,10 × 0,10 ; 0,80 × 0,75 × 0,10 ; 0,60 × 1,20 × 0,58 |
| `socle-acajou` ; `socle-acajou-haut` ; `cube-jaune` | 12 ; 12 ; 10 | 0,42 × 0,22 × 0,42 ; 0,36 × 0,42 × 0,36 ; 0,42 × 0,24 × 0,42 |
| `cube-bleu` ; `caisse` ; `reglette` | 10 ; 34 ; 30 | 0,38 × 0,40 × 0,38 ; 0,62 × 0,43 × 0,36 ; 1,20 × 0,20 × 0,10 |
| `opale` | 156 | 0,28 × 0,80 × 0,28 |

**Mesures** (`banc_metier.py`) : 37 pièces, 10 152 triangles, 381 216 octets, atlas 2,19 Mio. Étroite (tabac) : 3 136 triangles dedans, 3 486 en tout ; large (bazar) : 4 448 et 4 942 ; 3,16 Mio. À blanc, huit façades de 2,4 à 14 m : aucune refusée, 5 844 triangles au plus.

**Défauts** : les lampions et les ballons ont peu de côtés, leur contour se voit à 2 m ; le mur du bazar est peint, ses rayons n'ont pas de relief de biais.

### Les souvenirs (T1062)

`metier_souvenirs.py`, métier `souvenirs`, deux styles : `salle(A, style, comptoirs, depart, ton, bas)`. Rue de Rivoli, seize boutiques se suivent : la variante alterne les deux salles, puis trois vitrines par salle.

- **`boulevard`** : à 8 m, le mur bleu nuit de T-shirts, tasses et aimants qui fait le tour de la pièce, le comptoir à bandes bleue et rouge ; à 3 m, la tour dorée à croisillons (1,62 m), tourniquet de cartes, casquettes, coq, parapluie tricolore.
- **`arcade`** : à 8 m, le bois vert à niches éclairées et les lanternes ; à 3 m, tours de bronze, boules de neige, assiettes peintes, bérets, foulards, chevalet, bac à gravures, plaques de rue inventées.
- **Images** : tour, moulin, pont, dômes, dessinés par nous ; ni marque, ni photo, ni prix.
- **Hauteurs** : comptoir `C` ; `rail` et `lanterne` à 2,15, `parapluie` à 2,2, `affiche-*` à 1,85, `plaque-*` à 2,1.
- **Tri** (`garnir_souvenirs.py`) : les seize clefs du relevé rangées `souvenirs`, sauf `tabac`, pris par le bazar.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `tour-geante` ; `tour-bronze` ; `tour-doree` | 230 ; 230 ; 230 | 0,70 × 1,62 × 0,70 ; 0,40 × 0,92 × 0,40 ; 0,27 × 0,62 × 0,27 |
| `tours-metal` ; `tours-couleur` ; `boules-neige` | 460 ; 460 ; 906 | 0,61 × 0,30 × 0,18 ; 0,58 × 0,24 × 0,15 ; 0,58 × 0,27 × 0,27 |
| `boule-geante` ; `tasses` ; `tourniquet-cartes` | 290 ; 688 ; 360 | 0,34 × 0,41 × 0,32 ; 0,60 × 0,19 × 0,26 ; 0,48 × 1,72 × 0,48 |
| `porte-cles` ; `aimants` ; `bac-cartes` | 828 ; 132 ; 116 | 0,26 × 0,53 × 0,26 ; 0,70 × 1,30 × 0,31 ; 0,90 × 1,06 × 0,50 |
| `tee-blanc` ; `tee-nuit` ; `tee-mariniere` | 120 ; 120 ; 118 | 0,57 × 1,04 × 0,25 ; 0,57 × 1,04 × 0,25 ; 0,57 × 1,04 × 0,25 |
| `portant` ; `plies` ; `sacs` | 466 ; 126 ; 190 | 1,09 × 1,44 × 0,51 ; 0,86 × 0,19 × 0,31 ; 0,46 × 1,32 × 0,40 |
| `berets` ; `foulards` ; `casquettes` | 702 ; 576 ; 402 | 0,71 × 0,58 × 0,44 ; 0,41 × 0,98 × 0,39 ; 0,26 × 0,86 × 0,30 |
| `coq` ; `assiettes` ; `boites` | 601 ; 222 ; 108 | 0,31 × 0,42 × 0,52 ; 0,72 × 0,31 × 0,31 ; 0,72 × 0,39 × 0,15 |
| `drapeaux` ; `chevalet` ; `reverbere` | 198 ; 44 ; 268 | 0,36 × 0,52 × 0,20 ; 0,72 × 1,51 × 0,54 ; 0,32 × 2,15 × 0,29 |
| `gradins` ; `parapluie` ; `socle-rouge` | 874 ; 102 ; 10 | 1,20 × 1,46 × 0,72 ; 0,88 × 0,81 × 0,88 ; 0,42 × 0,24 × 0,42 |
| `socle-bleu` ; `socle-vert` ; `socle-vert-haut` | 10 ; 12 ; 12 | 0,40 × 0,40 × 0,40 ; 0,42 × 0,24 × 0,42 ; 0,40 × 0,42 × 0,40 |
| `affiche-tour` ; `affiche-moulin` ; `affiche-pont` | 34 ; 34 ; 34 | 0,64 × 0,88 × 0,04 ; 0,64 × 0,88 × 0,04 ; 0,64 × 0,88 × 0,04 |
| `plaque-lilas` ; `plaque-quai` ; `caisse` | 10 ; 10 ; 34 | 0,64 × 0,19 × 0,02 ; 0,64 × 0,19 × 0,02 ; 0,62 × 0,43 × 0,36 |
| `rail` ; `lanterne` | 154 ; 114 | 1,20 × 0,24 × 0,17 ; 0,24 × 0,80 × 0,21 |

**Mesures** (`banc_metier.py`) : 41 pièces, 10 635 triangles, 370 740 octets, atlas 2,19 Mio. Étroite : 2 476 triangles dedans, 2 826 en tout ; large : 4 358 et 4 852 ; 3,16 Mio. À blanc, huit façades de 2,4 à 14 m : aucune refusée, 5 891 triangles au plus.

**Défauts** : le mur est peint, sans relief de biais ; sur les façades de plus de 10 m, la même pièce de vitrine revient deux ou trois fois.

### Les téléphones et les télévisions (T1062)

`metier_telephones.py`, métier `telephones`, deux styles : `salle(A, style, comptoirs, depart, ton, bas)`.

- **`boutique`** : à 8 m, le mur de coques de toutes les couleurs, les cercles de lumière et le téléphone géant (1,35 m) ; à 3 m, tables d'essai, casques, montres, tourniquet, boîtes. Le réparateur y a en plus l'établi à lampe-loupe et le caisson lumineux « REPARATION ».
- **`ecrans`** : à 8 m, le mur de télévisions allumées sur anthracite ; à 3 m, machine à laver, enceintes, petit électroménager, aspirateur, ordinateurs.
- **Images** : fonds d'écran, paysages et affiches dessinés par nous ; ni marque, ni icône connue, ni prix.
- **Hauteurs** : comptoir `C` ; `rail` et `anneau` à 2,15, `caisson-*` à 2,25, `affiche-*` et `ecran-*` au mur à 1,85.
- **Tri** (`garnir_telephones.py`) : par commerce ; `cy-repar` en réparation, `eldelo` en ordinateurs.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `geant-bleu` ; `geant-vague` ; `telephones` | 62 ; 62 ; 228 | 0,64 × 1,34 × 0,35 ; 0,64 × 1,34 × 0,35 ; 0,50 × 0,24 × 0,18 |
| `tablettes` ; `table-demo` ; `montres` | 40 ; 556 ; 234 | 0,66 × 0,29 × 0,17 ; 1,60 × 1,14 × 0,76 ; 0,40 × 0,26 × 0,10 |
| `casques` ; `enceintes` ; `nomades` | 696 ; 282 ; 336 | 0,74 × 0,30 × 0,24 ; 0,63 × 0,36 × 0,25 ; 0,60 × 0,13 × 0,21 |
| `tourniquet` ; `boites` ; `etabli` | 280 ; 120 ; 358 | 0,48 × 1,58 × 0,48 ; 0,50 × 0,31 × 0,28 ; 0,84 × 0,53 × 0,40 |
| `tele-mer` ; `tele-monts` ; `ecran-mural` | 44 ; 44 ; 12 | 1,24 × 0,78 × 0,24 ; 0,94 × 0,61 × 0,24 ; 1,10 × 0,63 × 0,03 |
| `ecran-mer` ; `meuble-tele` ; `barre-son` | 12 ; 88 ; 32 | 1,10 × 0,63 × 0,03 ; 1,44 × 0,45 × 0,41 ; 1,19 × 0,33 × 0,22 |
| `colonne` ; `lave-linge` ; `petit-menager` | 204 ; 162 ; 416 | 0,30 × 1,05 × 0,36 ; 0,60 × 0,85 × 0,61 ; 0,72 × 0,34 × 0,18 |
| `aspirateur` ; `portables` ; `poste` | 169 ; 52 ; 166 | 0,26 × 1,14 × 0,25 ; 0,83 × 0,23 × 0,37 ; 0,91 × 0,47 × 0,44 |
| `table-ecrans` ; `cube-blanc` ; `cube-corail` | 148 ; 10 ; 10 | 1,66 × 1,05 × 0,78 ; 0,44 × 0,26 × 0,44 ; 0,42 × 0,42 × 0,42 |
| `cube-turquoise` ; `cube-ardoise` ; `cube-nuit` | 10 ; 12 ; 12 | 0,44 × 0,30 × 0,44 ; 0,46 × 0,28 × 0,46 ; 0,42 × 0,46 × 0,42 |
| `affiche-casque` ; `affiche-ecran` ; `caisson-reparation` | 34 ; 34 ; 24 | 0,84 × 0,84 × 0,04 ; 0,84 × 0,84 × 0,04 ; 0,92 × 0,82 × 0,06 |
| `caisson-reprise` ; `caisse` ; `anneau` | 24 ; 34 ; 138 | 0,92 × 0,82 × 0,06 ; 0,62 × 0,43 × 0,36 ; 0,84 × 0,50 × 0,84 |
| `rail` | 154 | 1,20 × 0,24 × 0,17 |

**Mesures** (`banc_metier.py`) : 37 pièces, 5 299 triangles, 214 564 octets, atlas 2,19 Mio. Étroite : 2 232 triangles dedans, 2 582 en tout ; large : 1 997 et 2 491 ; 3,16 Mio. À blanc, huit façades de 2,4 à 14 m : aucune refusée, 5 900 triangles au plus.

**Défauts** : le mur peint est sans relief de biais ; le vendeur d'ordinateurs garde les machines à laver peintes au fond ; à 14 m les téléphones géants reviennent.

### Le magasin de sport (T1062)

`metier_sport.py`, métier `sport`, trois styles : `salle(A, style, comptoirs, depart, ton, bas)`.

- **`stade`** : à 8 m, le mur de chaussures de course, les maillots numérotés, la piste rouge au sol ; à 3 m, coureur en foulée ou footballeur le pied sur le ballon, podium, banc d'essayage, râtelier de ballons.
- **`sommet`** : mur d'escalade, sacs et duvets sur bardage ; randonneur, tente, skis, chaussures montantes, ou les vélos et leurs casques.
- **`studio`** : murs rosés, miroirs ronds, tapis roulés ; mannequin en posture de l'arbre, gros ballon, panier de tapis.
- **Mannequins** : sans visage, articulés par `corps(A, s, d, z, a, J, haut, bas…)` ; `J` donne les articulations, une nouvelle pose est un nouveau `J`.
- **Hauteurs** : comptoir `C` ; `tubes`, `globe`, `lanterne` à 2,15 ; `affiche-*` et `tableau-terrain` au mur à 1,80.
- **Tri** (`garnir_sport.py`) : commerce `sport` en course ; les autres sports par clé, d'après l'enseigne.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `coureur` ; `footballeur` ; `yogi` | 603 ; 747 ; 591 | 1,00 × 1,81 × 0,62 ; 0,87 × 1,77 × 0,55 ; 0,77 × 1,87 × 0,48 |
| `randonneur` ; `velo-rouge` ; `velo-ville` | 877 ; 664 ; 664 | 0,69 × 1,78 × 0,77 ; 1,70 × 0,96 × 0,44 ; 1,70 × 0,99 × 0,61 |
| `chaussures-vives` ; `chaussures-sobres` ; `podium` | 378 ; 252 ; 240 | 0,82 × 0,39 × 0,21 ; 0,63 × 0,37 × 0,19 ; 1,08 × 0,55 × 0,38 |
| `maillot-raies` ; `maillot-rouge` ; `maillot-jaune` | 135 ; 135 ; 135 | 0,64 × 1,42 × 0,28 ; 0,64 × 1,42 × 0,28 ; 0,64 × 1,42 × 0,28 |
| `ballons` ; `ratelier` ; `portant` | 340 ; 500 ; 330 | 0,75 × 0,24 × 0,34 ; 0,86 × 1,32 × 0,32 ; 1,14 × 1,46 × 0,52 |
| `halteres` ; `panier-tapis` ; `tapis` | 434 ; 268 ; 135 | 1,14 × 0,40 × 0,26 ; 0,49 × 0,70 × 0,39 ; 0,98 × 0,23 × 0,52 |
| `gros-ballon` ; `casques-velo` ; `tapis-course` | 204 ; 254 ; 128 | 0,58 × 0,60 × 0,58 ; 0,54 × 0,36 × 0,27 ; 1,42 × 1,32 × 0,68 |
| `sacs` ; `tente` ; `chaussures-montagne` | 376 ; 124 ; 209 | 0,81 × 0,60 × 0,25 ; 1,26 × 0,80 × 0,73 ; 0,60 × 0,38 × 0,61 |
| `skis` ; `gourdes` ; `coupe` | 164 ; 230 ; 224 | 0,44 × 1,60 × 0,24 ; 0,49 × 0,27 × 0,15 ; 0,31 × 0,37 × 0,20 |
| `banc` ; `boites` ; `plante` | 146 ; 60 ; 174 | 1,20 × 0,56 × 0,60 ; 0,67 × 0,34 × 0,22 ; 0,63 × 0,85 × 0,53 |
| `cube-rouge` ; `cube-blanc` ; `caisse-bois` | 10 ; 10 ; 18 | 0,46 × 0,30 × 0,46 ; 0,44 × 0,44 × 0,44 ; 0,47 × 0,30 × 0,47 |
| `cube-bouleau` ; `affiche-courir` ; `affiche-sommets` | 10 ; 34 ; 34 | 0,46 × 0,28 × 0,46 ; 0,76 × 1,00 × 0,04 ; 0,76 × 1,00 × 0,04 |
| `affiche-souffle` ; `tableau-terrain` ; `caisse` | 34 ; 34 ; 34 | 0,76 × 1,00 × 0,04 ; 1,24 × 0,84 × 0,04 ; 0,62 × 0,43 × 0,36 |
| `tubes` ; `globe` ; `lanterne` | 48 ; 124 ; 175 | 1,44 × 0,44 × 0,30 ; 0,36 × 0,80 × 0,34 ; 0,40 × 0,80 × 0,40 |

**Mesures** (`banc_metier.py`) : 42 pièces, 397 520 octets (à 2 480 du plafond), atlas 2,19 Mio. Étroite : 1 711 triangles dedans, 2 061 en tout ; large : 3 240 et 3 734 ; 3,16 Mio. À blanc, huit façades de 2,4 à 14 m, six genres : aucune refusée, 5 903 triangles au plus.

**Défauts** : le paquet est plein : une pièce de plus demande d'en alléger une autre ; les ballons du râtelier montrent leurs facettes de près ; à 14 m les maillots reviennent.

### La photo et le cinéma (T1062)

`metier_image.py`, métier `image`, deux styles : `salle(A, style, comptoirs, depart, ton, bas)`.

- **`studio`** (photo) : à 8 m, l'appareil géant de vitrine, le mur ardoise d'appareils et d'objectifs, la bande de film du comptoir ; à 3 m, boîtiers sur gradins, objectifs debout, tirages pendus au fil, chevalet de photos, fond de papier déroulé, borne, agrandisseur.
- **`cinema`** (hall) : à 8 m, rouge et or, rideaux, ampoules de fronton, portes capitonnées ; à 3 m, projecteur de cabine, bobines, clap, cornets et machine à popcorn, étoile, potelets, fauteuils de salle.
- **Films** : `film-nuit`, `film-lune`, `film-phare`, inventés ; un nouveau film est une image de 64 × 88 dans `IMAGES`.
- **Hauteurs** : comptoir `C` ; `spots` et `lustre` à 2,15 ; `caisson-*` à 2,25, jamais une lampe devant ; cadres et affiches au mur à 1,80.
- **Tri** (`garnir_image.py`) : commerce `image` en photo, les cinémas par clé. `cy-cinema` (Clichy) garde son entrée faite pour lui, relevée `vide` : refusée.

| Pièces | Triangles | Largeur × hauteur × profondeur (m) |
|---|---|---|
| `appareil-geant` ; `appareil-pied` ; `appareils` | 391 ; 373 ; 812 | 0,82 × 0,66 × 0,63 ; 0,64 × 1,24 × 0,56 ; 0,72 × 0,28 × 0,35 |
| `objectifs` ; `boite-lumiere` ; `parapluie` | 802 ; 164 ; 286 | 0,60 × 0,34 × 0,26 ; 0,68 × 1,97 × 0,57 ; 0,79 × 1,81 × 0,53 |
| `fond-studio` ; `tirages` ; `cadres` | 524 ; 92 ; 52 | 1,32 × 1,93 × 0,74 ; 0,98 × 1,42 × 0,59 ; 0,80 × 0,36 × 0,36 |
| `albums` ; `pellicules` ; `instantanes` | 54 ; 596 ; 184 | 0,67 × 0,24 × 0,29 ; 0,54 × 0,15 × 0,17 ; 0,60 × 0,11 × 0,23 |
| `borne` ; `agrandisseur` ; `tabouret` | 74 ; 270 ; 183 | 0,60 × 1,34 × 0,54 ; 0,46 × 0,78 × 0,40 ; 0,37 × 0,69 × 0,38 |
| `projecteur` ; `bobines` ; `clap` | 672 ; 502 ; 56 | 0,98 × 1,56 × 0,52 ; 0,67 × 0,36 × 0,37 ; 0,44 × 0,53 × 0,10 |
| `cornets` ; `machine` ; `potelets` | 382 ; 302 ; 578 | 0,59 × 0,38 × 0,29 ; 0,53 × 0,82 × 0,43 ; 1,22 × 0,98 × 0,30 |
| `fauteuils` ; `rideau` ; `affiche-nuit` | 472 ; 204 ; 22 | 1,23 × 1,02 × 0,57 ; 0,64 × 2,35 × 0,10 ; 0,70 × 1,03 × 0,28 |
| `affiche-lune` ; `affiche-phare` ; `etoile` | 22 ; 22 ; 272 | 0,70 × 1,03 × 0,28 ; 0,70 × 1,03 × 0,28 ; 0,76 × 0,92 × 0,34 |
| `plante` ; `cube-blanc` ; `cube-ambre` | 150 ; 10 ; 10 | 0,43 × 1,16 × 0,41 ; 0,46 × 0,40 × 0,46 ; 0,46 × 0,28 × 0,46 |
| `cube-noir` ; `cube-rouge` ; `caisson-identite` | 18 ; 18 ; 24 | 0,47 × 0,30 × 0,47 ; 0,47 × 0,44 × 0,47 ; 0,92 × 0,70 × 0,08 |
| `caisson-tirages` ; `caisson-tickets` ; `cadre-mer` | 24 ; 24 ; 34 | 0,92 × 0,70 × 0,08 ; 0,92 × 0,70 × 0,08 ; 1,00 × 0,76 × 0,04 |
| `cadre-mont` ; `mur-nuit` ; `mur-phare` | 34 ; 34 ; 34 | 1,00 × 0,76 × 0,04 ; 0,76 × 1,04 × 0,04 ; 0,76 × 1,04 × 0,04 |
| `programme` ; `caisse` ; `spots` | 34 ; 34 ; 144 | 1,16 × 0,88 × 0,04 ; 0,62 × 0,43 × 0,36 ; 1,20 × 0,68 × 0,15 |
| `lustre` | 218 | 0,75 × 0,57 × 0,76 |

**Mesures** (`banc_metier.py`) : 43 pièces, 368 100 octets, atlas 2,19 Mio. Étroite : 3 702 triangles dedans, 4 052 en tout ; large : 4 332 et 4 826 ; 3,16 Mio. À blanc, huit façades de 2,4 à 14 m, deux genres : aucune refusée, 5 856 triangles au plus.

**Défauts** : aucun magasin de photo dans les rues relevées, ce genre n'est vu qu'au banc ; trois photos reviennent sur les tirages, les cadres et le comptoir ; à 14 m les portes capitonnées reviennent.

### Le coiffeur et le barbier (T1062)

`tools/lieux/commun/metier_coiffeur.py`, métier `coiffeur`. Aucune adresse encore. Aucun nom, aucun visage : des têtes d'étude blanches, sans traits.

- **Ce qui se lit** : à 8 m, les glaces et leurs fauteuils ; chez le barbier, le damier, l'acajou et l'enseigne tournante ; à 3 m, brosses, séchoirs, flacons, bac à shampooing, casque, perruques.
- **Deux styles**, `salle(A, style=…)` : `salon` (carreaux d'eau, bois clair, sol de grès) et `barbier` (carreaux de métro, acajou, damier). `comptoirs` [(s0, s1)] ; `calmes` [(s0, s1)] : bouts du mur du fond sans rayon, là où sont les glaces ; `ton`, `bas`, `depart`.
- **`poste(s, glace, siège, dessus, angle, d)`** rend la coiffeuse, ses outils et son fauteuil tourné vers la glace.
- **Damier** : la salle doit être le premier dessin de l'adresse (elle s'arrête sinon) ; la première matière qui se répète est décalée d'une valeur fixe, que la salle rattrape.

| Pièces | Triangles | Largeur × hauteur (m) |
|---|---|---|
| `coiffeuse`, `-arche`, `-barbier` | 64 ; 166 ; 434 | 1,2 à 1,4 de large |
| `fauteuil-noir`, `-sauge`, `-cognac` ; `fauteuil-barbier`, `-vert` | 292 ; 304 | assise à 0,5 |
| `bac-noir`, `-sauge` ; `casque-blanc`, `-corail` | 276 ; 284 | 0,70 ; 0,55 de large |
| `chariot` ; `tabouret` ; `banquette` ; `revues` | 345 ; 158 ; 108 ; 12 | 0,40 ; 0,38 ; 1,20 ; 0,30 de large |
| `tete-carre`, `-boucles`, `-chignon` | 260, 510, 289 | 0,42 de haut |
| `etagere` ; `gamme-sauge`, `-poudre`, `-ambre` | 646 ; 221 | 0,80 de large ; 0,30 |
| `enseigne` (au mur) ; `enseigne-pied` | 288 ; 408 | 1,5 de haut sur son pied |
| `outils-1`, `-2` ; `rasage` ; `caisse` ; `capes` | 180 ; 232 ; 114 ; 118 | sur la tablette ou le comptoir |
| `pied-*` ; `cadre-*` (`soins`, `outils`, `boucles`) | 60 ; 26 | 0,62 × 1,20 ; 0,45 × 0,60 |
| `globe` ; `anneau` ; `plante-haute` ; `socle-*` | 119 ; 132 ; 272 ; 90 | lampes pendues à 2,15 |

**Défaut restant** : les boucles de `tete-boucles` sont en gros grains, visibles à moins de 2 m.

### La maroquinerie (T1062)

`tools/lieux/commun/metier_maroquinerie.py`, métier `maroquinerie`. Aucune adresse encore. Aucun nom ni monogramme : la toile des malles est rayée, jamais semée de motifs.

- **Ce qui se lit** : à 8 m, les niches éclairées et leurs sacs, les valises de couleur ou les malles empilées ; à 3 m, rabats piqués, fermoirs, anses, cadenas, cuirs roulés, outils du sellier.
- **Trois styles**, `salle(A, style=…)` : `sacs` (niches, travertin), `bagages` (rayonnages, parquet), `malles` (vert sombre, casiers, râtelier). `comptoirs` [(s0, s1)] : travertin, lames de noyer ou grande malle ; `ton`, `bas`, `depart`.
- **`coquille(A, S, large, hauteur, …)`** : sol, plafond, murs de côté et mur peint d'une salle, avec la garde des bandes ; à reprendre par les métiers suivants. **`loft`** : un corps souple en anneaux arrondis ; `decale` pousse ce qui vient d'être dessiné.

| Pièces | Triangles | Taille (m) |
|---|---|---|
| `rabat-*` ; `cabas-*` ; `seau-*` ; `lune-*` ; `cartable-*` | 204 à 216 ; 210 ; 232 ; 190 ; 206 | 0,22 à 0,40 de large |
| `polochon-*` ; `dos-*` ; `boite-*` | 194 ; 304 ; 204 | 0,50 ; 0,30 ; 0,36 de large |
| `valise-grise`, `-bleue`, `-moutarde`, `-corail`, `-verte` ; `valise-cuir`, `-vin` | 176 à 212 ; 142 | 0,54 à 0,76 ; 0,36 de haut |
| `malle`, `malle-haute` ; `malle-armoire` | 180 ; 366 | 0,86 et 0,62 de large ; 0,93 × 1,12 |
| `table` ; `etagere` ; `etabli` ; `bloc-*` | 142 ; 104 ; 378 ; 14 à 20 | 1,3 ; 1,0 × 1,55 ; 1,3 ; 0,24 à 0,78 de haut |
| `portefeuilles-*` ; `ceintures` ; `gants-*` ; `paquets` | 64 ; 480 ; 348 ; 112 | 0,54 ; 0,60 ; 0,25 ; 0,55 de large |
| `ceintures-mur` ; `cadre-*` ; `paravent-*` | 502 ; 26 ; 122 | au mur ; 0,86 × 1,50 |
| `rouleaux` ; `parapluies` ; `fauteuil-*` ; `cloche-*`, `cierges` | 237 ; 410 ; 202 ; 144, 179 | lampes pendues à 2,15 |

**Défauts restants** : les sacs du mur du fond sont peints, à plat vus de biais ; les anses sont un peu anguleuses à moins de 1,5 m.

### La couture (T1062)

`tools/lieux/commun/metier_couture.py`, métier `couture`. Aucune adresse encore. **Pourquoi pas une variante de `vetements`** : on y montre des pièces uniques sur buste de couturière, dans un salon ou un atelier, et non du prêt-à-porter sur portants ; rien de `vetements` n'est changé.

- **Ce qui se lit** : à 8 m, la robe, le tailleur ou la cape sur leur buste, les robes blanches, ou le mur de tissus en rouleaux ; à 3 m, plis, ceintures, boutons d'or, dentelle, épingles, patrons, bobines.
- **Trois styles**, `salle(A, style=…)` : `maison` (boiseries gris perle, filets d'or, alcôve de velours), `mariee` (alcôve rose, voiles en feston, arches), `atelier` (rouleaux, bobines, patrons de carton). `comptoirs` [(s0, s1)] : bureau de boiserie ou meuble de mercier ; `ton`, `bas`, `depart`.
- **`drape(A, S, m, …)`** : une étoffe à godets tendue sur des anneaux, creux plus sombres ; **`buste`**, **`pied`** : le buste de toile, sans tête ni anatomie. À reprendre par les métiers suivants.
- `m-ne-retouches` (Malesherbes) est relevée `homme` ; son enseigne « Retouches » la range en `atelier`.

| Pièces | Triangles | Taille (m) |
|---|---|---|
| `robe-soir` ; `robe-bal`, `robe-poudre` ; `tailleur` ; `cape` | 456 ; 496 ; 546 ; 384 | 1,50 de haut, 0,55 à 1,0 de large |
| `mariee-tulle` ; `mariee-dentelle` ; `voile` | 516 ; 480 ; 376 | 1,50 à 1,65 de haut, 0,7 à 1,1 de large |
| `toile` ; `buste` ; `housses` | 476 ; 260 ; 578 | 1,50 de haut ; portant de 1,1 |
| `table-coupe` ; `machine` ; `rouleaux` ; `bobines` | 384 ; 289 ; 248 ; 360 | 1,5 ; 0,9 ; 1,1 de large ; 0,9 au mur |
| `meridienne` ; `chaise-doree` ; `podium` ; `miroir` ; `paravent-*` | 194 ; 138 ; 312 ; 102 ; 106 | 1,4 ; 0,4 ; 1,24 ; 1,56 ; 1,44 de large |
| `croquis-*` ; `chevalet-*` | 26 ; 40 | 0,55 × 0,72 ; 1,36 de haut |
| `chapeau-*` ; `escarpins-*` ; `bouquet` ; `coupons` ; `boites` ; `caisse` | 236 ; 80 ; 332 ; 50 ; 100 ; 148 | posés sur `socle-*` (98) ou le comptoir |
| `lustre` ; `abat-jour` ; `rampe` | 510 ; 88 ; 32 | lampes pendues à 2,15 |

**Défauts restants** : les robes du mur du fond sont peintes, à plat vues de biais ; les escarpins sont anguleux à moins de 1,5 m.

### La lingerie, les caleçons et les bas (T1062)

`tools/lieux/commun/metier_lingerie.py`, métier `lingerie`. Aucune adresse encore. Rien de sexuel : linge de nuit sur buste de couturière, linge plié, boîtes ; aucune image de personne.

- **Ce qui se lit** : à 8 m, le peignoir et la chemise de nuit, la corde à linge de caleçons, ou le mur de chaussettes en dégradé ; à 3 m, bretelles, ceinture nouée, passepoils, écrins de papier de soie, tiroirs entrouverts.
- **Trois styles**, `salle(A, style=…)` : `lingerie` (alcôves cintrées, rideau prune), `calecon` (casiers de hêtre, corde et pinces), `bas` (chaussettes pendues, boîtes par couleur, tiroirs vert sapin). `comptoirs`, `ton`, `bas`, `depart` comme la couture.
- **`HAUTS`**, le dessus des socles ; **`MARCHES`** [(d, z)], les marches du présentoir ; `TABLE`, le dessus de la table ronde. Poser à +0,012.
- **`poly`** (`metier_couture.py`) : un contour de plus de quatre points. `Atelier.face` en perd les autres sans le dire (B1556 : il ne lève pas d'erreur tant que la lampe de `metier_librairie.py` compte dessus).

| Pièces | Triangles | Taille (m) |
|---|---|---|
| `peignoir-*` ; `nuit-*` ; `pyjama-*` | 526 ; 440 ; 468 | 1,50 de haut, 0,45 à 0,65 de large |
| `corde` ; `rateau` ; `portant` | 540 ; 764 ; 490 | 1,94 ; 1,04 ; 1,14 de large |
| `calecon-*` ; `corbeille` ; `mules-*` | 114 à 126 ; 372 ; 180 | posés sur `socle-*` (64) |
| `pile-*` ; `ecrin-*` ; `boites-*` | 60 à 90 ; 118 ; 60 à 72 | 0,26 à 0,36 de large |
| `chiffonnier` ; `table` ; `presentoir` ; `cabine` | 344 ; 312 ; 38 ; 354 | 0,8 ; 1,0 ; 0,9 ; 1,1 de large |
| `psyche` ; `pouf-*` ; `lavande` ; `caisse` ; `sachets-*` | 126 ; 188 ; 466 ; 110 ; 64 | |
| `cadre-*` ; `opale` ; `cloche-*` | 26 ; 368 ; 228 | au mur ; lampes pendues à 2,15 |

**Défauts restants** : le linge des alcôves et les chaussettes du mur du fond sont peints, à plat vus de biais ; la rayure d'une chaussette du portant se lit en tirets ; le reflet de la psyché est peint, en marches d'escalier vu de près.

### Les métiers du lot C (T1062, 30 déc.)

Meubles et literie (`maison`), arts de la table (`table`), et la suite du lot plus bas. Ce qui leur est commun vit dans `salle_commune.py` : sol, plafond, corniche, mur peint lu en aller et retour (gardé des boucles sans fin), comptoir, boutique modèle, étoffes à plis, rouleaux, abat-jour, et `remplir`, qui garnit le mur du fond autour du comptoir. Aucun métier ne partage son mur ni ses pièces avec un autre : seule cette charpente est commune.

| Métier | Signes à 3 m | Pièces | Triangles | Octets |
|---|---|---|---|---|
| `maison` | meubles : canapé d'angle, fauteuils, bibliothèque, chaises au mur ; literie : matelas en coupe, lit fait, piles de linge ; rideaux : tentures nouées, mur de rouleaux ; tapis : roulés, en pile, au mur | 40 | 11 078 | 356 920 |
| `table` | cuisine : casseroles pendues, piano, cocottes empilées, carreaux verts ; cristal : verrerie éclairée, consoles nappées, lustre ; porcelaine : assiettes au mur, table dressée ; couteaux : barres de lames, couteau géant sur son panneau, éventails ; argenterie : murs de pièces d'argent sur velours bleu, plats au mur, candélabres, services | 35 | 11 803 | 398 316 |
| `cave` | vin : casiers en losanges, fûts de dégustation, caisses marquées, ardoise, échelle ; eau-de-vie : flacons d'ambre éclairés, alambic de cuivre, tonnelet ; bulles : niches de pierre blanche, pupitre, seau, pyramide de coupes | 25 | 9 674 | 299 532 |
| `librairie` | livres : murs de reliures, piles, livre ouvert, globe ; papier : plans, carnets, rouleaux, tourniquet ; jeux : tours de boîtes, échecs, dés, train, figurines, cubes, fanions | 30 | 8 381 | 313 388 |
| `quincaillerie` | clefs : panneaux de clefs, clef et cadenas géants, coffre-fort, machine à tailler, poignées ; outils : panneau perforé, établi et étau, servante rouge, bacs de vis, scies, pots, dévidoir, ou meuble à petits tiroirs | 22 | 8 018 | 269 324 |

- Le cristal est une matière à facettes peintes (`taille`) : ni transparence, ni appel de plus.
- Un soubassement de plus de 0,6 m donne une estrade : la marchandise y est posée seule, sans son support.
- `argenterie` (couverts, candélabres, plateaux) attend B1540 : les orfèvres déjà en ligne restent des bijoutiers, rien n'est changé chez eux.
- Refusés exprès (`SAUF`) : retouches, le grand magasin de l'angle, cuisines posées et plans de travail.
- Une cave à cigares (`the`) reste refusée : rien ne l'y range.
- **Argenterie et cristal partagent un mur peint** : l'orfèvre n'en lit que la travée d'argent, le cristallier alterne verre et argent.
- Une pièce accrochée (`chaises-mur`, `mur-argent`, `geant`) apporte son panneau et ses attaches : le mur peint derrière a déjà ses étagères.
- Reste : `table` est à 1,7 ko de sa borne d'octets, toute pièce de plus en demande une de moins ; l'étal du coutelier montre dessous de la vaisselle.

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
4. `python3 tools/lieux/commun/banc_metier.py --sonde <nom>` (T850, B1230, sans navigateur) : la sonde, plus bas, sur les deux démonstrations et la boutique modèle. Ce qu'elle trouve dans `DEMOS` est un défaut (`t776` tombe) ; `MODELE`, jamais vu, n'est dit que par `--sonde`, mais une pièce dans une autre y prend une lumière fausse.
5. **Quand une adresse le porte** : ses poses à elle, avant de cuire, `python3 tools/lieux/commun/banc_metier.py --adresse <lieu> <clé>` (sans rien : toutes les adresses de métier du jeu), code 1 s'il y a un défaut.

**La sonde** (`sonde_metier.py`) lit la géométrie posée. Elle dit : deux pièces qui se traversent, un pied enfoncé, une pièce qui ne touche à rien (2,5 cm), une pièce murale face au mur ou à plus de 4 cm de lui, un siège dos à sa table (1,2 m) ou à son miroir (0,9 m), la porte barrée (moins de 0,7 m libre devant une pièce, 1,2 m devant un étal, une estrade ou un comptoir). Le module lui déclare, avant `MODELE` :
- `SIEGES = {'chaise': (0, 1), 'tabouret': None}` : toute pièce au nom de siège, avec le côté vers lequel on s'y assoit à 0° (`(0, 1)` : la rue). Un nom oublié est un défaut, un côté démenti par le dossier aussi. `None` : sans dossier, ni face ni dos, donc jamais contrôlé.
- `MURALES` : les pièces pendues au mur. `EN_LAIR` : débuts de noms de ce que tient un support invisible (rampe, présentoir).
- `VOULUS = (('totem-', 'vue-'), ('cageot-', 'etal', 0.015))` : contact voulu, par débuts de noms ; avec un troisième terme, l'écart de hauteur admis, en mètres. Le mettre dès que la pièce est posée sur l'autre.

**Elle ne voit pas**, à l'œil donc : un comptoir face à la porte à plus de 1,2 m (admis : il est à 1,4 m au moins) ; une cabine inaccessible ; deux morceaux d'une même pièce ; ce que `EN_LAIR` excuse ; une pièce de plus de 2,5 cm trop haute qui touche une voisine ; un siège au nom inhabituel, ou loin de toute table ; ce qui est peint (un casier à cheval sur un miroir, un titre caché).

**Restent dits, jamais vus en jeu** (`MODELE`, les corriger change le paquet) : 4 contacts au restaurant, 1 à la beauté, et des pièces plates à 10 cm du mur, 4 au café, 1 à l'épicerie. **Aux adresses en jeu** : `vignon`, `havre` et `malesherbes`, rien ; `amsterdam`, quatre lignes seulement, **à laisser** : les fils de suspension montent à 3,11 m, 16 cm au-dessus du plafond qui les cache (B1231 : raccourcis à 2,95 dans la page, aucun pixel ne change sur neuf vues, dont deux par-dessous).

Bornes du banc : 6 000 triangles dont 4 500 au plus dedans, 4 Mio dont 1,4 laissé au dehors, 400 000 octets par paquet. Les démonstrations de la boulangerie ont 2 226 et 4 600 triangles, celles du restaurant 3 262 et 4 145 (dehors neutre : 350 à 418 ; une vraie devanture en demande environ 1 500).

- Le banc habille `paulino` de malesherbes (11 m, à l'ombre) dans une copie temporaire du dépôt, port à part : plusieurs bancs à la fois, rien d'écrit dans le jeu. Il lui faut numpy, pillow et Chrome.
- **Une page `#test` n'a pas de boucle d'animation** : le banc appelle `imageDesZones` à chaque tour d'attente. Sans cela (avant T1062) la devanture restait en `chantier`, `metier.pret` faux, dès que `allerZones` rendait la main avant la fin du chantier : sept minutes d'attente pour rien, au hasard de la vitesse de la machine.
- Fichiers : `tools/lieux/commun/banc_metier.py` (devanture neutre et mesures), `sonde_metier.py` (la sonde), `client/test/banc-metier.mjs` (photos).
- Essais : `client/test/t776-metiers.test.mjs`, pour tout métier de `metiers.json` sans y toucher, un essai par métier (T1062, délai de 120 s chacun). Démonstrations et outil ne tournent qu'avec numpy et pillow (pas sur GitHub).
- Plusieurs branches : chaque métier est son module et une ligne de `metiers.json` et `metiers.ts`, fusionnés en union (`.gitattributes`) ; le test refuse un doublon. Ne pas retoucher le dessin partagé (`devanture_pres.py`, `etalages_pres.py`) pour un métier.
- Limite : le banc ne montre ni le soleil ni une façade de biais à la rue ; la devanture neutre n'a ni store ni enseigne.

## La devanture simple suit la HD (T758)

**Règle (propriétaire, 29 déc.) : « à chaque fois ».** Au-delà de 12 m, une boutique qui a une devanture HD montre une photo de cette HD, faite par l'outil. On ne la dessine ni ne la retouche plus à la main : on change la HD, puis on relance. L'enseigne, le relief et les affiches du dehors restent ceux du constructeur du lieu.

**Quand ça ne tient pas (propriétaire, 29 déc.) : on baisse le détail de la photo, jamais le budget.** Ni octet, ni triangle, ni texture de plus pour le lieu ; les couleurs passent d'abord, le nom reste aussi net. La HD, elle, ne perd rien.

**Rue Tronchet seulement : 50 Ko de plus par lot de trois (propriétaire, 30 déc.).** À partir du lot 4, `tronchet` peut peser jusqu'à 51 200 octets par lot de plus que sans ses photos. `pres_coupe.octets_en_plus` de la fiche porte la somme accordée (0 si absent : les autres lieux ne changent pas). `t758` tient la borne et refuse une somme plus grande que 51 200 par lot, ou accordée ailleurs. Toutes les autres bornes tiennent, et les photos restent à 42 texels par mètre.

**Commande.** `python3 tools/lieux/lieu.py <lieu> --pres` (`git fetch origin` d'abord : la version monte toute seule si le paquet est en ligne) ; tout un métier : `--metier`, plus haut. Aucun chemin n'écrit une HD sans son image : rebâti entier, `--annexes` et `--refaire-a-part` passent par la même étape. L'outil (`tools/lieux/commun/simple_pres.py`, après la coupe) relit les paquets HD livrés, sans y toucher :

1. photo de la salle vue de la rue (œil à 14 m), sur un plan à 0,60 m derrière chaque glace, juste derrière le verre aux portes (vantail et affiches compris) ;
2. rangée en morceaux dans les trous de la feuille `boutiques` du lieu ; les cartes dessinées à la main, leurs rampes et l'huisserie de porte s'en vont ; les joues des baies ont leur propre photo, prise de biais, là où on les voit ; les affiches collées sur la glace sont dans la photo (B1129) ; sol et plafond des baies prennent la teinte du bord de la photo, le relief peint du dehors celle de la HD, et sa normale regarde la rue comme elle ;
3. l'enseigne peinte est refaite d'après la HD, aux mêmes texels, si elle ne sert qu'à cette boutique ;
4. au soleil (B1087), les photos passent d'elles-mêmes dans la maille à l'ombre, dos tourné (sauf celles des `auto`, plus bas) ;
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
| Land&Donkeys | 21,8 → 11,2 | 13,5 → 12,4 | 40,4 | `amsterdam` v17 : 1 617 764 (−684), 46 680 (−32) |
| Le Roi du Pot-au-Feu | 24,1 → 11,1 | 10,7 → 7,7 | 34,0 | `vignon` v18 : 1 640 476 (−432), 55 900 (−68) |
| Paulo, bd Malesherbes | 11,3 → 6,5 | 12,1 → 9,4 | 37,6 | `malesherbes` v15 : 1 839 668 (−4 276), 43 524 (−13) |
| Les dix-huit de la rue Tronchet (T900, T901, T931, T962, T971, T991) | non mesuré | non mesuré | 42,0 | `tronchet` v33 : 1 875 900 (+44 816), 52 822 (−1 695) |

ΔE mesurés à la première livraison. Refaites depuis le lieu bâti, les six devantures donnent le même écart qu'elle, à 0,4 près au plus (mêmes poses, même cadre pour les deux, un peu plus large que celui du tableau). Textures décodées : 13 312 octets de moins (`havre`), 16 384 de moins (`malesherbes`), autant qu'avant ailleurs. Appels de la vue, devanture simple, mêmes poses au Roi du Pot-au-Feu : 14, 16, 16, 15 avant comme après. Voisins : la feuille `boutiques` est encodée une seule fois de plus que le lieu bâti, quel que soit le nombre de reprises : sur les texels que lisent les autres boutiques, 3,4 à 4,4 sur 255 d'écart moyen au canal le plus touché, 62 au pire.

**Limites.** La photo est plate : de biais à 45°, étagères et lampes glissent encore à l'échange. La glace simple garde ses propres reflets. Sur l'enseigne, la moulure qui passe devant en vue de rue est ôtée le fond du nom et le reste du bandeau prennent la même teinte, celle de sa toile (les nuances de la toile dessinaient un cadre clair autour de LAND&DONKEYS) : l'accent de THÉMA, qui déborde de la carte, y est rogné. « VIENNOISERIE » et « SALON DE THÉ » du store de Malesherbes n'existent qu'en HD. Une seule densité par lieu.

### Les boutiques posées automatiquement aussi (T1290, 31 déc.)

**Demande du propriétaire** : le près est « incroyable », n'y pas toucher ; mais son échange avec le loin est « trop marqué, du coup ça ressemble à une saccade ». **Cause** : l'outil écartait exprès les `auto` (T995, écrit pour `tronchet`, dont les textures sont pleines). Il ne savait pas non plus lire leur paquet : châssis en aplats, sans image.

**Usage.** `"autos": true` dans `paquet.pres_coupe` de la fiche, puis `python3 tools/lieux/lieu.py <lieu> --pres`. Rien par numéro. `--rue` (T1300) le fait seul. Sans la clé, rien ne change.
- **Photo** de chaque vitrine et de chaque porte (sans son vantail), dans la place que les photos faites à la main laissent libre dans la feuille `boutiques`. Joues, sol et plafond étirent le bord de la photo : pas un texel de plus. Montants et traverses de la porte HD, en relief : au plus 18 triangles.
- **Densité à part** : la plus fine qui tient, d'abord en place, puis en poids (par pas de 5 %). Les `auto` cèdent avant les boutiques faites à la main.
- **Clarté** : la pièce HD n'a pas d'éclairage calculé et sort plus claire que la feuille du lieu. `CLARTE` (ombre) et `CLARTE_SOLEIL` le corrigent, mesurés en jeu.
- **Au soleil, la photo reste dans la maille de son trottoir**, tournée vers la rue. Dans la maille à l'ombre, comme les autres, celle-ci couvrait les deux trottoirs et chaque vue de face dessinait une maille de plus.
- **`octets_en_moins`** (facultatif, même clé `pres_coupe`) baisse la limite : le lieu reste sous son poids en ligne. La référence habituelle, le lieu sans photo, est ici plus lourde que la v21.
- **`serre`** (T1312, même clé, posée par `--rue` seulement si le lieu coupé passe `octetsMax`) : le lieu est écrit par `annexe.serrer`, mêmes octets une fois ouvert. Sans lui, le jeu refuse tout le lieu et `t743` accuse chaque boutique. S'il dépasse encore, l'outil s'arrête sans rien écarter. Les photos profitent des octets gagnés, jamais au-delà de `octetsMax` ; depuis, leurs triangles en trop les font céder aussi.

**`amsterdam` v22** : 37 boutiques sur 37 ont leur photo, aucune en teintes seules ; 9,5 texels/m. Land&Donkeys reste à 42,0. 1 634 092 octets (v21 : 1 636 820), 45 786 triangles (46 940 sans photo), textures décodées inchangées, 36 maillages et 19 matières comme avant.

ΔE à 11,9 m, mêmes poses, avant → après (surface de la façade ; passants et voitures écartés, un figurant reste parfois) :

| Boutique | De face | À 45° |
|---|---|---|
| `amcaraque` | 32,8 → 12,1 | 25,5 → 12,8 |
| `amjoujou` | 43,3 → 21,9 | 33,7 → 19,7 |
| `alencon` | 27,1 → 15,2 | 21,3 → 14,3 |
| `amextreme` | 30,8 → 11,1 | 18,8 → 11,2 |
| `ampharma` | 17,4 → 11,0 | 16,7 → 14,7 |
| `amdestock` | 32,2 → 18,6 | 20,3 → 15,1 |
| `amoptcont` | 25,4 → 14,4 | 20,8 → 15,3 |
| `amsilvio` | 19,7 → 15,1 | 19,2 → 16,0 |
| `amneustrie` | 21,0 → 13,5 | 21,4 → 14,5 |
| `amseigle` | 28,4 → 11,7 | 19,6 → 13,8 |
| Moyenne | 27,8 → 14,5 | 21,7 → 14,7 |
| Moyenne, images floutées (couleurs et masses seules) | 21,9 → 8,1 | 16,6 → 9,4 |

**Ce qui se voit encore** : la netteté arrive d'un coup (rayons, bouteilles, chaises) ; les poignées de porte n'existent que de près ; à 45°, les lampes glissent un peu. Les rayons très contrastés (`amjoujou`, `amdestock`) restent les plus loin du compte.

**Essais** : `t758` tombe si une `auto` d'`amsterdam` n'a pas de photo ou si sa HD a changé depuis ; `t995` compare la liste à `pres-auto.mjs`.

**La nuit** : aucune boutique de ces lieux n'est dessinée, ni simple ni HD : tous les lieux sont fermés (`client/src/jeu/zones.ts`, `toutFermer`). Il n'y a donc pas d'échange de nuit.

## Rue Tronchet (T900, T901, T931, T934, T962, T971, T991)

Dix-huit adresses, `tools/lieux/tronchet/pres.py` : café Madeleine, Kuiten, Croizel, Saint Jamais, Centrale d'Optique, Cosy, Petit Gâteau, Kikks Junior, Jacadit, Le Week-end, Rubber D, Arthus, Étame, Aubaine et Sophie-flore côté ouest (ombre), Cuvex, Caramel et Village Madeleine côté est (soleil) ; premières rues de leurs six métiers. Largeurs de la devanture simple (12, 8,8 et 9 m), pas celles du relevé (15, 8 et 10), sinon l'échange se voit.

- **Ajouter une boutique ici** : une fonction (matières, `facade`, `store`, `salle`, garniture), une ligne dans `RECETTES`, une dans `paquet.pres`. Les aides sont communes à la rue.
- **Sol de la pièce 12 mm au-dessus du trottoir** (`salle`, `debout`) : le sol de la rue (z 0,10) passe sous les immeubles, et ses dalles se mêlaient au parquet. Meubles et objets posés sur leurs tables montent avec lui, sinon la sonde les dit enfoncés. Autres adresses HD : non regardées (B1320).
- **Bois sous un store : mat** (couleur `c-bandeau`). Verni, le bandeau reflétait le ciel que le store lui cache : violet au café et chez Saint Jamais, bleu nuit chez Croizel, à 3 m de face. Mat, il retrouve le brun ou le vert de la devanture simple (rouge, vert, bleu sur la photo : 39, 7, 19 → 42, 5, 3 au café). Pas une matière de plus : une sixième bande décale l'atlas (vu : tables du café rouges, ourlet déchiré), et ni l'outil ni les essais ne le disent.
- **`cede: ["eglise", "magasins", "facade", "sol"]`** : sans rangées cédées, photos à 16,9 texels/m et lieu plus lourd ; avec les deux premières 37,0 ; avec les quatre 42,0, et plus léger. `bandes` (`simple_pres.py`) sait raccourcir une feuille de mur qui se répète. Avant / après aux mêmes poses, église, magasins et façades : pas de différence vue ; écart moyen 1,21, 1,86 et 1,45 sur 255 (`sol` : 0).
- **Corniche fermée jusqu'au mur (T901)** : le haut de la HD s'arrêtait 4 à 5 cm sous la pierre, on y voyait le ciel. `HAUTS` monte la corniche jusqu'à `haut` (d 0,02), joues comprises. L'essai `t901` mesure haut de la HD et bas du mur ; il échoue avec les trois paquets de T900. Calcul sur les autres lieux : fermé, sauf `marceau` au Havre, environ 1 cm (B1325).
- **Au soleil : `au_soleil` (T901, B1087)** : Pierre Cuvex et Caramel sont côté est. Les pièces du métier ne savent pas s'y tourner : la salle est cuite sur place, normales vers l'ombre, donc `pieces` vide et paquet plus lourd (135 à 182 Ko contre 62). Vu au soleil et sous un nuage, nuages arrêtés : la simple et la HD vont ensemble.
- **Taches sombres carrées sur les murs clairs** : c'étaient les « fenêtres » du reflet peint par `voiles` (`etalages_pres.py`), bleu nuit. Ici `voiles(A, fenetre=REFLET)`, gris clair ; **toute recette nouvelle ou reprise le passe** (T1028) ; celles d'avant gardent le bleu nuit jusque-là.
- **`pres_coupe.bords: "glace"` (T901)** : le sol et le plafond des baies de la simple prennent la teinte que la HD montre au ras de la glace. Sans lui, bande orange au pied de la vitrine, **visible à 11,5 m, donc à l'échange**. `vcFlat` est en `flatShading` : il ignore la normale du paquet, éteint les faces vers le bas (sable du sol) et orange celles vers le haut. Sols et plafonds passent donc dans la maille des photos, sur un seul texel de la bonne teinte (`texel`).
- **Même option, relecture de T901** (`deplier`, `unir`) : dessous, flancs et dos d'un store (brun foncé chez Caramel, saumon en HD) et, au soleil, bois du devant quittent `vcFlat` pour la feuille `boutiques`, chaque teinte HD peinte dans un carré libre de 16 texels ; le drapeau prend la normale de la rue (celui de Cuvex était gris, crème en HD) ; l'allège avance de 2 cm au nu des piles (fente vue de biais ; reste 7 mm au plus, l'arrondi du paquet, 1/128 m). Aucun triangle de plus. L'essai `t901` garde ces quatre points ; il échoue sur l'ancien paquet. Ne concerne que cette rue : `havre`, `vignon`, `malesherbes` et `amsterdam`, rejoués de force, sortent identiques.
- **Devanture de pierre (T931, Kuiten et Cosy)** : dans la simple, le panneau du pied avance de 2 cm au nu des jambages (fente vue de biais) et le dessous du bandeau quitte `vcFlat`, qui le rendait olive (`deplier`). En HD, `facade_pierre` ferme le bout de chaque joint contre le mur de la maison (ouvert de 2 cm, vu par `b1108`). `traverse` (`boutiques.py`) y dessine le bas du châssis d'acier de la HD ; sans lui, `marche-mur-invisible` échouait devant Cosy : cette règle ne voit pas la glace (matière de l'eau), et la photo avait remplacé le fond de la vitrine.
- **Deux matières dans un même plan clignotent (T931)** : la joue d'acier de `porte` tombait dans le plan de la pile de pierre (triangles sombres, de biais). `facade_pierre` arrête la pierre au bord de l'acier ; `t931` le vérifie. Les sept autres devantures de la rue ont la même superposition bois sur bois : teintes proches à Village, non mesurées aux six autres.
- **Éclat de soleil sur un laiton (T931)** : `lumiereDedans` donne à chaque sommet de métal son reflet du soleil, que la pièce soit à l'ombre ou non ; un abat-jour pile dans l'angle du miroir passe la borne de `t743` (13,8 pour 12, chez Kuiten). Le tourner n'y change rien (13,5 à 17 à tous les angles) : le déplacer de 10 cm, si (10,6). Les lampes cuites n'y sont pour rien.
- **Trois vitrines `vetements` sans air de famille (T931)** : Kuiten en pièces à vivre (piles, jupes, chapeaux, bois), Cosy en galerie blanche (cinq manteaux espacés, portant, rail de spots), Saint Jamais inchangé. L'essai `t931` refuse plus de la moitié de pièces communes.
- **Store long (T931, Village Madeleine)** : la photo de l'enseigne et du store s'arrêtait à 2 m du mur ; le store sort de 2,8 m, sa retombée restait noire. La profondeur suit maintenant le store (`recul`, `simple_pres.py`, que l'essai `t758` lit aussi). `raye` et `chaises` (`boutiques.py`) donnent à la simple les rayures, la guirlande et les chaises de la HD ; les bandes viennent de `rayures`, commune aux deux.
- **Jour bleu en haut des joues (T931)** : photo d'un texel trop courte par arrondi quand la densité baisse. Avec `bords`, l'outil descend aussi quand l'arrondi **ajoute** un texel. L'essai `t931` regarde les neuf adresses.
- **`serrer` (`annexe.py`, T931)** : chaque tableau du paquet compressé avec son meilleur réglage, mêmes octets une fois ouvert (l'outil le vérifie). Environ 42 Ko de moins : la rue était tombée à 37,5 texels/m, elle revient à 42,0. Seulement avec `bords`.
- **Ce que T931 change ailleurs : rien.** `havre`, `vignon`, `malesherbes` et `amsterdam` rejoués de force : maillages et images identiques, octet pour octet.
- **Bandeau de pierre à la clarté des piles (T934, Kuiten et Cosy)** : il cuisait dans la teinte `c-pierre`, plus sombre que la pierre taillée des piles, et l'ombre de la corniche s'étalait sur toute sa hauteur (une seule face). `taillee` lui donne la teinte des piles ; `facade_pierre` le coupe en trois hauteurs, l'ombre s'arrête à 10 cm de la corniche. Photo à 6 m, bas du bandeau de Cosy : 101, 96, 92 → 143, 132, 128 (piles 142, 132, 123).
- **N de KUITEN (T934)** : `lettres(francs='N')` (`devanture_pres.py`) le dessine en trois pièces d'égale épaisseur ; le contour courant l'affinait en pointe. Sur demande : EDENNE et LAND&DONKEYS ont le même N maigre et ne changent pas ici (B1382).
- **Un seul ton de pierre autour du nom, dans la simple (T934)** : `unir` lisait un texel à gauche et un autre à droite. Les deux côtés lisent maintenant le même carré, à la teinte du bord de la carte du nom.
- **`style.flancs` (T934, fiche)** : ferme les bouts ouverts, où l'on voyait le ciel : corniche des devantures simples (`boutiques.py`, triangle bleu) et devantures peintes des maisons, en applique de 10 cm (`maisons.py`, trou à gauche de Cosy). Une face posée sur le joint et tournée **vers** la boutique est le flanc de la voisine : `couper` ne la cède plus, sinon le trou se rouvrait dès que la HD se montrait (vu en photo ; la simple seule paraissait réparée). 400 triangles pour toute la rue. Un lieu neuf naît avec (`--nouveau`, T1028) ; un ancien le reçoit dans sa fiche à sa prochaine reconstruction.
- **Les vélos de v28 (T934)** : aucun effet caché de T931. v28 était la première reconstruction complète depuis la règle B1049 (`hors_rang` : 0,95 m entre un poteau et un rang de vélos), qui décale le tirage du mobilier. Vérifié en rebâtissant sans cette règle : les six places de v27, exactement ; avec elle, celles de v28. Six vélos avant et après ; gardé.
- **Ce que T934 change ailleurs : rien.** `havre`, `vignon`, `malesherbes` et `amsterdam` rephotographiés de force avec l'ancien et le nouveau code : paquets identiques, octet pour octet.
- **Trois boutiques d'enfants, trois mondes (T962)** : même métier `vetements` (seul à avoir des tailles d'enfant), et une vitrine propre à chacune, dessinée dans la recette de la rue : Petit Gâteau en bord de mer (phare, voiliers, vagues, mouettes, tableau marin), Kikks Junior en salle de glisse moutarde (planches à roulettes, ballon), Jacadit en chambre rose (cheval à bascule, lunes et étoiles). `t962` refuse plus de la moitié de pièces communes, deux à deux et avec Saint Jamais.
- **`facade(clair=0.1)` (T962)** : coupe le bandeau en trois hauteurs, comme `facade_pierre` : l'ombre de la corniche s'arrête à 10 cm. En une seule face, le blanc de Petit Gâteau sortait à 156, 155, 160 pour 210, 207, 211 dans l'ancienne simple. Les autres devantures de bois de la rue gardent leur bandeau d'une pièce.
- **Store clair (T962, Kikks)** : la carte du nom n'est pas cuite (lumière 1), le lambrequin l'est (0,84) : elle se lisait comme une étiquette collée. Il prend la teinte `c-lambrequin`, une lumière de 1 et des plis adoucis. Sur un store sombre, l'écart ne se voit pas.
- **`drapeau(sens=1)` (T962)** : retourne l'image d'une des deux faces quand le dessin a un sens (lune de Jacadit), pour suivre la simple.
- **`pres_coupe.rogne: ["sol"]` (T962)** : la feuille du sol (640 de large) n'est lue que dans sa moitié gauche ; l'autre s'en va, sans changer un texel lu. **Le grain du dallage, lui, se compte en parts de la feuille** (`sol.ts`) : la v30 a donc montré des dalles deux fois plus étroites en travers. Depuis T971, `rogner()` écrit dans la matière `uGrainX` (½ ici), et une répétition du grain refait 2,72 × 2,72 m comme en v29 (essai `t962`). La place gagnée reste. Une annexe qui lit la feuille fait refuser l'outil, comme pour `cede`. 1,82 Mio rendus, dont une partie va aux rangées de `boutiques` (1 096 → 1 232), ajoutées par pas de 16 et seulement ce qu'il faut. Sans elle, la densité tombait à 35,9 : **la feuille était pleine avant que le poids ne bloque**. Refusé si la feuille se répète. Autres lieux rejoués de force : paquets identiques.
- **`pres_coupe.deplace` (T1311)** : `{feuille: [[x0, y0, x1, y1, à droite, vers y 0]]}`, en texels de la feuille entière, pas de 16. Passe une carte seule, avec ses triangles, dans le vide d'une bande lue, avant que `bandes` ôte les rangées libres ; s'arrête si la place est lue ou si plus rien ne lit la carte. Sert à `tronchet` : la bande éclaboussée de la saleté tombait dans les rangées cédées aux photos, qui auraient perdu en densité.
- **Côté ombre : `return a_lombre(A)` (T971)**, pendant d'`au_soleil`, dans `tools/lieux/tronchet/pres.py`. L'atelier laisse au métal et à la laque (donc à tout bois `peint`) leur vraie normale ; il ne sait pas que la maison leur fait de l'ombre, et les flancs des montants, tournés vers le bout de la rue, prenaient le plein soleil : crème sur un bois gris, même sous le store. La recette couche hors des rayons toute normale qui voit le soleil. Posé sur Petit Gâteau, Kikks et Jacadit ; à poser sur chaque nouvelle boutique ouest de la rue. Posé par T991 (B1451) sur Madeleine, Croizel, Jamais et Centrale, dont des montants et des appuis paraissaient crème ; Kuiten et Cosy n'avaient aucune face tournée vers le soleil, leur paquet n'a pas changé.
- **Éclats de soleil (T962)** : deux chez Jacadit au-dessus de la borne de `t743` (12) : une étoile aux facettes trop raides (adoucies) et une suspension de laiton (déplacée de 15 cm : 8,3 au plus). Lancer `t743` avant de croire une vitrine finie.
- **Le Week-end, Rubber D, Arthus (T971)** : voisines contiguës, trois métiers (`cafe`, `bijoux`, `vetements`). Ce qui est propre à l'adresse est dessiné dans sa recette : murs jaune et bleu, chaises de rotin à deux tons ; `montre_geante` pendue devant quatre tringles de `bracelets` ; `corde` et ses dix caleçons (`calecon`), bustes (`bassin`), piles pliées (`plies`). `teintes(A, table, PIECES)` recolore une pièce du métier pour l'adresse sans toucher au métier : une montre de sport par couleur de bracelet.
- **Enseigne en drapeau restée derrière la HD (T971)** : `boutiques.py` la pose toujours à 2,95 m au moins (`z = max(z, 2.95)`), haut à 3,59 m ; quand `haut` est plus bas, elle ne cédait pas, et on voyait deux drapeaux (Arthus), ou deux images dans le même plan (Petit Gâteau, en ligne depuis la v30). `drapeau: 3.65` dans l'entrée de `paquet.pres` ; dans la recette, `drapeau(z=2.95)` au moins. `t971` le vérifie pour toute la rue. Ailleurs, rien ne reste : `t1028-drapeaux` le compte dans chaque lieu qui a une boutique HD (T1028), faite à la main. Une boutique `auto` garde, elle, la corniche, le store et le drapeau de la simple : le même essai vérifie que sa HD n'en redessine aucun et que rien ne reste devant ses glaces (T1064).
- **Ourlet de store (T971, Le Week-end)** : 2,2 cm crème sur toile rouge faisaient un pointillé blanc à 12 m, que la simple n'a pas. Le prendre à peine plus sombre que la toile.
- **Terrasse profonde : `devant` ne s'oublie pas (T971).** Sans lui, la simple ne cède qu'à 1,3 m : au Week-end, sa toile, ses lampes et son second rang de tables restaient dessinés sous la HD (chaises brunes aux pieds des neuves). `devant: 2.9`, essai `t971`. À l'inverse, ce que la simple allume sous sa toile doit exister en HD, sinon cela s'éteint à l'échange : `spot()` pose cinq lampes à fleur, payées par des faces du lambris que la banquette cache en entier (`derriere_banquette`).
- **Étame, Aubaine, Sophie-flore (T991)** : trois voisines du même métier (`vetements`), le seul prêt dans ce bout de rue ; ce qui les sépare est dessiné dans leur recette. Étame : une seule grande glace basse, nœud de satin d'1,30 m, trois pyjamas en ligne, rose. Aubaine : pièce noire, deux photos géantes, kimono grenat bras ouverts, éventails. Sophie-flore : la porte au milieu, quatre robes fleuries (quatre coupes, quatre imprimés), guirlandes et seaux de fleurs.
- **Relecture de T971, corrigé par T991** : une image qui se répète le long d'un objet se reprend **à l'envers une fois sur deux et à 4 % du bord de sa tuile** (`haie`) ; reprise à 0, elle lisait la tuile voisine, un fil rouge au milieu des haies. Une carte de nom posée sur un lambrequin clair n'a pas de grain (`nom(…, grain=0)`), et le lambrequin prend le ton que la carte a à l'écran, mesuré (Kikks). Laissés au backlog, communs à d'autres lieux : dessus de tables simples gris bleu (B1471), corniche coupée au-dessus d'Arthus (B1472).
- **`allege(A)` (T991)** ôte, après la cuisson de la lumière, les faces d'objets qu'aucun œil de la rue ne voit (`caches.c`, 0,4 à 8 m, cinq hauteurs). Il ôte aussi l'envers du mur au-dessus des glaces (d -0,08, z 2,62 à 2,95) : le jeu ne le dessine pas (il tourne le dos à la rue), mais `simple_pres.py`, qui ne regarde pas le sens des faces, le prenait pour un linteau blanc et cachait la guirlande de Sophie-flore dans la devanture simple. **Seulement les faces qui tournent le dos à la rue (T1010)** : il ôtait aussi le panneau posé contre le jour au-dessus de la salle, et le ciel passait sur 8 cm en haut des glaces. Autres boutiques : non regardées.
- **Éclat de laiton : balayer avant de cuire (T991).** Deux suspensions sur six passaient la borne de `t743` (17,5 et 15,5 pour 12) ; un déplacement au jugé de 18 cm n'a pas suffi. Déplacer la lampe revient à déplacer l'œil à l'inverse : `lumiereDedans` appelée avec un œil décalé de ±30 cm donne la carte des bonnes places en une seconde, une cuisson en prend sept minutes.
- **Rien ne passe au-dessus des glaces (T1010)** : l'essai `t1010` lance des rayons du trottoir par le haut de chaque baie des dix-huit boutiques, dans les faces que le jeu dessine. Au-dessus d'une porte, le panneau touche le plafond de l'embrasure (d -0,14) ; à -0,145, 5 mm de ciel passaient à six portes.
- **Un vêtement posé sur un buste le suit (T1010)** : `ruban_corps` (col, bretelle) et `ceinture` lisent la forme du corps ; une bande droite s'y enfonce et son bord se lit en dents de scie. `torse(…, vetu=True)` rentre la peau sous le vêtement.
- **`pres_coupe.ciel: ["<clé>"]` (T1010)** : la photo d'une boutique sombre prend aussi le reflet du ciel que la HD a dans le haut de ses glaces, mélangé sur les couleurs affichées comme à l'écran. Sans lui, Aubaine passait du noir au gris clair à l'échange. Pour les boutiques nommées seulement ; `TRACE_CIEL` est à monter quand ce code change.
- **Place après T1010 (v34)** : 39 appels, 23,716 Mio de textures, 1 876 156 octets, 45 072 de plus que sans photos sur 51 200, 42,0 texels/m.
- **Place qui reste (T991, `tronchet` v33)** : 39 appels sur 40 ; textures 23,716 Mio sur 24, soit 0,284 libre ; 54 698 triangles au pire sur 60 000 ; 221 252 octets libres sur 2 097 152 et 192 444 sur les 1 600 000 téléchargés ; 44 816 octets de plus que sans photos, sur les 51 200 de `octets_en_plus` (somme pour deux lots ; accord du 30 déc. : 51 200 par lot, à ajouter au suivant). **Aucun lot de trois ne tient plus à 42 texels/m** : il en faut 0,50 Mio. Suite : « Finir la rue », ci-dessous.
- **Place qui restait (T971, `tronchet` v32)** : 39 appels sur 40 ; textures 23,216 Mio sur 24, soit 0,784 libre ; 55 005 triangles au pire sur 60 000 ; 249 436 octets libres sur 2 097 152 ; 17 012 octets de plus que sans photos, sur les 51 200 accordés. Ce lot avait pris 0,50 Mio de textures.
- **Place qui restait (T962)** : `tronchet` v30 pèse 1 820 228 octets, 10 128 de moins que sans photos : les 51 200 accordés ne sont pas entamés. Bornes du lieu : 39 appels sur 40 (une boutique HD n'en ajoute pas), 22,716 Mio de textures sur 24, 55 126 triangles au pire sur 60 000, 276 924 octets libres sur 2 097 152.
- **Place qui restait (T934)** : marge avant de peser plus que sans photos 17 716 octets (18 364 en v28) ; textures et 42,0 texels/m inchangés. La suite vaut pour v28.
- **Place qui restait (T931)** : appels 39 sur 40, textures 23,831 Mio sur 24, 53 318 triangles sur 60 000, paquet 1 808 568 sur 2 097 152. **Premier blocage : le poids des photos de la simple.** Le lieu ne doit pas peser plus que sans photos ; il reste 18 Ko, et ce lot en a pris environ 46 (marge de 20,5 Ko en v27, dépassée de 25,7 Ko avant `serrer`). À ce rythme **aucun lot de trois ne tient plus à 42 texels/m** : toute la rue perdrait en finesse, sauf octets gagnés ailleurs ou règle changée par le propriétaire (le plafond du paquet, lui, laisse 288 Ko).
- **`TRACE_GLACE`** (`simple_pres.py`) : à monter quand le code de `bords` change, sinon l'outil répond « à jour » et ne refait rien. `TRACE` seul referait tous les lieux.
- **`otees`** (`simple.json`) : rangées ôtées de `facade` par `bandes` (288 sur 2048). Les essais des murs (`test/lieu/raccord.mjs`, t451) les relisent pour retrouver la bonne rangée.
- **Essais de la rue**, depuis `client/` : `npx vitest run $(grep -lis tronchet test/*.test.mjs) t736 t737 t743 t758 t767 commerces b1108` (environ 4 min 30). Choisir par numéro de tâche avait manqué t383, t384, t389, t451 et t743 : CI rouge sur la PR #376.
- **Densité arrondie** (`simple_pres.py`) : 37,04 noté 37,0 donnait à un morceau un texel de trop, hors de sa baie. L'outil descend tant que l'arrondi **ôte** un texel ; un texel de plus ne déborde pas. La première version (T900) changeait aussi `havre`, `vignon` et `malesherbes` sans monter leur version : rejoués avec celle-ci, eux et `amsterdam` sortent identiques.
- **Défauts restants** : globes et petites lampes de la simple aux bords en escalier à 3 m (42 texels/m) ; appui des vitrines de la simple uni, plus large que celui de la HD (sa teinte est maintenant celle de la HD) ; bois au soleil un peu plus rose dans la simple, vu de près ; soffite de la porte de Croizel rosé dans la simple, blanc en HD ; trou d'un pixel au coin haut des simples de Saint Jamais, Centrale et Croizel, déjà là en v25 (B1324) ; grand panneau bleu uni chez Cuvex (il vient du métier) ; terrasses simples des deux cafés plus grossières que la HD ; plafond au-dessus de la porte de Village Madeleine vert clair dans la simple, blanc en HD ; mannequins sans visage.

### Finir la rue : étude de la place (T991, rien de réalisé)

**Ce qui reste : 28 boutiques** (dix lots), sans compter les deux fermées, les travaux et le local à louer.
- **Métier prêt, 19** : `vetements` 15 (Charles Cotonay, Princesse tim.tom, Colombine et Arlequin, Comptoir des Cantonniers, Bain de Sucre, Cérès, Falconerie, Christine Faure, Andies, Bleu Furet, Rosa Clarté, Veille, Natalyse, Éden Parc, Café Bouton, qui vend des chemises), `beaute` 2 (Savon, Marionneau), `hotel` 2 (Masséna, Chavanel).
- **Métier voisin à compléter, 3** : Gold Réunion (`bijoux`), La Bagagère (`chaussures`), Palais des Fées (`epicerie`). **Sans métier, 6** : La Grande Coutellerie, Mandura, Le Creusé, Bolida, No Smocking Club, Helssy Hair.

**Besoin**, au rythme de T971 et T991 (mesuré) : 0,50 Mio de textures et 28 Ko par lot, soit 5 Mio et 280 Ko pour dix lots ; libres : 0,284 Mio et 221 Ko. Les textures bloquent tout de suite, les octets au huitième lot ; les appels ne bougent pas (39 sur 40).

| Façon | Gain | Coût | Risque | Travail |
|---|---|---|---|---|
| **A. Tasser les feuilles** : `boutiques` lue à 84,2 %, `eglise` à 66,4 %, `magasins` à 55,6 % (mesuré) ; replacer les morceaux au plus serré, sans toucher un texel | 1,45 Mio si l'on remplit à 90 % (calculé ; 2,37 à 100 %) : avec le libre, **trois lots** | 0 appel, à peu près 0 octet | faible : un morceau mal replacé se voit, la comparaison avant / après le trouve ; bords à garder contre le filtrage | petit à moyen, dans `simple_pres.py`, en option de lieu comme `rogne` |
| **B. Couper `tronchet` en deux** au carrefour (y 815 à 821) : 10 boutiques à faire au sud, 18 au nord | chaque moitié ne garde que ses photos (`boutiques` lue : 4,12 et 2,57 Mio sur 7,42), le sud perd la vue de `haussmann` (1,20), le nord celle de la Madeleine (2,08) : environ 4,3 Mio libres au sud, 6,7 au nord (calculé, vue lointaine de l'autre moitié comptée 0,5) : **toute la rue** | une porte et deux vues lointaines de plus ; appels à mesurer (la vue de `haussmann` : 8 maillages, celle de la Madeleine : 7) ; un second paquet à charger | moyen à fort : chaîne `madeleine` → sud → nord → `haussmann`, « deux lieux chargés au plus », raccords `vignon` et `mathurins`, voitures, clés des essais, protocole | grand : un nouveau lieu, relecture comprise |
| **C. Photos dans une feuille à part**, par moitié de rue, la proche seule en mémoire | environ 2,3 Mio (la moitié des 4,54 Mio de photos, calculé) : quatre lots de plus | au moins 2 appels de plus, donc 41 sur 40 | moyen : code du moteur, photo absente à 60 m si le réseau traîne | moyen |

Partager des photos **entre lieux** ne gagne rien ici : aucune boutique n'est dessinée par deux lieux proches, sauf dans les vues lointaines, et une feuille partagée tient la même place en mémoire. Baisser la densité (42 texels/m) est exclu.

**Conseil : A d'abord** (neuf boutiques, sans changement visible attendu, même image à prouver aux mêmes poses), avec des boutiques au métier prêt ; **puis B** seulement si le propriétaire veut les dix-neuf dernières. À vérifier avant B : le nombre d'appels au pire endroit de chaque moitié, porte ouverte.

## Pose automatique (T995, 30 déc.)

**Demande du propriétaire** : une première version des intérieurs partout, sans dessin par boutique. Essai sur la rue Tronchet, à étendre rue par rue s'il lui plaît.

**Principe.** La devanture simple garde piles, bandeau, enseigne, store, retours et glace. Entre les piles, ses cartes peintes cèdent à un châssis, un soubassement et une porte en relief, à ses couleurs (`vcFlat`), puis à la pièce du métier déjà partagée.
- Pourquoi un châssis : glaces ouvertes derrière la façade telle quelle, la porte restait une carte peinte, plate à 3 m.
- Pourquoi aucune photo de la pièce dans la simple : la mémoire d'images de `tronchet` est pleine (0,284 Mio libre) ; rue d'Amsterdam, T1290 les a mises dans la place libre. Tout tient dans le paquet de près, sans texture ni matière à lui ; les 16 feuilles du lieu sont les mêmes à l'octet près.

**Usage** (`tools/lieux/commun/pres_auto.py`, tout lieu dont les façades passent par `boutiques.py`) :

```
python3 tools/lieux/commun/pres_auto.py <lieu>                  # dit ce qu'il ferait de chaque boutique
python3 tools/lieux/commun/pres_auto.py <lieu> --poser [clé …]  # inscrit les possibles dans la fiche, « auto »
python3 tools/lieux/commun/pres_auto.py <lieu> --batir          # bâtit celles-là seules, refait la coupe du lieu
```

Il relève place, largeur, baies, porte et teintes en rejouant le constructeur du lieu (`devantures.json`) ; la garniture vient du commerce et d'une `variante`.

**Ce qu'il refuse**, avec la raison écrite :
- une place tenue par une devanture faite à la main ou à part ; `auto` et `aPart` ensemble arrêtent l'outil. Pour refaire à la main une boutique `auto` : ôter sa ligne de la fiche, puis la méthode d'avant ;
- un commerce qu'aucune garniture ne réclame, un métier pas encore prêt, un local vide, un bout de rue voisine ;
- une boutique d'angle déjà en HD dans la rue voisine (`croisee`), ou une autre façade du même coin dans le même lieu (`coins_de_rue`, plus de 0,5 m² en commun, T1063) : les deux pièces se traverseraient.

**Murs cachés (B1477, réglé dans l'outil).** Un mur aveugle, souvent d'un lieu voisin, que la simple cachait, devenait une lame grise derrière la glace. Il est taillé au bord de la pièce, jusqu'au plafond (`ouvrir_maille`) :
- du lieu même : sous `pres/<clé>`, ôté quand la HD se montre ;
- d'un voisin : sous `<lieu>/voisin`, ôté tant que ce lieu est ouvert, rendu sinon (`ouvrir_chez`). Le voisin rebâti seul le refait de lui-même, et monte d'une version s'il est en ligne ;
- s'il en reste un, `--batir` s'arrête et le nomme ; la barrière d'une rue voisine fermée (`<lieu>-<porte>`) ne compte pas.

**Trois trous de la première version (T1053, réglés dans l'outil)**, trouvés à la relecture de la rue Tronchet :
- **On mesure, on ne tire plus de rayons.** `perces` rogne chaque triangle à la pièce, à 6 cm de ses bouts. Les rayons s'arrêtaient à 30 cm : un mur restait debout au bord de l'Hôtel Chavanel, du Café Bouton et de Marionneau.
- **Au coin d'une rue, c'est la cloison qui se pousse** (`retraits`). Ces murs-là sont la vitrine de la boutique d'à côté, qui mord de 17 à 24 cm : la tailler l'aurait ouverte, vue de l'autre rue. Un mur du voisin qui reste à moins de 30 cm (`RETRAIT`) d'un bout n'est donc pas taillé : la pièce est bâtie plus étroite, à ses vraies cotes, et passe devant ; ce qui pendait au mur suit. L'outil écrit `retrait` (les deux cloisons, en mètres) dans `devantures.json`. Au-delà, le mur traverse vraiment : il est taillé.
- **Les bouts jusqu'à la pierre** (`joues`, T1352) : là où aucun retour de la simple n'atteint la pierre relevée 3 cm après le bout (soubassement voisin qui avance de 6 cm, mur au-dessus du bandeau), le châssis ajoute une joue jusqu'à elle. Rien si le retour y est déjà. Pas réglé : entre deux devantures voisines en saillie, `b1108` n'a aucune pierre à mesurer (« 0 mesuré »).
- **Le devant aussi.** `cede` va à 14 cm devant la façade, même pour une devanture de pierre (Christine Faure gardait 19 triangles, 17,3 m², de sa vitrine peinte). `baie` ôte entre les piles ce que la maison y avance : un jambage de pierre mordait de 10 cm sur la porte de Colombine et Arlequin.
- **Le châssis monte 4 mm derrière le bandeau.** Il s'arrêtait 6 mm dessous, et un jour courait en haut des glaces.

**Rue en biais (`repere`, T1064).** Le lieu se bâtit avec le soleil tourné de l'angle de la rue. Le relevé fait pareil (`jour_du_lieu`), puis remet le soleil du jeu : `--poser … --batir` en une commande donne les mêmes octets qu'en deux. Avant, la forme en une commande cuisait la lumière sous un soleil faux, et le relevé notait une `lumiere` fausse pour les rues en biais. **Un `devantures.json` de rue en biais écrit avant T1064 est à refaire**, et ses boutiques à rebâtir. `mathurins` l'a été. `tronchet` n'est pas en biais : rien n'y change.

**Limite de `--retirer`** : un mur qu'un voisin cache tant que cette rue est ouverte n'est pas rendu tout de suite ; il est derrière la vitrine peinte, donc invisible, et revient quand le voisin est rebâti.

**Une boutique que rien ne garnit** (la sonde refuse tout) est laissée de côté, `LAISSÉE DE CÔTÉ` à l'écran, et la rue continue ; si elle était déjà livrée, l'outil s'arrête.

**Deux voisines du même métier** : la variante décale mannequins, meubles du fond, teinte du mur, comptoir et côté du comptoir. Un mannequin ne revient qu'une fois tous les autres sortis.

**Lumière.** Au soleil, la pièce resterait éclairée par la rue : un sixième nombre, `-1`, dans la pose d'une pièce retourne ses normales (`assembler`). Page : 21 octets de plus. L'éclat du laiton est calculé avant de bâtir (`Eclats`) : la pièce fautive est poussée de 4 à 24 cm.

| Mesuré rue Tronchet | Posée toute seule | Faite à la main |
|---|---|---|
| Octets, sans le métier | 13 880 à 26 428 | 62 948 à 193 776 |
| Triangles, métier compris | 1 331 à 5 897 | 4 068 à 5 999 |
| Appels | 2 | 3 |
| Textures à elle | 0 | 1,43 à 1,66 Mio |
| Temps d'outil | 2,3 s par boutique, plus 18 s de relevé, 7 s de métiers et 13 s de coupe par lieu | un lot de trois par agent |

Lieu (`tronchet` v35, contre v33 en ligne) : +2 040 octets, +124 triangles, 31 mailles avant et après, 39 appels, 23,6 Mio. `vignon` v19 : +812 octets, et ses photos passent de 34,0 à 33,1 texels/m (sa propre borne d'octets) ; `haussmann` v23 : +184. Les 18 paquets faits à la main sortent identiques. T1053 : `tronchet` v36, +388 octets sur v35, photos à 42,0 texels/m ; les 14 paquets, +1 264 octets en tout ; `vignon`, `mathurins`, `haussmann` et les 18 à la main n'ont pas bougé.

**Rue Tronchet** : 28 boutiques restaient. **Quatorze posées** : Andies, Falconerie, Charles Cotonay, Colombine et Arlequin, Savon, Comptoir des Cantonniers, Éden Parc, Natalyse, Veille, puis Hôtel Chavanel, Hôtel Masséna, Christine Faure, Marionneau, Café Bouton. **Une au métier prêt, garniture à écrire** : `orchange` (bijoux). **Treize sans métier** : bas, lingerie, mariée, `vapeur`, bain (deux), meubles, cuisine, rideaux, sacs, thé, couteaux, coiffure.

### Ajouter une garniture (T1048)

Un métier = un fichier `tools/lieux/commun/garnir_<métier>.py`, trouvé tout seul : aucune ligne commune à modifier. Le contrat est en tête de `garnitures.py` (registre, `Plan`, `file`, `rampes`, `salle`) ; modèles : `garnir_vetements.py`, `garnir_beaute.py`, `garnir_hotel.py`.

- `COMMERCES = {commerce: genre}` : ce qu'il garnit ; le genre arrive dans `P.genre`.
- `BOUTIQUES = {clé: genre}`, facultatif : une boutique précise rangée sous un autre commerce (une pharmacie sous `beaute`) ; passe avant son commerce.
- `SAUF = {clé: ce qu'elle est}`, facultatif : une boutique de ses commerces qu'il ne garnit pas (`ongles` sous `beaute`) ; un autre fichier peut la prendre par `BOUTIQUES`.
- `garnir(P)` pose les pièces et rend `(module du métier, fonction qui bâtit la salle, lampes, matière des estrades ou None)`.
- Deux fichiers qui réclament la même place : l'outil s'arrête et nomme les deux. `python3 tools/lieux/commun/garnitures.py` dit qui garnit quoi et ce qui attend.
- `P.doser(places)` partage les triangles : chaque place est une liste [le plus garni … le plus simple] de pièces `(nom, s, d, z, angle)` ; toutes reçoivent d'abord le plus simple, puis montent d'un cran à tour de rôle. Lampes et comptoir en premier : dans une grande salle, ce qui vient à la fin peut manquer.
- `MURALES`, dans le métier : les pièces accrochées. Contre l'étoile d'un reflet, l'outil pousse la pièce fautive ; un cadre glisse alors le long de son mur, sans le quitter. Si la poussée fait entrer une pièce dans sa voisine et que les six garnitures échouent, l'outil les reprend en cherchant une autre place (12 tours au plus).
- La variante (`P.v`) est le rang de la boutique parmi celles de son métier dans la rue : faire changer d'abord ce qui se voit de loin (bois, banquette, table, lampe, côté du comptoir), ensuite la vaisselle.
- **Marche à suivre** : 1. lire dans le métier `MODELE`, les cotes, `salle` et ses options ; 2. écrire les genres et leurs tables ; 3. essayer à blanc sur toutes les façades relevées, trois variantes chacune, **reflets compris** (`assembler`, pas la géométrie seule : la pièce qui brille est déplacée au dernier moment) ; 4. photographier six boutiques de largeurs différentes dans une copie de travail jetable, de face et de biais.
- **Café** (`garnir_cafe.py`) : quatre décors, `zinc`, `brun` (cafés de quartier), `chene`, `metro` (coffee shops). **Restaurant** (`garnir_restaurant.py`) : bistrot (vichy, ardoise, carafe), brasserie (nappe et marbre, tireuse, long comptoir), table soignée (nappes blanches, bougies, aucune suspension), trattoria, cantine ; trois teintes de bois et de banquette par genre.
- **Mesuré à blanc, reflets compris, trois variantes par façade (30 déc.)** : café, 30 boutiques de 2,6 à 12,4 m, 90 essais sur 90 dans les bornes ; restaurant, 48 boutiques de 2,6 à 13,2 m, 144 sur 144. Au plus 5 898 triangles, 52 044 octets, 2,19 Mio. Refusées : cinq par la largeur (admis : 2,4 à 14 m), les cantines asiatiques par le tri. Façade sans porte relevée (`mthako2`, 6,2 m) : admise.
- Une cantine asiatique n'est ni un café ni un bistrot : `SAUF` dans les deux, son métier est T1052.
- **Une rue collée à une autre** (T1056, ferme B1512 et B1491) : `intrus` regarde la salle et l'ouverture entre les piles, dans tous les lieux, mailles de `entiers` comprises. Refusées à `pepiniere`, à blanc : `pclarkelin`, `ptrigodon`, `petabli` (leur mur est déjà rangé pour une troisième rue : un triangle n'a qu'une rangée), `parche` et `pmidorel` (dessinées aussi par `augustin`).
- **Un seul commerce à plusieurs façades** (`mtgreville`, `mtgreville2`, `mtgreville3`, même enseigne) : même `variante`, donc même décor, donnée par `poser` à moins de 25 m (T1063) ; plus rien à mettre à la main.
- `garnir_asiatique.py` (T1052) : quatre cuisines (`japon` par défaut ; `BOUTIQUES` range les chinois, vietnamiens et grillades), quatre décors chacune (deux aux grillades) ; le comptoir d'abord, puis les tables avec les triangles qui restent, cinq au plus.
- `garnir_salonthe.py` (T1052) : `salon` (tables, gâteaux, papier peint et sa banquette) ou `marchand` (mur de boîtes, vrac en vitrine, aucun siège), quatre décors chacun ; `civette`, une cave à cigares sous le commerce `the`, n'est pas garnie.
- Changer une garniture refait toutes les boutiques déjà posées de ce métier : toucher aux trois premières change la rue Tronchet.
- Piège : la sonde refuse un objet posé sur un autre déjà porté par le meuble ; le `bureau` de `bijoux` a son plateau au milieu, à ±0,15 m : poser à 0,33.
- L'ancien étalage de la simple s'ôte tout seul : l'outil ajoute à `pres_coupe.entiers` les mailles `<lieu>-boutiques…` et `<lieu>-mobilier…` qui touchent une salle posée (T1056, ferme B1489 et B1494), pour les seules boutiques `auto`. Rien à écrire dans les fiches de `vignon` et de `malesherbes`.

**Prêtes au T1049** (éprouvées à blanc sur les façades relevées, rien de posé) :

| Garniture | Ce qui change d'une variante à l'autre | Limites |
|---|---|---|
| `bijoux` : `bijoux`, `or`, `joaillerie`, `orfevre` ; `horlogerie`, `montres` | boutique verte à niches ou claire à rayons, écran, bureau ou colonne vitrée, lustre ou suspensions, ordre des groupes ; l'horloger : montres, pendules au mur, aucun buste | `orfevre` est habillé en joaillier : le métier n'a ni couverts, ni coupes, ni plats |
| `chaussures` : `chaussures`, `baskets`, `bottines` | cinq accords de murs et de bois (quatre pour les baskets), rayon et vitrine du genre, coin d'essayage | aucune |
| `opticien` : `optique` | lunetier à tiroirs (paire) ou boutique claire (impaire), lunettes géantes, table ou bureau, douze groupes de vitrine | le tableau de lettres revient deux ou trois fois dans la version à tiroirs : il est peint dans le mur du métier |

Un local de moins de 2,4 m reste refusé par l'outil (`amcarats`, `amcordonnier`, 2,36 m). **Boutique d'angle** : si l'immeuble est moins profond que la salle (3 m) sous la rue d'à côté, l'outil refuse et dit le fond mesuré (`fond_libre`, T1056 ; `finchley`, 1,2 m). Pas de salle moins profonde : aucune des façades relevées ne laissait un fond entre les deux qui la rende utile. Essai : `garnitures-metiers.test.mjs`, quatre façades inventées par métier, première garniture acceptée.

**Épicerie, chocolatier, boulangerie, pharmacie (T1050)**

| Fichier | Prend | Ce que la variante change |
|---|---|---|
| `garnir_epicerie.py` | `bio` ; par leur clé : épicerie fine (`pouilles`, `nonna`), miel, vrac, supérettes | étal de cageots ou vitrine à la coupe, tables, gondoles, ordre des rayonnages, sol, lampes |
| `garnir_chocolatier.py` | `chocolat` ; `am-berlingot` en confiserie. Pas `beignets` : le métier n'a ni beignet ni présentoir à beignets | maison brune ou confiserie menthe et rose, deux listes de vitrine chacune |
| `garnir_boulangerie.py` | `pain` | pain, pâtisserie, viennoiserie ou goûter en vitrine, comptoir, globes, sens du mur peint |
| `garnir_pharmacie.py` | par leur clé seulement : elles sont rangées sous `beaute` ou `vide`. Une pharmacie qui n'y est pas inscrite devient une parfumerie | officine claire (postes séparés, écrans) ou ancienne (boiseries, bocaux), ordre des rayons, affiche |

- **Un mur peint porte ses propres tableaux vides.** Celui de la boulangerie en a deux : `mur` choisit le départ et le sens pour qu'un seul se voie, sous l'ardoise écrite ; au-delà de 9,9 m il en vient un second, écrit aussi, comme dans la boutique modèle. Un autre mur peint : regarder d'abord ce qui y est dessiné.
- **Boucle sans fin (B1487, B1490, B1492, fermées).** `salle` avance le long du mur par pas flottants ; un pas qui tombe un cheveu avant la fin du motif n'avançait plus. Les sept métiers qui déplient leur mur ainsi (`agence`, `bijoux`, `boulangerie`, `cafe`, `hotel`, `rapide`, `restaurant`) passent au motif suivant quand le reste est nul (`k + 1, 0.0`). **Un métier neuf le fait aussi** ; `garnitures-metiers.test.mjs` rejoue, pour chacun des sept, des départs qui bloquaient : ôter la garde d'un seul le fait rougir (T1064 ; avant, deux métiers sur sept étaient protégés). Un métier neuf s'ajoute à la liste de cet essai.
- **Pied des façades de pierre (`bout_de_pied`, T1064).** Le bas des glaces avance de 5 à 10 cm, la pierre de 2 seulement : ses deux bouts se ferment, sinon le sol de la salle se voit de biais. `b1108` le mesure pour chaque boutique posée. Reste : sur les façades en bois, le rebord dépasse la pile de 3 cm sur 3,5 cm de haut, bout ouvert.
- **Étoiles connues, rue Tronchet** : `marechal` (lampadaire) et `marionnette` (flacon géant), dites par `--batir`, non reprises.

### Rues à poser (compté par le tri le 31 déc., T1300)

Façades possibles au tri / façades relevées. Les essais en écartent ensuite (rue de la Pépinière : voir les chiffres plus bas). Celles déjà posées par l'outil sont comprises. **Voisins** : lieux dont il faudrait tailler des murs ; ne pas poser un lieu et un de ses voisins en même temps.

| Lieu | Possibles | Voisins |
|---|---|---|
| `vignon` | 96 / 132 | posée (T1481 : 60 façades), 36 laissées de côté (`ecartee` : 20 pour une étoile de soleil annoncée au bâti, 6 par `t995`, 8 par `t743`, 2 pour le poids de la coupe, B1890) ; vue de loin encore peinte (`pres_coupe.autos` absent) : `haussmann`, `havre`, `madeleine`, `royale`, `tronchet` |
| `malesherbes` | 52 / 67 | posée (T1304, 36 façades ; T1457, 37) : `augustin`, `pepiniere`, `royale` (paquet changé : `augustin`) |
| `pepiniere` | 49 / 72 | posée (T1300 ; T1457, 29) : `augustin`, `haussmann`, `havre`, `malesherbes`, `tronchet` (paquets changés : `augustin`, `havre`) |
| `amsterdam` | 45 / 61 | posée (T1230b, 37 façades ; T1458, 38) ; huit retirées (B1630), que `--poser` sans clé **remettrait** : elles ne portent pas `ecartee` |
| `maubeuge1`, `maubeuge2`, `maubeuge3` | 39 / 53, 29 / 48, 33 / 47 | posées (T1453 : 40, 33 et 37 façades), rien de plus à poser ; l'une l'autre, de proche en proche |
| `batignolles` | 29 / 42 | posée (T1458 : 29 façades), neuf laissées de côté par les essais (`ecartee`), rien de plus à poser : `clichy`, `villiers` |
| `villiers` | 26 / 31 | posée (T1455 : 28 façades) : `batignolles`, `monceau` |
| `elysees` | 30 / 43 | posée (T1303, 16 façades) : `georgev`, `rondpoint` |
| `georgev` | 24 / 43 | posée (T1307, 19 façades), rien de plus à poser (T1458) : `elysees`, `etoile`, `rondpoint` (un bâti les recoupe) |
| `rondpoint` | 19 / 20 | posée (T1312, 5 façades) : `champs`, `elysees` |
| `tronchet` | 24 / 76 | posée (T1457, 24 par l'outil, 18 à la main) ; `havre`, `vignon` |
| `garnier` | 23 / 23 | posée (T1480, 13 façades), dix laissées de côté (`ecartee`), rien de plus à poser : `capucines`, `fayette`, `opera` (paquets changés : `capucines`, `opera`) |
| `fayette` | 21 / 28 | posée (T1453 : 17 façades), rien de plus à poser : `opera`, `peletier` |
| `peletier` | 17 / 22 | posée (T1453 : 17 façades), rien de plus à poser : `fayette`, `opera` (paquet changé : `fayette`) |
| `mathurins` | 17 / 34 | 16 posées ; la dix-septième, `mtencrier`, est hors d'atteinte (T1457) |
| `monceau` | 15 / 19 | posée (T1455 : 15 façades) : `villiers` |
| `wagram` | 33 / 40 | posée (T1455 : 21 façades) : `etoile`, `ternes` |
| `madeleine` | 14 / 40 | posée (T1313, 12 façades ; T1457, 14) : `malesherbes`, `royale` |
| `haussmann` | 18 / 35 | posée (T1483 : 8 façades), dix laissées de côté (`ecartee`) : six dont la devanture est dans le paquet d'`opera` (B1891), deux enseignes au vrai nom (B1892), `manguier` (B1893), `zarabelle` (B1894). Le relief de ses devantures a son maillage (`style.relief_a_part` de la fiche, `partage.py`) : versé dans `haussmann-volumes`, l'outil ne le voyait pas, ajoutait des joues inutiles et taillait 139 triangles par boutique : `augustin`, `havre`, `mathurins`, `opera`, `tronchet` (paquets changés) |
| `royale` | 10 / 13 | posée (T1330, 9 façades), au nord de la rue Saint-Honoré seulement (B1774) : `madeleine`, `malesherbes` |
| `montmartre` | 1 / 2 | posée (T1483 : `mon16livres`), rien de plus à poser : `capucines` (paquet changé) |
| `capucines` | 0 | aucune devanture simple au relevé (toutes refaites par numéro) : rien à poser par l'outil (T1483) |
| `havre`, `maubeuge4` | 0 / 3, 0 / 2 | |
| `clichy` | 31 / 53 | posée (T1391, T1450, T1451, T1458 : 22 façades) : `batignolles` (paquet changé) ; restent possibles au tri mais non posées : `cybraise`, `cyvernis`, `cylotus`, faux métier (`clichy.md`, T1451) |
| `esplanade`, `notredame` | aucune façade relevée | |
| `augustin` | non compté | son bâti ordinaire tombait (`atlas_serre.serrer`, « lit les rangs », B1685) ; réglé par T1312, à compter de nouveau |

**Rues finies, tri repassé le 2 janv. (T1452)** : aux trois `maubeuge`, à `fayette` et à `peletier`, les 118 façades possibles sont exactement les 118 posées, et le relevé ressort identique. Les 80 autres, par raison :

| Lieu | Sans garniture | Déjà écartées par un essai ou la sonde | Local vide | Coin de rue | Plus de 14 m |
|---|---|---|---|---|---|
| `maubeuge1` (19) | 14 | 5 | 0 | 0 | 0 |
| `maubeuge2` (24) | 15 | 5 | 2 | 2 | 0 |
| `maubeuge3` (16) | 13 | 2 | 1 | 0 | 0 |
| `fayette` (13) | 4 | 6 | 0 | 0 | 3 |
| `peletier` (8) | 3 | 3 | 1 | 1 | 0 |

- **Sans garniture (49)** : agence 12, emploi 11, épicerie 7, beignets 4, laverie 4, primeur 3, fleurs 3, et une chacune pour voyages, animaux, billard, motos, écran.
- **Depuis T1453**, la plupart de ces commerces ont un métier : voir plus bas.
- **Écartées (21)** : clarté 11 (`t743`), garniture 5, étoile de soleil 3, autre essai 2.

### Métiers proches (T1453, 2 janv. 2027)

Accord du propriétaire pour cette passe : livrer les boutiques restantes « quitte à faire des approximations ». La règle « ne pas forcer un métier voisin » est donc levée pour les commerces de `PROCHES` (`garnitures.py`), et pour eux seuls. La table est lue en dernier : le commerce ou la clé qu'un fichier de garniture réclame passe avant, une boutique déjà posée garde son métier et ses octets, et `SAUF` (cantine asiatique, grand magasin, banque relevée sous une image) refuse toujours.

| Commerce | Intérieur pris | Ce qui est approché |
|---|---|---|
| `epicerie` | `epicerie`, genre `superette` | rien |
| `primeur` | `epicerie`, genre `primeur` | rien |
| `caviar`, `truffe`, `moutarde` | `epicerie`, genre `fine` | pas de produit propre à la maison |
| `agence`, `emploi`, `voyages` | `agence`, genre `agence` | des bureaux et des affiches neutres ; rien n'y dit la banque ni la poste |
| `envois` | `agence`, genre `guichets` | |
| `beignets` | `rapide`, genre `burger` | le panneau du comptoir dit « BURGERS », visible de près chez une crêperie ou un comptoir à açaï ; les trois posées ont été rendues à leur vitrine peinte (clarté, ci-dessous) |
| `motos` | `sport`, genre `velo` | des vélos, pas de motos |
| `marin` | `vetements`, genre `maille` | |
| `huiles` | `beaute`, genre `savon` | |

**Gardent leur vitrine peinte**, faute d'intérieur crédible : fleurs, laverie, animaux, billard, bain, auto, garage, sculpture, écran. Une laverie en boutique de vêtements serait fausse.

**Posées par T1453** (possibles nouvelles / gardées) :

| Lieu | Posées en tout | Gardées / possibles | Octets (limite 2 097 152) | Laissées |
|---|---|---|---|---|
| `maubeuge1` v19 | 40 | 6 / 10 | 1 930 588 | `cuisine` (coin de rue), `colombage`, `girouette` (garniture trop légère), `gamelle` (clarté) |
| `maubeuge2` v18 | 33 | 9 / 13 | 1 587 080 | `m2dentaire` (copie de `m2auguste`), `m2interim`, `m2interim2`, `m2hibou` (trop légère) |
| `maubeuge3` v19 | 37 | 6 / 9 | 1 790 424 | `orvia`, `technique` (trop légère), `myrtille` (clarté) |
| `fayette` v25 | 17 | 2 / 4 | 1 626 068 | `cagette` (primeur : ses cageots se traversent, six essais et leurs reprises), `galettiere` (clarté) |
| `peletier` v20 | 17 | 3 / 3 | 1 672 604 | aucune ; `fayette` et `maubeuge1` recoupés |

- **« Trop légère »** : `t995` veut plus de 330 triangles par mètre de façade. L'`agence`, selon sa variante, passe dessous sur les façades de 4,40 m et de 6 à 7,60 m : 7 agences sur 24. Une garniture `agence` un peu plus meublée les rendrait.
- **Clarté** (`t743`, 0,02 permis) : `gamelle` et `myrtille` 0,0391, `galettiere` 0,0386. Le genre `burger` a toujours le bas de ses murs de côté en faïence vernie (`metro`, rugosité 0,2) ; à l'ombre et vue de biais, la lumière du jeu s'y écarte de 4 % du calcul exact. Toutes ses `variante` gardent ces murs : inutile d'en essayer d'autres. Une faïence plus mate les rendrait sans doute, à juger sur photo.
- **Sommets lus** (`t743`, plus de 300) : `m2emploi` n'en montrait que 288 ; la `variante` 1 passe.
- **Deux boutiques déjà posées ont bougé** : `frisquet` et `dentelure` (`peletier`) passent en v2. Une vitrine lointaine de `fayette` ne mord plus sur leur salle depuis sa recoupe : l'outil rend à une cloison ses 17 cm et un cadre la suit ; même métier, mêmes objets, 2 triangles de moins. Tout nouveau bâti de `peletier` l'aurait fait.
- **Temps perdu** : une boutique que la sonde refuse repeint l'atlas de son métier à chaque essai (`recette`, `M.palette()`) ; `cagette` a coûté environ 13 min à elle seule avant d'être laissée de côté.

**Posées par T1457** (2 janv. 2027), 14 de plus :

| Lieu | Ajoutées | Posées en tout | Octets (limite 2 097 152) | Photos de loin, texels/m | Laissées |
|---|---|---|---|---|---|
| `tronchet` v39 | 10 : `clairiere`, `bolivelle`, `tisanes`, `chaudron`, `sacocherie`, `orchange`, `tictac`, `filacier`, `helice`, `clarence` | 24 + 18 à la main | 1 904 972 | 42,0, inchangé ; aucune pour les posées par l'outil (B1681) | `erenie`, `epice` (bain), `vapeur` (écran) |
| `madeleine` v14 | 2 : `prunelier`, `kaspienne` | 14 | 2 047 848 | 14,9 puis 15,7 | `corvisart` (une carte traverse la salle), `truffier` (17,2 m, trop large) |
| `pepiniere` v22 | 1 : `pkaou` | 29 | 1 666 696 | 9,4 puis 10,3 | `pposte` (trop légère) |
| `malesherbes` v19 | 1 : `mkoali` | 37 + 1 à la main | 1 847 720 | 8,4 puis 8,3 | `mcopie`, `maircimes` (trop légères) |
| `mathurins` v12 | 0 | 16 | pas rebâti | aucune (B1681) | `mtencrier` (hors d'atteinte), six cantines asiatiques |
| `royale` v33 | 0 | 9 | 1 629 380 | 14,4, inchangé | recoupée seulement, comme `vignon` v22 (1 670 160 ; 34,9 puis 36,0) |

- **Hors d'atteinte (`mtencrier`, B1847)** : l'outil la pose et tous les essais passent, mais la pièce ne se montre jamais. La boutique est au-delà du bout de l'`aire` où l'on marche ; au plus près on en est à plus de 10 m, et trois vitrines HD plus proches prennent toujours les trois places. Vu sur photo seulement. Avant de croire une pose au bout d'une rue, la photographier de face : si l'ancienne vitrine est là, mesurer la place réelle du joueur (`__game.walker`), que `setWalker` ramène dans l'aire.
- **Agences et guichets trop légers (B1848)**, triangles obtenus puis voulus par `t995` : `pposte` 3 051 au mieux pour 3 960, `mcopie` 1 927 pour 1 980, `maircimes` 4 503 pour 4 620.
- **Plafond qui déborde (`plafond`, en mètres, dans `devantures.json`)** : 1 cm derrière les murs pour chaque boutique neuve. Bord à bord, `t1010` voyait le ciel par l'arête (`tisanes`, `clarence`). Cet essai ne lit que `tronchet` : une boutique posée avant, ailleurs, peut avoir le même défaut, invisible à l'œil.
- **Joue de bout au-dessus du bandeau** : `pres_auto.py` la garde maintenant derrière le nu de la façade. Un nouveau bâti de `mathurins` faisait sortir `mtgreville` de 3 mm, et `t1028` le refusait.

**Posées par T1458** (2 janv. 2027), 10 de plus :

| Lieu | Ajoutées | Posées en tout | Octets (limite 2 097 152), avant puis après | Photos de loin, texels/m | Laissées |
|---|---|---|---|---|---|
| `batignolles` v7 | 6 : `bgauchon`, `bgcarrouf`, `bglefranc`, `bgnaturalio` (supérettes), `bglegende`, `bgrecolte` (primeurs) | 29 | 1 830 404 puis 1 829 424 | 13,4 puis 12,2 | `bgpressing` (laverie), `bganimalos` (animaux), `bgflor` (fleurs), `bgpikard` (écran) |
| `clichy` v20 | 3 : `cyperd` (supérette), `cyplume` (papeterie), `cywagon` (maquettes, en magasin de jeux) | 22 | 1 683 356 puis 1 684 348 | 14,4 puis 13,3 | `cydonuts2` (clarté) ; `cytabac`, `pharmacie` (cachées, B1851) ; trois cantines asiatiques |
| `amsterdam` v25 | 1 : `ammarche` (supérette) | 38 + 1 à la main | 1 678 852 puis 1 682 688 | 9,5 puis 11,0 | les huit de B1630 ; `amvapeurs` (écran), trois cantines asiatiques |
| `georgev` v21 | 0 | 19 + 2 à la main | 1 698 076, pas rebâti | 13,7, inchangé | `louisvoyageurb` (trop légère, B1850) |
| `elysees` v20, `rondpoint` v20 | 0 | 16 et 5 | pas rebâtis | inchangé | `monoprune` (grand magasin), `belvedere`, `kiyomizu` (cantines asiatiques), `renaudot` (garage) |

- **Quatre enseignes rangées à la main** (`BOUTIQUES`) : `am-marche` et `cy-perd` en supérette, `cy-plume` en papeterie, `cy-wagon` en jeux. Leur commerce relevé (`bazar`) les donnait à un intérieur faux.
- **`georgev`, un bâti pour rien** : poser `louisvoyageurb` recoupait aussi `elysees` et `rondpoint` de quelques dizaines de triangles. `t995` l'a refusée ; les trois lieux sont revenus à leur paquet d'avant. Essayer `t995` sur la boutique seule avant le bâti du lieu.
- **Sans `plafond`** : les dix ont été bâties avant ce champ, leur plafond touche les murs bord à bord. `t1010` ne lit que `tronchet` : rien ne mesure ce défaut ici. Un nouveau `--poser` ne l'ajoute pas à une boutique déjà dans la fiche.

**`wagram`, `monceau` et `villiers`, repassés (T1455, 2 janv.)** :

| Lieu | Posées | Nouvelles | Octets | Photos de loin, avant → après | Laissées de côté |
|---|---|---|---|---|---|
| `wagram` v4 | 21 | 19 | 1 356 308 | 9,6 → 12,9 texels/m | 12, ci-dessous |
| `monceau` v6 | 15 | 1 (`monavetta`) | 1 737 040 | 17,9 → 18,5 texels/m | `mocasa` : étoile de soleil sur ses jambons |
| `villiers` v6 | 28 | 4 (`viqueijaria`, `viprestige`, `vihavane`, `virusse`) | 1 801 752 | 12,9 → 13,6 texels/m | aucune nouvelle |

- **`wagram`, refusées** : `waquatorze`, `wauniklo`, `wasport`, `wasport2` (`b1108` : la pierre du mur est 27 à 30 cm derrière le retour de la façade) ; `wamonte`, `waflamme`, `waetoile` (`t995` : `wagram-mobilier2` reste devant la pièce) ; `wapetit`, `waplaza` (étoile de soleil) ; `waazur`, `watacos` (`t743`, clarté) ; `wapharmacie` (ses rayons ne tiennent pas dans 5 m).
- **`wagram`, non posées, métier faux** (`SAUF`) : `wadarti` vend des cuisines, `waglace` des glaces, `wathai` est une cantine asiatique (T1061).
- **`pres_coupe.serre` sert aussi aux photos** : sans lui, les 21 boutiques de `wagram` les faisaient tomber à 7,3 texels/m. Même paquet une fois ouvert.
- **`paquet.fondre` : les triangles qu'une découpe coûte à un lieu déjà à sa borne** (`tools/lieux/commun/fondre.py`) : neuf boutiques de `wagram` percent le mur d'`etoile`, 50 cm derrière elles, pour 105 triangles (`wacesar` 16, `waregards` 11, `wacoif` et `wacivette` 10…). Le sol de `georgev` recopié dans son retour était haché pour rien : 235 triangles au lieu de 405, même dessin. La fiche nomme les mailles ; l'outil ôte un sommet seulement si le plan et tous les attributs s'y prolongent, et si aucune autre face n'a de sommet là. Refait tout seul après un bâti entier (`pres_auto.ouvrir_lieu`).
- **Une clé de `BOUTIQUES` ou `SAUF` est le nom du relevé, tiret compris** (`wa-pharmacie`) : sans le tiret, la ligne est lue pour rien, sans message.

Garnitures qui manquent encore le plus : cantine asiatique (T1061), laverie, fleurs, animaux.

### Une nouvelle rue : temps

Marche à suivre : « Garnir une rue », en tête de ce document.

**Mesuré (T1350), `monceau`, 19 façades, 14 posées, même départ, machine partagée** : **57 min avant, 12 min 49 s après**, sorties identiques à l'octet près.

| Étape (horloge) | Avant | Après |
|---|---|---|
| Tri préalable | aucun | 2 min 30 |
| Essais des boutiques (dont une boutique refusée à la douzième garniture) | 54 min | 5 min 48 |
| Essais du lieu, `lieu.mjs`, raccords | à la main | 1 min 8 |
| Métiers, boutiques, coupes, photos, le reste | 3 min | 3 min |

**Estimation, non mesurée** : 30 boutiques, 20 à 35 min de machine, plus environ 3 min par boutique essayée à la douzième garniture, plus les coupes de voisins lourds (environ 8 min chacune rue de la Pépinière, deux si une boutique tombe après les murs). S'y ajoute le contrôle à l'image, à la main.

- **Garniture à écrire, mesuré (T1048)** : 4 min pour la première version, 55 min avec les essais, les photos et les corrections (café et restaurant ensemble : 1 h 50, sur une machine partagée à cinq, dont cinq défauts de l'outil commun qui ne reviendront pas).
- En plus, non mesuré : un métier entier (tâche à part, `builder-interieur`), une rue qui a déjà des boutiques à la main (7 min par reconstruction au lieu d'une).
- **Le vrai frein est le métier** : aux Mathurins, 16 façades posées sur 34 (4 cafés, 4 hôtels, 3 bijoutiers, 3 restaurants, une parfumerie, une pharmacie) ; 6 cantines asiatiques attendent T1061, 6 un métier, 4 sont un second ou troisième côté d'un coin de rue, 2 croisent une salle déjà faite rue Tronchet.
- **Défauts vus aux Mathurins** : les deux orfèvres (Chrysalia ; Ercuit, Raynaut) ont une salle de bijoutier, alors que leur vitrine peinte montre de l'argenterie (B1540) ; au soleil, un cadre clair sort presque blanc et le soubassement plus clair que sur la devanture simple (B1541, rue Tronchet comprise).

**Rue d'Amsterdam (T1230b, 31 déc.)**, posée sans retouche : 37 façades sur 61 (45, moins huit retirées : `amsterdam.md`, B1630), 7 min 46 s de machine pour poser et bâtir. **Petite façade : moins de 4 m au relevé** (`client/test/pres-auto.mjs`, accord du propriétaire). Deux bornes de `t995` en dépendent, celles des autres ne bougent pas : 330 triangles par mètre se comptent entre ses piles (0,20 m à chaque bout, où rien ne se garnit) ; deux boutiques d'un métier, jamais trois, peuvent y porter la même garniture à plus de 30 m l'une de l'autre, donc jamais montrées ensemble (l'hôtel n'a que deux garnitures sous 5,3 m, faute de place pour son salon). **Mur caché cédé par le lieu** (`t995`) : un triangle tout entier derrière la glace peut monter jusqu'au plafond de la salle, 2,97 m, quel que soit le nom de sa maille ; un seul sommet au nu de la façade, et c'est le haut de la boutique qui compte. **Socle du voisin** (`b1108`, `SOUBASSEMENTS`) : une façade de pierre dont la voisine a un socle avancé de 6 cm s'inscrit dans cette liste ; sous 0,60 m, son retour doit toucher le mur au-dessus du socle, à la profondeur de ce mur. Une rue voisine peut aussi changer de version : ici `clichy` et `havre`. Une maille qu'on ne voit jamais quand la rue est ouverte (sa vue lointaine chez un voisin, `catalogue.remplace`, ou le repli d'un lieu qui en descend) n'est plus taillée au bord des salles : ses triangles qui en traversent une sont rangés entiers, sans quoi la vue lointaine se remplit d'éclats (`t666`). L'outil relisait toutes les fiches pour chaque boutique posée : corrigé, la coupe est passée de 192 à 95 s.

**Rue de la Pépinière (T1300, 31 déc.)**, une seule commande, sans retouche : 28 façades sur 72 en 51 min de machine, essais et vue de loin compris (dont environ 8 min à chaque coupe des voisins, faite deux fois). Lieu v20 : 1 631 628 octets (+3 012), 49 222 triangles (−1 155), textures inchangées, photos à 9,4 texels/m ; 28 paquets, 845 844 octets, le plus lourd 48 432.
Laissées de côté : 13 locaux vides, 11 murs, 7 retours du mur (`b1108`), 4 murs déjà rangés pour une troisième rue, 6 sans garniture (écran 2, auto, envois, cantine asiatique, huiles), et une chacune pour la clarté, l'étoile de soleil et les triangles, après douze garnitures.
**Huit des onze murs ne se verraient pas en jeu** (B1686, lu dans le code) : ils portent la clé `pepiniere` ou `pepiniere-rome/voisin`, que `boutsCaches` ôte dès que la rue est montrée ; `t995` n'accepte que `pepiniere/voisin` et les compte debout. Réglé (T1352) : `t995` lit `boutsCaches` du moteur, plus une liste à la main.
Dix vues prises en navigateur logiciel (deux de rue, deux boutiques de part et d'autre de l'échange, `ptapis` et `psentiment` de près) : ni trou, ni mur debout, ni lame grise, ni vitrine superposée. Juste avant l'échange, la photo de la pièce est nettement floue (9,4 texels/m) : la place manque pour mieux. Les 24 autres boutiques n'ont pas été regardées de près.

**Écart avec le fait main, sans fard** :
- **L'échange se voit** : à 12 m la vitrine peinte (mannequins sur fond clair) devient la pièce d'un coup. Très net chez Savon, blanc puis brun ; enseigne, châssis et couleurs ne bougent pas. Réglé rue d'Amsterdam (T1290, plus haut) et rue de la Pépinière (T1300) ; ailleurs, B1681.
- Porte et châssis génériques, en aplats sans usure ; enseigne plate ; aucune affiche ni objet propre à la maison.
- Les mêmes mannequins reviennent d'une boutique à l'autre ; la boutique d'enfants a les étagères des adultes ; les petites (Andies, Colombine) n'ont qu'un mannequin.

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

## Petits restes (rue Tronchet)

- B1381 : (T931) `tronchet`: doubled wood faces at the doors of the first six HD shops, to check
- B1444 : (T962) `tronchet`: `clair` for the older wood fascias
- B1324 : (T901) One-pixel hole, top corner of the simple Saint Jamais, Centrale, Croizel (`tronchet`)
- B1382 : (T934) Thin N in EDENNE and LAND&DONKEYS (HD): `francs='N'`
- B1680 : (T1290) hand-made shops: the simple front is a little darker than the HD (Land&Donkeys: L +6.1); measure a gain like `CLARTE`
- B1681 : (T1290, ex-B1478) streets already posed without it (`tronchet`, `mathurins`): `pres_coupe.autos`, then `--pres`; `tronchet` has little texture room. New streets: `--rue` does it (T1300)
- B1685 (T1300), réglé par T1312 : `lieu.py augustin` se rebâtit (`docs/lieux/augustin.md`, section T1312) ; aucune boutique n'y a encore été posée
- B1743 : `rondpoint`: light slits at the ends of two unnamed green fronts (left of `candide`, right of `sakura`) and a light strip on the façade near `candide`; already there in v19
- B1744 : `rondpoint`: hedges hide the lower half of `candide`, `corolle` and `sakura` from the road; already there in v19
- B1686 : (T1300) `t995` counts as standing the walls ranged under `<rue>` or `<rue>-<porte>/voisin`, which the game removes: 8 shops of `pepiniere` set aside for that. Owner, 31 Dec: not now; the refused shops keep their painted window, the test does not change, and one PR for the problem shops of all streets comes later
- B1847 : (T1457) `pres_auto.py` accepts a shop that the player can never get near enough to see in HD (`mtencrier`, `mathurins`, beyond the end of the `aire`): the sort should measure the nearest walkable point
- B1848 : (T1457) `agence` interiors (genres `agence`, `guichets`) too light for `t995`: `pposte`, `mcopie`, `maircimes`, plus the 7 of T1453; a little more furniture would give them back
- B1850 : (T1458) the `malles` interior is too light for `t995` on a wide front: `louisvoyageurb` (`georgev`, 14 m) gets 3,643 triangles at best, 4,364 as `sacs`, over 4,620 wanted
- B1851 : (T1458) the sort of `clichy` offers `cytabac` and `pharmacie`, whose fronts stand 1.5 m and 1.7 m behind those of `cytabac2` and `pharmacie2`: a room nobody would see; `--poser` without keys would place them
- B1852 : (T1458) wide `superette` and `primeur` windows leave display tables bare: `bgauchon`, `bgcarrouf`, `bgnaturalio` (`batignolles`, 10 to 11 m)
- B1880: (T1480) two `garnier` signs carry the real name of the business, no pastiche: `troiscoups` (rue Auber, brasserie) and `rideau` (rue Auber, bistrot), marked « réel » in `docs/details-garnier.md`. Not fitted; rename them in `boutiques_garnier.py` first
- B1881: (T1480) the big café of the place de l'Opéra (`entente`, `entente2`) keeps its painted window: with `variante` 2 of `restaurant`, its `epices` keep a sun star. No other `variante` tried
- B1882: (T1480, seen on photos) two `garnier` rooms do not match their sign: `nectarino` (a coffee house, filed under `the`) shows a tea shop, `amandino` (an ice cream parlour, filed under `cafe`) a coffee bar with a bare side wall
- B1883: (T1480) `--retirer` leaves the neighbours cut for the shop it removes: put them back as on `main` (`tools/lieux`, `shared/lieux`, packs), then `--batir`. Why it mattered: a pane of `fayette-murs` crossing the room of `malounian` came out as two triangles on one line, and `t715` counted it twice (319 → 337) with no new wall
- B1884 : (T1481) a front of exactly 4 m can measure 3.99992 m in `devantures.json` while its `demi` rounds to 2.0: `t995` (T1230b) then reads it both as a small and as a normal front and refuses it whatever the goods. Three shops of `vignon` lost only for this (`cuticules`, `poivresel`, `azur`): same rounding on both sides, then `--poser` them
- B1885 : (T1481) 20 shops of `vignon` refused for a sun star the tool announces (`ATTENTION … étoile de soleil`), list in `tools/lieux/vignon/devantures.json`: no other `variante` tried. Trying them (`--rue`, or `--poser <clé>`) could bring most of them back
- B1886 : (T1481, seen on photos) `creche` (rue Vignon, sign « CRÈCHE ») shows a clothes shop with a dress in the window: no goods of its trade exist. Same family as B1882
- B1890 : (T1481) `t758` weighs the cut of the place against its source before the cut, with a 1 % limit: the gap grows with the number of shops (`tronchet` 42 shops 0.31 %, `amsterdam` 39 shops 0.73 %, `vignon` 71 shops 1.12 %, 18 788 bytes). `vignon` is down to 61 shops and 0.98 %, 328 bytes left: no room for more there until the cut costs fewer bytes (`couper`, `pres_paquets.py`; what costs, order of triangles or `coupes` lists, not measured). Given back to their painted window: `marbre` and `pagode` for this; `vents`, `clairiere`, `consigne`, `cuir` (fewer than 300 room vertices) and `bimbam`, `paindodu`, `billot`, `braises` (brightness off by more than 0.02) for `t743`. Owner, 2 Jan 2027: the `t758` limit may go from 1 % to 1.5 % for `vignon` ONLY, in the pull request for the problem shops (it gives back `marbre` and `pagode`); everywhere else it stays at 1 %. The test is not changed yet
- B1891 : (T1483) the sort of `haussmann` offers six fronts (`mila`, `unikoto`, `etamineest`, `etamineest2`, `sephirine`, `laguna`) that the pack of `opera` draws (`releve_de`): `haussmann` has nothing to cut there, and the game refuses the room (`le paquet du lieu n'a pas sa coupe`). `sephirine` and `laguna` cut only a far wall, and no test saw it. Sort them from `opera`, and make the tool refuse a front the place does not draw
- B1892 : (T1483) two `haussmann` signs carry the real name, no pastiche: `eglantier` (« Flores », bar) and `hirondelles` (« Aux Tortues », hotel, name carved on the building). Not fitted, same family as B1880
- B1893 : (T1483) `manguier` (`haussmann`, 13.6 m, clothes, `variante` 1) is over the triangle count: its room loses its hanging lamp, and `t995` refuses it. No other `variante` tried
- B1894 : (T1483) `zarabelle` (`haussmann`): above the sign band the stone is 2 mm behind the front. `b1108` wants the cheek at least 2 mm past that stone, `t1028` forbids it to reach the front plane, and `joues` stops it at -0.001 m: no value passes both. Not fitted. `pres_auto.joues` also finds the simple front only by mesh name (`-boutiques-…`, `-mobilier`): a place that pours its relief elsewhere gets useless cheeks and no warning
