// Contourner ce qui est mince et haut (Paul, 25 déc. : « un bug avec les lampadaires dans le parc ») : à pied, courir droit sur un
// réverbère ou un tronc collait le corps dessus, stick à fond, sans plus avancer. La direction voulue passe maintenant juste à côté,
// du côté où l'obstacle dépasse le moins. Un mur, un banc, ce qui s'escalade : rien ne change. Déterministe, sans rendu.
import * as det from './maths';
import { fixesPres, WALKER_R } from './walker';
import { STATICS, type StaticShape } from './world';

/** demi : demi-largeur au plus de ce qu'on contourne (m) ; haut : hauteur au moins (plus bas, on l'enjambe ou on l'escalade) ;
 *  marge : passage laissé (m) ; avant : distance où l'on commence à s'écarter (m), et ce qu'y ajoute chaque m/s. */
export const CONTOURNE = { demi: 0.5, haut: 1.6, marge: 0.06, avant: 0.9, parV: 0.22 };
/** Poteaux de la place : leurs solides n'ont pas de hauteur (ceux des zones, si). */
const POTEAUX = new Set(['edgelamp', 'mat', 'buspole', 'camera', 'panneau']);
const haut = (s: StaticShape): boolean => { const z = (s as { z?: number }).z; return z === undefined ? POTEAUX.has(s.tag) : z >= CONTOURNE.haut; };
const demi = (s: StaticShape): number => (s.kind === 'circle' ? s.r : Math.max(s.hw, s.hh));

/** Direction voulue (mx, my) d'un corps en (x, y) à la vitesse v, déviée dans `out` devant un obstacle mince. Vrai : elle l'est. */
export function contourner(x: number, y: number, mx: number, my: number, v: number, out: { x: number; y: number }): boolean {
  out.x = mx; out.y = my;
  const m = det.hypot(mx, my); if (m < 0.1) return false;
  const ux = mx / m, uy = my / m, l = fixesPres(x, y), n = l ? l.length : STATICS.length, loin = CONTOURNE.avant + CONTOURNE.parV * v;
  let pres = Infinity, angle = 0;
  for (let i = 0; i < n; i++) {
    const s = STATICS[l ? l[i] : i], dx = s.x - x, dy = s.y - y;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) continue;
    const q = demi(s); if (q > CONTOURNE.demi || !haut(s)) continue;
    const al = dx * ux + dy * uy, lat = dy * ux - dx * uy, R = q * (s.kind === 'box' ? 1.42 : 1) + WALKER_R + CONTOURNE.marge;
    if (al <= 0 || al > loin + R || al >= pres || Math.abs(lat) >= R) continue;
    const d = det.hypot(al, lat), T = Math.min(d, R);
    // de la tangente au rond qu'il occupe, moins ce dont on passe déjà à côté
    pres = al; angle = (det.atan2(T, Math.sqrt(Math.max(0, d * d - T * T))) - det.atan2(Math.abs(lat), al)) * (lat > 0 ? -1 : 1);
  }
  if (angle === 0) return false;
  const c = det.cos(angle), k = det.sin(angle);
  out.x = mx * c - my * k; out.y = mx * k + my * c;
  return true;
}
