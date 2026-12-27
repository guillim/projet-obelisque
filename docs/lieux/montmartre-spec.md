# Montmartre : la butte, le Sacré-Cœur et le ski de bosses (spécification)

Pour l'orchestrateur Claude Code du dépôt. Écrite le 27 déc. 2026 sur `main` à `7b862fd`. À poser dans `docs/lieux/montmartre-spec.md` ; à supprimer une fois tout livré (l'histoire va dans `docs/lieux/montmartre.md`, les règles dans `docs/domaines/`).

**Statut des chiffres.** « Mesuré » : lu dans le code ou une source citée. « Départ » : valeur de réglage à essayer. « À relever » : à mesurer avant de dessiner.

**Numéros (27 déc., à la pose de ce fichier).** T633 est déjà pris sur une autre branche (`claude/beautiful-fermat-kr9m0u`). Les numéros T630 à T641 ci-dessous sont ceux de la spec : l'orchestrateur les confirme ou les remplace (`CLAUDE.md` §9) avant de les poser dans `PLAN.md`.

## 1. Ce que veut le propriétaire

> « Je souhaite créer un nouveau quartier : le Sacré-Cœur, la butte de Montmartre, et ajouter un easter egg : pouvoir faire du ski de bosses sur la butte Montmartre avec vue Sacré-Cœur. »

> « Il y a des policiers qui veulent attraper les skieurs et qui peuvent nous plaquer et nous mettre des menottes : le joueur peut / doit esquiver les policiers avant de pouvoir s'élancer sur la piste. »

Résultat attendu, en une partie :

1. Place de la Concorde, bouche de métro : **DESCENDRE**. Court trajet, on ressort au pied de la butte, l'été.
2. On se promène : pelouses, escaliers, funiculaire, parvis, basilique, vue sur Paris.
3. Une paire de skis oubliée derrière la gare basse. On la prend : **la neige tombe sur la butte**.
4. On monte, skis sur l'épaule, en échappant aux policiers. Pris : plaqué, menotté, ramené en bas.
5. En haut : on chausse, on s'élance, bosses et deux sauts, Paris devant soi.
6. À l'arrivée, le ralenti filmé d'en bas, **le Sacré-Cœur plein cadre derrière le skieur**, et la note.

### Références
- Post Instagram `DTS-E5hF0Z6` et article actu.fr 63654723 (neige à Paris, janvier 2026), donnés par le propriétaire. **Ni l'un ni l'autre n'a pu être ouvert pour écrire cette spec** : lui demander deux ou trois captures avant T637 (cadrage, lumière, tracé). Elles n'entrent jamais dans le dépôt (public).
- Presse lue : des gens ont skié sur les marches et les pentes sous la basilique vers le 6 janvier 2026, couche de neige mince. Aucune ne décrit d'interpellation : la police est une invention du jeu, traitée en comédie.

## 2. Ce qui bloque aujourd'hui, et la réponse

| Constat (lu dans le code) | Conséquence | Décision |
|---|---|---|
| La basilique est à environ 2,85 km de l'obélisque ; la compétence `ajouter-un-lieu` limite à 700 m, 1 300 m par lieux enfants | Pas de porte ni de chaîne de rues possible | **Voyage en métro** (§4). Le lieu garde ses vraies coordonnées |
| `server/index.ts` : `LOIN = 2000` borne les positions reçues | En ligne, le joueur serait ramené sur la place | `LOIN` à 3500, `ZONES_PROTO` de 8 à 9, `proto: 9` pour ce lieu |
| Monde plat. `groundAt` ne lit un relief que si `x > 106.5`, un seul à la fois, posé par le monde de Noël | Pas de butte | **Relief par zone, porté par le paquet** (§3) |
| `GEL.ailleurs` ferme toutes les zones dès que `monde !== 'jour'` | Un quatrième « monde » fermerait la butte | La neige est un **état local de la zone**, pas un monde (§6.1). Ne jamais mentir à `enNoel()` |
| `shared/glisse.ts` : skis de fond, poussée rythmée | Ne convient pas aux bosses | Nouveau module `shared/bosses.ts`, qui réutilise `voler`, `pente`, `frotte` de `shared/stade.ts` |
| `basculerNeige(scene, …)` enneige toute la scène | Utilisable : la place n'est pas dessinée depuis la butte | Réutiliser, avec construction étalée comme `preparerNoel` |

