// Grand Prix (T733) : le circuit fermé, des palais à l'Étoile (T737b), et les règles de la course. Pur et déterministe (ni rendu, ni
// horloge) : le tracé, les barrières (boîtes solides posées dans STATICS le temps du monde), la grille, les feux, le compte des
// tours, le classement et la conduite des concurrents. Les voitures roulent avec `stepCar`, comme toutes les autres.
import * as det from './maths';
import type { CarState } from './car';
import type { BoxShape } from './world';
import { boiteAire, type ZoneSim } from './zones';

/** T737b : la demi-largeur de la piste change le long du tour (`demi`), entre ETROIT et LARGE (atteinte à trois endroits, T762) ; l'axe des barrières est à BORD m du bord
 *  de chaque côté, BARRIERE_EP est leur demi-épaisseur (m). */
export const ETROIT = 5.5, LARGE = 13, BORD = 0.5, BARRIERE_EP = 0.25;
export const TOURS = 3, PILOTES = 8;
/** Les lieux que court le circuit : chargés et gardés ouverts le temps de la course. */
export const LIEUX = ['champs', 'rondpoint', 'elysees', 'georgev', 'etoile'];
/** T736b : attente des lieux (s de jeu) au bout de laquelle la course part sans ceux qui manquent, et combien il en faut alors au moins :
 *  avec moins de la moitié du décor, on roulerait dans le blanc (T735). */
export const ATTENTE_LIEUX = 45, LIEUX_MIN = 3;
/** La course peut partir : tous ses lieux sont là, ou l'attente est finie et il y en a assez. */
export const peutPartir = (prets: number, attente: number): boolean => prets >= LIEUX.length || (attente >= ATTENTE_LIEUX && prets >= LIEUX_MIN);
/** Ce que l'écran dit pendant l'attente : le titre et la ligne dessous (`souci` : le dernier échec, '' si aucun), écrits par `dire`. */
export type DireAttente = (cle: 'gpCircuit' | 'gpAttente' | 'gpIndispo' | 'gpAbsent', v?: Record<string, number>) => string;
export function texteAttente(prets: number, attente: number, souci: string, dire: DireAttente): [string, string] {
  const s = Math.ceil(ATTENTE_LIEUX - attente), fin = souci && ` (${souci})`;
  return s > 0 ? [dire('gpCircuit', { a: prets, b: LIEUX.length }), dire('gpAttente', { s }) + fin] : [dire('gpIndispo'), dire('gpAbsent') + fin];
}
/** Feux de départ : secondes de décompte avant le vert (les cinq feux s'allument un à un, un par seconde, puis s'éteignent). */
export const DECOMPTE = 6, FEUX = 5;
/** Le joueur arrivé, la course se clôt au plus tard tant de secondes après son drapeau. */
export const ATTENTE_FIN = 20;

