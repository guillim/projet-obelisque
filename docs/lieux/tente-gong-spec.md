# Concorde Playa : la grande tente et le bain de gong (spécification)

Pour l'orchestrateur Claude Code du dépôt. Écrite le 28 déc. 2026, code lu sur `main` à `52df4b5`. À poser dans `docs/lieux/tente-gong-spec.md` ; à supprimer une fois livrée (les règles vont dans `docs/domaines/`).

**Statut des chiffres.** « Mesuré » : calculé avec le code du dépôt, relevé sur la photo ou sur le son d'essai. « Départ » : réglage à essayer. Rien n'a été vu dans le jeu ni sur un iPhone.

## 1. Ce que veut le demandeur

> « For PLAYA MODE: a huge tent you can enter, and you have a Gong Bath experience. There is a small cinematography when you enter the tent with this picture that you animate, and a smooth gong bath music in the background. »

En une partie :

1. La nuit du festival (`monde === 'nuit'`), une immense tente de toile brille de l'intérieur, au sud de la place.
2. Devant l'entrée, MONTER devient **ENTRER**. On soulève la toile, on entre ; la techno s'étouffe.
3. **La photo apparaît**, fixe, dans un cadre blanc. Un coup de gong : le cadre s'ouvre et elle prend vie.
4. La caméra glisse le long du gong, puis on s'allonge sur un matelas.
5. Le bain de gong dure autant qu'on veut. **SORTIR** : on ressort, le festival revient peu à peu.

## 2. La photo : une décision avant de commencer

La photo montre quatre personnes réelles, dont une de profil, bien reconnaissable, et la marque du second gong. Or le dépôt est public pour toujours, et `CLAUDE.md` §3 interdit les personnes réelles hors de `docs/personnes-autorisees.md`, **même évoquées par leur tenue**.

**Par défaut (A) : la photo est rejouée en 3D par le jeu.** Même cadrage, mêmes places, même lumière, avec des personnages originaux. « La photo qui s'anime » est alors une vraie scène, figée puis relâchée, et la caméra peut y entrer.

- La photo n'entre **ni dans le dépôt, ni dans la page, ni dans une capture de PR**. On la donne à l'agent dans la conversation, comme référence de cadrage.
- Le joueur de gong ne ressemble pas à l'homme de la photo : autre visage, autre coiffure, **autre tenue** (chemise de lin terre cuite, short écru uni, chaussettes gris-bleu).
- Gongs sans marque ni texte.

**Variante (B) : la vraie photo**, découpée en plans qui glissent. Il faut d'abord l'accord des quatre personnes, puis une ligne écrite par Guillim lui-même dans `personnes-autorisees.md`, visage compris. La marque est effacée, et l'image pèse moins de 200 Ko (`docs.mjs`). Sans ces accords, ne pas commencer B. Les parties 3, 4, 7 et 8 restent valables dans les deux cas.

## 3. La tente dehors

| | Valeur | Statut |
|---|---|---|
| Centre | (12 ; −93) | mesuré : 16 m libres autour |
| Rayon, hauteur | 10 m ; 5,2 m au mât, 2,1 m au bord | départ |
| Entrée | cap 0,9 rad, vers la pieuvre et la cabine du DJ | départ |
| Voie de voitures la plus proche | 19,8 m du centre | mesuré |
| Pièce la plus proche | (0 ; −98), à 13 m du centre | mesuré |
| Cabine du passage | à 66 m | mesuré |

