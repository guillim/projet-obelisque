# Gare Saint-Lazare — intérieur (`lazare`)

Lieu intérieur de la gare Saint-Lazare, **enfant de `havre`** (`parent: "havre"`, `sansPlace: 0`). On y entre depuis la cour de Rome par les trois travées centrales (6, 7 et 8) du corps bas de la façade sud. Fiche : `tools/lieux/lazare/fiche.json` ; constructeur : `tools/lieux/commun/lazare.py` ; spécification d'origine : `docs/details-lazare.md`.

## Repère, niveaux et emprise (v3)

- Origine locale au nu extérieur de la façade sud (`d = -1,25 m`, travée 7) : `(-229,74 ; 1189,756)`, cap `126,54°` vers les voies (`y` local entrant, `x` local vers l'est).
- **Vestibule Cour de Rome & Grand Escalier** (`y = -4..10,4`, `z = 0,10 → 3,70 m`) : entrée au niveau rue (`SLAB_H = 0,10 m`), puis montée de **`+3,60 m`** par le grand escalier monumental central en pierre claire (20 marches) encadré de deux escalators en inox, via `PLATEAUX` dans `shared/pentes.ts` (`hauteurPlateau`).
- **Salle des pas perdus** (`y = 10,4..32,0`, `z = 3,70 m`, largeur `69,6 m`) : murs sud à 15 travées (hauteur `16,1 m` alignée sur la façade extérieure), boutiques est/ouest en vrai relief (`0,30 m` de renfoncement, double plan vitré `z-verre`, encadrements saillants, enseignes conformes `T722`), mezzanines `+1` vitrées, deux kiosques détaillés adossés aux flancs, charpente Polonceau restaurée et grande verrière zénithale.
- **Deux trémies** (`x = ±8,5..±22,0`, `y = 14,8..25,8`) plongeant sous le plateau vers le niveau `-1` (`z = -0,90 m`, décoratif) : escaliers mécaniques croisés en inox, vitrines et bandeau `GALERIE COMMERCIALE -1`, garde-corps vitrés.
- **Quai transversal** (`y = 32,0..45,0`, `z = 3,70 m`) : poutre portique, plafond à caissons ivoire lumineux, grande horloge monumentale ronde double face (16 pans, axe dégagé depuis l'escalier), deux tableaux de départs suspendus (`PONT-CARDINET` en tête), signalétique directionnelle, bancs bois/acier, piano droit public, bornes libre-service, et ligne de portiques automatiques avec **3 passages ouverts** vers les quais banlieue.
- **Quais banlieue 1–6 marchables & halles** (`y = 45,0..108,0` marchables, `y = 116,0` fond de halle) : 3 quais centraux accessibles à `z = 3,70 m` (dalles claires, bande podotactile jaune, colonnes de fonte moulurées, bancs dos-à-dos, écrans de desserte suspendus, garde-corps en tête et bout de quai), 10 voies ferrées en contrebas de 92 cm (`z = 2,78 m`), butoirs hydrauliques rouges, caténaires 25 kV, signaux lumineux (feu vert voie 2), 6 rames modernes originales (dont voie 2 `Pont-Cardinet`), 4 halles vitrées ouvertes au nord sur le ciel parisien.

## Raccord avec `havre`

- Dans `havre` (`tools/lieux/commun/raccord_lazare.py`) :
  - Les vitrages des travées 6, 7, 8 (21 triangles à `d = -0,75`) et le panneau reflet d'immeuble (`d = 17,50`, 2 triangles) sont extraits de `havre-verre` vers `loin-lazare-verre`.
  - `porte-lazare` : trois barrières rouges et blanches de `3,5 m` (156 triangles, `vcFlat`) posées au seuil des embrasures (`y_local = 0,08`).
- À l'ouverture de `lazare`, `remplace: ["zone-havre-loin-lazare-verre"]` retire le vitrage des trois baies d'entrée et le miroir intérieur ; `repli: ["repli-sol", "repli-volumes"]` est masqué tant que `havre` est chargé.

## Enseignes et matériaux

- **Aucun programme de shader nouveau** (`0` écart) : réutilisation stricte de `sol`, `t38-vitres`, `nappe-eau`, `vcFlat`, `vcMetal`.
- **Atlas unique `1024 × 1024` (WebP)** avec police `DejaVuSans-Bold` : pierre appareillée, plafond à caissons, 8 boutiques `T722` (`PAULO`, `STARBOCKS`, `KRISPY CRÈME`, `PHARMACIE`, `FNAK`, `ORANJE`, `THÉMA`, `FRYING TIGER`), 4 kiosques (`BILLETTERIE`, `PRESSE`, `FLEURS`, `CAFÉ DU QUAI`), tableau de départs, écrans de quai, signalétique et cadran d'horloge. Aucune marque réelle ni logo ferroviaire.
- **Sol granit `512 × 768`** peint directement sans le motif procédural diagonal `grand` (`masque` neutre), avec rampe inclinée sur le grand escalier, joints doux, ombres des fermes et flaques de soleil.

## Mesures (`lieu.mjs`)

| Paquet | Octets | Téléchargés | Triangles au pire | Appels | Textures | Passants | Sièges |
|---|---|---|---|---|---|---|---|
| v1 | 475 512 (23 %) | 354 647 (22 %) | 5 315 (9 %) | 8 / 40 (20 %) | 7,7 Mio / 24 (32 %) | 133 | 24 |
| v3 | 530 492 (25 %) | 395 552 (25 %) | 9 031 (15 %) | 8 / 40 (20 %) | 7,7 Mio / 24 (32 %) | 150 | 39 |

## Limites connues

- Niveaux inférieurs `-1` (galerie commerciale) et `-2` (métro) et mezzanine `+1` purement décoratifs.
- Rames encore statiques en v3 (embarquement libre à pied et navette cadencée vers Pont-Cardinet prévus dans les PR suivantes).
- Éclairage de nuit, temps d'image sur téléphone, essai multijoueur et rendu iPhone non testés.
