# Capucines : boulevard des Capucines et début du boulevard des Italiens (T800)

Relevé du 29 décembre 2026, premier jet (lieu `capucines`, hors jeu). Repère du lieu : y le long du boulevard depuis la porte (0 à 362 m), x en travers, négatif au nord, positif au sud. Axe droit, cap 40,17° dans le repère du jeu.

## Portes et cadre
- Entrée (507,0 ; 893,0), normale (0,764 ; 0,645), sur le bord de l'aire de `garnier`. La porte prévue (520 ; 904) tombait sur la chaussée mais 17 m au-delà de cette aire : reculée le long de l'axe.
- Sortie vers `montmartre` : (783 ; 1126), soit y 361, x 0.

## Dimensions (bordures de la Ville de Paris et emprises du relevé, précision de l'ordre de 0,5 m)
- Chaussée : 16,8 à 17,3 m (bordures à x -7,2/-9,0 et +8,4/+9,5).
- Trottoirs : environ 9 m de chaque côté.
- Façades à x -16,3/-17,5 (nord) et +17,5/+18,8 (sud), soit environ 35 m de façade à façade.
- Hauteurs à l'égout (BD TOPO) : 19 à 24,5 m en général (6 à 9 niveaux), un immeuble à 34,5 m (sud, y 289), 27,5 à 28 m au sud vers y 342-361.
- Travées et hauteurs d'étage : non mesurées.

## Arbres (Ville de Paris)
- Boulevard des Capucines : 32 platanes, hauteur médiane 15 m, circonférence 101 cm, un tous les 6 m, x -8,5 et +11.
- Boulevard des Italiens : 61 arbres (42 ptérocaryas, 17 micocouliers, 1 chêne, 1 toona), médiane 9 m, 84 cm, un tous les 6 m, x ±10.

## Mobilier
- Métro (hors bande ou derrière les portes) : bouches Rue de la Paix (25 ; -26), Rue Taitbout (-11 ; 379), Marivaux (10 ; 388). Un édicule Guimard (auteur mort en 1942) hors bande, au sud.
- Kiosques (OpenStreetMap) : (x -10 ; y 15), (15 ; 124), (-11 ; 241) ; colonne d'affichage (-11 ; 357).
- Arrêts de bus : (-9 ; 39), (-11 ; 268), (8 ; 216). 4 bancs, 40 points vélos dans le relevé.

## Vu sur les photos
Photos de rue Panoramax (Etalab 2.0), huit sphériques datées d'octobre 2026, vues en petit :
- grand café à l'angle avec de longs stores rouges et terrasse, colonne d'affichage à côté ;
- pierre blonde haussmannienne à balcons filants, combles gris ;
- un immeuble d'angle arrondi à coupole verte ;
- un grand immeuble blanc des années 1930 à angle arrondi et bandes horizontales ;
- un long front blanc à pignons et tourelles ;
- platanes jaunissants, passages piétons à chaque rue, terrasses serrées au nord comme au sud.
Aucune attribution de ces immeubles à une adresse n'a été vérifiée. Aucune photo Wikimedia Commons (erreur 429). Ni Google Maps ni Street View.

## Teintes (lues à l'œil, à confirmer)
- Pierre : (0,82 ; 0,76 ; 0,64). Blanc des années 1930 : (0,88 ; 0,87 ; 0,83). Zinc : (0,42 ; 0,45 ; 0,48). Coupole : (0,35 ; 0,55 ; 0,46). Stores du café : (0,62 ; 0,08 ; 0,07).
- Feuillages des ptérocaryas et micocouliers dans la fiche : estimés.

## Édifices (liste et état : `tools/lieux/capucines/notables.json`)
Dates et auteurs ci-dessous : de mémoire, non vérifiés.
- Ancien siège du Crédit Lyonnais, 19 boulevard des Italiens (W. Bouwens van der Boijen, mort en 1907) : libre.
- Palais Berlitz, ancien emplacement du pavillon de Hanovre (vers 1930, C. Lemaresquier, mort en 1972) : **œuvre peut-être protégée**.
- Pathé Palace, 2 boulevard des Capucines : réaménagement récent (R. Piano, vivant) : **protégé**, ne dessiner que la façade ancienne.
- Cinémas : UGC Opéra (34), Pathé (31) boulevard des Italiens.