Déjà là et à réutiliser : buttes jusqu'à 6,8 m et pentes de 0,35 (stade des Tuileries), caméra sur relief (`reliefEn`), sauts à skis, `equipement.ts`, plaquage à deux (`shared/duo.ts`, `npcDuo`), poursuite (`comportements/caractere.ts`), émoticônes, records.

## 3. Lot A : relief dans une zone (T630)

**But.** Une zone peut avoir un sol en hauteur, sans changer la simulation, qui reste en deux dimensions.

- Paquet : champ facultatif `sim.relief = { x0, y0, pas, nx, ny, cap, z }`, grille en centimètres, z = 0 au point bas du lieu, bilinéaire. Un paquet sans ce champ se lit comme avant.
- `shared/world.ts` : remplacer l'unique `relief` et son test `x > 106.5` par une petite liste `{ boîte, f }`. Le stade de Noël y passe avec sa condition actuelle, au résultat près. Liste vide : même coût qu'aujourd'hui, un test.
- `ouvrirZone` pose le relief, `fermerZone` le retire. Le serveur n'en a pas besoin.
- **Dénivelé réservé à la marche** : le lieu est `pietons: true`. Trottinettes, vélos, scooters et ballon refusés sur la butte au premier jet.
- Escaliers : rampe pour la simulation, marches dessinées ; pied à 9 cm au plus de la marche. Une pente de plus de 0,8 est un mur : solide.
- Vérifier chaque lecteur de `groundAt`, `groundSmooth`, `reliefEn` (41 fichiers) : ombres au sol, foule, assis, corps au sol, plaquage, ballon lâché, effets, étiquettes de noms, `enVue`, `sightBlocked`, règle « rien ne cache le joueur » (`decor/devant.ts`).
- `client/test/lieu/` suppose le sol sous 0,3 m (`SOL`) : mesurer les hauteurs **au-dessus du relief**. Ne pas contourner par des exceptions.
- Rappel de `zones.md` : un maillage de sol en hauteur porte `userData.devant = false`, sinon deux programmes de plus.

**Accepté si** : les tests dorés de simulation ne bougent pas ; les tests du stade passent sans modification de valeur ; un essai pose une colline de 40 m dans une zone factice, la fait gravir, y couche quelqu'un, la ferme, et ne laisse rien.

## 4. Lot A : le métro (T631)

**Trajet réel** : Concorde est sur la ligne 12, qui dessert Abbesses. Le jeu résume la marche qui suit : on sort par la **gare basse du funiculaire**, au pied de la butte.

