# Place Vendôme (lieu `vendome`)

Demande du propriétaire, 27 décembre 2026 : « Et mettre en place place Vendôme ». Lieu enfant de `rivoli`, par la rue de Castiglione ; cadre d'essai x 340 à 570, y 240 à 570 (repère du jeu), colonne vers (453 ; 464). Marche à suivre : compétence `ajouter-un-lieu`. Branche : celle de la session (pas de `lieu-vendome` : la session ne pousse sur aucune autre), une seule fusion à la fin.

| Tâche | Étape | État |
|---|---|---|
| T657 | Relevé, commerces, premier brouillon (`horsJeu`) | fait, à relire |
| T658 | Volumes, lumière, sol ; B929 : ordonnance vraie (nombre d'étages et corniche mesurée) | fait, à relire |
| T659 | Façades de Hardouin-Mansart, vitrines et enseignes inventées | fait, à relire |
| T660 (Vendôme) | Colonne et bas-reliefs, autres notables | fait, à relire |
| T690 | Seconde passe des façades : ombres, bronze, stores, vitrines en volume ; puis recompte sur photo, étages, lucarnes, frontons, B933 | fait, à relire ; reste : fente au pied des frontons (B998), noms à chercher un par un (B999) |
| T691 | Vie : passants, voitures garées, mobilier ; toits (B998) | en partie, à relire ; reste : voitures garées et tour en voiture, fente des frontons à regarder de près, essai `t658` rouge |
| T692 | Première moitié : lointain découpé (`vendome-loin`), lieu à voitures, ardoise, essai `t658` ; seconde moitié : raccord à `rivoli`, ouverture | à relire ; lieu en jeu ; bande bleue des frontons non corrigée (non tentée en seconde moitié) ; restes : B1004, B1005 |
| T693 | Relecture unique, puis corrections | corrections faites, à relire ; restes : B1006 (ressaut de l'aire à y 233), B1007 (bande bleue des frontons), B1008 (feu et borne de la rue de la Paix), B1009 (noms de la carte) |

## T657 : brouillon (27 déc.)

Relevé : `docs/details-vendome.md`, commerces : `docs/details-vendome-commerces.md`, notables : `tools/lieux/vendome/notables.json`. `vendome-v1` : 809 360 octets (39 %), 602 399 téléchargés (38 %), 20 522 triangles au pire (34 %), 9 appels (23 %), 16,0 Mio de textures (67 %, feuille de sol réduite à 768 × 1152).

**Reste au raccord (T692)**
- Porte (422 ; 242) : plus au sud, à moins de 210 m et en vue de celle de `rohan`. Il faut que l'aire de `rivoli` monte la rue de Castiglione jusque-là (version de `rivoli` à monter). Essai avec une porte à y 194 : refusée.
- Fait en T692 (première moitié) : les îlots de `lointain-ville` partent avec `vendome-loin`, et `rivoli-loin` est dans `remplace`. Restent la porte, la vue lointaine de la colonne depuis `rivoli` et le repli (plus bas).
- La rue de Castiglione est aussi fermée vers 100 m de Rivoli par un îlot du lointain (`rivoli-loin`) : fait en T692, la colonne se voit de `rivoli`, regardé de nouveau en B876.
- D'où quatre lignes `vendome` dans `client/test/lieu/exceptions.mjs`, à retirer au raccord.

## T658 : volumes, lumière, sol (27 déc.)

Constructeur `vendome` (`tools/lieux/commun/vendome.py`, sous-classe de la croisée) ; `style.repere` [422, 242, 82,13] et `style.aire` à la main (huit boîtes, dont quatre tournées de 45° pour les pans coupés, à 0,3 m des murs) : la barrière `porte` est bâtie. Essai : `client/test/t658-vendome.test.mjs`.

- **Une seule ordonnance** sur les dix fronts de l'octogone (`style.ordonnance.fronts`, la place à droite du sens, genre `L` grand côté, `C` pan coupé, `D` demi petit côté ; bouts `o` angle de l'octogone, `r` entrée de rue) : arcades à refends de 2,7 m, vitrage au fond (0,4 m) avec la traverse de l'entresol, deux étages sous pilastres, entablement, corniche à 20,5 m, comble brisé, une lucarne par travée, frontons nus sur les avant-corps à colonnes engagées. 110 travées de 4,0 m ; comptes et niveaux : `docs/details-vendome.md`. Les fronts ordinaires du relevé qui donnent sur la place ou sur l'axe sont retirés du brouillon ; leurs immeubles gardent leur ombre.
- **Rues de l'axe** : fronts à arcades (`front_de_rue`) à l'égout de chaque rangée (18 à 22 m), 22,5 m de façade à façade. La galerie n'est pas ouverte : l'arcade est vitrée au nu du mur.
- **Sol** : pavés partout où le relevé met une chaussée, dalles ailleurs, bornes tous les 6 m ; emprise de la colonne (dalle de 14 × 14 m, 0,45 m, solide, rien dessus : T660 (Vendôme)) ; deux trémies du parking dans l'axe, fermées (4,6 × 17 m, 0,95 m, solides).
- **Pour T659** : tout front passe par `Ordre` (`suite`, `support`, `fronton`, `comble`) et `vitrage` ; les pièces de l'atlas sont celles de `facade_gare.py`.

| Mesure du paquet | v1 (T657) | v2 (T658) | Plafond de l'étape |
|---|---|---|---|
| Octets | 809 360 | 866 076 | 1 000 000 |
| Téléchargés | 602 399 | 643 637 | |
| Triangles au pire | 20 522 | 25 686 | 26 000 |
| Maillages (appels) | 9 | 10 | 12 |
| Textures | 16,0 Mio | 15,6 Mio | 18 |

**Limites**
- Vitrage des arcades : un aplat sombre en v2 ; devantures peintes en T659.
- Niveaux intermédiaires estimés (voir le relevé) ; demi petits côtés non comptés sur photo.
- Trémies : position prise au bout des deux voies « Accès Parking » du relevé, forme à l'estime, jamais comparée à une photo. Bordures de trottoir du brouillon gardées (pas de sol à niveau).
- Trois cases d'arrêt sans dessin à l'angle nord-ouest (`exceptions.mjs`, B933). Aucun temps d'image mesuré, rien vu sur iPhone.

## T659 : façades, vitrines, enseignes (27 déc.)

`tools/lieux/commun/vendome_decor.py` (pièces peintes, liste des commerces) et `vendome.py`. Essai : `client/test/t659-vendome.test.mjs` (rouge sur `vendome-v2` : 3 essais sur 4). Aucune texture, aucun appel, aucun programme de plus.

- **Pierre blonde** : gain des trois matières des murs (`MIEL` 1 ; 0,95 ; 0,85 au soleil, `MIEL_OMBRE` 1 ; 0,93 ; 0,78 à l'ombre, sur le renvoi), relief en `CLAIR_V`, `PIERRE_V`, renvoi chaud du relief à l'ombre.
- **Atlas** : les pièces sont peintes dans la moitié basse de l'atlas des murs (0 à 24 m). Les bouts de façade isolés des rues voisines la lisaient : leur dessin est réduit de moitié dans un coin (`tasser`), leurs coordonnées suivent (deux fois moins de points de texture sur ces seuls pignons). À savoir pour le raccord à `rivoli` (T692) si un repli lit cet atlas.
- **Arcades** (`arcades`, `vitrage`) : refends fins (six assises de 0,42 m par rang, filant du trumeau à l'écoinçon), fond peint 1,25 fois plus fin que le mur, six modèles par métier (bustes, écrins, montres, mode, malles et flacons, voilages sombres) : menuiserie vernie, vitrine éclairée sur fond soutenu, impostes, châssis de l'entresol à petits bois dans le cintre ; traverse en relief, agrafe peinte sur sa clef. Renfoncement de 0,4 m, comme en v2.
- **Étages** : chapiteau corinthien peint sur un bloc évasé, cadre des croisées du premier, dalle de balcon et garde-corps de fer peint, œil-de-bœuf peint, tympan peint (rinceaux, gloire, cartouche nu : aucune armoirie ni figure).
- **Commerces** : chaque commerce de la liste prend l'arcade la plus proche de sa position au relevé (`attribuer`, à moins de 9 m d'un front) ; rang P : deux arcades, store et plaque sur chacune ; rang M : une arcade et sa plaque. Plaque de 2,4 × 0,29 m sur la traverse, lettres de la police incluse dans Pillow, capitales sans accent. 37 arcades de commerce, 26 noms, 40 plaques. Hôtel : sept arcades à store blanc, « Grand Hôtel Gramont » sur trois (`ordonnance.hotel`) ; Chancellerie : cinq arcades sans commerce, une plaque sans texte (`ordonnance.chancellerie`).

| Mesure du paquet | v2 (T658) | v3 (T659) | Plafond de l'étape |
|---|---|---|---|
| Octets | 866 076 | 836 396 | 1 450 000 |
| Téléchargés | 643 637 | 621 316 | 1 150 000 |
| Triangles au pire | 25 686 | 28 404 | 42 000 |
| Maillages (appels) | 10 | 10 | 20 |
| Textures | 15,6 Mio | 15,6 Mio | 21 |

**Limites**
- **Galerie de la rue de Castiglione non ouverte**, et pas de renfoncement profond : essayé à 1,5, 0,75 et 0,5 m, le marcheur s'arrête devant un vide (`marche-mur-invisible` : 142, 127, 22 cases) ; resté à 0,4 m. L'ouvrir demande l'aire, les piles en solides, la voûte et un mur de fond (B991).
- Enseignes : lisibilité à 8 m non vérifiée (captures de 600 points de large) ; une seule police, les genres (fines, grasses, espacées, penchées, minuscules) ne sont que des variantes. Devantures par métier, pas par commerce : un rang P se distingue par sa plaque, son store et ses deux arcades. Teintes à l'estime.
- Rue Saint-Honoré et rues voisines : fronts ordinaires du brouillon, douze commerces de la liste sans devanture (`details-vendome-commerces.md`).
- Stores blancs à l'ombre : gris bleuté. Arcades sans commerce : voilages sombres répétés. Ombres portées en dents de scie entre les arcades du pan coupé nord-est, déjà en v2 (B990).
- Chapiteaux, balcons, œils-de-bœuf et tympans : vus seulement de loin (vue large) ; aucune capture de près.
- Travées des demi petits côtés et niveaux : non recomptés sur une photo de face (B934 reste ouvert). Trois cases d'arrêt de l'angle nord-ouest : cause non cherchée (B933 reste ouvert).
- Aucun temps d'image mesuré, rien vu sur iPhone, aucune suite de rendu.

## T660 (Vendôme) : colonne et entrées (27 déc.)

`tools/lieux/commun/colonne_vendome.py` et `vendome.py` (`_matieres`, `pieces_du_sol`, `p_chancellerie`, `p_entree_hotel`). Essai : `client/test/t660-vendome.test.mjs` (rouge sur `vendome-v3` : 6 essais sur 6). Aucun programme de plus ; une image et une matière dérivée de plus.

- **Proportions** recalées sur deux photos (`docs/details-vendome.md`) : dé de 5,9 m, corniche à 6,9 m, fût de 3,66 m à 3,24 m, 22 tours de 1,22 m, chapiteau à 34,54 m, plate-forme à 36,3 m, lanternon à dôme, statue jusqu'à 44,3 m.
- **Fût et dé** : un maillage cuit `vendome-colonne` sur `z-colonne` (matière des murs, gain 0,72, image `colonne` de 1024 × 768). Le fût est une bande en hélice : chaque tour lit l'une des quatre frises de l'image (soldats en marche, cavaliers, canons, enseignes, remparts, cordon torsadé au pied), peintes en bas-relief à partir de hauteurs dessinées. L'abscisse de l'image est l'angle autour du fût : le gain du côté à l'ombre y est cuit colonne par colonne (rapport des matières `z-mur-dos` et `z-mur`) ; les quatre faces du dé ont chacune leur panneau de trophées, la porte et la table d'inscription au sud.
- **Bronze** : copie `i-colonne` sur `vcMetal` (moulures, tore, aigles et guirlandes, chapiteau, garde-corps, lanternon, statue, grille basse au bord de la dalle), modèle `colonne-loin` au-delà de 45 m (marge de 2 m du moteur) : ni grille ni guirlandes, moitié moins de pans, statue réduite, même silhouette à 12 cm près (essai). La statue est la figure drapée `pericles` de `figures.py`, mise à 3,7 m.
- **Pourquoi le fût n'a pas de modèle de loin** : la place ne copie aucune forme sur la matière des murs (« matériau sans forme instanciée »), une copie à niveaux lierait un programme. Le fût reste un seul maillage de 24 pans par tour.
- **Ombre** : cinq polygones empilés (`ombre_poly` : dé, fût, plate-forme, lanternon, statue), vus sur capture depuis l'est. **Marches** de granit sous le dé. L'emprise pleine de 14 × 14 m de T658 est gardée telle quelle.
- **Chancellerie** (`pieces` de la fiche, `chancellerie`) : deux drapeaux tricolores sur les trumeaux de la porte, neuf potelets noirs à chaîne devant l'avant-corps (chaînes pleines, ouvertes devant la porte). **Hôtel** (`entree_hotel`) : marquise sombre à liseré clair sur deux hampes, tapis rouge, deux buis en bac.

| Mesure du paquet | v3 (T659) | v4 (T660 (Vendôme)) | Plafond de l'étape |
|---|---|---|---|
| Octets | 836 396 | 1 173 836 | 1 500 000 |
| Téléchargés | 621 316 | 874 810 | 1 200 000 |
| Triangles au pire | 28 404 | 33 720 | 44 000 |
| Maillages (appels) | 10 | 13 | 20 |
| Textures | 15,6 Mio | 19,6 Mio | 21 |

**Limites**
- **Frontons** : ni armes ni mascarons sculptés ; les tympans peints de T659 restent (B992). Plaque de la Chancellerie toujours sans texte, pas de porte cochère propre : les lignes « Hôtel de Bourvallais », « Ministère de la Justice » et « Hôtel de Gramont » de `notables.json` restent « à faire » ; seule la colonne passe à « fait ».
- Reliefs : des figures types répétées (quatre frises pour 22 tours, la même au-dessus d'elle-même tous les quatre tours), raides de près ; lus comme des soldats sur une capture à 21 m en double définition, jamais regardés à 8 m ni en levant la caméra (la caméra du jeu ne monte pas : de 12 m on voit le dé, pas le fût). Lumière des reliefs peinte, la même de tous les côtés.
- Aigles sommaires (cinq volumes lisses), statue sans laurier, globe ni épée ; son sens et le côté de la porte sont estimés. Marquise de l'hôtel mince, potelets peu visibles à 15 m.
- Depuis la rue de Castiglione (150 m) : la silhouette ferme la rue sur capture, blocs `lointain-ville` masqués à la main pour la prise (non commis) ; en jeu ils restent devant jusqu'à T692. La colonne n'est pas vue depuis `rivoli` (T692).
- Aucun lieu n'est ouvert hors du jour (T190). Textures à 19,6 Mio sur 21 : il reste 1,4 Mio pour T691.
- Aucun temps d'image mesuré, rien vu sur iPhone, aucune suite de rendu ; bascule à 45 m non regardée image par image (marge du moteur, `zones-moteur.test.mjs`).

## T690 : seconde passe des façades (27 déc.)

`tools/lieux/commun/vendome_vitrines.py` (neuf : les étalages en volume), `vendome.py` (`degager`, `vitrage`), `vendome_decor.py` (`_clos`, `fond_de`), `colonne_vendome.py` (teintes). Essai : `client/test/t690-vendome.test.mjs` (rouge sur `vendome-v4` : 4 essais sur 4). Aucun appel, aucune texture, aucun programme de plus. Trois points de la commande sur sept sont faits ; les quatre autres sont listés plus bas.

- **Ombres en dents de scie (B990) : cause trouvée et ôtée.** L'ombre d'un immeuble est faite de boîtes droites de 4 m de large dans le repère du lieu ; devant un mur en biais ou à peine tourné, elles dépassaient du nu du mur, qui se lisait à l'ombre de son propre immeuble. Mesuré sur `vendome-v4` : 12 % de l'aire du pan coupé nord-est (les dents de scie) et, non remarqué jusque-là, le grand côté est, face au soleil, éteint sur 77 % de sa longueur. `Vendome.degager` recoupe toute boîte qui entre dans le couloir d'un front (de 0,35 m derrière le nu à 10 m devant) en bandes de 0,25 m. Après : aucun point à l'ombre sur le pan coupé, 2 points sur 216 au pied du grand côté (sonde tous les 0,5 m, à 2, 5, 10 et 16 m de haut). Vaut pour les dix fronts de la place et ceux des deux rues de l'axe ; les façades ordinaires des autres rues gardent leurs boîtes.
- **Bronze de la colonne** : (66, 108, 98) devient (78, 94, 84), les saillies (122, 136, 122), les creux (9, 12, 11) ; dans l'image, la rampe va des 4 % de points les plus creux (presque noirs) au 80e centile des hauteurs. Saturation moyenne des sommets du bronze : 0,61 en v4, sous 0,45 en v5 (essai).
- **Stores** : pente raidie (0,86 m de chute pour 0,92 m d'avancée) : le dessus n'est plus lu comme un sol par le relief, il reçoit le renvoi chaud à l'ombre, plus un gain propre (`STORE_OMBRE`). Sur capture, les stores de l'hôtel (côté ouest, à l'ombre) sont blanc cassé ; jugé à l'œil, pas mesuré.
- **Vitrines en volume** : chaque arcade à commerce ouvre, dans la baie de sa pièce peinte, une niche de 0,5 m derrière le vitrage (le mur de fond des façades recule, `profonds`) : fond à la teinte de l'enseigne ramenée à une valeur moyenne, sol sombre, rampe claire, un cône de lumière chaude derrière chaque socle, un à trois objets (buste, écrin, montre sur coussin, flacon, malles, mannequin de couture). La composition vient du nom (trois dispositions, en miroir ou non) ; la seconde arcade d'un rang P prend la suivante : c'est la vitrine propre que demande `enseignes.md`. Plus aucun objet peint à plat.
- **Arcades sans commerce** : six fermetures peintes, une par fond (voilage ivoire, volets de chêne à panneaux, store baissé à mi-hauteur, rideaux ouverts sur une lampe, voilage gris-bleu sous lambrequin, voilages sombres), qui tournent de cinq en cinq : deux voisines diffèrent. Hôtel : voilage ivoire d'un bout à l'autre ; Chancellerie : voilages sombres.

| Mesure du paquet | v4 (T660 (Vendôme)) | v5 (T690) | Plafond de l'étape |
|---|---|---|---|
| Octets | 1 173 836 | 1 122 912 | 1 500 000 |
| Téléchargés | 874 810 | 835 858 | 1 150 000 |
| Triangles au pire | 33 720 | 36 125 | 44 000 |
| Maillages (appels) | 13 | 13 | 18 |
| Textures | 19,6 Mio | 19,6 Mio | 21 |

**Non fait dans cette passe**
- Étages regardés de 8 et 15 m (cadres, chapiteaux, balcons, lucarnes) et frontons sculptés (B992) : rien de changé.
- Recompte des demi petits côtés et des niveaux sur une photo de face (B934) : non fait, `details-vendome.md` inchangé.
- Noms inventés : aucune recherche de plus (seuls Quartelier et Balgar ont été cherchés, en T659) ; lisibilité des enseignes à 8 m : toujours pas vérifiée en double définition.
- B933 (trois cases d'arrêt) : cause non cherchée, l'exception reste. Galerie de la rue de Castiglione (B991) : hors de cette passe.

**Limites**
- Niches sans vitre ni reflet : on lit une niche ouverte. Leur lumière est cuite (ombre et renvoi chaud), la même sur tous les côtés ; non regardée la nuit.
- Objets en prismes de six pans, lus comme bustes, écrins et mannequins sur une capture de 844 points de large, le héros à 6 m du mur ; jamais regardés de plus près. Cônes de lumière : des trapèzes à bord net.
- Rang P : teinte et composition propres, pas de décor propre à chaque maison. Boutiques des deux rues : niche tassée (arcade de 5,3 m), vue sur aucune capture.
- Aucune porte cochère (29 passages au relevé) : les volets de chêne en tiennent lieu.
- Captures logicielles, blocs `lointain-ville` masqués à la main pour les prises (non commis). Aucun temps d'image mesuré, rien vu sur iPhone, aucune suite de rendu, vitest entier non lancé.

## T690, seconde moitié : étages recomptés, lucarnes, frontons, B933 (27 déc.)

`vendome.py` (`Ordre.suite`, `fronton`, `comble`, `_vers`), `vendome_decor.py` (`haut`, `_lettres`, `CHANCELLERIE`), fiche (`style.aire`, version 6). Essai : `client/test/t690b-vendome.test.mjs` (3 essais ; rouges sur `vendome-v5` par construction, non relancés sur l'ancien paquet). Aucun appel, aucune texture, aucun programme de plus.

- **Recompte sur une photo de face (B934, fait)** : `docs/details-vendome.md`, « Recompte ». Demi petit côté : 9 travées comptées (le compte estimé tenait). Niveaux recalés : croisées du premier de 8,1 à 12,5 m (11,9 avant), du second de 14,0 à 16,9 m (13,4 à 16,0), chapiteaux jusqu'à 17,7 m (17,2) ; clef, bandeau et corniche inchangés.
- **Étages** : croisées du second en retrait de 0,2 m dans un cadre de 0,1 m (elles étaient peintes à plat) ; balcon de 2,6 m par travée (2,0 m avant), fer peint sur fond de pierre aux deux bouts, un soleil doré au milieu de chaque garde-corps (photo).
- **Lucarnes** : corps de pierre de 1,9 m, ailerons au pied (3,0 m en tout), fronton cintré à trois pans et sa toiture ; croisée haute (pointe à 23,85 m) et œil-de-bœuf (23,3 m) une travée sur deux.
- **Frontons (B992)** : rampants en relief (face, sous-face sombre, dessus d'ardoise, 0,45 m devant le tympan), tympan peint sur un fond plus soutenu, écu en saillie de 0,2 m aux armes de France (trois fleurs de lis sous une couronne, domaine public). Le fond du tympan est maintenant une face du mur : jusqu'en v5 le triangle uni ne se voyait pas, on lisait une bande noire sous la pièce peinte (vu sur les captures d'avant).
- **Chancellerie** : l'arcade du milieu de l'avant-corps prend une porte de chêne à panneaux et une plaque à lettres d'or « Chancellerie » (nom du métier, rien d'autre). Reconnue sur capture à 12 m par ses drapeaux, sa porte, ses potelets à chaîne : « Hôtel de Bourvallais » et « Ministère de la Justice » passent à « fait » dans `notables.json`. Les autres lignes restent « à faire ».
- **Enseignes** : plaque de 2,6 × 0,32 m (2,4 × 0,29), lettres à 72 % de sa hauteur (56 %). Sur capture en double définition, le héros à 8 m : lettres grasses ou claires sur fond soutenu lues (deux noms), lettres fines grises sur plaque blanche à peine ; plaque de la Chancellerie non lue à 12 m.
- **Noms** : « Grand Séquoia » (même tournure que la marque) devient « Séquoia & Cie ». Douze noms cherchés en deux recherches groupées, aucun commerce trouvé ; le détail et la liste des noms non cherchés sont dans `details-vendome-commerces.md`. Quatre noms sont ceux de la rue Royale (`commerces.md`) et ne changent pas ici.
- **B933 (fait, exception retirée)** : les trois cases étaient une poche à l'intérieur de l'aire, là où le bord ouest de la boîte des petits côtés et le bout de la boîte tournée du pan coupé nord-ouest se croisent à moins d'un rayon de marcheur (cause déduite du plan, non prouvée autrement). Bord ouest reculé de -47,3 à -47,6 m : 1 case à -47,4 et à -47,5, 0 à -47,6.

| Mesure du paquet | v5 (T690) | v6 (T690, seconde moitié) | Plafond de l'étape |
|---|---|---|---|
| Octets | 1 122 912 | 1 152 000 | 1 400 000 |
| Téléchargés | 835 858 | 857 051 | 1 050 000 |
| Triangles au pire | 36 125 | 38 656 | 43 000 |
| Maillages (appels) | 13 | 13 | 16 |
| Textures | 19,6 Mio | 19,6 Mio | 21 |

**Limites**
- **Fente bleue au pied des six frontons** (environ 0,3 m de haut, entre la corniche et le tympan, sous un filet noir) : déjà là en v5 sous la bande noire, cause non trouvée (B998). Vue de 57 et de 75 m.
- La caméra du jeu ne monte pas : à 8 et à 15 m du mur on ne voit que les arcades et le bas des balcons ; étages, lucarnes et frontons ne sont jugés que de 40 à 75 m. Chapiteaux jamais vus de près ; pilastres cannelés alors que la photo les montre lisses (à numéroter).
- Écu et fleurs de lis : une douzaine de points à 57 m, on lit un cartouche, pas des armes. Aucun mascaron. Lucarnes : la photo commence et finit par une croisée sur le demi petit côté ; l'alternance du modèle part du rang du front, non comparée front par front.
- Ouverture des arcades gardée à 2,7 m (2,5 m lus sur la photo, à 0,2 m près). Porte de la Chancellerie : les volets de chêne des autres arcades, pas une porte bleue à deux vantaux.
- Angle sud-ouest : la boîte élargie pour B933 passe à 0,11 m du plan du pan coupé en un point (0,3 m ailleurs), calculé, pas regardé en jeu.
- Cônes de lumière des vitrines : inchangés, bord net. Captures logicielles, blocs `lointain-ville` masqués à la main (non commis). Aucun temps d'image, rien sur iPhone, aucune suite de rendu, vitest entier non lancé.

**Arriéré de T690**
- B994 : boîtes d'ombre qui dépassent du nu d'un mur en biais dans les autres lieux (`degager` ne vaut qu'ici).
- B995 : portes cochères non dessinées (29 passages au relevé).
- B996 : vitre, reflet et allure de nuit des niches des vitrines.
- B997 : `zones.md` est plein ; le piège des boîtes d'ombre n'est écrit que dans ce fichier.
- B998 : fente bleue au pied des frontons, cause à trouver (pistes : bandeau à denticules de la corniche, dessous des toitures du fronton).
- B999 : noms inventés à chercher un par un, puis au registre des marques à la main.

## T691 : toits, mobilier du relevé, gens placés (27 déc.)

`tools/lieux/commun/vendome_mobilier.py` (neuf : le candélabre et son modèle de loin), `vendome.py` (`comble`, `fronton`, `le_long`, `meubler_rue`, `rendre`, `_matieres`), fiche (version 7), `client/test/lieu/exceptions.mjs`. Essai : `client/test/t691-vendome.test.mjs` (5 essais). Sur le paquet d'avant (`vendome-v6`, même essai lancé dans une copie de travail du commit précédent) : `❯ test/t691-vendome.test.mjs (5 tests / 4 failed) 486ms`. Passe arrêtée à la limite d'appels : trois points de la commande sur six ne sont pas faits, listés plus bas.

- **Carrés bleus sous les lucarnes (B998, en partie)** : ce n'est pas un trou. Une sonde à rayons (premier essai de `t691`, quatre points de vue par point visé, de 0,05 à 2 m au-dessus de l'égout, tous les 0,25 m) trouve une face tournée vers l'œil derrière chaque rayon, déjà sur `vendome-v6` : cet essai-là passe donc aussi sur l'ancien paquet. Les carrés étaient les pièces peintes des lucarnes (croisée et œil-de-bœuf), posées sur la matière vitrée des murs (`t38-vitres`) ; elles sont remplacées par une baie en relief (vitre sombre, petits bois de pierre). Sur la planche d'après (600 points par vue), plus aucun carré bleu ne se voit sous les lucarnes ; pas regardé de plus près, et la raison pour laquelle ces pièces se lisaient bleues n'est pas établie (l'image et le masque de l'atlas y sont de la pierre sous la vitre).
- **Fente au pied des frontons** : une bande de pierre ferme le dessous du tympan (de 20,05 à 20,5 m, au nu du tympan). Non vérifiée : à 600 points par vue on ne distingue pas le pied des frontons. Le fond du tympan reste une face de l'atlas (le passer en relief faisait tomber `t658`).
- **Ardoise** : (86, 82, 84) devient (128, 134, 150). Sur capture elle reste très sombre, bleu nuit plutôt que noire ; non mesurée, pas comparée au `#4d4744` de la photo.
- **Candélabres** : modèle noir de 5,9 m à cinq lanternes (une en tête, quatre en croix), copié sur `vcFlat-efface` aux points lumineux du relevé qui tombent dans l'aire : 44 copies, chacune avec son solide `zone-reverbere` de 0,3 m et son ombre ; modèle de loin au-delà de 45 m (fût à trois pans, mêmes lanternes aux mêmes places, 74 triangles au lieu de 128). Les 55 points du relevé de la rue de Castiglione sont au nu des façades (lanternes des arcades), hors de l'aire : non dessinés.
- **Bornes** : 65 cylindres d'acier gris de 0,6 m aux potelets du relevé, solide de 0,13 m ; les bornes de pierre à boule noire, les candélabres de rue, les corbeilles, le kiosque et la colonne d'affichage génériques ne sont plus posés (`le_long` rend une liste vide pendant la pose du mobilier). Une corbeille, celle du relevé. 9 points du relevé sans place (sur la chaussée ou trop près d'une autre pièce). Potelets à chaîne de la Chancellerie : ceux de T660 (Vendôme), inchangés. Aucun arbre, aucun banc.
- **Gens placés** (`vie.gens`, 17) : un portier devant l'entrée de l'hôtel, tourné vers la place, et deux personnes devant une vitrine sur trois, tournées vers elle. Les passants automatiques tenaient déjà toute la profondeur (règle `vie-gens`).
- **Exceptions** `marche-corps` et `marche-genou` : 839 et 683 cases (808 et 660 avant). Ce sont les mêmes blocs `lointain-ville` ; cause supposée, non prouvée : les cases libérées par le kiosque et les bornes ôtés.

| Mesure du paquet | v6 (T690) | v7 (T691) | Plafond de l'étape |
|---|---|---|---|
| Octets | 1 152 000 | 1 131 696 | 1 450 000 |
| Téléchargés | 857 051 | 842 328 | 1 080 000 |
| Triangles au pire | 38 656 | 40 702 | 46 000 |
| Maillages (appels) | 13 | 15 | 19 |
| Textures | 19,6 Mio | 19,6 Mio | 21 |

**Non fait**
- **Voitures garées et tour en voiture** : le catalogue dit `pietons`, et `garer` ne pose alors aucune voiture. Il faut passer la zone en zone à voitures, poser les berlines (`garees_lignes` ou les bords de trottoir), puis conduire par script autour de la colonne dans les deux sens. Rien de cela n'est commencé.
- **Bordures** : gardées. Le moteur lie la hauteur du sol aux polygones `trottoirs` (`shared/world.ts`, T190) ; sans eux les passants prennent toute l'aire, chaussée comprise. Un sol à niveau demande un changement du moteur.
- **Nuit** : rien de fait, rien regardé. Aucun halo de lanterne pour un paquet n'a été trouvé dans `client/src/zones/` (recherche rapide, non concluante).
- **`t658`, « une seule corniche à l'égout mesuré »** : rouge sur les quatre demi petits côtés (2 sommets comptés à 20,5 m, 4 attendus). Il passait sur `vendome-v6` : cassé par cette passe, cause non trouvée.

**Limites**
- Lanternes : le verre se lit sombre sur capture, pas clair. Bascule du candélabre à 45 m non regardée image par image (marge de 2 m du moteur). Corbeille : le modèle vert générique.
- Captures logicielles de 600 points par vue, blocs `lointain-ville` masqués à la main (non commis). Aucun temps d'image, rien sur iPhone, aucune suite de rendu, vitest entier non lancé.

**À numéroter**
- B1000 : sol à niveau sur une place sans marche (drapeau de zone pour des dalles sans hauteur).
- B1001 : lanternes des arcades de la rue de Castiglione (55 points au relevé).

## T692, première moitié : lointain découpé, voitures, fronton, ardoise (27 déc.)

`client/src/decor/vendome-loin.ts` (neuf), `decor/rive-loin.ts` (le repli devient commun : `plierVille`, `PLIS`), `scene.ts`, `test/lieu/monde.mjs` ; `vendome.py` (`garees`, `fronton`, `ARDOISE`), fiche (version 8). Essai : `client/test/t692-vendome.test.mjs` (4 essais). Le lieu reste `horsJeu`, aucune porte ouverte, `rivoli` non rebâti.

- **Lointain** : les quatre îlots peints de la colonne x 340 à 530 (y 272 à 640, `fond` de `lointain.ts`) tenaient la rue de Castiglione, la place et le début de la rue de la Paix. `vendome-loin` est un interrupteur sans triangle, comme `rive-loin` (T503) : cité dans `remplace`, il replie dans la liste d'indices de `lointain-ville` les triangles tout entiers dans `VENDOME_LOIN`. Lieu fermé, la liste d'indices est celle d'avant et aucun appel ne s'ajoute (essai) : la place et la rue de Rivoli gardent leur lointain. `rivoli-loin` est aussi dans `remplace` : son îlot de x 427 à 575 mord de 6 m environ sur la rue relevée, de la porte à y 266 (calculé sur les nombres de `lointain.ts`, pas vu sur capture).
- **La colonne vue du jardin (B1072, T580, 29 déc.)** : `castiglione` (`vendome-loin.ts`) remplace ces quatre îlots par huit, posés sur les vrais alignements : deux de chaque côté de la rue de Castiglione, les deux longs côtés de la place, le début de la rue de la Paix, et la colonne (44,3 m, bronze, peu de triangles). Tout reste dans `VENDOME_LOIN`, donc `rivoli` et `vendome` le replient comme avant. Les deux îlots de `rivoli-loin` au bord de la rue ont une façade au lieu d'un pignon nu. Rien dans le paquet du jardin, aucun appel. Essai : `t580-castiglione.test.mjs` (la colonne se voit de trois points de la bande, à quatre hauteurs ; tout se replie).
- **Contrôle** : il comptait `lointain-ville` en entier ; il retire maintenant ce qu'une pièce cachée fait replier (`PLIS`, lu par `monde.mjs`). `marche-corps` passe de 839 cases à 7, puis à 1 : les 7 étaient le relief du mur est de la rue de la Paix, à 0,15 m du bord de l'aire (boîte reculée de 10,85 à 10,45 m : prouvé par l'essai, 7 cases, puis 1 à 10,6, puis ce reste). Reste une exception : six cases isolées au bout nord de la rue de la Paix (y 555 à 557), cause non prouvée. `marche-genou` : 0, exception retirée.
- **Voitures** : `pietons` retiré du catalogue. `style.garees_bords` (côté, y de début et de fin, sens, abscisse de départ, pas) pose des berlines sombres (noir, bleu nuit, anthracite) à 1,7 m du bord extérieur de la chaussée lu sur le relevé, tournées comme lui : 19 voitures (chaussée ouest devant l'hôtel, chaussée est, trottoir ouest de la rue de Castiglione, début de la rue de la Paix). L'hôtel est à 45 m de la chaussée : rien n'est garé sur le dallage devant sa porte (le moteur gare sur la chaussée ; sol à niveau : B1000). Tour conduit par script (`stepCar`, 8 m/s) : montée par chaque chaussée, descente par chacune, les deux rues d'un bout à l'autre ; témoin : tout droit dans l'axe, la colonne arrête. `LANES` et `AI_CARS` non touchés : aucune voiture de circulation n'entre.
- **Fronton : bande bleue NON corrigée.** Le fond du tympan, posé sur la matière vitrée des murs, est maintenant un plan de pierre en relief (`FOND_TYMPAN`) et la bande cachée de T691 est ôtée : sur la planche agrandie quatre fois (vues de 62 et 73 m), la bande bleue est toujours là, sous la base du triangle, sur la largeur du fronton. L'hypothèse du fond vitré est donc écartée. Piste : la bande est à la hauteur de la corniche de l'avant-corps, et la lecture par faces de `t658` ne trouve, sur un pan coupé, aucune face avant de corniche montant à l'égout au-delà de 5,44 m (là où commence l'avant-corps à fronton) ; à vérifier par une prise de près en double définition, non faite ici.
- **Ardoise** : (128, 134, 150) devient (104, 98, 94) ; sur la planche les combles se lisent gris sombre, plus bleu nuit. Essai `t691` (rapport bleu sur rouge des sommets) retourné : 0,667 mesuré, entre 0,6 et 0,8 demandé.
- **Essai `t658`, « une seule corniche »** : le dessin était juste, le compte faux. Un demi petit côté n'a qu'une suite : ses sommets à 20,5 m sont à ses bouts, que l'essai écarte ; il ne passait en v6 que par des sommets du fronton voisin, déplacés en v7. Pour ces quatre fronts l'essai lit maintenant la face avant de la corniche, qui doit couvrir le front d'un bout à l'autre (rouge sur un paquet où la corniche d'un demi petit côté est raccourcie de 6 m : « corniche jusqu'à 30,08 m », bâti puis défait). Fronts à avant-corps : le compte d'origine, inchangé (la lecture par faces s'y arrêtait à 5,44 m sur un pan coupé, cause non cherchée).

| Mesure du paquet | v7 (T691) | v8 (T692) | Plafond de l'étape |
|---|---|---|---|
| Octets | 1 131 696 | 1 134 180 | 1 350 000 |
| Téléchargés | 842 328 | 844 199 | 1 000 000 |
| Triangles au pire | 40 702 | 40 861 | 46 000 |
| Maillages (appels) | 15 | 15 | 19 |
| Textures | 19,6 Mio | 19,6 Mio | 21 |

**Limites**
- Captures logicielles de 600 points par vue ; aucune prise de près du pied des frontons, où la bande bleue reste ; aucun temps d'image, rien sur iPhone, aucune suite de rendu, vitest entier non lancé.
- Rue de Rivoli et place de la Concorde, lieu fermé : mêmes 40 appels sur la vue (418 ; 182) avant et après ; planches avant/après non identiques au point près (1,6 % des points à plus de 24 niveaux d'écart, passants et voitures qui bougent : non séparé du reste).
- Au fond de la rue de la Paix, l'îlot du lointain parti, c'est une façade du paquet qui ferme la vue (une capture) ; au-delà de y 570 le lointain n'a plus rien entre x 340 et 530.
- Voitures garées : modèle 0 partout, teintes prises dans la palette commune ; sortie vérifiée par des points libres devant chacune, aucune n'a été sortie de sa place par script.

**Pour la seconde moitié (raccord)**
- `rivoli` : son aire doit monter la rue de Castiglione jusqu'à la porte (422 ; 242), 1 m au plus au-delà ; l'aire de `vendome` commence à y -3 du repère (3 m avant). Paquet de `rivoli` à rebâtir (version 5) avec `porte-vendome`, et une vue lointaine `loin-vendome…` tirée du paquet enfant (`vue_lointaine.py` : colonne, deux fronts de la rue, pans du fond), que `vendome` ajoute à `remplace` sous le nom `zone-rivoli-loin-vendome…`. Bâtir l'enfant, puis le parent.
- `vendome` : `repli` (la rue de Rivoli et le jardin vus du haut de la rue de Castiglione, car `rivoli-loin` est caché même quand `rivoli` est fermé), `sansPlace` à revoir, retirer `horsJeu` et l'exception `catalogue`.
- Porte : barrière (`fermeture: "barriere"`, `porte: -2`), à plus de 210 m de celle de `rohan` ou cachée d'elle ; l'essai à y 194 avait été refusé.
- Serveur : `proto` 8 dans la fiche, à comparer à `ZONES_PROTO` et au `proto` de `rivoli` ; un lieu à voitures derrière `rivoli` (à voitures) ne demande pas la règle T494. Les coordonnées vont à y 557 (sous la borne de 2 000 m).

## T692, seconde moitié : raccord à `rivoli`, ouverture (27 déc.)

`tools/lieux/commun/rivoli.py` (`castiglione`, `vers_vendome`, `loin_vendome`, `porte-vendome`), `rue_arcades.py` (`rue_profonde` : un bout par rang), `vendome.py` (`replier`), les deux fiches (`rivoli` v5, `vendome` v9), `shared/proto.ts` (`ZONES_PROTO` 10), `tools/map/releves.py`. Essai : `client/test/t692-raccord.test.mjs` (8 essais). Ordre de construction : `vendome`, `rivoli`, `vendome` ; deux tours de suite rendent les mêmes octets (vérifié).

- **Aire de `rivoli`** : deux boîtes de plus. La rue de Castiglione, de la rue de Rivoli au début du sol de `vendome` (8 m avant la porte), à 0,2 m des deux rangs d'arcades ; puis un goulet tourné comme la porte, jusqu'à 0,9 m passé elle. L'aire de `vendome` commence 3 m avant (inchangée). La barrière qui fermait la rue à 6 m est ôtée, ses deux bouts restent sous les galeries.
- **Les deux relevés ne s'accordent qu'à un mètre près** : à la porte, le rang ouest de `rivoli` est à 9,82 m du milieu, celui de `vendome` à 10,7 ; à l'est 12,25 contre 11,85. Le rang ouest de `rivoli` file donc un mètre passé la porte, devant celui de `vendome` ; un retour de pierre ferme chaque décrochement et un solide tient le marcheur de `vendome` hors du mètre caché. À l'est les deux aires ont le même bord à la porte (aucun ressaut, essai) ; à l'ouest l'aire de `rivoli` est plus étroite de 0,9 m, devant un mur dessiné.
- **Porte** : `porte-vendome` dans `rivoli` (1,35 m passé la porte, du rang ouest au bord est), `porte` dans `vendome` (inchangée). Porte de `rohan` à 174 m, cachée par les bords de l'aire (règle `catalogue` verte).
- **Vue porte fermée** : `loin-vendome-mur`, `-volumes`, `-colonne`, `-sol` (6 161 triangles, 4 appels), tirés du paquet de `vendome` par `vue_lointaine.poser` (yeux dans la rue de Castiglione et à son débouché, 12 points au moins ; colonne gardée entière ; textures au quart). `vendome` les cite dans `remplace`. `rivoli` cite aussi `vendome-loin` : sans cela les îlots du lointain fermaient la rue à y 272 et cachaient la colonne (vu sur capture, puis corrigé).
- **`repli` de `vendome`** : `repli-rue`, `-ajoure`, `-volumes`, `-sol`, `-arbres` (548 triangles et 10 arbres en image), tirés du paquet de `rivoli` (bas de la rue de Castiglione, rue de Rivoli, lisière du jardin). `ecran` retiré (aucun dans une chaîne), `sansPlace` 0 gardé, `horsJeu` et l'exception `catalogue` retirés.
- **Rang** 18 (le 17 est pris sur `main` par `garnier`).
- **Serveur** : `proto` 10 dans la fiche, `ZONES_PROTO` 10 (le 9 est pris sur `main` par `garnier`), `PROTO` 1. En ligne la place reste fermée tant que le serveur n'est pas redéployé à la main (non fait). `LANES` et `AI_CARS` non touchés.
- **Édifices notables** : `vendome` entre dans le jeu, l'essai `notables` s'applique. Les quinze lignes « à faire » sous T658 et T659 (tâches closes, absentes de PLAN.md) passent à « fait », pièce `vendome.py Ordonnance` ou `fronton` : jugement du bâtisseur, à confirmer à la relecture. Deux rangs 2 sans rien de particulier passent au rang 3. `rivoli` : `--notables` relancé (l'aire a grandi de 48 m), aucune ligne neuve.
- **`releves.py`** : la fiche de `lazare` n'a pas de `releve` ; l'outil plantait pour tous les lieux, il l'ignore maintenant.
- **Relevé de `rivoli` retéléchargé** (absent du dossier de travail) : avant tout changement le paquet rebâti différait déjà de v4 (1 062 400 octets contre 1 053 064). Écart non regardé pièce par pièce.

| Paquet | Octets | Téléchargés | Triangles au pire | Appels | Textures |
|---|---|---|---|---|---|
| `rivoli` v5 | 1 243 336 (59 %) | 918 299 | 48 868 (81 %) | 38 sur 40 (95 %) | 22,6 Mio (94 %) |
| `vendome` v9 | 1 203 724 (57 %) | 896 942 | 41 429 (69 %) | 20 sur 40 | 20,4 Mio (85 %) |

Vues mesurées (`lieu.mjs --vue`, rendu logiciel) : `rivoli` seul, de la rue de Rivoli à la porte, 43 à 63 appels et 71 278 à 97 222 triangles ; les deux lieux, montée et regard en arrière, 47 à 58 appels et 97 416 à 123 133 triangles.

**Essai `t692-raccord`** : catalogue ; bords des deux aires à la porte et rue sans trou tous les 25 cm (témoin : sans les deux boîtes neuves, la rue de Rivoli ne monte pas) ; barrières et images dans les deux paquets, accordées au catalogue ; à pied et en sprint de la place de la Concorde à la colonne et retour (aucun saut, moins de 2,5 s d'arrêt, deux lieux au plus, aucun retrait en vue) ; à chaque image la vraie place ou son image, jamais les deux ; en voiture à 6 et 8 m/s jusqu'au tour de la colonne et retour.

**Limites**
- **Les arcades de la rue de Castiglione ne sont pas ouvertes au marcheur** (celles de la rue de Rivoli le sont) : l'aire s'arrête au nu des piles. Exception `marche-mur-invisible` de `rivoli`, 26 cases. À ouvrir : B1004.
- De y 224 à y 234 les deux rangs sont à plat (arcs peints) et la chaussée est un enrobé uni sans trottoir, d'un autre ton que la feuille de sol : une bande se voit (capture). Les 8 derniers mètres avant la porte sont l'image de `vendome` au quart de sa définition tant qu'il n'est pas chargé. À refaire en volume : B1005.
- Captures : la colonne et la barrière se voient de la rue de Rivoli porte fermée ; les vues de près (y 215 et 236) ont pu être prises porte ouverte (la sonde charge le voisin à l'approche) : barrière fermée de près non prouvée. `repli` jamais vu sur capture. Aucune vue de biais ni de nuit.
- L'essai ne vérifie pas la place du maillage `porte-vendome` (il était d'abord bâti dans le mauvais repère : vu sur capture seulement).
- En voiture au-delà de 8 m/s le demi-tour au nord de la colonne échoue dans l'essai (12 m/s : arrêt en (454 ; 531)) ; pilote de l'essai trop simple ou obstacle, non cherché.
- Bande bleue des frontons : non tentée. Aucun temps d'image, rien sur iPhone, aucune suite de rendu, vitest entier non lancé. `rohan` non rebâti (son code de construction n'est pas touché ; contrôle vert).

## T693 : corrections avant la fusion (27 déc.)

Paquets : `vendome` v11 (1 214 280 octets, 58 % ; v10 poussée entre-temps avec les noms seuls), `rivoli` v6 (1 243 436 octets, 59 %). Ordre : `vendome`, `rivoli`, `vendome` ; deux tours de suite rendent les mêmes octets (vérifié). Pour monter les deux versions à la fois, chaque constructeur cherche le paquet de l'autre à sa version neuve : copier l'ancien paquet du voisin sous son nom neuf, bâtir, puis rebâtir le voisin.

**Fait**
- **Essais de niveau serveur** (`t625-raccord`, `t692-raccord`) : le niveau d'un lieu est le sien (9 pour `garnier`, 10 pour `vendome`), au plus `ZONES_PROTO`. L'égalité avec `ZONES_PROTO` cassait au lieu suivant.
- **Carte du joueur** : « Rue de Castiglione » retirée de `carte.noms` (aucune place sur aucun écran). « Place Vendôme » ne tenait sur aucun de ses quatre côtés aux deux écrans bas, quel que soit son point dans l'aire (323 points essayés, croisés avec 229 points pour « Rue de Rivoli » : aucune solution) : les bandes libres entre « Rue Royale », « Place de la Madeleine » et « Place de la Concorde » font 15,0 px pour un nom de 16,1 px. `placer` (`client/src/jeu/carte-plan.ts`) essaie maintenant, pour un nom de lieu sans côté libre, 20 px plus loin à droite puis à gauche, au bout d'un trait (côtés 5 et 6, `jeu.md`). Résultat mesuré à l'ouverture : « Place Vendôme » nommée sur les cinq écrans de l'essai (au bout d'un trait à 568 × 320 et 667 × 311, à sa place ordinaire sur les trois autres) ; « Rue de Rivoli » absente à 667 × 311 seulement, comme sans `vendome` (mesuré en retirant le lieu : même absence). L'essai `carte.test.ts` n'est pas touché.
- **Notables** : l'hôtel de France et de Choiseul (385 ; 323) est à 36 m hors de l'aire : rang 3, « pas visible », comme son voisin (328 ; 349). Les deux avant-corps à fronton des grands côtés, regardés à 60 m à la caméra du jeu : fronton à rampants lisible au milieu de chaque côté, saillie et pilastres à peine lisibles ; restent « fait », la capture et la bande bleue notées dans leurs sources.
- **Noms** (donnés par la relecture, qui a cherché les anciens sur le web) : Grand Hôtel Vauclerc (enseigne), Maison Ormeval (table seule : hors de l'aire, non posé), Lunetier Brumaire, Maison Alisier. Les quatre noms neufs n'ont pas été recherchés dans cette passe.
- **`repli`** : vus de la place seulement (150 à 300 m), les murs entre les pilastres du bas de la rue de Castiglione étaient cachés par eux et manquaient dès qu'on descendait la rue, `rivoli` pas encore chargé. Neuf yeux de plus de 20 à 100 m de la porte (`PRES`, 40 pixels demandés : les grandes faces). Murs en travers de la rue entre y 196 et y 246 : 1 465 m² avant, 1 809 m² après, sur 2 412 m² dans le paquet de `rivoli` (toutes faces) ; `repli` : 548 triangles avant, 1 012 après, mêmes appels. Capture `--seul` à 20 m et 80 m de la porte : façades pleines des deux côtés (61 appels et 130 246 triangles, 80 appels et 173 950 triangles).
- **Bout nord de la rue de la Paix** : la boîte de l'aire s'arrête 2 m plus tôt (y local 316 au lieu de 318) ; le brouillon y pose donc sa barrière basse de ville et son solide (176 solides au lieu de 175). L'exception `marche-corps` (six cases) est retirée : contrôle vert sans elle. Non regardé sur capture.
- **Construction** : depuis la fusion de `main`, `garnier_tour._ordonne` lisait `style.ordonnance.boites`, clef que `vendome` n'a pas (même nom de clef, autre forme) : la construction de `vendome` plantait. La lecture tolère l'absence ; `garnier` n'est pas rebâti (son contrôle n'est pas relancé dans cette passe).
- Commentaire périmé d'`exceptions.mjs` corrigé.

**Tenté, abandonné**
- **Bande bleue des frontons (B1007)** : fond du tympan en deux plans à quatre points au lieu du triangle : la bande se voit toujours à 60 m sous les frontons des pans coupés et du milieu (capture) ; changement retiré. Le triangle n'est donc pas la cause ; reste la pièce peinte qui commence 0,3 m au-dessus de la corniche, et ce qu'il y a derrière.

**Restes**
- **B1006** : ressaut de l'aire de `rivoli` où ses deux boîtes neuves se rejoignent (y 233). Mesuré dans le repère de la porte : bord ouest −9,72 m puis −9,52 m (0,20 m), bord est 12,04 m puis 11,64 m (0,40 m, au retour de pierre dessiné entre les deux relevés). Deux rectangles de largeurs différentes ne peuvent pas se suivre sans marche : il faut une boîte en biais de chaque côté, ou accorder les deux relevés. Non tenté.
- **B1008** : feu et borne à l'angle de la rue de la Paix (solides du relevé), non regardés.
- **B1009** : carte du joueur : « Rue de Rivoli » toujours absente à 667 × 311 ; « Rue de Castiglione » sans nom.
- Galeries de la rue de Castiglione (B1004), relief de y 224 à 242 (B1005), nuit : inchangés.

**Non vérifié** : aucune suite de rendu, aucun temps d'image, rien sur iPhone ; vitest entier non lancé (129 fichiers ciblés, 1 429 essais verts) ; la barrière de la rue de la Paix et le trait de la carte non vus sur capture ; triangles au pire, octets téléchargés et textures des deux paquets non remesurés.

## T1342 : pas de saleté ici (1er janv. 2027), paquet v12 inchangé
Essai retiré (B1749). Le bas de son atlas de façades porte ses propres peintures : les coulures noires passaient sur des enseignes, des menuiseries et des rideaux. Ses murs et reliefs viennent de `Ordonnance` (`vendome.py`), qui n'écoute pas `salete` : aucune pierre de la place ne se salissait. En plus, le rebâti propre n'est pas le paquet en ligne (1 203 272 octets contre 1 211 156, 12 triangles de mobilier en moins).