- **Forme** : tente ronde à arceaux, toile crème, 12 arceaux sombres cousus de guirlandes, hublots ovales, auvent d'entrée relevé en rideau. Dessin original, aucun modèle du commerce.
- **La nuit** : la toile luit d'un ambre doux, plus fort en bas. Deux lanternes et une rangée de chaussures devant l'entrée. Aucun panneau, aucun repère : on la trouve.
- **Maillages** : la toile dans `festival-corps`, les lueurs dans `festival-lumieres` (`construireFestival`, avec un `yield` par morceau). 1 800 triangles au plus, **aucun appel, texture ni programme de plus**. La vue de nuit la plus lourde dépasse déjà les limites (367 000 triangles, 148 appels, `performance.md`).
- **Solide** : un cercle de 10 m, étiquette `tente`, posé et retiré avec la nuit dans `STATICS` et `SOLIDS`, comme `poserFestival`.
- **Ne pas l'ajouter à `PIECES_FESTIVAL`** : `shared/ambiance.ts` réserve ces places même de jour, et la foule de jour changerait. À la place, `ecarterFoule` reçoit `surPiste(x, y) || sousTente(x, y)`.
- À l'arrivée de la nuit, promeneurs, voitures et joueur qui s'y trouvent sont sortis par le bord (modèle : `quandLeCubeArrive`, `jeu/cube.ts`).

## 4. Entrer, et la séquence

Calquée sur `shared/passage.ts` et `jeu/passage.ts` : table d'étapes pure, `setVerrou`, `setAbri`, `ajouterUsageMonter`. À pied seulement, à moins de 1,6 m de l'entrée, mêmes refus que `stepPassage`.

| Étape | Durée (s) | Image | Son |
|---|---|---|---|
| `approche` | 0,6 | le joueur se place face à l'entrée | techno |
| `ouvre` | 0,9 | la toile s'écarte, la lumière dorée tombe sur lui | froissement de toile (`flap`) |
| `entre` | 1,1 | il entre ; **seuil franchi : `setAbri(true)`** | la techno passe sous un filtre à 180 Hz et baisse |
| `noir` | 0,8 | fondu au noir ; bascule vers l'intérieur | silence, puis bourdon |
| `photo` | 2,6 | **l'image fixe**, cadre blanc, tons un peu passés | bourdon seul |
| `eveil` | 2,4 | coup de gong ; le cadre s'ouvre, tout se met à bouger | premier coup |
| `frappe` | 4,0 | la caméra avance vers le gong ; le reflet ondule | carillon |
| `glisse` | 5,0 | elle passe derrière le gong, découvre les dormeurs et le plafond | second gong |
| `couche` | 2,2 | elle descend sur le matelas libre | |
| **Total** | **19,6** | puis le bain, sans limite | |

- Coup ou chute avant `entre` : annulé, comme pour la cabine.
- À partir de `photo`, un appui n'importe où saute à `couche`, en fondu de 0,4 s.
- **Le cadre blanc** est du HTML par-dessus le jeu (bordure de 5 % de la hauteur, 9 % en bas), pas une passe plein écran. Il s'ouvre en 0,9 s : la bordure grandit au-delà de l'écran.
- **L'image fixe** est la scène 3D avec son horloge arrêtée. À `eveil`, l'horloge passe de 0 à 1 en 0,8 s : aucun raccord à cacher.
- `prefers-reduced-motion` : pas de déplacement de caméra, trois plans fixes en fondu.
- Le mode voiture, la carte, les émoticônes et la téléportation restent fermés : lire `enTente()` partout où `enPassage()` est lu.

**Sortie** : bouton **SORTIR** (celui de MONTER). Fondu de 0,6 s, le joueur est devant l'entrée, dos à la tente, `meBody.safe` à 3 s. La techno revient en 8 s.

## 5. Le plan-photo, au pixel près

Repère du tableau : **a** vers la droite de l'image, **b** en profondeur depuis la caméra, **z** hauteur, en mètres. Positions relevées sur la photo (2038 × 1114), en supposant un gong de 0,90 m.

**Caméra** : z = 0,62, horizontale, champ vertical 36°, placée à 3 m du centre de la tente, la paroi du fond à 7 m. À l'écran d'un iPhone (2,16 de large pour 1), on garde toute la largeur de la photo et la hauteur de 85 à 1028 px.

