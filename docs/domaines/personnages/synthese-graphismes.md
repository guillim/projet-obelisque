# Synthèse : améliorer les graphismes des personnages

**À lire seulement si ta tâche est de rendre les gens plus beaux** : visage, peau, cheveux, barbe, vêtements, passants de loin. Inutile pour une pose, un geste ou une panne.

Ce fichier raconte le chantier T1230 à T1234 (fin décembre 2026, 1er janvier 2027) : choix, essais, mesures, ce qui reste. **Il ne donne pas les règles** : elles sont dans `tete.md` (têtes sculptées), `foule.md` (corps de foule et silhouettes) et `heros.md` (tenue et coiffe du joueur), et elles l'emportent sur lui. Les chiffres datent de ce moment : remesure avant de t'en servir. Détails : sections T1230 à T1234 de `PROGRESS.md` ; fabrication : `tools/humans/tete/LISEZMOI.md`.

## 1. Où on en est

| Distance | Ce qu'on voit | Tâche (PR) |
|---|---|---|
| Joueur homme | tête sculptée, pores, paupières et regard réels, mèches, barbe | T1230 (466) |
| Passants proches et joueuse | huit têtes de même topologie, cheveux et barbes refaits en mèches | T1231 (479), T1233 (493), T1234 (496) |
| Toutes les têtes sculptées | six humeurs et un visage jamais immobile | T1357 |
| Passants lointains | corps de foule, public et silhouettes reprennent cheveux, peau et couleurs de la tête proche | T1232 (506) |

Le propriétaire a jugé le résultat à l'œil, sur images puis sur une copie jouable : « C'est parfait ». **Aucune fluidité n'a été mesurée sur un iPhone** : tous les coûts ci-dessous viennent d'un ordinateur.

## 2. Les choix, et pourquoi

- **Changer la forme de base, pas la maquiller.** Première maquette : l'ancienne tête, avec paupières, regard et expressions pliés à la main. Refusée (« the face must be way better designed »). La forme limitait tout le reste ; la nouvelle forme et les ombres ont compté le plus. La barbe aide aussi : détail fin, mâchoire et cou cachés.
- **Partir d'ICT-FaceKit** (MIT, crédit à conserver), mélange inventé, aucune personne réelle. Une tête faite de zéro a été étudiée et écartée : les formes d'ICT viennent de relevés, donc paupières, lèvres et joues bougent juste ; et plus de la moitié du poids était dans les cheveux, que refaire la tête n'allégeait pas.
- **Alléger jusqu'à ce que la perte se voie**, puis remonter d'un cran (§4). Le propriétaire n'a vu aucune différence entre la maquette lourde (1,33 M triangles) et l'allégée (477 000).
- **Une seule forme et les mêmes programmes pour tous les passants.** Répéter la méthode du héros pour chacun coûtait trop cher en appels de dessin. Chaque visage est un écart à la forme commune.
- **Garder le visage d'origine de chaque corps.** La topologie du héros est plaquée dessus, la couleur vient de son atlas.
- **Cheveux : une nappe et des mèches mesurées sur la coiffure d'origine**, pas une coiffure inventée. Chacun reste reconnaissable.
- **Le détail des mèches est calculé par le programme d'affichage** (`MECHE`, un octet `grain` par sommet), pas lu dans une image.
- **Le lointain est déduit du proche** : même enveloppe de cheveux, couleurs ajustées sur la tête sculptée, pour que le relais ne saute pas aux yeux.
- **Plafonds relevés avec l'accord du propriétaire** : 127 programmes (124 avant) et 4 300 000 caractères de programmes (4 100 000 avant). Il a dit pouvoir étendre des limites sur ce sujet **si on le lui demande** : chaque hausse exige un nouveau oui.

## 3. Essais écartés (ne pas refaire à l'identique)

