// T1396 : banc du match. Un joueur simulé moyen, qui ne voit que le contrat (match-types.ts) : pouce vers le but, traits tracés comme un doigt
// (retard, angle et longueur faux, tremblement), et un match entier joué d'un trait.
import { creerMatch, jouerTrait, pasMatch } from '@shared/match';
import { EV, EV_N, ORDRE, PAS, PHASE, PSG, TERRAIN, TRAIT_MAX, campDe } from '@shared/match-types';
import type { Manche, Match, Trait } from '@shared/match-types';

export const trait = (): Trait => ({ p: new Float32Array(2 * TRAIT_MAX), n: 0, duree: 0.2, force: 0.5 });
/** Remplit un trait de 12 points vers (dx, dy), bombé de `courbe` (part de la corde, + : à gauche). */
export function tracer(t: Trait, dx: number, dy: number, force = 0.5, courbe = 0): Trait {
  t.n = 12; t.force = force;
  for (let k = 0; k < 12; k++) { const a = k / 11, c = 4 * a * (1 - a) * courbe; t.p[2 * k] = dx * a - dy * c; t.p[2 * k + 1] = dy * a + dx * c; }
  return t;
}
/** Suite au hasard fixe, à part de celle du match. */
export const suite = (g: number) => () => (g = Math.imul(g ^ (g >>> 15), 2246822519) + 0x6D2B79F5 | 0, ((g ^ (g >>> 13)) >>> 0) / 4294967296);

const d2 = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
/** Un doigt qui trace à la place du trait posé sur la pelouse (match-pouce.ts) : il reçoit le geste voulu, son coéquipier, sa cible et sa force. */
export interface Doigt { intention(m: Match, ordre: number, vers: number, x: number, y: number, force: number): void; portee(): number }
/** Joueur moyen : voit le match avec 0,25 s de retard de décision. Rend sa manche et les traits qu'il a faits. */
export function joueurMoyen(graine: number, doigt?: Doigt) {
  const r = suite(graine), manche: Manche = { x: 0, y: 0 }, t = trait(); let attente = 0.3; const ordres = [0, 0, 0, 0, 0, 0];
  const cloche = () => (r() + r() + r() + r() - 2) * 1.5;
  const vers = (dx: number, dy: number, force: number) => { const a = 0.1 * cloche(), l = 1 + 0.2 * cloche(), c = Math.cos(a) * l, s = Math.sin(a) * l; return tracer(t, dx * c - dy * s, dx * s + dy * c, Math.min(1, Math.max(0.1, force + 0.15 * cloche())), 0.05 * cloche()); };
  return { manche, ordres, jouer(m: Match): void {
    const b = m.balle, i = m.actif; attente -= PAS;
    const bx = b.porteur === i ? b.x : m.x[i], by = b.porteur === i ? b.y : m.y[i];
    const gene = (x: number, y: number) => { let d = 99; for (let j = 11; j < 22; j++) d = Math.min(d, d2(m.x[j], m.y[j], x, y)); return d; };
    // à peu près ce que l'oeil voit : un adversaire est-il sur la route de la passe ?
    const ligne = (x: number, y: number) => { let d = 9; for (let j = 11; j < 22; j++) { const k = ((m.x[j] - bx) * (x - bx) + (m.y[j] - by) * (y - by)) / (d2(x, y, bx, by) ** 2); if (k > 0.1 && k < 1) d = Math.min(d, d2(m.x[j], m.y[j], bx + k * (x - bx), by + k * (y - by))); } return d; };
    const nous = b.porteur >= 0 ? campDe(b.porteur) === PSG : m.vise >= 0;
    if (nous || b.porteur < 0) {
      // le pouce contourne grossièrement l'adversaire qui barre la route
      const ax = TERRAIN.demiL - bx, ay = -by * (bx > 15 ? 1 : 0.3), l = Math.max(1, Math.sqrt(ax * ax + ay * ay)); let x = ax / l, y = ay / l;
      for (let j = 11; j < 22; j++) { const ex = m.x[j] - bx, ey = m.y[j] - by, d = Math.sqrt(ex * ex + ey * ey); if (d < 5 && ex > 0) y -= Math.sign(ey || 1) * (5 - d) * 0.25; }
      const n = Math.max(1, Math.sqrt(x * x + y * y)); manche.x = x / n; manche.y = y / n;
    } else {
      const ex = b.x - 0.8 - bx, ey = b.y - by, d = Math.max(0.6, Math.sqrt(ex * ex + ey * ey)); manche.x = ex / d; manche.y = ey / d;
    }
    const geste = (ordre: number, k: number, x: number, y: number, force: number) => { if (doigt) doigt.intention(m, ordre, k, x, y, force); else ordres[jouerTrait(m, vers(x - bx, y - by, force))]++; };
    if (attente > 0) return;
    attente = 0.25 + 0.25 * r();
    const passer = (pression: boolean) => {
      let mieux = -9, k = -1;
      for (let j = 1; j < 11; j++) { const d = d2(m.x[j], m.y[j], bx, by); if (j === i || d < 5 || d > 32) continue; const n = (m.x[j] - bx) / 15 + Math.min(4, gene(m.x[j], m.y[j])) / 3 + Math.min(2.5, ligne(m.x[j], m.y[j])) / 2 - Math.max(0, d - 16) / 12 - 0.3 + 0.3 * cloche(); if (n > mieux) { mieux = n; k = j; } }
      if (k >= 0 && (pression || mieux > 1.9)) geste(ORDRE.passe, k, m.x[k], m.y[k], 0.5);
    };
    if (m.phase === PHASE.jeu) {
      if (b.porteur === i) {
        const d = d2(bx, by, TERRAIN.demiL, 0);
        if (i !== 0 && d < 21 && Math.abs(by) < 15 && (d < 15 || r() < 0.4)) geste(ORDRE.tir, -1, TERRAIN.demiL + (doigt ? 0 : 2), 2.6 * cloche() * 0.6, 0.65);
        else passer(i === 0 || gene(bx, by) < 2.8);
      } else if (!nous && b.porteur >= 0) {
        // un vrai doigt tente de plus loin : à la portée qu'il tire au hasard
        if (doigt) { if (d2(bx, by, b.x, b.y) < doigt.portee()) geste(ORDRE.tacle, -1, b.x, b.y, 0.6); } else if (d2(bx, by, b.x, b.y) < 2.2 && r() < 0.3) geste(ORDRE.tacle, -1, bx + (b.x - bx) * 2, by + (b.y - by) * 2, 0.6);
      }
    } else if (m.remise.camp === PSG && b.porteur === i && r() < 0.5) passer(true);
  } };
}
/** Un match entier. `voir` est appelé après chaque pas. Rend le match fini et le nombre de pas. */
export function jouerMatch(graine: number, niveau: number, voir?: (m: Match) => void, max = 60 * 900) {
  const m = creerMatch(graine, niveau), q = joueurMoyen(graine * 7919 + 13), ev = new Array(15).fill(0); let pas = 0;
  while (m.phase !== PHASE.fin && pas < max) { q.jouer(m); pasMatch(m, q.manche); pas++; for (let k = 0; k < m.nEv; k++) ev[m.ev[k * EV_N]]++; voir?.(m); }
  return { m, pas, ev, ordres: q.ordres };
}
export { EV, ORDRE };