| Élément | a | b | z | Dans l'image |
|---|---|---|---|---|
| Grand gong, centre (Ø 0,90) | 0,68 | 1,8 | 0,62 | tiers droit, tourné de trois quarts |
| Cadre rond du gong, tubes noirs, pied en arc | 0,72 | 1,85 | 0 à 1,25 | entoure le gong |
| Carillon : 36 tubes sous une barre de bois | 0,40 | 1,8 | 1,22 | en haut, à gauche du gong |
| Joueur assis sur un coussin bleu canard | −0,15 | 1,8 | tête à 1,03 | milieu, profil vers la droite |
| Mailloche, boule noire de 6 cm | 0,44 | 1,8 | 0,68 | entre la main et le gong |
| Second gong (Ø 0,90), plus sombre | 1,43 | 2,5 | 0,57 | bord droit, en partie caché |
| Mât d'aluminium et guirlande | 0,92 | 1,6 | toute la hauteur | devant le second gong |
| Second joueur : **avant-bras seulement** | 1,6 | 2,3 | 1,0 | entre par la droite |
| Trois dormeurs, têtes à gauche | −1,8 ; −1,2 ; −1,0 | 4,6 ; 5,2 ; 5,8 | 0,35 | fond gauche ; le deuxième a un bandeau sur les yeux |
| Matelas vide | −1,5 | 2,3 | 0,25 | premier plan gauche : **le nôtre** |
| Hublot clair (0,55 × 0,90) | −1,65 | 7 | 0,84 | derrière les dormeurs |
| Coffre noir, bols, clochettes | 0,9 à 1,3 | 1,6 | 0 à 0,2 | bas droit |

Au sol : tapis clairs à losanges sombres, un tapis violet au premier plan. Sur les arceaux : guirlandes à petites lampes violettes, pommes de pin pendues.

