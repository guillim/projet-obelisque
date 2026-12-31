# Les rues de liaison (T595, 27 déc.)

Demande du propriétaire, plan de Paris annoté à l'appui : relier les espaces déjà faits « pour donner un sentiment de plénitude de possibilités ». Seulement les rues qu'il a tracées en rouge, **avec assez de détail pour ne pas avoir à y repasser, commerces calqués sur la réalité compris** (`enseignes.md`). Son tracé a été recalé sur OpenStreetMap (échelle 0,4587 px/m, erreur sous 2 px) : ce sont les rues ci-dessous, pas d'autres.

## Quatre lieux, tous ouverts aux voitures, `proto` 13

| Lieu | Rues, axe dans le repère de la place | Long. | Commerces relevés | Portes |
|---|---|---|---|---|
| `malesherbes` | boulevard Malesherbes, (-90 ; 535) → (-435 ; 817) | 446 m | 39 | parent `augustin` (bout sud de son boulevard) ; lien `madeleine` (angle sud-ouest de la place) |
| `pepiniere` | rue de la Pépinière (-494 ; 937) → (-285 ; 1072) ; rue de Rome (-265 ; 1079) → (-109 ; 1017) → (-111 ; 992) ; rue de l'Arcade, bout nord (-240 ; 1070) → (-195 ; 985) | 538 m | 44 | parent `augustin`, deux passages (Pépinière, Arcade) ; liens `havre` (cour de Rome), `haussmann` (rue de Rome) |
| `mathurins` | rue des Mathurins, (-215 ; 868) → (-14 ; 943) | 215 m | 24 | parent `tronchet` ; lien `augustin` (square Louis XVI) |
| `vignon` | rue Vignon (-2 ; 904) → (81 ; 668) ; rue des Mathurins (14 ; 951) → (68 ; 970) ; rue Godot-de-Mauroy (68 ; 965) → (131 ; 668) ; rue de Sèze (131 ; 668) → (61 ; 668) | 681 m | 111 | parent `tronchet`, deux passages (Vignon, Mathurins) ; lien `madeleine` (rue de Sèze) |

Positions des portes à 5 m près : le constructeur les pose au nu des façades du lieu voisin. Les rues traversées et non rouges restent fermées, dessinées sur quelques mètres.

## Ce que le moteur ne sait pas encore (T582, avant les raccords)

1. **Une paire de lieux, deux passages** : `augustin`–`pepiniere` et `tronchet`–`vignon`. Aujourd'hui `defautsChaine` refuse « plus d'une porte » par paire.
2. **Un carrefour, plusieurs voisins** : au bout de la rue Tronchet, les portes de `vignon` (904 et 951), de `mathurins` (943, en face) et de `haussmann` (960) tiennent en 60 m, vues l'une de l'autre. La règle veut 210 m, ou 70 m et cachées ; deux lieux chargés et dessinés au plus.

Ce qu'il faut obtenir : au carrefour, le joueur prend la rue qu'il veut sans attendre devant une barrière quand le réseau est normal, et rien n'apparaît ni ne disparaît en vue ; ailleurs, les règles et les coûts d'aujourd'hui ne changent pas. Le plafond de 150 appels et 350 000 triangles par vue tient toujours, la mémoire des textures reste bornée et chiffrée.

## Livraison : une rue finie, une PR fusionnée (propriétaire, 27 déc.)

« Merge les rues à mesure que tu les finis » : remplace la PR unique. Son accord vaut pour ces quatre lieux, CI verte. Une rue est finie quand elle est dessinée, commerces compris, raccordée à ses voisins des deux bouts, et relue une fois (T592, par lieu). T591 se fait donc lieu par lieu ; deux raccords qui touchent le même voisin se suivent.

Ordre : `malesherbes` d'abord (ses portes sont loin des autres, il n'attend pas T582, sauf si le contrôle le refuse), puis `pepiniere`, `mathurins`, `vignon` après T582, selon ce qui est prêt. Un lieu pas encore raccordé reste `horsJeu`.

## Tâches

| ID | Sujet | Backlog réservé |
|---|---|---|
| T582 | moteur : passages multiples et carrefour, sur catalogue d'essai | B923, B910 |
| T583, T584 | `malesherbes` : relevé et brouillon ; dessin | B911, B912 |
| T585, T586 | `pepiniere` : relevé et brouillon ; dessin | B913, B914 |
| T587, T588 | `mathurins` : relevé et brouillon ; dessin | B915, B916 |
| T589, T590 | `vignon` : relevé et brouillon ; dessin | B917, B918 |
| T591 | raccords : ouvrir chaque porte dans `augustin`, `madeleine`, `tronchet`, `haussmann`, `havre`, noms sur la carte | B919, B920 |
| T592 | relecture unique, puis une correction | B921, B922 |

Budgets au départ : premier paquet à 75 % au plus ; garder 3 000 triangles, 11 appels et 150 Ko par porte pour les vues lointaines des voisins. Priorité : commerces et rez-de-chaussée, puis façades et notables, puis vie.

## T582 : passages multiples et carrefour (27 déc.)