// Des palais à l'Étoile (T737b) : l'avenue Winston-Churchill entre le Petit et le Grand Palais, le Rond-Point de part et d'autre de son
// centre, puis les Champs-Élysées, à vrais virages depuis T735 : l'aller et le retour ne tiennent plus chacun sur sa chaussée, ils
// serpentent ensemble d'une façade à l'autre. La course dégage son couloir (arbres, bancs, lampadaires :
// client/src/zones/deblai.ts) ; ce qui ne se déplace pas (façades, kiosques, bassins, statues, haies, l'Arc) reste dehors.
/** Axe de l'avenue ; DOS : ce qu'il y a entre le bord d'un sens et la ligne qu'il partage avec l'autre, barrières dos à dos. */
const AXE = -1.5, DOS = BORD + BARRIERE_EP + 0.3;
/** Un sommet : sa place, le rayon de son arc et la demi-largeur de la piste à cet endroit. */
type Sommet = readonly [x: number, y: number, rayon: number, demi: number];
/** Là où l'aller et le retour serpentent ensemble : les sommets de la ligne à mi-chemin des deux, du Rond-Point vers l'Étoile. */
const SERPENT: readonly Sommet[] = [
  [-1155, AXE, 45, 5.5], [-1195, 14, 50, 5.5], [-1262, -15, 60, 6.5], [-1332, 13.5, 60, 5.5], [-1392, -14.5, 45, 6], [-1432, -14.5, 26, 5.5], [-1462, AXE, 26, 6.5],
];
/** Les mêmes sommets pour un des deux sens (1 : l'aller) ; le rayon change d'autant. */
const longe = (sens: number): Sommet[] => SERPENT.map(([x, y, r, w], i): Sommet => {
  const a = SERPENT[i - 1] ?? [x + 1, y], b = SERPENT[i + 1] ?? [x - 1, y], la = det.hypot(x - a[0], y - a[1]), lb = det.hypot(b[0] - x, b[1] - y);
  const e = sens * (w + DOS), ux = (x - a[0]) / la, uy = (y - a[1]) / la, vx = (b[0] - x) / lb, vy = (b[1] - y) / lb, k = e / (1 + ux * vx + uy * vy);
  return [x + (uy + vy) * k, y - (ux + vx) * k, r + e * Math.sign(ux * vy - uy * vx), w];
});
const NORD = (w: number) => AXE + w + DOS, SUD = (w: number) => AXE - w - DOS;
/** Sommets du tracé, dans le sens de la course (contraire des aiguilles). */
const SOMMETS: readonly Sommet[] = [
  // la ligne de départ devant le Petit Palais, la grande courbe qui rejoint les Champs-Élysées, les jardins, le Rond-Point par le nord
  [-508, -112, 120, 7.5], [-509.5, -56, 90, 7], [-509.5, 7, 46, 6], [-642, 23.8, 70, 6], [-712, 28.5, 70, 6.5], [-794, 23.5, 70, 6], [-857, 7.6, 40, 5.5], [-896, 16.5, 50, 5.5], [-930, 9, 40, 5.5],
  // premier large : le bas des Champs-Élysées, tout droit, avant le serpent
  [-948, 9, 60, 5.7], [-982, 10.8, 200, 13], [-1103, 10.8, 200, 13], [-1138, 5.6, 60, 5.5],
  ...longe(1),
  // la ligne droite, puis le trottoir nord : droite-gauche, chicane, longue courbe
  [-1540, NORD(8), 200, 8], [-1608, NORD(5.5), 32, 5.5], [-1644, 20, 32, 5.5], [-1690, 20, 30, 5.5], [-1718, 9, 30, 5.5], [-1775, 9.8, 70, 6.5], [-1835, 19, 60, 6], [-1895, NORD(6.5), 60, 6.5],
  // l'Étoile : on s'ouvre vers le nord, longue courbe, chicane derrière l'Arc, seconde courbe qui se referme
  [-2036, NORD(7.5), 50, 7.5], [-2082, 62, 45, 7], [-2150, 70, 45, 7], [-2199, 22, 23, 5.5], [-2176, -4.5, 17, 5.5], [-2197, -32, 25, 5.5], [-2159, -73, 40, 7], [-2085, -69, 45, 7.5], [-2036, SUD(7), 50, 7],
  // le retour par le trottoir sud : longue courbe, chicane, ligne droite
  // deuxième large : le haut des Champs-Élysées, avant la chicane
  [-1972, -15, 60, 7], [-1930, -9.8, 60, 6.5], [-1890, -10.6, 60, 6], [-1862, -12, 100, 13], [-1732, -12, 100, 13], [-1680, -20.2, 32, 6], [-1655, SUD(5.5), 30, 5.5], [-1630, SUD(5.5), 30, 5.5], [-1604, -20, 30, 5.5], [-1568, -20, 32, 6], [-1536, SUD(7.5), 34, 7.5],
  ...longe(-1).reverse(),
  [-1098, -13, 60, 6], [-1024, -10.1, 60, 5.5], [-975, -10, 60, 5.5],
  // le Rond-Point par le sud, les jardins, l'avenue Winston-Churchill le long du Grand Palais, l'épingle devant le pont, la grille
  [-930, -12, 40, 5.5], [-896, -20, 50, 5.5], [-868, -12.3, 40, 5.5], [-836, -4, 40, 5.5],
  // troisième large : les jardins, avant le virage de l'avenue Winston-Churchill
  [-790, 2.6, 60, 13], [-634, 2.6, 60, 13], [-583, -9, 34, 6], [-530, -168, 19, 6.5], [-494, -167, 17, 7],
];

