// T506 : les trous de la relecture 2, cherchés par des rayons dans les vrais paquets : palais sur la rue, porte des Lions, bouts est, traverses, arbres du voisin, tronc des arbres.
import { beforeAll, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { charger } from './lieu/index.mjs';
import { treeWood } from '../src/saison';

const T = {}, INST = {};
beforeAll(async () => { for (const nom of ['rohan', 'galerie', 'quai', 'rivoli']) { const { paquet } = await charger(nom); INST[nom] = paquet.inst; T[nom] = [];
  for (const m of paquet.mailles) { if (m.modele) continue; const p = m.att.position.a, v = i => [p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]]; for (let k = 0; k < m.idx.length; k += 3) T[nom].push([v(m.idx[k]), v(m.idx[k + 1]), v(m.idx[k + 2]), m.nom]); } } });
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Distance (m) de la première face tournée vers le rayon, entre `o` et `max` ; Infinity si rien ; `f` : mailles prises en compte. */
function rayon(l, o, d, f = () => true) {
  let r = Infinity;
  for (const [a, b, c, nom] of l) { const e1 = moins(b, a), e2 = moins(c, a), q = vec(d, e2), det = sca(e1, q); if (det < 1e-9) continue;
    const s = moins(o, a), u = sca(s, q) / det; if (u < 0 || u > 1) continue; const w = vec(s, e1), v = sca(d, w) / det; if (v < 0 || u + v > 1) continue; const t = sca(e2, w) / det; if (t > 0 && t < r && f(nom)) r = t; }
  return r;
}
const pres = (l, x0, x1, y0, y1) => l.filter(t => Math.max(t[0][0], t[1][0], t[2][0]) > x0 && Math.min(t[0][0], t[1][0], t[2][0]) < x1 && Math.max(t[0][1], t[1][1], t[2][1]) > y0 && Math.min(t[0][1], t[1][1], t[2][1]) < y1);

it('3. le palais sur la rue de Rivoli n\'a pas de trou, travée après travée', () => {
  const trous = [];
  for (let x = 826.5; x < 1050; x += 0.5) { const l = pres(T.rohan, x - 0.1, x + 0.1, 150, 178); for (const z of [2, 4, 5.5, 7, 8, 11, 14]) if (rayon(l, [x, 178, z], [0, -1, 0]) > 20) trous.push(`${x} ; ${z}`); }
  expect(trous).toEqual([]);
});
it('6. pas de fente entre la porte des Lions et l\'aile', () => {
  const o = [938, -154.7, 2.4], l = pres(T.galerie, 930, 945, -156, -130), trous = [];
  for (let x = 937; x < 938.2; x += 0.004) for (const z of [4, 8, 12]) { const d = moins([x, -144.6, z], o), n = Math.hypot(...d); if (rayon(l, o, d.map(v => v / n)) > 20) trous.push(x.toFixed(3) + ' ; ' + z); }
  expect(trous).toEqual([]);
});
it('4. aux bouts est, le sol continue derrière la dernière barrière', () => {
  const vides = [], sol = (l, x, y) => rayon(pres(l, x - 0.1, x + 0.1, y - 0.1, y + 0.1), [x, y, 3], [0, 0, -1]) < 3.2;
  for (let x = 1085; x < 1370; x += 7) for (const y of [168, 172, 177, 182, 186]) if (!sol(T.rohan, x, y - (x - 584) * 0.0053 + 2.6)) vides.push(`rohan ${x} ; ${y}`);
  for (let x = 1120; x < 1415; x += 7) for (const k of [0.1, 0.5, 0.9]) { const n = -123.8 + (x - 1137) * 0.1135, s = -158.5 + (x - 1137) * 0.13; if (!sol(T.galerie, x, n + (s - n) * k)) vides.push(`galerie ${x} ; ${(n + (s - n) * k).toFixed(0)}`); }
  expect(vides).toEqual([]);
});
it('5. dans l\'image de l\'autre moitié de la rue, aucune traverse ne montre le ciel', () => {
  for (const [nom, x0, x1] of [['rivoli', 600, 1050], ['rohan', 170, 570]]) { const trous = []; for (let x = x0; x < x1; x += 1) { const l = pres(T[nom], x - 0.1, x + 0.1, 150, 260); if (rayon(l, [x, 180, 9], [0, 1, 0]) > 75) trous.push(x); } expect(trous, nom).toEqual([]); }
});
it('7. les images d\'arbres du lieu voisin s\'effacent quand il est là', () => {
  for (const [nom, voisin, est] of [['quai', 'galerie', true], ['rivoli', 'rohan', true], ['galerie', 'quai', false], ['rohan', 'rivoli', false]]) {
    const lot = INST[nom].find(i => i.nom === `loin-${voisin}-arbres`); expect(lot?.poses.length, nom).toBeGreaterThan(0);
    // dans les lots qui restent, aucun arbre du voisin au-delà du recouvrement de la porte
    for (const i of INST[nom].filter(i => i.modele.startsWith('arbre') && i !== lot)) for (let k = 0; k < i.poses.length; k += 5) expect(est ? i.poses[k] < 620 : i.poses[k] > 575, `${nom} ${i.nom} ${i.poses[k]}`).toBe(true);
    const fils = ZONES.find(z => z.nom === (est ? voisin : nom)); expect(est ? fils.remplace.includes(`zone-${nom}-loin-${voisin}-arbres`) : fils.repli.includes(`loin-${voisin}-arbres`), nom).toBe(true);
  }
});
it('14. le tronc n\'a pas de fente entre deux tronçons', () => {
  for (const pres of [true, false]) {
    const g = treeWood(pres), p = g.attributes.position, ix = g.index, n = new Map(), c = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for (let k = 0; k < (ix ? ix.count : p.count); k += 3) { const v = [0, 1, 2].map(j => ix ? ix.getX(k + j) : k + j); for (let j = 0; j < 3; j++) { const a = c(v[j]), b = c(v[(j + 1) % 3]); if (a === b) continue; const q = a < b ? a + '|' + b : b + '|' + a; n.set(q, [(n.get(q)?.[0] ?? 0) + 1, Math.max(p.getY(v[j]), p.getY(v[(j + 1) % 3]))]); } }
    // un bord libre, plus haut que le pied et plus bas que la fourche, est une fente
    expect([...n].filter(([, [q, y]]) => q === 1 && y > 0.05 && y < 2.7).map(([e]) => e).slice(0, 12), pres ? 'près' : 'loin').toEqual([]);
  }
});
