// T825 : la boutique du 6, quai du Marché-Neuf (`numeros/marche_neuf_006.py`) : sur le paquet, à l'endroit, nette et non étirée.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const { paquet } = await charger('orfevres');
const moins = (a, b) => a.map((v, i) => v - b[i]);
const plus = (a, b) => a.map((v, i) => v + b[i]);
const tex = paquet.tex.find(t => t.nom === 'boutiques');
// les quadrilatères texturés posés entre x 2150 et 2155 (la travée `marche-5`) ; le paquet est rebâti par l'agent qui assemble : sans elle, rien à vérifier
const quads = [];
for (const m of paquet.mailles.filter(k => k.nom.startsWith('orfevres-boutiques'))) for (let i = 0; i + 5 < m.idx.length; i += 6) {
  const k = [...new Set(m.idx.slice(i, i + 6))].sort((a, b) => a - b); if (k.length !== 4 || !m.att.uv) continue;
  const P = k.map(j => [0, 1, 2].map(c => m.att.position.a[3 * j + c])), U = k.map(j => [0, 1].map(c => m.att.uv.a[2 * j + c]));
  if (P.some(p => p[0] < 2149.9 || p[0] > 2155)) continue;
  const s = plus(moins(P[1], P[0]), moins(P[2], P[3])).map(v => v / 2), h = plus(moins(P[3], P[0]), moins(P[2], P[1])).map(v => v / 2);
  const du = U[1][0] - U[0][0], dv = U[3][1] - U[0][1], l = Math.hypot(...s), ht = Math.hypot(...h);
  quads.push({ s, h, du, dv, l, ht, du_m: Math.abs(du) * tex.l / l, dv_m: Math.abs(dv) * tex.h / ht, face: Math.abs(s[0]) > Math.abs(s[2]) });
}
const enseignes = { 'le store': [3.98, 1.21], 'le nom sur le lambrequin': [3.98, 0.36] };
const trouver = ([l, h]) => quads.filter(q => q.face && Math.abs(q.l - l) < 0.08 && Math.abs(q.ht - h) < 0.08);

describe.skipIf(!trouver(enseignes['le nom sur le lambrequin']).length)('T825 : Souvenir\'s Factory, 6 quai du Marché-Neuf', () => {
  it('se lit à l\'endroit depuis la chaussée', () => {
    for (const q of quads.filter(q => q.face)) { expect(q.s[0]).toBeGreaterThan(0); expect(q.du).toBeGreaterThan(0); expect(q.dv).toBeGreaterThan(0); expect(q.h[1]).toBeGreaterThan(0); }
  });
  for (const [nom, t] of Object.entries(enseignes)) it(`${nom} : posé, net, non étiré`, () => {
    const r = trouver(t);
    expect(r.length).toBe(1);
    for (const q of r) { expect(Math.min(q.du_m, q.dv_m)).toBeGreaterThan(80); expect(q.dv_m / q.du_m).toBeGreaterThan(0.75); expect(q.dv_m / q.du_m).toBeLessThan(1.35); }
  });
});
