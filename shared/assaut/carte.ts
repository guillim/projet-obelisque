// L'Assaut des Invalides (T1431) : la carte, source unique du dessin et des collisions. Le sol est le plan z = 0 (hors de la liste).
// La coque (murs, église, bâtiments) est le complément des surfaces libres : elle est étanche par construction.
import type { Boite, Camp, Genre, Matiere, NomSite, Rect } from './types';

/** Emprise de la carte (m). */
export const EMPRISE: Rect = { x0: -32, y0: -59, x1: 32, y1: 84 };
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
  r(-12, -58, 12, -47), r(-3, -47, 3, -41),
  // Un couloir en équerre vers chaque galerie.
  r(12, -55, 29.5, -51), r(26, -51, 29.5, -41), r(-29.5, -55, -12, -51), r(-29.5, -51, -26, -41),
  // Cour et ses quatre galeries.
  r(-31, -41, 31, 41),
  // Portes de la galerie sud vers les cours ouest (B) et est.
  r(-30.5, 41, -27, 45), r(-19, 41, -15.5, 45), r(15.5, 41, 19, 45), r(27, 41, 30.5, 45),
  r(-31, 45, -13, 69), r(13, 45, 31, 69),
  // Portes vers le pied du Dôme, puis celui-ci.
  r(-23, 69, -19.5, 70), r(18, 69, 21.5, 70), r(-31, 70, 31, 83),
];
const EGLISE = r(-13, 41, 13, 69);

// Linteaux des portes des cours : la vue ne passe pas par-dessus les couverts.
const PORTES: Rect[] = LIBRE.filter(q => q.y0 === 41 || q.y0 === 69);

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
for (let k = -9; k <= 9; k++) {
  const y = k * PAS_ARC;
  for (const x of [-26.8, 26]) b(x, y - 0.4, x + 0.8, y + 0.4, 0, H_ARC, 'pilier', 'pierre');
}
for (let k = -6; k <= 6; k++) {
  const x = k * PAS_ARC;
  // Rien devant le porche ni au bout de la ligne du tireur.
  for (const y of [-36.8, 36]) if (!(y < 0 && Math.abs(x) < 3) && k !== -1) b(x - 0.4, y, x + 0.4, y + 0.8, 0, H_ARC, 'pilier', 'pierre');
}
for (const x of [-26.8, 26]) b(x, -36.8, x + 0.8, 36.8, H_ARC, 9, 'facade', 'pierre');
for (const y of [-36.8, 36]) b(-26, y, 26, y + 0.8, H_ARC, 9, 'facade', 'pierre');
for (const x of [-31, 26.8]) b(x, -41, x + 4.2, 41, H_ARC, H_ARC + 0.4, 'toit', 'pierre');
for (const y of [-41, 36.8]) b(-26.8, y, 26.8, y + 4.2, H_ARC, H_ARC + 0.4, 'toit', 'pierre');

const pierre = (x0: number, y0: number, x1: number, y1: number, h = 2.6, nom?: string) => b(x0, y0, x1, y1, 0, h, 'bloc', 'pierre', false, nom);
const caisse = (x0: number, y0: number, x1: number, y1: number, h = 1) => b(x0, y0, x1, y1, 0, h, 'caisse', 'bois');
const muret = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.1, 'muret', 'pierre');
const sacs = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.05, 'sacs', 'sable');
const canon = (x0: number, y0: number, x1: number, y1: number) => b(x0, y0, x1, y1, 0, 1.1, 'canon', 'bronze');

// Escalier plein, marches de 0,375 m de haut et 0,5 m de long, du pied `pied` (en y) vers le plateau, `sens` = ±1.
function escalier(x0: number, x1: number, pied: number, sens: 1 | -1) {
  for (let i = 0; i < 8; i++) {
    const a = pied + sens * i * 0.5, c = a + sens * 0.5;
    b(x0, Math.min(a, c), x1, Math.max(a, c), 0, 0.375 * (i + 1), 'marche', 'bois');
  }
}
// Plateau à 3 m : dalle de 2,8 à 3 (2,8 m sous plafond) sur poteaux.
function plateau(x0: number, y0: number, x1: number, y1: number, poteaux: readonly (readonly [number, number])[]) {
  b(x0, y0, x1, y1, 2.8, 3, 'plateau', 'bois');
  for (const [x, y] of poteaux) b(x, y, x + 0.25, y + 0.25, 0, 2.8, 'poteau', 'metal');
}

