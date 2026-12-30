# Orfèvres : de la sortie du Pont Neuf au parvis (T825, boutiques, arbres et vie faits)

29 déc. 2026. Lieu `orfevres`, `horsJeu` : ni `parent` (`pontneuf` sans fiche) ni barrière. Repère du jeu en mètres (obélisque, x est, y nord, tourné de 25,8°). « OSM » : OpenStreetMap ; « Ville » : données de la Ville de Paris ; « (s) » : supposé ; le reste mesuré sur ces données.

## Portes (milieu de chaussée)
- **Ouest**, quai des Orfèvres : (1850 ; -270,8), normale (0,883 ; -0,469). Le quai commence au Pont Neuf, (1748 ; -218,6) : à `pontneuf` d'aller jusqu'à x 1850.
- **Est**, vers `notredame` : (2270 ; -360,4), normale (0,999 ; -0,034). Le quai du Marché-Neuf finit à la rue de la Cité (x 2292), laissée à `notredame`.

## Sol et eau
- **Quai des Orfèvres** : sens unique, chaussée environ 9 m (bordures y -353,1 et -344,0 à x 2060), trottoirs environ 2 m. Parapet côté Seine (x ; y) : 1855 ; -281, 1900 ; -304, 1950 ; -333, 2000 ; -346, 2060 ; -355.
- **Boulevard du Palais**, à y -260 : grille x 2107,7, trottoir ouest 9 m, chaussée 14,4 m (x 2116,8 à 2131,2), trottoir est 7,5 m, façades x 2138,7.
- **Quai du Marché-Neuf** : chaussée 13 m, trottoirs 3,9 et 3,7 m, parapet y -367 (x 2160) à -373 (x 2265), façades nord y -347 à -352. Ligne axiale jaune, stationnement des deux côtés (photo).
- **Pont Saint-Michel** : 30,8 m entre murs, chaussée 17,9 m, axe x 2107,7. Arches de pierre à médaillons (photo) ; N et couronne ; trois arches en plein cintre, 62 m sur 30 m, 1857 (Wikipédia, « Pont Saint-Michel (Paris) »). Le relevé donne environ 53 m entre les murs de quai : c'est la longueur bâtie dans le jeu.
- **Seine** : niveau, hauteur du parapet (1 m) et du mur de quai, berge basse : (s), à reprendre du Louvre (`quais.py`).

## Palais de Justice et Sainte-Chapelle
- Façade sud : environ 260 m, égout courant 21 m, aile sud 42 m vers (2022 ; -328), angle nord-est jusqu'à 47 m. Pierre crème pâle, baies en plein cintre, tourelle d'angle, toits d'ardoise (Ville : #2A2E52).
- Façade boulevard : pierre grise plus foncée, soubassement à bossages, colonnes ; dôme à y environ -200 (hauteur (s)).
- **Grille de la cour du Mai** : x 2110 à 2111, y -194 à -231, portails à y -202,6 et -213,7, fer noir et or, muret de pierre ; hauteur 5 m, portail central 7 m (s).
- **Sainte-Chapelle** : 36 m de long, 17 m de large, faîte 42,5 m, flèche 33,25 m au-dessus : sommet 75,75 m (Wikipédia). Rose ouest 9 m (même source), peu visible depuis le boulevard (s). Emprise OSM x 2053 à 2100, y -239 à -254. Tourelles ouest 46 m, pinacles 35 m (OSM).

## Arbres et mobilier
- Arbres (Ville) : marronniers du quai des Orfèvres, environ 11 m ; platanes du boulevard, 20 m ; peupliers du Marché-Neuf, 20 m.
- Dans la bande : 89 lampes, 18 arceaux vélo, 17 bancs, 5 terrasses, 5 feux, 3 arrêts. Lanternes en fonte sur le parapet, caisses vertes de bouquinistes en face (photo, rive gauche).
- Esplanade pavée de la rue de Lutèce, lisses basses en fer ; terrasse à store vert à l'angle du 3, stores rouges au coin du Marché-Neuf.