## Limites du premier jet
- **Au raccord** : une façade de `garnier` ferme encore le boulevard entre y 15 et 35 (`garnier-murs`) : à ôter alors, avec sa ligne `garnier > capucines` des cas connus de `test/t715-murs` (B1216).
- Aire tenue à la main (173 boîtes dans la fiche) ; les neuf rues latérales s'ouvrent sur 25 à 40 m environ, Louis-le-Grand et Helder comprises (B1201).
- Notables dessinés (T914) : Crédit lyonnais, Palais Berlitz, café du 4, cinéma du 32 ; reste le cinéma du 2 ; terrasses vitrées basses du relevé retirées (B1217). Façades et devantures : section « Façades ». Commerces recoupés, teintes, terrasses et ordre de dessin (T846) : `docs/lieux/capucines-commerces.md`.
- Sources : OpenStreetMap (© les contributeurs, ODbL), Ville de Paris (ODbL), IGN BD TOPO (Licence Ouverte 2.0), Panoramax.

## Volumes, lumière et sol (T828, paquet v2)
- **Hauteurs** : chaque front monte à l'égout mesuré (IGN BD TOPO). Les combles restent estimés, la base ne les donne pas à part.
- **Angles et pignons** : pans coupés du relevé, pignons nus ôtés. Treize petites emprises d'un niveau (3 à 4 m : terrasses vitrées de café) ne sont plus montées en façade ; à refaire en vraies vérandas avec les devantures.
- **Rues latérales** : ouvertes jusqu'aux murs du relevé, fermées au fond par des façades lointaines et des barrières basses.
- **Sol** : photos Panoramax (2025 et 2026) : trottoirs d'enrobé gris à bordure de granit, pas de dalles ; arbres en pied de terre rond, pas de grille ; double sens, axe blanc continu, une ligne tiretée par sens. Bordures et passages : relevé de la Ville. Largeur des lignes, tirets et teintes : estimés à l'œil.
- **Coût** (contrôle du lieu, avant puis après) : 1 295 060 puis 1 245 852 octets ; 24 828 puis 23 766 triangles au pire ; 20 appels et 17,5 Mio de textures, inchangés.

