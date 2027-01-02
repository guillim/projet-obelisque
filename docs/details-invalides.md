# Les Invalides (lieu `invalides`, T786, T787)

L'Hôtel des Invalides, de la grille du fossé au pied du Dôme. Enfant d'`esplanade`, **ouvert** depuis T789 (v8). Mètres du jeu, relevé OpenStreetMap du 29 déc. Repère de la fiche : origine (−200 ; −965), y vers le Dôme (cap −68,6°), x vers l'ouest. Dessin, dans `tools/lieux/commun/` : `invalides.py` (volumes, sol), `invalides_facades.py`, `invalides_dome.py`, `invalides_notables.py` (statues, relief, canons), `figures_invalides.py` (modèles des statues, réduits dans `figures/invalides-*.json`), `invalides_atlas.py` (feuille des baies et des sculptures plates, assises) (le contour OSM de l'hôtel n'a pas de trous, ses cours seraient pleines).

## Parcours (y du repère) et passages réels
Porte (y 11) → pont et grille (25 à 33) → esplanade basse (42 à 149) → porche nord (145 à 172) → cour d'honneur (170 à 269) → angles sud, corridors de Metz et de Nîmes (x ±35, 264 à 344) → flancs du Dôme → pied de sa façade sud (413 à 445), où est sa vraie entrée. Tous existent dans OSM (les corridors en `access=yes`). La cour est `access=private` dans OSM ; elle se visite par la porte nord (musée de l'Armée). Les galeries du rez-de-chaussée de la cour se marchent (T787). Fossé, église et cours latérales : non praticables.

Refait aux flèches le 29 déc. après les notables (foule du jeu au calme) : porte, pont, porche, cour, les deux corridors, pied du Dôme et retour, plus les deux galeries. Aucun arrêt de plus de 0,1 s.

