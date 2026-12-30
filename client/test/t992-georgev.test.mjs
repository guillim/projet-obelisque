// T992 (B1442) : dans `georgev`, deux corps d'un seul niveau (la brasserie d'angle, x -1600, et une avancée, x -1713) montaient à 19,5 m en façade seule.
// Ils sont bas, l'immeuble de derrière a sa façade, et rien n'en traverse le toit. Pas d'écran.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Les triangles bâtis du paquet : [maillage, trois sommets en mètres du jeu, z en haut]. */
let T = [];
beforeAll(async () => {
  const { paquet } = await charger('georgev');
  for (const { nom, att, idx, modele } of paquet.mailles) {
    if (modele || /^(repli|loin|porte)|feuill|sol|platane/.test(nom)) continue;
    const p = att.position.a;
    for (let i = 0; i < idx.length; i += 3) T.push([nom, [0, 1, 2].map(j => { const v = idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; })]);
  }
});

/** Les murs derrière les toits bas, la rue à droite de a → b : [nom, a, b, corniche]. */
const MURS = [
  ['derrière l’avancée', [-1716.4, 32.6], [-1709.9, 32.6]],
  ['derrière la brasserie, sur l’avenue', [-1590.4, -37.9], [-1607.0, -37.9]],
  ['derrière la brasserie, pan coupé', [-1607.0, -37.9], [-1609.4, -41.9]],
  ['derrière la brasserie, sur la rue', [-1609.4, -41.9], [-1597.5, -62.6]],
];
/** Repère d'un mur : `s` le long, `d` devant lui (vers la rue), z. */
const repere = (a, b) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]];
  return { L, de: q => { const x = q[0] - a[0], y = q[1] - a[1]; return [x * u[0] + y * u[1], x * n[0] + y * n[1], q[2]]; } };
};
/** Un rayon vers le mur, à (s, z), touche-t-il une façade (`murs`) entre 0,3 m devant et 0,3 m derrière le plan ? */
const touche = (R, s, z) => R.some(([a, b, c]) => {
  const k = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
  if (Math.abs(k) < 1e-9) return false;
  const u = ((s - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / k, v = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (s - a[0])) / k;
  return u >= -1e-3 && v >= -1e-3 && u + v <= 1.001 && Math.abs(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])) < 0.3;
});

/** Les deux corps, jusque devant la corniche de l’immeuble de derrière (0,8 m de saillie). */
it.each([
  ['la brasserie', -1609, -1590, -37, -32],
  ['l’avancée', -1716.8, -1709.4, 27.4, 31.7],
])('T992 : %s reste un corps bas, toit compris (10,8 m)', (_, x0, x1, y0, y1) => {
  const haut = T.flatMap(([, t]) => t).filter(q => q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1).reduce((m, q) => Math.max(m, q[2]), 0);
  expect(haut).toBeGreaterThan(7);
  expect(haut).toBeLessThan(11);
});

describe.each(MURS)('T992 : le mur %s', (_, a, b) => {
  const { L, de } = repere(a, b);
  it('est plein, du toit bas à sa corniche', () => {
    const R = T.filter(([nom]) => /murs/.test(nom)).map(([, t]) => t.map(de)).filter(t => t.some(q => Math.abs(q[1]) < 0.3));
    let trous = 0;
    for (let s = 0.2; s < L - 0.1; s += 0.4) for (let z = 8; z < 19; z += 0.4) if (!touche(R, s, z)) trous++;
    expect(trous).toBe(0);
  });
  it('ne pousse ni balcon, ni appui, ni souche, ni boutique dans le toit bas', () => {
    // le toit bas monte de 7,5 m à la rue à 10,8 m contre ce mur : ce qui reste sous 10 m est dessous, jamais vu
    const pris = T.filter(([nom, t]) => {
      const R = t.map(de);
      return R.every(([s, d]) => s > 0.3 && s < L - 0.3 && d > -0.7 && d < 3) && R.some(([, d]) => d > 0.1) && (/boutique/.test(nom) || R.every(([, d, z]) => d < 1.2 && z > 5) && R.some(([, , z]) => z < 10.7) && R.some(([, , z]) => z > 10));
    });
    expect(pris.map(([nom]) => nom)).toEqual([]);
  });
});