### Reste à faire à l'œil
- Au bout, passé y 362 : `montmartre` depuis T941 (sol commun jusqu'à y 363).
- Les réverbères restent presque noirs vus de près (les feux et les arcades répétées sont repris par T853).
- La ligne d'axe ne se dédouble pas avant les refuges, comme elle le fait sur les photos.

### Façades (T853, paquet v3)
- **Où** : `tools/lieux/commun/boutiques_capucines.py`, constructeur du lieu. `MAISONS` : une ligne par maison (le relevé en réunit plusieurs sous un contour, l'atlas les dessinait pareilles) ; genre, dessin et étages changent d'une voisine à l'autre. `PATINE` : les maisons dans la seconde pierre, plus sombre (`z-mur-b`, `z-mur-dos-b` : une teinte seulement, aucun programme neuf).
- **Relief** : sur le boulevard, portes et croisées du rez-de-chaussée et du premier en vraie géométrie, à 0,36 m derrière le mur (`CREUX`) ; encadrements, bandeaux, corniches et balcons en saillie. Au-dessus, fenêtres peintes : le creux y coûtait trop de triangles pour ce qu'on en voit du trottoir.
- **Rez-de-chaussée** sobre hors boutique ; 38 devantures ordinaires (`LISTE`), au bon métier et à la bonne teinte, sans nom : stores unis, rayés ou bordés, vitrines bouchées là où la photo montre du contreplaqué, marquise au 27 et au 36 des Italiens.
- **Angle** du 1 boulevard des Capucines fermé (`COIN`) : le contour du relevé y laissait un trou. Marche de pierre au cinéma du 2.
- **Feux tricolores** : fût vert sombre éclairci et boîtier gris (`feu`), au lieu du presque noir.
- **Laissés simples** : étages tirés de trois dessins de l'atlas ; façades des rues latérales plates (leur relief coûtait 3 900 triangles) ; terrasses vitrées essayées puis ôtées (caissons opaques qui cachaient les boutiques). Terrasses de plein air : remises devant les vrais cafés par T921.
- **Essai** : `t853-facades-capucines` (creux, pierre qui change, devantures, numéro branché).
- **Coût** (contrôle du lieu, v2 puis v3) : 1 245 852 puis 1 483 020 octets (71 % du plafond) ; 929 173 puis 1 105 291 téléchargés (69 %) ; 23 766 puis 38 458 triangles au pire (64 %) ; 20 appels (50 %), inchangés ; 17,5 puis 19,2 Mio de textures (80 %).
- **Reste avant le plafond** : voir « Lieu assemblé » plus bas (v5).

### Rue de Marivaux, au bout à droite (T865, paquet v4)
- **Ce que c'était** : pas un immeuble. La rue de Marivaux (relevé OSM : du boulevard à la place Boieldieu) coupe en biais le coin du cadre, passé la porte de sortie. Le brouillon fermait là les deux bords du cadre par des façades nues (`bouts`) : 19 m sur le bord du fond, de (806 ; 1102) à (819 ; 1088), et 13 m sur le bord droit, de (819 ; 1089) à (809 ; 1080), toutes deux en travers de la chaussée que `montmartre` ouvre (135 points à `t715-murs`).
- **Correction** : `bouts_sans` ôte ces deux pans (leur ombre au sol reste, le sol ne change pas). À la place, `fonds` pose le vrai front est de la rue, celui de l'îlot d'en face (relevé : de (811,3 ; 1122,3) vers (820,9 ; 1069,0), égout 24 à 25 m), sur 42 m, 7 étages, 0,5 m en retrait dans l'îlot : `montmartre` dessine ce même front, qui le cachera quand les deux lieux seront montrés ensemble.
- **Vu du boulevard** (trottoir nord, au bout) : une façade à fenêtres là où se dressait le pan nu. Son pied flottait 0 à 20 m au-delà du sol ; T924 a prolongé le sol. Ce `fonds` est ôté depuis T941 : `montmartre` dessine la rue.
- **Coût** (contrôle du lieu, v3 puis v4) : 1 483 020 puis 1 483 372 octets ; 1 105 291 puis 1 105 637 téléchargés ; 38 458 puis 38 492 triangles au pire ; 20 appels et 19,2 Mio de textures, inchangés.

### Lieu assemblé (T912, paquet v5)
- Toutes les devantures de `numeros/` montées d'un coup : 38 clefs, 33 dessinées (34 avec `cap2-cinema`, T922) ; peintes exprès : `cap3-cafe`, `ita19-banque`, `ita22-banque`, `ita31-banque` (le 19 et le 31 depuis T914, le 22 depuis T1296, sont dans le dessin de leur édifice). Coffre d'angle remis au coin de la rue des Italiens (`italiens_026.py` ; il était 11 m plus loin, au 28).
- **Budgets** (contrôle du lieu, v4 puis v5) : fichier 1 483 372 puis 1 626 616 octets sur 2 097 152 ; téléchargés 1 105 637 puis 1 213 663 sur 1 600 000 ; triangles au pire 38 492 puis 35 938 sur 60 000 ; appels 20 puis 20 sur 40 ; textures 19,2 puis 22,0 Mio sur 24 ; matériaux 15, 0 écart avec la place.
- **Quel compte de triangles** : le plafond porte sur « au pire » (règle `budget-triangles` : le pire point de vue, chaque copie à son niveau de détail), ici 35 938. Le total du paquet, toutes les copies additionnées à plein (49 312 à la construction ; 51 327 à l'essai de T876), n'est jamais dessiné ainsi et n'est pas jugé.
- **Reste** : 470 536 octets, 386 337 téléchargés, 24 062 triangles, 20 appels, 2,0 Mio de textures. Partage proposé (non mesuré) :

| Suite | Triangles | Fichier | Téléchargés | Textures | Appels |
|---|---|---|---|---|---|
| Édifices notables | 12 000 | 220 ko | 180 ko | 1,0 Mio | 6 |
| Arbres et vie | 5 000 | 60 ko | 50 ko | 0,3 Mio | 4 |
| Raccord (bout, rue suivante) | 4 000 | 100 ko | 85 ko | 0,3 Mio | 6 |
| Marge | 3 062 | 90 536 | 71 337 | 0,4 Mio | 4 |

- Les textures manqueront les premières : un édifice notable prend sa place dans les feuilles existantes avant d'en ouvrir une. `style.caches` (T663) reste à lancer une fois le lieu fini.
- **Vu en jeu** (32 vues de la chaussée, caméra du jeu, rendu logiciel) : ni devanture absente, ni recouvrement (fiche : 0), ni enfoncement vu. Restent : `cap3-cafe` (peint) se lit comme un grand pan beige ; le grand panneau pâle du cinéma du 32 se lit vide ; les stores baissés beiges du 8 et du 6 Capucines aussi. Non vu sur iPhone.

### Édifices notables (T914, paquet v6 ; `tools/lieux/commun/notables_capucines.py`)
Mesures sur des vues Panoramax redressées (Etalab 2.0 : 5 nov. 2017, nov. 2024, 29 oct. 2026), à 0,5 à 1 m près ; le bon bâtiment contrôlé par le nom gravé et la rue. Wikimedia Commons : erreur 429 à chaque essai.

| Hauteurs (m) | Crédit lyonnais, 19 Italiens | Palais Berlitz, 31 Italiens |
|---|---|---|
| Bas | fenêtres basses grillées 0,3 à 2,6 ; baies de métal sur deux niveaux 3 à 8,6 ; balustrade 10 à 11 | pierre brune, ouvertures aux angles coupés jusqu'à 5,8 |
| Étages | croisées 11 à 13,3 et 15 à 17 ; corniche 19 à 21,5 | bandeaux de fenêtres à 6, 9,4, 12,8 et 16,1, hauts de 1,65 |
| Haut | comble et lucarnes 21,5 à 24,5 ; crête 26 | balcon 18,7 ; retraits à 22,5 et 25 ; terrasse 27,5 |
| Rythme | deux fois six travées de 3,2 ; avant-corps de 12,9 (y 273,1 à 285,9) | travées de 6,4 (relevé 6,5), piles de 1 à 1,2 |
| Couronnement | horloge 23 à 25, corniche 29,5, fronton cintré 34, dôme carré 40 | aucun |

- Égout de la BD TOPO : un seul chiffre pour l'immeuble, 34,5 m ; c'est l'avant-corps (33,7 au dessin). Les ailes suivent les photos, `t828-capucines` précisé en ce sens.
- **Laissés de côté, exprès** : le nom gravé (bandeau nu) ; au Palais Berlitz (auteur mort en 1972), cannelures, consoles et plaques. Figures de l'horloge : masses seules.
- **Non photographié** : les deux rues de côté du Crédit lyonnais (même ordre, prolongé à plat) et le côté rue de Hanovre du Palais Berlitz (mêmes bandeaux). Porte de banque du 31 : non vue, non dessinée.
- **Méthode** : `Ruban` (murs bout à bout, onglets aux angles, `P(s, avancée, z)`) ; pierre et croisées de l'atlas, le reste en couleurs de sommet dans les blocs du mobilier : ni texture, ni matière, ni appel de plus. L'ombre d'un mur se lit 70 cm devant lui (`Devant`), sinon il tombe dans l'ombre de son propre immeuble. Le noyau du Crédit lyonnais est ramené à 20,7 m : l'égout du relevé (34,5) dépassait du comble.
- **Coût** : 7 329 triangles et 4 268 (11 597 sur 12 000 permis) à la place des façades ordinaires ; au pire point de vue 35 938 → 44 023 sur 60 000 ; fichier 1 626 616 → 1 699 888 octets ; téléchargés 1 213 663 → 1 268 286 ; appels 20, textures 22,0 Mio et matériaux 15, inchangés. Temps d'image non mesuré.
- **De près (T940, v10)** : murs, piles et pilastres du bas en pierre à refends de l'atlas (`Ruban.appareil`, `tympan`, assises d'environ 0,5 m) ; fenêtres basses et grandes baies en croisées de l'atlas, à 0,34 et 0,4 m de profondeur sur le boulevard ; chambranle, appui et grille. Le mur prend la matière d'ombre quand l'immeuble d'en face le couvre (`Ruban.mat`). Horloge, fronton et dôme : d'en face, le cadre s'arrête sous l'étage noble ; de la chaussée, à 65 ou 70 m, l'avant-corps et son fronton passent au-dessus des platanes, l'horloge y est vue par la tranche. Aucun arbre déplacé.

### Arbres et vie (T921, paquet v7 ; bloc « T921 » de `boutiques_capucines.py`)
- **Deux essences** : le modèle du jeu, teinté (`style.essences`). Platanes des Capucines : trois tons un peu jaunis, tirés arbre par arbre. Italiens : ptérocaryas et micocouliers verts plus sombres. Chacun à la hauteur du relevé, de 0,64 à 1,2 fois le modèle (14 m) : 9 à 17 m ; les arbres relevés à moins de 9 m sont donc un peu grandis.
- **Troncs** : 35 décalés le long du trottoir (`DECALES`), 2 m au plus ; un seul retiré, le platane nord en y 82,2, devant l'entrée du 4 Capucines : décalé de 2 m, il passait sur un autre nom. Huit réverbères glissés (`LAMPES`, 7,5 m au plus) quittent les lettres.
- **Ce que ça vaut** : de face, depuis l'axe ou la file opposée, plus aucun tronc devant les noms cités par la tâche. En marchant, un tronc repasse devant l'un ou l'autre : c'est la rue. Les houppiers (panneau haut du 32) ne sont pas comptés.
- **Palais Berlitz vu du sud (y 50)** : proue toujours cachée par le rang sud, y 72 à 94, dans son axe ; 2 m n'y font rien, il faudrait ôter environ cinq platanes du relevé. Laissé.
- **Terrasses** (`TERRASSES`) : 4 et 1 Capucines ; 36, 34, 30, 28, 25, 24 et 15 Italiens ; 67 chaises où l'on s'assied. Celles du 11 et du 1 Italiens, comme les noms du 13, du 11, du 5 et du 1, sont dans `montmartre`.
- **Mobilier du relevé** (`RELEVE`, `BANCS`) : deux abris sans affiche, un poteau d'arrêt, deux kiosques, deux colonnes, un banc. Kiosque relevé en (-10 ; 15) laissé : il se dresse devant une devanture nommée (y 13 à 16). Toit d'abri à 2,72 m : à 2,4 m, il coupait la caméra (2,35 m).
- **Coût** (contrôle du lieu, v6 puis v7) : au pire point de vue 44 023 → 46 485 triangles sur 60 000 ; fichier 1 699 888 → 1 720 848 octets ; téléchargés 1 268 286 → 1 283 767 ; appels 20 → 22 (chaises) ; textures 22,0 Mio et matériaux 15, inchangés. Rebâti avec le cinéma du 2 (T922), platane 93,7 écarté de sa baie : 46 443 triangles, 1 724 952 octets, 1 286 667 téléchargés, 22 appels, 22,1 Mio. Temps d'image non mesuré.
- **Marge mince** : `camera-coupe` à 39,9 pour mille (503 poses, 504 permises ; 37,7 en v6) : avant tout nouvel objet haut sur le trottoir, en ôter un.
- **Essai** : `t921-arbres-capucines` (places, noms, essences, terrasses, mobilier, sortie des voitures) ; cinq cas sur six échouent sur la v6, le sixième porte son contre-exemple.

### Raccord avec `garnier` (T924, paquet v8)
- **Vue du parent** : `style.repli` tiré du paquet de `garnier` ; `style.ecran` ôté.
- **Bout vers `montmartre`** : fermé par un sol prolongé et une façade automatique jusqu'à T941, qui les ôte.
- **Chargement** : `aCote` et `prendA` 130 au catalogue (`moteur.md`). La rue arrive de côté : la barrière est devant la voiture au dernier virage seulement.
- **Coût** (contrôle du lieu, v7 puis v8) : 46 443 puis 50 351 triangles au pire ; fichier 1 724 952 puis 1 789 836 octets ; téléchargés 1 286 667 puis 1 335 480 ; appels 22 puis 27 ; textures 22,1 puis 22,3 Mio ; matériaux 15 puis 17 ; `camera-coupe` 503 puis 502 poses.
- **Reste sous les plafonds, pour `montmartre`** : 9 649 triangles, 307 316 octets, 264 520 téléchargés, 13 appels, 1,7 Mio.
- **Notables** : le lieu entre dans le jeu, l'essai `notables` s'applique. Six lignes au rang 2 sans rien à dessiner (« rien de particulier » ou « pas visible ») passent au rang 3, raisons inchangées, comme pour `fayette` et `peletier` ; pièce du cinéma du 2 désignée par un nom que l'on trouve dans son fichier. Le grand magasin de l'angle, laissé « au raccord avec garnier », reste une rangée ordinaire.
- **À revoir** : des platanes du relevé (x -8,4) se dressent dans la file de stationnement près de la porte.

### Ce qui se réemploie pour les six autres lieux
- Tel quel, dans la fiche : `hauteurs`, `sans_verandas`, `trottoir_enrobe`, `pieds_ronds`, `angles_arrondis`, `sans_mitoyens`, `clarte`, `ombrage`, `pied`, `ombre_chaude`, `voisines_distinctes` ; `docs/lieux/fiche.md` décrit les nouvelles (T828) ; `ombre_chaude`, `angles_arrondis` : voir le code de `tools/lieux/commun/`.
- Mur de `garnier` resté dans l'aire (`t715-murs`) : plafond connu porté de 159 à 164 points ; même mur, un potelet déplacé n'en cache plus 6. Ôté par T924 (B1216).
- À relever pour chacun : `lignes` (sens et files), `bordures_depuis`, `debouches` et l'aire des rues latérales.
- Ordre qui évite les reprises : ôter les vérandas d'abord (elles changent les fronts), puis tracer l'aire jusqu'aux murs avec des boîtes qui se recouvrent, puis lire `node test/lieu.mjs <nom> --banc`, enfin les teintes.

### Raccord avec `montmartre` (T941, paquet v11)

- **Partage des façades** (`style.fronts_net`) : `capucines` s'arrête à y 353,9 au sud (coin du 15 Italiens) et à y 363,9 dans la rue du nord ; `montmartre` commence juste après. `MAISONS`, `NUS` et `PATINE` des deux fichiers de devantures suivent ces bouts.
- **Vue de l'enfant** : `style.voisin` tiré du paquet de `montmartre` (3 403 triangles), façades du côté sud depuis 8 m avant la porte : sans elles, un pan nu restait à côté du 15 Italiens.
- **Aire** : une boîte de plus en biais au coin de la rue du nord ; sans elle, le contrôle y trouvait un piéton coincé en (769 ; 1137).

### Maison dorée (T1296, paquet v14 ; `tools/lieux/commun/maison_doree.py`)
Le 20, à l'angle des rues Taitbout et Laffitte : c'était une façade ordinaire de six étages et une vitrine de banque. Cotes lues sur une vue Panoramax redressée (Etalab 2.0, 29 oct. 2026), à 0,3 m près ; emprise du relevé.

| Étage | Hauteurs (m) | Dessin |
|---|---|---|
| Pied | 0 à 5 | pierre lisse à joints creux, arcades larges de 1,55 (naissance 3,1, clef 3,9), portes de métal sombre |
| Étage bas | 5,25 à 8 | fenêtres presque carrées 0,95 × 1,2 ; consoles serrées dessous le grand balcon (dalle 8, garde-corps 9,1) |
| Étage noble | 8 à 12 | baies cintrées larges de 1,35, clef 11,1 ; pilastres |
| Second | 12,3 à 15,3 | fenêtres 1 × 1,85, un balconnet chacune |
| Couronnement | 15,3 à 17,7 | corniche à modillons dorés, attique en retrait de 50 cm, terrasse plantée de buis |

- Six travées de 2,8 m au boulevard, pan coupé nu à tables sculptées, deux corps rue Laffitte, quatre travées rue Taitbout : ces deux côtés sont vus de biais sur les photos, moins détaillés ici.
- **Simplifié** : bas-reliefs et têtes en masses simples. **Sans nom** : aucune enseigne lue sur les photos.
- Le même îlot est aussi dans `montmartre` (v11) : son noyau y est rabaissé (`DOREE`, `boutiques_montmartre.py`), sinon une boîte grise dépassait du toit. Les pignons des voisins de la rue Taitbout sont ramenés à 5 m de profondeur.
- **Coût** : 8 036 triangles ; au pire point de vue 52 604 → 59 596 sur 60 000 (il ne reste presque rien pour un autre édifice ici) ; fichier 1 863 948 → 1 918 128 octets ; ni texture, ni matière, ni appel de plus.
