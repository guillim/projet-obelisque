# Louvre : les sculptures de plein air (T492, 26 déc. 2026)

Repère du jeu : origine l'obélisque, x vers le Louvre, y vers la Madeleine, en mètres (OpenStreetMap, au mètre près). **S** = vrai scan de l'œuvre, réduit, dans `tools/lieux/commun/scans/`, à poser avec `scans.verser(nom, m, niveau, teinte)`. **NC** = vrai scan trouvé, licence non commerciale (CC BY-NC-SA 4.0) : hors du dépôt tant que le propriétaire n'a pas dit oui. **M** = à modeler d'après photos. « ≈ » : hauteur estimée, non mesurée.

## Par ordre d'importance à l'œil

| # | Œuvre, auteur, date | Où | Matière, hauteur, pose | Source |
|---|---|---|---|---|
| 1 | Louis XIV en Marcus Curtius, le Bernin et Girardon, fonte de 1988 | (1128,4 ; 1,2), cour Napoléon ; regarde le jardin (cap 180°, déduit d'une photo : aile Mollien derrière lui à droite) | plomb sombre ; ≈ 3,6 m sans socle ; cheval cabré sur des flammes, cape au vent | **S** `louis-xiv` |
| 2 | Quadrige, Bosio, 1828 ; les deux Victoires, Lemot | sur l'arc (959,8 ; 0,8), chevaux **vers le Louvre** (+x) | 4,25 m au bout du sceptre ; chevaux et char en bronze vert, colliers et Victoires des bouts **dorés** | **M** `quadrige` (T505, `quadrige.py` : le scan, pris du sol, n'avait ni dos ni dessus) |
| 3 | Huit soldats de l'arc, 1808 (noms plus bas) | attique, au droit des colonnes | marbre, 2,1 à 2,6 m | **S** `soldat-*` |
| 4 | 86 hommes illustres, 1853-1857 | terrasse du 1er étage, tout autour de la cour Napoléon ; liste, positions et caps : `tools/lieux/commun/hommes_illustres.json` | pierre, **3,15 m** chacun (musée) ; debout, costume d'époque | aucun scan de ces statues ; à leur place, quatre vrais scans d'hommes en costume : **S** `montaigne` (autre statue du n° 64, Maggesi, 1858, Bordeaux), `goethe` et `schiller` (monument de Weimar, Rietschel), `rude` (Dijon) |
| 5 | Frontons : Richelieu (Duret, « La France distribuant des couronnes »), Sully (Barye et Simart, « Napoléon dominant l'Histoire et les Arts »), Denon (Simart, « Napoléon III entouré… ») | milieu des trois façades de la cour | pierre, haut-relief | M (relief peint, quelques figures en volume) |
| 6 | Cariatides : pavillon Sully côté cour Napoléon (Duret et Simart, 1857) ; pavillon de l'Horloge côté cour Carrée (d'après Sarazin, vers 1639-1642) | dernier étage | pierre, 8 par face, par paires, drapées | M : une figure, copiée |
| 7 | Aile Lescot : reliefs et figures d'œils-de-bœuf, atelier de Jean Goujon, vers 1550 | cour Carrée, façade ouest | bas-relief très plat | M : textures |
| 8 | L'arc : reliefs. Louvre : Capitulation d'Ulm (Cartellier) à gauche, Austerlitz (Espercieux) à droite ; jardin : Munich (Clodion), Tilsit (Ramey) ; flancs : Vienne (Deseine, nord), Presbourg (Le Sueur, sud) | entre les colonnes | marbre | le scan de l'arc porte ces reliefs : en tirer hauteur et ombre pour l'atlas |
| 9 | La France victorieuse, Gérard | (979,7 ; 28,2), après l'arc, haut socle | pierre, 2,8 m, ailée, assise, bouclier | **S** `france-victorieuse` |
| 10 | L'Histoire, Gérard, 1809 | (979,9 ; −27,0), son pendant | pierre, 2,8 m, ailée, assise, écrit | **NC** (21163057) ; sinon miroir de la 9, sans bouclier |
| 11 | Maillol, jardin du Carrousel | tableau suivant | bronze ou plomb | 4 **S**, 7 NC |
| 12 | Grand bassin rond du jardin, x 613 à 765 | tableau suivant | surtout marbre | 1 **S**, 5 NC |
| 13 | Quatre figures du pont du Carrousel, Petitot | (1051,6 ; −176,3) Abondance, (1088,4 ; −172,5) Industrie, (1063,7 ; −301,5) Seine, (1099,5 ; −298,5) Ville de Paris | pierre, assises, colossales | M |
| 14 | Guichets et porte des Lions : lions (Barye) côté quai, lionnes (Cain) côté jardin | aile sud | bronze | M |

**Les soldats**, de gauche à droite pour qui regarde. Côté Louvre : cuirassier (Taunay), dragon (Corbet), chasseur à cheval (Foucou), carabinier (Chinard). Côté jardin : grenadier (Dardel), carabinier de ligne (Mouton), canonnier (Bridan), sapeur (Dumont). Axes à 7,9 / 3,2 / 3,5 / 8,3 m de part et d'autre du milieu, à 4,3 m de l'axe de l'arc ; pieds à 12,5 m. Dos plats : jamais vus. Le scan entier de l'arc (2,3 millions de triangles) donne aussi ses proportions ; l'arc mesure 19,5 × 6,7 × 14,6 m.

## Jardin du Carrousel : Maillol (mort en 1944, domaine public)

