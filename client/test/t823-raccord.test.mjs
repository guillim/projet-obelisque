// T823, étape 7 : la porte entre la cour Carrée et la Colonnade, lue dans les deux paquets. Sous la voûte, un seul sol partout (ni jour, ni doublon), rien en
// travers, et des murs qui ferment les deux côtés sans interruption.
import { beforeAll, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const tri = [];
let g;
beforeAll(async () => {
  for (const nom of ['carree', 'colonnade']) {
    const l = await charger(nom); if (nom === 'colonnade') g = l.cat;
    const c = l.cat, h = nom === 'colonnade' ? c : (await charger('colonnade')).cat;
    // ce qui reste quand les deux lieux sont là : ni barrière, ni image de l'autre ; (profondeur derrière la porte, travers, hauteur)
    for (const m of l.paquet.mailles) {
      if (m.modele || /^(porte|loin-|repli)/.test(m.nom)) continue;
      const p = m.att.position.a, S = i => { const x = p[3 * i] - h.x, y = -p[3 * i + 2] - h.y; return [x * h.nx + y * h.ny, y * h.nx - x * h.ny, p[3 * i + 1]]; };
      for (let i = 0; i < m.idx.length; i += 3) { const t = [S(m.idx[i]), S(m.idx[i + 1]), S(m.idx[i + 2])]; if ([0, 1].every(k => Math.min(...t.map(q => q[k])) < 15 && Math.max(...t.map(q => q[k])) > -6)) tri.push(t); }
    }
  }
}, 60_000);
/** Points où la droite parallèle à l'axe `k`, passant par (a, b) dans les deux autres, perce le dessin. */
function perce(k, a, b) {
  const [i, j] = [0, 1, 2].filter(q => q !== k), r = [];
  for (const [A, B, C] of tri) {
    const D = (B[i] - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (B[j] - A[j]); if (Math.abs(D) < 1e-9) continue;
    const u = ((a - A[i]) * (C[j] - A[j]) - (C[i] - A[i]) * (b - A[j])) / D, v = ((B[i] - A[i]) * (b - A[j]) - (a - A[i]) * (B[j] - A[j])) / D;
    if (u >= 0 && v >= 0 && u + v <= 1) r.push(A[k] + u * (B[k] - A[k]) + v * (C[k] - A[k]));
  }
  return r;
}
it('le sol : partout sous les pieds, sans doublon ni marche, de la cour à la place', () => {
  expect(g.parent).toBe('carree'); const trous = [], doubles = [], marches = [];
  for (const l of [-1.93, 0.07, 1.93]) {
    let avant = null;
    for (let d = -4.5; d <= 14; d += d > -0.4 && d < 0.3 ? 0.004 : 0.11) {
      // les dalles sont posées 10 cm au-dessus d'un sol plein : seul le dessus se voit, deux dessus à moins de 8 mm se battraient (sauf les 6 cm de recouvrement de la cour, même feuille au même endroit)
      const z = perce(2, d, l).filter(q => Math.abs(q) < 0.2).sort((a, b) => b - a);
      if (!z.length) trous.push([d, l]);
      else { if (z.length > 1 && z[0] - z[1] < 0.008 && Math.abs(d) > 0.02 && d > -0.29) doubles.push([d, l]); if (avant !== null && Math.abs(z[0] - avant) > 0.02) marches.push([d, l, avant, z[0]]); avant = z[0]; }
    }
  }
  expect(trous).toEqual([]); expect(doubles).toEqual([]); expect(marches).toEqual([]);
});
it('la voûte : rien en travers d\'un bout à l\'autre, un mur de chaque côté et la voûte au-dessus, même au joint', () => {
  for (const l of [-1.9, 0.03, 1.9]) for (const z of [1.1, 2.9, 4]) expect(perce(0, l, z).filter(d => d > -5 && d < 14), `${l}, ${z}`).toEqual([]);
  const jours = [];
  for (let d = -0.2; d <= 14; d += d > -0.3 && d < 0.3 ? 0.004 : 0.11) {
    if (perce(2, d, 0.03).every(z => z < 5 || z > 8.2)) jours.push([d, 'voûte']);
    for (const z of [0.4, 2.9]) for (const s of [-1, 1]) if (!perce(1, d, z).some(l => l * s > 2.1 && l * s < 3.2)) jours.push([d, s, z]);
  }
  expect(jours).toEqual([]);
});