export interface Point { x: number; y: number }
function trace(): { pts: Point[]; larges: number[] } {
  const N = SOMMETS.length, dense: Point[] = [], som = (i: number) => SOMMETS[(i + N) % N], milieux: number[] = [];
  // chaque sommet est remplacé par l'arc de son rayon, tangent aux deux côtés ; les côtés restent droits entre deux arcs
  for (let i = 0; i < N; i++) {
    const [ax, ay] = som(i - 1), [bx, by, r] = som(i), [cx, cy] = som(i + 1);
    const la = det.hypot(bx - ax, by - ay), lb = det.hypot(cx - bx, cy - by), ux = (bx - ax) / la, uy = (by - ay) / la, vx = (cx - bx) / lb, vy = (cy - by) / lb;
    const angle = det.atan2(ux * vy - uy * vx, ux * vx + uy * vy), t = r * Math.abs(det.sin(angle)) / (1 + det.cos(angle)), cote = Math.sign(angle);
    const ox = bx - ux * t - uy * r * cote, oy = by - uy * t + ux * r * cote, n = Math.max(1, Math.ceil(r * Math.abs(angle) / 0.2));
    milieux.push(dense.length + (n >> 1));
    for (let k = 0; k <= n; k++) { const a = angle * k / n, c = det.cos(a), s = det.sin(a), px = uy * r * cote, py = -ux * r * cote; dense.push({ x: ox + px * c - py * s, y: oy + px * s + py * c }); }
  }
  // un point tous les mètres d'arc
  const cumul: number[] = []; let total = 0;
  dense.forEach((p, i) => { const q = dense[(i + 1) % dense.length]; cumul.push(total); total += det.hypot(q.x - p.x, q.y - p.y); });
  const n = Math.round(total); let pts: Point[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    const s = k * total / n; while (i < dense.length - 1 && cumul[i + 1] <= s) i++;
    const p = dense[i], q = dense[(i + 1) % dense.length], f = (s - cumul[i]) / (((i + 1 < dense.length ? cumul[i + 1] : total) - cumul[i]) || 1);
    pts.push({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });
  }
  // la courbure entre et sort des virages en une dizaine de mètres au lieu de sauter
  for (let passe = 0; passe < 2; passe++) {
    const L = 5, avant = pts;
    pts = avant.map((_, k) => { let x = 0, y = 0; for (let j = -L; j <= L; j++) { const p = avant[(k + j + n) % n]; x += p.x; y += p.y; } return { x: x / (2 * L + 1), y: y / (2 * L + 1) }; });
  }
  // la largeur : celle de chaque sommet au milieu de son arc, en ligne droite d'un sommet au suivant, adoucie sur 25 m
  const larges: number[] = [], ou = milieux.map(i => cumul[i] * n / total);
  for (let k = 0; k < n; k++) {
    let i = ou.findIndex(s => s > k); if (i < 0) i = 0;
    const j = (i + N - 1) % N, long = (ou[i] - ou[j] + n) % n, f = ((k - ou[j] + n) % n) / long; larges.push(som(j)[3] + (som(i)[3] - som(j)[3]) * f);
  }
  return { pts, larges: larges.map((_, k) => { let w = 0; for (let j = -12; j <= 12; j++) w += larges[(k + j + n) % n]; return w / 25; }) };
}
const { pts: PISTE_, larges: LARGES } = trace();
export const PISTE: Point[] = PISTE_;
/** Longueur d'un tour (m) : un point de PISTE par mètre. */
export const LONGUEUR = PISTE.length;
const mod = (a: number) => ((a % LONGUEUR) + LONGUEUR) % LONGUEUR;

export interface Pose { x: number; y: number; h: number }
/** Point et cap de la piste à l'abscisse s, décalé de `ecart` m vers la gauche du sens de course (l'intérieur). */
export function pose(s: number, ecart = 0, out: Pose = { x: 0, y: 0, h: 0 }): Pose {
  const u = mod(s), i = Math.floor(u), f = u - i, a = PISTE[i], b = PISTE[(i + 1) % LONGUEUR];
  const dx = b.x - a.x, dy = b.y - a.y, l = det.hypot(dx, dy) || 1;
  out.x = a.x + dx * f - dy / l * ecart; out.y = a.y + dy * f + dx / l * ecart; out.h = det.atan2(dy, dx);
  return out;
}

