// But « regarder » (T51) : aller regarder un monument (obélisque, fontaines, pavillons) à moins de 40 m, ou le concert depuis la zone qui le
// borde, en gardant ses distances, et y rester un moment, face à lui. C'est le dernier but choisi seul : il prend tous les tirages restants.
import * as det from '../maths';
import { STAGE, STAGE_FRONT } from '../concert';
import { collideStatics, makeWalker } from '../walker';
import { PED_ZONES, STATICS, WORLD } from '../world';
import { type But, type Debut, type Pas, P_WALK, rnd } from './etat';
import { drop } from './trottoir';
import { marcheLibre } from './voie';

export const K_LOOK = 2;
/** Lieux regardés : monuments (point de repère et rayon de recul) ; le concert est traité à part. */
export const SIGHTS = STATICS.filter(s => s.tag === 'obelisk' || s.tag === 'fountain' || s.tag === 'pavilion').map(s => ({ x: s.x, y: s.y, r: (s.kind === 'circle' ? s.r : det.hypot(s.hw, s.hh)) + 2.2 }));
/** Le côté du fleuve (T129, B120) : ici le « monument » est la Seine. Des centres à QUAI_D m au-delà de la limite sud, de part et
 *  d'autre du pont : depuis le trottoir sud on s'arrête tourné vers l'eau, ou on s'y prend en photo dos à elle (selfie.ts). On reste
 *  sur le trottoir : le parapet dessiné est 10 m au-delà de la limite jouable, derrière la promenade du quai. */
export const QUAI_D = 12, QUAI = [-88, -66, -44, 44, 66, 88].map(x => ({ x, y: -(WORLD.halfH + QUAI_D), r: QUAI_D + 0.8 }));
const VUES = [SIGHTS, QUAI];

function debut(c: Debut): boolean {
  const { g, peds, i, u } = c, p = peds[i], s = p.st;
  // Regarder : le concert (depuis la zone qui le borde) ou un monument à moins de 40 m, en gardant ses distances
  const z = PED_ZONES[p.zone], pts: { x: number; y: number; fx: number; fy: number; dwell: number }[] = [];
  if (u < 0.7) {
    const x = Math.max(z[0], Math.min(z[1], STAGE.x - 12 + rnd(g) * 24)), y = Math.max(z[2], Math.min(z[3], STAGE_FRONT + 13 + rnd(g) * 2));
    if (det.hypot(x - STAGE.x, y - STAGE_FRONT) < 24) pts.push({ x, y, fx: STAGE.x, fy: STAGE_FRONT, dwell: 20 + rnd(g) * 30 });
  }
  for (const L of VUES) for (const m of L) {
    const dx = s.x - m.x, dy = s.y - m.y, d = det.hypot(dx, dy) || 1; if (d > 40) continue;
    const q = d < m.r + 1 ? m.r + 1.5 : d, a = 0.5 * (rnd(g) - 0.5), ca = det.cos(a), sa = det.sin(a);
    const x = m.x + (dx * ca - dy * sa) / d * Math.max(m.r + 0.8 + rnd(g) * 3, Math.min(q, m.r + 6)), y = m.y + (dx * sa + dy * ca) / d * Math.max(m.r + 0.8, Math.min(q, m.r + 6));
    if (x >= z[0] && x <= z[1] && y >= z[2] && y <= z[3]) pts.push({ x, y, fx: m.x, fy: m.y, dwell: 8 + rnd(g) * 17 });
  }
  if (!pts.length) { g.cd[i] = 5 + rnd(g) * 10; return true; }
  // Un but déclaré « à la place de regarder » (le selfie, T43) : seulement à la place d'un regard possible (sinon il remplacerait
  // l'échec suivi d'un nouveau tirage, qui mène souvent à une traversée)
  if (c.variante(K_LOOK)) return true;
  const e = pts[Math.floor(rnd(g) * pts.length)], w = makeWalker(e.x, e.y, 0); collideStatics(w);
  if (det.hypot(w.x - e.x, w.y - e.y) > 0.02 || !marcheLibre(s.x, s.y, e.x, e.y, c.props, z)) { g.cd[i] = 3; return true; }
  g.kind[i] = K_LOOK; g.ph[i] = P_WALK; g.x[i] = e.x; g.y[i] = e.y; g.fx[i] = e.fx; g.fy[i] = e.fy; g.t[i] = e.dwell; g.stuck[i] = 0;
  return true;
}
/** Regarde : la durée de la pause s'écoule. */
function attente({ g, i, p, dt }: Pas): boolean {
  if ((g.t[i] -= dt) <= 0) { g.looked++; drop(g, i, p, 10 + rnd(g) * 20); return false; }
  return true;
}

export const REGARDER: But = { kind: K_LOOK, quand: () => true, debut, attente };
