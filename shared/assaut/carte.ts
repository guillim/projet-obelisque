// L'Assaut des Invalides (T1431) : la carte, source unique du dessin et des collisions. Le sol est le plan z = 0 (hors de la liste).
// La coque (murs, église, bâtiments) est le complément des surfaces libres : elle est étanche par construction.
import type { Boite, Camp, Genre, Matiere, NomSite, Rect } from './types';

/** Emprise de la carte (m). */
export const EMPRISE: Rect = { x0: -38, y0: -79, x1: 38, y1: 98 };
/** Hauteur de la coque (m). */
export const HAUT_MUR = 14;

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
const boites: Boite[] = [];
function b(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, genre: Genre, matiere: Matiere, fine?: boolean, nom?: string) {
  const v: Boite = { x0, y0, z0, x1, y1, z1, genre, matiere };
  if (fine) v.fine = true;
  if (nom) v.nom = nom;
  boites.push(v);
}

// Surfaces libres : tout le reste de l'emprise est bâti.
const LIBRE: Rect[] = [
  // Parvis des attaquants et porche.
  r(-14, -78, 14, -62), r(-3.2, -62, 3.2, -55),
  // Portes latérales : couloir en équerre vers chaque galerie.
  r(14, -69, 25, -65.5), r(21.5, -65.5, 25, -55), r(-25, -69, -14, -65.5), r(-25, -65.5, -21.5, -55),
  // Cour et ses quatre galeries.
  r(-37, -55, 37, 55),
  // Portes de la galerie sud vers les cours ouest et est.
  r(-35.4, 55, -32.6, 56), r(-27, 55, -23.8, 56), r(19.8, 55, 23, 56), r(30, 55, 33, 56),
  // Cours ouest (B) et est.
  r(-37, 56, -15, 82), r(15, 56, 37, 82),
  // Portes des cours vers le pied du Dôme, puis celui-ci.
  r(-31, 82, -27.6, 83), r(16, 82, 19.6, 83), r(-37, 83, 37, 97),
];
const EGLISE = r(-15, 55, 15, 83);

// Linteaux des portes des cours : la vue ne passe pas par-dessus les couverts.
const PORTES: Rect[] = LIBRE.filter(q => q.y1 - q.y0 === 1);

// Découpe le complément en grands rectangles : bandes entre les ordonnées remarquables, puis fusion des bandes égales.
function coque() {
  const pleins = [...LIBRE, EGLISE];
  const tri = (v: number[]) => [...new Set(v)].sort((p, q) => p - q);
  const xs = tri([EMPRISE.x0, EMPRISE.x1, ...pleins.flatMap(q => [q.x0, q.x1])]);
  const ys = tri([EMPRISE.y0, EMPRISE.y1, ...pleins.flatMap(q => [q.y0, q.y1])]);
  let ouverts = new Map<string, Rect>();
  const finis: Rect[] = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    const ym = (ys[j] + ys[j + 1]) / 2, suite = new Map<string, Rect>();
    let debut: number | null = null;
    for (let i = 0; i < xs.length; i++) {
      const xm = (xs[i] + xs[i + 1]) / 2;
      const mur = i + 1 < xs.length && !pleins.some(q => xm > q.x0 && xm < q.x1 && ym > q.y0 && ym < q.y1);
      if (mur) { debut ??= xs[i]; continue; }
      if (debut === null) continue;
      const cle = `${debut}:${xs[i]}`, avant = ouverts.get(cle);
      if (avant) { avant.y1 = ys[j + 1]; suite.set(cle, avant); ouverts.delete(cle); } else suite.set(cle, r(debut, ys[j], xs[i], ys[j + 1]));
      debut = null;
    }
    finis.push(...ouverts.values());
    ouverts = suite;
  }
  for (const q of [...finis, ...ouverts.values()]) b(q.x0, q.y0, q.x1, q.y1, 0, HAUT_MUR, 'mur', 'pierre');
  b(EGLISE.x0, EGLISE.y0, EGLISE.x1, EGLISE.y1, 0, HAUT_MUR, 'facade', 'pierre', false, 'eglise');
}
coque();
for (const q of PORTES) b(q.x0, q.y0, q.x1, q.y1, 2.6, HAUT_MUR, 'mur', 'pierre');

