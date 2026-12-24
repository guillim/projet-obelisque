// Éléphants et feu d'artifice de la nuit, côté jeu (Paul, 23 déc. ; règles : shared/playa.ts, dessin : decor/elephants.ts, decor/artifice.ts) :
// les gens s'écartent, qui se trouve devant est renversé (moi, un promeneur, deux personnes en plein geste), un corps au sol est poussé, une voiture arrêtée et poussée ; le feu ne blesse personne. Sons. Propre à chaque
// téléphone, comme toute la nuit : en ligne, seule ma voiture les heurte, jamais celles que les autres voient de jour.
import { hypot } from '@shared/maths';
import { ELEPHANT_E, ELEPHANT_R, ELEPHANT_V, ELEPHANTS, ageFusee, feuElephant, FUSEES, MONTEE, pied, posElephant, SAULE } from '@shared/playa';
import { rondSurCorps, sortie } from '@shared/contacts';
import { carVsCircle } from '@shared/car';
import type { Ped } from '@shared/peds';
import { MOBILIER } from '@shared/dommages';
import { aloft } from '@shared/balloon';
import { heureNuit } from '../decor/nuit';
import { barrit, petard, souffle, thud } from '../audio';
import { net } from '../net';
import { car as carCfg } from '../tuning';
import { avoid, cars, crowd, DT, meBody, PED_N, peds, shown, specPos, walker, world } from './monde';
import { nearCrowd, SPEC_R } from '@shared/concert';
import { gros, promote, specSkip } from './foule';
import { knockKey } from './plaquage';
import { K_ME } from './coups';
import { driving, mode } from './voiture';
import { obstacle } from './explosions';
import { abri, setShake, shake } from './etat';

const C: { x: number; y: number; r: number; vx: number; vy: number }[] = ELEPHANTS.flatMap(() => [0, 1].map(() => ({ x: 0, y: 0, r: 0, vx: 0, vy: 0 })));
const lieu = { x: 0, y: 0, h: 0 }, pas = { u: 0, z: 0 }, FUITE = ELEPHANTS.map(() => ({ x: 0, y: 0, fast: true }));   // réutilisés à chaque pas
let t = -1, avant = -1;
/** Avant les promeneurs : place les bêtes et leur fait place (les gens s'écartent comme devant une voiture qui roule). */
export function placerElephants(): void {
  avant = t; t = heureNuit(); gros.length = 0; if (t < 0) return;
  for (let i = 0; i < ELEPHANTS.length; i++) { const b = ELEPHANTS[i], p = posElephant(b, t, lieu), c = Math.cos(p.h), s = Math.sin(p.h);
    for (let k = 0; k < 2; k++) { const q = C[i * 2 + k], u = (k ? -1 : 1) * ELEPHANT_E * b.taille; q.x = p.x + c * u; q.y = p.y + s * u; q.r = ELEPHANT_R * b.taille; q.vx = c * ELEPHANT_V; q.vy = s * ELEPHANT_V; gros.push(q); }
    const f = FUITE[i]; f.x = p.x + c * 2; f.y = p.y + s * 2; avoid.push(f); }
}
/** Un corps et les quatre bêtes, même règle pour tous : écarté, et renversé s'il était debout sur leur route (à deux, le geste se rompt et les deux tombent). */
function bousculer(k: number, p: Ped): void {
  if (aloft(p.fly)) return;
  for (const q of C) {
    if (!rondSurCorps(p, q.x, q.y, q.r, q.vx, q.vy, world.props, DT)) continue;
    if (sortie.x * q.vx + sortie.y * q.vy <= 0.3 * ELEPHANT_V || (p.down > 0 && !(p.duo > 0))) continue;
    knockKey(k, sortie.x * 5 + q.vx * 0.5, sortie.y * 5 + q.vy * 0.5);   // elle arrivait sur lui : il vole sur le côté
    const f = k === K_ME ? 1 : 0.6 / (1 + (hypot(q.x - walker.x, q.y - walker.y) / 12) ** 2); thud(f); if (k === K_ME) setShake(1);
  }
}
/** La foule (ambiance, public du concert) suit la règle des promeneurs : pris de face, on sort de la foule (foule.ts) et `bousculer` renverse ; frôlé,
 *  ou toutes les places de réserve prises, on est écarté comme par une voiture (stepConcert). */
