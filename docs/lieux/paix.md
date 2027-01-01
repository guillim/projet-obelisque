# `paix` : début de la rue de la Paix (T738, T739)

Relevé : `docs/details-paix.md`. Enfant de `vendome`, porte (465 ; 555), cap 82,13°, cadre [440,515,550,665]. **Fermé (`horsJeu`)** : ni raccord ni `ZONES_PROTO`. Façades dessinées : n° 1, 3 et 5 (T739) ; le reste est le brouillon (T740).

Budget (v3) : 1 006 028 octets (747 450 téléchargés), 19 798 triangles, 13 appels pour le lieu, textures 23,8 Mio sur 24 : **plus de place pour une image**, T740 doit d'abord en rendre (la feuille des façades fait 1024 × 1280). Sans les bras des Capucines et de Casanova (B1085).

## Trois vues, hauteur de joueur (`cd client`)
- enfilade depuis la porte : `node test/lieu.mjs paix --vue 465.7,560,82`
- à 8 m, face au n° 3 : `node test/lieu.mjs paix --vue 469.3,618,172`
- à 4 m d'une devanture (n° 1) : `node test/lieu.mjs paix --vue 461.9,593.8,172`

## Les n° 1, 3 et 5 (T739, `tools/lieux/commun/facades_paix.py`)
- **Une image par façade** (`facades_paix_atlas.py`, 48 px au mètre environ, devantures plus fines) et un vrai relief : baies creusées de 0,30 à 0,45 m, encadrements, frontons, corniches, consoles. Deux maillages : `paix-fronts` (pierre, matière `t38-vitres`), `paix-fronts-fer` (balcons, `grille-fer`) ; aucun programme de dessin nouveau.
- **La fiche** : `style.facades_propres` (voir `fiche.md`). La construction refuse si les maisons ont bougé de plus de 0,3 m.
- **`remplace: vendome-loin`** : la silhouette lointaine de la place Vendôme passait devant les n° 1 et 3.
- **Essai** : `client/test/t739-paix.test.mjs` (travées, creux, hauteurs, voisins sans image commune, budget).
- **Rugosité de la pierre : 185/255 au plus** (`MAT`). Le masque est huit fois plus grossier que la couleur : au bord d'une vitre, la pierre claire reçoit un peu de son métal. Avec le gain de teinte (2,3) et une pierre plus mate, le calcul du reflet de three divise par un nombre qui passe par zéro : points blancs et colorés sur les tableaux de fenêtre. Essai dans `t739-paix`.
- **À l'ouverture de `paix`** : ôter la façade de `vendome` qui ferme la rue derrière la porte (`vendome-murs`, 93 points) et sa copie vue de `rivoli` (`loin-vendome-mur`, 93, `loin-vendome-sol`, 104), au raccord (B1085). **Ne pas mettre tout `vendome-murs` dans `remplace`** : la place perdrait ses autres murs. D'ici là, deux cas connus dans `t715-murs`, au nombre exact.
- **Avant l'ouverture** : saleté et vie par fenêtre sur les immeubles communs (B1796 ; `docs/domaines/decor/facades.md`, « Every new street »).
- **Limites** : retour du n° 1 sur les Capucines au brouillon ; derrière sa balustrade, un fond sombre peint cache le bas des croisées ; de près, de fines reprises de pierre restent à gauche des deux portes cochères ; ni buis au n° 5, ni souches de cheminée ; marche de seuil de 17 cm au n° 5 (le bord de l'aire arrête à 1,3 m du vantail).
