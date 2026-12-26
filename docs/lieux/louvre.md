# Le Louvre : plan du lot et histoire

Référence, à chercher par `grep`. Règles en vigueur : `docs/domaines/zones.md`.

## Demande du propriétaire (26 déc.)

« Après le parc des Tuileries, c'est le Louvre. Accessible à la fois via rue Rivoli et les quais, mais aussi la cour intérieure et son accès depuis le jardin des Tuileries. Aussi réaliste que possible. Sers-toi des photos récentes sur Wikimedia ou Wikipédia ou OpenStreetMap et utilise aussi les vraies sculptures. On se fiche s'il y a des droits d'auteur ou pas. Reproduire la même architecture que les places précédentes pour que ça reste fluide. »

Lecture retenue : les vraies œuvres (pyramide, arc, chevaux, cavalier, statues) sont représentées fidèlement, comme les deux sculptures de la gare. Un **fichier** de scan n'entre dans le dépôt public que si sa licence permet de le redistribuer (CC0, CC BY, CC BY-SA, MIT), avec son crédit ; sinon l'œuvre est modelée par notre code d'après les photos.

## Découpage prévu (x vers l'est depuis l'obélisque, axe du jardin)

| Lieu | Étendue | Parent |
|---|---|---|
| `carrousel` | fin du jardin (x 590) : grand bassin rond, parterres, terrasse, jardin du Carrousel, arc | `tuileries` |
| `louvre` | place du Carrousel, cour Napoléon, pyramide, guichets vers la rue de Rivoli et le quai | `carrousel` |
| `carree` | pavillon de l'Horloge, cour Carrée | `louvre` |
| `rivoli`, `quai` | de la place au Louvre par la rue et par le quai : boucle, donc moteur d'abord | place et `louvre` |

## Tâches

