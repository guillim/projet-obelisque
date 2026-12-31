# Lieu `villiers` : boulevard des Batignolles, métro Rome – place Prosper-Goubaux

Relevé et cotes : `docs/details-villiers.md`. Commerces : `commerces.md`. Deuxième des six morceaux de Clichy à l'Étoile ; les suivants : boulevard de Courcelles en trois, avenue de Wagram.

## T1210 (30 déc. 2026) : dessin et raccord à `batignolles` (paquet v1)
- **Constructeur `villiers`** (`tools/lieux/commun/villiers.py`, sous-classe de `batignolles`, de ce seul lieu). `style.terre_plein` reçoit en plus `voies` [{ `trou` (contour du sol percé), `x`, `lignes` [[y à gauche, y à droite]], `portiques`, `rames`, `sols`, `grilles` }], `fin`, `manege`, `buste`, `horloge`, et `garees` [[x ou [x, x], y0, y1, sens]] (de biais le long d'un trottoir). `volumes` de genres `chaptal` et `hebertot`.
- **Pont sur les voies** : `nappe` perce le sol, `hors_chaussee` le trottoir ; murs, ballast, rails et rame sont des volumes à 6,2 m sous la rue. Les grilles portent le solide : on ne tombe pas. Dos à la grille, la caméra voit les voies : `t423-banc.mjs` les compte comme un sol (`CREUX`), témoin compris.
- **Lycée et théâtre** sont hors des rangées (`dans`) et inscrits dans `murs_sol` : sans cela, 115 m de barrières se posaient devant le lycée.
- **Place** : cinq boîtes d'aire tournées le long des façades de biais ; `long()` n'est qu'un calcul, la fiche porte les nombres.
- **Porte** (-813,05 ; 1676,99), direction (-0,7323 ; -0,6810), ouverte aux voitures, toute la largeur. `batignolles` v2 : cadre coupé à y = 436, `voisin`, barrière élargie sur le trottoir du 8e.
- **Bout de l'ouest** (y = 441) : fermé d'une barrière, l'avenue de Villiers et le boulevard de Courcelles continuent en vue simple.
- **Coût** (`lieu.mjs`) : 1 715 276 octets (82 %), au pire 49 643 triangles (83 %) et 34 appels (85 %), textures 20,6 Mio (86 %). `batignolles` : 86 %, 81 %, 90 %, 87 %.
- **Raccord** (`npm run raccord -- batignolles villiers`) : bon ; un redan où un écart suffit à passer.

### Limites
- Manège et rame immobiles. Immeubles de l'atlas commun.
- Au-dessus des 75 % visés pour un premier paquet (tous les postes).
- Sept commerces du relevé laissés sans devanture propre (liste dans `commerces.md`).