// ——— Galeries : deux piles chacune, l'une au mur, l'autre côté arcades, qui coupent l'enfilade. ———
pierre(28.6, -15, 31, -13.4); caisse(26.8, 11, 29.2, 12.4, 2.6);
pierre(-31, -15, -28.6, -13.4); caisse(-29.2, 11, -26.8, 12.4, 2.6);
pierre(-13, -41, -11.4, -38.6); caisse(11, -39.2, 12.4, -36.8, 2.6);
pierre(-11, 38.6, -9.4, 41); caisse(10, 36.8, 11.4, 39.2, 2.6);

// ——— L'atelier des tailleurs de pierre (île ouest) : cabane de bois de 4 m, trois portes, une fenêtre sur le milieu. ———
const planche = (x0: number, y0: number, x1: number, y1: number, z0 = 0, z1 = 4) => b(x0, y0, x1, y1, z0, z1, 'cabane', 'bois', true, 'atelier');
for (const y of [-22, -2.3]) {
  planche(-15, y, -12.2, y + 0.3); planche(-9.8, y, -7, y + 0.3); planche(-12.2, y, -9.8, y + 0.3, 2.5);
}
planche(-15, -21.7, -14.7, -13); planche(-15, -10.6, -14.7, -2.3); planche(-15, -13, -14.7, -10.6, 2.5);
planche(-7.3, -21.7, -7, -14); planche(-7.3, -10, -7, -2.3); planche(-7.3, -14, -7, -10, 0, 1.1); planche(-7.3, -14, -7, -10, 2.3);
b(-15, -22, -7, -2, 4, 4.3, 'toit', 'bois', false, 'atelier');
// L'établi.
caisse(-12, -7, -10, -5.8);

// ——— Le dépôt de pierres (île est) : deux masses et un passage de 3 m entre elles. ———
pierre(7, -24, 14, -13.5, 3.6, 'depot'); pierre(7, -10.5, 14, 0, 3.6, 'depot');

// ——— La brèche : le grand mur ruiné entre milieu et A, ouvert au milieu. ———
b(7, 7, 8.2, 18, 0, 3.4, 'mur', 'pierre', false, 'breche');
b(7, 22, 8.2, 34, 0, 3.4, 'mur', 'pierre', false, 'breche');

// ——— Milieu : la statue en caisse, décentrée, coupe la vue du porche au portail ; à l'ouest, la ligne du tireur. ———
b(-3, 1, 3.6, 6, 0, 4, 'caisse', 'bois', false, 'statue');
caisse(3.6, 2, 5, 3.6);
// Sortie du porche et abords du portail.
pierre(0.5, -27, 4.5, -25.4, 1.2); caisse(4.5, -27, 5.9, -25.4, 2);
muret(-2, 24, 3, 24.8); caisse(3, 23.6, 4.4, 25, 2);

// ——— Échafaudage (ouest du milieu) : guette le milieu et la route de A, exposé à la galerie ouest. ———
plateau(-18, 7, -12, 15, [[-18, 7], [-12.25, 7], [-18, 14.75], [-12.25, 14.75]]);
escalier(-18, -16, 3, 1); escalier(-14, -12, 19, -1);
b(-12.15, 7, -12, 9.5, 3, 4.1, 'echafaudage', 'toile', true);
b(-12.15, 12.5, -12, 15, 3, 4.1, 'echafaudage', 'toile', true);

// ——— Allée ouest. ———
pierre(-24, -5, -20, -3.4); caisse(-21.4, -3.4, -20, -2);
caisse(-22, -27, -20.6, -25.6, 2); caisse(-20.6, -27, -19.2, -25.6);
sacs(-23, 25, -19.5, 25.8); caisse(-19.5, 24.4, -18.1, 25.8, 2);
// Fond sud-ouest, devant les portes de B.
pierre(-15, 26, -11, 27.6);
// Fond sud-est, devant la porte de la cour est.
pierre(13.5, 31, 19, 32.6);

// ——— Longue (est), du dépôt vers A. ———
caisse(16, -26, 17.4, -24.6, 2.6); caisse(17.4, -26, 18.8, -24.6);
pierre(16, 4, 20, 5.6); caisse(20, 4.2, 21.4, 5.6);

// ——— Site A : deux canons, la double caisse haute, le muret de pierre. ———
canon(11, 27, 13.6, 28.2); canon(19.4, 19.6, 20.6, 22.2);
caisse(15, 23, 16.4, 24.4, 2.6); caisse(16.4, 23, 17.8, 24.4, 1);
muret(19.5, 28, 23, 28.8);