Fait, sur catalogue d'essai. Format à suivre et plafonds : `moteur.md`, « Several openings, crossroads ».

- Deuxième passage d'une paire : `"liens": [{ "avec": "tronchet", "nom": "mathurins", "x": 14, "y": 951, "nx": 1, "ny": 0 }]` ; barrières `porte-vignon-mathurins` (paquet `tronchet`) et `porte-tronchet-mathurins` (paquet `vignon`).
- Carrefour, dans la fiche du lieu d'où partent les portes : `"carrefour": ["vignon", "mathurins", "haussmann"]` (`tronchet`) ; aussi `madeleine` `["tronchet", "vignon"]` et `haussmann` `["augustin", "pepiniere"]`.
- `"proto": 13` (T684 ; 9 avant la fusion de `main`) pour les quatre nouveaux lieux (serveur à redéployer à la main). `vignon` et `mathurins` : 26 appels et 20 Mio au plus.
- Reste à vérifier avec les vrais lieux : temps d'image à quatre lieux dessinés, attente en voiture depuis la Madeleine, bornes du carrefour à `haussmann`.

## Dessiner d'après photos (T584, T586, T588, T590)

Les relevés T583 à T589 ont été faits **sans photo** : leurs teintes, enseignes, vitrines, façades et longueurs sont à l'estime. Depuis le 27 déc. au soir le réseau admet Panoramax et Wikimedia Commons, et Panoramax couvre les quatre rues (900 à 1 000 images par lieu, presque toutes de 2024 et 2025). Donc, dans l'ordre :

1. **Photos d'abord.** `https://api.panoramax.xyz/api/search?limit=1000&bbox=…` (degrés) donne position, date, licence et adresses `sd`/`thumb` de chaque image. Convertir en repère de la place avec `projection` de `tools/map/zones.py`, choisir la plus proche de chaque façade, travailler sur des planches-contacts recadrées, hors du dépôt. Les photos servent à **regarder et mesurer** : jamais versées, jamais décalquées ni mises en texture. Commons refuse les rafales (429) : peu de requêtes, espacées. Ni visage ni plaque relevés.
2. **Corriger le tableau** de `docs/details-<lieu>.md` : ce qui est vu prend « photo aaaa-mm », ce qui ne l'est pas reste marqué à l'estime. Un commerce changé : prendre celui de la photo la plus récente.
3. **Dessiner tous les commerces**, puis façades et notables, puis sol, mobilier, arbres, passants et voitures garées. Chaque lieu a son propre fichier de boutiques (`tools/lieux/commun/boutiques_<lieu>.py`) : on n'édite pas à quatre les fichiers communs.
4. Noms du jeu cherchés sur le web (aucun commerce ne doit les porter).