**Couleurs mesurées** (sRVB, à tenir à l'écran à ±8 % après la courbe de tons) :

| Toile haute | Paroi | Pli à l'ombre | Hublot | Matelas | Gong, cœur | Gong, anneau | Gong, bas | Second gong | Tapis | Violet |
|---|---|---|---|---|---|---|---|---|---|---|
| `#e4cc94` | `#f1d699` | `#c29546` | `#f8f3f6` | `#cca564` | `#ccb5a6` | `#c49651` | `#4f351b` | `#3a280c` | `#b49057` | `#735242` |

Dehors il fait nuit, dedans c'est toujours une fin d'après-midi dorée. C'est voulu : c'est la lumière de la photo.

### Ce qui bouge

| Élément | Mouvement (départ) |
|---|---|
| Bras du joueur | élan 0,7 s, contact, retour 1,2 s ; le contact tombe **exactement** sur le coup du son |
| Gong | balancement ±1,5°, amorti en 6 s ; des anneaux clairs partent du cœur vers le bord en 0,9 s |
| Reflet du gong | dérive lente, plus vive après un coup |
| Dormeurs | respiration de 5,5 s, déphasée, poitrine ±1 cm ; un orteil bouge à la fin |
| Toile | gonfle de 3 cm en 7 s ; la lumière varie de ±4 % avec elle |
| Carillon | les tubes se balancent l'un après l'autre à chaque passage du son |
| Guirlandes, poussière | lampes qui respirent ; 40 grains dorés dans la lumière du hublot |

## 6. L'intérieur : construction et coût

- **Un décor à part** au même endroit que la tente (`decor/tente.ts`, groupe `tente-dedans`), invisible hors de la séquence. On n'y marche pas dans ce premier jet : la séquence conduit le joueur.
- Construit par tranches de 4 ms à partir de `approche` (modèle `preparerNuit`), gardé ensuite. Si ce n'est pas prêt à la fin de `noir`, le noir tient ; au-delà de 6 s, on ressort proprement.
- Une fois dedans, tout le reste de la scène est caché (liste des objets visibles notée, puis rendue **à l'identique**). Budget propre : 60 000 triangles, 40 appels, 2 textures de 512, corps compris.
- **Matières sans éclairage**, lumière cuite dans les couleurs des sommets, `fog: false`, `userData.devant = false`. Reprendre des programmes déjà présents la nuit ; aucun de plus.
- Gong : disque de 24 anneaux × 48 parts ; les anneaux clairs sont des couleurs de sommets réécrites sur place.
- **Piège d'`eclairer`** (`decor/nuit.ts`) : tout réglage qui n'est pas `NUIT` y est traité comme **Noël** (sol, vernis, fenêtres, renvois). Ne pas lui passer un réglage « tente ». Seuls les corps reçoivent la lumière : écrire `lumiereTente(on)`, qui règle l'exposition, la lune (chaude, venant du hublot) et l'ambiance de `gens-nuit.ts`, puis rejouer `eclairer(…, NUIT)` à la sortie.
- **Les corps** : cinq promeneurs empruntés comme dans `jeu/stade.ts` (`engager`, `tenir`, `liberer`), tenus à chaque pas et rendus à leur place. Les autres promeneurs, la foule et les joueurs distants ne sont pas dessinés.
- **Poses** : `personnages/gong.ts`, une ligne dans `registre.ts`. Assis au sol, un genou levé, le bras à la mailloche en deux os (`deux-os.ts`). Dormeurs : corps couché existant, mains sur le ventre.
- **Pendant le bain** : caméra à 0,55 m au-dessus du matelas, tournée vers les gongs, nos pieds en bas de l'image. Le pouce droit tourne la vue (±70° et jusqu'au plafond), avec retour lent. Après 8 s sans toucher, SORTIR passe à 35 % d'opacité, sans disparaître.
- En ligne : la tente est propre à chaque téléphone, comme toute la nuit. Rien n'est envoyé ; les autres me voient immobile à cet endroit.

## 7. Le son

Fait par le code (`client/src/gong.ts`), sans fichier ni air existant. **Modèle : `techno.ts`** : voix tenues, aucun nœud par coup, `sonCommun()`, `coupures`, tout arrêté et débranché à la sortie. Écrire la partition en pur dans `shared/gong.ts` : image et son lisent la même table.

La recette a été synthétisée hors du jeu (`apercu-bain-de-gong.mp3`, 96 s). Un premier essai plus grave ne mettait que 22 % de l'énergie au-dessus de 200 Hz, presque muet sur un téléphone. Celui-ci en met **50 %**, sans clic.

**Deux gongs**, fondamentales 130,8 Hz (à gauche, −0,3) et 98 Hz (à droite, +0,35). Huit partiels chacun :

| Partiel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Rapport | 1 | 1,483 | 1,932 | 2,546 | 3,011 | 3,728 | 4,614 | 5,873 |
| Niveau | 0,13 | 0,20 | 0,27 | 0,25 | 0,19 | 0,13 | 0,08 | 0,045 |
| Montée (s) | 0,05 | 0,10 | 0,18 | 0,30 | 0,45 | 0,65 | 0,85 | 1,05 |
| Déclin (s) | 7,5 | 6,5 | 5,6 | 4,6 | 3,8 | 3,0 | 2,3 | 1,7 |

- Les aigus arrivent **après** le coup : c'est ce qui fait un gong et non une cloche.
- Chaque partiel a deux sinus : le second à +(0,35 + 0,13 × rapport) Hz, à 50 %. Le battement donne l'ondulation.
- Un coup de force `f` à l'instant `at` : `setTargetAtTime(niveau × f^(1 + 0,25 × (rapport − 1)), at, montée / 2,5)`, puis `setTargetAtTime(0, at + 1,6 × montée, déclin)`. On repart de la valeur en cours : jamais de clic.
- **Bourdon** : 196 et 196,3 Hz, 293,7 et 294,1 Hz (à 0,8), 98 Hz (à 0,4) ; niveau 0,035, entrée en 8 s.
- **Carillon** : 18 notes, de 4 200 Hz vers le grave, 0,085 s d'écart, déclin 0,7 s, niveau 0,018, de gauche à droite. Quatre voix tenues, prises à tour de rôle.

**Partition**, cycle de 96 s, sans tempo :

| Instant (s) | 0 | 9 | 18 | 26 | 33 | 39 | 44 | 56 | 67 | 79 |
|---|---|---|---|---|---|---|---|---|---|---|
| Gong | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 |
| Force | 0,55 | 0,60 | 0,70 | 0,65 | 0,80 | 0,85 | **1** | 0,70 | 0,60 | 0,50 |

Carillon à 4,5 s, 51 s et 86 s. L'instant 0 est le début d'`eveil`.

- Volume final : départ 0,45. La musique ne dépasse jamais la techno entendue à 15 m. Couper la techno et le concert pendant le bain.
- Moteurs, fontaines, éléphants et feu d'artifice se taisent dedans.
- Page en veille ou son coupé : tout s'arrête. Au retour, on reprend la partition sans rattraper les coups manqués.

## 8. Découpage

Numéros libres au 28 déc. sur toutes les branches : après T726 et B1032. **À revérifier** avec la commande de `CLAUDE.md` §9.

| Tâche | Contenu | Agent | Après |
|---|---|---|---|
| T727 | `shared/tente.ts` : place, solide, étapes, foule écartée ; tente vue de dehors | builder-visual | |
| T728 | `shared/gong.ts`, `client/src/gong.ts` : partition et son | builder-gameplay | |
| T729 | Intérieur, lumière, corps, poses ; **image fixe jugée face à la photo avant toute animation** | builder-visual | T727 |
| T730 | Séquence, caméra, bain, sortie | builder-gameplay | T728, T729 |

Une seule PR. Lire en entier avant d'écrire : `jeu.md`, `decor.md`, `lumiere.md`, `performance.md`, `personnages.md`.

**Place dans les documents** : `CLAUDE.md` est à 29 998 octets sur 30 000 et `PLAN.md` à 49 822 sur 50 000 (mesuré). Condenser avant d'y ajouter les lignes. Chaque nouveau fichier est nommé dans la section « Files » de son domaine, dans le même commit.

## 9. Essais (vitest, sans navigateur)

- `tente.test.ts` : la tente ne touche ni solide, ni voie, ni départ de joueur, ni pièce, ni piste des éléphants, ni boucle des vélos, ni chemin des allumeurs ; **la foule de jour est identique avec et sans elle** ; étapes dans l'ordre ; coup reçu avant et après le seuil ; appui qui saute ; dix entrées et sorties sans rien laisser.
- `gong.test.ts` : même temps, mêmes coups ; le contact de la mailloche tombe à moins d'un pas du coup sonore ; aucun nœud créé après le départ ; tout débranché à la sortie ; au moins 45 % de l'énergie au-dessus de 200 Hz (modèle : `techno.test.ts`).
- `alloc-tente.test.ts` : aucune allocation par image pendant le bain (modèle : `alloc-nuit.test.ts`).
- Retour dehors : objets visibles, lumières, exposition et nombre de programmes identiques à avant.

**Accepté si** : une capture de l'étape `photo` posée à côté de la photo montre chaque ligne du tableau §5 à sa place, à 4 % de la largeur près. L'agent regarde les deux, et ne met pas la photo dans le dépôt.

Aucune suite de rendu sans l'accord du propriétaire (`CLAUDE.md` §7). À lui proposer une fois : `nuit`, `passage` et le temps d'image devant la tente. **Sur iPhone** : le son au haut-parleur et au casque, la douceur du travelling, la lisibilité de SORTIR.

## 10. Décisions prises par défaut

Un mot suffit pour les renverser ; sans réponse, avancer.

1. Photo rejouée en 3D avec des personnages originaux (§2).
2. La tente n'existe que la nuit du festival, sans repère ni indice.
3. Lumière dorée dedans, nuit dehors.
4. On est conduit jusqu'au matelas ; on ne se promène pas dans la tente.
5. Le bain n'a pas de fin : c'est le joueur qui sort.

**Hors du premier jet** : frapper le gong soi-même, bain à plusieurs, marche libre dans la tente, version de jour.
