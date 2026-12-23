// T64d — le cube arc-en-ciel dans le jeu : la musique et la lumière sur l'horloge du concert, le niveau du son selon la place de
// l'auditeur, qui se trouvait là quand le cube apparaît, et la caméra, qui n'entre jamais dans une cellule.
import type * as THREE from 'three';
import { boitesCube, CUBE, CUBE_DEMI, cubePose, horsCube, niveauTechno, sousLAutre } from '@shared/cube';
import { SONO } from '@shared/festival';
import { STAGE } from '@shared/concert';
import { WALKER_R } from '@shared/walker';
import { horlogeCube, quandLeCubeArrive } from '../decor/cube';
import { baisserConcert } from '../audio';
import { majTechno } from '../techno';
import { cars, peds, walker } from './monde';
import { concertClock } from './foule';

const o = { x: 0, y: 0 };
// Promeneurs, voitures partagées et joueur ressortent par la face la plus proche, à l'arrêt, avant que les solides n'arrivent
quandLeCubeArrive(() => {
  for (const p of peds) if (horsCube(p.st.x, p.st.y, WALKER_R + 0.05, o)) { p.st.x = o.x; p.st.y = o.y; p.st.vx = p.st.vy = 0; }
  for (const c of cars) if (horsCube(c.s.x, c.s.y, 2.8, o)) { c.s.x = c.px = o.x; c.s.y = c.py = o.y; c.s.vx = c.s.vy = 0; }
  if (horsCube(walker.x, walker.y, WALKER_R + 0.05, o)) { walker.x = o.x; walker.y = o.y; walker.vx = walker.vy = 0; }
});

/** Une fois par image : (x, y), l'auditeur (à pied ou en voiture). */
export function imageCube(x: number, y: number): void {
  const t = concertClock();
  horlogeCube(t);
  const kt = cubePose() ? niveauTechno(Math.hypot(x - CUBE.x, y - CUBE.y), Math.hypot(x - SONO.x, y - SONO.y)) : 0;
  const d = Math.max(0, 1 - Math.hypot(x - STAGE.x, y - STAGE.y) / 60), kc = d * Math.sqrt(d);
  baisserConcert(kt > 0 ? sousLAutre(kc, kt) : 1);
  majTechno(kc > 0 ? kt * sousLAutre(kt, kc) : kt, t);
}

// --- Caméra : tirée vers le joueur dès que le cube couperait la vue, relâchée doucement ---
const BOITES = boitesCube(), MARGE = 0.3;
let recul = 1;
function entree(lo: number, hi: number, p: number, d: number, t: { a: number; b: number }): boolean {
  if (Math.abs(d) < 1e-9) return p > lo && p < hi;
  let a = (lo - p) / d, b = (hi - p) / d; if (a > b) { const s = a; a = b; b = s; }
  if (a > t.a) t.a = a; if (b < t.b) t.b = b;
  return t.a < t.b;
}
const seg = { a: 0, b: 1 };
/** `pos` : la caméra voulue (repère de la scène) ; (x, y, tete) : la tête du joueur (repère du jeu, hauteur en m).
 *  Rend la plongée (0 = vue libre, 1 = dos à une face) : la visée descend d'autant, sinon le joueur sort du cadre par le bas. */
export function cameraCube(pos: THREE.Vector3, x: number, y: number, tete: number, dt: number): number {
  if (!cubePose() || Math.abs(x - CUBE.x) > CUBE_DEMI + 16 || Math.abs(y - CUBE.y) > CUBE_DEMI + 16) { recul = 1; return 0; }
  const dx = pos.x - x, dy = -pos.z - y, dz = pos.y - tete;
  let k = 1;
  for (let i = 0; i < BOITES.length; i++) {
    const b = BOITES[i]; seg.a = 0; seg.b = 1;
    if (entree(b.x - b.hw - MARGE, b.x + b.hw + MARGE, x, dx, seg) && entree(b.y - b.hh - MARGE, b.y + b.hh + MARGE, y, dy, seg) && entree(-2, b.z + MARGE, tete, dz, seg) && seg.a > 0 && seg.a < k) k = seg.a;
  }
  recul = k < recul ? k : Math.min(k, recul + 1.5 * dt);
  if (recul >= 1) return 0;
  // tout contre une face, la caméra monte au-dessus de la tête plutôt que d'y entrer et regarde vers le bas (monter à la verticale d'un point hors des boîtes n'entre dans aucune)
  pos.set(x + dx * recul, tete + dz * recul + (1 - recul) * 2.4, -(y + dy * recul));
  return 1 - recul;
}
