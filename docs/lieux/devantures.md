# Les devantures d'une rue, un numéro à la fois

**Rue nouvelle ou rue à refaire : les devantures vues de la chaussée sont toujours dessinées par `builder-devanture-simple`** (propriétaire, 29 déc.) ; `builder-visual` n'est que le recours de l'étape 3.

Méthode gardée de l'essai T732 (8, rue Godot-de-Mauroy, 28 déc. 2026) : passe 1 refusée par le propriétaire, passe 2 approuvée (« ça va exactement dans le bon sens »). Il s'agit de la devanture simple, vue de la chaussée ; l'intérieur et le gros plan sont le rôle d'un autre agent (`builder-devanture`, `devantures-hd.md`).

## Déroulé (orchestrateur)

1. **Dessiner.** Un agent `builder-devanture-simple` (Sonnet, effort moyen : propriétaire, 29 déc.) par numéro, trois ou quatre à la fois : chacun n'écrit que le fichier de son numéro. Brief : « Tâche T…, backlog B…, B…. <Numéro, rue, code postal>, lieu `<lieu>`. Base et branche à pousser : <branche>. » Rien d'autre.
2. **Reconnaître, noms cachés.** Un agent `temoin-devantures` par planche. Son brief ne donne que le chemin de `manche_a.jpg` ; ni rue, ni noms, ni rapport du dessinateur. Corriger avec `planche_aveugle.py --corrige "A=3 B=aucun" --cle <réponses>/corrige.json`, puis lui envoyer `<réponses>/manche_b.jpg` pour la police.
3. **Reprendre.** Retourne au dessinateur, avec les mots du témoin : une boutique non reconnue, ou un nom principal jugé « faux » (genre de lettres, graisse, place ou couleur). « Proche » passe, et les petites lignes floues à cette distance aussi. Une seule reprise pour la police ; toujours pas reconnue après une reprise : `builder-visual` la reprend.
4. **Assembler.** Quand les numéros du lot sont reconnus, un seul agent rebâtit le lieu une fois, mesure les budgets, met à jour fiche, version, `docs/lieux/<lieu>.md` et PLAN.
5. **Montrer** au propriétaire la planche photo | avant | après, et la liste « à confirmer ».

## Rue à refaire (« refais les devantures de la rue X »)

- C'est toujours cette méthode et `builder-devanture-simple`, sans lui demander comment faire. `builder-devanture` (haute définition) ou `builder-interieur` : seulement s'il demande la vue de près ou l'intérieur.
- Une boutique qui a une devanture HD (`paquet.pres` de la fiche) ne se redessine pas à la main : sa vitrine est la photo de la HD (`devantures-hd.md`, T758) ; on change la HD.
- Numéros : ceux qu'il cite ; sinon tous ceux de la rue qui ont un commerce, dans le jeu ou d'après `qui_est_la.py`, les plus vus d'abord. Une rue qu'il n'a pas demandée ne se refait pas.
- Avant le premier dessinateur : le budget qui reste au lieu (`vignon` : 59 101 triangles sur 60 000 le 29 déc.), et `numeros/` branché si le lieu n'est pas `vignon` (« Pourquoi », « Autre lieu que `vignon` »).

## Rue nouvelle (étapes b et c d'`ajouter-un-lieu`)

1. **Relevé** : chaque commerce est trié par `qui_est_la.py`, numéro par numéro, avant d'entrer au tableau de `docs/details-<lieu>.md`. Un disparu n'y entre pas.
2. **Façades** (`builder-visual`) : murs, étages, renfoncements, et à chaque commerce du tableau une devanture ordinaire à la bonne place, bon métier, bonne teinte. Il ne dessine ni enseigne ni vitrine propres. Il branche `numeros/` dans le constructeur du lieu : à faire une fois par lieu, `vignon`, `esplanade`, `pontneuf`, `colonnade`, `orfevres` et `notredame` l'ont (« Pourquoi », « Autre lieu que `vignon` »).
3. **Devantures** : le déroulé ci-dessus, un agent par numéro qui a un commerce, les plus vus d'abord (tri d'`enseignes.md`), tant que le budget du lieu le permet ; les autres gardent la devanture ordinaire. Le plafond de chaque boutique est celui de sa devanture ordinaire.
4. **Puis** les notables, les arbres, le raccord. L'intérieur des boutiques n'en fait pas partie (`devantures-hd.md`).

## Qui est là : la preuve datée la plus récente gagne

Proposition du 29 déc., demandée par le propriétaire (« ce qui est le plus proche de la réalité »), valable sauf avis contraire. À égalité ou en cas de doute, OpenStreetMap a raison.

