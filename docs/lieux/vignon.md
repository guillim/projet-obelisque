# Lieu `vignon`

## T1311, la saleté des façades (1er janv., v21)

Même saleté et même dosage que `haussmann` (`haussmann.md`, section T1270), par `style.salete`. Rues Vignon, Godot-de-Mauroy et de Sèze.
- **Paquet** : 1 641 388 → 1 669 816 octets (1 252 977 téléchargés) ; 16 maillages, 55 858 → 55 856 triangles, 15 textures. Les 2 triangles de moins sont dans la devanture peinte `vignon-boutiques-ombre2`, derrière la boutique proche `marmite` : 30 → 28, hauteurs 2,36 → 2,24, 2,42 → 2,44 et 1,60 → 1,55 m ; cause non établie.
- **Bâti propre**, il ne redonne pas le v20 publié : 1 641 168 octets, mêmes triangles dans un autre ordre, et un coin de façade de fond déplacé de 0,5 m par un changement d'outil du 30 déc. (T1311 n'y est pour rien).
- **Maison jaune** (8, rue Godot-de-Mauroy) : ses croisées peintes étaient sur la bande du pied éclaboussé. Elles passent à z 33,9 à 38,34 de l'atlas, et la saleté du bas des vitrines saute ce rectangle (`FA.cases`, `salete.facades`), sinon elle y faisait un trait à mi-hauteur. Cette maison reste presque propre.
- **Pied de mur** : 764 triangles de mur au sol, tous éclaboussés, avec `pied_nu` (`fiche.md`).
- **Portes** : aucun mur commun avec `tronchet`. `madeleine` reste propre : la limite tombe à l'angle de la place ; les derniers immeubles d'ici sont marqués, la place au fond est claire.
- **Où regarder** : rue Vignon, au soleil : « Atelier Poké », « Serrurerie » ; à l'ombre : « Pierre Oteizac », « Midi Bowl », « Hôtel Le Vignon ». Rue Godot-de-Mauroy : « Le Beckett », « Tonegawa ».
- **Temps d'image** (`ab-zones.mjs`, 24 paires, rendu logiciel, contre le paquet publié) : porte + 0,5 %, soleil − 0,4 %, ombre + 0,5 %. Appels 78, 72, 89 → 91. Le lieu a autant de maillages qu'avant : les 2 appels d'écart viennent d'ailleurs, cause non cherchée.
- **Scintillement**, sale / propre : 1,03 au soleil, 0,97 à l'ombre.
- **Essais** : `t1270-salete.test.mjs`, rouge sur v20 ; `t732-godot` lit les croisées à leur nouvelle place. Pas vu sur un vrai téléphone.

## T589

Relevé et brouillon (27 déc.), `horsJeu` en attendant le raccord (T591). Relevé : `docs/details-vignon.md`. Fiche `tools/lieux/vignon/` : constructeur `croisee`, repère (81,3 ; 667,7) cap 106,2° (y le long de la rue Vignon), cinq boîtes : Vignon (deux), Godot-de-Mauroy, Mathurins, Sèze. La boucle se ferme par la rue Tronchet, qui est dans `tronchet`.

- **Porte** : rue des Mathurins (13,5 ; 951,3), vers l'est, parent `tronchet`, `proto` 13. Deuxième passage (bouche de la rue Vignon, vers (13 ; 891)) et lien `madeleine` (rue de Sèze) : T591.
- **Exception** `lieu/exceptions.mjs`, règle `catalogue` : la porte est à 16 m de celle du boulevard Haussmann ; attend le carrefour du moteur (T582). Ligne à retirer au raccord.
- **Paquet v1** (`lieu.mjs`) : 995 140 octets (47 %), 741 756 téléchargés (46 %), 24 933 triangles au pire (42 %), 21 appels (53 %), textures 16,1 Mio (67 %). Les 681 m tiennent dans un paquet ; restent environ 1,1 Mo et 35 000 triangles pour les commerces et les vues des voisins (au départ : 3 000 triangles, 11 appels et 150 Ko par porte).
- **Reste (T590)** : tous les commerces (`style.commerces`), lanternes en console, devantures inscrites, hôtels, vraies hauteurs de maisons (`fronts`), bouts fermés vus de près (aucune image regardée en jeu), vue lointaine depuis `tronchet` et `madeleine` (T591).

## T590

Dessin d'après photos (27 déc.), paquet v2, toujours `horsJeu` (raccord : T591). Photos et corrections : `docs/details-vignon.md`, section « T590 ».