- Catalogue : `fermeture: 'metro'`, `porte: -3`, `acces: { depuis: [x, y, cap], vers: [x, y, cap] }`. Pas de parent, pas de lien ; `sansPlace` ne s'applique pas : la place n'est jamais dessinée depuis la butte.
- Départ : la bouche de `METRO` la plus proche de (34,5 ; 171), côté rue Royale. Le bouton MONTER y affiche **MONTMARTRE** (`ajouterUsageMonter`, comme la cabine). À pied seulement, jour seulement.
- Séquence calquée sur `shared/passage.ts` (étapes, `setVerrou`, `setAbri`, annulation par un coup avant le seuil) : on descend les marches, fondu, carton `LIGNE 12` puis `MONTMARTRE`, bruit de rame fait par le code, on sort de la gare. 5 s quand le paquet est là.
- **Le chargement commence à l'appui**, jamais à l'approche : la bouche est près de la rue Royale, on y passe sans vouloir partir. Le carton tient jusqu'à ce que la zone soit `ouverte`. Au-delà de 20 s ou après un échec : on remonte à la Concorde, message « Ligne interrompue, réessaie », nouvel essai possible.
- Règle du propriétaire « no black screen » : elle vise les portes que l'on franchit en marchant. Ici le carton est annoncé, animé et court. Le lui signaler dans le compte rendu.
- `cycle.ts` : pour cette porte, `approche` rend vrai seulement si le voyage est demandé. Une autre zone ouverte se ferme pendant le fondu, sauf si elle est `occupee`. Retour par le même bouton, `CONCORDE`, à la gare basse ; on ressort par la même bouche.
- Carte (`jeu/carte*.ts`) : nommer « Butte Montmartre » et retirer le repère gris `Montmartre` de `REPERES` quand le lieu est au catalogue. Ne rien y montrer du ski.
- Grille des marcheurs : à cette distance `buildGrid` compte environ 150 000 cases. Mesurer sa reconstruction ; au-delà de 4 ms, donner à la zone lointaine sa propre grille.

**Accepté si** : aller et retour dix fois sans fuite (aires, solides, maillages) ; coupure réseau pendant le voyage ; serveur en `ZONES_PROTO` 8 : bouton absent, aucune erreur.

## 5. Lot B : le quartier (T632 à T636)

Suivre `.claude/skills/ajouter-un-lieu/SKILL.md` à la lettre (nom `montmartre`, style `jardin`, constructeur `montmartre`), avec les écarts ci-dessous.

### 5.1 Cadre
Repères calculés avec la projection de `tools/map/zones.py`, depuis des latitudes et longitudes approchées (à 30 m près ; **à remplacer par OpenStreetMap**) :

| Point | x | y |
|---|---|---|
| Basilique, milieu | 423 | 2826 |
| Gare haute, rue du Cardinal-Dubois | 440 | 2699 |
| Gare basse, place Suzanne-Valadon | 497 | 2597 |
| Place Saint-Pierre | 586 | 2658 |

Le nord vrai pointe vers le cap 115,8° du jeu : prendre un `style.repere` aligné sur l'axe de la basilique. Cadre du dessin : environ 220 m de large sur 330 m, de la place Saint-Pierre au chevet.

**Où l'on marche** : place Saint-Pierre, square Louise-Michel (escaliers, allées, pelouses), rue Foyatier, rue du Cardinal-Dubois, parvis et escalier de la basilique. **Fermé** : intérieur de la basilique, rue Azaïs, place du Tertre, rue de Steinkerque (barrières de ville, amorces de façades). Le quartier du Tertre est un lieu suivant.

### 5.2 Relevé (T632)
- Altitude : **RGE ALTI de l'IGN, pas de 1 m** (Licence Ouverte 2.0). `CLAUDE.md` §3 admet CC BY et les données de la Ville sans demander, mais ne cite pas cette licence : poser la question dans la question groupée, défaut proposé « oui, crédit dans `README.md` seulement ». Le fichier brut n'entre pas dans Git.
- Contrôle du relief : le funiculaire monte de **36 m sur 108 m de voie** (pente 35 %). L'écart relevé entre les deux gares doit y tomber à 1,5 m près.
- Basilique : 85 × 35 m, dôme 83 m, travertin de Château-Landon. Campanile : les sources divergent (84 à 91 m), trancher et l'écrire.
- Droits : vérifier l'année de décès de chaque auteur visible. Statues équestres d'Hippolyte Lefèbvre (1927) : à confirmer. Gares et cabines du funiculaire (années 1990) : **dessin générique**, pas une copie. Aucune marque, aucune affiche.

