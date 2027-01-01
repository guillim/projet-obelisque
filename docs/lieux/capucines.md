# Lieu `capucines` : histoire courte

Grands Boulevards, premier tronçon (boulevard des Capucines, début du boulevard des Italiens), 362 m. Chiffres et détails : `docs/details-capucines.md` ; commerces : `capucines-commerces.md`.

- T800 : lieu ouvert, hors jeu.
- T828 : volumes, ombres, sol. T846 : commerces recoupés.
- T853 : façades et devantures ordinaires sans nom (v3). T865 : rue de Marivaux (v4).
- Devantures au nom, une par une (`tools/lieux/commun/numeros/`), fusionnées sans rebâtir le paquet.
- T912 : lieu assemblé et bâti une fois (v5), coffre d'angle remis au coin de la rue des Italiens.
- T914 : ancien siège du Crédit lyonnais et Palais Berlitz dessinés d'après photos (v6) ; café du 4 et cinéma du 32 reconnus faits.
- T921 : deux essences d'arbres, troncs écartés des noms, terrasses, abris et kiosques (v7, avec le cinéma du 2 de T922).
- T924 : raccord avec `garnier` (v8, `garnier` v11), lieu ouvert ; bout est fermé en attendant `montmartre`.
- T929 : voisins relus, catalogue, carte du jeu, crédits et documents à jour.
- T928 : traversées `garnier` ↔ `capucines` éprouvées à pied et en voiture (`t928-traversee-capucines-banc.mjs`), v9. Trois jointures d'aire ne se recouvraient que de 1 m : murs invisibles pour les voitures (s = 305 et 344). Deux boîtes d'aire se recouvrent d'au moins 2,05 m dès qu'une voiture passe (rayon 1 m ; à pied 0,7 m suffit). Bout sud de la rue de côté raccourci de 4,5 m (`t423` : caméra hors du sol dessiné), fermé par sa barrière.
- T940 : reprise après relecture (v10). Crédit lyonnais de près : pierre à refends, croisées au fond d'un tableau, chambranles, grilles, chaînes de pierre aux deux bouts ; bandeau illisible du 26 et lettre isolée du 34 ôtés ; trois voitures garées ôtées avant `garnier` (`style.sans_garees`) ; « Le Centorial » et l'hôtel du nord jugés cachés sur vues.
- T941 : raccord avec `montmartre`, géométrie et budgets (v11, `montmartre` v8) ; bout ouvert.
- T944 : bande sans sol au bord de la rue de côté refermée (v12, `montmartre` v9).
- T945 : rebâti pour la vue lointaine de `montmartre` v10 (v13), rien d'autre.
- T1321 : Maison dorée (20 Italiens) modelée, v15 ; reste 400 triangles au pire point de vue (`docs/details-capucines.md`).

## T1296, la saleté des façades (31 déc., v14)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 863 948 → 1 889 420 octets (1 409 402 téléchargés) ; mêmes 28 maillages, 50 000 triangles et 22 textures que v13. Un seul atlas `facade`, sali ; les sièges de banque et les cinémas gardent leurs feuilles propres.
- **Pied de mur** : 280 triangles de mur au sol sur 284 sont éclaboussés.
- **Portes** : 584 triangles des façades de `garnier` sont copiés ici ; dans v13, propre, 14,4 % n'avaient pas la même couleur que dans `garnier` v12, sali ; aucun dans v14. Dans l'autre sens (`loin-capucines-*` de `garnier`, 727 triangles), aucun écart avant ; `garnier` v13 évite les 28,3 % que `capucines` v14 aurait créés. Aucun écart avec `montmartre`.
- **Où regarder** : boulevard des Italiens, côté sud, au soleil : « Quik », « Shinko », « La Brigande » ; boulevard des Capucines, côté nord, à l'ombre : « Nocibay », « Mangue ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version d'avant) : porte de `garnier` + 0,3 %, soleil − 0,2 %, ombre + 2,0 %. Mêmes appels (62, 73, 86).
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,94 au soleil, 0,96 à l'ombre.
- **Essai** : `t1270-salete.test.mjs` (pied, portes), rouge sur la version d'avant. Pas vu sur un vrai téléphone.

## Dimensions et catalogue

- Boulevard de 362 m, cap 40,17° ; chaussée d'environ 17 m, trottoirs d'environ 9 m, 35 m de façade à façade ; égouts de 19 à 34,5 m. Détail et sources : `docs/details-capucines.md`.
- Rang 38, enfant de `garnier`, parent de `montmartre` (rang 39) ; porte (507 ; 893), normale (0,764 ; 0,645), barrière, voitures admises ; `proto` 20, `aCote`, `prendA` 130 (`moteur.md`). Sur la carte du joueur : « Boulevard des Capucines » et « Boulevard des Italiens ».

## Limites connues

- Porte de `montmartre` : ni arbre ni voiture garée à moins de 20 m (deux platanes du relevé au sud, y 347,2 et 358,4, non plantés).
- Les neuf rues latérales ne s'ouvrent que sur 25 à 40 m environ (B1201).
- Des platanes du relevé se dressent dans la file de stationnement près de la porte ; un tronc passe devant l'une ou l'autre enseigne en marchant.
- Le grand magasin de l'angle reste une rangée ordinaire ; les terrasses vitrées basses manquent (B1217).
- Marges minces : `camera-coupe` 500 poses sur 12 592 (39,7 pour mille sur 40 ; boîte 6 de `style.aire` resserrée de 0,15 m de chaque côté, bord nord de la boîte 0 de 0,25 m, pour y tenir), textures 22,3 Mio sur 24.
- Temps d'image non mesuré ; jamais vu sur iPhone. En ligne, fermé tant que le serveur est sous le niveau 20.

## Raccord avec `montmartre` (T941)

- Le `fonds` de la rue de Marivaux est ôté, `style.cadre` revenu à 364 et `capucines > montmartre` sorti de `CONNUS` (`t715-murs`) : B1248 et B1218 fermés.
- Le sol change de lieu à 2 m passé la porte. La rue de Marivaux repart en arrière : `montmartre` y garde son sol (`repli.sol_garde`), `capucines` ôte le sien (`voisin.sol_sans`).
- Voisins, catalogue et documents : T943 (`montmartre.md`) ; traversées : T942.
- T944 : la limite entre les deux sols passe à y −25 du repère de la porte, sous l'immeuble plein entre la rue de côté et la rue de Marivaux. À y −40, elle dépassait le `cadre` de `montmartre` (y −35) : 5 m sans sol d'aucun lieu, et `t423-rues` rouge (B1479).
