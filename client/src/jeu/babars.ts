// Éléphants et feu d'artifice de la nuit, côté jeu (Paul, 23 déc. ; règles : shared/playa.ts, dessin : decor/babars.ts, decor/artifice.ts) :
// la foule s'écarte, qui se trouve devant est bousculé, une voiture est arrêtée et poussée ; le feu ne blesse personne. Sons. Propre à chaque
// téléphone, comme toute la nuit : en ligne, seule ma voiture les heurte, jamais celles que les autres voient de jour.
import { BABAR_E, BABAR_R, BABAR_V, BABARS, ageFusee, feuBabar, FUSEES, MONTEE, pied, posBabar, SAULE } from '@shared/playa';
import { knockPed } from '@shared/peds';
import { carVsCircle } from '@shared/car';
import { WALKER_R } from '@shared/walker';
import { MOBILIER } from '@shared/dommages';
import { aloft } from '@shared/balloon';
import { heureNuit } from '../decor/nuit';
import { barrit, petard, souffle, thud } from '../audio';
import { net } from '../net';
import { car as carCfg } from '../tuning';
import { avoid, cars, meBody, walker } from './monde';
import { driving, mode } from './voiture';
import { obstacle } from './explosions';
import { abri, setShake, shake } from './etat';

const C: { x: number; y: number; r: number; vx: number; vy: number }[] = BABARS.flatMap(() => [0, 1].map(() => ({ x: 0, y: 0, r: 0, vx: 0, vy: 0 })));
let t = -1, avant = -1;
/** Avant les promeneurs : place les bêtes et leur fait place (les gens s'écartent comme devant une voiture qui roule). */
export function placerBabars(): void {
  avant = t; t = heureNuit(); if (t < 0) return;
  BABARS.forEach((b, i) => { const p = posBabar(b, t), c = Math.cos(p.h), s = Math.sin(p.h);
    for (const k of [0, 1]) { const q = C[i * 2 + k], u = (k ? -1 : 1) * BABAR_E * b.taille; q.x = p.x + c * u; q.y = p.y + s * u; q.r = BABAR_R * b.taille; q.vx = c * BABAR_V; q.vy = s * BABAR_V; }
    avoid.push({ x: p.x + c * 2, y: p.y + s * 2, fast: true }); });
}
/** Après le joueur et les voitures : contacts, puis sons. */
export function stepBabars(): void {
  if (t < 0) return;
  if (mode === 'foot' && !abri && !aloft(meBody.fly) && !(meBody.duo > 0)) for (const q of C) {
    const dx = walker.x - q.x, dy = walker.y - q.y, d = Math.hypot(dx, dy), r = q.r + WALKER_R; if (d >= r || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d; walker.x += nx * (r - d); walker.y += ny * (r - d);
    if (nx * q.vx + ny * q.vy > 0.3 * BABAR_V && meBody.down <= 0) { knockPed(meBody, nx * 5 + q.vx * 0.5, ny * 5 + q.vy * 0.5); thud(1); setShake(1); }   // elle arrivait sur moi : je vole sur le côté
  }
  for (let i = 0; i < cars.length; i++) {
    if (i !== driving && net.online) continue;
    const s = cars[i].s; if (cars[i].tour) continue;
    for (const q of C) {
      if (Math.abs(s.x - q.x) > 5 || Math.abs(s.y - q.y) > 5) continue;
      s.vx -= q.vx; s.vy -= q.vy;   // vu de l'éléphant : la voiture qu'il pousse repart à son allure
      const v = carVsCircle(s, carCfg, q.x, q.y, q.r, true); s.vx += q.vx; s.vy += q.vy;
      if (v < 0) continue; const dx = s.x - q.x, dy = s.y - q.y, d = Math.hypot(dx, dy) || 1;
      if (i === driving) { if (v > 1) { thud(Math.min(1, v / 14)); setShake(Math.max(shake, Math.min(0.7, v / 25))); } obstacle(i, q.x + dx / d * q.r, q.y + dy / d * q.r, dx / d, dy / d, v, MOBILIER); }
    }
  }
  sons();
}
function sons(): void {
  if (avant < 0 || t <= avant || t - avant > 0.5) return;   // l'horloge a sauté : rien à rattraper
  const me = mode === 'car' ? cars[driving].s : walker, loin = (x: number, y: number, r: number) => 1 / (1 + (Math.hypot(x - me.x, y - me.y) / r) ** 2);
  BABARS.forEach((b, i) => {
    const q = C[i * 2], f = loin(q.x, q.y, 16);
    if (feuBabar(b, avant) === 0 && feuBabar(b, t) > 0) { souffle(f); if ((Math.floor(t / 4.6) + i) % 3 === 0) barrit(0.8 * f, 1.15 - 0.15 * b.taille); }
    if (f > 0.3) for (let k = 0; k < 4; k++) if (pied(b, k, avant).z > 0 && pied(b, k, t).z === 0) { thud(0.3 * f); setShake(Math.max(shake, 0.1 * f)); }   // le sol tremble
  });
  for (const u of FUSEES) { const d = Math.hypot(u.x - me.x, u.y - me.y), z = MONTEE + d / 340, a = ageFusee(u, t), p = ageFusee(u, avant); if (p >= 0 && p < z && a >= z) petard(0.35 + 0.15 * u.g, u.forme === SAULE); }   // le son arrive après la lumière
}
/** Pour les tests : place, feu et rayon de chaque éléphant. */
export const babarsEtat = () => t < 0 ? [] : BABARS.map((b, i) => ({ ...posBabar(b, t), feu: feuBabar(b, t), r: C[i * 2].r }));
