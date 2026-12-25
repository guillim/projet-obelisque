// Caméra à pied contre une façade, dans une zone (T281, docs/domaines/zones.md) : le joueur s'arrête à une quarantaine de centimètres
// du mur, le plan proche (0,5 m) en déborde de 0,6 m de côté et coupait la façade. La caméra et son point visé glissent ensemble, de
// côté : même angle, même distance (elle n'avance qu'à un décrochement de façade). Sans rendu ; jamais sur la place (aucune zone n'y est « ici »).
import { foot } from '../tuning';

export interface Boite { x: number; y: number; hw: number; hh: number; ca?: number; sa?: number }
/** Une zone vue par la caméra : son aire, sa porte et les murs que l'aire dépasse (shared/zones.ts). */
export interface Lieu { aire: readonly Boite[]; cat: { x: number; y: number; nx: number; ny: number; murs?: readonly Boite[] } }
/** Écart (m) voulu entre la caméra et le bord de l'aire ; recherche jusqu'à GLISSE_MAX m par pas de PAS. PRES_MIN (T421) : en avançant,
 *  la caméra à pied reste à cette distance du joueur ; plus près, ses jambes sortent du cadre (3 m d'avance sur 4,7 n'en laissaient que 1,7). */
export const ECART_MUR = 0.85, GLISSE_MAX = 1.3, PRES_MIN = 3;
const PAS = 0.05;

export function dansBoite(b: Boite, x: number, y: number): boolean {
  const dx = x - b.x, dy = y - b.y, ca = b.ca ?? 1, sa = b.sa ?? 0;
  return Math.abs(dx * ca + dy * sa) <= b.hw && Math.abs(dy * ca - dx * sa) <= b.hh;
}
/** Déplacement (m, repère de la simulation) de la caméra (x, y) regardant vers (cx, cy) : d'abord de côté, pour qu'elle soit dans l'aire et ses deux côtés
 *  à ECART_MUR du bord (T160 : à une encoche entre deux boîtes, ses côtés y étaient et pas elle) ; si aucun glissement n'y suffit (un décrochement de façade derrière le joueur), elle avance aussi,
 *  jusqu'à PRES_MIN m du joueur. Nul au large, et nul si même ainsi elle reste dans le bâtiment (dos au mur : rien à corriger). */
export function glisseMur(z: Lieu, x: number, y: number, cx: number, cy: number, out: [number, number]): [number, number] {
  const c = z.cat, libre = (a: number, t: number) => { const px = x + cx * a - cy * t, py = y + cy * a + cx * t;
    // en deçà de la porte, c'est la place : rien à corriger
    return (px - c.x) * c.nx + (py - c.y) * c.ny <= 0 || z.aire.some(b => dansBoite(b, px, py)) && !(c.murs?.some(b => dansBoite(b, px, py))); };
  out[0] = out[1] = 0;
  const avance = foot.camDist - PRES_MIN + 1e-9;
  for (let a = 0; a <= avance; a += 4 * PAS) for (let k = 0; k * PAS <= GLISSE_MAX; k++) for (const s of k ? [1, -1] : [1]) {
    const t = k * PAS * s;
    if (libre(a, t) && libre(a, t - ECART_MUR) && libre(a, t + ECART_MUR)) { out[0] = cx * a - cy * t; out[1] = cy * a + cx * t; return out; }
  }
  return out;
}

// ---- Terrasses du jardin (Paul, 25 déc.) : la caméra, 6 m derrière le joueur, entrait dans la terrasse ; tout ce qui était devant lui
// était alors effacé, et le mur disparaissait puis revenait à chaque pas. Elle se rapproche maintenant du joueur jusqu'à être du bon côté.
export interface Mur extends Boite { tag: string; z: number; kind?: string }
export const BRAS = { marge: 0.5, min: 0.25, pas: 0.12, cote: 0.8, pousse: 0.55 };
/** Solides hauts et longs contre lesquels la caméra se rapproche. */
export const TAGS_MUR = new Set(['zone-terrasse', 'zone-kiosque', 'foire-mur']);
const dansMur = (b: Boite, x: number, y: number, m: number): boolean => {
  const dx = x - b.x, dy = y - b.y, ca = b.ca ?? 1, sa = b.sa ?? 0;
  return Math.abs(dx * ca + dy * sa) <= b.hw + m && Math.abs(dy * ca - dx * sa) <= b.hh + m;
};
const pres: Boite[] = [];
let nPres = 0;
const dansPres = (x: number, y: number, m: number): boolean => { for (let i = 0; i < nPres; i++) if (dansMur(pres[i], x, y, m)) return true; return false; };
/** Le point (x, y) est-il dans un de ces murs ? */
export function dansUnMur(murs: readonly Mur[], x: number, y: number, m = 0): boolean {
  for (let i = 0; i < murs.length; i++) if (TAGS_MUR.has(murs[i].tag) && dansMur(murs[i], x, y, m)) return true;
  return false;
}
/** Longueur du bras de la caméra (≤ d, ≥ BRAS.min) : du joueur (x, y) vers l'arrière (−cx, −cy), jusqu'au premier mur ou au bord de l'aire.
 *  `out` : écart de côté pour que le plan proche ne morde pas le mur longé. `dehors(x, y, m)` : hors de l'aire de jeu, à m du bord près. */
export function brasCamera(murs: readonly Mur[], dehors: (x: number, y: number, m: number) => boolean, x: number, y: number, cx: number, cy: number, d: number, haut: number, out: [number, number]): number {
  out[0] = out[1] = 0; nPres = 0;
  for (let i = 0; i < murs.length; i++) { const b = murs[i], r = b.hw + b.hh + d + 1; if (TAGS_MUR.has(b.tag) && b.z > haut - 0.6 && Math.abs(b.x - x) < r && Math.abs(b.y - y) < r) pres[nPres++] = b; }
  // le joueur touche peut-être le mur : la marge ne dépasse jamais le jeu qu'il a lui-même
  let m = BRAS.marge; while (m > 0.05 && (dansPres(x, y, m) || dehors(x, y, m))) m -= 0.05;
  let l = d; for (let s = BRAS.pas; s <= d; s += BRAS.pas) if (dansPres(x - cx * s, y - cy * s, m) || dehors(x - cx * s, y - cy * s, m)) { l = Math.max(BRAS.min, s - BRAS.pas); break; }
  const qx = x - cx * l, qy = y - cy * l, bute = (t: number) => dansPres(qx - cy * t, qy + cx * t, 0) || dehors(qx - cy * t, qy + cx * t, 0);
  for (let t = 0; t <= BRAS.pousse; t += 0.05) { const g = bute(t + BRAS.cote), r = bute(t - BRAS.cote); if (!g && !r) { out[0] = -cy * t; out[1] = cx * t; break; }
    if (t > 0 && !bute(-t + BRAS.cote) && !bute(-t - BRAS.cote)) { out[0] = cy * t; out[1] = -cx * t; break; } }
  return l;
}
