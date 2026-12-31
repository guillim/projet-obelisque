// T550 : trajets d'essai, au milieu de la partie libre de chaque chaussée (relevée sur les solides des paquets).
const LEVANT = 0.248, COUCHANT = Math.PI + LEVANT, c = Math.cos(LEVANT), s = Math.sin(LEVANT);
/** Le boulevard, à u m de la rue Tronchet vers l'est. */
const bd = u => [u * c + 2 * s, 1022.5 + u * s];
/** La rue du Havre, à u m au-delà de sa porte. */
const hv = u => [-43 - 0.569 * u, 1063 + 0.822 * u];
const R = [0, 150, 'royale'], M = [3, 425, 'madeleine'], T = [0, 640, 'tronchet'], R1 = [3, 280, 'royale', 26], B = [0, 940, 'haussmann'], RUE = [0, 850, 'tronchet', 26], PORTE_E = [...bd(190), 'opera'], EST = [...bd(390), 'opera', 26],
  OUEST = [-70, 1003, 'augustin'], FOND = [-420, 916, 'augustin', 26], NORD = [-40, 1056, 'havre'], GARE = [-185, 1143, 'havre', 26];
/** T559 : la porte entre `haussmann` et `opera`. */
const OPERA = [201.96, 1073.52];
/** T556 : la place de la Madeleine d'une porte à l'autre, par la chaussée est vers le nord, par l'ouest vers le sud. */
const COIN = [[24, 474], [46, 494], [54.5, 510]], O = a => a.map(([x, y]) => [-x, y]), PLACE_N = [[0, 443], [4, 468], ...COIN, [54.8, 648], [49, 652.8], [10, 652.8], [4.6, 662], [4.6, 677], [0, 700]],
  PLACE_S = [[0, 690], [-5, 677], [-5, 664], [-12, 655], [-44, 654], [-54.5, 636], ...O(COIN).reverse(), [-4, 468], [0, 443], [0, 390]];
/** Départ (x, y, cap), lieux ouverts avant (le dernier point est assez loin pour que les autres se soient fermés), points suivis (`coude` : un virage à moins de 25 m de la porte, on y ralentit de soi-même), porte et
 *  lieu d'arrivée. */
export const TRAJETS = [
  { nom: 'ouest, par le boulevard', porte: [-78.8, 1001.4], vers: 'augustin', chaine: [R, M, T, B, PORTE_E, EST], depart: [...bd(330), COUCHANT], points: [bd(208), bd(100), bd(0), bd(-80), bd(-160)] },
  { nom: 'ouest, par Tronchet', porte: [-78.8, 1001.4], vers: 'augustin', chaine: [R, M, T, RUE], depart: [0, 800, Math.PI / 2], points: [[0, 1000], bd(-14), bd(-80), bd(-160)] },
  { nom: 'ouest, retour', porte: [-78.8, 1001.4], vers: 'haussmann', chaine: [R, M, T, B, OUEST, FOND], depart: [...bd(-260), LEVANT], points: [bd(-120), bd(-80), bd(0), bd(80)] },
  { nom: 'Madeleine, de la rue Royale', coude: true, porte: [0, 443], vers: 'madeleine', chaine: [R, R1], depart: [0, 260, Math.PI / 2], points: [[0, 443], [4, 468], ...COIN] },
  { nom: 'Madeleine, vers la rue Royale', coude: true, porte: [0, 443], vers: 'royale', chaine: [R, M, T, RUE], depart: [0, 850, -Math.PI / 2], points: PLACE_S },
  { nom: 'Tronchet, de la rue Royale', coude: true, porte: [0, 662], vers: 'tronchet', chaine: [R, R1], depart: [0, 260, Math.PI / 2], points: PLACE_N },
  { nom: 'Tronchet, vers la Madeleine', coude: true, porte: [0, 662], vers: 'madeleine', chaine: [R, M, T, RUE], depart: [0, 850, -Math.PI / 2], points: PLACE_S },
  { nom: 'Tronchet', porte: [0, 960], vers: 'haussmann', chaine: [R, M, T, RUE], depart: [0, 800, Math.PI / 2], points: [[0, 960], [0, 1005], bd(18), bd(100)] },
  { nom: 'Tronchet, retour', porte: [0, 960], vers: 'tronchet', chaine: [R, M, T, B, PORTE_E, EST], depart: [...bd(330), COUCHANT], points: [bd(208), bd(100), bd(14), [0, 1005], [0, 960], [0, 860]] },
  { nom: 'Havre, par le boulevard', porte: [-43, 1063], vers: 'havre', chaine: [R, M, T, B, PORTE_E, EST], depart: [...bd(330), COUCHANT], points: [bd(208), bd(100), bd(0), hv(-30), hv(0), hv(70)] },
  { nom: 'Havre, retour', porte: [-43, 1063], vers: 'haussmann', chaine: [R, M, T, B, NORD, GARE], depart: [...hv(105), -0.965], points: [hv(0), hv(-30), bd(5), bd(90)] },
  // T559 : le boulevard est deux lieux, porte à 208 m de la rue Tronchet ; les trajets vers l'ouest partent donc de l'Opéra et passent deux portes
  { nom: 'Opéra, par Tronchet', porte: OPERA, vers: 'opera', chaine: [R, M, T, RUE], depart: [0, 800, Math.PI / 2], points: [[0, 960], [0, 1005], bd(18), bd(100), bd(208), bd(330)] },
  { nom: 'Opéra, de la rue du Havre', porte: OPERA, vers: 'opera', chaine: [R, M, T, B, NORD, GARE], depart: [...hv(105), -0.965], points: [hv(0), hv(-30), bd(5), bd(100), bd(208), bd(330)] },
  { nom: 'Opéra, de l’ouest', porte: OPERA, vers: 'opera', chaine: [R, M, T, B, OUEST, FOND], depart: [...bd(-260), LEVANT], points: [bd(-80), bd(0), bd(100), bd(208), bd(330)] },
  { nom: 'Opéra, retour', porte: OPERA, vers: 'haussmann', chaine: [R, M, T, B, PORTE_E, EST], depart: [...bd(380), COUCHANT], points: [bd(300), bd(208), bd(100), bd(40)] },
];