function sortirDeLaFoule(): void {
  for (const q of C) {
    if (!nearCrowd(crowd, q.x, q.y, q.r)) continue;
    const r = q.r + SPEC_R;
    for (let i = 0; i < crowd.n; i++) {
      const dx = specPos[i].x - q.x, dy = specPos[i].y - q.y; if (Math.abs(dx) >= r || Math.abs(dy) >= r || specSkip(i)) continue;
      const d = hypot(dx, dy); if (d < r && dx * q.vx + dy * q.vy > 0.3 * ELEPHANT_V * d && promote(i) < 0) return;
    }
  }
}
/** Après le joueur et les voitures : contacts, puis sons. */
export function stepElephants(): void {
  if (t < 0) return;
  if (mode === 'foot' && !abri) bousculer(K_ME, meBody);
  sortirDeLaFoule();
  for (let i = 0; i < PED_N; i++) if (shown(i)) bousculer(i, peds[i]);
  for (let i = 0; i < cars.length; i++) {
    if (i !== driving && net.online) continue;
    const s = cars[i].s; if (cars[i].tour) continue;
    for (const q of C) {
      if (Math.abs(s.x - q.x) > 5 || Math.abs(s.y - q.y) > 5) continue;
      s.vx -= q.vx; s.vy -= q.vy;   // vu de l'éléphant : la voiture qu'il pousse repart à son allure
      const v = carVsCircle(s, carCfg, q.x, q.y, q.r, true); s.vx += q.vx; s.vy += q.vy;
      if (v < 0) continue; const dx = s.x - q.x, dy = s.y - q.y, d = hypot(dx, dy) || 1;
      if (i === driving) { if (v > 1) { thud(Math.min(1, v / 14)); setShake(Math.max(shake, Math.min(0.7, v / 25))); } obstacle(i, q.x + dx / d * q.r, q.y + dy / d * q.r, dx / d, dy / d, v, MOBILIER); }
    }
  }
  sons();
}
function sons(): void {
  if (avant < 0 || t <= avant || t - avant > 0.5) return;   // l'horloge a sauté : rien à rattraper
  const me = mode === 'car' ? cars[driving].s : walker, loin = (x: number, y: number, r: number) => 1 / (1 + (hypot(x - me.x, y - me.y) / r) ** 2);
  for (let i = 0; i < ELEPHANTS.length; i++) {
    const b = ELEPHANTS[i], q = C[i * 2], f = loin(q.x, q.y, 16);
    if (feuElephant(b, avant) === 0 && feuElephant(b, t) > 0) { souffle(f); if ((Math.floor(t / 4.6) + i) % 3 === 0) barrit(0.8 * f, 1.15 - 0.15 * b.taille); }
    if (f > 0.3) for (let k = 0; k < 4; k++) if (pied(b, k, avant, pas).z > 0 && pied(b, k, t, pas).z === 0) { thud(0.3 * f); setShake(Math.max(shake, 0.1 * f)); }   // le sol tremble
  }
  for (const u of FUSEES) { const d = hypot(u.x - me.x, u.y - me.y), z = MONTEE + d / 340, a = ageFusee(u, t), p = ageFusee(u, avant); if (p >= 0 && p < z && a >= z) petard(0.35 + 0.15 * u.g, u.forme === SAULE); }   // le son arrive après la lumière
}
/** Pour les tests : place, feu et rayon de chaque éléphant. */
export const elephantsEtat = () => t < 0 ? [] : ELEPHANTS.map((b, i) => ({ ...posElephant(b, t), feu: feuElephant(b, t), r: C[i * 2].r }));
