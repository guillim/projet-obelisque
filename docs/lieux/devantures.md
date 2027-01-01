# Les devantures d'une rue, un numéro à la fois

**Rue nouvelle ou rue à refaire : les devantures vues de la chaussée sont toujours dessinées par `builder-devanture-simple`** (propriétaire, 29 déc.) ; `builder-visual` n'est que le recours de l'étape 3.

Méthode gardée de l'essai T732 (8, rue Godot-de-Mauroy, 28 déc. 2026) : passe 1 refusée par le propriétaire, passe 2 approuvée (« ça va exactement dans le bon sens »). Il s'agit de la devanture simple, vue de la chaussée ; l'intérieur et le gros plan sont le rôle d'un autre agent (`builder-devanture`, `devantures-hd.md`).

## Déroulé (orchestrateur)

1. **Dessiner.** Un agent `builder-devanture-simple` (Sonnet, effort moyen : propriétaire, 29 déc.) par numéro, trois ou quatre à la fois : chacun n'écrit que le fichier de son numéro. Brief : « Tâche T…, backlog B…, B…. <Numéro, rue, code postal>, lieu `<lieu>`. Base et branche à pousser : <branche>. Leurres : <réserve>/leurres.json. » Rien d'autre. **La réserve de leurres d'abord**, une par rue, faite par le premier agent ou l'assembleur (« Juger »).
2. **Reconnaître, noms cachés.** Un agent `temoin-devantures` par planche. Son brief ne donne que le chemin de `manche_a.jpg` ; ni rue, ni noms, ni rapport du dessinateur. Corriger avec `planche_aveugle.py --corrige "A=3 B=aucun" --cle <réponses>/corrige.json`, puis lui envoyer `<réponses>/manche_b.jpg` pour la police.
3. **Reprendre.** Retourne au dessinateur, avec les mots du témoin : une boutique non reconnue, ou un nom principal jugé « faux » (genre de lettres, graisse, place ou couleur). « Proche » passe, et les petites lignes floues à cette distance aussi. Une seule reprise pour la police ; toujours pas reconnue après une reprise : `builder-visual` la reprend.
4. **Assembler.** Quand les numéros du lot sont reconnus, un seul agent rebâtit le lieu une fois, mesure les budgets, met à jour fiche, version, `docs/lieux/<lieu>.md` et PLAN.
5. **Montrer** au propriétaire la planche photo | avant | après, et la liste « à confirmer ».

## Rue à refaire (« refais les devantures de la rue X »)

- C'est toujours cette méthode et `builder-devanture-simple`, sans lui demander comment faire. `builder-devanture` (haute définition) ou `builder-interieur` : seulement s'il demande la vue de près ou l'intérieur.
- Une boutique qui a une devanture HD (`paquet.pres` de la fiche) ne se redessine pas à la main : sa vitrine est la photo de la HD (`devantures-hd.md`, T758) ; on change la HD.
- Numéros : ceux qu'il cite ; sinon tous ceux de la rue qui ont un commerce, dans le jeu ou d'après `qui_est_la.py`, les plus vus d'abord. Une rue qu'il n'a pas demandée ne se refait pas.
- Avant le premier dessinateur : le budget qui reste au lieu (`vignon` : 59 101 triangles sur 60 000 le 29 déc. ; `havre` : `havre.md`, T769), et `numeros/` branché (« Autre lieu que `vignon` »).

## Rue nouvelle (étapes b et c d'`ajouter-un-lieu`)