| Source | Ce qu'elle prouve | Ce qu'elle ne prouve pas |
|---|---|---|
| OpenStreetMap | ouvert à la date de sa dernière modification ; nom et métier | absent ne veut pas dire fermé : 19 des 61 devantures de l'essai n'y sont pas |
| Sirene (État, tenu à jour chaque jour) | une fermeture ou une ouverture, avec sa date | « actif » seul : bureaux et sociétés dormantes ; absent sous son enseigne : un commerce sur trois |
| Photo Panoramax | enseigne en place le jour de la photo ; seule source de l'allure | ouvert ce jour-là : une enseigne survit à son commerce ; rien après ce jour |
| Terrasses de la Ville | confirme un nom à une adresse | ouvert aujourd'hui : le fichier garde d'anciens noms |

`python3 tools/lieux/qui_est_la.py "<adresse>" --vu "Nom@AAAA-MM-JJ, …"` (les noms lus sur les photos, avec leur date) applique cette règle et donne la décision et sa raison :

1. **Dans OpenStreetMap, rien de plus récent contre lui** : dessiner, nom et métier d'OpenStreetMap.
2. **Fermé dans Sirene après la date d'OpenStreetMap** : ne pas dessiner. Successeur à enseigne ouvert à ce numéro : dessiner celui-là ; sinon devanture neutre sans nom. Exception : un autre établissement actif porte la même enseigne au même numéro, c'est un changement de société, le commerce reste.
3. **La photo, plus récente qu'OpenStreetMap, montre un autre commerce** : dessiner celui de la photo, si rien ne le ferme depuis.
4. **Absent d'OpenStreetMap et fermé dans Sirene** : ne pas dessiner ; successeur comme au cas 2.
5. **Absent d'OpenStreetMap, vu sur la photo, ni fermeture ni arrivée à ce numéro depuis** : dessiner, et le mettre dans « à confirmer » (sûr si Sirene ou la Ville donne le même nom).
6. **Seulement dans Sirene** : dessiner s'il a une enseigne et s'est ouvert depuis la photo à la place d'un disparu ; sinon c'est un bureau, l'ignorer.

Ce que l'outil fait et que les six cas ne disaient pas (T746, rue Godot-de-Mauroy) :

- La plupart des points d'OpenStreetMap n'ont pas de numéro : celui de l'adresse officielle la plus proche, et plusieurs à 2 m près (« place incertaine » : Casablanca, 34, 36 ou 37).
- Entre sources, un même nom se cherche au numéro et à ses deux voisins du même trottoir (n − 2, n + 2).
- Successeur (cas 2 et 4) : à enseigne, activité à devanture, au numéro demandé, ouvert au plus tôt 90 jours avant la fermeture ; ouvert avant elle, « à confirmer ».
- Exception du cas 2 : le nom de la société active compte comme enseigne (Le Beckett au n° 8). Ce nom n'est jamais affiché.
- Cas 3 : un commerce d'OpenStreetMap n'est remplacé que s'il est le seul non lu et la photo le seul nouveau ; sinon « à confirmer ».
- Cas 4 : une fermeture compte même si la photo est postérieure (Rania : fermé en avril 2024, photo de juin 2025). Tranché le 29 déc. : la photo prouve que l'enseigne est restée, pas que le commerce est ouvert. Devanture neutre, à mettre dans « à confirmer ».
- Cas 6 : toujours « à confirmer », la disparition étant déduite (Popotes → Fenouil).

Un commerce à dessiner que nulle photo ne montre : devanture sobre de son métier, jamais l'allure de l'ancien. Un disparu ne laisse rien : ni nom, ni couleurs, ni forme.

## La méthode (dessinateur)

**Ce qui compte, dans cet ordre (mots du propriétaire)**
1. La police : genre de lettres, graisse, taille, place et couleur du nom, lignes secondaires.
2. Les couleurs : fond, panneau, montants, rideau, et surtout leurs contrastes.
3. La forme de la vitrine en gros : panneau, poteaux, pleins et vides, entrée, rideau baissé ou non.

Puis ce qui la rend unique : enseigne qui dépasse sur la rue, poteaux blancs, store, affiche.

**Interdit : l'intérieur du magasin.** On s'arrête à la vitre. Ni meubles, ni produits, ni comptoir, ni éclairage, ni fond de boutique, même si la photo les montre, même pour rendre des triangles. À toi : panneau, lettres, montants, vitre, porte, rideau, store, enseigne, et ce qui est collé sur la vitre ou accroché dehors (carte, affiche). Si ton dessin remplace la devanture générique, garde l'intérieur déjà en place ; si c'est impossible, un fond sombre uni, dit dans le rapport.