## Cotes
| Ouvrage | Dessiné | Source |
|---|---|---|
| Façade nord | 195 m, égout 16 m, comble à 22,5 m ; pavillon central 22 m, grand arc en plein cintre au-dessus du faîte des ailes, passage 6,4 × 8 m | musée : 195 m, 22 m au centre ; la vraie porte est plus étroite (environ 4,1 × 7,9 m à l'estime sur photo), élargie pour la caméra ; hauteurs à l'estime |
| Baies nord | 17 travées de 4,09 m par aile, quatre étages : plein cintre dans une arcade aveugle, étage noble droit, arc surbaissé, attique ; vitre à 0,3 m ou plus derrière le mur, encadrement à 0,07 m ou plus devant ; lucarnes sculptées et pots à feu alternés | ordonnance d'après photo ; nombre de travées, cotes et alternance à l'estime |
| Fossé | creusé à 4 m, murs à joints, fond d'herbe, parapet 1,2 m, pont plein | OSM pour le tracé ; profondeur à l'estime |
| Pavillons d'entrée | 5,6 × 4,5 m, 7,8 m au faîte | emprises OSM (4 × 5,3 m) ; hauteur à l'estime |
| Cour d'honneur | 64 × 100 m, deux étages d'arcades (7 et 14 m) creuses de 3 m ou plus ; longs côtés : 10 travées de 3,85 m, avant-corps à fronton de 3 (13 m, saillie 1,2 m), 10 travées ; petits côtés : 5 arcades de part et d'autre du portail ; pavillon carré de 4,8 m dans chaque angle, on passe dessous | musée : 102 × 64 m ; nombre de travées, hauteurs et saillie à l'estime d'après photo |
| Lucarnes | deux silhouettes découpées et peintes : armure (nord), cartouche (cour), environ 2,4 × 3,4 et 2,6 × 2,4 m ; les vraies, une soixantaine dans la cour, sont toutes différentes | musée pour la taille et le nombre ; dessin à l'estime |
| Portail de l'église des Soldats | deux ordres de quatre paires de colonnes, porte cintrée entre deux portes droites, yeux ronds, fronton à l'horloge | composition d'après photo d'ensemble ; cotes à l'estime |
| Corridors, ailes basses, flancs du Dôme | fenêtres à encadrement, bandeau | **aucune photo de près** : tout à l'estime |
| Église des Soldats | nef 28 m, égout 25,5, faîte 33 m | OSM |
| Dôme, façade sud | colonnes basses 2,3 à 13,1 ; entablement 15,4 ; colonnes hautes 17 à 28 ; entablement 31 ; fronton 34,4 m | niveaux à l'estime d'après la coupe et la vue de face du musée |
| Dôme, tambour et coupole | tambour 34,2 à 47,8 (12 fenêtres, 12 paires de colonnes, 8 sur contrefort) ; attique 48 à 56 ; coupole 71,2 ; lanterne 84 ; flèche 98 ; croix 101 m | mêmes vues ; musée « plus de 101 m » (Wikipédia : 107 ; OSM s'arrête à 86) |
| Ailes | 15 m, comble à 20 m | OSM, approchées |

## Choix de l'étape 1 (T787)
- **Joints seulement aux murs du fossé, parapets et murets** : aux façades, les mêmes joints plus gros que nature faisaient de la brique. Là, murs lisses, assombris au pied et sous la corniche par la couleur des sommets. Aucun programme de shader ajouté.
- **Fossé** : la feuille de sol est pliée (`repere` dans la fiche) ; cette branche de `Brouillon.mailler_sol` ignorait `nappe` et `hors_chaussee`, donc un sol plat le couvrait. Elle les appelle maintenant (deux lignes ; leurs versions de base font la même chose qu'avant). Une fente de 25 cm, hors d'atteinte, relie le fossé au bord du cadre : sans trou, la dalle n'a pas de pont à croiser.
- **`caches.txt`** : triangles jamais vus depuis l'aire, ôtés au montage. **À refaire après toute retouche de forme**, avant `lieu.py` : `python3 tools/lieux/commun/caches.py invalides`.
- **135 000 triangles au sud du Dôme** : ils venaient de la place de la Concorde et du lointain de la ville, 1 à 1,3 km derrière l'hôtel mais dans le cadre en regardant au nord (`ornements` 32 914, `lieux-loin` 10 192, cartes, bois, écrans, foules) ; l'hôtel n'en fait que 8 838. Un troisième palier de voile (recul 985 m, juste après l'entrée de la cour) cache 13 pièces : 13 appels et environ 33 600 triangles de moins. Comparé en 12 points avec et sans : écart égal à celui de l'animation du personnage, rien ne disparaît.

## Choix de l'étape 2 (T787, façades)
- **Deux feuilles, six matières, aucun programme nouveau** : `assises` (blocs de pierre) et `baies` (croisées, portes, lucarnes) passent par `t38-vitres`, qui ignore la couleur des sommets. Chaque face va donc dans la matière de son exposition (`soleil`, `ombre`, `ciel`), dont la teinte est réglée à l'œil : sans elles la pierre sortait bleue à l'ouest et trop sombre au nord.
- **Relief payé là où on passe** : baies creusées pour de vrai au rez-de-chaussée et en façade nord ; plaque claire derrière la fenêtre pour les ailes vues de loin. Au-dessus de 4,5 m (`HAUT`), les faces tournées vers le ciel ne sont pas bâties.
- **Voies élargies pour la caméra** : passage nord 6,4 m, arc du milieu du portail nord de la cour 4,8 m.
- **Trouvé à l'image** : au bout nord des corridors, l'aile de la cour n'avait pas de mur de revers (défaut de l'étape 1), on voyait le ciel au travers.
- **Vu, laissé** : ni garde-corps bas ni bornes aux portes. Les murs du fond des galeries, unis, ont reçu des panneaux à l'étape 3.

## Choix de l'étape 3 (T787, notables)
- **Le Dôme se lit de loin par ses dorures** : douze côtes à âme de plomb en vrai relief ; entre elles, un champ peint (carreau `coupole`) à trophées dorés, pincé vers la lanterne, à lumière continue. Lanterne à huit colonnes et arcs ajourés, flèche. Tambour à baies creusées, festons, contreforts en volute, pots à feu, balustrade. Trophées tous pareils : le dessin est à l'estime.
- **Statues** : fabrique commune `figures.py`, versées dans la maille de couleurs lisses, donc aucun appel de plus. `scans.charger` rend déjà la taille réelle : ne pas remultiplier par `scans.echelle` (le cavalier faisait 10 m et son buste, noyé dans l'arc, était ôté par `caches.py`). Tailles à l'estime : cavalier 5,4 m, Minerve 3,9, Mars 3,2, rois des niches 3,2, statue de la cour 3,7.
- **Tout débord a son dessous** : sous les quatre corniches rondes du Dôme (stylobate, tambour, attique) on voyait le ciel au travers depuis le sol.
- **Croupe de la nef** : en ardoise jusqu'au comble de l'aile sud ; avant, un mur beige bouchait la vue de la coupole depuis la cour.
- **Canons** : dessinés sur affût, au bord du fossé (la batterie) et dans la cour, un solide chacun. Dans la cour, devant les piles : l'un d'eux, devant le milieu d'une arcade est, arrêtait 1,8 s celui qui entrait dans la galerie. Les vrais, plus serrés, sont sur des pieds.
- **Cadrans solaires** de la cour : non dessinés, sur aucune photo regardée.

## Choix de l'étape 4 (T787, arbres et vie)
- **Aucun grand arbre au jardin nord** (photo de la façade) : les 206 points d'OpenStreetMap y sont des **ifs taillés** en cône bombé, 202 au nord (étiquettes de hauteur 5 et 2 m, en alternance, gardées telles quelles) et 4 au parvis. L'espèce n'est pas au relevé : elle vient des photos. À l'estime : largeur (trois quarts de la hauteur) et hauteur des quatre du sud (3,3 m). Avant, ces points sortaient en platanes ; les 14 cônes de la façade et les 2 du parvis, inventés, sont retirés. Un if est rentré dans sa pelouse (2,5 m au plus) quand relevé et bordure se contredisent ; deux points confondus n'en font qu'un.
- **Copies** : `invalides_decor.py`, un modèle à trois finesses (132, puis au-delà de 13 m et de 34 m, 30 triangles), une tuile de feuillage de 256 sur le programme des troncs : aucun programme de plus. Le modèle reste sous 3 m : au-dessus, ce programme l'étire.
- **Caméra** : dos à un if de 5 m, elle est dedans ; il s'ouvre en entier et le joueur reste en vue (regardé en jeu). D'où deux exceptions au contrôle, `camera-masse` 38,9 et `camera-coupe` 48,5 pour mille.
- **Relevé de la Ville** : tilleuls en mail des deux côtés du parvis, platanes et essences mêlées des abords ; `style.arbres_releve` manquait, la branche écrite à l'étape 1 ne servait pas.
- **Toilettes publiques (T1464)**, entrée de l'Assaut : (-14,5 ; 146,5), dos à la façade nord (2,2 m libres derrière), porte vers l'allée, à 14,5 m de l'axe du porche. Plus près de la pelouse, les ifs les cachent ; elles se voient depuis l'allée à partir de y 86 environ. Dessinées par la page (`decor/cabines.ts`), hors des 60 000 triangles du lieu ; solides posés à la lecture du paquet. Essai : `client/test/t1464-toilettes.test.mjs`. Un objet neuf ici laisse 2 m autour.
- **À l'estime** : plots noirs au bord des pelouses de l'arrivée et panneau sans texte (photo), huit bancs verts (quatre devant la façade nord, quatre au parvis). Un plot n'est jamais au pied d'un if : il lui faisait un tronc.
- **Lampadaires** : aucun au relevé dans le jardin, la cour ni le parvis ; aucun dessiné. Ceux de la rue, au nord, sont dans le cadre d'`esplanade` (T788).
- **Visiteurs** : 52 personnes debout placées à la main (deux visites guidées, photographes, couples des galeries contre le mur du fond), prises sur les 150 du lieu ; l'axe et le passage des galeries restent libres.

## Teintes (à l'œil sur les photos, non mesurées au pixel)
Pierre (208, 196, 170), pâle (224, 214, 192), murs du fossé (181, 168, 143), ardoise (88, 90, 95), plomb (98, 99, 101), dorures (226, 178, 66), bronze (74, 86, 70), ifs (74, 98, 46), assombris au pied.

## Sources et photos
- Musée de l'Armée : fiches « La façade nord » et « église royale », dossier pédagogique de l'Hôtel (PDF) ; Wikipédia (Hôtel et Dôme) ; Mérimée PA00088714 (non ouverte).
- Regardées : façade nord de face et sa grille, cour d'ensemble, Dôme sud de face et de trois quarts, lucarnes, vue axonométrique, plan du XVIIe siècle, coupe. **Pas vues de près** : portail de l'église des Soldats, passages, corridors, canons de près. Aucune requête à Wikimedia (images refusées aux robots) : ne pas contourner. Rien n'est recopié ni versionné.

## Droits et noms
- Architecture et sculptures du XVIIe siècle (Bruant, Hardouin-Mansart, Coustou, Coysevox) : domaine public. Le relief équestre (Coustou, repris par Cartellier selon Wikipédia) et la statue de la cour sur l'église des Soldats (Seurre, d'après les textes, dates non vérifiées) sont des silhouettes sans visage.
- « La Défense du Foyer » (Émile Boisseau, 1842-1923) : libre, hors de l'aire, non dessinée. Buste de Gouraud, stèle de Taine, monument voisin : auteurs **à confirmer**, non dessinés.
- Commerces : aucun sur le parcours (une billetterie dans l'hôtel), rien dans `commerces.md`.

## Reste
- **Étape 2, façades** : faite (choix ci-dessus).
- **Étape 3, notables** : faite (choix ci-dessus). Non fait : grille nord plus fine, cadrans solaires, ordre corinthien des chapiteaux.
- **Étape 4** : faite (choix ci-dessus). Au pire 54 244 triangles sur 55 000, 27 appels sur 30, 1 276 424 octets sur 1 500 000, 11,5 Mio de textures sur 18 (compteur de `lieu.mjs`).
- **B1262** (v9, T1022) : aux deux bouts de l'avancée du mur du fond des longues galeries, un biais invisible (37°, 1,5 m) mène devant elle : en longeant le mur on glisse, on n'y reste plus bloqué. Dessin inchangé.
- Toutes étapes : teintes mesurées au pixel, hauteurs marquées « à l'estime ».
- **Pans repris (v7, `invalides_abords.py`)** : au-delà des murs du jardin, bandes de sol et arbres (hors de l'aire, 407 triangles) au lieu d'un sol bleu pâle coupé net ; porche et socles du Dôme en pierre à joints. Restent lisses les grands pilastres du flanc du Dôme.
- **Raccord** : fait (T789), voir `docs/details-esplanade.md`, « Ouverture vers `invalides` ».
- **Serveur** : `proto` 19 (`BORNE_M` 3 500 suffit). Un serveur de niveau 17 ou 18 garde `invalides` fermé et `esplanade` ouvert. À redéployer à la main avec la chaîne. Traversées, pannes du paquet et relais : `client/test/t789-traversee-banc.mjs`.
