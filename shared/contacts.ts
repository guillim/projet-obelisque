// Contacts voiture-voiture et voiture-personne au sol (T98). Rien ne se traverse, personne n'est blessé : mêmes règles pour tous les corps.
import * as det from './maths';
import { collideCars, DEFAULT_CAR, ecartV, makeCar, rayonV, type CarConfig, type CarState } from './car';
import { collideStatics } from './walker';
import { pushFromProps, WORLD, type Prop } from './world';
import type { Ped } from './peds';
import { AXE, CORPS_R, enfonce } from './gisant';

const copie = makeCar(0, 0, 0);
/** Voiture `s` contre une voiture qui ne dévie pas (circulation) : `s` prend toute la séparation. Renvoie le choc (m/s), 0 sans approche. */
export function heurteAuto(s: CarState, auto: CarState, c: CarConfig): number {
  if (Math.abs(auto.x - s.x) > 6 || Math.abs(auto.y - s.y) > 6) return 0;
  Object.assign(copie, auto); copie.hit = 0;
  collideCars(s, copie, c);
  s.x -= copie.x - auto.x; s.y -= copie.y - auto.y;
  return copie.hit;
}

// Corps allongé : ses trois cercles (gisant.ts : tête vers −cap, pieds vers +cap, comme pointAuSol ; tombé en avant, T130 : l'inverse), rassemblés en un point tant qu'il est debout.
export { CORPS_R };
/** Écart corrigé par pas (m), en plus de ce dont la voiture s'est approchée : jamais de saut. */
const PAS = 0.08;

const n = { x: 0, y: 0 };
/** Enfoncement (m) du corps dans la voiture, prise comme une capsule autour de son axe ; `n` reçoit la direction qui l'en sort, la même tant que
 *  le corps s'éloigne (elle part de l'axe de la voiture vers le milieu du corps, pas du cercle le plus enfoncé, qui change d'un pas à l'autre). */
function enfoncement(s: CarState, p: Ped): number {
  const R = rayonV(s) + CORPS_R, O = ecartV(s), ch = det.cos(s.h), sh = det.sin(s.h), k = det.sin(p.tilt) * (p.av ? -1 : 1), bc = det.cos(p.st.h) * k, bs = det.sin(p.st.h) * k;
  let pen = 0;
  for (const a of AXE) {
    const rx = p.st.x + bc * a - s.x, ry = p.st.y + bs * a - s.y, t = Math.max(-O, Math.min(O, rx * ch + ry * sh));
    pen = Math.max(pen, R - det.hypot(rx - ch * t, ry - sh * t));
  }
  const rx = p.st.x - s.x, ry = p.st.y - s.y, t = Math.max(-O, Math.min(O, rx * ch + ry * sh)), dx = rx - ch * t, dy = ry - sh * t, d = det.hypot(dx, dy);
  if (d > 1e-4) { n.x = dx / d; n.y = dy / d; } else { n.x = -sh; n.y = ch; }
  return pen;
}

/** Au-delà (m/s), une voiture qui arrive fauche une personne debout ou qui se relève (jeu/pas.ts). */
export const FAUCHE_V = 1.6;
/** Une voiture qui a touché un corps il y a moins de MEMOIRE s le pousse : elle ne le fauche pas, elle freine contre lui. Plus qu'il n'en faut à
 *  une voiture arrêtée contre un corps qui se ramasse pour revenir à son contact et dépasser FAUCHE_V (0,8 s au plus). */
const MEMOIRE = 1;
const pousseurs = new WeakMap<Ped, Map<CarState, number>>();
/** La voiture `s` poussait-elle déjà la personne `p` (et n'arrive donc pas de loin) ? */
export const pousse = (p: Ped, s: CarState): boolean => pousseurs.get(p)?.has(s) ?? false;
function note(p: Ped, s: CarState): void { let m = pousseurs.get(p); if (!m) pousseurs.set(p, m = new Map()); m.set(s, MEMOIRE); }
function oublie(p: Ped, dt: number): boolean {
  const m = pousseurs.get(p); if (!m) return false;
  for (const [s, t] of m) { if (t <= dt) m.delete(s); else m.set(s, t - dt); }
  if (!m.size) pousseurs.delete(p);
  return m.size > 0;
}
/** La voiture perd au plus `dv` m/s de sa vitesse vers (nx, ny) ; la marche arrière, qui s'en éloigne, reste libre. */
function freine(s: CarState, nx: number, ny: number, dv: number): void {
  const vn = s.vx * nx + s.vy * ny; if (vn <= 0) return;
  const d = Math.min(vn, dv);
  s.vx -= nx * d; s.vy -= ny * d;
}

