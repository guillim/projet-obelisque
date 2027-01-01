// T1440 : la route du guide, de la place de la Concorde à la porte de la cabine du Grand Prix, et ses chevrons. Calcul pur (ni page ni
// rendu), sans rien allouer : un arbre de points sur la chaussée, dont la racine est la porte. La seule entrée secrète qu'il montre est
// celle-là. Les points sont vérifiés contre les vrais solides et trottoirs par test/guide.test.mjs : les déplacer, c'est le relancer.
import { hypot } from '@shared/maths';
import { ARRET, COURSE, devantPorte, TOUTES_CABINES } from '@shared/passage';
import { STATICS } from '@shared/world';

const PORTE = devantPorte(TOUTES_CABINES[COURSE], ARRET);
/** Chaque point et son suivant vers la porte (rang dans la liste) ; le premier est la porte. */
export const POINTS: readonly (readonly [number, number, number])[] = [
  [PORTE.x, PORTE.y, -1],
  // autour de la cabine, dont la porte est à l'opposé de la chaussée
  [-528.6, -94.8, 0], [-532, -94.5, 1],
  // 3 : on se gare ici, avenue Winston-Churchill
  [-538, -97, 2],
  // le bas des Champs-Élysées et le haut de l'avenue
  [-569, -29, 3], [-567, -14, 4], [-553, -6, 5],
  // 7 : la porte des Champs-Élysées et le bas de l'avenue, du côté de ceux qui montent (le sud est la voie retour des voitures)
  [-146, 3, 6], [-108, -1.1, 7], [-94, -1.1, 8],
  // 10 : la place : le sud (le départ), puis le nord ; les voies des voitures s'y traversent en travers (14, 15), jamais à leur rencontre
  [-56, -10, 9], [-11, -80, 10], [8, -82, 11], [-49, 29, 10], [-40, 55, 13], [-16, 55, 14], [-7, 82, 15], [18, 78, 16], [47, -17, 12], [28, -58, 12], [23, 43, 17], [49, 71, 16],
];
/** Le point où l'on quitte la voiture. */
export const GARE = 3;

const RESTE: number[] = [0];
for (let i = 1; i < POINTS.length; i++) { const [x, y, p] = POINTS[i]; RESTE[i] = RESTE[p] + hypot(x - POINTS[p][0], y - POINTS[p][1]); }
/** Mètres de route du point où l'on se gare à la porte. */
export const RESTE_GARE = RESTE[GARE];

/** Au-delà de cet écart à la route (m), ou si rien n'est en vue, plus de chevrons. */
const ECART_MAX = 60;
/** Un autre tronçon ne prend la place de celui qu'on suit que s'il vaut mieux d'autant (m) ; quitter la route coûte trois fois. */
const MARGE = 6, POIDS = 3;
/** Garde de la ligne droite entre le joueur et la route (m). */
const GARDE = 0.9;
/** Chevrons : au plus, écart entre deux (m), le premier et le dernier devant le joueur (m). */
export const CHEVRONS = 8, PAS_M = 7, DEBUT_M = 7, FIN_M = 63;

/** La ligne droite de (x, y) à (u, v) passe-t-elle à l'écart des solides de la place et des lieux ouverts ? */
export function libre(x: number, y: number, u: number, v: number): boolean {
  const dx = u - x, dy = v - y, l = hypot(dx, dy);
  if (l < 0.5) return true;
  const x0 = Math.min(x, u) - GARDE, x1 = Math.max(x, u) + GARDE, y0 = Math.min(y, v) - GARDE, y1 = Math.max(y, v) + GARDE;
  for (let i = 0; i < STATICS.length; i++) {
    const s = STATICS[i], r = s.kind === 'circle' ? s.r : s.hw + s.hh;
    if (s.x + r < x0 || s.x - r > x1 || s.y + r < y0 || s.y - r > y1 || s.tag === 'ouv-lisse') continue;
    for (let d = Math.min(1, l); d <= l; d += 0.8) {
      const px = x + dx * d / l - s.x, py = y + dy * d / l - s.y;
      if (s.kind === 'circle') { if (hypot(px, py) < s.r + GARDE) return false; continue; }
      const ca = s.ca ?? 1, sa = s.sa ?? 0;
      if (Math.abs(px * ca + py * sa) < s.hw + GARDE && Math.abs(py * ca - px * sa) < s.hh + GARDE) return false;
    }
  }
  return true;
}

export interface Route {
  /** Tronçon suivi (rang de son point de départ), 0 : aucun. */
  troncon: number;
  /** Mètres de route jusqu'à la porte (à vol d'oiseau hors de la route). */
  reste: number;
  /** Chevrons : x, y, direction (unitaire), quatre par chevron ; `n` d'entre eux comptent. */
  fleches: Float32Array; n: number;
}
export const routeNeuve = (): Route => ({ troncon: 0, reste: 0, fleches: new Float32Array(CHEVRONS * 4), n: 0 });

