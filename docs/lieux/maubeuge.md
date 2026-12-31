# Rue de Maubeuge : étude (T710, 27 déc.)

Aucun code de jeu écrit. Repère du jeu en mètres. Tracés : relevé api.openstreetmap.org du 27 déc., non commité (© contributeurs d'OpenStreetMap, ODbL). Pas vu en jeu ni sur iPhone.

## 1. Jusqu'à 3,3 km : ce qui tient

| Sujet | Verdict | Preuve ; correction |
|---|---|---|
| Contrôles du serveur | corrigé (T650) | `BORNE_M` 3 500 (`shared/zones.ts`) : positions et escalade (bornée à 1 200 m jusque-là). `ZONES_PROTO` 14 : `proto: 14` aux six lieux (`main` a pris 9 à 13). Redéployer le serveur à la main une fois les lieux sur `main` |
| Instantané réseau | tient | `shared/instantane.ts` : centimètres en entiers de longueur variable, borne 1e9 (`VALEUR_MAX`) |
| Grille des marcheurs | tient | `shared/walker.ts:112-130` suit les aires ouvertes. Vers 470 × 830 = 390 000 cases ; créer le tableau : 1,7 à 5,3 ms (Node). Reconstruction entière non chronométrée |
| Flottants, ombres | tient, sauf grain à regarder | maillages en flottants 32 bits : pas de 0,25 mm entre 2 048 et 4 096 m ; ombres et air relatifs à la caméra (`moteur.md`, « Limits looked for »). Grain du sol en `fract(sin(…))` (`client/src/decor/sol.ts:97,120`) : émulé en JS, pas de perte nette à 3 200 m ; iPhone non vérifié |
| Caméra, lointain | tient | plan lointain 1 600 m relatif à la caméra (`client/src/jeu/monde.ts:100`) ; la place et sa ville sortent avec `sansPlace: 0`, hérité d'`opera` |
| Ciel, horizon | tient | ils suivent la caméra (`zones/recul.ts:63`, `lointain.ts:368`). Les monuments peints gardent leur direction de la place : accepté |
| Carte du joueur | tient | `jeu/carte.ts:173` borne la vue à 10 800 m est, 4 200 m nord ; le bout est vers 2 500 est, 2 100 nord. La vue d'ensemble dézoomera (non regardé) |
| Nombre de zones | levé (T710) | une case par lieu (`jeu/zones-mobiles.ts`) au lieu d'un bit : plus de limite (31 avant, atteinte à la fusion de Clichy) ; le masque de `server/index.ts` compte des voitures |
| Chaîne de 11 niveaux | tient | `shared/zones.ts:195-211` sans limite ; 2 lieux chargés, 2 dessinés (`moteur.md`, « Chained zones »). Jamais essayé au-delà de la profondeur actuelle |
| Retour des voitures | tient | `server/index.ts:508` : par zone, sans distance |
| Réserves hors du monde | tient | 3 100 (`shared/comportements/enfants.ts:77`) et 4 000 (`jeu/vie-zones.ts:153`) restent à plus de 1,7 km de la rue |
| Porte de menu | n'existe pas | aucun « aller à » (le seul menu est celui du biathlon). Environ 2,2 km depuis la porte d'`opera` : à demander au propriétaire (B914) |

## 2. La liaison depuis `opera`

Départ : bout de l'aire d'`opera`, (411,2 ; 1127,5). Arrivée : place Kossuth, (736 ; 1648). Largeurs de façade à façade.

| Chemin | Longueur | Largeur médiane | Pour et contre |
|---|---|---|---|
| **La Fayette puis Le Peletier** | 668 m | 20 m (15 m rue Le Peletier à la coupe) | le plus court, 465 m droits, un seul virage franc ; 2 lieux |
| Haussmann, Laffitte, Châteaudun | 841 m | 23 m, mais 11 m rue Laffitte | 340 m de boulevard large en plus, deux virages ; 2 à 3 lieux |
| La Fayette, Faubourg Montmartre | 769 m | 20 m | 100 m de plus, arrivée de biais |
| Chaussée-d'Antin, Châteaudun | 1 008 m | 20 m | trop long |

**Recommandé : La Fayette puis Le Peletier.** Notre-Dame-de-Lorette (644 ; 1630) est à côté du débouché.

Paquet `opera` v4 : il reste 435 700 octets sur 2 097 152, environ 352 000 téléchargés (gzip -9), 20 900 triangles, 15 appels, mais **0,6 Mio de textures** : la vue lointaine de La Fayette doit être en couleurs de sommet, sans feuille. Porte : au sud le grand magasin, et non un immeuble ordinaire ; on la garde, `opera` finit déjà là, à 216 m de sa porte d'entrée.

## 3. Découpage

La rue de Maubeuge fait 1 504 m depuis la place Kossuth, 16 m de large partout. **Trois lieux de 500 m sont trop longs** (`augustin` et `champs` remplissent déjà 2 Mio) : quatre. Les coupes prévues à (1000, 2108) et (1320, 2490) tombaient sur des carrefours.

Six lieux. La porte est celle par où l'on entre ; la normale va du parent vers l'enfant. Chaque coupe (sauf la première) a des mitoyens des deux côtés, à 37 m au moins d'un carrefour. Coupes 3 et 4 recalées sur des mitoyens des deux côtés (BD TOPO, T713 : s -50 et 304, immeubles ordinaires). La porte de `maubeuge2` est au bout réel de l'aire de `maubeuge1` (s 304,4). La coupe 5 (s 678) a un mitoyen côté pair mais entame de 6 m un immeuble impair : aucun mitoyen des deux côtés à moins de 80 m (BD TOPO, T654), gardée.

| Ordre | Lieu (parent) | Porte x ; y | Normale | Longueur | De la porte précédente |
|---|---|---|---|---|---|
| 1 | `fayette` (`opera`) | 411,2 ; 1127,5 | 0,969 ; 0,245 | 320 m | 216 m |
| 2 | `peletier` (`fayette`) | 623,7 ; 1354,4 | 0,705 ; 0,709 | 295 m | 311 m |
| 3 | `maubeuge1` (`peletier`) | 741,3 ; 1598,4 | -0,172 ; 0,985 | 355 m | 270 m |
| 4 | `maubeuge2` (`maubeuge1`) | 884,3 ; 1919,6 | 0,476 ; 0,880 | 371 m | 353 m |
| 5 | `maubeuge3` (`maubeuge2`) | 1095,3 ; 2220,7 | 0,640 ; 0,769 | 435 m | 371 m |
| 6 | `maubeuge4` (`maubeuge3`) | 1354,4 ; 2559,5 | 0,363 ; 0,932 | 420 m, jusqu'à la Chapelle | 427 m |

- Ouverts aux voitures, avec voitures garées (règle `garer`), `sansPlace` hérité.
- Ordre : `fayette` à `maubeuge4`. À chaque lieu : enfant, puis parent (`porte-<enfant>`, vue lointaine). `fayette` fait aussi rebâtir `opera`, partagé avec `haussmann`, puis `augustin`.
- Serveur (T650) à redéployer pour ouvrir ces lieux en ligne (B925).
- Coût : 6 paquets neufs de 2 Mio au plus, chargés à l'approche ; page inchangée ; au plus 150 appels et 350 000 triangles par vue (à mesurer).
- Risques : `maubeuge3` et `maubeuge4` (longs ; gare du Nord et ses annexes le long de la rue) ; si un paquet déborde, couper en deux avant tout détail. Relevés T711 (`maubeuge1`, `maubeuge2`) et T712 à recaler sur ce découpage.

## Restes

Relus ligne par ligne contre les paquets du 29 déc. (T710, suites). Clos et ôtés d'ici, le détail est dans la fiche de chaque lieu ou dans `PROGRESS.md` : B951, B956, B959 (« BUS »), B960, B962, B970, B974 à B977, B979 à B983, B1012, B1013, B1016 à B1020, B1023, B1025, B1026, B1047, B1049, B1050, B1024 (église, refaite en B1080), milieu du carrefour Magenta (B1081).

Ce qu'un joueur peut voir, du plus au moins visible :

- B978 : carrefour Magenta, kiosque de s 84, magasin de cycles, second front d'Orvia Emploi, n° 55 et 76 non posés ; un mât à crosse refusé rive nord, aucun n'a de lueur la nuit.
- B959, reste : croix de livraison, zigzag d'un arrêt à gauche, « PAYANT » : aucune source ne donne leur place.
- B1014, B973 : `fayette` / `opera`, porte fermée, le sol passé la ligne est celui d'`opera` et change à l'ouverture ; trois points de bordure sur 25 à la ligne.
- B958 : `maubeuge1`, pan clair au bout de la rue Lamartine (non repris en B1080) ; arêtes sans façade au-delà de 47 m.
- B985, B984 : métiers sans pièce de vitrine (boucherie, cycles, cordonnier, auto-école, timbres) ; `etaler` réduit une pièce trop large au lieu d'en choisir une qui tient ; vitrines de fleuriste peu garnies.
- B975 : le nom sur le lambrequin d'un store côté soleil ne se lit pas à 8 m. B974 : aucune vitrine à 1,3 m dans `maubeuge1`. B981 : terrasses de s 505 à 550 non dessinées.
- B971 : `maubeuge2`, places des deux-roues côté impair (trottoir de 5 m pour 3).
- B989 : carte, « Rue La Fayette » ne s'écrit qu'agrandie deux fois.
- PA00088960 (`maubeuge1`, rang 2 des notables) : pas modelé.

Ce que le joueur ne voit pas :

- B986 : `maubeuge4`, largeurs de chaussée et de trottoirs non mesurées contre le relevé ; annexe de la gare à 15,9 m pour 17,6 m, `bandes` à 23 m pour 30,2 m à l'IGN ; mitoyen ouest de la porte estimé.
- B969 : `peletier`, troisième immeuble de la rangée 19 à 23,0 m par défaut.
- B1015 : `voisin.py`, `_feuille`, le morceau de sol pris au voisin couvre presque toute sa longueur : environ 0,3 Mo par paquet, et change les paquets de tous les lieux raccordés ainsi.
- B972 : `croisee.peindre_sol` garde sa copie de `sol_rue.lisser_enrobe` (même calcul).