// ——— Galeries : arcades (un pilier tous les 3,85 m), voûtes, étage au-dessus des arches. ———
const PAS_ARC = 3.85, H_ARC = 4.2;
for (let k = 0; k <= 26; k++) {
  const y = -50 + k * PAS_ARC;
  for (const x of [-32.8, 32]) b(x, y - 0.4, x + 0.8, y + 0.4, 0, H_ARC, 'pilier', 'pierre');
}
// Le long des galeries nord et sud ; rien devant le porche ni sur la ligne du tireur.
for (let k = -7; k <= 7; k++) {
  const x = k * PAS_ARC;
  for (const y of [-50.8, 50]) if (!(y < 0 && Math.abs(x) < 3) && x !== -2 * PAS_ARC) b(x - 0.4, y, x + 0.4, y + 0.8, 0, H_ARC, 'pilier', 'pierre');
}
for (const x of [-32.8, 32]) b(x, -50.8, x + 0.8, 50.8, H_ARC, 9, 'facade', 'pierre');
for (const y of [-50.8, 50]) b(-32, y, 32, y + 0.8, H_ARC, 9, 'facade', 'pierre');
for (const x of [-37, 32.8]) b(x, -55, x + 4.2, 55, H_ARC, H_ARC + 0.4, 'toit', 'pierre');
for (const y of [-55, 50.8]) b(-32.8, y, 32.8, y + 4.2, H_ARC, H_ARC + 0.4, 'toit', 'pierre');

// Chicanes : deux piles décalées qui coupent la vue tout du long et laissent 1,6 m au moins.
for (const y of [-31, -6, 18, 38]) for (const s of [-1, 1]) {
  const e = (u: number, v: number, y0: number, g: Genre, m: Matiere) => b(Math.min(s * u, s * v), y0, Math.max(s * u, s * v), y0 + 1.1, 0, 2.6, g, m);
  e(34.6, 37, y, 'bloc', 'pierre');
  e(32.8, 34.8, y + 2.7, 'caisse', 'bois');
}
// Galeries nord et sud (le long de x).
for (const [x, y] of [[-27, -55], [-14, -55], [12, -55], [27, -55], [-27, 50.8], [-9, 50.8], [9, 50.8], [27, 50.8]]) {
  const dehors = y < 0 ? y : y + 2.2, dedans = y < 0 ? y + 2.4 : y;
  b(x, dehors, x + 1.1, dehors + 2, 0, 2.6, 'bloc', 'pierre');
  b(x + 2.7, dedans, x + 3.8, dedans + 1.8, 0, 2.6, 'caisse', 'bois');
}

// ——— La cour. Trois lignes : échafaudage (ouest), milieu, longue (est). Couloir du tireur : x de −10 à −6. ———
const pierre = (x0: number, y0: number, x1: number, y1: number, h = 2.6) => b(x0, y0, x1, y1, 0, h, 'bloc', 'pierre');
const caisse = (x: number, y: number, h = 1, cote = 1.2) => b(x, y, x + cote, y + cote, 0, h, 'caisse', 'bois');
const muret = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.1, 'muret', 'pierre');
const sacs = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.05, 'sacs', 'sable');
const palissade = (x0: number, y0: number, x1: number, y1: number, h = 2.6) => b(x0, y0, x1, y1, 0, h, 'palissade', 'bois', true);
const bache = (x0: number, y0: number, x1: number, y1: number, h = 3.4) => b(x0, y0, x1, y1, 0, h, 'echafaudage', 'toile', true);
const canon = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.1, 'canon', 'bronze');

// Écrans en travers : aucune vue de plus de 60 m hors du couloir du tireur.
pierre(-5, -42, 4.5, -40.4, 2.8);
palissade(-30, -34, -19, -33.7); palissade(-16, -34, -11, -33.7);
palissade(11, -36, 21, -35.7); bache(25, -36, 32, -35.6);
bache(-32, -22, -24, -21.6); pierre(-19, -23, -12.5, -21.6, 2.6);
pierre(-4, -22, 5, -20.2, 2.6);
pierre(15, -18, 23, -16.4, 2.6); palissade(26.5, -12, 32, -11.7);
bache(-5.5, -4, 5.5, -3.6); pierre(-3, -3.6, 3, 1.2, 2.8);
palissade(12.5, 2, 19, 2.3); pierre(23, 0, 28, 1.6, 2.6);
bache(-32, 20, -24, 20.4); pierre(-20, 19, -12.5, 20.6, 2.6);
pierre(-5, 18, 5.5, 19.8, 2.8);
palissade(-30, 34, -21, 34.3); palissade(-17, 34, -11, 34.3);
pierre(-4.5, 34, 4, 35.8, 2.8);
bache(26, 41, 32, 41.4); pierre(13, 42, 21, 43.6, 2.6);

