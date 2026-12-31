// T891 : les murs d'`elysees` et de `georgev` que seul un lieu voisin voit. `caches.py`, dont les yeux n'étaient que ceux du lieu, les avait ôtés comme « jamais vus »
// (même défaut que le théâtre Marigny, T855) : d'où une fente de toute la hauteur entre deux immeubles, du Rond-Point comme des Champs-Élysées. Pas d'écran.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// [lieu, d'où on le voit, matières, axe tenu (x ou y du jeu), sa place, le sens où regarde le mur, son étendue sur l'autre axe, sa hauteur]
const MURS = [
  ['elysees', 'rondpoint, au pied de la porte', ['elysees-murs-a'], 'y', -56.7, -1, [-1002.4, -999], [0.2, 13.6]],
  ['georgev', 'elysees, par la rue de côté', ['georgev-murs-dos-a'], 'x', -1492.2, 1, [54.8, 58], [0.2, 22.9]],
];

/** La part des points d'un pan (tous les 25 cm) couverts par un triangle du même plan, tourné du bon côté. */
async function couvert(lieu, noms, axe, place, sens, [u0, u1], [z0, z1]) {
  const T = [];
  for (const { att, idx } of (await charger(lieu)).paquet.mailles.filter(m => noms.includes(m.nom))) {
    const p = att.position.a;
    for (let i = 0; i < idx.length; i += 3) {
      const t = [0, 1, 2].map(j => { const v = idx[i + j] * 3, x = p[v], y = -p[v + 2]; return axe === 'y' ? [x, p[v + 1], y] : [y, p[v + 1], x]; });
      if (t.every(q => Math.abs(q[2] - place) < 0.15)) T.push(t);
    }
  }
  // vu d'en face, un mur tourné vers nous a une aire du même signe que ce sens (l'axe x se lit à l'envers de l'axe y)
  const cote = axe === 'y' ? -sens : sens, aire = ([a, b, q]) => cote * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]));
  const face = T.filter(t => aire(t) > 1e-3); let vus = 0, n = 0;
  for (let u = u0; u <= u1; u += 0.25) for (let z = z0; z <= z1; z += 0.25) { n++; if (face.some(t => [0, 1, 2].every(i => aire([t[i], t[(i + 1) % 3], [u, z]]) >= -1e-2))) vus++; }
  return +(vus / n).toFixed(2);
}

describe('T891 : les murs que seul le voisin voit sont dessinés', () => {
  for (const [lieu, d, ...mur] of MURS) it(`${lieu}, vu de ${d} : le pan est entier (témoin : absent d'elysees v14 et de georgev v13)`, async () => {
    expect(await couvert(lieu, ...mur)).toBe(1);
  });
});