1. **Relevé** : chaque commerce est trié par `qui_est_la.py`, numéro par numéro, avant d'entrer au tableau de `docs/details-<lieu>.md`. Un disparu n'y entre pas.
2. **Façades** (`builder-visual`) : murs, étages, renfoncements, et à chaque commerce du tableau une devanture ordinaire à la bonne place, bon métier, bonne teinte. Il ne dessine ni enseigne ni vitrine propres. Il branche `numeros/` dans le constructeur du lieu : déjà fait pour tout lieu qui prend ses boutiques dans `boutiques.py` (« Autre lieu que `vignon` »). **Un lieu neuf garde ce constructeur commun** : avec un constructeur à lui ou `"boulevard": true` dans `style` (le genre `boulevard` seul ne gêne pas), l'aperçu refuse et chaque essai coûte un bâti et une capture. Pour les anciens qui ont le leur, à faire une fois : `vignon`, `esplanade`, `capucines`, `montmartre`, `pontneuf`, `colonnade`, `orfevres` et `notredame` l'ont (« Pourquoi »).
3. **Devantures** : le déroulé ci-dessus, un agent par numéro qui a un commerce, les plus vus d'abord (tri d'`enseignes.md`), tant que le budget du lieu le permet ; les autres gardent la devanture ordinaire. Le plafond de chaque boutique est celui de sa devanture ordinaire.
4. **Puis** les notables, les arbres, le raccord.
5. **Intérieurs, obligatoires** (demande du propriétaire, 1er janv.), la rue finie et raccordée : `python3 tools/lieux/commun/pres_auto.py <lieu> --rue` (`devantures-hd.md`, « Une rue entière ») donne en une fois leur intérieur à tous les magasins dont le métier est déjà dessiné. Jamais en même temps qu'une rue voisine. Métier pas encore dessiné, ou boutique refusée par un essai : elle garde sa vitrine peinte et sa raison est notée ; on n'assouplit pas l'essai, on ne force pas un métier voisin. Garder dès le départ de la marge dans le budget du lieu.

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

**Préparer l'arbre** : `cd client && npm run arbre -- <lieu>` installe `client` et `server` et prend le relevé (`tools/map/data`, hors de Git) dans un autre arbre de la machine, ou le télécharge. Environ 6 s ; relancée, elle ne refait rien.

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
- Choisis tes poses, de face et de biais à 8 m, et note-les. L'avant sort de l'aperçu (`--planche`, « L'aperçu » plus bas) : pas de capture du jeu à ce stade.

**Construire**
- Un seul fichier : `tools/lieux/commun/numeros/<rue>_<numéro>.py`. Modèle : `godot_008.py`. Il porte les lignes, le dessin, les plaques et la vue lointaine de ses boutiques ; il est trouvé tout seul. Les outils de dessin sont dans `devantures_outils.py` : s'il t'en manque un (ou une lettre à la plume), écris-le dans ton fichier et dis-le.
- Ce qu'il doit donner (sinon la construction s'arrête et le dit) :
  - en tête, les cinq lignes par boutique ;
  - `LIEU = 'vignon'` (ou ton lieu ; de même dans les commandes plus bas) ; une devanture vue de deux lieux n'a qu'un fichier : `LIEU = {'havre': ('marquis',), 'amsterdam': ('am-marquisam',)}`, chaque lieu et ses clefs, toutes dans `FACADES` (la même fonction peut servir aux deux, elle reçoit la largeur) ;
  - `FACADES = {clef: dessin(F, s0, s1, H)}` et `LOIN = {clef: bandes}`, les mêmes clefs (vides si aucune boutique n'a de dessin à elle) ; une bande est (bas, haut ou `None`, saillie, teinte) ;
  - `images()` : {nom: plaque}, noms préfixés par le numéro (`godot012-nom`) ; blanc, gris ou teinte unie : `uni(couleur)`, posé par `aplat(F, …, 'godot012-blanc')` (une teinte de sommet sort bien plus sombre) ;
  - au besoin `LIGNES = {clef: ligne}`, une ligne écrite comme dans `LISTE` de `boutiques_vignon.py`. Clef de `LISTE` : la ligne est reprise à sa place (successeur : autre clef et autre nom dans la ligne ; devanture neutre : nom `''`). Clef nouvelle, la même dans la ligne : boutique ajoutée. Les autres boutiques ne changent ni de lettres, ni de porte, ni de décor ; deux voisines qui se recouvrent sont raccourcies. **Hors de `vignon`**, il n'y a pas de `LISTE` : `LIGNES` prend une table, voir « Autre lieu que `vignon` ».
- Deux numéros qui prennent la même clef ou le même nom d'image : la construction s'arrête et nomme les deux fichiers.
- **Ne rebâtis pas pour regarder** : l'aperçu montre ton fichier en 4 à 6 s (19 à 39 s à l'ouverture du serveur), sans bâtir (`havre`, `pepiniere`, `amsterdam`).
- Rebâtir, une seule fois, à la fin et chez toi (à `amsterdam`, environ 1 min 30 ; à `havre`, 2 min 20, dont 125 s pour `zones.py`) : `python3 tools/lieux/lieu.py <lieu> --essai`. Regarde, contrôle, puis **`python3 tools/lieux/lieu.py --remettre`** rend la fiche, la version, le catalogue et les paquets d'avant l'essai ; tes `.py` restent. Un fichier repris à la main entre les deux : elle s'arrête et le nomme, sans rien toucher. L'assembleur bâtit sans `--essai`. À `vignon`, lancer d'abord `python3 tools/lieux/commun/boutiques_vignon.py` (récrit `style.commerces` de la fiche, après une ligne ajoutée, renommée ou élargie) ; c'est avant l'essai, donc `git checkout tools/lieux/vignon/fiche.json` ensuite. Voir les plaques seules : `python3 tools/lieux/commun/devantures_outils.py vignon planche.png`.
- Une fonction de dessin par boutique, pas la devanture générique recolorée.
- Lettres dessinées par nous, dans le genre de l'original, jamais le logo copié. Noms : `docs/lieux/enseignes.md` (petit indépendant : son vrai nom ; marque : une ou deux lettres d'écart).
- Store à moins de 2,4 m de haut : pas plus de 1 m de saillie sur un trottoir où l'on marche ; au-delà il cache le joueur à la caméra. Lance `npx vitest run t425` après l'assemblage (T971).
- Budget : pas un triangle de plus que l'ancienne devanture ; au plus 10 ko et 0,4 Mio de textures par boutique (l'essai : 14 triangles de moins, 19 ko et 0,7 Mio pour deux). Rends sur des détails de la devanture qu'on ne voit pas de la chaussée.

