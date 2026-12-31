// T582 : un carrefour d'essai à la forme de celui de la rue Tronchet (docs/lieux/rues-liaison.md), jamais au catalogue du jeu. `essai-t` (la rue,
// y de 662 à 960) a quatre portes en 60 m : `essai-v` deux fois (y 904 et 951, à l'est : un U), `essai-m` en face (943, à l'ouest), `essai-h` au bout
// (960). `essai-x` pend au fond ouest d'`essai-m`, à 215 m du carrefour.
const COMMUN = { version: 1, octetsMax: 2097152, fermeture: 'barriere', porte: -2, proto: 9, remplace: [], repli: ['loin'] };
export const ESSAI_T = { nom: 'essai-t', ...COMMUN, parent: 'royale', x: 0, y: 662, nx: 0, ny: 1, aire: [[0, 809.75, 14, 150.25]], sansPlace: 0, carrefour: ['essai-v', 'essai-m', 'essai-h'] };
export const ESSAI_V = { nom: 'essai-v', ...COMMUN, parent: 'essai-t', x: 14, y: 904, nx: 1, ny: 0, aire: [[50, 904, 39, 6], [50, 950.5, 39, 6.5], [82, 927, 7, 30]],
  liens: [{ avec: 'essai-t', nom: 'mathurins', x: 14, y: 951, nx: 1, ny: 0 }] };
export const ESSAI_M = { nom: 'essai-m', ...COMMUN, parent: 'essai-t', x: -14, y: 943, nx: -1, ny: 0, aire: [[-120.25, 943, 108.75, 7]] };
export const ESSAI_H = { nom: 'essai-h', ...COMMUN, parent: 'essai-t', x: 0, y: 960, nx: 0, ny: 1, aire: [[0, 999.75, 14, 42.25]] };
export const ESSAI_X = { nom: 'essai-x', ...COMMUN, parent: 'essai-m', x: -229, y: 943, nx: -1, ny: 0, aire: [[-264, 943, 37.5, 7]] };
export const ESSAIS = [ESSAI_T, ESSAI_V, ESSAI_M, ESSAI_H, ESSAI_X];
/** `royale` comme dans chaine-essai.mjs : jusqu'à y = 662, sans ses enfants. */
export const avecEssais = lieux => [{ ...lieux.find(z => z.nom === 'royale'), aire: [...lieux.find(z => z.nom === 'royale').aire, ...lieux.find(q => q.nom === 'madeleine').aire] }, ...ESSAIS];
