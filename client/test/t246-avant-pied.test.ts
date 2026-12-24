// T246 (B176) : en courant, l'avant du pied recule de 1 à 2 cm à l'image où il se pose. Mesuré ici sur les corps du paquet et les corps
// intégrés : c'est le pied qui bascule autour de la cheville tenue, encore en l'air ; dès l'image suivante il ne bouge plus.
import { expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { B, NB } from '../src/personnages/squelette';

const CAP = NB * 3, MESURE = false;
/** Recul de l'avant du pied à l'image où il se pose, plus grand déplacement dès la deuxième image d'appui (m), et poses vues. */
function avantPied({ P, J }: Banc, i: number, v: number): [number, number, number] {
  let x = 0, pose = 0, recul = 0, apres = 0; const T = [B.ball_l, B.ball_r].map(() => [] as [number, number][]);
  P.hide(i); P.look(i, i, 0xffffff); P.probe(i);
  for (let k = 0; k < 420; k++) {
    x += v / 60; P.pose(i, { x, y: 0, h: 0, phase: 0, speed: v }, 900 + k / 60); const ex = P.gabarit(i)!.ech[0], c = Math.cos(J[CAP]), s = Math.sin(J[CAP]);
    if (k >= 90) [B.ball_l, B.ball_r].forEach((o, q) => T[q].push([x + (J[o * 3] * c + J[o * 3 + 2] * s) * ex, J[o * 3 + 1]]));
  }
  P.hide(i);
  for (const t of T) { const bas = Math.min(...t.map(q => q[1])); for (let k = 1; k < t.length; k++) { const la = t[k][1] < bas + 0.004, y = t[k - 1][1] < bas + 0.004, d = t[k][0] - t[k - 1][0]; if (la && !y) { pose++; recul = Math.max(recul, -d); } if (la && y && k > 1 && t[k - 2][1] < bas + 0.004) apres = Math.max(apres, Math.abs(d)); } }
  return [recul, apres, pose];
}
it('l’avant du pied posé ne glisse pas, corps intégrés et corps du paquet, de 3 à 6,2 m/s', async () => {
  const int = await banc(10), paq = await banc(10); await chargerPaquet(paq);
  for (const [nom, b] of [['intégré', int], ['paquet', paq]] as const) for (const v of [3, 4.5, 6.2]) {
    const r = Array.from({ length: 10 }, (_, i) => avantPied(b, i, v));
    if (MESURE) { console.log(nom, v, 'recul', r.map(q => (q[0] * 100).toFixed(1)).join(' '), '| posé', r.map(q => (q[1] * 1000).toFixed(1)).join(' '), 'mm | poses', r.map(q => q[2]).join(' ')); continue; }
    for (const [i, [recul, apres, pose]] of r.entries()) {
      expect(pose, `${nom} ${i}, ${v} m/s : pieds posés`).toBeGreaterThan(8);
      expect(recul, `${nom} ${i}, ${v} m/s : recul à la pose`).toBeLessThan(0.03);
      expect(apres, `${nom} ${i}, ${v} m/s : pied posé qui glisse`).toBeLessThan(0.002);
    }
  }
}, 60000);