Rangs : `malesherbes` 26, `pepiniere` 27, `mathurins` 28, `vignon` 29 (`amsterdam` 24 et `clichy` 25 sont à `main` ; T684 : `opera` 15, `lazare` 16, `garnier` 17, `vendome` 18 et les lieux de l'Étoile 20 à 23, publiés par `main`, gardent les leurs).

## Suite, 27 déc. au soir (T595 : cette tâche s'est appelée T581, numéro pris le même jour par la cour de Rome)

Le stockage des images de Panoramax (`panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net`) était refusé pendant T584 à T590 : il est ouvert depuis, essayé (200). Pépinière et Mathurins, dessinées sans photo, sont à reprendre d'après photos ; Malesherbes de même entre y -40 et 117.

- T596 `malesherbes` : fin du dessin et raccords à `augustin` et `madeleine`, puis PR.
- T597 `pepiniere`, T598 `mathurins`, T599 `vignon` : passe d'après photos et finitions, sans les portes. Raccords ensuite, un lieu à la fois.
- Textures au carrefour Tronchet : garder tous les commerces de `vignon` lisibles. Sa part passe à 22,5 Mio, celle de `mathurins` à 18,5 ; si la somme réelle des quatre dépasse 88 Mio, le plafond `CARREFOUR.textures` monte à la somme mesurée, 92 au plus.

## Décision : un paquet annexe par passage (T600, 27 déc.)

Mesuré après T596 : `augustin` 99 % des octets et des triangles, `madeleine` 96 % et 39 appels sur 40, `tronchet` et `haussmann` 39 appels et 23,9 Mio de textures sur 24, `havre` 100 % des triangles. Il reste dix passages à y raccorder : la première tentative a fait déborder `augustin` à 105 % pour un seul. Alléger cinq lieux finis abîmerait ce que le propriétaire a déjà approuvé.

Donc les pièces d'un passage (barrière, vue lointaine de la rue voisine, leurs feuilles) sortent dans un **petit paquet annexe** du lieu, téléchargé et bâti avec lui, avant qu'il se montre : rien ne surgit. Les lieux finis ne changent que pour sortir de leurs maillages le bout fermé d'aujourd'hui.

- Plafond par lieu, toutes annexes comprises, en plus de son paquet : 400 000 octets, 4 Mio de textures. Une annexe ne se dessine qu'à portée de son passage : le plafond de 40 appels et 60 000 triangles **au pire endroit** du lieu, et celui de 150 appels et 350 000 triangles par vue, restent ceux d'aujourd'hui, annexe comprise.
- Un échec de téléchargement d'une annexe laisse le bout fermé d'aujourd'hui et le passage clos ; le lieu s'ouvre quand même.
- À dire au propriétaire : le téléchargement et la mémoire d'un lieu montent d'autant ; le temps d'image n'est pas mesuré.

T600 : moteur, outil et contrôle, éprouvés sur `augustin`–`malesherbes`. T601 : les deux portes de `malesherbes` finies, puis PR.

## T603

Noms du jeu cherchés sur le web (27 déc., une requête par nom ; ni INPI ni registre). `vignon` : fait (`docs/details-vignon.md`). Pour les trois autres, **à appliquer par qui tient leur code et leur paquet** :

| Lieu | Ancien nom | Nouveau nom | Pourquoi |
|---|---|---|---|
| `mathurins` | Kochi | Kochibo | des restaurants « Kochi » et « Yaki Kochi » à Paris |
| `mathurins` | Nusa | Nusalira | « Le Nusa », restaurant indonésien à Paris |

- `mathurins`, cherchés, aucun : Frank Provence, The Wicket, Hôtel Ophélie, Hôtel des Trinitaires, Écrins d'Argent, Allure Course, Bol et Baguettes (un « Bol & Baguettes Sushi » à Montréal). Avec ceux de T598 (Café des Coulisses, Piada Nostra, Chrysope). Les autres : non cherchés un par un.
- `malesherbes`, cherchés, aucun : Octave Germain, Pintade, Capeline, Hôtel Floralie, Stanbrook, Cèdre Royal, Brogan, Menfort, La Belle Fermière. Avec les dix de T596. Les autres : non cherchés.
- `pepiniere` : aucun cherché ici ; seulement les recherches groupées de T586 et T597, à reprendre nom par nom.

## T604

Fin de la recherche des noms du jeu (27 déc. ; recherche web, une requête par nom avec son métier ; ni INPI ni registre : à vérifier à la main). Documents seulement : **rien n'est appliqué**, à faire par qui tient le code et le paquet de chaque lieu. « Pris » : un commerce du même métier ou d'un métier voisin, en France, porte le nom ou un nom presque pareil.

### `vignon` (noms dessinés, `boutiques_vignon.py`)

| Ancien nom | Nouveau nom | Pourquoi |
|---|---|---|
| Optique des Faubourgs | Optique des Ondines | un opticien « Optique du Faubourg » à Strasbourg |
| Noisette | Noisillon | des restaurants « Noisette » à Paris |
| Comme Avant | Nonna Jadis | un restaurant « Comme Avant » |
| La Barque | La Gabarre Blonde | un restaurant « La Barque » à La Ciotat |
| Aux Quatre Vents | Aux Neuf Alizés | un restaurant « Aux Quatre Vents » |
| La Civette Dorée | La Civette aux Grelots | un tabac « La Civette Dorée » à Paris |
| Le Logis | Le Gîte aux Grives | un restaurant « Le Logis » |
| Comptoir Charlot | Chez Barnabé Lune | « Café Charlot », bistrot connu à Paris |
| La Semoule d'Or | La Semoule de Zahira | un couscous « La Semoule d'Or » à Strasbourg |
| Au Parapluie | Au Pépin Voyageur | « Au Parapluie d'Aurillac » |
| Institut Lazuli | Institut Lazurine | « Lazuli Beauté », institut |
| Art et Parure | Parure et Pirouette | « L'Art Parure », bijouterie à Paris |
| Hôtel Céladon (boutique partagée `celadon`) | Hôtel Céruléen | chambres d'hôtes « Le Céladon » en Vendée et table « Le Céladon » d'un hôtel à Paris |

### `pepiniere`

| Ancien nom | Nouveau nom | Pourquoi |
|---|---|---|
| Hôtel Atlantelle | Hôtel Atlantoise | un hôtel « L'Atlantel » près de Nantes |
| Le Trianou | Le Trigodon | des brasseries « Le Trianon » |

### `mathurins`

Aucun nouveau pris. Les remplaçants de T603, Kochibo et Nusalira, sont libres.

### `malesherbes`

| Ancien nom | Nouveau nom | Pourquoi |
|---|---|---|
| Optique Ève | Optique Pomme d'Ève | « Eve Optique » aux Lilas |
| Rodolphe | Rodrigue Pasdeloup | un magasin « Rodolphe Chaussures » près de Montpellier |

Tous les remplaçants ci-dessus ont été cherchés : aucun commerce trouvé sous ces noms.

### Cherchés, libres

- `vignon` : Gants Hélie, Maman Bol, L'Arbre à Souhaits, Atelier du Cuir, Bols en Boîte, Galerie Dorée, Fleur de Lune, Douceurs Sakuya, Angèle, Café Tout Frais, Caprice, La Graine, Quartier Siam, Pagode Rouge, La Mêlée, Cantine Clémentine (un bistrot « Clémentine » à Paris), La Métairie, Carmine, Comptoir du Riz, Laiterie des Pouilles, Petit Pinson, La Belle Assiette, Au Jambon Beurré, Le Grand Fleuve, Atelier Clémence, Coiffure Delcourt, Les Grains d'Or, Bol Fumant, La Souche, Bim Bam, Espace Siège, Atelier des Cuticules, Sushi Hikaru, Cravates Nodier, Aymeric Théry, Le Fleuret, Optique Jonas, Riz Roulé.
- Repris d'autres lieux : Bolivelle, Prêt à Grignoter, Café Lin, Bleu Clairière, Éden Square, Natalune, Rosa Clarence, Welline, Cachemire Isaure, Tesselia, Samsonnet, Paulino, Hôtel Faucheval, Comptoir des Lainiers, Marionnette.
- `pepiniere` : Midorel, Vivarola, La Blague Dorée, Zestine, Le Club Sans Cendre, Sushi Velours, Ongles d'Opale, La Part Ronde, Optique Centrale, Belvalon, Ordinaire, Coupons Saint-Paulin, Pétille VR, Croisée Ville, Hôtel Diamantine, Bonne Gazette, Starbrick, Le Quai des Adieux, L'Établi du Tailleur, Renaudot, Tournure, TB Mer, Éclair Danse, Cosmétique de Séoul, Oeil Neuf, Le Parvis de Rome, L'Atelier du Balancier, Copie-Comète, Finsbridge, Franc Lecteur, Clarkelin, Nicodème, Chocolats du Tourier, KAOU, Via Lointaine, La Cape de Laine, Petit Rinaldo, Le Doux Sentiment, Coutellerie des Burons, Chai des Cinq Mers, Coiffure Jofane, L'Arche du Boulevard.
- `mathurins` : Le Gréville, Ventes Tavan, Hôtel Canberra Opéra, Nouilles et Perles.
- `malesherbes` : Société Généreuse, Café du Boulevard, Régence Bureaux, Consenza, Maison Bel (un restaurant « Belle Maison » à Paris), Jérémie Mallet, La Cave Neuve, Assemble, Air Cimes, Copie Éclair, Comptoir du Boulevard, Matin Salades.

### Restes

- Noms propres encore non cherchés dans ces quatre lieux : 0. Les mots de métier seuls (Pharmacie, Banque, Optique, Serrurerie, Ongles, Barbier…) ne l'ont pas été.
- Le tableau de `details-vignon.md` porte des noms qui ne sont plus dessinés (cherchés quand même) : L'Atelier des Ongles et Coiffure Elsa sont portés par des salons (à ne pas reprendre), Serrurerie du Comptoir est trop proche d'un serrurier réel ; La Touche, Boîte à Bols, L'Arbre à Vœux, Nœud Coulant, Café Songe, Ajo, Ikisaki, Rivière Claire et Hôtel Chavignol sont libres.
- La poste se lit « LA POSTA » partout (`vignon`, `pepiniere`, `amsterdam`) : table unique de `commerces.md`.

## T605

Remplacements de T604 appliqués dans `vignon` (paquet v5) et `pepiniere` (paquet v4), 27 déc. Restent à appliquer : `malesherbes` (deux noms de T604) et `mathurins` (deux noms de T603), par qui tient leur code.

**Boutique partagée `celadon` (`boutiques.py`, `enseignes_rue.py`)** : `vignon` ne la lit plus, son hôtel a sa propre clef `ceruleen` au nouveau nom. `tronchet` la dessine encore sous l'ancien nom : à changer à son raccord, dans la boutique partagée (que plus aucun autre lieu ne lira alors) ou par une clef propre, avec un nouveau numéro de paquet.

## Décision après T601 : la Madeleine et ses quatre voisines (T608, T609)

La Madeleine touchera `royale`, `tronchet`, `malesherbes` et `vignon`. Les charger toutes (cinq lieux) coûterait plus de 110 Mio de textures : non.

- **Un carrefour accepte quatre voisines, mais n'en garde que trois chargées** avec le lieu où l'on est (quatre lieux en tout, plafond inchangé). Une voisine vide, à plus de **80 m** de sa porte, cède sa place à celle dont on s'approche, **même en vue** : sa barrière se ferme et sa vue lointaine la remplace. C'est l'échange que le jeu fait déjà en vue à l'ouverture, à 60 m ; la vue lointaine est taillée dans le même paquet. Jamais avec quelqu'un ou une voiture dedans. 20 m de marge entre charger et céder.
- **Appels** : un lieu à passages multiples peut dépasser 40 appels au pire endroit (exception écrite et chiffrée, 55 au plus), à condition que chaque vue mesurée à ses portes reste sous 150 appels et 350 000 triangles, le plafond du propriétaire. Le plafond de 60 000 triangles par lieu reste.
- La règle des 210 m entre portes ne vaut plus entre membres d'un même carrefour.

T608 : le moteur. T609 : la géométrie, les budgets, les traversées. Ensuite la PR de `malesherbes`.

## T606

Porte de la cour de Rome entre `pepiniere` et `havre` : faite, par annexes (`pepiniere.md`, `havre.md`). **Erreur du plan corrigée** : le bout sud de la rue de Rome ne touche pas `haussmann` mais `augustin` (15,2 m d'écart mesurés) ; `pepiniere` a donc trois passages vers `augustin` et aucun vers `haussmann`, et le `carrefour` prévu dans `haussmann` va dans `augustin` (`["haussmann", "pepiniere"]`). `pepiniere` reste `horsJeu` jusqu'à ces trois passages.

**`sansPlace` à la porte `madeleine`–`malesherbes`** (à trancher après T608) : la Concorde ne doit ni apparaître ni partir en vue. À vérifier par captures des deux côtés de la porte, tournées vers la rue Royale : si les façades la cachent, exception écrite avec ces poses ; sinon la porte recule dans le boulevard.

## T607

Carrefour de la rue Tronchet (27 déc. au soir) : tout est posé, `mathurins` et `vignon` restent `horsJeu` (leurs liens vers `augustin` et `madeleine` viennent après). Éprouvé catalogue ouvert le temps d'une sonde, puis refermé.

- **Catalogue.** `tronchet` : `carrefour` `["vignon", "mathurins", "haussmann"]`. `vignon` : deuxième passage `liens` `{ avec: tronchet, nom: vignon, x: 13.5, y: 887.8, nx: 1, ny: 0 }` (bouche de la rue Vignon, même plan que la première porte). Les deux lignes de `exceptions.mjs` sont retirées.
- **Annexes** (`moteur.md`, « Gate annexes », T607). `tronchet` (39 appels sur 40 avant) n'avait pas la place de trois vues lointaines tirées des voisins : **le bout fermé d'aujourd'hui sert de vue lointaine** (`garde`), ses jardinières cèdent à une barrière à portée, le reste part quand le voisin est montré. Les cinq commerces de la bouche de la rue Vignon sont ceux déjà dessinés : rien en double. `mathurins` et `vignon` dessinaient déjà la rue Tronchet pour leur propre vue (façades simples, sol, arbres) : une annexe vers `tronchet`, vide ou presque, la retire quand il est montré.
- **Appels** : `tronchet` passe en un bloc (`blocs` 1 : murs, dos, ombre, pierre et mobilier fusionnés, image inchangée) : 39 → 34, puis 37 avec les trois barrières.
- **Noms** : Hôtel Céruléen dans la boutique partagée `celadon` (plus lue que par `tronchet`) ; Kochibo et Nusalira dans `mathurins`.
- **Mesuré** (`lieu.mjs`) : `tronchet` v18 1 768 372 octets, 37 appels, 50 831 triangles au pire, 23,9 Mio, annexes 8 060 octets ; `mathurins` v5 998 184 octets, 19 appels, 25 414 triangles, 18,2 Mio, annexe 240 octets ; `vignon` v6 1 687 624 octets, 18 appels (le lot de platanes, tout entier dans la rue Tronchet, est parti), 57 398 triangles, 22,4 Mio, annexes 3 464 octets. **Somme du carrefour avec `haussmann` (39, 54 637, 23,9) : 113 appels sur 130, 188 280 triangles sur 240 000, 88,38 Mio** : `CARREFOUR.textures` monte à 88,5 Mio, comme décidé plus haut (« Suite, 27 déc. au soir »).
- **Sonde** (rendu logiciel, catalogue ouvert) : les quatre lieux ouverts 5,6 à 7,1 s après une pose en (0 ; 905) ; ouvert, 75 à 109 appels et 172 000 à 263 000 triangles par vue, fermé 59 à 83 et 112 000 à 189 000 ; aucune erreur de page. Marche au clavier de la rue Tronchet dans chaque rue et retour, six trajets : aucun arrêt à une barrière.
- **Limites, à reprendre.** À l'ouverture, les façades de côté de `tronchet` (26 m, fermées par un mur) cèdent à celles du voisin, plus justes : les cinq commerces de la bouche changent d'aspect. À l'angle de cette bouche, 3 m de mur de fond nu entre le pilier et la première devanture de `vignon`. Toits en double dans les immeubles d'angle. Vus sans `tronchet` (du fond de leur rue), les deux lieux gardent des feuillages sans tronc : pas regardé. Le dernier paquet de `tronchet` (bande des devantures resserrée pour garder les jardinières) n'a pas été resondé. Temps d'image à quatre lieux : pas mesuré. Rien sur iPhone.
- **Reste** : liens `mathurins`–`augustin` et `vignon`–`madeleine` (avec `carrefour` `["tronchet", "vignon"]` dans `madeleine`), puis retirer `horsJeu` ; serveur à redéployer (`proto` 13).

## Suite après T608 (27 déc.)

- **T671** : `pepiniere`, pignon aveugle au nord-est du bloc nord-ouest, vu de la cour de Rome (T606), puis les deux annexes refaites.
- **T672** : bouche de la rue Vignon sur la rue Tronchet (T607) : mur de fond nu à l'angle, commerces et façades qui changent à l'ouverture, toits en double.
- Restent après `malesherbes` : trois passages `pepiniere`–`augustin` (avec `carrefour` dans `augustin`), `mathurins`–`augustin`, `vignon`–`madeleine`.

## T609

Noms de T604 appliqués dans `malesherbes` (paquet v5). État des deux portes du boulevard : `malesherbes.md`, « T609 » (celle de Saint-Augustin est encore barrée par une clôture d'`augustin`).

**Décidé après T609** : `augustin` a droit à la même exception d'appels que `madeleine` (lieu à plusieurs passages, 42 aujourd'hui, 55 au plus, mêmes conditions). **T673** : rendre `malesherbes` traversable aux deux bouts (clôture de Saint-Augustin, `t556-raccord`, `sansPlace`, à pied et en voiture). **T674** : immeuble de verre (21-23) et banque moderne, avec les corrections de la relecture, avant la PR.

## T672

Bouche de la rue Vignon sur la rue Tronchet : le même dessin, `vignon` fermé ou ouvert (27 déc.). `mathurins` et `vignon` restent `horsJeu` ; éprouvé catalogue ouvert le temps d'une sonde, puis refermé.

- **Qui a raison.** Le front est de la placette (du coin nord, y 920, à la poste, y 883) est l'immeuble d'angle blond du relevé avec ses cinq commerces (`docs/details-vignon.md`) : c'est le dessin de `tronchet`. `vignon` y posait deux maisons tirées au sort, dont une d'enduit blanc, et des devantures ordinaires : son front s'écarte de l'axe de la rue de plus de 3 m et `rue_de` ne le reconnaissait pas. Plus au sud, les maisons de `vignon` (volumes de la Ville, photos) sont les justes.
- **Un seul propriétaire par morceau.** Au nord de la couture (38,37 m depuis le coin nord, limite de maison des deux côtés), `tronchet` garde son front, ses devantures et son toit dans les deux états ; l'annexe `vignon`→`tronchet` retire ceux de `vignon` (`oter`). Au sud, comme avant : le bout fermé de `tronchet` part, `vignon` dessine. Coût : aucun appel, aucune texture ; `tronchet` +753 triangles au pire, `vignon` +75.
- **Bout fermé aux maisons du voisin.** `style.maisons_fixes` (`brouillon.py`) donne aux trois fronts que `tronchet` montre de la rue Vignon (est, ouest, pan coupé de la pointe) les largeurs, corniches et dessins de `MAISONS` : mêmes étages et mêmes pierres à l'ouverture.
- **Fautes de T607 corrigées au passage.** Mur de fond nu de 3 m au coin nord (le front de `vignon` s'arrêtait à y 917, celui de `tronchet` à 920). Le mur qui ferme la rue Vignon (x 39,7, y 790 à 832) et le front ouest au sud de y 822 restaient dessinés par `tronchet`, lieux ouverts, en travers de la rue : la boîte s'arrêtait à 52 m, elle va à 90. Toits en double : `vignon` et `mathurins` gardaient le toit et le mur de fond de leurs copies des façades de la rue Tronchet (seul le nu, x < 14,7, partait) ; surface de toit dessinée deux fois, lieux ouverts (sonde hors dépôt, grille de 0,25 m, faces tournées vers le haut au-dessus de 12 m) : bouche Vignon 148 → 25 m², Mathurins ouest 43 → 7 m². Reste : la pointe (îlot de 5 m de large) et les coins.
- **Platanes.** Un lot vidé par la découpe emporte ses matériaux et ses textures (`annexe.py`) : `vignon` perd `z-platane` et `ecorce-platane`.
- **Mesuré** (`npm run check -- --lieu tronchet vignon mathurins`) : `tronchet` v19 1 778 968 octets, 37 appels, 51 584 triangles au pire, 23,9 Mio ; `vignon` v7 1 632 232 octets, 18 appels, 57 473 triangles, 22,3 Mio ; `mathurins` v6 998 232 octets, 19 appels, 25 414 triangles, 18,2 Mio. Annexes inchangées (8 060, 3 464 et 240 octets).
- **Sonde** (rendu logiciel, 844 × 390, catalogue ouvert, avant la dernière correction de deux maisons du fond du bout fermé) : 17 vues ouvertes de 65 à 109 appels et 165 460 à 260 426 triangles, 12 fermées de 41 à 83 et 96 305 à 188 766 ; aucune erreur de page. De face, des deux biais et de près, les cinq commerces et la façade de la placette sont les mêmes fermé et ouvert ; les jardinières au nord du passage (devant Éden Square et Natalune) sont là dans les deux états.
- **Limites.** Au sud de la couture, le bout fermé n'a pas les commerces de `vignon` (la poste, l'agence : `tronchet` est à 100 % de ses textures) : rez-de-chaussée ordinaire fermé, devantures à l'ouverture. L'enduit blanc de `vignon` (deuxième ton de son atlas) est crème dans `tronchet`. Les rues de côté des Mathurins gardent les maisons tirées au sort du bout fermé (`maisons_fixes` à poser). Devant Welline et Rosa Clarence, les barrières grises de la limite d'aire de `vignon`. Vu sans `tronchet`, `vignon` dessine son propre front de placette, sans les cinq commerces. Temps d'image non mesuré, rien sur iPhone.
- **Essai** : `client/test/t672-bouches.test.mjs` (un mur et un seul le long du front, par tranches de 3 m ; devantures gardées ; maisons du bout fermé d'après `MAISONS` ; plus de `z-platane`). Les trois cas qui lisent les paquets échouent sur ceux d'avant.

**T675** : `pepiniere`, le toit de la pointe d'îlot rue de Rome / rue Saint-Lazare donné à un seul paquet, et le pignon nu à l'angle droit de la rue de Rome vu au retour vers la gare (T671). **T676** : `check --lieu` passe alors qu'un essai du lieu a une faute de syntaxe (`t606-cour-de-rome`, vu par T671) : l'étape `zones` doit lancer les essais nommés d'après une tâche du lieu.

**T677** (bloquant avant d'ouvrir `pepiniere`) : vue lointaine de `havre` depuis la cour de Rome, porte fermée : ôter le triangle qui flotte à droite de la pointe et y mettre le pan coupé de l'angle sud (T675 ; champ facultatif dans l'outil des vues lointaines : garder les triangles du voisin dans des contours donnés). Avec les passages `pepiniere`–`augustin`.

## T673

`malesherbes.md`, « T673 ». À pied, les deux portes du boulevard se passent sans attente (clôture d'`augustin` rangée dans la coupe, fermeture du brouillon ôtée du débouché de la Madeleine) ; `t556-raccord` vert ; `sansPlace` : exception écrite, poses dans `exceptions.mjs`. **En voiture, le débouché de la Madeleine est encore barré par des voitures garées de la place : pas de PR avant.** Piège pour les autres rues : le brouillon ferme tout bout d'aire sans mur, porte d'un lien comprise (`_barrer` ne connaît que la porte du lieu et `style.voisin`) ; et `garer` aligne des voitures le long d'un trottoir qui passe devant un débouché. Marcher et rouler chaque porte aux touches : une pose ne le voit pas.

**Après T673**, trois tâches en parallèle, chacune sur ses paquets :
- **T674** (`malesherbes` seul) : nos 21-23 et banque moderne ; aujourd'hui des bandes passent devant des fenêtres haussmanniennes.
- **T678** (`madeleine` seule, et `lointain.ts`) : voitures garées en travers du débouché, le boulevard et ses voisines en voiture, la grue de l'horizon repliée dès la place de la Madeleine.
- **T679** (`pepiniere`, `augustin`, `havre`) : les trois passages vers Saint-Augustin, et T677. Ne se fusionne qu'après la PR de `malesherbes`.

Les annexes tirées du paquet d'un voisin changé sont refaites à la fusion. Leçon pour les autres rues : le brouillon ferme tout bout d'aire sans mur, même une porte, et `garer` gare en travers des débouchés : **chaque porte se passe à pied et en voiture avant de rendre**.

## T679

Les trois passages `pepiniere`–`augustin` (rue de la Pépinière, rue de l'Arcade, bout sud de la rue de Rome) et T677 : `pepiniere.md`, `augustin.md`, `havre.md`, « T679 ». `pepiniere` reste `horsJeu` : son ouverture vient avec sa PR. À pied, aux touches, les trois portes et celle de la cour de Rome se passent dans les deux sens sans arrêt ; en voiture, voir `pepiniere.md` (tout n'a pas été roulé). Les deux côtés gardent leur bout fermé comme vue lointaine (`garde`) : du côté de `pepiniere`, la place Saint-Augustin est donc encore un front à l'estime tant qu'`augustin` n'est pas chargé.

## T674

`malesherbes.md`, « T674 ». Immeuble de verre des n° 21-23, soubassement moderne de la banque (immeuble haussmannien au-dessus : les photos le disent) et hôtel Sédille sur leurs propres parcelles (`style.volumes`, `parcelle`), `malesherbes` v7. Leçon pour les autres rues : un immeuble posé devant une façade de l'atlas est traversé par son relief ; il lui faut sa parcelle, et sa géométrie dans le relief des façades (sans portée), pas dans celui des boutiques (200 m). Annexes des voisins à refaire à la fusion.

**T680** : voitures garées posées sur la mauvaise diagonale quand un trottoir descend vers la droite (`garer`), puis la fin du parcours en voiture. **T681** : `malesherbes`, hôtel Sédille (étages presque nus), glaces des nos 21-23, enseigne « MUTUELLE » double, arcades répétées ; puis les annexes de `madeleine` et d'`augustin` refaites. Ensuite la relecture, puis la PR.

## T681

`malesherbes.md`, « T681 ». `malesherbes` v8 : hôtel Sédille aux baies en creux, glaces sombres et hall meublé des n° 21-23, pan coupé de la banque, « Mutuelle » dite une fois, arcades variées (devantures neutres, `maisons_fixes`) ; annexes v4 de `madeleine` et d'`augustin`. Leçons pour les autres rues : un mur percé prend l'ombre cuite face par face (le bas peut passer à l'ombre) ; le dessin 0 de l'atlas est celui des arcades, `maisons_fixes` le change front par front ; une devanture de plus de 15 m dit son nom deux fois ; `--annexes` récrit le paquet principal du voisin (le comparer, garder le fichier versé si le document est le même).

**T683** : `malesherbes`, angle de la banque (n° à l'angle du boulevard, vers (-192 ; 596)) : murs aveugles au-dessus du soubassement et sur le retour de la rue de côté. **T684** : fusion de `main` (zone `lazare`, `garnier` v7, `opera` v6, `havre` v14, moteur) avec les rues de liaison ; `havre` a été recoupé des deux côtés.

## T684 (27 déc.)

`main` fusionné (`lazare`, `garnier` v7, `opera` v6, `havre` v14, `vendome`, `rivoli` v6, règle `roule`). `vendome` est arrivée sur `main` pendant la tâche (rang 18, `proto` 10) : second passage. Rangs 19 à 22, `ZONES_PROTO` et `proto` des quatre rues à 11. `havre` v17 porte les deux portes (`havre.md`, « T684 ») : celle vers `pepiniere` n'est pas repoussée. Noms en commun avec `main` : « Pharmacie » et « Fleurs » (mots de métier) ; Paulino et Starbrick, mêmes vraies chaînes, même nom (voulu). La vue lointaine de `havre` chez `pepiniere` (`pepiniere-havre-v3`) n'est pas redécoupée : la géométrie de `havre` de ce côté n'a pas bougé.
- **Essais rouges avant la fusion, réparés** (cinq fichiers d'essai que GitHub aurait refusés) : noms de la carte trop serrés (Pépinière, Rome, Vignon et Malesherbes déplacés le long de leur rue, l'étiquette « Rue de l'Arcade » ôtée) ; devantures lues sans les annexes (`charger(nom, false)`) ; `t455` admet le seul `sansPlace` de `malesherbes` et ne demande pas au catalogue les vues d'une annexe.
- **Essais ajustés à la fusion** : `t425` (le banc cachait la vue d'une annexe vers un lieu hors du jeu quand `lazare` s'ouvrait) ; `t678` (à une porte à pied, `lazare`, seules les voitures qui touchent la barrière comptent) ; `t625` (`garnier` reste à 9) ; `t550` (compte d'étapes de `malesherbes`, 2 300 : sans lui son chantier ne finissait jamais dans l'essai).

- **Second tour (PR #286, les Champs-Élysées jusqu'à l'Étoile)** : rangs 24 à 27, `ZONES_PROTO` et `proto` des quatre rues à 12. Le brouillon garde les deux côtés (`arbres_voisins`, `raccord_loin`, `garees_plus`, `garees: rues`). `t695-niveau` demande un serveur à 11 au moins, plus 11 exactement.
- **Troisième tour (PR #288, rue d'Amsterdam et place de Clichy)** : rangs 26 à 29, `ZONES_PROTO` et `proto` des quatre rues à 13. `augustin` v12 = celui de `main` redécoupé par l'annexe `malesherbes` ; `tronchet` v20 = notre v19 avec les deux maillages que `main` a changés ; annexes inchangées (les refaire donnait 2 cases de mur sans dessin à `augustin`). **La porte de la cour de Rome vers `pepiniere` est laissée de côté** : avec son annexe, `havre` passait à 43 appels au pire (38 sans) et dépassait les bornes de `havre.test.mjs` ; `havre` est celui de `main` (v17), et `t606-cour-de-rome` reviendra avec la PR de `pepiniere` (dans l'historique au commit 6d704ee6). Le `lien` déclaré par `pepiniere`, hors du jeu, reste dans sa fiche : sans effet en partie. Le contrôle des lieux compte à la fois les blocs à `portee` de `main` et les annexes.

## T710 : `mathurins`–`augustin` (28 déc.)

Quatrième et dernier passage de la rue des Mathurins : par la rue Pasquier, à la bouche du boulevard Haussmann (détail : `mathurins.md`, « T710 »). `carrefour` d'`augustin` : `haussmann`, `pepiniere`, `mathurins`. Au catalogue depuis T714 (`mathurins.md`) ; `vignon` reste `horsJeu`.

- **Leçon du raccord plein** : quand le voisin n'a plus de place, le lieu qui en a prend la rue de liaison entière et la porte se met à son bout ; le voisin garde son dessin en `garde`, retiré quand l'autre est montré.
- **Porte en biais** : `t550-portes` mesurait le jeu depuis le bord le plus proche ; à la porte de la rue Tronchet (20 degrés) la voiture touche 0,8 m plus loin, sans traverser la barrière dessinée. Le jeu se mesure maintenant entre le cercle avant et le bord de l'aire.
- **Limites de T608 et T672 qui touchent `mathurins`** : les maisons tirées au sort du bout fermé de `tronchet` et ses barrières grises sont dans le paquet `tronchet` (T709 y travaille) : pas touchées ici.

## T715

`vignon` est au catalogue du jeu (28 déc.) : `horsJeu` retiré après la relecture T713 et ses corrections (`vignon.md`, « T715 »). Les phrases « reste `horsJeu` » plus haut sont l'état de leur date.
