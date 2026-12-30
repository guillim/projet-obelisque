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
- T928 : traversées `garnier` ↔ `capucines` éprouvées à pied et en voiture (`t928-traversee-capucines.test.mjs`), v9. Trois jointures d'aire ne se recouvraient que de 1 m : murs invisibles pour les voitures (s = 305 et 344). Deux boîtes d'aire se recouvrent d'au moins 2,05 m dès qu'une voiture passe (rayon 1 m ; à pied 0,7 m suffit). Bout sud de la rue de côté raccourci de 4,5 m (`t423` : caméra hors du sol dessiné), fermé par sa barrière.
- T940 : reprise après relecture (v10). Crédit lyonnais de près : pierre à refends, croisées au fond d'un tableau, chambranles, grilles, chaînes de pierre aux deux bouts ; bandeau illisible du 26 et lettre isolée du 34 ôtés ; trois voitures garées ôtées avant `garnier` (`style.sans_garees`) ; « Le Centorial » et l'hôtel du nord jugés cachés sur vues.
- Ensuite : raccord avec `montmartre`.

## Dimensions et catalogue

- Boulevard de 362 m, cap 40,17° ; chaussée d'environ 17 m, trottoirs d'environ 9 m, 35 m de façade à façade ; égouts de 19 à 34,5 m. Détail et sources : `docs/details-capucines.md`.
- Rang 39, enfant de `garnier` ; porte (507 ; 893), normale (0,764 ; 0,645), barrière, voitures admises ; `proto` 20, `aCote`, `prendA` 130 (`moteur.md`). Sur la carte du joueur : « Boulevard des Capucines » et « Boulevard des Italiens ».

## Limites connues

- Bout fermé : sol jusqu'à 32 m derrière la barrière, puis une façade au bord du cadre (B1218).
- Les neuf rues latérales ne s'ouvrent que sur 25 à 40 m environ (B1201).
- Des platanes du relevé se dressent dans la file de stationnement près de la porte ; un tronc passe devant l'une ou l'autre enseigne en marchant.
- Le grand magasin de l'angle reste une rangée ordinaire ; les terrasses vitrées basses manquent (B1217).
- Marges minces : `camera-coupe` 500 poses sur 12 592 (39,7 pour mille sur 40 ; boîte 6 de `style.aire` resserrée de 0,15 m de chaque côté, bord nord de la boîte 0 de 0,25 m, pour y tenir), textures 22,3 Mio sur 24.
- Temps d'image non mesuré ; jamais vu sur iPhone. En ligne, fermé tant que le serveur est sous le niveau 20.

## Au raccord avec `montmartre`

- B1248 : ôter le `fonds` de la rue de Marivaux, remettre `style.cadre` de 396 à 364 (le sol ajouté et la façade de fermeture partent), ôter `capucines > montmartre` (352) de `CONNUS` dans `t715-murs` ; B1218 se ferme avec.
- `montmartre` est encore à `proto` 16 : le monter.
- Restent sous les plafonds (T940) : 8 044 triangles, 286 524 octets, 249 757 téléchargés, 13 appels, 1,7 Mio de textures.