- **Commerces** : 135 devantures (131 commerces) dans `tools/lieux/commun/boutiques_vignon.py`, qui est aussi le constructeur du lieu (`paquet.constructeur`) : une ligne de `LISTE` par devanture fait l'enseigne, la boutique et sa place ; `python3 tools/lieux/commun/boutiques_vignon.py` récrit `style.commerces` de la fiche. Pièces et toile de `boutiques_boulevard.py` ; cinq objets de vitrine en plus (jambons, annonces, clefs, parapluies, timbres).
- **Notables faits** : la devanture de miel (Au rucher d'Antan : boiseries bleu canard, lettres et abeille dorées, pots sur fond d'alvéoles) ; l'ancienne confiserie (marbre gris, deux baies en plein cintre, sans nom) ; l'exposition (ex « Expérience Europe ») à l'angle de la rue de Sèze ; les hôtels à façade sur rue (Équerre d'Or, Vignes, Sylvestre, Céruléen, la Sèze, la Romancière).
- **Appels** : 21 → 20 avec les commerces. Un seul maillage texturé pour l'ombre et le soleil, en deux blocs à portée 200 m, et une nappe de glaces ; volumes et relief des devantures passent dans le mobilier, lui-même en deux blocs (`style.blocs`).
- **Coût** (`lieu.mjs`, v1 → v2) : 995 140 → 1 656 432 octets (79 %), 741 756 → 1 236 771 téléchargés (77 %), 24 933 → 52 428 triangles au pire (87 %), 21 → 20 appels, textures 16,1 → 22,3 Mio.
- **Budget du carrefour non tenu pour les textures** : 22,3 Mio contre 20 (dont 150 Ko à laisser à T591). La toile des commerces fait 1024 × 1120 : enseignes 619 rangées de 1024 texels, objets 258, fonds 183. Pour 20 Mio il faudrait 688 rangées : les enseignes seules en prennent 619 à leur taille lisible (28 et 22 texels de haut). Proposition : `vignon` à 22,5 Mio et `mathurins` (24 commerces) à 17,5, la somme du carrefour reste sous 88 Mio (le chiffre de `mathurins` n'est pas vérifié) ; sinon retirer les 24 fonds peints propres aux métiers (-0,9 Mio) et baisser les enseignes simples à 18 texels (-1,1 Mio), ce qui se verrait à 4 m. Appels (20 + 6 pour T591), triangles (52 428 + 3 000) et octets tiennent.
- **Limites** : les maisons gardent les hauteurs et les façades du brouillon ; entre deux commerces de la liste, le rez-de-chaussée ordinaire du brouillon (arcades, devantures teintées) ; pas de lanternes en console ; bouts fermés non regardés de près ; terrasses : quatre (Le Choisi, Le Phare d'Orient, Le Brillantin, Sans Remords) ; l'hôtel de la Romancière a son nom sur un store de 5 m, petit à 8 m. Temps d'image non mesuré, rien vu sur un vrai iPhone.
- **Reste** : lanternes, hauteurs des maisons (`fronts`), façades d'étage d'après photos, bouts fermés, vue lointaine depuis `tronchet` et `madeleine` (T591), noms du jeu à vérifier un par un.
- **Essai** : `client/test/t590-vignon.test.mjs` (fiche : 130 devantures au moins, deux voisines jamais pareilles ; paquet : deux blocs à portée, une nappe de glaces, ni volumes ni relief à part).

## T599

Maisons, lanternes et bouts (27 déc.), paquet v3, toujours `horsJeu` (portes : T591). Sources et ce qui a été regardé : `docs/details-vignon.md`, section « T599 ». Tout est dans `tools/lieux/commun/boutiques_vignon.py`, aucun fichier commun touché.

- **Maisons** (`MAISONS`, `maisons_de`) : le constructeur enveloppe `FA.rangee` et donne à chaque front des quatre rues ses propres maisons : 84 sur huit côtés, largeurs et étages des volumes bâtis de la Ville (jamais sous la corniche du relevé, dont le noyau dépasserait), un des trois dessins de l'atlas par maison d'après les photos (pierre blonde à balcons filants, enduit peint à persiennes, pierre grise à refends). Le deuxième ton de l'atlas passe à l'enduit blanc (238, 235, 228) pour ce lieu seul. Avant : les immeubles du relevé, dessin tiré au sort, et un seul immeuble de 209 m pour le côté est de la rue Vignon.
- **Rez-de-chaussée entre les commerces** : un vide de 6 m ou plus entre deux commerces de la liste, ou une maison sans commerce, devient un rez-de-chaussée de pierre à croisées avec sa porte (genre `c`) au lieu des devantures teintées du brouillon. Sous 6 m : la porte de l'immeuble et un mur, comme avant.
- **Lanternes** (`CONSOLES`, `lanterne`) : 29 des 35 consoles de la Ville, platine, bras de 1,5 m et vasque éclairée par-dessous, à 7,2 m, dans les blocs du mobilier. Les 6 autres tombent à plus de 2,5 m d'un front ou à moins de 0,6 m de son bout : non posées, non cherchées une à une.
- **Dalle beige de la vue (70 ; 668) vers l'est** : c'était le noyau nu de l'îlot au sud de la rue de Sèze, à son angle arrondi sur le débouché de la place de la Madeleine, que le relevé laisse sans front. Deux pans d'une travée percée (`FLANCS`). Vu aussi de (78 ; 676) vers le sud.
- **Coût** (`lieu.mjs`, v2 → v3) : 1 656 432 → 1 694 656 octets (81 %), 1 236 771 → 1 264 392 téléchargés (79 %), 52 428 → 56 386 triangles au pire (94 %, 3 614 libres), 20 appels inchangés, textures 22,3 Mio inchangées (plafond du lieu 22,5 ; `CARREFOUR.textures` non touché, somme du carrefour non mesurée : `mathurins` est en cours ailleurs). Restent aux portes : 6 appels, 3 614 triangles, 335 Ko.
- **Limites** : à la caméra du jeu on voit surtout les deux premiers étages, le changement des étages se lit de loin dans l'enfilade ; trois dessins seulement, donc ni la poste (s 212 est), ni l'immeuble de 1900 (s 103 ouest), ni les deux immeubles récents du bout nord de la rue Godot-de-Mauroy n'ont leur vraie façade ; balcons isolés et persiennes ne varient pas d'une maison à l'autre ; les lanternes n'éclairent pas la nuit. Temps d'image non mesuré, rien vu sur un vrai iPhone.
- **Non fait** : les noms du jeu n'ont pas été cherchés sur le web (131 noms). Deux à changer d'abord, de mémoire et sans recherche : « LA GAULOISE » (nom courant de brasserie) et « OYSHANA » (à une lettre d'une chaîne de mode). Les commerces non vus de T590 : aucune photo plus récente (voir le relevé). Bouts fermés (Sèze est, Godot nord et sud, Mathurins est) regardés sur des vignettes de 600 px seulement : façades à croisées et barrières, rien vu d'autre ; au bout nord de la rue Vignon, un immeuble de l'autre côté de la rue Tronchet montre un flanc nu au-dessus du vide tant que `tronchet` n'est pas chargé (T591). Rez-de-chaussée de pierre non regardés de près. Essai : les lanternes ne sont pas comptées dans le paquet.
- **Essai** : `client/test/t599-vignon.test.mjs` (table des maisons : huit côtés, pas plus de quatre façades pareilles de suite, trois hauteurs ; 35 consoles ; version du paquet).


## T603

Noms du jeu cherchés sur le web (27 déc.) : liste dans `docs/details-vignon.md`, section « T603 ». Neuf enseignes au nom déjà porté remplacées et l'angle de la rue de Sèze renommé « Exposition » (« Ikiru », sans devanture, corrigé au seul tableau) ; paquet v4, 1 695 600 octets sur 2 097 152.

## T605

Noms de T604 appliqués (27 déc.), paquet v5 : treize enseignes renommées, la poste en « POSTE » (« LA POSTA » depuis T722), l'hôtel partagé avec `tronchet` passé sur une clef propre (`ceruleen`). Détail : `docs/details-vignon.md`, « T605 ».

- **Coût** (`npm run check -- --lieu vignon pepiniere`, v4 → v5) : 1 695 600 → 1 697 144 octets (81 %), 1 266 532 téléchargés (79 %), 56 386 triangles au pire (94 %) et 20 appels inchangés, textures 22,4 Mio (93 % ; 22,3 en v3, plafond du lieu 22,5).
- **Non vérifié** : dix des treize enseignes renommées non regardées en jeu ; nuit, temps d'image, iPhone ; aucun test de rendu ni vitest entier lancé.

## T607

Paquet v6, toujours `horsJeu` (lien `madeleine` à faire). Deuxième passage `vignon` à la bouche de la rue Vignon (13,5 ; 887,8) ; annexes `vignon-tronchet` (vide : 1 701 triangles de la rue Tronchet partent quand `tronchet` est montré, 12 solides ôtés) et `vignon-tronchet-vignon` (barrière). Le lot de platanes, 16 copies toutes dans la rue Tronchet ou le boulevard, est parti avec ses modèles : 18 appels. Mesuré : 1 687 624 octets, 57 398 triangles au pire (96 %), 22,4 Mio. Reste dans le paquet : le matériau `z-platane` et sa texture (0,08 Mio), plus lus. Détail et limites : `rues-liaison.md`, « T607 ».

## T672

Paquet v7, toujours `horsJeu`. Le front est de la placette suit `MAISONS` (`PLACETTE`, `boutiques_vignon.py`) : l'immeuble d'angle blond puis la poste, au lieu de deux maisons tirées au sort. Quand `tronchet` est montré, ce front au nord de la poste, et les toits et murs de fond des copies de la rue Tronchet, partent (`oter` de l'annexe) : `tronchet` y dessine les cinq commerces. `z-platane` et sa texture retirés. Mesuré : 1 632 232 octets, 57 473 triangles au pire (96 %), 18 appels, 22,3 Mio. Détail et limites : `rues-liaison.md`, « T672 ».

## T709 (28 déc.) : la porte de la rue de Sèze, sur la place de la Madeleine

**État : `vignon` v8, `madeleine` v8, `tronchet` v21, `royale` v27. Repris par T711 et T715 (plus bas).**

- **Où elle est.** Le brief donnait (63,6 ; 655) : c'est la façade nord que la place dessinait droite, en y 662. Le relevé (cadastre et bordures de la Ville) met le front nord-est en y 672,7 et l'angle du front est en (64,5 ; 662,6) : la rue sort entre les deux. Porte en (64,5 ; 667,4), vers l'est.
- **La place change** (`tools/lieux/commun/seze.py`, appelé par `zones_royale.py`) : la dernière maison du front nord recule de dix mètres, de x 38,7 à la rue. La maison d'avant (x 14,2 à 38,7) garde son avancée en y 662 : le relevé la met aussi en y 672,7, mais la reculer rouvre la rue Tronchet (son front est commence en y 662). Traversée du nord et ses feux décalés de 8,5 m vers l'ouest ; traversée neuve à l'entrée de la rue.
- **Un propriétaire par morceau.** La place : le front jusqu'à x 48,5 (limite de maison des deux côtés) et le sol jusqu'au plan de la porte. `vignon` : tout le reste. Porte fermée, la place montre la rue avec ses propres façades (bout fermé, `garde`, aucune texture), au dessin 2 de son atlas : ses maisons blondes n'ont pas les balcons filants de `vignon`.
- **Commerces aux bouts fermés** (`aplats.py`, refait par T711) : panneau, glace et bandeau à la couleur de la vraie devanture, à sa place. Rue de Sèze depuis la place ; rue Vignon au sud de la couture depuis `tronchet` (`style.aplats_voisin`, 26 commerces), la limite connue de T672. Sans enseigne lisible.
- **Vue de la place depuis la rue**, place non chargée : annexe `vignon-madeleine` (239 008 octets, 3,57 Mio, 2 384 triangles, 7 maillages) avec le front ouest, l'église et les arbres. `voisin.py` : le bout fermé d'un voisin en `garde` n'entre plus dans sa vue lointaine.
- **Bouche** : `debouches` de la place sur les plans x 61 et x 41 ; boîtes d'aire du coin ; `style.mure` 1 et boîtes au pied des murs, la file de potelets devant les façades de la rue de Sèze est partie (79 potelets copiés, puis 39). `style.sieges` : les chaises des terrasses servent ; une terrasse de plus, celle du relevé rue Godot-de-Mauroy.
- **Au catalogue ouvert** (`horsJeu` ôté le temps des essais, puis remis) : le frein des barrières (`bord`, `shared/portes.ts`) cherchait le bord de l'aire en partant de 12 m derrière la porte, déjà dans les façades pour les deux portes de la rue Tronchet vues de `vignon` : la voiture tapait la barrière à 16 m/s. Il part maintenant du premier point de la rue ; les 30 autres portes ne bougent pas. Trois voitures garées de `tronchet` barraient la rue Vignon : `style.debouches`.
- **Une quatrième voisine à la Madeleine** : trois places seulement (T608), donc un paquet peut être demandé deux fois dans un trajet (`t550-portes` l'admet pour deux lieux au plus, un avant).
- **Masque** (`moteur.md`, « What is outside the picture ») : du coin nord-est, `tronchet` n'est plus dessiné.
- **Reste** : les cinq points laissés (devantures en aplat, bord d'aire invisible rue Vignon, frein à 1,7 %, trajets et vues non faits) sont traités ci-dessous.

## T711 (28 déc.) : bouts fermés, bouche de la rue Vignon, barrières

Mêmes numéros de paquets que T709 (jamais publiés) : `vignon` v8, `madeleine` v8, `tronchet` v21, `royale` v27. Repris par T715.

- **Devantures vraies aux bouts fermés** (`aplats.py`) : les commerces de `vignon` vus porte fermée sont construits par le même code que les autres (`Bout`, une `Devanture` appliquée sur le mur : soubassement, montants, porte, vitrine de la toile du lieu, reflet, enseigne). Les cinq de la rue de Sèze sont à la toile de `madeleine`, les deux de la porte (Exposition, Oyshana) avec leur enseigne et leurs fonds (`SZ.ENSEIGNES`, `SZ.PIECES`, 464 → 480 rangs ; à 496 le carrefour de la Madeleine passait ses 92 Mio de 17 Ko) ; de la rue Tronchet, quatre enseignes lisibles à la barrière (`style.enseignes_voisin`), les autres sans nom. Entre deux commerces, des croisées de pierre au lieu des rectangles bleus (`rez`).
- **Bouche de la rue Vignon** : l'aire est en huit boîtes qui vont jusqu'aux murs et à la barrière ; la placette au nord de la bouche se parcourt. Le bord que la voiture tapait à 10,6 m/s n'existe plus.
- **Ce que la barrière remplace** : les boîtes `ferme` de l'annexe `vignon-vignon` suivent les bacs et s'arrêtent au ras des vitrines (Éden Square) ; trop larges, elles emportaient le bas des vitrines, trop étroites, elles laissaient des éclats de haie en travers.
- **`t550-portes`, l'élan en biais** : au plus petit angle qui donne 20 m, et la liste des portes en biais est vérifiée : `vignon` 12 degrés rue des Mathurins et 50 rue Vignon (la rue y arrive à 65). Les autres, droit devant. Le témoin sans frein suit la vitesse le long de la normale (18 m/s au lieu de 20 à 50 degrés).
- **`bord` (`shared/portes.ts`)** : part de la porte, recule jusqu'à la rue (12 m au plus), puis va au bord. Les autres portes bougent de 5 cm au plus.
- **Frein de 1,7 %, « Tronchet, retour »** : la table des étapes était vieille. Le chantier de `tronchet` compte 2 030 étapes, dont environ 1 900 tirages au hasard pour placer 150 passants ; ce compte va de 1 205 à 1 956 selon la seule graine, pour les mêmes 34 maillages. `ETAPES` dit maintenant ce qui est mesuré (`tronchet` 2 030, `vignon` 2 258).
- **Masque** : vérifié par lancer de rayons sur les triangles livrés (1 500 points tirés sur `tronchet`), 18 positions de y 662,3 à 671,8, caméra à 1,5, 5 et 9 m, porte fermée et ouverte : seule la barrière de la rue Tronchet se voit de là, et le masque ne la touche pas. Limite : caméra à moins de 0,8 m du front nord (dans l'épaisseur des devantures et corniches), non garanti.
- **Autres défauts vus en passant les essais catalogue ouvert** : le sol de `vignon` à l'ouest de la porte de Sèze partait jusqu'à y 700 quand la place est montrée, donc aussi derrière ses façades (`contours` arrêtés à 673,2) ; une voiture de `tronchet` garée devant la placette (`debouches` jusqu'à y 914) ; le nom de la rue sur la carte tombait à côté d'elle.
- **Essais** : `client/test/t711-bouts.test.mjs`, neuf (tous tombent avec les paquets et l'aire d'avant). `t608-carrefour` joue la vraie porte de la rue de Sèze au lieu de la porte inventée avant T709 ; `t672-bouches` admet que partent, au sud de la couture seulement, les copies des devantures de `vignon`.
- **Coût** (`lieu.mjs`) : `madeleine` 59 504 triangles sur 60 000, 47 appels (exception de T709, inchangée), 21,6 Mio, 2 058 420 octets ; `tronchet` 55 218 triangles, 37 appels, 23,9 Mio, 1 823 260 octets ; `vignon` 58 479 triangles, 27 appels, 22,3 Mio, 1 625 740 octets ; `royale` 36 556 triangles, 30 appels, 22,5 Mio, 1 628 196 octets.
- **Trajets** (sonde, paquets photos et personnages chargés, rendu logiciel, catalogue ouvert le temps de l'essai) : à pied Tronchet, Mathurins, Godot-de-Mauroy, Sèze, place : 0 arrêt, 0 choc, 131 appels et 235 446 triangles au plus. En voiture à 25 km/h (33 au plus), place, Sèze, Vignon, Tronchet : 0 arrêt, 0 choc, 114 appels, 211 524 triangles. En voiture de Tronchet à la place : arrivée, 131 appels, 208 456 triangles, 7 touchers du pilote automatique, tous à moins de 2,4 m d'un potelet, d'un feu ou d'une barrière de trottoir dessinés (croisement Mathurins et Godot, coins de la rue de Sèze et du passage de la place). À pied au ras des façades de la rue de Sèze : 136 appels et 308 952 triangles au plus, 4 arrêts contre une corbeille, des potelets ou le mur.
- **Limites** : les étages du bout fermé de la rue de Sèze restent au dessin de la place, plus clair et sans refends : la façade change à l'ouverture ; la vitrine de la poste (sud) n'a pas les mêmes affiches fermée et ouverte ; `madeleine` n'a plus que 496 triangles libres.
- **Non vérifié** : iPhone, temps d'image, nuit ; `regression`, `ab`, `perf`, `multi` et vitest entier non lancés.

## T715 (28 déc.) : corrections de la relecture, le lieu entre dans le jeu

**État : `vignon` v9, `madeleine` v9, `royale` v28, `haussmann` v20, `opera` v10, `tronchet` v23 (annexe `tronchet-vignon` v3). `horsJeu` retiré.**

- **Le mur en travers de la rue des Mathurins** : `haussmann` fermait sa rue de côté à (22 ; 959) → (88 ; 976) et dessinait aussi la façade nord. `vignon` est seul propriétaire à l'ouest de x 88,4 : `style.bouts_sans`, `fronts_au_voisin` et un pan de fermeture (78,3 ; 979,8) → (88,4 ; 976) tourné vers le boulevard. Le reste du bout, très vu du boulevard par le jour entre x 78 et 145, garde ses maisons (`haussmann.md`, « T715 »). `repli-murs` de `haussmann` et `repli-mur` de `havre` (rue Vignon, x 39,7, y 794 à 829) : `remplace` de `vignon` ; ils se voient du coin ouest de `haussmann`, donc ils restent dans les paquets et partent quand `vignon` est montré.
- **Essai général** (`t715-murs`, aide `lieu/murs-voisins.mjs`) : toutes les paires du catalogue, un point tous les 25 cm, à plus de 60 cm du bord de l'aire et hors des solides. Sur l'état d'avant : `haussmann` 297 points, `havre` 130, `opera` 143 dans `vignon` ; 0 après. Les cas anciens des autres lieux sont une liste nommée, plafonnée au compte du jour ; un cas disparu doit quitter la liste.
- **Rue de Sèze, porte fermée** (`seze.py`) : mêmes rythmes de fenêtres (dessin 0 au lieu de 2 pour les maisons blondes) et balcons filants aux hauteurs de `vignon` (7,4 m, puis 13,3 ou 16,3), six triangles chacun, sur les fronts vus de la place. La pierre reste un peu plus claire et sans refends au rez-de-chaussée.
- **Deux devantures vertes sans nom** (nord de la rue de Sèze, x 49 à 57) : c'est l'Exposition qui les occupe, seconde façade vitrée (`europe2`) ; le relevé met son entrée du 28 en x 55. La fente de ciel en (54,4 ; 672,4) était entre ces deux devantures : partie avec elles.
- **Notables** : marquises de verre aux hôtels des Vignes, Céruléen, de l'Équerre d'Or et Orvaline ; auvent de toile rayé au Sylvestre, dont le relevé ne dit que « porte vitrée » (la toile est supposée). Mosaïque d'abeilles au sol devant la porte du Rucher d'Antan ; Les Senteurs de l'Ubaye ont un mur de flacons.
- **Enseignes** : Chez Tatave (1,03 de contraste), La Belle Assiette (1,43), La Mangouste, Comptoir du Riz, Le Choisi, Le Fleuret reteints ; plus aucune sous 2,5 (essai).
- **Vitrines répétées** : 39 restaurants et cafés avaient le même mur et les mêmes tables. Ceux qui n'ont pas de décor à eux en prennent un de cinq, à tour de rôle le long de leur trottoir (`AMBIANCES`), sans pièce nouvelle dans la feuille. Le nord de la rue Vignon n'y est pas : `tronchet` montre ces vitrines porte fermée, elles changeraient à l'ouverture.
- **Trottoirs** : corbeilles à 0,5 m de la bordure (1,6 avant, au milieu du passage) ; le potelet (65 ; 962,9) est ôté. La terrasse de la rue Godot est au trottoir est, en (89 ; 886), pas en (82 ; 885) : quatre chaises, leur devant libre.
- **Limite trouvée, ancienne** : au coin nord-est du croisement Mathurins et Godot (71,4 ; 968,6), en regardant vers l'ouest ou le nord-ouest, la caméra est dans la maison d'angle ; ce qu'elle ouvre pour voir le joueur ôte aussi, à droite de l'image, la façade d'en face à plus de dix mètres. La façade est bien là (vue libre depuis (71 ; 968)). C'est le moteur, pas le lieu.
- **Piège** : l'ordre de `LISTE` choisit la place des portes ; une boutique ajoutée au milieu les décale toutes. Ajouter à la fin.
- **Bouche de la rue des Mathurins vue de (4 ; 951) et (10 ; 951)**, `vignon` refusé puis ouvert : la bande d'enseignes de `tronchet` porte les mêmes maisons et les mêmes noms des deux côtés de la barrière. Trois défauts corrigés. Porte ouverte, une fente de 80 cm sans sol en x 13,6 à 14,4 (y 921 à 947 et 958 à 960, ancienne) : les boîtes `retirer` ôtaient aussi le sol, `oter` le garde. Porte fermée, un coin bleu sur la chaussée en (36 ; 962) : `voisin.sous` de `tronchet`. Et un pan debout en x 40,25 dans la rue : `voisin.ecarter`.
- **Reste à cette bouche** : porte fermée, la rue finit à 40 m sur une maison à arcades qui s'efface à l'ouverture (réglé par T726).
- **Coûts** : `vignon` 27 appels, 22,3 Mio de textures, 1 628 440 octets ; `madeleine` 59 402 triangles, 47 appels (exception connue), 21,6 Mio, 2 058 108 octets ; `royale` 36 558, 30, 22,5 Mio ; `haussmann` 54 849, 39, 23,7 Mio ; `opera` 47 837, 39, 23,4 Mio. Au pire d'une vue dans les trajets : 145 appels, 311 081 triangles.
- **Non vérifié** : iPhone, temps d'image, nuit, multijoueur ; aucune suite de rendu.
- **Nom sur la carte** : « Rue Vignon » écrit en (42 ; 806) au lieu de (45 ; 793), où il changeait deux fois de côté sous un doigt qui tremble (essai `carte`), dès que le lieu est au catalogue.

## T726 (28 déc.) : les noms de la règle du 28 déc. réunis à la géométrie de T715

**État : `vignon` v11, `madeleine` v10, `royale` v29, `tronchet` v25, `haussmann` v21, `opera` v11 ; annexes `tronchet-mathurins` v4, `tronchet-vignon` v5, `tronchet-vignon-vignon` v3, `vignon-madeleine` v3, `madeleine-vignon` v3. `vignon` est ouvert.**

- **Réunion** : volumes, raccords et teintes de T715, noms de T722 et `annexe.py` de T724. Sur 136 devantures, 108 changent de nom ; les sept que T715 avait reteintes gardent leur teinte sous le nouveau nom, et aucune enseigne dont la liste donne les deux couleurs n'est sous 2,5 de contraste (l'essai de T715 lit aussi les noms à apostrophe).
- **Bouche est des Mathurins, porte fermée** : la maison en travers du bord du cadre de `tronchet` (x 39,7) est partie. Derrière la barrière, les vrais fronts de `vignon` jusqu'à x 88, leurs maisons et leurs hauteurs, le carrefour de la rue Godot-de-Mauroy et le fond (`fonds`, `maisons_fixes`, `voisin.sous`, `fiche.md`) : 70 à 78 m de rue au lieu de 29 à 38. Le tout part dans l'annexe quand `vignon` est montré. Coût : 80 triangles dans `tronchet`, aucun appel.
- **Rue de Sèze** : la voiture accrochait des potelets, pas une voiture garée. Ôtés : deux à l'entrée côté place (61 et 63,9 ; 664,9), deux au coin de la rue Vignon (76 ; 671), et aux coins intérieurs de Godot, deux côté Mathurins (64 ; 965,3) et deux côté Sèze (128 ; 672,4).
- **Essai** : `t726-vignon.test.mjs` (la vue porte fermée, rien de `tronchet` debout dans la rue ouverte, les coins libres) ; ses trois cas tombent sur les paquets de T715.
- **Reste** : porte fermée, les rez-de-chaussée au-delà de x 40 sont ceux de l'atlas, sans les commerces de `vignon` ; les étages n'ont pas ses balcons ; la chaussée y relit la feuille peinte de l'amorce, une reprise se devine.
- **Trajets, dans le jeu, paquets photo et personnages actifs, aucune erreur de page** (au plus appels / triangles) : en voiture, Tronchet → Vignon → Sèze → place 126 / 310 542 ; place → Sèze → Godot → Mathurins → Tronchet 121 / 212 794 ; place → Sèze → Vignon → Tronchet 140 / 257 177 ; tous arrivés, ni arrêt ni choc. Tronchet → Mathurins → Godot → Sèze → place, sur la construction d'avant les quatre derniers noms : 129 / 308 749, de même. À pied, les quatre trajets arrivent sans choc : 130 à 141 appels, sauf **151 au pire à (58 ; 659)**, cap à la place, un de trop (T726, 28 déc. ; 150 au passage d'avant ; 116 sur place sans la foule de ce moment) ; 325 058 triangles au plus. Le trottoir est de Godot a deux arrêts brefs contournés, l'un contre une chaise (89,4 ; 884,2).
- **Portes**, fermées puis ouvertes : Mathurins 70 puis 88 appels au plus, Madeleine vue de Sèze 33 puis 95.

## T732 (28 déc.) : la maison jaune du 8, rue Godot-de-Mauroy

**État : passe 2 livrée en `vignon` v13, reprise telle quelle en v14 (T750), annexes et voisins inchangés.** Le propriétaire a réduit la tâche de dix numéros à un seul : le 8, entre 19 et 32 m de la rue de Sèze, côté est. Sources : photos Panoramax du 21 juin 2025, regardées seulement.

- **Dessin** (`tools/lieux/commun/maisons_mauroy.py`) : enduit jaune pâle, cinq travées à persiennes blanches (trois closes), appuis moulurés et jardinières au deuxième, corniche, attique, toit de zinc bas (14,6 m) entre deux pignons, porte étroite et plaque « 8 ». Genre `p` de `Maisons.front` : le module prend la place de `hotel_paiva` le temps de `Lieu.rendre`, `maison_jaune` (`boutiques_vignon.py`) coupe les maisons du front à ses deux murs.
- **Atlas** : trois cases et une teinte entre u 3,12 et 9,18 m, z 33,9 et 38,34 m (T1311 ; 24,04 à 28,48 avant, sous la bande éclaboussée de la saleté). Ce rectangle recouvre les vitrines peintes 1 et 2 de l'atlas et 0,58 m de la 3 : aucune maison de `vignon` ne les lit ; une qui recevrait un jour ces devantures montrerait des volets. Piège : les pièces de gare lisent 28,5 à 31,5 m, et des fronts à plat 24 à 26,1 m à u 0–3,07, 9,2–16,1 et 16,1–23. `Monuments.pieces` n'appelle pas `HP.peindre` : `Lieu` l'enveloppe.
- **Commerces** : Tonegawa (28,3 m) et Le Beckett (21,15 m) à leur vraie place et largeur ; World Express, Charly et la crèche glissent de 6,5 à 7 m vers le nord pour leur en laisser. Le n° 6, que Le Beckett occupait à tort, montre un rez-de-chaussée de pierre à porte cochère : la photo y a une devanture sombre.
- **Coût** : 59 187 triangles au pire (58 206 pour la même fiche sans la maison), 27 appels, 1 607 280 octets (v11 : 1 596 188), 21,7 Mio de textures. Il reste 813 triangles : une autre maison de ce genre demande d'abord d'en rendre.
- **Rebâtir déplace des bornes** : depuis T710, `brouillon.py` écarte les poteaux ; une borne tombait sur une voiture garée (105 ; 782,2), d'où un `sans_potelets` de plus dans la fiche.
- **Essai** : `t732-godot.test.mjs` (place, mur sans trou, vitrines et porte dégagées) ; ses trois cas tombent sur v11.
- **Reste** : voisins 6 et 10 génériques. Les n°s 1 à 4, au sud de Sèze, sont hors de ce qu'on atteint, et le pan coupé (127 ; 662,8) → (128,9 ; 657,8) est nu (B1057). Commerces mal placés plus au nord : B1058, `docs/details-vignon.md`.

### Passe 2 (28 déc.) : les devantures de Tonegawa et du Beckett

Le propriétaire a refusé la passe 1 : ce qui compte est la police, les couleurs et la forme des vitrines en gros, ni l'immeuble, ni la place exacte, ni les vraies largeurs. Il a approuvé la passe 2 ; la méthode est dans `devantures.md`. Les deux devantures ont leur dessin à elles, `tools/lieux/commun/numeros/godot_008.py` (`FACADES` : clef de `LISTE` → fonction ; outils dans `devantures_outils.py`, T747 : paquet identique à l'octet) ; l'immeuble ne change pas, sauf la porte, remise entre les deux boutiques, et le 8 de sa plaque, peint dans la feuille : en pavés superposés il se lisait « E » ou « 3 » de biais.

| | Tonegawa | Le Beckett |
|---|---|---|
| Place (mètres le long de la maison, du sud au nord) | 26,6 à 32,0 : 5,4 m | 19,1 à 24,6 : 5,5 m ; la porte du 8 est entre les deux |
| Police | « TONEGAWA » en capitales de chancellerie à la plume large, noires, au milieu du panneau ; « RESTAURANT » et « JAPONAIS » plus petits de part et d'autre, « YAKITORI SUSHI SASHIMI » dessous | « LE BECKETT » en bâtons étroits brun-noir à ombre claire, un peu à gauche du milieu ; « FOOD COCKTAIL WINE » en petit dessous |
| Couleurs | bois noir, panneau et poteaux blanc chaud | bandeau gris-vert pâle, piles grises, rideaux gris foncé puis gris clair |
| Forme | panneau blanc de 4,72 × 0,90 m ; cinq poteaux et deux filets blancs ; entrée en retrait à deux portes entre deux fenêtres ; carte sous cadre, affiche rose | bandeau en saillie sur toute la largeur, trois spots ; deux rideaux de fer baissés, le large à lames fines à gauche, l'étroit à lames larges à droite |
| Enseigne sur la rue | verticale, noire, 0,60 × 1,06 m, à son bout sud | carrée, claire, « N°8 », 0,64 m, à son bout nord |

- **Police** : traits écrits dans le code (`PLUME`, plume tenue à 38°), aucun fichier de police, aucun calque de la photo. Le dessin de l'enseigne est dans le genre de l'original, pas sa copie.
- **Couleurs, piège** : une teinte de sommet sort bien plus sombre que la même teinte peinte dans la feuille (blanc : 122 contre 200 sur 255, en jeu), et la feuille tire un peu au bleu. `aplat` prend donc le blanc et le gris dans la feuille. Contrôle dans le jeu, à l'ombre : panneau (202, 198, 187), bandeau (161, 161, 151) ; rapport des deux 0,80, comme sur la photo.
- **Coût** : 59 173 triangles au pire (v12 : 59 187 ; rendus : panneaux de piles, flancs de spots, plinthes noir sur noir), 27 appels comme avant, 1 626 316 octets (v12 : 1 607 280), 22,4 Mio de textures (21,7).
- **Essai** : `t732-godot.test.mjs`, trois cas de plus (noms à l'endroit et sans étirement, potences lisibles des deux côtés, rideaux jusqu'au trottoir) ; ils tombent sur v12.
- **Écarts restants avec la photo** : rez-de-chaussée ramené aux 3,85 m du jeu ; la porte du 8 reste en bois brun (grille noire sur la photo) ; ni salissures ni tags sur les rideaux ; le n° 6 est en pierre avec une porte cochère (devanture anthracite sur la photo), World Express est prune (brun-mauve sur la photo) : B1059.

## T750 (29 déc.) : Le Roi du Pot-au-Feu en haute définition (v14)
Première adresse du métier `restaurant` (`devantures-hd.md`, « Le restaurant »). Recette : `tools/lieux/vignon/pres.py`, clé `marmite`, façade est de 6 m ; paquet `vignon-pres-marmite-v1`.
- **Choix** : vrai petit restaurant français de la rue, façade déjà relevée sur photo (`docs/details-vignon.md`), place restante dans le lieu.
- **Dehors** : la façade simple refaite au propre (menuiserie brune, deux glaces, porte à droite, store rouge, nom blanc penché), rien d'inventé sauf deux feuilles sur la porte (« CARTE », « OUVERT MIDI ET SOIR ») et l'ardoise.
- **Lieu** : `vignon` v13 → v14 : le paquet de T732, maison jaune et devantures du 8 comprises, plus les coupes (`--pres`, sans relevé) ; 1 626 756 octets, 59 181 triangles au pire (v13 : 59 173) ; la façade simple reste entière sans la HD.
- **Reste** : porte de `tronchet` fermée, la copie simple de cette partie de la rue est inchangée ; une voiture garée cache le bas de la vitrine vue de la chaussée.

## T751 : le 41, rue Godot-de-Mauroy (29 déc., vignon v14)

- Batsha redessiné d'après les photos de juin 2025 (bois bleu nuit, planchette orange à nom noir, store rayé à 17 bandes blanches) ; Chichisan (fermé le 13 nov. 2025) retiré, Majouja à sa place. Dessin : `tools/lieux/commun/numeros/godot_041.py`.
- **Coût** (v13 → v14) : 59 173 → 59 093 triangles au pire, 27 appels, 1 626 316 → 1 640 492 octets, textures 22,4 → 22,6 Mio sur 24.
- **À confirmer** : l'allure de Majouja est inventée (aucune photo) ; l'ordre des deux boutiques est déduit de leur position.
- **Limite** : à 8 m le nom « Batsha » (traits de 2 px environ) se fond avec l'orange et se lit brun très sombre. Rien vu sur un iPhone.

## B1116 : v15, deux v14 réunies (29 déc.)

T750 et T751 avaient publié chacun un `vignon-v14.txt` différent. v15 porte les deux : la coupe de `marmite` et le 41, rue Godot-de-Mauroy. Numéro neuf pour que les téléphones qui gardent l'une des deux v14 redemandent le paquet. Mesuré : 1 640 908 octets (1 224 381 téléchargés), 59 101 triangles au pire, 27 appels, textures 22,6 Mio. La coupe est celle de T750, triangle par triangle (186) ; paquet proche, métiers et annexes inchangés.

## T758 (29 déc. 2026) : paquet v17
La devanture simple de Le Roi du Pot-au-Feu est la photo de sa HD, faite par `lieu.py vignon --pres` : 1 640 476 octets en v18 (B1231, tables remises ; 432 de moins que sans photo), 68 triangles de moins. `facade` ne peut rien céder : l'annexe `vignon-madeleine-v3` la lit. Règle et écarts : `devantures-hd.md`.
