# Lieu `montmartre` : histoire courte

Grands Boulevards, deuxième tronçon : fin du boulevard des Italiens, carrefour Richelieu-Drouot, boulevard Montmartre, 195 m puis 182 m. Chiffres et détails : `docs/details-montmartre.md` ; commerces : `montmartre-commerces.md`.

- T801 : lieu ouvert, hors jeu (brouillon).
- T847 : volumes, ombres, sol (v2). T865 : la rue de Marivaux, au coin du cadre, est fermée du côté de `capucines` par une façade provisoire.
- T866 : commerces recoupés. T873 : façades et devantures ordinaires sans nom (v3).
- Devantures au nom, une par une (`tools/lieux/commun/numeros/montmartre_*.py`), puis lieu assemblé (T923, v4).
- T925, T926, T927 : musée de cire, passages Jouffroy et des Panoramas, théâtre des Variétés, quatre édifices du bout ouest (v5).
- T935 à T938 : devantures des 15, 18 et 23 bd Montmartre, mur du 16 fermé (v6).
- T939 : arbres, troncs écartés des noms, mobilier et vie (v7).
- T941 : raccord avec `capucines`, géométrie et budgets (v8, `capucines` v11) ; lieu ouvert.
- T942 : traversées `capucines` ↔ `montmartre` et leurs essais (brief voisin).
- T943 : voisins relus, catalogue, carte du jeu, crédits et documents à jour.
- T944 : sol de la rue de côté de `capucines` refermé (B1479), façades de la rue de Marivaux entières au bout de la rue (B1475) ; v9, `capucines` v12.
- T945 : relecture corrigée. Bout est prolongé par un boulevard de fond, façades entières au bout de sept rues de côté, 14 bd Montmartre vitré, trois bancs ; v10, `capucines` v13 (sa vue lointaine de `montmartre` seule).

## T1296, la saleté des façades (31 déc., v11)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur sans trait net, vus à la caméra du jeu et en visant les étages.
- **Paquet** : 1 728 568 → 1 746 420 octets (1 301 606 téléchargés) ; mêmes 26 maillages, 47 467 triangles et 21 textures que v10. Atlas `facade` sali ; les édifices à feuille propre (théâtre, passages, musée de cire) ne changent pas.
- **Pied de mur** : `boutiques_montmartre.py` posait ses rez-de-chaussée nus avec le rang propre : 145 triangles sur 197, environ 75 m. Il passe maintenant le rang éclaboussé (`maisons.mur_nu`, `bas`) : 163 sur 197. Reste 21 m, des piles de 1,4 m d'un édifice en rue de côté (B1683).
- **Portes** : aucun triangle commun avec `capucines` de couleur différente. Le bout est, provisoire, est fermé par le décor du lieu lui-même, sali aussi ; `poissonniere`, le suivant, est hors jeu et propre.
- **Où regarder** : boulevard des Italiens, côté sud, au soleil : « Le Marivaux » ; boulevard Montmartre, côté sud : « Au P'tit Panam ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre la version d'avant) : porte de `capucines` + 0,2 %, soleil − 0,6 %, ombre 0,0 %. Appels 64, 60 et 62, à un près (passants).
- **Scintillement**, neuf images à 6 cm d'avance, variation d'un pixel de mur d'une image à l'autre, sale / propre : 0,99 au soleil, 1,06 à l'ombre (4,59 → 4,87 niveaux ; les écarts de plus de 25 niveaux baissent, 2,26 → 1,87 %).
- **Essai** : `t1270-salete.test.mjs` (pied, portes), rouge sur la version d'avant. Pas vu sur un vrai téléphone.

## Dimensions et catalogue

- Chaussée de 16,6 à 17,3 m, trottoirs d'environ 9 m, 35 m de façade à façade ; coude en (931 ; 1253). Détail et sources : `docs/details-montmartre.md`.
- Rang 39, enfant de `capucines` ; porte (783 ; 1126), normale (0,76 ; 0,65), barrière, voitures admises ; `proto` 22, `aCote`, ni `prendA` ni `cedeA`. Bout est, en (1109 ; 1291) : fermé en attendant `poissonniere`. Sur la carte du joueur : « Boulevard Montmartre » seul (« Boulevard des Italiens » est écrit par `capucines` ; en double, les noms clignotaient au pincement).

## Chiffres au raccord (contrôle du lieu, T945)

| | `montmartre` v10 | `capucines` v13 | Plafond |
|---|---|---|---|
| Triangles au pire point | 49 747 | 52 604 | 60 000 |
| Fichier, octets | 1 728 568 | 1 863 948 | 2 097 152 |
| Appels du lieu | 32 | 33 | 40 |
| Textures, Mio | 22,5 | 22,4 | 24 |

Téléchargés : 1 288 693 et 1 391 003 octets sur 1 600 000. Les deux lieux ensemble, au pire (T944, non remesuré) : 118 appels et 259 458 triangles (plafonds 150 et 350 000). `camera-coupe` : 27,3 pour mille (`capucines` 39,1, sur 40).

## Limites connues

- Fond de la rue Favart : la caméra peut entrer dans les murs, et un poteau passer devant elle (B1499).
- Porte de `capucines` : ni arbre ni voiture garée à moins de 20 m (quatre arbres du relevé non plantés).
- Rues latérales : rez-de-chaussée répétés, pas de lucarnes sur les boulevards ; 16-18 Italiens en maison ordinaire (B1262). Opéra-Comique : deux flancs seulement (B1420).
- Hôtel des ventes de la rue Drouot non dessiné (droits). Le 14, fermé et sans nom, a des baies vitrées ordinaires (T945) ; le 16 n'est pas lu sur photo.
- Marges minces : textures 22,5 Mio sur 24, appels 32 sur 40.
- Temps d'image non mesuré ; jamais vu sur iPhone. En ligne, fermé tant que le serveur est sous le niveau 22.

- Les trois bancs de T945, en (870,3 ; 1188,6), (881,4 ; 1223,3) et (949,7 ; 1247,8), ne viennent pas du relevé.
- Angle arrondi du boulevard Haussmann, vu de (871 ; 1270) cap 131 : la caméra entre dans l'immeuble, qui s'ouvre sur du vide (B1500).

## Bout est provisoire : l'ôter quand `poissonniere` ouvrira

Derrière la barrière, `style.prolonge` (`commun/prolonge.py`) dessine le boulevard Poissonnière sur 355 m (au-delà, l'aire de `bonnenouvelle`) d'après le tracé de `docs/details-poissonniere.md` : façades de l'atlas, sol, arbres légers, fond bâti. Rien n'y est solide ni atteignable. Ses triangles portent la clé `poissonniere/voisin` : le moteur les cache dès que ce lieu est montré, même si l'on oublie la suite. Pour l'ôter du paquet : supprimer la clé `prolonge` de `tools/lieux/montmartre/fiche.json`, ouvrir le bout par la porte (la barrière et la bande de `recul` partent avec la fermeture), monter la version, rebâtir `montmartre` et `capucines`, puis retirer la ligne « bout est » de `t945-bouts`. Aucun autre fichier ne change ; `prolonge.py` peut servir au bout est du lieu suivant.

## À confirmer

- Angle arrondi du 15 Italiens vers la rue de Gramont, dessiné à plat (B1356).
- Deux caractères chinois du bandeau du 23 bd Montmartre, tracés à la main (B1428).
- Parties hautes de l'Opéra-Comique, devinées (B1420) ; travées et combles des immeubles, estimés.
- Noms lus sur photo et non recoupés : `montmartre-commerces.md`.
