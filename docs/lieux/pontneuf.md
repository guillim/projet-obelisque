# Quai du Louvre, Pont Neuf et place Dauphine (lieu `pontneuf`)

Demande du propriétaire, 29 décembre 2026 : « mapper depuis le Louvre jusqu'à l'église Notre-Dame de Paris ». Troisième lieu de cette suite, enfant d'`arts`, parent d'`orfevres`, en voiture et à pied. Faits, cotes, teintes et sources : `docs/details-pontneuf.md`. Bancs et chiffres de chaque étape : `PROGRESS.md`, sections « T824 ».

| Tâche | Étape | État |
|---|---|---|
| T824 | 1. Volumes, lumière, sol (v3) | fait, à relire |
| T824 | 2. Façades, grain des pavés (v4) | fait, à relire |
| T824 | 3. Pont et statue de près (v5) | fait, à relire |
| T824 | 4. Arbres et vie (v6) ; quatre vraies devantures (v7) | fait, à relire |
| T824 | Raccord à `arts` : (i) géométrie (v8), (ii) traversées, (iii) porte, voisins et docs (`arts` v12) | fait, à relire |
| T824 | Correction après relecture (v11, `arts` v13) : rues fermées, grand magasin, église, Colonnade | fait, à relire |
| T825 | Raccord à `orfevres` (v9 ; v10 : pieds de deux bornes ôtés chez `colonnade`) | fait, à relire |

## Ce qui est en jeu (v11)

- **Portes** : ouest (1500 ; -63,6), est (1850 ; -271). En ligne : serveur de niveau 21 (`ZONES_PROTO`), à redéployer.
- **Carte** : « Pont Neuf », « Square du Vert-Galant », « Place Dauphine ». Le square, où l'on ne va pas, est dessiné en vert ; son nom part du bord de la terrasse, faute de pouvoir être hors de l'aire. Crédits dans `README.md`.
- **Praticable** : quai, deux bras, vingt demi-lunes, terre-plein, place et sa rue d'entrée. Le parapet arrête au-dessus de l'eau, du square et des escaliers ; la grille devant la statue.
- **Paquet** : 56 895 triangles au pire (accordé : 57 000, plus de marge), 33 appels, 1 447 080 octets, 18,1 Mio de textures.

## Décisions

- **Square en contrebas** (propriétaire, 29 déc., option B) : vu du parapet, on n'y descend pas.
- Choix de l'orchestrateur : ni « Hautes Herbes » ni le monument à Jean-Paul II, sans doute protégés ; « Souvenirs de la Cité » pour un nom douteux ; pas l'installation bâchée de juin 2026.
- **Pont** (`commun/pont_pierre.py`, `pont_sculpture.py`, `pont_atlas.py`) : 381 consoles à mascaron, huit têtes composées, aucune copiée ; un banc courbe et deux candélabres par demi-lune. Le dessus de la corniche rejoint le pavé sous le parapet, sinon une bande de pierre flotte quand `decor/devant.ts` ouvre le parapet.
- **Statue** (`commun/cavalier.py`) : dessinée d'après photos, socle à deux bas-reliefs, quatre marches, grille à pointes.
- **Façades** (`commun/facade_dauphine.py`) : 54 fronts, 16 modèles, 7 familles de mur ; deux voisines n'ont ni le même modèle, ni à la fois le même mur et la même croisée. **Supposé** : hauteurs d'étage, modèle de chaque maison, volets, place et largeur des devantures. Pierre des rez-de-chaussée plus blonde (`pierre_rez`).
- **Devantures** : 58 clefs (`dauphine-n`, `orfevres-n`, `quai-n` : des rangs, pas des numéros de rue), données par `boutiques_dauphine.py`. Vraies : 13, place du Pont-Neuf (`dauphine-3` et le côté ouest) ; 15 (`dauphine-30`) et 19, place Dauphine (`dauphine-27`, `-28`).
- **Pavés** : `style.grain_vrai`, pierres de 10 cm au lieu de 37 (feuille de sol agrandie).
- **Arbres et vie** (`commun/quai_vie.py`) : arbres du relevé de la Ville, rien avant x 1521 (à `arts`) ; 25 bancs, étals de bouquinistes de x 1516 à 1689, 40 passants posés sur 150. **Supposé** : état des étals, sens des bancs, haies. Arbres du trottoir d'en face, x 1560 à 1605, décalés de 2,7 m vers les maisons (voitures garées). Neuf voitures garées ôtées à l'entrée du pont.

