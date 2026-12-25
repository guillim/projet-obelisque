// T387 : la gare et l'hôtel du lieu `havre`, sur le paquet livré. Les règles communes sont dans `lieu.test.mjs`.
import { expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('havre'), { G, g } = preparer(cat, paquet);
/** Point de la rue : `s` m après la porte le long de son axe, `t` m à droite. */
const rue = (s, t) => [cat.x + cat.nx * s + cat.ny * t, cat.y + cat.ny * s - cat.nx * t];

it('deux frontons d\'horloge au-dessus de 32 m, celui de l\'est dans l\'axe de la rue à 1 m près', () => {
  const hauts = [];
  for (const m of paquet.mailles.filter(m => /^havre-pierre/.test(m.nom))) {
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
  for (const [s, t] of [[152, -80], [180, -130], [204, -80], [180, -27]]) expect(lu(s, t), `${s}, ${t}`).toBe(2);
  expect(lu(180, -80)).toBe(0);
});

it('aucun arbre : il n\'y en a pas en vrai', () => expect(paquet.inst.length).toBe(0));

it('les portes du centre de la gare sont renfoncées de 0,45 m ou plus dans des murs texturés (T388)', () => {
  // repère de la façade : pied en (0,5 ; 214,4) du lieu, tourné de 1,84° ; le centre avance de 1,25 m
  const a = (34.7 + 1.84) * Math.PI / 180, c0 = 34.7 * Math.PI / 180, X = -43 + 0.5 * Math.cos(c0) - 214.4 * Math.sin(c0), Y = 1063 + 0.5 * Math.sin(c0) + 214.4 * Math.cos(c0);
  const plans = new Map();
  for (const m of paquet.mailles.filter(m => /^havre-murs/.test(m.nom))) {
    const v = m.att.position.a;
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i] - X, y = -v[i + 2] - Y, s = x * Math.cos(a) + y * Math.sin(a), d = y * Math.cos(a) - x * Math.sin(a);
      if (s > -119 && s < -45 && v[i + 1] < 0.1 && d < 0) { const k = Math.round(d * 20) / 20; plans.set(k, (plans.get(k) ?? 0) + 1); }
    }
  }
  expect(plans.get(-1.25) ?? 0).toBeGreaterThanOrEqual(30);
  expect(plans.get(-0.75) ?? 0).toBeGreaterThanOrEqual(30);
});