**Ce qui ne compte pas** (« on se fout de l'immeuble, d'être plus précis sur les lieux, les vraies largeurs ») : étages, toit, porte de l'immeuble, position au mètre, largeur exacte, petits détails. Garde l'emplacement et la largeur qu'a déjà la boutique ; pour une nouvelle, la place la plus proche.

**Avant de coder**
- Regarde la vraie devanture : `python3 tools/lieux/photo_devanture.py "<adresse>" <scratchpad>/photos` (`--tourne` pour viser à côté, `--large 40` pour les lettres). Ni Street View ni Google Maps. Les photos se regardent : jamais dans le dépôt, ni copiées, ni décalquées.
- Trie avec `qui_est_la.py`. Aucun dessin avant ce tri. Une orthographe voisine n'est pas un conflit : celle d'OpenStreetMap gagne. Les points sont souvent décalés : l'outil cherche à 40 m.
- Compte les rayures (stores) et mesure sur la photo la largeur du nom rapportée à son panneau, avant de dessiner.
- Écris pour chaque boutique cinq lignes, en tête de ton fichier : police / couleurs / forme en gros / enseigne sur la rue / signes distinctifs. C'est le cahier des charges. Illisible ou caché : dis-le, n'invente pas.
- Capture l'avant à la caméra du jeu, de face et de biais à 8 m : `npm run check -- --lieu <lieu> --images --net --vue x,y,cap` (`--net` : en plus de la planche, chaque vue en 1688 × 780, `qa/lieu/<lieu>-net-01.jpg`…, la taille qu'il faut aux noms cachés). Note les poses.

**Construire**
- Un seul fichier : `tools/lieux/commun/numeros/<rue>_<numéro>.py`. Modèle : `godot_008.py`. Il porte les lignes, le dessin, les plaques et la vue lointaine de ses boutiques ; il est trouvé tout seul. Les outils de dessin sont dans `devantures_outils.py` : s'il t'en manque un (ou une lettre à la plume), écris-le dans ton fichier et dis-le.
- Ce qu'il doit donner (sinon la construction s'arrête et le dit) :
  - en tête, les cinq lignes par boutique ;
  - `LIEU = 'vignon'` (ou ton lieu ; de même dans les commandes plus bas) ;
  - `FACADES = {clef: dessin(F, s0, s1, H)}` et `LOIN = {clef: bandes}`, les mêmes clefs (vides si aucune boutique n'a de dessin à elle) ; une bande est (bas, haut ou `None`, saillie, teinte) ;
  - `images()` : {nom: plaque}, noms préfixés par le numéro (`godot012-nom`) ; blanc, gris ou teinte unie : `uni(couleur)`, posé par `aplat(F, …, 'godot012-blanc')` (une teinte de sommet sort bien plus sombre) ;
  - au besoin `LIGNES = {clef: ligne}`, une ligne écrite comme dans `LISTE` de `boutiques_vignon.py`. Clef de `LISTE` : la ligne est reprise à sa place (successeur : autre clef et autre nom dans la ligne ; devanture neutre : nom `''`). Clef nouvelle, la même dans la ligne : boutique ajoutée. Les autres boutiques ne changent ni de lettres, ni de porte, ni de décor ; deux voisines qui se recouvrent sont raccourcies.
- Deux numéros qui prennent la même clef ou le même nom d'image : la construction s'arrête et nomme les deux fichiers.
- Rebâtir (environ 25 s, relevé déjà là ; sinon `--releve`) : `python3 tools/lieux/commun/boutiques_vignon.py` (récrit `style.commerces` de la fiche, obligatoire après une ligne ajoutée, renommée ou élargie), puis `python3 tools/lieux/lieu.py vignon`. Voir les plaques seules : `python3 tools/lieux/commun/devantures_outils.py vignon planche.png`.
- Une fonction de dessin par boutique, pas la devanture générique recolorée.
- Lettres dessinées par nous, dans le genre de l'original, jamais le logo copié. Noms : `docs/lieux/enseignes.md` (petit indépendant : son vrai nom ; marque : une ou deux lettres d'écart).
- Budget : pas un triangle de plus que l'ancienne devanture ; au plus 10 ko et 0,4 Mio de textures par boutique (l'essai : 14 triangles de moins, 19 ko et 0,7 Mio pour deux). Rends sur des détails de la devanture qu'on ne voit pas de la chaussée.