export interface Projection { s: number; ecart: number }
/** Abscisse et écart d'un point. `indice` : abscisse du pas précédent (on cherche autour), absent : tout le tour. */
export function projeter(x: number, y: number, indice = -1, out: Projection = { s: 0, ecart: 0 }): Projection {
  const de = indice < 0 ? 0 : Math.floor(indice) - 30, n = indice < 0 ? LONGUEUR : 61;
  let bi = 0, bd = Infinity;
  for (let k = 0; k < n; k++) { const i = mod(de + k), p = PISTE[i], d = (x - p.x) ** 2 + (y - p.y) ** 2; if (d < bd) { bd = d; bi = i; } }
  const p = PISTE[bi], q = PISTE[(bi + 1) % LONGUEUR], dx = q.x - p.x, dy = q.y - p.y, l = det.hypot(dx, dy) || 1;
  const t = ((x - p.x) * dx + (y - p.y) * dy) / l;
  out.s = mod(bi + Math.max(-0.5, Math.min(0.5, t))); out.ecart = ((y - p.y) * dx - (x - p.x) * dy) / l;
  return out;
}

/** Demi-largeur de la piste (m) à l'abscisse s. */
export function demi(s: number): number {
  const u = mod(s), i = Math.floor(u); return LARGES[i] + (LARGES[(i + 1) % LONGUEUR] - LARGES[i]) * (u - i);
}
/** De l'axe de la piste au dehors de ses barrières (m), à l'abscisse s. */
export const bordure = (s: number): number => demi(s) + BORD + BARRIERE_EP;

const A: Pose = { x: 0, y: 0, h: 0 }, B: Pose = { x: 0, y: 0, h: 0 };
/** Courbure signée (1/m, positive à gauche) autour de l'abscisse s, prise sur 12 m. */
export function courbure(s: number): number {
  const a = pose(s - 6, 0, A).h, b = pose(s + 6, 0, B).h;
  return det.atan2(det.sin(b - a), det.cos(b - a)) / 12;
}