**Juger, puis reprendre**
- La boucle : aperçu, corrige, aperçu, corrige… puis **un seul bâti et une seule capture du jeu**, quand l'aperçu ne change plus rien et ne signale plus rien : `npm run check -- --devanture <lieu> --images --net --vue x,y,cap` (`--seul` si les voisins ne comptent pas ; tsc, zones et vitest entier restent à l'assemblage) aux mêmes poses (`--net` : en plus de la planche, chaque vue en 1688 × 780, `qa/lieu/<lieu>-net-01.jpg`…, la taille qu'il faut aux noms cachés). Un lieu que l'aperçu refuse garde l'ancienne boucle.
- Compare tes cinq lignes une à une, en partant de la police ; une ligne ne va pas : corrige et recommence. Mesure les couleurs dans l'image (aperçu ou jeu), pas dans le code.
- Reproches revenus chez les premiers témoins de la gare (T971), à vérifier avant la planche : store trop sombre et trop plat (teinte mesurée en jeu, vraie pente) ; noir ou blanc grisés ; secondes lignes hachées (nettes, ou absentes) ; planche avec une photo qui ne montre ni le nom ni la devanture entière.
- Prépare la planche noms cachés : `python3 tools/lieux/planche_aveugle.py <entrée.json> <planches> <réponses>` (JSON en tête du script), avec `"leurres": "<réserve>/leurres.json"` : il en tire cinq, jamais l'adresse jugée. La clé et `manche_b.jpg` vont dans `<réponses>`, loin de `manche_a.jpg` ; rends les deux chemins. Ne juge pas toi-même : tu connais la réponse.
- **Réserve de la rue**, faite une fois, hors du dépôt (jamais une photo dans Git) : `planche_aveugle.py --reserve <leurres.json> <dossier>`, six adresses au moins, chaque vue cadrée sur la devanture entière, visages floutés, un seul masque par panneau (mot à mot, la disposition des blocs désigne la paire). Mêler les genres (façade sombre, rideau, store) : un leurre du genre de la boutique est le seul qui l'éprouve.
- Le script refuse une vue trop sombre, des masques qui couvrent plus d'un tiers de la vue une fois agrandis, et moins de quatre leurres lisibles ; il dit quelle vue et pourquoi. **Il ne voit ni le camion ni le passant devant la vitrine, ni un nom oublié** : regarde `reserve.jpg`, puis `manche_a.jpg`.

**Rendre**
- Pousse ton fichier et son essai (nom à l'endroit, non étiré, net ; enseigne lisible des deux sens), un `describe` de plus dans `client/test/numeros-lieux.test.mjs` (`capucines`, `montmartre` : `client/test/numeros/<nom_du_module>.mjs`, modèle `capucines_011.mjs`), jamais un fichier d'essai par numéro (un essai qui lance Python tourne à chaque PR, et leur nombre est plafonné), rien d'autre : ni paquet, ni fiche, ni version, ni PLAN, ni `docs/lieux/<lieu>.md`. `lieu.py --remettre` avant de valider. La branche a bougé : `git fetch`, fusionner, repousser.
- Rapport de 12 lignes au plus : dossier des planches d'abord, puis les décisions de `qui_est_la.py` avec les « à confirmer », les écarts qui restent avec la photo, le coût, ce qui n'est pas vérifié.

## L'aperçu (T1040)

`cd client && npm run apercu -- <lieu> <fichier du numéro> [--vue x,y,cap]… [--sortie dossier] [--photo image]… [--avant image]… [--planche] [--sans-image]`

Il pose la façade d'un seul fichier de numéro sur le lieu déjà bâti, avec les matières, la lumière et la caméra du jeu. Le lieu n'est pas rebâti, le jeu n'est pas lancé.

- **Fichier** : n'importe quel arbre de travail. Les outils et le paquet bâti sont pris dans l'arbre du fichier, le moteur dans celui de la commande.
- **`--vue`** : comme `--lieu --vue`, dans le repère du jeu. Sans pose : une par boutique, de face, le joueur à 5 m. Images : `client/qa/apercu/` de l'arbre du fichier, ou `--sortie`. Hors de Git, comme les photos.
- **`--planche`** : photo (`--photo`, une par pose, facultative) | avant | aperçu. L'avant vient du paquet bâti, ou de `--avant`.
- **`--sans-image`** : seulement les chiffres et les règles.
- **Serveur** : il s'ouvre au premier appel, sert tous les arbres de même moteur, s'arrête seul après 20 min sans usage (`APERCU_ATTENTE`, en secondes) ou par `npm run apercu -- --fermer`.
- **Code de sortie** : 0 rien à corriger, 1 un défaut ou un plafond dépassé, 2 aperçu impossible (la raison est dite).

**Ce qu'il dit à chaque passage**

| Chiffre | Valeur |
|---|---|
| Triangles d'une boutique | comptés : les mêmes que dans le paquet bâti (vérifié sur 111, 119 et `havre` 013) |
| Plafond de triangles | l'ancienne devanture, ou celle de série du même métier pour une boutique ajoutée |
| Octets et texture d'une boutique | approchés ; plafonds 10 ko, 0,4 Mio (0,14 Mio à `havre`) |
| Reste du lieu | sur le paquet bâti ; l'effet du numéro est approché (à 75 triangles et 8 ko près aux trois essais) : le mur et les voisines changent aussi |

Puis les règles de `t553`, pour ce numéro seul : nom absent, étiré ou serré de plus de 20 %, à l'envers, qui déborde, caché par un store ; fond absent ou à moins de 50 cm derrière la glace. Hors des lieux que `t553` juge, une devanture sans glace est « à voir », pas une faute. Sous les arcades : pas de règle de fond ni de nom absent.

**Numéro jamais bâti, ou place changée** : l'outil relit les fronts du lieu (environ 20 s, une fois par changement de place), pose la façade au bon endroit, ouvre lui-même le mur et l'écrit : « PLACE NEUVE ». Un reste de l'ancienne devanture peut dépasser au bord ; « PLACE CHANGÉE » le chiffre.

**Ce qu'il ne montre pas** : voitures, passants, nuages. Le ciel y est dégagé : dans le jeu, l'ombre d'un nuage peut assombrir la même façade, ce n'est pas un défaut de ta teinte. Il ne juge ni les voisines, ni la place des bornes, ni la caméra sous un store (`t425`) : c'est le rôle du bâti final. Il ne monte qu'un lieu : près d'un raccord, le sol et les maisons du lieu voisin manquent (ciel à la place, vu à `amsterdam` 2) ; les arbres aussi, et il le dit. Une corniche ou un store qui court sur plusieurs boutiques reste, même s'il est du bâti d'avant (T1043). Lieux acceptés : ceux de `boutiques_numeros.py` ; les autres sont refusés avec un message.

## Autre lieu que `vignon` (T769)

`havre`, `pepiniere` et `amsterdam` sont prêts, comme tout lieu bâti par `brouillon.py` sans `style.boutiques` ni `style.boulevard` : `boutiques_numeros.py` y prend les fichiers de `numeros/`, et sans fichier le paquet reste le même octet pour octet. Un lieu qui a son propre constructeur de boutiques se branche comme `boutiques_vignon.py`. Même contrat que `vignon`, sauf :

- `LIGNES` est facultatif et prend une table : `{'crousti': dict(clef='successeur', place=[[-66, 131.69], 8], metier='grill', rang='T')}`. On n'y met que ce qui change : `clef` (successeur), `place` (la ligne de `style.commerces` sans sa clef : `[x, y], largeur` au milieu du front, ou `côté, début, fin`) ou `arcades=[première, dernière]`, et la pièce (`metier`, `rang`, `rang0`, `fond`, `pieces`, `terrasse`). La boutique d'une table doit être dans `FACADES`. Une boutique neuve posée par `LIGNES` n'est pas vue par `t553-marques` ; ajoute-la aussi à la table des marques si c'en est une.
- **Ajouter une boutique sans toucher à la fiche** : une clef nouvelle avec `place` (ou `arcades`), `metier` et `rang`. Sa `place` est à moins de 2 m d'un mur de façade ; une devanture que rien ne pose, ou qui recouvre une voisine, arrête la construction.
- La devanture de série disparaît tout entière : enseigne, store, drapeau et intérieur. Dans la rue, on garde l'intérieur en le redemandant : `q = BO.BOUTIQUES[clef]; fond, sol, mur, P = BO.garnir(q)`, puis `F.boite`, `F.etaler` et `F.verre` comme dans `boutiques.py` (`Devanture.boutique`).
- `LOIN` : les mêmes clefs, avec `()` ; aucun voisin de ces lieux ne le lit.
- Une clef HD (`paquet.pres`) est refusée.

Essais : `t769-numeros-havre.test.mjs` (ces lieux), `t747-numeros.test.mjs` (`vignon`). `t971-numeros-gare.test.mjs` : les numéros de la gare. GitHub n'a pas numpy : il relit la sortie figée (`client/test/lieu/python-fige.json`) ; fichier de numéro ou essai changé, refais-la par `FIGER=1 npx vitest run t971-numeros`, sinon l'essai tombe.

## Pourquoi : ce que l'essai a appris

- **Une seule source ne suffit pas.** Le propriétaire avait d'abord dit : OpenStreetMap en « référence absolue niveau "last update" », et « si une devanture Panoramax n'existe plus, on ne la dessine pas ». Sirene, ajouté le 29 déc., le confirme pour Tonegawa (fermé en octobre 2025, vu sur la photo de juin) mais montre aussi Chichisan fermé en novembre 2025, qu'OpenStreetMap garde depuis juillet 2025.
- **Les noms cachés** : celui qui dessine reconnaît toujours sa boutique. Seul un œil neuf, qui n'a pas lu les noms, dit si la police, les couleurs et la forme suffisent. Essai du 29 déc. au n° 8 : deux témoins neufs, deux planches mélangées autrement, 2 sur 2 chaque fois parmi sept photos, « sûr ». Le témoin juge plus durement que le propriétaire, qui avait approuvé ces deux devantures : lettres du Beckett trop grasses et trop à gauche. D'où la reprise unique.
- **Dix numéros par un seul agent** : budget de triangles dépassé et étages mal dessinés. Un numéro se juge et se corrige vite (33 min pour la passe 2).
- **Passe 1 refusée** : l'effort était allé à l'enduit, aux persiennes, à la corniche et à la place exacte, derrière des vitrines et des lettres génériques.
- **Couleurs** : une teinte de sommet sort bien plus sombre en jeu que la même peinte dans la feuille (blanc : 122 contre 200 sur 255), et la feuille tire un peu au bleu. Peindre blancs et gris dans la feuille (`aplat`). La photo et le jeu n'ont pas la même lumière : comparer le rapport entre deux teintes (bandeau sur panneau : 0,80 des deux côtés), pas les valeurs.
- **Lettres** : traits écrits dans le code (`PLUME`), plus de 80 texels par mètre, sans étirement. Petits caractères peints dans la feuille : en pavés superposés, un « 8 » se lisait « E ».
- **Rebâtir un lieu** peut déplacer des bornes (T710) : regarder qu'aucune ne tombe sur une voiture garée ; sinon `sans_potelets` dans la fiche.
- **Lieu qui a son propre constructeur** (faits : `pontneuf` et `orfevres`, `boutiques_dauphine.py` ; `colonnade`, `boutiques_colonnade.py` ; `notredame`, `boutiques_notredame.py` ; clefs à lire en les lançant) : `boutiques_vignon.py` montre où brancher `numeros/` (`numeros.charger('<lieu>')`, `appliquer`, `images`, `facades`, `loin`) ; à faire une fois par lieu, avant de lancer les dessinateurs. `boutiques_esplanade.py` : le même, court, pour une rue dont les façades existent déjà. Si le constructeur verse le relief dans les volumes du lieu (`V` partagé), appeler `rendre(nom, True)` : `False` le dessine une seconde fois (scintillement, 3 340 triangles de trop, vu à `notredame`). Essai : `t747-numeros.test.mjs`.
- **`capucines`** : `LIEU = 'capucines'`, fichiers `numeros/capucines_<numéro>.py` et `numeros/italiens_<numéro>.py` ; clefs et plafond par devanture dans `capucines-commerces.md`. Rebâtir : `python3 tools/lieux/commun/boutiques_capucines.py`, puis `python3 tools/lieux/lieu.py capucines`.
- **`montmartre`** (T873) : `LIEU = 'montmartre'`, fichiers `numeros/montmartre_<rue>_<numéro>.py` (`italiens`, `haussmann` ou `boulevard` : `italiens_<numéro>.py` est à `capucines`) ; clefs et plafond dans `montmartre-commerces.md`. Rebâtir : `python3 tools/lieux/commun/boutiques_montmartre.py`, puis `python3 tools/lieux/lieu.py montmartre`.
- **Photos** : rues sans vue à 360° possibles ; des campagnes entières sont en vues planes, que l'outil montre telles quelles (B1454). Son numéro est celui de l'adresse : la boutique peut être un peu à côté.
- **Premier numéro dessiné par Sonnet** (41, T751) : reconnu du premier coup parmi les leurres, une retouche.
- Le premier jet avait les proportions fausses (nom à 90 % de sa planchette au lieu de 73 %, 8 bandes blanches de store au lieu de 17) : compter les rayures et mesurer nom contre panneau avant de dessiner.
- **`t553` ne voit que le paquet construit** (T971) : sur le paquet du dépôt il reste vert sans juger le nouveau dessin. L'aperçu applique ses règles à ton numéro, toutes les clefs d'un coup, avant tout bâti. Lancer quand même `t553` une fois sur le paquet reconstruit, avant de rendre : il juge aussi les voisines (il s'arrête à la première clef fautive).