**Juger, puis reprendre**
- Capture l'après aux mêmes poses. Compare tes cinq lignes une à une, en partant de la police ; une ligne ne va pas : corrige et recommence. Mesure les couleurs dans l'image du jeu, pas dans le code.
- Prépare la planche noms cachés : `tools/lieux/planche_aveugle.py`, avec au moins quatre leurres (photos d'autres boutiques de la rue, si possible du même métier ou des mêmes couleurs). La clé et `manche_b.jpg` vont dans un dossier à part, loin de `manche_a.jpg` (la commande et le JSON : en tête du script) ; rends les deux chemins. Ne juge pas toi-même : tu connais la réponse.
- Deux pièges de cette planche : un seul masque par panneau (mot à mot, la disposition des blocs désigne la paire), et des leurres du même genre que la boutique (façade sombre contre façade sombre, rideau contre rideau).

**Rendre**
- Pousse ton fichier et son essai (nom à l'endroit, non étiré, net ; enseigne lisible des deux sens), un `describe` de plus dans `client/test/numeros-lieux.test.mjs`, jamais un fichier d'essai par numéro (un essai qui lance Python tourne à chaque PR, et leur nombre est plafonné), rien d'autre : ni paquet, ni fiche, ni version, ni PLAN, ni `docs/lieux/<lieu>.md`. Tu rebâtis chez toi pour voir, puis tu remets ces fichiers comme ils étaient. La branche a bougé : `git fetch`, fusionner, repousser.
- Rapport de 12 lignes au plus : dossier des planches d'abord, puis les décisions de `qui_est_la.py` avec les « à confirmer », les écarts qui restent avec la photo, le coût, ce qui n'est pas vérifié.

## Pourquoi : ce que l'essai a appris

- **Une seule source ne suffit pas.** Le propriétaire avait d'abord dit : OpenStreetMap en « référence absolue niveau "last update" », et « si une devanture Panoramax n'existe plus, on ne la dessine pas ». Sirene, ajouté le 29 déc., le confirme pour Tonegawa (fermé en octobre 2025, vu sur la photo de juin) mais montre aussi Chichisan fermé en novembre 2025, qu'OpenStreetMap garde depuis juillet 2025.
- **Les noms cachés** : celui qui dessine reconnaît toujours sa boutique. Seul un œil neuf, qui n'a pas lu les noms, dit si la police, les couleurs et la forme suffisent. Essai du 29 déc. au n° 8 : deux témoins neufs, deux planches mélangées autrement, 2 sur 2 chaque fois parmi sept photos, « sûr ». Le témoin juge plus durement que le propriétaire, qui avait approuvé ces deux devantures : lettres du Beckett trop grasses et trop à gauche. D'où la reprise unique.
- **Dix numéros par un seul agent** : budget de triangles dépassé et étages mal dessinés. Un numéro se juge et se corrige vite (33 min pour la passe 2).
- **Passe 1 refusée** : l'effort était allé à l'enduit, aux persiennes, à la corniche et à la place exacte, derrière des vitrines et des lettres génériques.
- **Couleurs** : une teinte de sommet sort bien plus sombre en jeu que la même peinte dans la feuille (blanc : 122 contre 200 sur 255), et la feuille tire un peu au bleu. Peindre blancs et gris dans la feuille (`aplat`). La photo et le jeu n'ont pas la même lumière : comparer le rapport entre deux teintes (bandeau sur panneau : 0,80 des deux côtés), pas les valeurs.
- **Lettres** : traits écrits dans le code (`PLUME`), plus de 80 texels par mètre, sans étirement. Petits caractères peints dans la feuille : en pavés superposés, un « 8 » se lisait « E ».
- **Rebâtir un lieu** peut déplacer des bornes (T710) : regarder qu'aucune ne tombe sur une voiture garée ; sinon `sans_potelets` dans la fiche.
- **Autre lieu que `vignon`** (faits : `pontneuf` et `orfevres`, `boutiques_dauphine.py` ; `colonnade`, `boutiques_colonnade.py` ; `notredame`, `boutiques_notredame.py` ; clefs à lire en les lançant) : `boutiques_vignon.py` montre où brancher `numeros/` (`numeros.charger('<lieu>')`, `appliquer`, `images`, `facades`, `loin`) ; à faire une fois par lieu, avant de lancer les dessinateurs. `boutiques_esplanade.py` : le même, court, pour une rue dont les façades existent déjà. Si le constructeur verse le relief dans les volumes du lieu (`V` partagé), appeler `rendre(nom, True)` : `False` le dessine une seconde fois (scintillement, 3 340 triangles de trop, vu à `notredame`). Essai : `t747-numeros.test.mjs`.
- **Photos** : rues sans vue à 360° possibles ; l'outil le dit. Son numéro est celui de l'adresse : la boutique peut être un peu à côté.
- **Premier numéro dessiné par Sonnet** (41, T751) : reconnu du premier coup parmi les leurres, une retouche.
- Le premier jet avait les proportions fausses (nom à 90 % de sa planchette au lieu de 73 %, 8 bandes blanches de store au lieu de 17) : compter les rayures et mesurer nom contre panneau avant de dessiner.