// Le point de piste dont le bord est le plus proche (là où un sens est deux fois plus large que l'autre, ce n'est pas celui dont
// l'axe l'est), par case de 2 m, à moins de PROCHE m de l'axe : la plus grande demi-largeur, les murets, 3 m et une case
const CASE = 2, PROCHE = 20, GX = -2240, GY = -200, GL = 890, GH = 160;
let cases: Int16Array | null = null;
/** Distance (m) au dehors des barrières, négative dans le couloir ; Infinity au-delà de 3 m. Sert à le dégager (client/src/zones/deblai.ts). */
export function distanceCouloir(x: number, y: number): number {
  if (!cases) {
    cases = new Int16Array(GL * GH).fill(-1); const pres = new Float32Array(GL * GH).fill(Infinity), n = PROCHE / CASE;
    PISTE.forEach((p, k) => {
      const ci = Math.floor((p.x - GX) / CASE), cj = Math.floor((p.y - GY) / CASE);
      for (let j = Math.max(0, cj - n); j <= Math.min(GH - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(GL - 1, ci + n); i++) {
        const d = det.hypot(GX + (i + 0.5) * CASE - p.x, GY + (j + 0.5) * CASE - p.y) - LARGES[k], c = j * GL + i;
        if (d < pres[c]) { pres[c] = d; cases![c] = k; }
      }
    });
  }
  // les neuf cases autour : au creux d'un virage serré, le point le plus proche du centre de la case n'est pas celui de (x, y)
  const ci = Math.floor((x - GX) / CASE), cj = Math.floor((y - GY) / CASE); let m = Infinity;
  for (let j = Math.max(0, cj - 1); j <= Math.min(GH - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(GL - 1, ci + 1); i++) {
    const k = cases[j * GL + i]; if (k < 0) continue;
    for (let q = -3; q <= 3; q++) { const i = mod(k + q), p = PISTE[i]; m = Math.min(m, det.hypot(x - p.x, y - p.y) - LARGES[i]); }
  }
  m -= BORD + BARRIERE_EP; return m > 3 ? Infinity : m;
}

/** La ligne de départ et d'arrivée, devant la façade du Petit Palais (T737b) ; la grille est derrière elle, le pont dans le dos. */
export const DEPART_S = projeter(-507, -98).s;
/** Écart des deux files de la grille à l'axe (m). */
export const GRILLE_ECART = 3.2;
/** Case de départ du rang k (0 : la pole) : en quinconce comme en Formule 1, chaque voiture 3 m derrière la précédente, de
 *  l'autre côté ; 6 m entre deux voitures d'une même file. */
export function grille(k: number): Pose {
  return pose(DEPART_S - 4 - k * 3, k % 2 ? -GRILLE_ECART : GRILLE_ECART);
}

/** Un tronçon de barrière : sa boîte solide, l'abscisse de son milieu et son côté (1 : à gauche de la course). */
export interface Troncon { s: number; cote: number; boite: BoxShape }
/** Un côté de barrière : des boîtes jointives (rien ne passe entre deux), longues en ligne droite, courtes en courbe. */
function chaine(cote: number): Troncon[] {
  const en = (s: number, o: Pose): Pose => pose(s, cote * (demi(s) + BORD), o);
  const out: Troncon[] = [], a: Pose = { x: 0, y: 0, h: 0 }, b: Pose = { x: 0, y: 0, h: 0 }, m: Pose = { x: 0, y: 0, h: 0 };
  for (let s = 0; s < LONGUEUR;) {
    let n = Math.min(12, LONGUEUR - s);
    en(s, a);
    for (; n > 2; n -= 1) {
      en(s + n, b); en(s + n / 2, m);
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs((m.y - a.y) * dx - (m.x - a.x) * dy) / (det.hypot(dx, dy) || 1) < 0.08) break;
    }
    en(s + n, b);
    const dx = b.x - a.x, dy = b.y - a.y, l = det.hypot(dx, dy);
    out.push({ s: s + n / 2, cote, boite: { kind: 'box', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hw: l / 2 + 0.15, hh: BARRIERE_EP, ca: dx / l, sa: dy / l, tag: 'gp' } });
    s += n;
  }
  return out;
}
export const TRONCONS: Troncon[] = [...chaine(-1), ...chaine(1)];
export const BARRIERES: BoxShape[] = TRONCONS.map(t => t.boite);

/** L'aire où les voitures roulent le temps de la course : l'avenue, le parvis des palais et la place de l'Étoile, que leurs lieux soient
 *  ouverts ou non (les barrières tiennent la piste, rien n'y arrête une voiture). */
export const COULOIR: ZoneSim = {
  nom: 'gp-couloir', solides: [], trottoirs: [],
  aire: [boiteAire([-1260, 0, 780, 36]), boiteAire([-540, -92, 60, 90]), boiteAire([-2122, -3.5, 95, 92])],
};

export interface Pilote {
  /** Abscisse sur la piste au pas précédent, et mètres courus depuis la ligne (négatif sur la grille). */
  s: number; couru: number;
  /** Tours bouclés, chrono au début du tour en cours, meilleur tour et temps à l'arrivée (Infinity : aucun). */
  tour: number; debut: number; meilleur: number; fini: number;
  /** Adresse (0,85 à 1), écart visé quand la piste est libre, temps passé arrêté et fin d'une marche arrière. */
  adresse: number; ligne: number; bloque: number; recul: number;
  /** Temps de réaction au vert (s). `distant` (T764) : un autre téléphone fait autorité sur lui, sa progression vient du réseau. */
  reaction: number; distant: boolean;
}
export type Phase = 'feux' | 'course' | 'fini';
export interface Course { ph: Phase; /** secondes depuis le vert (négatif : les feux) */ t: number; pilotes: Pilote[]; /** rang de grille de chaque pilote */ grille: number[]; /** T764 : c'est le serveur qui la clôt */ enLigne?: boolean }

// Adresse et préférence de ligne des sept concurrents (le pilote 0 est le joueur, qui part en queue de grille). Les plus adroits
// partent loin de la pole : ils ont à doubler (T763)
const ADRESSE = [1, 0.89, 0.93, 0.87, 0.97, 0.91, 0.99, 0.95], LIGNE = [0, 1.6, -0.8, 0.6, -1.8, 1, -1.4, 0.2];
/** Temps de réaction de chaque concurrent après le vert (s, T756) : le joueur, qui voit le vert venir, peut partir avant eux. */
export const REACTION = [0, 0.24, 0.32, 0.28, 0.4, 0.34, 0.2, 0.45];
const RANGS = [7, 0, 1, 2, 3, 4, 5, 6];

/** `rangs` : la place de chacun sur la grille ; `profils` : l'adresse de chacun, qui suit sa place d'un téléphone à l'autre (T764). */
export function nouvelleCourse(rangs: readonly number[] = RANGS, profils?: readonly number[]): Course {
  const pilotes = rangs.map((rang, k): Pilote => {
    const g = grille(rang), s = projeter(g.x, g.y).s;
    const couru = s - DEPART_S - (s > DEPART_S ? LONGUEUR : 0), q = profils ? profils[k] : k;
    return { s, couru, tour: 0, debut: 0, meilleur: Infinity, fini: Infinity, adresse: ADRESSE[q], ligne: LIGNE[q], bloque: 0, recul: 0, reaction: REACTION[q], distant: false };
  });
  return { ph: 'feux', t: -DECOMPTE, pilotes, grille: rangs.slice() };
}

const PR: Projection = { s: 0, ecart: 0 };
/** Un pas de course, après le déplacement des voitures (`autos[k]` : celle du pilote k). `pret` : les lieux du circuit sont là ; sans
 *  eux le décompte ne commence pas (T735 : la course partait au bout de 45 s, dans un monde blanc). */
export function stepCourse(c: Course, autos: CarState[], dt: number, pret = true): void {
  if (c.ph === 'feux' && !pret) { c.t = -DECOMPTE; return; }
  c.t += dt;
  if (c.ph === 'feux') { if (c.t < 0) return; c.ph = 'course'; }
  c.pilotes.forEach((p, k) => {
    if (p.distant) return;
    const a = autos[k], n = projeter(a.x, a.y, p.s, PR);
    let d = n.s - p.s; if (d > LONGUEUR / 2) d -= LONGUEUR; else if (d < -LONGUEUR / 2) d += LONGUEUR;
    p.s = n.s; p.couru += d;
    if (p.fini === Infinity && p.couru >= (p.tour + 1) * LONGUEUR) {
      p.tour++; p.meilleur = Math.min(p.meilleur, c.t - p.debut); p.debut = c.t;
      if (p.tour >= TOURS) p.fini = c.t;
    }
  });
  const moi = c.pilotes[0];
  if (c.ph === 'course' && !c.enLigne && moi.fini !== Infinity && (c.pilotes.every(p => p.fini !== Infinity) || c.t - moi.fini >= ATTENTE_FIN)) c.ph = 'fini';
}

/** Nombre de feux rouges allumés au portique : 0 puis un de plus par seconde jusqu'à cinq, jusqu'au vert. */
export const feuxAllumes = (c: Course): number => c.ph === 'feux' ? Math.max(0, Math.min(FEUX, Math.floor(c.t + DECOMPTE))) : 0;
/** T756 : au départ, les cinq feux passent au vert, assez longtemps pour que la queue de grille soit passée dessous (s). */
export const DUREE_VERT = 2.5;
export const feuxVerts = (c: Course): boolean => c.ph === 'course' && c.t < DUREE_VERT;
/** T759 : le drapeau vert s'agite du vert des feux jusqu'à ce que toute la grille soit passée (s) ; le damier, dès que le premier est à
 *  `APPROCHE` m de l'arrivée, et jusqu'à la course suivante. */
export const AGITE_VERT = 8, APPROCHE = 250;
export const agiteVert = (c: Course): boolean => c.ph === 'course' && c.t < AGITE_VERT;
export const agiteDamier = (c: Course): boolean => c.pilotes.some(p => p.fini !== Infinity || p.couru > TOURS * LONGUEUR - APPROCHE);

/** Les indices des pilotes, du premier au dernier : les arrivés par leur temps, puis les autres par mètres courus. */
export function classement(c: Course): number[] {
  const p = c.pilotes;
  return p.map((_, k) => k).sort((a, b) => p[a].fini !== p[b].fini ? p[a].fini - p[b].fini : p[b].couru - p[a].couru);
}
export const place = (c: Course, k = 0) => classement(c).indexOf(k) + 1;