interface Appui { i: number; pen: number; nx: number; ny: number; v: number }
const appuis: Appui[] = [];
/** Sens (±1) de la sortie d'un corps par le bout de la voiture, gardé tant qu'elle le touche : pas d'aller-retour. */
const sens = new WeakMap<Ped, number>();

/** Déplace le corps de `pas` m vers (dx, dy) ; refuse (et ne bouge rien) si le décor ou le mobilier l'en empêchent. */
function glisse(p: Ped, dx: number, dy: number, pas: number, props: Prop[] | undefined): boolean {
  const b = p.st, x0 = b.x, y0 = b.y, e0 = enfonce(p, props);
  b.x += dx * pas; b.y += dy * pas;
  collideStatics(b); if (props) pushFromProps(props, b, 0.36);
  b.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, b.x)); b.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, b.y));
  // ni la racine, ni le reste du corps (B410) : il ne s'enfonce pas plus dans le décor qu'avant
  if ((b.x - x0) * dx + (b.y - y0) * dy >= pas * 0.5 && enfonce(p, props) <= e0 + 0.005) return true;
  b.x = x0; b.y = y0; return false;
}

/** Direction (unitaire) qui sort le dernier corps touché du rond de `rondSurCorps`. */
export const sortie = { x: 0, y: 0 };
/** Un gros corps rond qui ne dévie pas (éléphant de la nuit, shared/playa.ts), de rayon `r` et de vitesse (vx, vy), contre une personne, debout ou
 *  couchée (les trois cercles du corps au sol). Elle est écartée de ce qu'il faut ; au sol, elle glisse aussi de côté, hors de sa route. Vrai au contact. */
export function rondSurCorps(p: Ped, x: number, y: number, r: number, vx: number, vy: number, props: Prop[] | undefined, dt: number): boolean {
  const b = p.st; if (Math.abs(b.x - x) > r + 1.3 || Math.abs(b.y - y) > r + 1.3) return false;
  const k = det.sin(p.tilt) * (p.av ? -1 : 1), bc = det.cos(b.h) * k, bs = det.sin(b.h) * k, R = r + CORPS_R; let pen = 0;
  for (const a of AXE) { const dx = b.x + bc * a - x, dy = b.y + bs * a - y, d = det.hypot(dx, dy); if (R - d > pen && d > 1e-6) { pen = R - d; sortie.x = dx / d; sortie.y = dy / d; } }
  if (pen <= 0) return false;
  glisse(p, sortie.x, sortie.y, pen, props);
  if (p.tilt > 0.3) { const v = det.hypot(vx, vy) || 1, lx = -vy / v, ly = vx / v, cote = (b.x - x) * lx + (b.y - y) * ly < 0 ? -1 : 1; glisse(p, lx * cote, ly * cote, 3.6 * dt, props); }
  return true;
}

/** Toutes les voitures qui touchent une personne au sol, ou qu'elles poussaient.
 *  Au sol : le corps est écarté et glisse, la voiture freine (comme à la pédale, pas d'arrêt net). Retenu par le décor, ou pris entre deux
 *  voitures : les voitures qui avancent s'arrêtent, et le corps sort par le bout s'il le peut. Pendant le relevé et après, une voiture qui le
 *  poussait (`pousse`) freine jusqu'à l'arrêt contre lui, quel que soit l'accélérateur ; une voiture qui arrive plus vite que FAUCHE_V le
 *  fauche comme quelqu'un de debout (rien ici). Une voiture arrêtée n'est jamais déplacée. Une fois touché, le temps au sol court même si le
 *  corps glisse (stepKnocked) : il se relève.
 *  `touche(i, v, arret)` est appelé pour chaque voiture au contact, v : vitesse d'approche (m/s). */