// ——— Cour ouest : site B, petit plateau, caisses. ———
plateau(-31, 54, -27.5, 60, [[-27.75, 54], [-27.75, 59.75]]);
escalier(-31, -29, 64, -1);
b(-27.65, 54, -27.5, 57, 3, 4.1, 'echafaudage', 'toile', true);
caisse(-23, 56, -21.6, 57.4, 2); caisse(-21.6, 56, -20.2, 57.4);
pierre(-20, 49, -15.5, 50.6);
muret(-21, 62, -17, 62.8); sacs(-27, 49.5, -24, 50.3);

// ——— Cour est. ———
pierre(15.5, 55.5, 20, 58); caisse(20, 56.6, 21.4, 58, 2);
sacs(15, 61, 18.5, 61.8); pierre(25.5, 47, 28.5, 48.6, 1.2);

// ——— Parvis et pied du Dôme. ———
caisse(-12, -58, -10.6, -56.6); caisse(10.6, -58, 12, -56.6);
pierre(-2, 76, 2, 79, 3);
pierre(-16, 75, -13, 76.6); pierre(13, 75, 16, 76.6);

export const BOITES: readonly Boite[] = boites;

/** Départ d'un soldat : pieds (z = 0) et cap (rad). */
export interface Depart { x: number; y: number; yaw: number }
const NORD = 1.5707963267948966;
export const DEPARTS: Record<Camp, readonly Depart[]> = {
  // T1435 : face à l'ouverture de la grille (|x| < 3), jamais le nez contre le mur
  attaque: [-49, -51].flatMap(y => [-1.8, 0, 1.8].map(x => ({ x, y, yaw: NORD }))),
  // chacun son cap, là où la vue porte loin : 5 m de vide au moins dans tout le champ, le long d'un mur nulle part
  defense: ([[6, 76, 0.35], [9, 78, 3.49], [10, 75, 3.14], [7, 78, -0.7], [8, 75, 0.35], [6, 73, 2.79]] as const).map(([x, y, yaw]) => ({ x, y, yaw })),
};
export const SITES: Record<NomSite, Rect> = { A: r(10, 19, 20, 30), B: r(-27, 52, -17, 61) };
/** Où la charge se pose si l'on ne choisit pas (bots) : pieds à z = 0. */
export const POSES: Record<NomSite, { x: number; y: number }> = { A: { x: 14, y: 22 }, B: { x: -22.5, y: 54 } };
export const ACHAT: Record<Camp, Rect> = { attaque: r(-12, -58, 12, -47), defense: r(-14, 70, 14, 83) };
/** Couloir du tireur : la ligne étroite laissée entre l'atelier et la statue. */
export const COULOIR_TIREUR: Rect = r(-7, -41, -3, 41);

export interface Zone extends Rect { nom: string }
const z = (nom: string, x0: number, y0: number, x1: number, y1: number): Zone => ({ nom, x0, y0, x1, y1 });
/** Zones nommées (annonces) : la première qui contient le point gagne. */
export const ZONES: readonly Zone[] = [
  z('SITE A', 10, 19, 20, 30), z('SITE B', -27, 52, -17, 61),
  z('ATELIER', -15, -22, -7, -2), z('DÉPÔT', 7, -24, 14, 0), z('BRÈCHE', 3, 16, 10, 24),
  z('ÉCHAFAUDAGE', -18, 3, -12, 19),
  z('PARVIS', -12, -58, 12, -47), z('PORCHE', -3, -47, 3, -36),
  z('COULOIR OUEST', -29.5, -55, -12, -41), z('COULOIR EST', 12, -55, 29.5, -41),
  z('GALERIE OUEST', -31, -41, -26, 41), z('GALERIE EST', 26, -41, 31, 41),
  z('GALERIE NORD', -26, -41, 26, -36), z('GALERIE SUD', -26, 36, 26, 41),
  z('MILIEU', -7, -36, 7, 36), z('LONGUE', 14, -36, 26, 16), z('ABORDS A', 8, 16, 26, 36),
  z('ARRIÈRE DÉPÔT', 7, -36, 14, 16), z('ALLÉE OUEST', -26, -36, -7, 36),
  z('COUR OUEST', -31, 41, -13, 69), z('COUR EST', 13, 41, 31, 69), z('DÔME', -31, 69, 31, 83),
];
export function zoneDe(x: number, y: number): string {
  for (const q of ZONES) if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) return q.nom;
  return '';
}
export const dansRect = (q: Rect, x: number, y: number) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1;