| Œuvre | Position | Hauteur | Source |
|---|---|---|---|
| Hommage à Cézanne | (809,5 ; 61,1) | plomb, ≈ 1,4 m, étendue | **S** `hommage-cezanne` |
| La Montagne | (906,2 ; 75,1) | plomb, ≈ 1,7 m, assise | **S** `montagne` |
| Les Trois Nymphes | (910,6 ; 64,7) | plomb, ≈ 1,6 m | **S** `trois-nymphes` |
| L'Action enchaînée | (998,9 ; 111,8) | bronze, ≈ 2,15 m, mains liées dans le dos | **S** `action-enchainee` |
| L'Air ; La Rivière | (831,5 ; 24,0) ; (831,4 ; −22,9) | couchées | NC 21487475 ; M |
| Île-de-France ; Méditerranée ; La Nuit | (853,6 ; −20,0) ; (959,8 ; 66,6) ; (960,1 ; −65,2) | debout ; assise ; assise 1,1 m | NC 21692724 ; M ; NC 21171810 |
| L'Été ; Pomone ; Vénus ; La Nymphe ; Baigneuse se coiffant | (902,8 ; −30,3) ; (902,0 ; −23,6) ; (902,6 ; 31,9) ; (913,2 ; 32,8) ; (901,9 ; 25,3) | nus debout, 1,55 à 1,8 m | NC 21679626, 20243332 ; second choix : `action-enchainee` |
| La Douleur ; Pomone drapée ; Jeune fille allongée | (905,2 ; −63,8) ; (905,4 ; −74,3) ; (906,9 ; −69,2) | 1,54 ; 1,80 ; 1,52 m | NC 21290361 ; M ; NC 21648314 |
| Monument aux morts de Port-Vendres | (811,2 ; −61,3) | couché | M |

## Jardin des Tuileries est

| Œuvre | Position | Source |
|---|---|---|
| Thésée et le Minotaure, Ramey | (675,8 ; 42,3) | **S** `thesee`, marbre, ≈ 2,8 m |
| Retour de chasse, Carlès | (777,0 ; 141,3) | **S** `retour-de-chasse`, bronze, ≈ 2,5 m |
| Faune au chevreau, d'après Lepautre | position non trouvée sur OpenStreetMap ; posé sur l'œuvre sans nom (678,0 ; 110,2), supposé | **S** `faune-chevreau`, marbre, ≈ 1,9 m |
| Spartacus, Barrias ; Médée, Gasq | (620,9 ; 13,3) ; (620,9 ; −12,3) | M ; NC 21691976 |
| La Comédie, Roux ; Cincinnatus, Foyatier | (633,2 ; 33,9) ; (633,1 ; −33,0) | M |
| Nessus et Déjanire, Marqueste ; Alexandre, Lebœuf | (654,7 ; 42,6) ; (654,8 ; −41,6) | M ; NC 21680783 |
| Le Bon Samaritain, Sicard | (675,8 ; −41,7) | NC 21679314 |
| Cassandre, Millet ; Périclès, Debay | (697,6 ; 33,2) ; (697,6 ; −31,9) | M |
| Caïn, Vidal ; La Misère, Hugues | (709,5 ; 13,4) ; (709,4 ; −12,2) | NC 21487850 ; NC 21243174 |
| Tigre et crocodile ; Tigresse et paon, Cain | (756,6 ; 64,8) ; (756,4 ; −67,9) | M, bronze |
| Nymphe ; Diane, Lévêque | (764,2 ; 14,2) ; (764,2 ; −13,2) | M |
| Jules Ferry, Michel ; Sphinx de Sébastopol (un seul en place, posé dans `galerie` v8) | (746,6 ; 141,5) ; (795,9 ; −160,3) | M |
| Vases et œuvres sans nom, par paires | x 613,7 ; 622,9 ; 646,4 ; 652,6 ; 678 ; 684 ; 707 ; 716,7 | les vases du lieu `tuileries` |

Encore protégés : Les Fils de Caïn (Landowski, mort en 1961), laissé de côté ; La Foule (Mason) et Force et Tendresse (Dodeigne), évoquées par des formes originales (B876, `louvre.md`).

## Où l'on a cherché

- **Zenodo et Hugging Face (Objaverse)** : seule source utile, sans compte ; les 11 scans gardés en viennent, tous CC BY 4.0. Les NC sont sur `zenodo.org/records/<numéro>` (Scan the World), bonne qualité vue sur image ; fichiers en compression Draco, que `scans.py` ne lit pas encore.
- MyMiniFactory : les mêmes, même licence NC. Three D Scans : aucune œuvre d'ici, pas de licence écrite. Commons : aucun `.stl` obtenu (recherche saturée). SMK : injoignable. Smithsonian, archive.org, data.gouv.fr : joignables, non fouillés. GitHub : rien.

## Figures modelées (T496)

Les œuvres NC et M des deux jardins (tableaux ci-dessus) sont des figures originales de `tools/lieux/commun/figures.py` : corps MakeHuman (CC0) posé d'après photos, draperies, bêtes et roches en pâte, réduites comme les scans et rangées à part, dans `tools/lieux/commun/figures/`. Elles ressemblent par la pose, la taille et la matière, pas trait pour trait. L'Histoire est le miroir de `france-victorieuse`, bouclier compris.

## Crédits du README (complets depuis T505)

« Sculptures du Louvre d'après des scans 3D sous licence CC BY 4.0, réduits et modifiés : HoangHiepVu (Louis XIV ; arc du Carrousel et ses soldats), percapto (La Montagne, Les Trois Nymphes, L'Action enchaînée, Hommage à Cézanne), 3Dystopia (La France victorieuse, Faune au chevreau), iceb (Thésée), crlnvl (Retour de chasse), pattarrian (Montaigne). Plan des hommes illustres : Paris 16, Wikimedia Commons, CC BY-SA 4.0. » Liens : `tools/lieux/commun/scans/LICENCES.md`.