// Bouts du couloir du tireur et coupures des diagonales.
pierre(-16, -46, -11.5, -44.6, 2.6); pierre(-4.5, -47, -3, -44, 2.6); pierre(-16, 45, -11.5, 46.4, 2.6); pierre(-4.5, 44, -3, 47, 2.6);
pierre(19, -46, 26, -44.6, 2.6); bache(5.5, -26, 10.5, -25.6); bache(4.5, 31, 10.5, 31.4);
palissade(-25, -16, -19, -15.7); bache(-29, 45, -17, 45.4); palissade(5, 46, 12, 46.3);

// Écrans hauts (3,4 m, échafaudages bâchés, palissades, pans de pierre) : placés par recherche des vues longues.
palissade(6.8, -39, 7.2, -33, 3.4); pierre(11.8, -16, 12.2, -10, 3.4); palissade(4.8, 3, 5.2, 9, 3.4);
pierre(-17, -17.2, -11, -16.8, 3.4); bache(7.8, -20, 8.2, -14, 3.4); pierre(4.8, 22, 5.2, 28, 3.4);
palissade(-4, -34.2, 2, -33.8, 3.4); pierre(8.8, 38, 9.2, 44, 3.4); bache(20, -5.2, 26, -4.8, 3.4);
palissade(-17, 5.8, -11, 6.2, 3.4); pierre(9.8, -45, 10.2, -39, 3.4); palissade(14.8, -11, 15.2, -5, 3.4);
palissade(-4, 15.8, 2, 16.2, 3.4); pierre(19.8, -32, 20.2, -26, 3.4); bache(-4, -25.2, 2, -24.8, 3.4);
palissade(-1.2, 42, -0.8, 48, 3.4); pierre(20.8, 1, 21.2, 7, 3.4); palissade(-26, -39.2, -20, -38.8, 3.4);
pierre(-17, 22.8, -11, 23.2, 3.4); bache(0.8, -50, 1.2, -44, 3.4); bache(11, 25.8, 17, 26.2, 3.4);
pierre(-3, -17.2, 3, -16.8, 3.4); palissade(29.8, -6, 30.2, 0, 3.4); pierre(7.8, 6, 8.2, 12, 3.4);
bache(-17, -0.2, -11, 0.2, 3.4); pierre(-11.2, -42, -10.8, -36, 3.4);

// Séparations des lignes, trouées tous les 12 à 16 m.
for (const [y0, y1] of [[-34, -23], [-12, -2], [8, 19], [28, 34]]) palissade(-12.5, y0, -12.2, y1);
for (const [y0, y1, h] of [[-30, -18, 2.6], [-8, 2, 2.6], [12, 24, 3]]) pierre(10.5, y0, 12.1, y1, h);
bache(11, 31, 11.4, 40);

// Site A : trois entrées côté attaque (longue au sud, milieu à l'ouest, galerie à l'est).
pierre(12.1, 22.4, 18.5, 24, 2.6); pierre(24.5, 22.4, 26.5, 24, 2.6);
bache(28, 27, 28.4, 36);
canon(15, 35, 17.6, 36.2); canon(21, 38.5, 23.6, 39.7);
pierre(18, 30, 20, 32, 1); caisse(22.6, 27.2); caisse(22.6, 28.4, 2); caisse(14, 28, 1);
sacs(15, 40.5, 19, 41.3); muret(24, 42, 28, 42.6);