## Teintes (photo au soir couvert, sombres : à éclaircir (s))
Pierre #736a5c, pavillon gris #626157, toit de la chapelle #808483, flèche #5c626b, dôme #767e82, or #81653c (jeu : plus vif), fer #555650 ; Ville : toit chapelle #B3B2B8, flèche #4F4F4F.

## État après l'étape 1 (volumes, lumière, sol)
- Bâti : Seine, quais, parapets solides, berge basse hors d'atteinte ; pont à trois arches où l'on marche et roule, son bout sud fermé ; Palais, place Dauphine, caserne et tribunal en masses à baies plates ; tourelle d'angle ; grille et piliers de la cour du Mai ; Sainte-Chapelle à ses cotes ; Notre-Dame en silhouette ; dalles, bordures, enrobé.
- Budgets au pire : 30 851 triangles, 20 appels, 627 260 octets, 4,2 Mio de textures (brouillon : 33 170, 26, 1 227 576, 17,8).
- Supposé : hauteur de la plupart des masses, bâtiment de la fontaine Saint-Michel (place et volume), rampe vers la berge à x 1943 à 1952, fermée par le parapet. « Dôme » du boulevard : fait en pavillon central à comble carré, sans coupole.
- Vues : la chapelle se voit du boulevard par-dessus la grille, sa flèche sort du haut de l'image ; du quai des Orfèvres les façades du Palais la cachent (calcul). Notre-Dame se voit du pont et de la moitié est du Marché-Neuf, pas de son entrée ouest, où la caserne la cache.
- Notre-Dame touche l'aire de `notredame` : un relief de plus de 0,5 m sur sa façade serait ôté par `chez_voisin`. À ôter d'ici quand ce lieu montrera la sienne au loin.

## État après l'étape 2 (façades, paquet v4)
- `style.facade_cite` (`tools/lieux/commun/facade_cite.py`) : travées entières peintes (feuille de 1024 x 1280), baies découpées et reculées de 0,38 m, encadrements en saillie de 7 cm aux étages nobles, bandeaux et corniches en relief.
- Palais : six ordonnances côté quai (corps courant à niches, deux avant-corps à baies cintrées, aile à bossages, tour, pan coupé à porte et deux tourelles, face ouest), boulevard à arcades et colonnes engagées aux deux bouts, cour du Mai avec pavillon à dôme, horloge et perron. Grille à pointes et frise dorées, écu couronné sur le portail.
- Caserne, tribunal, annexe : mêmes outils. Huit modèles de maisons, deux voisines jamais du même modèle ni de la même teinte.
- **Boutiques** : 29 devantures ordinaires à clef, `orfevres-5` à `-15`, `palais-1` à `-10`, `marche-1` à `-8` ; un fichier de `tools/lieux/commun/numeros/` avec `LIEU = "orfevres"` prend leur place. Place, métier et teinte (s), à caler sur le tableau des commerces.
- Rive gauche : immeubles peints, combles tirés au sort, aucun relief. Pont : refends, corniche à modillons, médaillons à N couronné devant les piles.
- Le parapet du Marché-Neuf, de x 2265 à la porte, est à `notredame` (v5) : il n'en reste ici qu'une assise de 55 cm et le solide. Trou de l'étape 1 fermé dans le mur de la rive gauche, au bout du pont.
- Budgets au pire : 40 334 triangles, 24 appels, 990 016 octets, 11,4 Mio de textures (avant : 30 851 triangles, 20 appels, 627 260 octets, 4,2 Mio).
- Supposé : hauteurs d'étage, nombre de travées, ailes et fond de la cour du Mai, dôme (forme et hauteur), rez-de-chaussée des maisons.
- Faible : tourelles du pan coupé peu lisibles de la rue, pilastres et frontons peints à plat, étages hauts des ailes de la cour sans relief, sol à l'usure peu marquée (`grain_vrai` seul).