- **Rues fermées (v11)** : le sol continue derrière chaque barrière et un front bâti ferme chaque rue, jusqu'à la rue de Rivoli, la rue Dauphine et le quai, 550 m à l'est. Au-delà des emprises relevées, rangées, hauteurs et baies sont **supposées**. Tenu par `t824-correction.test.mjs` (rayons aux six vues de la relecture, sans compter les arbres).
- **Grand magasin et église** (`commun/fronts_loin.py`, une feuille peinte) : grandes baies à montants de métal, rotonde, terrasses, lettres « SAMARITUNE » sur le toit (nom changé : `commerces.md`) ; porche, pignon à rose et beffroi ; Colonnade à colonnes jumelées, en relief simple. **Supposé** : largeur des travées, teintes, taille et place des lettres.

## Raccords

- **Avec `arts`** : taillés à la ligne [1514,6 ; -74] à [1553 ; -300] ; l'autre côté est dans une vue (`repli*` ici, `loin-pontneuf*` là-bas), éteinte quand le voisin est montré. Une nappe de Seine par côté, même matière.
- **Traversées** (`t824-traversees.test.mjs`) : à pied et en voiture, quai, pont d'une rive à l'autre, quai des Orfèvres. L'encoche invisible du quai des Orfèvres est fermée depuis la v9 : deux boîtes de l'aire se recouvrent d'un diamètre de voiture.
- **Porte ouest (iii, 30 déc., `arts` v12, `pontneuf` non rebâti)** : les pieds et la lisse d'une barrière fixe, laissés par `arts` au ras du sol, sont partis (`chez_voisin` ôte aussi le bas des meubles). La chaussée changeait de ton d'un coup à la ligne : ce n'était pas l'enrobé mais deux tons du même pavé. La réalité n'a pas de joint là (OSM) : le pavé d'`arts` prend celui d'ici sur les 60 derniers mètres (`style.paves_vers`) ; les deux tons et cette longueur sont **supposés**. Tenu par `t824.test.mjs`.
- **Même bâti des deux côtés (v11, `arts` v13)** : `arts` montrait un autre fond porte fermée. Il porte maintenant les mêmes volumes, aux mêmes hauteurs (`t824-correction.test.mjs`), peints plus simplement. `style.vue_chez` (`fiche.md`) garde dans la vue de loin ce qu'un lieu jamais montré en même temps cacherait.
- **Avec `orfevres`** : `docs/details-orfevres.md`. **Avec `colonnade`** (porte sud, x 1517 à 1558) : à venir, rien posé devant ; `colonnade` a déjà `carree` pour parent, passer par `liens`.

## Limites

- **Faible à l'image** : étages hauts peints à plat, ni cheminées ni descentes d'eau ; rez-de-chaussée du grand magasin bruns et répétés, lettres du toit pâles à l'ombre ; le même bâti, vu d'`arts` porte fermée, est à plat ; Monnaie, Mazarine, Institut et Palais de Justice en volumes simples (B1464) ; portes du même brun, objets de vitrine grossiers ; du quai, les mascarons se lisent comme des consoles ; bronze presque noir à contre-jour ; un seul modèle d'arbre ; ni terrasses ni parasols place Dauphine ; quai peu peuplé ; square vu surtout comme des houppiers.
- **À confirmer** : numéro et prénom de l'enseigne « Bedos » (seul ce mot a été lu) ; partie à deux arcs du 19 (`dauphine-27`), peut-être au 17 ; place du 15 dans la rangée ; bas du côté sud du 13, caché par un échafaudage.
- **À savoir** : une vue `--vue` ne montre pas les passants à moins de 45 m (`APPARAIT_D`) ; `t822`, porte fermée, ne s'approche qu'à ±4 m de l'axe.
- **Non vérifié** : iPhone, temps d'image, nuit, neige, jeu en ligne, pont vu de la berge, passage du candélabre fin au simple (13 m) image par image.