| Essai | Ce qui n'allait pas |
|---|---|
| Ancienne tête avec expressions ajoutées | la forme de base reste mauvaise |
| Visages de passants entièrement inventés | orange, air de poupée, moins bien que les originaux |
| Mèches peintes dans une image de 512 px compressée par blocs de 8 × 8 | trop grossier : une mèche n'y tient pas, rayures et boucles plates |
| Nappe à bord plein | effet casque ou bonnet |
| Nappe effilée partout | effet peigne, calvitie en étoile |
| Niveau 1 des passants à 1 120 triangles | bouche cassée ; 2 067 gardés en T1231 |
| 1 100 mèches, niveau 1 à 2 331 triangles, jusqu'à 6,4 m | +6,4 % sur `t83-marcheurs`, au-delà de la limite |
| Devant des cheveux absent sur les silhouettes | gens chauves à 50-56 m |
| Fermer la bouche de la colère en rapprochant les bords intérieurs des lèvres (T1357) | ces bords se recouvrent déjà au repos : la bouche s'ouvrait davantage. Serrer plus (`mouthPress`), retrousser moins le nez |
| Immobiliser le visage près de toute la maille du crâne (T1357) | elle passe aussi derrière les paupières et les lèvres : clignement et sourire écrasés ; seule la couture du front compte |
| Alléger les dents du maillage de base (T1357) | éclats gris anguleux dès que la bouche s'ouvre : les construire, en deux arcades |
| Repeindre une paupière fermée trop brune (T1357) | c'était sa normale, tournée vers le sol : elle doit suivre le globe |
| Un seul bruit pour faire vivre un visage (T1357) | il a des plats de plus de 2 s : il en faut deux, de rythmes sans rapport |
| Flou de film, halo | passe plein écran, interdite |

## 4. Ce que ça coûte

**Étude de légèreté du héros (T1230)**, triangles de l'image entière :

| Palier | Mèches cheveux / barbe / sourcils | Points par mèche | De près | Caméra de jeu | Mémoire graphique |
|---|---|---|---|---|---|
| 1 | 2400 / 1500 / 260 | 6 | 46 517 | 13 889 | 1 048 608 o |
| 2 | 1800 / 1000 / 160 | 5 | 33 266 | 11 688 | 759 584 o |
| **3, livré** | 1300 / 700 / 120 | 5 | 27 298 | 11 016 | 470 560 o |
| 4 | 700 / 300 / 60 | 4 | 17 767 | 9 476 | 262 176 o |

Au palier 4, la perte se voit de près : mèches en segments droits, frange en marches, bord des cheveux net. **À la caméra de jeu, les quatre se ressemblent.**

**Têtes livrées**, triangles par niveau : héros 5 170 / 2 703 / 759 ; passants 4 759 / 1 982 / 565, 900 mèches, éteintes vers 4,5 m.

**Temps par image**, pour une limite de +5 % par vue :

| Étape | Comparée à | Pire vue | Autres vues |
|---|---|---|---|
| Héros, T1230 | jeu sans cette tête | `visage` +4,0 % | `t1161-dos` +1,6, `t1161-six` +1,0 |
| Passants proches, T1231 + T1233 | jeu d'avant T1231 | `t1161-pres` +1,6 % | `t83-marcheurs` +1,4, `t1231-six` +1,0 |
| Lointain, T1232 | jeu sans T1232 | +3,1 % | vue d'hiver non mesurée |
| Expressions et visage vivant, T1357 | jeu sans T1357 | `visage` +1,4 % (30 paires ; +3,5 sur 20) | `t83-marcheurs` +1,0 (+0,8), `d-dense` +0,1 (+3,6) |

Les pourcentages de lignes différentes n'ont pas la même base : ne les additionne pas.

**Poids** à la fin de T1233 : têtes 1 977 359 octets dans un paquet d'environ 12,8 Mo ; mémoire graphique des personnages environ 9,1 Mo. Programmes : 127 sur 127, **aucune marge**. Caractères après T1232 : 4 251 228 sur 4 300 000 ; T1357 : 4 256 277 (+1 546). T1357 ajoute 32 768 octets aux deux fichiers de têtes (base64) ; les cartes des huit visages, de même poids, sont renvoyées une fois.

## 5. La méthode qui a marché

1. **Maquette hors du jeu d'abord**, montrée au propriétaire. C'est son œil qui décide.
2. **Planches avant/après, même pose et même lumière**, de près et à la caméra de jeu, avec le héros comme référence.
3. Regarder **de face, de profil, de dos**, entre 0,6 et 1 m, au soleil et à l'ombre. La plupart des défauts de cheveux n'apparaissaient que de dos ou à l'ombre.
4. **Une ou deux personnes d'abord**, les autres après son accord.
5. Descendre de palier en palier jusqu'à la perte visible.
6. Mesurer contre le jeu **sans** le chantier, pas seulement contre l'étape d'avant : sinon les petites hausses s'empilent sans être vues.
7. Relecture indépendante après coup : elle a trouvé les défauts corrigés par T1234.

## 6. Pièges