## État après l'étape 3 (Sainte-Chapelle et grille, paquet v5)
- Un maillage et une planche peinte (1024 x 480) : `tools/lieux/commun/sainte_chapelle.py` et `sainte_chapelle_atlas.py`, matériau `ajoure` sans lumière du jeu (ciel, soleil et creux dans la couleur des sommets), un appel.
- Chapelle : treize pans, baie de 18 m au nu du mur, gâble à jour 80 cm devant, corniche à crochets, balustrade ; douze contreforts à deux glacis avec gargouille et pinacle ; comble de plomb et crête ; deux tourelles à l'ouest ; ange du chevet ; flèche à souche, douze apôtres, deux étages à jour, huit clochetons et leurs arcs, aiguille à crochets, croix à 75,75 m.
- Grille : piliers sculptés (socle, table, feuilles, denticules, urne à flamme dorée) autour du même solide, volutes dorées au-dessus des vantaux, montants à losanges.
- **Ce qu'on voit** (rayons depuis les cases praticables) : le corps, du boulevard seulement (y -235 à -188), chevet et flanc nord, jamais sous 18 m ni à moins de 36 m environ. Sous 10,6 m, à l'ouest et au porche : murs nus, sans rose ni portail.
- **Où voir la flèche** : trottoir est du pont Saint-Michel, bout sud, (2116, -410), cap 101 : de 47 m à la croix, entière dans l'image de jeu (sommet à 23,0° pour un bord haut à 23,8°). Du boulevard, le cadre la coupe.
- Budgets au pire : 43 967 triangles, 25 appels, 1 120 828 octets, 13,9 Mio de textures (avant : 40 334, 24, 990 016, 11,4).
- Supposé (s) : largeur et saillie des contreforts, dessin des remplages et des verrières, taille des statues, tout le décor des piliers et des volutes de la grille (aucune cote).
- Faible : verrières sombres (vues à l'ombre, sans reflet), statues et crochets en découpes plates, flèche fine de loin (165 m), pignons nus des ailes du Palais visibles à côté de la chapelle.
- Corrigé au passage : les souches des petits côtés du Palais, posées au-delà du bout du mur, flottaient devant la flèche.

## État après l'étape 4 (boutiques, paquet v6)
- Quatre fichiers de `tools/lieux/commun/numeros/`, assemblés en une fois : `palais_003.py` (Les Deux Palais, Maison Bosc), `palais_005.py` (L'Annexe, tabac au rideau baissé), `palais_015.py` (Stratto, Le Soleil d'or sur le boulevard et le quai), `marche_neuf_006.py` (Souvenir's Factory . Paris). Relief compté une seule fois (B1326).
- Budgets au pire : 44 067 triangles, 27 appels, 1 236 692 octets, 17,3 Mio de textures (avant : 43 967, 25, 1 120 828, 13,9). Le 6, quai du Marché-Neuf compte pour 22 160 de ces octets (paquet bâti sans lui, puis avec).
- **À confirmer** : numéro de Stratto (11 ou 15) ; largeur de la devanture et des lettres du Soleil d'or côté quai (photo de 2022) ; numéro de Maison Bosc ; ses deux lignes du haut, illisibles sur les photos (« Costumes Robes », « sur mesure » : mots supposés) ; tabac du 5, fermé au registre en mai 2026 ; nom du 6, lu sur une photo d'avril 2025.
- Faible : à 8 m, « Les Deux Palais » et les lignes de Bosc restent fins et un peu flous ; vitrines peintes à plat.

## État après les arbres et la vie (paquet v7)
- Outil : `tools/lieux/commun/vie_cite.py`, activé par `style.vie_cite` (terrasses, bancs, réverbères du relevé, essences, gens). `penche` sur un lot d'arbres : pente la plus forte, en mètre par mètre de haut (`pencher`, `client/src/zones/inst.ts`), le pied fixe.
- **Terrasses** : Le Soleil d'or, côté quai, 10 chaises claires derrière une barrière basse à 2,6 m du mur, ouverte au milieu ; L'Annexe 12, Les Deux Palais 10, sur deux rangs. Toutes sont des sièges ; 1,75 m de trottoir libre au moins devant. (s) : nombre et écart des tables, barrière en toile verte. Les Deux Palais : le relevé du bâti avance de 2 m sur la façade dessinée, les tables sont donc à 2,5 m environ de la vitre.
- **Arbres** : à leur place du relevé, trois silhouettes (platanes ; peupliers et jeunes ; marronniers), inclinés et de tailles variées. Les deux arbres devant L'Annexe sont de jeunes platanes de 5 m, dessinés à tort en grand jusqu'à la v6 : à leur taille, ils découvrent les boutiques. Aucun n'est déplacé. Les platanes ne portent plus l'écorce tachetée de l'ancien modèle.
- **Mobilier** : 2 bancs de bois du relevé (les autres sont sur la berge, hors d'atteinte), réverbères du relevé à 6 m d'écart au moins, 10 vélos. Pas de bouquinistes : le relevé n'en donne pas de ce côté.
- **Gens** : 150, dont une file le long de la grille, des groupes, des promeneurs accoudés aux parapets. (s) : la file de la Sainte-Chapelle n'est pas dans le relevé.
- Budgets au pire, v6 puis v7 : triangles 44 067 / 43 402, appels 27 / 33, octets 1 236 692 / 1 132 788, textures 17,3 / 16,5 Mio. Vue entière (arbres et gens compris), sur les six vues : 36 à 47 appels puis 47 à 56, 53 698 à 76 945 triangles puis 68 612 à 91 226.
- Piège : le solide `zone-table` veut dire « table sous parasol », la caméra efface ce qui est dessus ; une table nue est un `zone-gueridon`.
- Faible : à contre-jour, les couronnes vues du boulevard sont sombres.

## À dessiner à la main (vu du brouillon ; 1 à 5 faits, 6 en volume)
1. Parapet, mur de quai, eau, berge : `tools/lieux/commun/quais.py` (matières `t111-quai`, `t38-seine`, candélabres, bouquinistes).
2. Pont Saint-Michel.
3. Grille dorée et cour du Mai.
4. Sainte-Chapelle et flèche, visibles par-dessus la grille.
5. Façades du Palais (sud, tourelle, boulevard, dôme) à la place des immeubles générés.
6. Tours de Notre-Dame et rose au bout du Marché-Neuf (décor lointain, avec `notredame`).

Non repris : palissades et bâche publicitaire de chantier vues côté quai, barrières de police, personnes. Places de stationnement posées à la main (`style.garees_main`, nouveau champ de `brouillon.py`).

## Sources
- OSM et Ville (relevé `lieu.py --releve`, données brutes hors dépôt).
- Wikipédia, « Sainte-Chapelle ».
- Panoramax (CC BY-SA, regardées, non versées) : quai `00f6d6d6-c3cf-48e1-bd6d-5e020bcbf0ec`, `b6273178-e3ef-43bd-95e7-bf9afe4b3635`, `c7a63f53-36a9-43f3-9846-eb6bed769d9f`, `c4f9cb07-8353-4867-8a28-a95166aee54d` (juil. 2025) ; grille et chapelle `89ad2aae-92c7-4695-9943-aad47184a1c6`, `b3d5ca51-9182-447b-b0dc-848b71b12d91` (oct. 2025), `000e5fb1-d8c0-46ee-9007-14255696d033`, `69baaa23-67bb-4973-b33e-97076a728e44` ; boulevard `46b8ddd9-5947-4041-ac06-f0c3a34efa1f` ; pont `752a5f6f-f5bc-43e9-993a-77aa726a6dc9` ; Marché-Neuf `528d6a17-546e-4bc3-af12-b84039b3fac6` ; face sud `74b24ae0-12a6-461d-9dd5-dccc2bcdbb3b`.
