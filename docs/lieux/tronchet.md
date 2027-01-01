# Rue Tronchet (lieu `tronchet`)

Depuis T556, son parent est `madeleine` (`madeleine.md`), qui porte sa vue lointaine ; lire `madeleine` pour `royale` dans le raccord ci-dessous.

## T1311, la saleté des façades (1er janv., v38)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Coulures sous les appuis et les balcons, vitres et boutiques propres, pied de mur éclaboussé.
- **Paquet** : 1 878 364 → 1 903 368 octets (1 436 314 téléchargés, 193 784 libres) ; mêmes 31 maillages, 52 740 triangles et 16 textures. Annexes `tronchet-mathurins` v5 et `tronchet-vignon` v6.
- **Bâti propre**, il diffère du v37 publié par ses seules vues lointaines de `haussmann`, salie depuis : v38 les met à jour.
- **Atlas** : les rangées cédées aux photos de boutiques tombaient sur la bande du pied éclaboussé ; `pres_coupe.deplace` les met ailleurs, à la même densité (42,0 texels/m).
- **Pied de mur** : 214 triangles de mur au sol, tous éclaboussés, avec `pied_nu` (`fiche.md`).
- **Porte `haussmann`** : luminosité copie / vrai mur, atlas compris, médiane : 0,94 → 1,00 pour le mur d'ici copié là-bas, 1,05 → 1,00 dans l'autre sens, où 16 % des triangles restent à plus de 5 % (49 % avant, 11 % d'écart au pire).
- **Limite avec `madeleine`, restée propre** : à l'angle de la place, en haut de la place de la Madeleine. Sa vue d'ici (20 triangles de mur) est 12 % plus claire que le vrai mur (6 % avant). On voit un immeuble clair à côté du premier immeuble marqué, sans trait.
- **Où regarder** : rue Tronchet en montant vers le boulevard Haussmann. À droite, au soleil : « Falconerie », « Christine Faure », « Hôtel Masséna ». À gauche, à l'ombre : « Michel Croizel », « Arthus », « No Smocking », « Étame ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre le paquet publié) : porte − 0,2 %, soleil − 0,7 %, ombre − 0,1 %. Appels 77, 64, 82.
- **Scintillement**, neuf images en avançant, variation d'un pixel de mur, sale / propre : 1,05 au soleil, 0,98 à l'ombre.
- **Essai** : `t1270-salete.test.mjs`, rouge sur v37. Pas vu sur un vrai téléphone.

## T382, le brouillon (25 déc.)

x ±14 m, y 662 à 960 (±11,4 jusqu'à y 688 : un front en saillie à l'ouest). Style `rue` (et non `boulevard` : rue étroite, pas de bancs doubles ; les deux n'ont pas été comparés à l'image). Cotes : `docs/details-haussmann.md`.

- Du relevé : 74 arbres de la Ville (42 à l'ouest, 32 à l'est, grandeur d'après la hauteur), étages des immeubles. Écrits dans la fiche : 18 mâts de 7 m (éclairage public, ceux de la voie Tronchet ; le relevé T380 en compte 19), 4 bancs (rapprochés ou tournés pour garder le devant libre), 5 passages, pavés de y 682 à 976.
- Fond : tour d'angle ronde à dôme à (-1, 1039), 45 m, et un bout de façade, sans nom (`commun/fond_angle.py`).
- Aire à ±14 et non ±14,2 : à 14,2 la caméra passait à moins de 45 cm d'une face sur 46 ‰ des poses (seuil 40).
- `lieu.mjs tronchet --neuf` : 786 356 octets (37 %), 21 268 triangles au pire (35 %), 20 appels, 17,8 Mio de textures (74 %), aucun `ATTENTION`. Feuille de sol de 512 × 1280 pour tenir ce budget (46 cm par texel en travers).
- Image : cinq vues à la caméra de jeu, avec `royale` retiré à la main de `shared/lieux/index.ts` le temps de la sonde (sinon la zone ne s'ouvre pas). Jamais vue enchaînée à la rue Royale ; temps d'image non mesuré ; rien sur iPhone.

## T383, le raccord à la place de la Madeleine (25 déc.)

Paquets `tronchet` v2 et `royale` v18, à bâtir dans cet ordre (`rangees.json`). `ZONES_PROTO` 3 : **un serveur pas redéployé laisse la rue fermée en ligne** ; hors ligne elle s'ouvre.

- **Porte** à y 662, `sansPlace` 0 : passé la porte, rien de la place de la Concorde n'est dessiné. Fermée : une barrière de ville basse (`porte-tronchet`, descend en 1,2 s) et, derrière, la rue vue de loin (`loin-tronchet-*`, 822 triangles) : mêmes fronts, mêmes faîtes, mêmes platanes, sans relief ni voitures.
- **Retour** : `repli-*` redessine le nord de l'église (coupée à y 590), les fronts, platanes, candélabres et sol de la place. Relais à 180 m de la porte.
- **Sol** : la feuille commence 3 m avant le cadre ; au bord même elle se répétait et tirait un trait clair en travers de la chaussée.
- **Angles** : `batis` ferme l'angle de deux fronts, immeuble du bout compris (27 cm de ciel sur toute la hauteur avant).
- **Îlot** : trapèze de ±3,5 m à y 664 à ±1,1 à 675,5 ; 3,5 m de chaussée de chaque côté.
- **Mesuré (émulation, x 1, regard vers l'église)**, y 670 / 690 / 720 / 800. Église réelle : 65 / 68 / 73 / 64 appels, 153 à 174 milliers de triangles. Repli, ou paquet royale en cours de reprise : 67 / 90 / 62 / 62 appels, 118 à 165 milliers. Au pire du trajet à pied : 135 appels, 296 089 triangles à (4,8, 657,3), regard au sud.
- **Parcouru au clavier** : à pied de la rue Royale au bout de Tronchet et retour ; à la moto de la rue Royale à y 895, puis demi-tour au fond et retour par l'autre côté de l'îlot (deux trajets).
- Limites : temps d'image non mesuré, rien sur iPhone. La vue lointaine n'a ni voitures ni marquage : ils apparaissent quand la barrière descend.

## T384, maisons, sol sous couvert, tour (25 déc.)

Paquet `tronchet` v3. Outils communs : `commun/maisons.py` (neuf), `brouillon.py` (`fronts_de`, `user_sol`, `grilles`, `seuil`), `fond_angle.py`.

- **Maisons** : 36 dans `style.fronts` ; coupes en y lues sur les volumes de la Ville qui touchent le front (le relevé n'a qu'une emprise de 194 m à l'est). Corniches de 19 à 26,3 m, réparties d'après les étages de ces volumes : la hauteur de chaque maison est à l'estime. Cinq genres, cinq tons de pierre. Croisées à 0,32 m derrière le mur, vitrines à 0,35, portes à 0,26 ; sous un balcon ou une corniche, une bande de mur à l'ombre.
- **N° 7** (y 715,6 à 733,4) : palais toscan, trois étages, arcades au rez-de-chaussée, fenêtres cintrées, corniche à modillons. Ses bossages se lisent mal à l'ombre.
- **Atlas** : les pièces prennent la rangée de l'ordonnance de la rue Royale (24 à 40,2 m), que ce lieu ne lit pas. Même mémoire.
- **Soleil** : à 30° de hauteur, des maisons de 22 m ombrent toute la rue. Celles de l'ouest ne portent que le quart de leur ombre (`ombre_fronts`) : **choix d'image, pas la réalité**. Sans lui, ni façade ni sol au soleil en bas.
- **Sol** : feuille de 640 texels en travers (37 cm par texel au lieu de 46) ; taches de soleil sous les couronnes, filet d'eau, usure, cadre et grille au pied des arbres. Usure et chaleur montent sur 12 m depuis la porte (`seuil`).
- **Branches** : assombries au-dessus de la fourche par les couleurs du modèle ; encore claires de près.
- **Aire** : première boîte à x 13,45, une quatrième à 14,1 (y 803 à 867, front de biais). Bannes rares : elles seules faisaient dépasser `camera-coupe`.
- **Mesuré** (`lieu.mjs`) : 50 935 triangles (85 %), 31 appels, textures 21,1 Mio (88 %), 1 398 812 octets (67 %). Vers l'église depuis (4,8, 657,3) : 135 appels, 305 046 triangles (296 089 avant).
- **Reste** : la rue vue de la place (`loin-tronchet-*`, paquet royale v18) garde les anciens faîtes, jusqu'à 1,4 m d'écart et plus : `t383-raccord` échoue tant que `royale` v19 n'est pas bâti. Essayé hors du dépôt : l'essai passe, royale à 91 % des octets et 98 % des triangles. Temps d'image non mesuré, rien sur iPhone.

## T389, la porte du boulevard (25 déc.)

Paquet v4. La rue s'arrête à y 960 ; au-delà, `loin-haussmann-*` et `porte-haussmann` (`haussmann.md`, T389). `fond_angle.py` est parti. Rue des Mathurins : l'angle de deux fronts se ferme jusqu'à 1 m d'écart et 60° d'ouverture, plus de ciel entre eux. Arbres triés par y : l'ordre de la réponse de la Ville changeait le paquet d'un jour à l'autre. 39 appels sur 40 : **plus de place pour un matériau de plus**.

## T402 (25 déc.)

Paquet v5 : la vue lointaine du boulevard suit ses pignons corrigés. Rien d'autre ne change.

## T442, la porte fermée et le retour (25 déc.)

Paquet v6.

- **Fente de ciel** à gauche de la grande tour : c'était la rue du Havre, que le boulevard montre lui-même en vue lointaine ; `au_loin` prend maintenant aussi ces vues-là, avec un fond sombre derrière ses boutiques (`voisin.fonds`).
- **Pan brun** à l'angle de l'est : la première travée du boulevard, à 13,8 m de l'axe, tombait sous la règle « rien avant la porte à moins de 14 m » ; 13,6 m.
- **Troncs carrés** : les arbres du boulevard à moins de 34 m de la porte sont de vraies copies du modèle de tronc, dans le même lot (aucun appel). Porte ouverte, le boulevard pose les mêmes au même endroit.
- **Chaussée en bandes floues** au retour, église pas encore chargée : `repli-sol` étirait 1 m de rue sur 207 m. Le morceau le plus uni et le mieux éclairé de la rue (5,5 m par 9 de pavé, 3,9 m par 7,7 de dalle) est posé à sa vraie taille, en miroir d'un pavé à l'autre ; avant y 600, au loin, un seul texel.
- Mesuré (`lieu.mjs`) : 39 appels sur 40, 50 306 triangles au pire (84 %), 1 459 296 octets (70 %).

## T451 (26 déc.)

Paquet v7 : fronts redessinés (`haussmann.md`, T451). Vue lointaine du boulevard à 32 pixels au lieu de 20 (`voisin.pixels`). `royale` v22 : même mobilier allégé (rebâti), et sa vue de la rue.

## T455 (26 déc.)

Paquet v8 : sa vue du boulevard montre l'ouverture vers l'ouest (`augustin.md`). 47 766 triangles, 38 appels.

## T553, les vrais commerces (26 déc.)

Paquet v10. 50 des 52 façades du relevé (`details-tronchet.md`) ; les deux autres, au-delà de y 960, sont sur un mur du paquet `haussmann` (T557).
- **Où** : `style.commerces` de la fiche ; **quoi** : une ligne par commerce dans `BOUTIQUES` (`boutiques.py`). `Maisons.front` laisse le rez-de-chaussée libre là où il y a un commerce, mais tire au sort comme avant : les étages n'ont pas bougé d'un sommet.
- **Trois rangs** : vitrine profonde 1,3 m et deux rangées d'objets (six commerces), 0,9 m, 0,62 m. Fond peint, sol, joues, rampe de plafond, silhouettes découpées, glace, puis bandeau. Le plafond de la vitrine touche le dessous du bandeau : plus de jour.
- **Lettres** : 60 % du bandeau au moins, traits de 0,16 à 0,24 ; largeur du panneau calculée sur le texte, donc jamais étiré ni coupé. Long bandeau (plus de 15 m) : le nom deux fois.
- **Arbre devant l'enseigne** : drapeau à pictogramme à un bout (bas à 2,95 m), ou nom sur le lambrequin du store (bas à 2,75 m).
- **Terrasses** : les quatre du relevé seulement (Café de la Colonnade et Hôtel du Maréchal, un rang de tables ; Le Dimanche et Le Village du Temple, deux). Les trois terrasses tirées au hasard sont ôtées.
- **Le côté au soleil** reçoit deux fois la lumière de l'autre : sa matière est à 0,6, sinon les vitrines claires blanchissaient.
- **Pièges** : sans retour en bois entre la pile et le mur, un filet noir en pointillé longe la devanture ; le fond d'une enseigne se tire depuis son dernier texel, plus loin on attrape la première lettre ; un front d'une rue de côté peut prendre les commerces de la rue (filtrer par côté de l'axe).
- **Coût** (`lieu.mjs`, avant → après) : 47 759 → 50 837 triangles au pire, 37 → 39 appels sur 40 (le mobilier passe de trois blocs à deux), 1 541 168 → 1 776 560 octets, 20,0 → 23,6 Mio sur 24. Aucun programme de plus. **Les textures sont au plafond.**
- **Limites** : la rue vue du boulevard ou de la Madeleine, quand le paquet n'est pas chargé, garde ses façades peintes ordinaires. Rue Vignon, les cinq commerces se voient par-dessus la haie. Temps d'image non mesuré, rien vu sur un vrai iPhone.

## T570 (27 déc.)

v15 : rien de neuf dans la rue ; le boulevard s'y voit avec ses vrais commerces. 1 766 800 octets, 49 745 triangles au pire, 39 appels, 23,6 Mio.

## T571, relecture du 27 décembre

Paquet v16.
- **Pignons.** Deux rangées qui se touchent à angle droit ont chacune un pignon de pierre dans le plan de la façade de l'autre. D'un lieu à l'autre, personne ne le voyait à la construction : de grands aplats beiges couvraient les étages à l'angle nord-est de la Madeleine dès que la rue s'ouvrait. `commun/pignons.py`, appelé à l'écriture de tout paquet (`zones.py`), lit les façades du lieu et de ses voisins (parent, enfants, `liens`) et taille les pignons autour d'elles ; ce qui dépasse au-dessus reste. Ici 978 m² ôtés, 281 à `madeleine`, 255 à `havre`, 0 à `royale`.
- **Façade seule** (`bouts`, au bord du cadre) : 3,4 m d'épaisseur au lieu de 16, et son bout porte des fenêtres. C'était le pan beige de 16 m sur 26 en travers de la rue de côté, à (24 ; 951), dans le paquet `haussmann`.
- **Locaux vides** (`commun/vitrines_vides.py`) : toits de Paris la nuit (« Ouverture prochaine »), papier kraft (« Travaux en cours »), rideau roulant peint, feuillage (« Bientôt ici »). Plus d'affiches rouges et bleues, plus de baies blanches.
- **Bambin Baleine** remplace l'ancien nom de y 762 à 771 : baleine, phare, plus aucun bateau.
- **Mesuré** (`lieu.mjs`, v14, v15 de T570, puis v16) : 1 769 700, 1 766 800, 1 785 036 octets ; v16 : 49 862 triangles au pire, 39 appels, 23,9 Mio. **Textures pleines.**

## T574 (27 déc.)

Paquet v17 : Saint-Corentin remplace l'ancien nom de y 701 à 711, à un son de son modèle. 1 785 252 octets ; triangles, appels et textures inchangés.

## T607 (27 déc.)

Paquet v18, carrefour du bout de la rue (`rues-liaison.md`, « T607 »). `blocs` 1 : 34 maillages au lieu de 39, même image. Trois annexes à barrière seule (`tronchet-mathurins`, `tronchet-vignon`, `tronchet-vignon-vignon`, 8 060 octets) ; les rues de côté déjà dessinées servent de vue lointaine (`garde`) et partent quand le voisin est montré ; les jardinières des trois bouches cèdent à la barrière (25 solides ôtés, rien ne retient plus au passage). Hôtel Céruléen de y 834 à 841. Mesuré : 1 768 372 octets, 37 appels sur 40, 50 831 triangles au pire, 23,9 Mio. Tant que `mathurins` et `vignon` sont `horsJeu`, rien n'est demandé et la rue garde ses bouts fermés.

## T672

Paquet v19. Le front est de la placette de la rue Vignon et ses cinq commerces restent dessinés quand `vignon` est montré ; plus au sud, les maisons du bout fermé sont celles de `vignon` (`style.maisons_fixes`), et tout ce bout part à l'ouverture (boîte allongée de 52 à 90 m : un mur restait en travers de la rue Vignon). Mesuré : 1 778 968 octets, 37 appels, 51 584 triangles au pire, 23,9 Mio. Détail : `rues-liaison.md`, « T672 ».

## T715 (28 déc.)

Paquet v23, annexe `tronchet-vignon` v3 : rebâti sur `vignon` v9 et `haussmann` v20. `voisin.sous` (nouveau) : un coin de sol posé 6 cm dessous, là où ni `haussmann` ouvert ni `tronchet` n'en mettait (25 à 40 ; 960 à 964). `voisin.ecarter` ôte aussi un fond debout de l'aire en x 40,25. Vu en jeu, `vignon` refusé puis ouvert : `vignon.md`, « T715 ».

## T900 (29 déc.)

Paquet v26 : Café Madeleine, Michel Croizel et Saint Jamais en haute définition (`devantures-hd.md`, « Rue Tronchet »). `eglise` et `magasins` cèdent des rangées à `boutiques`. 55 521 triangles au pire (v25 : 55 813), 39 appels, 1 823 768 octets, 23,8 Mio.

## T901 (30 déc.)

Paquet v27 : Centrale d'Optique, Pierre Cuvex et Caramel en haute définition, corniches des six fermées jusqu'au mur, devantures simples refaites. `facade` et `sol` cèdent aussi des rangées. 55 357 triangles au pire sur 60 000, 39 appels sur 40, 23,83 Mio de textures sur 24, 1 804 512 octets sur 2 097 152. **Pour la suite** : il reste un appel et 0,17 Mio ; une adresse de plus ne coûte ni l'un ni l'autre tant que les photos tiennent dans `boutiques`.

## T668 (27 déc.)

Paquet v18 : `loin-haussmann-mur-ombre` et `loin-haussmann-volumes` changent de quelques triangles (383 → 381, 1 828 → 1 833 à la première reconstruction) parce que `haussmann` v17 montre un `havre` différent ; les 37 autres maillages, les textures, la simulation et la vie sont identiques à v17.

## T726 (28 déc.)

Paquet v25 : porte fermée, la rue des Mathurins continue vers l'est jusqu'à x 88 au lieu de finir en x 39,7 sur une maison en travers (`ouverts`, `fonds`, `maisons_fixes`, `voisin.sous` : `fiche.md` ; vues : `vignon.md`, « T726 »). 55 813 triangles au pire, 39 appels, 1 823 464 octets, 23,9 Mio.