// Milieu : couverts bas autour du bloc central.
canon(1.5, -12, 4.1, -10.8); canon(-4.1, 9, -1.5, 10.2);
sacs(-4, -14.5, -1, -13.7); sacs(1, 11.5, 4, 12.3);
caisse(6, -2, 1); caisse(6, -0.8, 2); caisse(-5.4, 1.2, 1);
caisse(3, -32, 1.4, 1.4); caisse(-2, -31, 1); muret(-5, 26, -1, 26.6); muret(2, 44, 6, 44.6);
caisse(7, 26, 1.4, 1.4); caisse(-3, -47, 1.2); caisse(4, -46, 2, 1.4);

// Longue (est) : caisses et sacs en quinconce.
sacs(28, -30, 32, -29.2); caisse(15, -28, 1); caisse(16.2, -28, 2); muret(22, -8, 26, -7.4);
canon(29, 12, 30.2, 14.6); caisse(15, 11, 1.4, 1.4); sacs(22, -44, 25, -43.2); caisse(27, -46, 1); muret(13, -44, 17, -43.4);
pierre(19, 10, 21.4, 12, 2.6); sacs(27, 19, 31, 19.8);

// Escalier plein, marches de 0,375 m de haut et 0,5 m de long, de (y du pied) vers le plateau, `sens` = ±1.
function escalier(x0: number, x1: number, pied: number, sens: 1 | -1) {
  for (let i = 0; i < 8; i++) {
    const a = pied + sens * i * 0.5, c = a + sens * 0.5;
    b(x0, Math.min(a, c), x1, Math.max(a, c), 0, 0.375 * (i + 1), 'marche', 'bois');
  }
}
// Plateau à 3 m : dalle de 2,8 à 3 (2,8 m sous plafond), poteaux.
function plateau(x0: number, y0: number, x1: number, y1: number, poteaux: readonly (readonly [number, number])[]) {
  b(x0, y0, x1, y1, 2.8, 3, 'plateau', 'bois');
  for (const [x, y] of poteaux) b(x, y, x + 0.25, y + 0.25, 0, 2.8, 'poteau', 'metal');
}

// Échafaudage de la cour (ouest).
plateau(-27, -8, -21, 8, [[-27, -8], [-21.25, -8], [-27, -0.1], [-21.25, -0.1], [-27, 7.75], [-21.25, 7.75]]);
escalier(-27, -25, -12, 1); escalier(-23, -21, 12, -1);
// Garde-corps bas au centre, bâches hautes ailleurs : le plateau guette par un créneau, pas toute la carte.
b(-21.15, -3, -21, 3, 3, 4.1, 'echafaudage', 'toile', true);
for (const [y0, y1] of [[-8, -3], [3, 8]]) b(-21.15, y0, -21, y1, 3, 5, 'echafaudage', 'toile', true);
b(-25, -8.15, -21, -8, 3, 5, 'echafaudage', 'toile', true); b(-27, 8, -23, 8.15, 3, 5, 'echafaudage', 'toile', true);
b(-26.9, -2, -26.75, 3, 3, 4.1, 'echafaudage', 'toile', true);
caisse(-24.6, 2, 1); caisse(-23.4, 2, 2);
// Reste de la ligne ouest.
pierre(-31, -14, -28.5, -12.4, 2.6); caisse(-16, -12, 1); caisse(-16, -10.8, 2); muret(-18, 2, -14, 2.6);
sacs(-31, -28, -28, -27.2); caisse(-22, -29, 1.4, 1.4); muret(-18, -42, -14, -41.4); caisse(-27, -44, 1); caisse(-25.8, -44, 2);
sacs(-19, 12, -15, 12.8); caisse(-29, 12, 1.4, 1.4); canon(-27, 27, -24.4, 28.2); caisse(-18, 26, 1); caisse(-18, 27.2, 2);
muret(-31, 42, -27, 42.6); pierre(-21, 41, -15, 42.6, 2.6); caisse(-15, -47, 1.2);

