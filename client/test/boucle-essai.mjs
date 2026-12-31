// T500 : une boucle de zones d'essai aux distances du Louvre, jamais au catalogue du jeu : place → jardin → cour → palais → rue → place, la
// rue tenant à la fois à la place (`porte` 0) et au palais (`liens`), et un pont, troisième sortie de la place. `cour` n'a pas de murs vers
// l'ouest : à 180 m, la place et le jardin y laissent la place à son `repli`. Sert à zones-boucle.test.mjs.
import { paquetEssai } from './chaine-essai.mjs';

const COMMUN = { version: 1, octetsMax: 2097152, carte: { noms: [] } }, SUITE = { ...COMMUN, fermeture: 'barriere', porte: -2, repli: ['loin'] };
export const PONT = { nom: 'pont', ...COMMUN, fermeture: 'lisses', porte: 1, proto: 3, x: 0, y: -170.3, nx: 0, ny: -1, aire: [[0, -230, 14, 61]], remplace: [] };
export const RUE = { nom: 'rue', ...COMMUN, fermeture: 'lisses', porte: 0, proto: 3, x: 0, y: 170.3, nx: 0, ny: 1, aire: [[0, 236, 14, 67], [550, 290, 564, 14], [1100, 281.5, 14, 22.5]], sansPlace: 60,
  liens: [{ avec: 'palais', x: 1100, y: 262, nx: 0, ny: 1 }], remplace: ['commun', 'zone-palais-loin-rue'] };
export const JARDIN = { nom: 'jardin', ...COMMUN, fermeture: 'grille', porte: -1, proto: 3, x: 106.5, y: 0, nx: 1, ny: 0, aire: [[347.4, 0, 243.4, 14]], remplace: ['commun'], voile: [{ recul: 100, noms: ['bas'] }] };
export const COUR = { nom: 'cour', ...SUITE, parent: 'jardin', proto: 4, x: 590, y: 0, nx: 1, ny: 0, aire: [[768.95, 0, 181.95, 14]], sansPlace: 180, remplace: ['zone-jardin-loin-cour'], voile: [{ recul: 100, noms: ['bas'] }] };
export const PALAIS = { nom: 'palais', ...SUITE, parent: 'cour', proto: 5, x: 950, y: 0, nx: 1, ny: 0, aire: [[1040.5, 0, 93.5, 14], [1100, 124.45, 14, 138.45]], remplace: ['zone-cour-loin-palais', 'zone-rue-loin-palais'] };
export const BOUCLE = [PONT, RUE, JARDIN, COUR, PALAIS];
const LIEN = RUE.liens[0];
/** Leurs paquets : la barrière que la rue dessine vers le palais est 3,5 m en deçà du lien, contre son propre bord. */
export const PAQUETS = () => Object.fromEntries([[PONT, []], [RUE, [{ ...LIEN, nom: 'palais', ny: -1, y: LIEN.y - 3.5 }]], [JARDIN, [COUR]], [COUR, [PALAIS]], [PALAIS, [{ ...LIEN, nom: 'rue' }]]].map(([z, e]) => [`${z.nom}-v1.txt`, paquetEssai(z, e)]));
/** Le tour, de la place à la place par la rue ; à l'envers, par le jardin. */
export const TOUR = [[5, 120], [5, 290], [1100, 290], [1100, 0], [960, 0], [580, 0], [112, 0], [98, 0]];