| ID | Étape |
|---|---|
| T491 | Relevé d'architecture (à relire) : `docs/details-louvre-ouest.md`, `-louvre.md`, `-louvre-carree.md`, `-louvre-rues.md`. Restent supposées : hauteurs des façades et dômes |
| T492 | Sculptures : emplacements, scans et licences, `docs/details-louvre-sculptures.md` ; outil `tools/lieux/commun/scans.py`, 18 modèles réduits |
| T493 | Étude du moteur : distance, boucle, voitures |
| T494 | Moteur, distance : `LOIN` 2 000, `admettre` accepte si une zone non piétonne contient le point, `ZONES_PROTO` 6 (`augustin` renuméroté), lieu à voitures permis derrière un lieu à pied s'il a des voitures garées ou une autre porte carrossable |
| T495 | **Fait.** Lointain de la place : fin du jardin et Louvre (x > 600) sortis de `lointain-ville`, redessinés sur le relevé ; Rivoli réalignée (façades 188,4, chaussée 171 à 187,4). `carrousel` déclare `remplace: ["louvre-loin", "louvre-massifs"]` : il cache alors aussi le palais entier, à porter dans son paquet jusqu'à ce que `louvre` ouvre. Détail : `decor.md` |
| T496 | `carrousel` (hors jeu), T497 `louvre` (hors jeu), T498 `carree` (hors jeu) : volumes, sol, puis façades, puis œuvres, puis arbres et vie |
| T498, état | `carree` v1 bâtie (façades, sol, passages, fontaine, 12 bancs), contrôle vert, hors jeu. Reste : jets en gerbes, arches latérales des pavillons ouvertes, vitres trop bleues, sculptures de Goujon reconnaissables une à une, vie, nuit |
| T498, à trancher | Le plafond du propriétaire (15 Mo téléchargés, `paquets-poids.test.mjs`) est dépassé et l'essai reste rouge : 16 544 656 octets avec `carree` et `carrousel`, comptés bien qu'encore hors jeu. Ne pas relever la limite sans son accord |
| T499, à savoir | Remettre dans la fiche de `carree` : `parent` "louvre", `sansPlace` 0, `fermeture` "barriere", `porte` -2 (ôtés tant que `louvre` n'a pas de fiche). Le dôme de l'Horloge (40,6 m) est dessiné côté cour : ne pas le doubler dans `louvre`. Le passage ouest n'a pas de vue peinte derrière sa porte. `carree` remplace déjà `louvre-loin` et `louvre-massifs`, qui traversaient ce passage : exception `raccord` à retirer d'`exceptions.mjs` quand `louvre` sera bâti |
| T499 | Raccords : `carree` → `louvre` → `carrousel` → `tuileries` v20, `auFond`, **livraison 1** |
| T500 | Moteur : portes en graphe (`liens`), boucle d'essai |
| T501 | Angles de la place : `GATES` rangs 3 (105 ; 165,5) et 4 (105 ; -165), mur percé, chaussée |
| T502, T503 | `rivoli`, `quai` |
| T504 | Raccords de la boucle, mesures, **livraison 2** |

T494 : fait (`t494.test.mjs`). Le serveur en ligne est à redéployer pour ouvrir les lieux du Louvre ; `augustin` est au rang 7, proto 7 (`ZONES_PROTO` 7 à son raccord). T500 devra compter `liens` comme « autre porte carrossable » dans `lieu/chaine.mjs`.

## Étude du moteur (T493, lue dans le code, rien mesuré)

- Rien ne casse au-delà de 1 400 m sauf `LOIN` (1 500) : grille, ciel et panorama suivent la caméra ; plan lointain 1 600 m.
- Sortie est du jardin : (590, 0), normale (1, 0), gorge |y| ≤ 13,5 ; l'aire de `carrousel` commence à 587 au plus. Le paquet du jardin n'a pas de place (56 798 triangles sur 58 500) : sa vue vers l'est reste au lointain de la place (`louvre-loin`), que `carrousel` cache par `remplace`.
- Première chaîne sans murs : le jardin n'est plus dessiné à 180 m de la porte, en pleine vue. `carrousel` porte un `repli` fidèle (arbres, sol, façades, obélisque, avenue), `sansPlace` vers 180 ; `auFond` (`zones.ts`) doit retirer place et jardin dans la même image. `louvre` et `carree` portent leur propre image de l'axe. Recopier `voile` du jardin dans `carrousel`.
- Boucle : garder `parent`, ajouter `liens: [{ avec, x, y, nx, ny }]` et une table `PORTES` (parents et liens) lue par `porteVers`, `rangEn`, `touche`, `situer`, `loinLien`, `cacheeDici`, `joindre`, `accorder`, `dresserBarrieres`, `viesOuvertes` ; retour accepté vers le parent ou la zone d'où l'on vient. Sans `liens`, résultat identique à avant.
- Portes de `louvre` : 210 m entre elles, ou 70 m et cachées : chacune au bout extérieur de son guichet.
- Angles de la place : le mur du jardin (4,3 m) barre aujourd'hui les deux sorties ; aucune voie IA n'y passe, `LANES` et `AI_CARS` ne bougent pas.

T496, étape 1 (`review`) : `carrousel` v1, `tools/lieux/commun/carrousel.py` ; volumes, sol, lumière, arc complet. **Marches de la terrasse (monde plat)** : la terrasse est au niveau du jardin ; l'emmarchement est bâti en volume de part et d'autre de l'axe (douze marches jusqu'à 1,32 m, palier, glacis de gravier vers l'arc), solide ; une rampe pavée de 6 m, au sol, le traverse et l'on passe là. Ailleurs, mur de haie de 1,9 m. **Avenue en tranchée** : trou de 5,2 m et garde-corps ; on longe. **Bout** : lisse verte à x = 1000,4, à ôter à la porte de `louvre`. Reste à faire : Maillol, statues nommées (places laissées vides, 41 % des triangles libres), Feuillants au printemps, `repli` (6 appels, 5 000 triangles gardés). `remplace` nomme déjà les deux maillages de T495 : le palais à l'est de x = 1000 n'est donc plus dessiné depuis ce lieu, à porter dans `repli` ou un maillage léger. Pour T499 : `tuileries` v20 s'arrête à x = 590 (son sol va aujourd'hui à 600). **Bloque l'ouverture : poids total des paquets 15,75 Mo en gzip pour 15 permis par le propriétaire (`paquets-poids.test.mjs`)**, avant même `louvre` et `carree`.
