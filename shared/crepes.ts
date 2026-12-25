// Camion à crêpes (T26) : un petit camion garé sur la demi-place est piétonne, un vendeur à l'intérieur, une file de 3 à 6
// promeneurs qui viennent, attendent 20 à 60 s, puis repartent une crêpe à la main. Le joueur peut faire la queue aussi.
// Déterministe, sans rendu (client/src/crepes.ts dessine). Ce fichier n'importe rien de world.ts : world.ts en reprend
// l'emprise (STATICS) et la zone du vendeur (PED_ZONES).
// Point d'entrée : emprise du camion (camion.ts) et file d'attente (comportements/file-crepes.ts, T59c), sous les noms d'avant.
export * from './camion';
export * from './comportements/file-crepes';
export * from './comportements/file-places';