- **Mesure.** `client/test/ab.mjs` se lance avec `node --import ./test/avec-paquet.mjs`, sinon les têtes manquent. Seul sur la machine, sous `flock /tmp/obelisque-mesure.lock`. À 6 paires, on a vu jusqu'à 8 à 13 % de faux excès : 16 paires au moins, 30 pour trancher.
- **`regression` tire le joueur au hasard** : ne compare que des images du même joueur.
- **Couleur des cheveux** : la teinte de palette (`m.chev`) remplace celle du visage. Juge aussi une personne sans variation.
- **Barbes blanchies** par les liserés de soleil et de ciel : `BORD_POIL`. Le poids de `SANS_BARBE` doit rester à 0.
- **Colliers** trop fins pour l'image de la tête : on garde visible la poitrine du corps.
- **Cou orange ou violet à l'ombre** : l'ambiance chaude doit s'effacer le long du cou.
- **Boucles** : calculer les dérivées avant toute branche du programme.
- **Après tout changement d'une coiffure sculptée**, relancer `tools/humans/foule.py` puis `foule_tete.mjs`, puis réajuster `TEINTES` et `COQUE`, sinon le lointain ne ressemble plus au proche.
- **Chargement** : le corps attend sa tête 8 s au plus. Un fichier absent doit laisser un personnage complet, avec ses anciens cheveux.

## 7. Défauts connus qui restent

- **De loin** : cheveux plats au-delà de 32 m, sans mèches ni reflet ; têtes un peu carrées vers 50 m ; visages de h3 et h4 abîmés au niveau 2 ; fente sombre dans le bonnet clair de h3 entre 34 et 46 m ; hauts sombres trop clairs à l'ombre (B744).
- **De près** : pointes sur les côtés de h3 et f3 ; petites dents au bout du carré de f2 et liseré pâle à son cou ; h1 plus brun qu'à l'origine ; moins de relief que le héros ; arrière des têtes plus sombre en plein soleil.
- **Héros** : teinte mauve sous la frange, ombre du nez trop droite. Les rides ne se creusent pas avec les expressions : elles ne sont que de la forme.
- **Expressions de très près** (moins de 0,5 m, T1357) : paupières serrées de la douleur un peu plus sombres que la peau sur f1, h2, h4 et h5 ; petite pointe au milieu du trait des cils, oeil fermé.
- **Jamais vérifié** : câlin et coup de poing de très près, conducteur dans sa voiture, relais en mouvement image par image, coût en hiver, iPhone.

## 8. Pistes, et à quelle condition

Dans l'ordre conseillé. Les gains marqués « estimé » n'ont pas été mesurés.

| Piste | Quand la prendre |
|---|---|
| **Mesurer sur un iPhone** dans la foule | d'abord : c'est ce qui dit s'il reste de la marge |
| Alléger encore à la caméra de jeu | si l'iPhone peine : le palier 4 y paraît identique, à condition de garder le palier 3 de près |
| Lire la couleur du visage dans l'atlas du corps (B1716) | pour payer un ajout : environ 1,2 Mo de téléchargement et 0,85 Mo de mémoire en moins (estimé) |
| **Vrais vêtements sur les passants**, plis et matière | le plus gros gain visuel restant. Le tissu du héros coûte +2,6 % en jeu, +5,1 % de près, environ +6 % à six joueurs : il faut une version plus légère, sans nouveau programme ou avec l'accord du propriétaire |
| Cheveux qui bougent au vent et à la course (B1640, B1590) | si tout tient dans le calcul des sommets, aux niveaux proches seulement |
| Rides qui se creusent avec l'expression (front, pattes d'oie) | écartées de T1357 par le propriétaire : du calcul par pixel, à mesurer d'abord |
| Reflet ou mèches sur les cheveux lointains | si `f-t1232-foule` et une vue d'hiver restent sous +5 % : la dépense touche les pixels de toute la foule |
| Silhouettes plus rondes | si le total de triangles le permet : chaque triangle est multiplié par la foule |
| Nouveaux visages | environ 151 Ko à télécharger et 100 Ko de mémoire chacun ; marche à suivre dans `tete.md` |

**Hors personnages, mais utile à leur rendu** (idées du départ, non faites) : ombres mobiles reçues par les gens et les voitures, contact plus sombre sous les pieds et les pneus. Coût attendu moyen à élevé : mesurer une maquette avant tout. Les réactions des gens sont un autre chantier : voir `contacts.md`.

## 9. Tenir ce fichier à jour

Après une tâche qui change l'allure des gens : corrige l'état (§1), ajoute l'essai écarté (§3) ou la mesure (§4), retire le défaut réglé (§7) et la piste faite (§8). Une règle nouvelle va dans `tete.md`, `foule.md` ou `heros.md`, pas ici.