### 5.3 Notables
| Rang | Édifice | Traits qui le font reconnaître |
|---|---|---|
| 1 | Sacré-Cœur | dôme central ovoïde et quatre petits dômes ; porche à trois arches et deux cavaliers de bronze verdi ; pierre blanche, presque crayeuse au soleil |
| 1 | Square Louise-Michel | escaliers en double volée, pelouses très pentues, balustrades et murs de soutènement |
| 1 | Panorama sur Paris | toits de zinc à perte de vue sous l'horizon, depuis le parvis |
| 2 | Funiculaire | deux cabines vitrées qui se croisent, voie inclinée |
| 2 | Rue Foyatier | longue volée de marches, rampes et réverbères en son milieu |
| 2 | Halle Saint-Pierre | halle de fer et de brique, au pied de la butte |
| 2 | Carrousel de la place Saint-Pierre | manège à étage, dessin original |

Le funiculaire roule (deux cabines, horloge commune). Monter dedans : T636 si le budget le permet, sinon backlog.

### 5.4 Le panorama
À 45 m au-dessus de son pied, la caméra voit sous l'horizon peint : il faut une nappe de toits (cartes ou relief bas, 2 000 triangles, un appel), brumeuse, qui rejoint `decalagePanorama` sans couture. Repères au loin d'après le vrai plan. **À juger avant tout détail** : c'est ce qu'on regarde le plus d'en haut.

### 5.5 Budgets (ceux d'une zone : 40 appels, 60 000 triangles, 24 Mo de textures, 0 programme)

