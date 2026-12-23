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

/** Au-delà (m/s), une voiture fauche une personne debout ou qui se relève (jeu/pas.ts) ; en deçà, une personne qui se relève l'arrête. */
export const FAUCHE_V = 1.6;

interface Appui { i: number; pen: number; nx: number; ny: number; v: number }
const appuis: Appui[] = [];
/** Sens (±1) de la sortie d'un corps par le bout de la voiture, gardé tant qu'elle le touche : pas d'aller-retour. */
const sens = new WeakMap<Ped, number>();

/** Déplace le corps de `pas` m vers (dx, dy) ; refuse (et ne bouge rien) si le décor ou le mobilier l'en empêchent. */
function glisse(b: Ped['st'], dx: number, dy: number, pas: number, props: Prop[] | undefined): boolean {
  const x0 = b.x, y0 = b.y;
  b.x += dx * pas; b.y += dy * pas;
  collideStatics(b); if (props) pushFromProps(props, b, 0.36);
  b.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, b.x)); b.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, b.y));
  if ((b.x - x0) * dx + (b.y - y0) * dy >= pas * 0.5) return true;
  b.x = x0; b.y = y0; return false;
}

/** Toutes les voitures qui touchent une personne au sol, ou qui se relève après avoir été touchée au sol.
 *  Au sol : le corps est écarté et glisse, la voiture perd un peu d'élan. Retenu par le décor, ou pris entre deux voitures : les voitures qui
 *  avancent s'arrêtent, et le corps sort par le bout s'il le peut. Pendant le relevé, une voiture lente s'arrête aussi ; plus vite que FAUCHE_V,
 *  elle fauche comme quelqu'un de debout (rien ici). Une voiture arrêtée n'est jamais déplacée. Une fois touché, le temps au sol court même si
 *  le corps glisse (stepKnocked) : il se relève.
 *  `touche(i, v, arret)` est appelé pour chaque voiture au contact, v : vitesse d'approche (m/s). */
export function voituresSurCorps(p: Ped, autos: readonly CarState[], props: Prop[] | undefined, dt: number, touche: (i: number, v: number, arret: boolean) => void): void {
  const releve = p.down <= 0;
  if ((releve && !(p.roue && p.tilt > 0)) || p.z >= 0.5 || p.duo !== 0) return;
  const b = p.st, vb = det.hypot(b.vx, b.vy);
  let nb = 0, fort = 0;
  for (let i = 0; i < autos.length; i++) {
    const s = autos[i]; if (Math.abs(b.x - s.x) > 4 || Math.abs(b.y - s.y) > 4) continue;
    const vs = det.hypot(s.vx, s.vy); if (releve && vs > FAUCHE_V) continue;
    const pen = enfoncement(s, p); if (pen <= 0.005) continue;
    // le corps file devant elle, au moins aussi vite (le vol du choc) : elle ne l'a pas rattrapé, le choc reste celui d'origine
    if (!p.roue && vb > 0.5 && vb >= vs * 0.99 && b.vx * n.x + b.vy * n.y >= -0.01 * vb) continue;
    const a = appuis[nb] ?? (appuis[nb] = { i: 0, pen: 0, nx: 0, ny: 0, v: 0 });
    a.i = i; a.pen = pen; a.nx = n.x; a.ny = n.y; a.v = Math.max(0, s.vx * n.x + s.vy * n.y);
    if (pen > appuis[fort].pen) fort = nb;
    nb++;
  }
  if (!nb) { sens.delete(p); return; }
  p.roue = true;
  const f = appuis[fort], s = autos[f.i], pas = Math.min(f.pen, Math.max(0, f.v - (b.vx * f.nx + b.vy * f.ny)) * dt + PAS), v = det.hypot(s.vx, s.vy);
  let pince = false;
  for (let k = 0; k < nb; k++) if (appuis[k].nx * f.nx + appuis[k].ny * f.ny < 0) pince = true;
  const ecarte = !pince && glisse(b, f.nx, f.ny, pas, props), arret = releve || !ecarte;
  if (!ecarte && (pince || v < 0.5)) {
    // par le bout : dans la longueur de la voiture, ou en travers si c'est déjà dans la longueur qu'on bute
    const ch = det.cos(s.h), sh = det.sin(s.h), long = Math.abs(f.nx * ch + f.ny * sh) < 0.7, ax = long ? ch : -sh, ay = long ? sh : ch;
    let k = sens.get(p) ?? ((b.x - s.x) * ax + (b.y - s.y) * ay < 0 ? -1 : 1);
    if (!glisse(b, ax * k, ay * k, PAS, props) && glisse(b, -ax * k, -ay * k, PAS, props)) k = -k;
    sens.set(p, k);
  }
  if (ecarte && !releve && v > 0.5) {
    // emporté à la vitesse du contact, et poussé vers le côté où il est déjà, pour sortir de la route de la voiture
    const lx = -det.sin(s.h), ly = det.cos(s.h), cote = (b.x - s.x) * lx + (b.y - s.y) * ly < 0 ? -1 : 1, lat = Math.min(4, v * 0.4);
    const manque = Math.max(0, f.v - (b.vx * f.nx + b.vy * f.ny));
    b.vx += f.nx * manque; b.vy += f.ny * manque;
    const large = Math.max(0, lat - (b.vx * lx + b.vy * ly) * cote);
    b.vx += lx * cote * large; b.vy += ly * cote * large;
    if (v > 1) { s.vx *= 0.98; s.vy *= 0.98; }
  }
  if (arret) {
    b.vx = b.vy = 0;
    // une voiture qui avance reprend le pas qu'elle vient de faire, jamais plus : elle ne recule pas dans le décor ni dans une autre
    for (let k = 0; k < nb; k++) {
      const a = appuis[k], c = autos[a.i], vn = c.vx * a.nx + c.vy * a.ny;
      if (vn <= 0) continue;
      const recul = Math.min(a.pen, vn * dt);
      c.x -= a.nx * recul; c.y -= a.ny * recul; c.vx -= a.nx * vn; c.vy -= a.ny * vn;
    }
  }
  for (let k = 0; k < nb; k++) touche(appuis[k].i, appuis[k].v, arret);
}
