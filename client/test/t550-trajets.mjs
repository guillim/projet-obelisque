// T550 : trajets d'essai, au milieu de la partie libre de chaque chaussée (relevée sur les solides des paquets).
const LEVANT = 0.248, COUCHANT = Math.PI + LEVANT, c = Math.cos(LEVANT), s = Math.sin(LEVANT);
/** Le boulevard, à u m de la rue Tronchet vers l'est. */
const bd = u => [u * c + 2 * s, 1022.5 + u * s];
/** La rue du Havre, à u m au-delà de sa porte. */
const hv = u => [-43 - 0.569 * u, 1063 + 0.822 * u];
const R = [0, 150, 'royale'], T = [0, 640, 'tronchet'], B = [0, 940, 'haussmann'], RUE = [0, 850, 'tronchet', 26], EST = [...bd(390), 'haussmann', 26],
  OUEST = [-70, 1003, 'augustin'], FOND = [-420, 916, 'augustin', 26], NORD = [-40, 1056, 'havre'], GARE = [-185, 1143, 'havre', 26];
/** Départ (x, y, cap), lieux ouverts avant (le dernier point est assez loin pour que les autres se soient fermés), points suivis, porte et
 *  lieu d'arrivée. */
export const TRAJETS = [
  { nom: 'ouest, par le boulevard', porte: [-78.8, 1001.4], vers: 'augustin', chaine: [R, T, B, EST], depart: [...bd(230), COUCHANT], points: [bd(100), bd(0), bd(-80), bd(-160)] },
  { nom: 'ouest, par Tronchet', porte: [-78.8, 1001.4], vers: 'augustin', chaine: [R, T, RUE], depart: [0, 800, Math.PI / 2], points: [[0, 1000], bd(-14), bd(-80), bd(-160)] },
  { nom: 'ouest, retour', porte: [-78.8, 1001.4], vers: 'haussmann', chaine: [R, T, B, OUEST, FOND], depart: [...bd(-260), LEVANT], points: [bd(-120), bd(-80), bd(0), bd(80)] },
  { nom: 'Tronchet', porte: [0, 960], vers: 'haussmann', chaine: [R, T, RUE], depart: [0, 800, Math.PI / 2], points: [[0, 960], [0, 1005], bd(18), bd(100)] },
  { nom: 'Tronchet, retour', porte: [0, 960], vers: 'tronchet', chaine: [R, T, B, EST], depart: [...bd(230), COUCHANT], points: [bd(100), bd(14), [0, 1005], [0, 960], [0, 860]] },
  { nom: 'Havre, par le boulevard', porte: [-43, 1063], vers: 'havre', chaine: [R, T, B, EST], depart: [...bd(230), COUCHANT], points: [bd(100), bd(0), hv(-30), hv(0), hv(70)] },
  { nom: 'Havre, retour', porte: [-43, 1063], vers: 'haussmann', chaine: [R, T, B, NORD, GARE], depart: [...hv(105), -0.965], points: [hv(0), hv(-30), bd(5), bd(90)] },
];