| Poste | Triangles | Appels |
|---|---|---|
| Basilique (près et loin) | 16 000 | 6 |
| Sol en relief, marches, murs, balustrades | 11 000 | 6 |
| Façades autour | 8 000 | 5 |
| Arbres, haies, mobilier, vie | 8 000 | 8 |
| Funiculaire, halle, carrousel | 4 000 | 5 |
| Panorama | 2 000 | 1 |
| Neige et piste (cachées l'été) | 8 000 | 4 |
| **Total** | **57 000** | **35** |

Vue entière : 150 appels et 350 000 triangles. Premier paquet à 75 % au plus.

**Accepté si** : `npm run check -- --lieu montmartre` vert ; trois captures à la caméra du jeu (du pied de la butte, à mi-pente, du parvis vers Paris) où les traits du tableau se cochent ; montée complète à pied par chaque chemin, sans mur invisible ni corps enfoncé.

## 6. Lot C : l'easter egg (T637 à T641)

### 6.1 Trouver les skis, faire tomber la neige (T637)
- **Indice** : derrière la gare basse, une paire de skis et un bonnet contre le mur, un peu de neige fraîche dessous, en plein été. Rien sur la carte, aucun texte ; `README.md` n'en dit rien. Le dépôt est public : cette spec dévoile la surprise à qui la lit (choix du contributeur, 27 déc. : la poser quand même).
- À moins de 1,6 m, MONTER devient **PRENDRE LES SKIS**. Fondu de 3 s : flocons, le blanc gagne la pente, carton `HORS-PISTE`, sous-titre `INTERDIT, BIEN SÛR`.
- État `neigeButte`, propre à chaque téléphone comme Noël. Jour gris clair et neige qui tombe, **pas** l'heure bleue de Noël : un réglage de plus pour `eclairer`. La neige couvre pelouses, marches, corniches et dômes ; les marches se devinent.
- Attention : `GLACE_SOL` change le matériau `sol` en glace près de la place et en neige au loin. Vérifier que la butte est bien blanche.
- Fin : reposer les skis au même endroit, ou reprendre le métro. L'été revient à l'identique.
- En ligne : les autres restent en été et me voient passer ; aucun geste de policier n'est envoyé (`sendNpc` coupé dans cet état). Le funiculaire est arrêté, « Interrompu : neige ».

### 6.2 Semer la police (T638, T639)
Le joueur part du bas et doit atteindre le portillon de départ, sous le parvis. Trois chemins : escaliers du centre (court, surveillé), rue Foyatier (étroite, sans abri), allées de l'est (longues, pleines de haies).

**Les policiers** : cinq (départ), corps empruntés aux promeneurs comme `engager` le fait pour les courses, rendus à leur place ensuite. Tenue sombre générique, casquette ou bonnet, mot `POLICE` au dos ; aucun insigne réel, **aucune arme** (`CLAUDE.md` §3). Ils glissent un peu sur la neige, en comédie.

| État | Règle (départ) |
|---|---|
| Ronde | va-et-vient sur une terrasse, 1,5 m/s, pauses où il regarde ailleurs |
| Soupçon | me voit à moins de 18 m, dans un cône de 100°, sans obstacle (`sightBlocked`), ou m'entend courir à moins de 8 m : `?` au-dessus de la tête, 0,8 s |
| Poursuite | `!`, coup de sifflet, 7 m/s ; les collègues à moins de 25 m viennent aussi |
| Plaquage | à moins de 1,8 m : il se ramasse 0,35 s (**le signal pour esquiver**), puis plonge. Un seul à la fois |
| Raté | il s'étale 1,5 s dans la neige |
| Abandon | plus vu pendant 6 s, ou à plus de 30 m ; il retourne à sa ronde |

**Le joueur** : skis sur l'épaule, course à 6,2 m/s, sprint plafonné à 7,8. Bouton **ESQUIVER** (à la place de PIED) : pas de côté de 2 m en 0,35 s du côté du stick, intouchable pendant ce temps, repos de 1,5 s. Se cacher marche : une haie ou un mur coupe la vue. POING, PIED et PLAQUER restent possibles sur un policier (mêmes règles pour tous) : il tombe, se relève, et tous les autres accourent.

**Pris** :
1. Plaquage existant (`npcDuo`), sans étranglement. Sans place pour aller au sol (`duoAnchor` nul), il me saisit debout.
2. Au lieu d'être relâché, je suis **menotté** : mains dans le dos, clic, on me relève. Nouvelle pose `personnages/menottes.ts` (deux os par bras, `deux-os.ts`) et deux petits anneaux dans l'équipement, créés avec la neige et non au premier usage. 2,5 s.
3. Carton : une amende absurde tirée d'une liste (`SKI HORS-PISTE EN AGGLOMÉRATION : 11 €`, `DÉFAUT DE FORFAIT`…). Aucun argent réel ni perdu.
4. Fondu de 0,6 s : je suis au pied de la butte, libre, skis sur l'épaule. **De la saisie à la reprise en main : 8 s au plus.** Un appui saute le carton.

Personne n'est blessé, personne n'insulte, le ton est celui d'un film muet. Après trois arrestations de suite, ils ne sont plus que trois.

Code : la décision va dans `shared/comportements/police.ts` (pure, déterministe, tirages en argument), et non dans `BUTS`, dont l'ordre est tenu par un test doré. Les menottes ne sont pas « réservées » au joueur : la règle prend n'importe quel corps en entrée.

### 6.3 La piste (T640)
- Du bas de l'escalier du parvis à la place Saint-Pierre, environ 160 m (à relever), large de 12 m. Trois champs de bosses et deux sauts : le premier **franchit la rue du Cardinal-Dubois**, le second la terrasse du milieu.
- Bosses en quinconce, pas de 3,5 m (celui des vraies pistes), creux de 0,45 m (départ), fonction pure `hauteurBosses(x, y)` ajoutée au relief de la zone. Maillage de 0,7 m au plus fin : ce qu'on voit est ce que lit `groundAt`.
- Bords : filets orange et bottes de paille, solides, qui ramènent en piste. Aucun spectateur sur la piste.

### 6.4 Skier (T640)
Une partie dure 20 à 30 s et se joue à deux pouces, en paysage.

- **CHAUSSER** au portillon (1,2 s, on peut encore y être plaqué), puis **S'ÉLANCER**. Les policiers s'arrêtent là : ils regardent partir, l'un d'eux applaudit.
- Stick à gauche ou à droite : on carre. **Tourner freine** ; tout droit, on accélère. Vitesse visée 7 à 11 m/s.
- Bouton **ABSORBER** (place et taille de POUSSER), au sommet de chaque bosse : à ±0,12 s, parfait, les jambes plient et l'élan reste ; à ±0,25 s, correct ; sinon le skieur est secoué.
- Déséquilibre de 0 à 1 : monte à chaque secousse, redescend avec les virages propres. À 1, chute : roulade, relevé, on repart sur place, le chrono tourne.
- Sauts : tenir ABSORBER à l'appel et relâcher au bord (détente). En l'air, une direction du stick donne une figure : écart, croix, demi-tour des skis, saut périlleux arrière. Une figure non finie à la réception : chute.
- `shared/bosses.ts` : `Descente`, `stepDescente(d, entree, dt)`, `noter(d)`. Sans rendu, sans hasard.

### 6.5 Vue Sacré-Cœur (T641)
En descendant, la basilique est **dans le dos** : la caméra normale montre Paris. Le Sacré-Cœur est donc servi ainsi :
1. toute la montée se fait face à lui ;
2. au départ, 1,5 s de caméra basse devant le skieur, dômes au-dessus de lui ;
3. bouton **VUE** pendant la descente : caméra devant, qui recule et regarde vers le haut. Le stick reste relatif à l'écran : pousser à droite va à droite de l'image, essayé dans les deux vues ;
4. **ralenti de l'arrivée** : le dernier saut rejoué d'un point fixe au bas de la piste, skieur au premier tiers, basilique entière au fond. Entrées enregistrées et rejouées par la simulation, 5 s, un appui le saute. C'est l'image du post : elle décide du succès du lot.

### 6.6 Note et records (T641)
- Sur 100 : **virages 60, sauts 20, vitesse 20** (le barème des vraies épreuves). Trois notes puis le total ; ton record à côté. Boutons **REJOUER** (retour au portillon, sans police) et **QUITTER**.
- Gardé sur le téléphone (`obelisque.bosses.1`), relu avec la même méfiance que `lireRecords`.
- Record absolu au **chrono** : une épreuve `bosses` de plus dans `PLANCHERS` et `tableau()`. Plancher fixé à 85 % du meilleur temps d'un robot parfait. Un serveur ancien l'ignore.

## 7. Découpage

Numéros libres au 27 déc. sur toutes les branches : après T629 et B928. **À revérifier** avec la commande de `CLAUDE.md` §9 avant de les poser.

| Tâche | Contenu | Agent | Après |
|---|---|---|---|
| T630 | Relief par zone, contrôle de lieu adapté | builder | |
| T631 | Métro, serveur (`LOIN`, `ZONES_PROTO`) | builder-gameplay | T630 |
| T632 | Relevé, dossier, brouillon en relief, question groupée | builder (`sonnet`) | T630 |
| T633 | Volumes, lumière, sol, panorama | builder-visual | T632 |
| T634 | Façades et commerces | builder-visual | T633 |
| T635 | Basilique, puis funiculaire, halle, carrousel | builder-visual | T633 |
| T636 | Arbres, vie, funiculaire en marche | builder-visual | T635 |
| T637 | Skis cachés, neige de la butte | builder-visual | T636 |
| T638 | Police : décision, ronde, poursuite, esquive | builder-gameplay | T637 |
| T639 | Plaquage, menottes, retour en bas | builder-gameplay | T638 |
| T640 | Piste, bosses, sauts, ski | builder-gameplay | T637 |
| T641 | Caméras, ralenti, note, records, sons | builder-gameplay | T640 |

**Trois PR** : A (T630, T631 ; lieu factice en `horsJeu`), B (T632 à T636, branche `lieu-montmartre`), C (T637 à T641). Relecture unique de B avant fusion ; C relu après, comme le veut `CLAUDE.md` §7. T638-T639 et T640-T641 peuvent avancer en parallèle.

**Faire de la place d'abord** : trois fichiers sont à ras de la limite de `docs.mjs` (`CLAUDE.md` 29 990 octets sur 30 000, `PLAN.md` 49 928 sur 50 000, `zones.md` 15 976 sur 16 000). Archiver ou condenser avant d'y poser les tâches, la règle des menottes et celle du relief ; le détail va dans `docs/lieux/moteur.md` et `jeu.md`.

Chaque nouveau fichier `.ts` est nommé dans la section « Files » de son domaine, dans le même commit, sinon `docs.mjs` échoue.

## 8. Essais (vitest, sans navigateur)

- `relief-zone.test.ts` : §3 ; montée et descente continues, aucun saut de plus de 5 cm par pas hors marche.
- `metro.test.ts` : séquence, échec du paquet, coup reçu avant et après le seuil, serveur ancien, dix allers-retours.
- `police.test.ts` : vu et pas vu derrière une haie ; l'esquive au bon moment sauve, trop tôt ou trop tard non ; jamais deux plaquages à la fois ; jamais plaqué une fois élancé ; reprise en main en 8 s au plus ; corps rendus à leur place.
- `police-robot.test.ts`, 200 parties : un robot qui court tout droit par le centre est pris au moins 7 fois sur 10 ; un robot qui se cache et esquive passe au moins 7 fois sur 10.
- `bosses.test.ts` : même entrée, même descente ; robot parfait à plus de 90 sur 100 sans chute ; sans toucher à rien, on tombe ou on finit sous 30 ; on ne reste jamais coincé.
- Retour à l'été : mêmes matériaux, solides, lumière et nombre de programmes qu'avant la neige.
- Aucune allocation par image pendant la poursuite et la descente (modèle : `alloc-noel.test.ts`).

Aucune suite de rendu sans l'accord du propriétaire. À lui proposer, une fois : temps d'image du parvis vers Paris, et de la descente sous la neige. **Sur son iPhone** : prise en main d'ABSORBER et d'ESQUIVER, vertige du ralenti, chaleur, sons.

## 9. Décisions prises par défaut

Le propriétaire peut les renverser d'un mot ; sans réponse, avancer.

1. Accès par le métro, et non par des rues à construire sur 2 km.
2. Été d'ordinaire ; la neige n'existe que par l'easter egg.
3. La police n'agit que pendant la montée, jamais pendant la descente.
4. Neige, police et ski sont propres à chaque téléphone ; seul le record est partagé.
5. Menottes : nouveauté de contenu, demandée par lui le 27 déc. L'écrire dans `CLAUDE.md` §3, à côté des deux exceptions existantes, avec ses bornes : comique, 2,5 s, sans arme ni blessure.
6. Mise en ligne : le lieu reste fermé tant que le serveur n'est pas redéployé à la main. Le demander à la fin de la PR B.

**Hors du premier jet** : place du Tertre, intérieur et montée au dôme, course à plusieurs, remontée en funiculaire sous la neige, police ailleurs dans Paris, version de nuit.

## Sources

- Funiculaire : https://en.wikipedia.org/wiki/Montmartre_Funicular
- Basilique : https://en.wikipedia.org/wiki/Sacr%C3%A9-C%C5%93ur,_Paris
- Square Louise-Michel : https://www.paris.fr/lieux/square-louise-michel-1762
- Altitudes : https://www.data.gouv.fr/datasets/rge-alti
- Bosses (barème, pas) : https://en.wikipedia.org/wiki/Mogul_skiing
- Neige de janvier 2026 : https://swedenherald.com/article/snow-in-paris-skiers-take-over-montmartre et https://athens-times.com/montmartre-transformed-into-ski-slope-after-heavy-snowfall-in-paris/
