// T361 : défauts vrais et connus des lieux. `max` : la valeur mesurée le 25 déc ; la règle échoue si elle la dépasse, et l'essai
// échoue aussi sur une ligne devenue inutile (défaut corrigé : la retirer).
export const EXCEPTIONS = [
  // T1120 : la caméra à pied n'est plus qu'à 2,6 m : elle reste sous la galerie ou le long du mur au lieu d'en sortir
  { zone: 'rohan', regle: 'camera-coupe', max: 42.3, raison: 'les piliers des galeries, longés par une caméra plus proche' },
  { zone: 'cardinet', regle: 'camera-coupe', max: 44.2, raison: 'façades longées par une caméra plus proche : 30 poses sur 680' },
  { zone: 'tuileries', regle: 'marche-poches', max: 1166.9, raison: 'enclos fermés par des solides, hors des pelouses déclarées (le plus grand en (220, -61), 830 m²) ; non vérifiés un à un' },
  // T499 : sa façade la plus proche est à 450 m du joueur quand il ouvre : 3,5 m d'écart y font trois points d'écran
  { zone: 'carrousel', regle: 'raccord', max: 76.5, des: 580, maxAvant: 0, raison: 'au-delà de 580 m de la porte (cour Napoléon) seulement : le Louvre lointain (T495) n\'a ni terrasse ni pyramides ; la vue du palais tirée du paquet `louvre` le remplace dès que `carrousel` ouvre' },
  { zone: 'fayette', regle: 'marche-mur-invisible', max: 7, raison: 'T996 : le kiosque de l\'Opéra, solide ici aussi ; la vue de remplacement (opera absent : chargement lent ou raté) n\'en dessine que la face nord. opera chargé, il est entier' },
  { zone: 'fayette', regle: 'vie-autos', max: 1, raison: 'les 53 premiers mètres sont le carrefour du grand magasin : aucune bordure droite où se garer' },
  { zone: 'louvre', regle: 'vie-autos', max: 4, raison: 'la cour Napoléon est à pied : voitures garées sur la place du Carrousel seulement, les deux premiers cinquièmes' },
  { zone: 'galerie', regle: 'raccord', max: 20, raison: 'le Louvre lointain (T495, recalé par T503 : même ligne à 0,25 m, même corniche) n\'a ni les pavillons en avant-corps du quai ni les socles et corniches en relief, que la règle prend pour le mur le plus proche' },
  { zone: 'rohan', regle: 'raccord', max: 20, raison: 'le pavillon de Rohan du Louvre lointain (T495) a des dômes de 24 m en retrait que l\'aile de ce paquet, au relevé, n\'a pas ; le nord de la rue, lui, est au même plan' },
  // T556 : les mêmes poses qu'avant le découpage (919 en tout contre 932), rapportées aux seules poses de la place
  { zone: 'madeleine', regle: 'camera-coupe', max: 47.1, raison: 'troncs et bord des façades des deux derniers mètres de la rue, au début de la place : 39,2 pour mille quand la rue était dans le même lieu' },
  { zone: 'madeleine', regle: 'raccord', max: 50, raison: 'maison d\'angle de l\'ouest (443 à 455), quatre étages au relevé, sous le faîte moyen du lointain : un seul mur commun ici, 3 % quand la rue était dans le même lieu' },
  { zone: 'pepiniere', regle: 'vie-autos', max: 3, raison: 'T585 : la rue de la Pépinière est à couloirs de bus, sans stationnement ; voitures garées rue de Rome et rue de l\'Arcade seulement' },
  // T609 (`docs/lieux/rues-liaison.md`, « Décision après T601 ») : un lieu à plusieurs portes peut passer 40 appels au pire endroit, 55 au plus, tant que chaque vue
  // mesurée à ses portes reste sous 150 appels et 350 000 triangles. La règle additionne les vues lointaines de tous ses voisins, que le jeu ne dessine pas avec leurs lieux
  { zone: 'madeleine', regle: 'budget-appels', max: 47, raison: '39 maillages et lots du paquet, 7 de l\'annexe du boulevard Malesherbes, 1 (la barrière) de celle de la rue de Sèze ; les vues de remplacement de la rue Tronchet (7) et de la rue Royale (8) ne se dessinent pas quand ces rues sont là' },
  // T673 (`rues-liaison.md`, « sansPlace à la porte ») : vu des deux côtés de la porte, en (-60 ; 514,3) et (-70,3 ; 522,8), tourné vers la rue Royale
  { zone: 'malesherbes', regle: 'catalogue', max: 1, raison: 'sansPlace de madeleine à la porte du lien : vers la rue Royale, les façades de la place de la Madeleine ferment la vue des deux côtés de la porte, rien de la Concorde ne s\'y voit paraître ni partir (112 puis 84 appels) ; reste la grue de l\'horizon de la place, au-dessus du boulevard' },
  // T709 : le même cas à la porte de la rue de Sèze ; de là, vers le sud, le front est de la place ferme la vue
  { zone: 'vignon', regle: 'catalogue', max: 1, raison: 'sansPlace de madeleine à la porte de la rue de Sèze : la rue sort au nord-est, derrière l\'église et le front est de la place, la Concorde ne s\'y voit pas' },
  { zone: 'havre', regle: 'budget-appels', max: 44, raison: 'T708 : lieu à quatre portes ; 39 du paquet (raccords de la gare et de la rue d\'Amsterdam compris), 5 de l\'annexe de la rue de la Pépinière, dessinés à moins de 150 m de sa porte' },
  { zone: 'augustin', regle: 'budget-appels', max: 43, raison: '36 du paquet, 6 de l\'annexe du boulevard Malesherbes, dont ses houppiers et ses troncs (2) : sans eux le boulevard lointain était nu ; T679 : 1 pour la barrière de la rue de la Pépinière, à moins de 43 m de sa porte' },
  { zone: 'georgev', regle: 'vie-autos', max: 1, raison: 'T624, comme `elysees` (T619, propriétaire) : l\'avenue n\'a pas de stationnement ; les voitures garées sont dans les rues de côté, la dernière (rues Balzac et Galilée) à 311 m de la porte, aucune au-delà' },
  { zone: 'etoile', regle: 'budget-triangles', max: 67752, raison: 'T1341 (+ 167 : le sol de `georgev`, plus finement découpé depuis T1307, dans le retour) ; T702, accord du propriétaire, 29 déc. (72 000 triangles et 48 appels au plus, pour ce lieu seulement) : les fronts des hôtels des Maréchaux en relief, à sept et quatorze travées, une lucarne par travée, et les murs nus du bout des avenues habillés' },
  // le plafond accordé, pas la mesure ; notredame seul (essai `t993-notredame.test.mjs`)
  { zone: 'notredame', regle: 'budget-triangles', max: 80_000, raison: 'T993, exception du propriétaire, 30 déc. : « pour cet endroit précis, pour ce monument, on peut monter jusqu\'à 80 000. Mais c\'est exceptionnel. »' },
  { zone: 'champs', regle: 'budget-triangles', max: 60033, raison: 'T689, accord du propriétaire, 27 déc. (69 000 triangles au plus par lieu pour cette PR) : les fronts lointains du Rond-Point, qui ferment l\'horizon tant que sa porte n\'est pas ouverte' },
  { zone: 'rondpoint', regle: 'budget-appels', max: 42, raison: 'T685 et T689, accord du propriétaire, 27 déc. (46 appels au plus par lieu pour cette PR) : la barrière `porte-elysees` et les six maillages `loin-elysees-*` de la porte ouest, cachés dès qu\'`elysees` se montre' },
  { zone: 'elysees', regle: 'budget-appels', max: 43, raison: 'T685 et T686, accord du propriétaire, 27 déc. (46 appels au plus par lieu pour cette PR) : le lieu a deux portes, donc deux barrières, le repli de `rondpoint` (6 maillages) et la vue lointaine de `georgev` (6), qui ne se dessinent jamais ensemble avec le voisin qu\'ils remplacent' },
  { zone: 'elysees', regle: 'vie-autos', max: 1, raison: 'T619 (propriétaire) : l\'avenue n\'a pas de stationnement ; huit voitures garées dans les rues de côté seulement, la première à 158 m de la porte' },
  // T692 : la rue de Castiglione entre la rue de Rivoli et la porte de `vendome` (`docs/lieux/vendome.md`)
  { zone: 'rivoli', regle: 'marche-mur-invisible', max: 26, raison: 'T692 : rue de Castiglione, les arcades des deux côtés ne sont pas ouvertes au marcheur (aire au nu des piles) ; au milieu de chaque arc, deux cases sont à plus de 1,2 m d\'une pile. Galeries à ouvrir : B1004' },
  // T787, étape 4 : 206 ifs taillés au milieu de pelouses où l'on marche ; vu en jeu, dos à un if de 5 m : il s'ouvre en entier (`decor/devant.ts`), rien ne flotte
  { zone: 'invalides', regle: 'camera-masse', max: 38.9, raison: 'les ifs hauts du relevé (5 m, 3,9 m de large) comptent comme des blocs ; 4,4 pour mille avant eux ; la caméra dans un if ne le voit pas, le joueur reste en vue' },
  { zone: 'invalides', regle: 'camera-coupe', max: 48.6, raison: 'le feuillage des mêmes ifs : 19,4 pour mille avant eux' },
];
