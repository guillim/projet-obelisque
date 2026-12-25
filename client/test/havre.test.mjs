// T387 : la gare et l'hôtel du lieu `havre`, sur le paquet livré. Les règles communes sont dans `lieu.test.mjs`.
import { expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('havre'), { G, g } = preparer(cat, paquet);
/** Point de la rue : `s` m après la porte le long de son axe, `t` m à droite. */
const rue = (s, t) => [cat.x + cat.nx * s + cat.ny * t, cat.y + cat.ny * s - cat.nx * t];

it('deux frontons d\'horloge au-dessus de 32 m, celui de l\'est dans l\'axe de la rue à 1 m près', () => {
  const hauts = [];
  for (const m of paquet.mailles.filter(m => /^havre-volumes/.test(m.nom))) {
    const p = m.att.position.a;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 32) { const dx = p[i] - cat.x, dy = -p[i + 2] - cat.y; if (dx * cat.nx + dy * cat.ny > 190) hauts.push(dx * cat.ny - dy * cat.nx); }
  }
  const est = hauts.filter(t => t > -40), ouest = hauts.filter(t => t <= -40), moyen = l => l.reduce((a, b) => a + b, 0) / l.length;
  expect(est.length).toBeGreaterThan(2); expect(ouest.length).toBeGreaterThan(2);
  expect(Math.abs(moyen(est))).toBeLessThan(1);
  expect(moyen(ouest)).toBeGreaterThan(-170); expect(moyen(ouest)).toBeLessThan(-155);
});

it('on fait le tour de l\'hôtel à pied, et on ne le traverse pas', () => {
  const lu = (s, t) => g[G.c(...rue(s, t))];
  for (const [s, t] of [[155, -80], [180, -130], [204, -80], [180, -27]]) expect(lu(s, t), `${s}, ${t}`).toBe(2);
  expect(lu(180, -80)).toBe(0);
});

it('aucun arbre : il n\'y en a pas en vrai', () => expect(paquet.inst.length).toBe(0));
