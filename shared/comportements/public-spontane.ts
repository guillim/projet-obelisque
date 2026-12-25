// Initiatives spontanées avec le public du concert (T311) : un spectateur câline ou se fait câliner, par un voisin de la foule, un promeneur
// ou le joueur. Mêmes gestes et mêmes effets qu'entre deux promeneurs : le spectateur sort de la foule par le chemin des gestes du joueur
// (promote), devient un promeneur ordinaire le temps d'agir, puis reprend sa place. Jamais d'attaque sans provocation (comme spontane.ts).
import * as det from '../maths';
import { type Crowd, SPEC_N, specX, specY } from '../concert';
import { sightBlocked } from '../walker';
import { A_HUG, chase, M_CHASE, M_HOLD, M_IDLE, M_LATER, type Mind, rand } from './esprit';
import { type Cand, SPONT_ME, SPONT_ME_CD, SPONT_RANGE } from './spontane';

export const PUBLIC_RATE = 1 / 30;        // initiatives par seconde avec le public
export const PUBLIC_RESERVE = 3;          // places de réserve toujours laissées aux gestes du joueur
const VOISIN = 1.4;                       // m : d'un spectateur à l'autre
const PASSAGE = 0.4;                      // m : personne d'autre plus près que cela du trajet

/** Spectateur i à sa place, calme, qu'on peut tirer de la foule. */
const calme = (c: Crowd, i: number) => !c.out[i] && Math.abs(c.ox[i]) + Math.abs(c.oy[i]) < 0.1;
/** La voie de (x, y) au spectateur s est libre : ni décor, ni un autre spectateur en travers. */
export function voieNette(c: Crowd, x: number, y: number, s: number, autre = -1): boolean {
  const x1 = specX(c, s), y1 = specY(c, s), dx = x1 - x, dy = y1 - y, l2 = dx * dx + dy * dy || 1, n = Math.min(SPEC_N, c.n);
  for (let j = 0; j < n; j++) {
    if (j === s || j === autre || c.out[j]) continue;
    const px = specX(c, j), py = specY(c, j), u = ((px - x) * dx + (py - y) * dy) / l2;
    if (u > 0 && u < 1 && det.hypot(x + dx * u - px, y + dy * u - py) < PASSAGE) return false;
  }
  return !sightBlocked(x, y, x1, y1);
}
const pres: number[] = [];
/** Au plus une initiative par appel. g : tirage à part (celui de spontaneous() ne bouge pas) ; attente.me : délai avant un câlin sur le joueur,
 *  le même que pour les promeneurs. cands : les mêmes que spontaneous() (rang dans minds pour les promeneurs) ; libres : places de
 *  réserve libres ; promote(s) sort le spectateur s et rend son rang de promeneur (-1 : impossible). Renvoie ce rang pour qui s'est lancé, sinon -1. */
export function spontanePublic(g: { r: number }, attente: { me?: number }, minds: readonly Mind[], cands: readonly Cand[], c: Crowd, isMe: (k: number) => boolean, libres: number, promote: (s: number) => number, dt: number, veut: (s: number, k: number | null) => boolean = () => true): number {
  // T341 : calmés (tests), ils ne lancent rien : la dernière place d'esprit est une place de réserve, que la consigne de calme atteint aussi
  if (rand(g) >= PUBLIC_RATE * dt || libres <= PUBLIC_RESERVE || minds[minds.length - 1]?.calm) return -1;
  const n = Math.min(SPEC_N, c.n), [x0, x1, y0, y1] = c.box, R = SPONT_RANGE;
  pres.length = 0;
  for (let j = 0; j < cands.length; j++) { const a = cands[j]; if (a.ok && a.x > x0 - R && a.x < x1 + R && a.y > y0 - R && a.y < y1 + R) pres.push(j); }
  // avec quelqu'un d'à côté (promeneur, joueur) s'il y en a, une fois sur deux ; sinon entre deux voisins du public
  const j = pres.length && rand(g) < 0.5 ? pres[Math.floor(rand(g) * pres.length)] : -1;
  if (j < 0) {
    // T341 : entre voisins, il en sort deux : les places laissées au joueur doivent le rester après
    if (libres < PUBLIC_RESERVE + 2) return -1;
    for (let essai = 0; essai < 8; essai++) {
      const s = Math.floor(rand(g) * n); if (!calme(c, s) || !veut(s, null)) continue;
      for (let t = 0; t < n; t++) {
        if (t === s || !calme(c, t) || !veut(t, null) || det.hypot(c.hx[t] - c.hx[s], c.hy[t] - c.hy[s]) > VOISIN || !voieNette(c, specX(c, s), specY(c, s), t, s)) continue;
        const a = promote(s), b = a < 0 ? -1 : promote(t); if (b < 0) return -1;
        chase(minds[a], A_HUG, b); return a;
      }
    }
    return -1;
  }
  const a = cands[j]; let s = -1, bd = R;
  for (let t = 0; t < n; t++) { if (!calme(c, t) || !veut(t, a.key)) continue; const d = det.hypot(specX(c, t) - a.x, specY(c, t) - a.y); if (d < bd && voieNette(c, a.x, a.y, t)) { bd = d; s = t; } }
  if (s < 0) return -1;
  const moi = isMe(a.key), m = moi ? null : minds[j];
  // le joueur ne fait rien de lui-même, et n'est choisi qu'aussi rarement que par un promeneur
  const lui = !moi && !m!.calm && m!.mode === M_IDLE && m!.cd <= 0 && rand(g) < 0.5;
  if (moi && (rand(g) >= SPONT_ME || (attente.me ?? 0) > 0)) return -1;
  const p = promote(s); if (p < 0) return -1;
  if (moi) attente.me = SPONT_ME_CD;
  if (lui) { chase(m!, A_HUG, p); return j; }
  chase(minds[p], A_HUG, a.key); return p;
}
/** Quelqu'un vient-il à lui ? (le spectateur sorti l'attend à sa place au lieu de rentrer dans la foule) */
export function vise(minds: readonly Mind[], k: number): boolean {
  for (let i = 0; i < minds.length; i++) { const m = minds[i]; if (i !== k && m.to === k && (m.mode === M_CHASE || m.mode === M_LATER || m.mode === M_HOLD)) return true; }
  return false;
}
