// Explosion quand une voiture en heurte une autre (règles : shared/explosion.ts, rendu : ../explosion.ts).
// Indices de voiture : ceux de la flotte, les mêmes sur tous les téléphones (partagées, puis automatiques, puis garées).
import { ai, AI_N, boomFx, cars, fleet, meBody, parked, PED_N, peds, pedSt, shown, TOUCH_MS, walker } from './monde';
import { aloft } from '@shared/balloon';
import { BOOM_CAR_V, BOOM_HOLD, BOOM_V, blastAt, boomPair, HOP_S, hopAt, SOOT_FADE, SOOT_S, sootAt } from '@shared/explosion';
import { CAR_OFF, CAR_R, type CarState } from '@shared/car';
import { PARKED_OFF, PARKED_R } from '@shared/world';
import { boom as sonBoom } from '../audio';
import { net, sendBoom } from '../net';
import { K_ME } from './coups';
import { knockKey } from './plaquage';
import { driving, mode } from './voiture';
import { simulated } from './pnj';
import { setShake, shake } from './rendu';
import { nowMs } from './boucle';

const until = new Map<number, number>();                      // fin du délai de chaque voiture (s)
const touchees = new Map<number, { t0: number; fume: number; sens: number }>();   // voitures qui sautent, noircies : instant (ms), prochaine bouffée, côté du roulis
const pos = (i: number): { x: number; y: number } | undefined => i < cars.length ? cars[i]?.s : i < cars.length + AI_N ? ai[i - cars.length]?.st : parked[i - cars.length - AI_N];

/** Choc entre les voitures a et b à la vitesse de rapprochement v (m/s) : explosion au-delà de BOOM_V, annoncée aux autres joueurs. */
export function crash(a: number, b: number, v: number): void {
  if (v < BOOM_V || !boomPair(until, a, b, nowMs / 1000)) return;
  const p = pos(a)!, q = pos(b)!, x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
  sendBoom(a, b, x, y); explode(a, b, x, y);
}
net.onBoom = (a, b, x, y) => { if (pos(a) && pos(b) && boomPair(until, a, b, nowMs / 1000)) explode(a, b, x, y); };

function explode(a: number, b: number, x: number, y: number): void {
  const me = mode === 'car' ? cars[driving].s : walker, d = Math.hypot(x - me.x, y - me.y);
  boomFx.boom(x, y, nowMs); sonBoom(1 / (1 + (d / 25) ** 2)); setShake(Math.max(shake, 1 - d / 40));
  for (const i of [a, b]) {
    touchees.set(i, { t0: nowMs, fume: nowMs + 500, sens: i === a ? 1 : -1 });
    const k = i - cars.length;
    if (k >= 0) { if (k < AI_N && ai[k].gone === 0) { ai[k].v = 0; ai[k].hold = BOOM_HOLD; } continue; }   // garée : fixe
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

/** À chaque image, après fleet.set : saut, suie et fumée des voitures touchées. */
export function renderExplosions(): void {
  for (const [i, e] of touchees) {
    const t = (nowMs - e.t0) / 1000, p = pos(i);
    if (t < 0 || t >= SOOT_S + SOOT_FADE || !p) { fleet.boum(i, 0, 0, 0); touchees.delete(i); continue; }
    fleet.boum(i, hopAt(t), t < HOP_S ? Math.sin(t / HOP_S * Math.PI) * 0.4 * e.sens : 0, sootAt(t));
    if (t < 5 && nowMs >= e.fume) { e.fume = nowMs + 260; boomFx.smoke(p.x, p.y, nowMs); }
  }
  boomFx.update(nowMs);
}
/** Pour les tests : voitures sautées ou noircies, avec leur âge (s). */
export const boomEtat = () => ({ ...boomFx.stats(nowMs), voitures: [...touchees].map(([i, e]) => ({ i, t: (nowMs - e.t0) / 1000 })) });
