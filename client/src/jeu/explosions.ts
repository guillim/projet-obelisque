// Explosion quand une voiture en heurte une autre (règles : shared/explosion.ts, rendu : ../explosion.ts).
// Indices de voiture : ceux de la flotte, les mêmes sur tous les téléphones (partagées, puis automatiques, puis garées).
import { ai, AI_N, boomFx, cars, carSrc, fleet, fleetModels, meBody, parked, PED_N, peds, pedSt, shown, TOUCH_MS, walker } from './monde';
import { aloft } from '@shared/balloon';
import { abime, BOOM_CAR_V, BOOM_HOLD, BOOM_V, blastAt, boomPair, type Degats, estHS, HOP_S, HS_S, hopAt, IMPACTS_HS, SOOT_FADE, SOOT_S, sootAt, suitDegats } from '@shared/explosion';
import { CAR_OFF, CAR_R, type CarState, makeCar } from '@shared/car';
import { CAR_SLOTS } from '@shared/proto';
import { replaceDelay, retireAi } from '@shared/traffic';
import { PARKED_OFF, PARKED_R } from '@shared/world';
import { boom as sonBoom } from '../audio';
import { net, sendBoom } from '../net';
import { K_ME } from './coups';
import { knockKey } from './plaquage';
import { driving, mode, poserACote } from './voiture';
import { simulated } from './reseau';
import { nowMs, setShake, shake } from './etat';

const until = new Map<number, number>();                      // fin du délai de chaque voiture (s)
const touchees = new Map<number, { t0: number; fume: number; sens: number }>();   // voitures qui sautent, noircies : instant (ms), prochaine bouffée, côté du roulis
const pos = (i: number): { x: number; y: number; h: number } | undefined => i < cars.length ? cars[i]?.s : i < cars.length + AI_N ? ai[i - cars.length]?.st : parked[i - cars.length - AI_N];

/** Choc entre les voitures a et b à la vitesse de rapprochement v (m/s) : explosion au-delà de BOOM_V, annoncée aux autres joueurs. */
export function crash(a: number, b: number, v: number): void {
  if (v < BOOM_V || !boomPair(until, a, b, nowMs / 1000)) return;
  const p = pos(a)!, q = pos(b)!, x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
  sendBoom(a, b, x, y, v); explode(a, b, x, y);
  if (!net.online) for (const i of [a, b]) abime(degats, i, v, nowMs / 1000);   // en ligne, le serveur compte (net.onDegats)
}
net.onBoom = (a, b, x, y) => { if (pos(a) && pos(b) && boomPair(until, a, b, nowMs / 1000)) explode(a, b, x, y); };

// Dégâts et épaves : trois chocs, ou un seul à très haute vitesse. Hors ligne je compte moi-même ; en ligne, le serveur fait foi.
const degats: Degats = new Map();
const fumeHS = new Map<number, number>();                     // prochaine bouffée d'une voiture très abîmée (ms)
const feux = new Map<number, { t: number; n: number }>();     // voitures qui brûlent : prochaine flamme (ms), rang de la flamme
export const horsService = (i: number) => estHS(degats, i);
export const prendDegats = (de: number, vers: number) => suitDegats(degats, de, vers);
function neuve(i: number): void {
  if (estHS(degats, i)) { const p = pos(i); if (p) for (let n = 0; n < 6; n++) boomFx.smoke(p.x, p.y, nowMs); }
  degats.delete(i); fumeHS.delete(i); feux.delete(i); touchees.delete(i); fleet.boum(i, 0, 0, 0);
}
net.onDegats = (l, tout) => {
  if (tout) for (const i of [...degats.keys()]) neuve(i);
  for (const [i, n] of l) if (n > 0) degats.set(i, { n, fin: n >= IMPACTS_HS ? nowMs / 1000 + HS_S : Infinity }); else neuve(i);
};
/** À chaque pas : le conducteur d'une épave est éjecté (il tombe, puis se relève) ; hors ligne, l'épave est remplacée après son délai. */
export function stepEpaves(): void {
  if (mode === 'car' && horsService(driving)) {
    const i = driving, c = cars[i], [dx, dy] = poserACote(c.s), d = Math.hypot(dx, dy) || 1;
    c.touched = nowMs + TOUCH_MS; knockKey(K_ME, dx / d * 5, dy / d * 5);
  }
  for (const [i, e] of degats) {
    if (!estHS(degats, i)) continue;
    const k = i - cars.length, a = ai[k];
    if (a && a.gone === 0) a.hold = Math.max(a.hold, 1);
    if (net.online || nowMs / 1000 < e.fin) continue;
    if (k < 0) {
      const [x, y, h] = CAR_SLOTS[i], c = cars[i];
      if (cars.some((o, j) => j !== i && Math.hypot(o.s.x - x, o.s.y - y) < 5) || (mode === 'foot' && Math.hypot(walker.x - x, walker.y - y) < 4)) continue;   // sa place est occupée : plus tard
      neuve(i); Object.assign(c.s, makeCar(x, y, h)); c.px = x; c.py = y; c.ph = h; c.roll = c.pitch = c.yawRate = c.accel = 0; c.touched = 0; carSrc[i] = -1;
    } else { neuve(i); if (a && a.gone === 0) retireAi(ai, k, replaceDelay(k, a.gen)); }
  }
}

