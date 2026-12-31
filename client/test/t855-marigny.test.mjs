// T855 : le théâtre Marigny est entier, de tous les côtés, dans `champs` et dans l'image que `rondpoint` en montre porte fermée. Son côté ouest avait été ôté comme
// « jamais vu » (`caches.py`, dont les yeux n'étaient que ceux de `champs`) : du Rond-Point on voyait des bouts de mur et de toit en l'air. Pas d'écran.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// la rotonde de `jardins_champs.py` : douze pans, le pan `k` au cap 30 k ; murs de 14,2 m
const X = -646.7, Y = 86.9, APOTHEME = 22.6 * Math.cos(Math.PI / 12), COTE = 2 * 22.6 * Math.sin(Math.PI / 12);
// l'avant-corps de l'entrée cache le pan de l'est
const PANS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** Pour chaque pan, la part de ses points (tous les 50 cm, de 0,5 m du sol à 13 m) devant lesquels il y a un mur tourné vers le dehors. */
async function pans(lieu, maille) {
  const { att, idx } = (await charger(lieu)).paquet.mailles.find(m => m.nom === maille), p = att.position.a, T = [];
  for (let i = 0; i < idx.length; i += 3) T.push([0, 1, 2].map(j => { const v = idx[i + j] * 3; return [p[v] - X, -p[v + 2] - Y, p[v + 1]]; }));
  return PANS.map(k => {
    const c = Math.cos(k * Math.PI / 6), s = Math.sin(k * Math.PI / 6);
    // dans le repère du pan : u le long du mur, z la hauteur, d l'écart au mur
    const murs = T.map(t => t.map(([x, y, z]) => [-x * s + y * c, z, x * c + y * s - APOTHEME])).filter(t => t.every(q => Math.abs(q[2]) < 0.65));
    const aire = ([a, b, q]) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    const devant = murs.filter(t => aire(t) > 1e-3), dedans = (t, m) => [0, 1, 2].every(i => aire([t[i], t[(i + 1) % 3], m]) >= -1e-2);
    let vus = 0, n = 0;
    for (let u = -COTE / 2 + 0.3; u < COTE / 2 - 0.3; u += 0.5) for (let z = 0.5; z < 13; z += 0.5) { n++; if (devant.some(t => dedans(t, [u, z]))) vus++; }
    return vus / n;
  });
}

describe('T855 : le théâtre Marigny, entier de partout', () => {
  for (const [lieu, maille] of [['champs', 'champs-pierre1'], ['rondpoint', 'repli-volumes']]) it(`${lieu} : aucun trou dans un pan (témoin : les paquets v14 et v15, trois pans de l'ouest absents)`, async () => {
    expect((await pans(lieu, maille)).map(v => +v.toFixed(2))).toEqual(PANS.map(() => 1));
  });

  it('les deux paquets montrent le même : rien ne saute quand la porte s’ouvre', async () => {
    const [a, b] = await Promise.all([['champs', 'champs-pierre1'], ['rondpoint', 'repli-volumes']].map(async ([lieu, maille]) => {
      const { att, idx } = (await charger(lieu)).paquet.mailles.find(m => m.nom === maille), p = att.position.a, R = new Set();
      for (let i = 0; i < idx.length; i += 3) {
        const t = [0, 1, 2].map(j => [...p.slice(idx[i + j] * 3, idx[i + j] * 3 + 3)].map(v => Math.round(v * 32)));
        // sous 21,5 m : le dôme presque plat du lanternon a trois faces que l'on ne voit que de loin à l'est, dans `champs`
        if (t.every(q => q[1] < 21.5 * 32 && Math.hypot(q[0] / 32 - X, -q[2] / 32 - Y) < 23.5)) R.add(t.map(q => q.join()).join(';'));
      }
      return R;
    }));
    expect(a.size).toBeGreaterThan(300); expect([...a].filter(t => !b.has(t)).length).toBe(0); expect([...b].filter(t => !a.has(t)).length).toBe(0);
  });
});
