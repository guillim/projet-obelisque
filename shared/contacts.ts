// Contacts voiture-voiture et voiture-personne au sol (T98). Rien ne se traverse, personne n'est blessé : mêmes règles pour tous les corps.
import * as det from './maths';
import { carVsCircle, collideCars, ecartV, makeCar, rayonV, type CarConfig, type CarState } from './car';
import { collideStatics } from './walker';
import { pushFromProps, WORLD, type Prop } from './world';
import type { Ped } from './peds';

const copie = makeCar(0, 0, 0);
/** Voiture `s` contre une voiture qui ne dévie pas (circulation) : `s` prend toute la séparation. Renvoie le choc (m/s), 0 sans approche. */
export function heurteAuto(s: CarState, auto: CarState, c: CarConfig): number {
  if (Math.abs(auto.x - s.x) > 6 || Math.abs(auto.y - s.y) > 6) return 0;
  Object.assign(copie, auto); copie.hit = 0;
  collideCars(s, copie, c);
  s.x -= copie.x - auto.x; s.y -= copie.y - auto.y;
  return copie.hit;
}

// Corps allongé : trois cercles le long de son axe (tête vers −cap, pieds vers +cap, comme pointAuSol).
const AXE = [-0.55, 0.05, 0.65];
export const CORPS_R = 0.27;
/** Au sol pour une voiture : couché (pas en train de tomber de haut ni de se relever), hors d'une prise à deux. */
export const allonge = (p: Ped) => p.down > 0 && p.tilt > 1 && p.z < 0.5 && p.duo === 0;

const n = { x: 0, y: 0 };
/** Plus forte pénétration (m) du corps dans la voiture ; `n` reçoit la direction qui l'en sort. 0 sans contact. */
export function penetration(s: CarState, p: Ped): number {
  const R = rayonV(s) + CORPS_R, O = ecartV(s), ch = det.cos(s.h), sh = det.sin(s.h), bc = det.cos(p.st.h), bs = det.sin(p.st.h);
  let pen = 0;
  for (const a of AXE) for (let k = 0; k < 3; k++) {
    const o = k === 0 ? O : k === 1 ? -O : 0, dx = p.st.x + bc * a - s.x - ch * o, dy = p.st.y + bs * a - s.y - sh * o, d = det.hypot(dx, dy);
    if (R - d <= pen) continue;
    pen = R - d;
    if (d > 1e-4) { n.x = dx / d; n.y = dy / d; } else { n.x = -sh; n.y = ch; }
  }
  return pen;
}

/** Une voiture touche une personne allongée : le corps est écarté de sa route et glisse, la voiture perd un peu d'élan. Si le décor retient le
 *  corps, c'est la voiture qui s'arrête contre lui. Le temps au sol ne repart pas : la personne se relève comme d'habitude.
 *  Renvoie la vitesse d'approche (m/s), -1 sans contact. */
export function voitureSurCorps(s: CarState, p: Ped, c: CarConfig, props: Prop[] | undefined, dt: number): number {
  if (!allonge(p) || Math.abs(p.st.x - s.x) > 4 || Math.abs(p.st.y - s.y) > 4) return -1;
  const pen = penetration(s, p); if (pen <= 0.005) return -1;
  const b = p.st, nx = n.x, ny = n.y, v = det.hypot(s.vx, s.vy), vn = Math.max(0, s.vx * nx + s.vy * ny);
  // l'écart se fait en quelques pas, jamais d'un saut
  const pas = Math.min(pen, 0.05 + v * dt * 1.5), x0 = b.x, y0 = b.y;
  b.x += nx * pas; b.y += ny * pas;
  collideStatics(b); if (props) pushFromProps(props, b, 0.36);
  b.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, b.x)); b.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, b.y));
  if ((b.x - x0) * nx + (b.y - y0) * ny < pas * 0.5) {
    // coincé contre le décor : la voiture bute contre le corps
    const bc = det.cos(b.h), bs = det.sin(b.h);
    for (const a of AXE) carVsCircle(s, c, b.x + bc * a, b.y + bs * a, CORPS_R, true);
    b.vx = b.vy = 0;
  } else if (v > 0.5) {
    // emporté à la vitesse du contact, et poussé vers le côté où il est déjà, pour sortir de la route de la voiture
    const lx = -det.sin(s.h), ly = det.cos(s.h), cote = (b.x - s.x) * lx + (b.y - s.y) * ly < 0 ? -1 : 1, lat = Math.min(4, v * 0.4);
    const manque = Math.max(0, vn - (b.vx * nx + b.vy * ny));
    b.vx += nx * manque; b.vy += ny * manque;
    const large = Math.max(0, lat - (b.vx * lx + b.vy * ly) * cote);
    b.vx += lx * cote * large; b.vy += ly * cote * large;
    if (v > 1) { s.vx *= 0.98; s.vy *= 0.98; }
  }
  return vn;
}