// ——— Cour ouest : site B. ———
plateau(-37, 62, -33, 72, [[-33.25, 62], [-33.25, 66.9], [-33.25, 71.75]]);
escalier(-37, -35, 76, -1);
b(-33.15, 64, -33, 70, 3, 4.1, 'echafaudage', 'toile', true);
bache(-31.6, 58, -30, 62, 2.6);
// Montée de fortune au sud du plateau : deux caisses de 1 et 2 m.
caisse(-36, 60.8, 2); caisse(-34.8, 60.8, 1);
pierre(-30, 59, -24, 60.4, 2.6);
pierre(-27, 68, -25, 70, 1.2); caisse(-30, 71, 1); caisse(-28.8, 71, 2); caisse(-23, 64, 1);
canon(-24, 72.5, -22.8, 75.1); sacs(-31, 65.5, -28, 66.3); muret(-21, 67, -20.4, 72);
palissade(-19, 61, -18.7, 69); pierre(-29, 77, -23, 78.4, 2.6); caisse(-17, 75, 1.4, 1.4);

// ——— Cour est. ———
pierre(25, 60, 31, 61.6, 2.6); pierre(18.5, 59, 24, 60.4, 2.6); palissade(25, 68, 34, 68.3); pierre(29, 70, 33, 72, 2.6);
caisse(20, 74, 1); caisse(21.2, 74, 2); sacs(26, 78, 30, 78.8); muret(16, 60, 19, 60.6);

// ——— Parvis et pied du Dôme. ———
for (const s of [-1, 1]) {
  const x = s * 9;
  pierre(x - 1, -66, x + 1, -64.4, 1.2);
  caisse(s * 12.4 - 0.6, -76, 1);
  pierre(s * 18 - 2, 92, s * 18 + 2, 93.6, 2.6);
  canon(s * 30 - 0.6, 89, s * 30 + 0.6, 91.6);
}
pierre(-3, 83, 3, 84.2, 1.2);
pierre(-1, 88, 0.2, 97, 3.4);
// Devant le porche, côté parvis : la vue du porche ne plonge pas sur les départs.
palissade(-4, -64.6, 4, -64.3);

export const BOITES: readonly Boite[] = boites;

/** Départ d'un soldat : pieds (z = 0) et cap (rad). */
export interface Depart { x: number; y: number; yaw: number }
const NORD = 1.5707963267948966;
export const DEPARTS: Record<Camp, readonly Depart[]> = {
  attaque: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map(x => ({ x, y: -68, yaw: NORD })),
  defense: [4, 6.5, 9, 11.5, 14, 16.5].map(x => ({ x, y: 84.5, yaw: -NORD })),
};
export const SITES: Record<NomSite, Rect> = { A: r(14, 27, 24, 37), B: r(-32, 64, -22, 74) };
export const ACHAT: Record<Camp, Rect> = { attaque: r(-14, -78, 14, -62), defense: r(-20, 83, 20, 97) };
/** Couloir du tireur : seules les vues de plus de 60 m de ses deux bouts y sont voulues. */
export const COULOIR_TIREUR: Rect = r(-12, -55, -4, 55);

export interface Zone extends Rect { nom: string }
const z = (nom: string, x0: number, y0: number, x1: number, y1: number): Zone => ({ nom, x0, y0, x1, y1 });
/** Zones nommées (annonces) : la première qui contient le point gagne. */
export const ZONES: readonly Zone[] = [
  z('SITE A', 14, 27, 24, 37), z('SITE B', -32, 64, -22, 74),
  z('PARVIS', -14, -78, 14, -62), z('PORCHE', -3.2, -62, 3.2, -55),
  z('PORTE OUEST', -25, -69, -14, -55), z('PORTE EST', 14, -69, 25, -55),
  z('GALERIE OUEST', -37, -55, -32, 55), z('GALERIE EST', 32, -55, 37, 55),
  z('GALERIE NORD', -32, -55, 32, -50), z('GALERIE SUD', -32, 50, 32, 55),
  z('ÉCHAFAUDAGE', -28, -12, -20, 12), z('ARRIÈRE A', 12, 37, 32, 50),
  z('MILIEU', -12, -50, 11, 50), z('LONGUE', 11, -50, 32, 27), z('ABORDS A', 11, 27, 32, 37),
  z('COUR DE L\'ÉCHAFAUDAGE', -32, -50, -12, 50),
  z('COUR OUEST', -37, 55, -15, 83), z('COUR EST', 15, 55, 37, 83), z('DÔME', -37, 83, 37, 97),
];
export function zoneDe(x: number, y: number): string {
  for (const q of ZONES) if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) return q.nom;
  return '';
}
export const dansRect = (q: Rect, x: number, y: number) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1;