export function voituresSurCorps(p: Ped, autos: readonly CarState[], props: Prop[] | undefined, dt: number, touche: (i: number, v: number, arret: boolean) => void): void {
  const memoire = oublie(p, dt), releve = p.down <= 0, debout = releve && p.tilt <= 0;
  if ((releve && !(p.roue && !debout) && !memoire) || p.z >= 0.5 || p.duo !== 0) return;
  const b = p.st, vb = det.hypot(b.vx, b.vy), frein = DEFAULT_CAR.brake * dt;
  let nb = 0, fort = 0;
  for (let i = 0; i < autos.length; i++) {
    const s = autos[i]; if (Math.abs(b.x - s.x) > 4 || Math.abs(b.y - s.y) > 4) continue;
    const vs = det.hypot(s.vx, s.vy), deja = pousse(p, s);
    if (!deja && (debout || (releve && vs > FAUCHE_V))) continue;
    const pen = enfoncement(s, p);
    // pendant le relevé, le rond debout (walker.ts) garde la voiture à 10 cm du corps : elle le suit encore, elle ne « revient pas de loin »
    if (pen <= 0.005) { if (deja && releve && !debout && pen > -0.15) note(p, s); continue; }
    note(p, s);
    // le corps file devant elle, au moins aussi vite (le vol du choc) : elle ne l'a pas rattrapé, le choc reste celui d'origine
    if (!p.roue && vb > 0.5 && vb >= vs * 0.99 && b.vx * n.x + b.vy * n.y >= -0.01 * vb) continue;
    const a = appuis[nb] ?? (appuis[nb] = { i: 0, pen: 0, nx: 0, ny: 0, v: 0 });
    a.i = i; a.pen = pen; a.nx = n.x; a.ny = n.y; a.v = Math.max(0, s.vx * n.x + s.vy * n.y);
    if (pen > appuis[fort].pen) fort = nb;
    nb++;
  }
  if (!nb) { sens.delete(p); return; }
  if (debout) {
    // relevée : elle s'écarte d'elle-même (marche), la voiture ne fait que freiner
    for (let k = 0; k < nb; k++) { const a = appuis[k]; freine(autos[a.i], a.nx, a.ny, frein); touche(a.i, a.v, true); }
    return;
  }
  p.roue = true;
  const f = appuis[fort], s = autos[f.i], pas = Math.min(f.pen, Math.max(0, f.v - (b.vx * f.nx + b.vy * f.ny)) * dt + PAS), v = det.hypot(s.vx, s.vy);
  let pince = false;
  for (let k = 0; k < nb; k++) if (appuis[k].nx * f.nx + appuis[k].ny * f.ny < 0) pince = true;
  const ecarte = !pince && glisse(p, f.nx, f.ny, pas, props);
  if (!ecarte && (pince || v < 0.5)) {
    // par le bout : dans la longueur de la voiture, ou en travers si c'est déjà dans la longueur qu'on bute
    const ch = det.cos(s.h), sh = det.sin(s.h), long = Math.abs(f.nx * ch + f.ny * sh) < 0.7, ax = long ? ch : -sh, ay = long ? sh : ch;
    let k = sens.get(p) ?? ((b.x - s.x) * ax + (b.y - s.y) * ay < 0 ? -1 : 1);
    if (!glisse(p, ax * k, ay * k, PAS, props) && glisse(p, -ax * k, -ay * k, PAS, props)) k = -k;
    sens.set(p, k);
  }
  if (ecarte && !releve && v > 0.5) {
    // emporté à la vitesse du contact, et poussé vers le côté où il est déjà, pour sortir de la route de la voiture
    const lx = -det.sin(s.h), ly = det.cos(s.h), cote = (b.x - s.x) * lx + (b.y - s.y) * ly < 0 ? -1 : 1, lat = Math.min(4, v * 0.4);
    const manque = Math.max(0, f.v - (b.vx * f.nx + b.vy * f.ny));
    b.vx += f.nx * manque; b.vy += f.ny * manque;
    const large = Math.max(0, lat - (b.vx * lx + b.vy * ly) * cote);
    b.vx += lx * cote * large; b.vy += ly * cote * large;
  }
  if (releve || !ecarte) b.vx = b.vy = 0;
  for (let k = 0; k < nb; k++) {
    const a = appuis[k], c = autos[a.i];
    if (ecarte) freine(c, a.nx, a.ny, frein);
    else {
      // retenu : la voiture reprend le pas qu'elle vient de faire, jamais plus, elle ne recule pas dans le décor ni dans une autre
      const vn = c.vx * a.nx + c.vy * a.ny; if (vn <= 0) continue;
      const recul = Math.min(a.pen, vn * dt);
      c.x -= a.nx * recul; c.y -= a.ny * recul; freine(c, a.nx, a.ny, vn);
    }
  }
  for (let k = 0; k < nb; k++) touche(appuis[k].i, appuis[k].v, releve || !ecarte);
}
