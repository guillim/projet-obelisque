// Contacts voiture-voiture et voiture-personne au sol (T98). Rien ne se traverse, personne n'est blessé : mêmes règles pour tous les corps.
import * as det from './maths';
import { collideCars, ecartV, makeCar, rayonV, type CarConfig, type CarState } from './car';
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

// Corps allongé : trois cercles le long de son axe (tête vers −cap, pieds vers +cap, comme pointAuSol), rassemblés en un point tant qu'il est debout.
const AXE = [-0.55, 0.05, 0.65];
export const CORPS_R = 0.27;
/** Écart corrigé par pas (m), en plus de ce dont la voiture s'est approchée : jamais de saut. */
const PAS = 0.08;

const n = { x: 0, y: 0 };
/** Enfoncement (m) du corps dans la voiture, prise comme une capsule autour de son axe ; `n` reçoit la direction qui l'en sort, la même tant que
 *  le corps s'éloigne (elle part de l'axe de la voiture vers le milieu du corps, pas du cercle le plus enfoncé, qui change d'un pas à l'autre). */
function enfoncement(s: CarState, p: Ped): number {
  const R = rayonV(s) + CORPS_R, O = ecartV(s), ch = det.cos(s.h), sh = det.sin(s.h), k = det.sin(p.tilt), bc = det.cos(p.st.h) * k, bs = det.sin(p.st.h) * k;
  let pen = 0;
  for (const a of AXE) {
    const rx = p.st.x + bc * a - s.x, ry = p.st.y + bs * a - s.y, t = Math.max(-O, Math.min(O, rx * ch + ry * sh));
    pen = Math.max(pen, R - det.hypot(rx - ch * t, ry - sh * t));
  }
  const rx = p.st.x - s.x, ry = p.st.y - s.y, t = Math.max(-O, Math.min(O, rx * ch + ry * sh)), dx = rx - ch * t, dy = ry - sh * t, d = det.hypot(dx, dy);
  if (d > 1e-4) { n.x = dx / d; n.y = dy / d; } else { n.x = -sh; n.y = ch; }
  return pen;
}

interface Appui { i: number; pen: number; nx: number; ny: number; v: number }
const appuis: Appui[] = [];

/** Toutes les voitures qui touchent une personne au sol, ou qui se relève après avoir été touchée au sol.
 *  Au sol : le corps est écarté et glisse, la voiture perd un peu d'élan. Retenu par le décor, ou pris entre deux voitures, ou pendant qu'il se
 *  relève : ce sont les voitures qui s'arrêtent contre lui. Une fois touché, son temps au sol court même s'il glisse (stepKnocked) : il se relève.
 *  `touche(i, v, arret)` est appelé pour chaque voiture au contact, v : vitesse d'approche (m/s). */
export function voituresSurCorps(p: Ped, autos: readonly CarState[], props: Prop[] | undefined, dt: number, touche: (i: number, v: number, arret: boolean) => void): void {
  const releve = p.down <= 0;
  if ((releve && !(p.roue && p.tilt > 0)) || p.z >= 0.5 || p.duo !== 0) return;
  const b = p.st;
  let nb = 0, fort = 0;
  for (let i = 0; i < autos.length; i++) {
    const s = autos[i]; if (Math.abs(b.x - s.x) > 4 || Math.abs(b.y - s.y) > 4) continue;
    const pen = enfoncement(s, p); if (pen <= 0.005) continue;
    const a = appuis[nb] ?? (appuis[nb] = { i: 0, pen: 0, nx: 0, ny: 0, v: 0 });
    a.i = i; a.pen = pen; a.nx = n.x; a.ny = n.y; a.v = Math.max(0, s.vx * n.x + s.vy * n.y);
    if (pen > appuis[fort].pen) fort = nb;
    nb++;
  }
  if (!nb) return;
  p.roue = true;
  const f = appuis[fort];
  let arret = releve;
  for (let k = 0; k < nb; k++) if (appuis[k].nx * f.nx + appuis[k].ny * f.ny < 0) arret = true;
  if (!arret) {
    const pas = Math.min(f.pen, f.v * dt + PAS), x0 = b.x, y0 = b.y, s = autos[f.i];
    b.x += f.nx * pas; b.y += f.ny * pas;
    collideStatics(b); if (props) pushFromProps(props, b, 0.36);
    b.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, b.x)); b.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, b.y));
    const v = det.hypot(s.vx, s.vy);
    if ((b.x - x0) * f.nx + (b.y - y0) * f.ny < pas * 0.5) arret = true;
    else if (v > 0.5) {
      // emporté à la vitesse du contact, et poussé vers le côté où il est déjà, pour sortir de la route de la voiture
      const lx = -det.sin(s.h), ly = det.cos(s.h), cote = (b.x - s.x) * lx + (b.y - s.y) * ly < 0 ? -1 : 1, lat = Math.min(4, v * 0.4);
      const manque = Math.max(0, f.v - (b.vx * f.nx + b.vy * f.ny));
      b.vx += f.nx * manque; b.vy += f.ny * manque;
      const large = Math.max(0, lat - (b.vx * lx + b.vy * ly) * cote);
      b.vx += lx * cote * large; b.vy += ly * cote * large;
      if (v > 1) { s.vx *= 0.98; s.vy *= 0.98; }
    }
  }
  if (arret) {
    b.vx = b.vy = 0;
    for (let k = 0; k < nb; k++) {
      const a = appuis[k], s = autos[a.i], pas = Math.min(a.pen, a.v * dt + PAS), vn = s.vx * a.nx + s.vy * a.ny;
      s.x -= a.nx * pas; s.y -= a.ny * pas;
      if (vn > 0) { s.vx -= a.nx * vn; s.vy -= a.ny * vn; }
    }
  }
  for (let k = 0; k < nb; k++) touche(appuis[k].i, appuis[k].v, arret);
}