function explode(a: number, b: number, x: number, y: number): void {
  const me = mode === 'car' ? cars[driving].s : walker, d = Math.hypot(x - me.x, y - me.y);
  boomFx.boom(x, y, nowMs); sonBoom(1 / (1 + (d / 25) ** 2)); setShake(Math.max(shake, 1 - d / 40));
  for (const i of [a, b]) {
    touchees.set(i, { t0: nowMs, fume: nowMs + 500, sens: i === a ? 1 : -1 });
    const k = i - cars.length;
    if (k >= 0) { if (k < AI_N && ai[k].gone === 0) { ai[k].v = 0; ai[k].hold = Math.max(ai[k].hold, BOOM_HOLD); } continue; }   // garée : fixe
    if (!simulated(i)) continue;                              // conduite ou poussée par un autre : c'est son téléphone qui l'écarte
    const s = cars[i].s, dx = s.x - x, dy = s.y - y, n = Math.hypot(dx, dy) || 1;
    s.vx += dx / n * BOOM_CAR_V; s.vy += dy / n * BOOM_CAR_V;
    if (net.online && i !== driving) cars[i].touched = nowMs + TOUCH_MS;
  }
  // Souffle : même règle pour tous à pied (moi, promeneurs ; un autre joueur se l'applique sur son téléphone)
  if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { const v = blastAt(x, y, walker.x, walker.y); if (v) knockKey(K_ME, v[0], v[1]); }
  for (let i = 0; i < PED_N; i++) {
    if (!shown(i) || peds[i].down > 0 || aloft(peds[i].fly)) continue;
    const v = blastAt(x, y, pedSt[i].x, pedSt[i].y); if (v) knockKey(i, v[0], v[1]);
  }
}

/** Voiture garée que s vient de heurter (contact de leurs cercles) : son indice de flotte, -1 si aucune. */
export function parkedHit(s: CarState): number {
  const r = CAR_R + PARKED_R + 0.1;
  for (let i = 0; i < parked.length; i++) {
    const p = parked[i]; if (Math.abs(p.x - s.x) > 6 || Math.abs(p.y - s.y) > 6) continue;
    for (const o of [CAR_OFF, -CAR_OFF]) for (const q of [PARKED_OFF, 0, -PARKED_OFF])
      if (Math.hypot(s.x + Math.cos(s.h) * o - p.x - Math.cos(p.h) * q, s.y + Math.sin(s.h) * o - p.y - Math.sin(p.h) * q) < r) return cars.length + AI_N + i;
  }
  return -1;
}

/** Flammes au moteur : sous le capot, ou derrière le pilote pour la monoplace ; une toutes les `pas` ms. */
function bruler(i: number, p: { x: number; y: number; h: number }, pas: number): void {
  let f = feux.get(i); if (!f) feux.set(i, f = { t: 0, n: 0 });
  if (nowMs < f.t) return;
  const d = fleetModels[i] === 2 ? -1.1 : 1.35; f.t = nowMs + pas;
  boomFx.flamme(p.x + Math.cos(p.h) * d, p.y + Math.sin(p.h) * d, nowMs, f.n++ % 4 === 0);
}
/** À chaque image, après fleet.set : saut, suie et fumée des voitures touchées. */
export function renderExplosions(): void {
  for (const [i, e] of touchees) {
    const t = (nowMs - e.t0) / 1000, p = pos(i);
    if (t < 0 || t >= SOOT_S + SOOT_FADE || !p) { fleet.boum(i, 0, 0, horsService(i) ? 2 : 0); touchees.delete(i); continue; }
    fleet.boum(i, hopAt(t), t < HOP_S ? Math.sin(t / HOP_S * Math.PI) * 0.4 * e.sens : 0, horsService(i) ? 2 : sootAt(t));
    if (t < 6 && nowMs >= e.fume) { e.fume = nowMs + 200; boomFx.smoke(p.x, p.y, nowMs, t < 3); }
    if (t > 0.6 && t < 3.5) bruler(i, p, 90);                  // elle flambe un moment
  }
  // Épave : noire, en feu, colonne de fumée jusqu'à son remplacement ; à un choc de l'épave, un filet de fumée prévient
  for (const [i, e] of degats) {
    const hs = e.n >= IMPACTS_HS, p = pos(i); if (!p || e.n < IMPACTS_HS - 1) continue;
    if (hs && !touchees.has(i)) fleet.boum(i, 0, 0, 2);
    if (nowMs >= (fumeHS.get(i) ?? 0)) { fumeHS.set(i, nowMs + (hs ? 170 : 450)); boomFx.smoke(p.x, p.y, nowMs, hs); }
    if (hs) bruler(i, p, 80);
  }
  boomFx.update(nowMs);
}
/** Pour les tests : voitures sautées ou noircies, avec leur âge (s). */
export const boomEtat = () => ({ ...boomFx.stats(nowMs), voitures: [...touchees].map(([i, e]) => ({ i, t: (nowMs - e.t0) / 1000 })), degats: [...degats].map(([i, e]) => [i, e.n]) });
/** Pour les tests : toutes les voitures redeviennent neuves, sur place. */
export const boomRaz = () => { for (const i of [...degats.keys(), ...touchees.keys()]) neuve(i); until.clear(); };
