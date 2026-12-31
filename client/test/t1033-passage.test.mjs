// T1033 (B1398) : à la porte d'`elysees` et de `georgev`, côté nord, la première maison d'`elysees` commence 1,4 m plus loin que la porte.
// Personne ne dessinait ces 1,4 m : on voyait le ciel jusqu'au sol entre deux boutiques. Pas d'écran.
import { expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

/** Part des rayons plein nord (x de part et d'autre de la porte, z du rez-de-chaussée au deuxième étage) qui touchent un mur entre y 32 et y 34. */
const plein = async (nom, x0, x1) => {
  const { paquet } = await charger(nom), S = [];
  for (const { nom: n, att, idx, modele } of paquet.mailles) {
    if (modele || /feuill|sol|platane/.test(n)) continue;
    const p = att.position.a;
    for (let i = 0; i < idx.length; i += 3) {
      const t = [0, 1, 2].map(j => { const v = idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; });
      if (t.every(q => q[1] > 32 && q[1] < 34) && t.some(q => q[0] > x0 - 40) && t.some(q => q[0] < x1 + 40)) S.push(t);
    }
  }
  const touche = (x, z) => S.some(([a, b, c]) => {
    const k = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (Math.abs(k) < 1e-9) return false;
    const u = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / k, v = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / k;
    return u >= 0 && v >= 0 && u + v <= 1;
  });
  let n = 0, oui = 0;
  for (let x = x0; x < x1; x += 0.2) for (let z = 0.6; z < 12; z += 0.6) { n++; if (touche(x, z)) oui++; }
  return oui / n;
};

it.each(['georgev', 'elysees'])('%s : la façade va jusqu’à la maison voisine, sans jour de ciel à la porte', async nom => {
  expect(await plein(nom, -1464.9, -1463.7)).toBeGreaterThan(0.95);
});