// le tracé du joueur à la porte : le joueur, son pied sur la route, puis les points suivants
const TX = new Float64Array(POINTS.length + 2), TY = new Float64Array(POINTS.length + 2);

/** Choisit le tronçon depuis (x, y) et pose les chevrons devant. */
export function tracer(x: number, y: number, o: Route): Route {
  let mieux = 0, cout = Infinity, coutAvant = Infinity, qx = 0, qy = 0, ax = 0, ay = 0, reste = 0, resteAvant = 0;
  for (let i = 1; i < POINTS.length; i++) {
    const [x0, y0, p] = POINTS[i], [x1, y1] = POINTS[p], dx = x1 - x0, dy = y1 - y0;
    const k = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    const u = x0 + dx * k, v = y0 + dy * k, e = hypot(x - u, y - v), r = RESTE[p] + hypot(x1 - u, y1 - v), c = POIDS * e + r;
    const avant = i === o.troncon;
    if (e > ECART_MAX || (!avant && c >= cout) || !libre(x, y, u, v)) continue;
    if (avant) { coutAvant = c; ax = u; ay = v; resteAvant = r; }
    if (c < cout) { cout = c; mieux = i; qx = u; qy = v; reste = r; }
  }
  if (coutAvant < cout + MARGE) { mieux = o.troncon; qx = ax; qy = ay; reste = resteAvant; }
  o.troncon = mieux; o.n = 0;
  if (!mieux) { o.reste = hypot(x - PORTE.x, y - PORTE.y); return o; }
  const e = hypot(x - qx, y - qy);
  let m = 0;
  // loin de la route, les chevrons y ramènent d'abord
  if (e > MARGE) { TX[m] = x; TY[m++] = y; }
  TX[m] = qx; TY[m++] = qy;
  for (let i = POINTS[mieux][2]; i >= 0; i = POINTS[i][2]) { TX[m] = POINTS[i][0]; TY[m++] = POINTS[i][1]; }
  const total = reste + (e > MARGE ? e : 0);
  o.reste = reste + e;
  // posés à des distances fixes de la porte : ils ne glissent pas quand le joueur avance
  let s = Math.floor((total - DEBUT_M) / PAS_M) * PAS_M, fait = 0;
  for (let i = 1; i < m && o.n < CHEVRONS && s > 0; i++) {
    const dx = TX[i] - TX[i - 1], dy = TY[i] - TY[i - 1], l = hypot(dx, dy);
    if (l < 0.01) continue;
    while (o.n < CHEVRONS && s > 0 && total - s <= fait + l && total - s <= FIN_M) {
      const d = total - s - fait, j = o.n++ * 4;
      o.fleches[j] = TX[i - 1] + dx * d / l; o.fleches[j + 1] = TY[i - 1] + dy * d / l; o.fleches[j + 2] = dx / l; o.fleches[j + 3] = dy / l;
      s -= PAS_M;
    }
    fait += l;
  }
  return o;
}

/** Temps de jeu au plus (s), autre chose à l'écran non compté. */
export const LIMITE_S = 360;
/** Grand Prix hors d'atteinte : patience avant de le dire (s), puis durée de la ligne. */
export const INDISPO_S = 5, DIT_S = 4;
/** Près de l'arrivée : mètres de route (ou de distance à la porte) en deçà desquels on dit quoi faire. */
const PRES_M = RESTE_GARE + 25;
export type LigneGuide = 'route' | 'loin' | 'gare' | 'porte' | 'indispo';
export interface VuGuide {
  dt: number; auVolant: boolean;
  /** Autre chose tient l'écran. */
  occupe: boolean;
  /** Le Grand Prix peut être atteint. */
  peut: boolean;
  /** On est entré dans un monde, celui du Grand Prix compris. */
  entre: boolean;
  /** Aucun chevron en vue (loin du tracé). */
  sansFleche: boolean;
}

export function creerGuide() {
  let t = 0, panne = 0, dit = 0, fini = false;
  return {
    get fini(): boolean { return fini; },
    arreter(): void { fini = true; },
    /** La ligne à montrer pendant ce pas, ou null ; `reste` : celui de la route tracée. */
    pas(v: VuGuide, reste: number): LigneGuide | null {
      if (fini) return null;
      if (v.entre) { fini = true; return null; }
      if (v.occupe) return null;
      if (dit > 0) { dit -= v.dt; if (dit <= 0) fini = true; return fini ? null : 'indispo'; }
      t += v.dt;
      panne = v.peut ? 0 : panne + v.dt;
      if (panne >= INDISPO_S) { dit = DIT_S; return 'indispo'; }
      if (t >= LIMITE_S) { fini = true; return null; }
      return reste > PRES_M ? (v.sansFleche ? 'loin' : 'route') : v.auVolant ? 'gare' : 'porte';
    },
  };
}
