// T1055 : de la place devant la Colonnade, ce que sa façade cache de la cour Carrée et du Louvre n'est plus dessiné, et rien de ce qu'on voit par le
// porche n'est retiré. Les vrais paquets et le vrai catalogue ; chaque regard est suivi jusqu'au mur qui l'arrête.
import { beforeAll, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';
import { coinsYeux, devantPorche, jamaisVu, pasVu, plageVue, vusDuPorche } from '../src/zones/porche';

let cat, p, tris = 0;
// triangles opaques des trois lieux, dans le repère de la porte : ceux que le jeu garde (`murs`) et ceux qu'il retire (`caches`)
const murs = [], caches = [], ranges = [];
beforeAll(async () => {
  cat = (await charger('colonnade')).cat; p = cat.porche;
  const lieux = await Promise.all(['colonnade', ...p.lieux].map(n => charger(n))), remplaces = new Set(lieux.flatMap(l => [...l.cat.remplace, ...(l.cat.repli ?? []).map(n => `zone-${l.cat.nom}-${n}`)]));
  for (const { cat: { nom }, paquet } of lieux) for (const m of paquet.mailles) {
    // les trois lieux montrés : ni barrière, ni vue de loin, ni pièce qu'un autre remplace
    if (m.modele || /^porte/.test(m.nom) || remplaces.has(`zone-${nom}-${m.nom}`)) continue;
    const a = m.att.position.a, S = i => { const x = a[3 * i] - cat.x, y = -a[3 * i + 2] - cat.y; return [x * cat.nx + y * cat.ny, y * cat.nx - x * cat.ny, a[3 * i + 1]]; };
    const r = nom === 'colonnade' ? null : vusDuPorche(cat, a, m.idx), garde = new Set(); if (r) ranges.push({ nom: `${nom}-${m.nom}`, r, tout: m.idx, S });
    if (r) for (let i = m.idx.length; i < r.idx.length; i += 3) garde.add(`${r.idx[i]},${r.idx[i + 1]},${r.idx[i + 2]}`);
    for (let i = 0; i < m.idx.length; i += 3) {
      const t = [S(m.idx[i]), S(m.idx[i + 1]), S(m.idx[i + 2])]; t.nom = `${nom}-${m.nom}`;
      if (r && !garde.has(`${m.idx[i]},${m.idx[i + 1]},${m.idx[i + 2]}`)) caches.push(t); else murs.push(t);
      if (nom !== 'colonnade') tris++;
    }
  }
}, 60_000);
/** Ce qui peut croiser un regard passé par le porche, à moins de 0,4 m de travers par mètre de fond. */
const cone = l => l.filter(t => { const T = t.map(q => q[1]), loin = 4 - 0.4 * Math.min(0, ...t.map(q => q[0])); return Math.min(...T) < loin && Math.max(...T) > -loin; });
/** Le premier triangle de `liste` percé entre `o` et `o + d` (part du chemin, 1 si rien). */
function perce(liste, o, d) {
  let best = 1, qui = null;
  for (const t of liste) {
    const [A, B, C] = t, e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], q = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]];
    const D = e[0] * q[0] + e[1] * q[1] + e[2] * q[2]; if (Math.abs(D) < 1e-9) continue;
    const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]], u = (s[0] * q[0] + s[1] * q[1] + s[2] * q[2]) / D; if (u < 0 || u > 1) continue;
    const r = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / D; if (v < 0 || u + v > 1) continue;
    const k = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / D; if (k > 1e-6 && k < best) { best = k; qui = t; }
  }
  return [best, qui];
}
let graine = 7; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
it('par le porche, aucun regard ne trouve un triangle retiré avant un triangle gardé', () => {
  const y = p.yeux, M = p.murs[0], fautes = [], C = cone(caches), G = cone(murs); let vides = 0;
  // un regard parti de `o`, par le point (a, b) du bout du porche : le retiré qu'il trouve en premier, s'il y en a un
  const voit = (o, a, b) => { const d = [M.fond, a, b].map((v, i) => (v - o[i]) * 400 / (o[0] - M.fond)), [kc, c] = perce(C, o, d); if (!c) return null; vides++; return kc < perce(G, o, d)[0] ? `${c.nom} ${o.map((v, i) => (v + kc * d[i]).toFixed(1))}` : null; };
  for (let n = 0; n < 5000; n++) {
    // plus d'yeux près de la façade, d'où le champ du porche est le plus ouvert
    const s = y[0] + (y[1] - y[0]) * alea() ** 3, o = [s, Math.max(y[2], Math.min(y[3], (alea() * 2 - 1) * s * 0.35)), y[4] + (y[5] - y[4]) * alea()];
    const a = (alea() * 2 - 1) * M.demi, b = 0.05 + alea() * (M.haut - 0.05), q = voit(o, a, b);
    // un regard seul peut filer par la fissure entre deux faces du dessin : trois de ses quatre voisins à 1 cm la départagent d'un vrai trou
    if (q && [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]].filter(([i, j]) => voit(o, a + i, b + j)).length > 2) fautes.push(q);
  }
  expect(fautes).toEqual([]); expect(vides).toBeGreaterThan(2000);
}, 60_000);
it('par-dessus et par les côtés : ce qui dépasse la balustrade ou les bouts de la façade reste dessiné', () => {
  const M = p.murs[0], yeux = coinsYeux(p);
  // un mur 100 m derrière, vu de l'œil le plus lointain et le plus haut : son arête haute rase le sommet de la façade
  const [s, z] = [p.yeux[1], p.yeux[5]], rase = z + (M.sommet - z) * (s + 100) / (s - M.face), bord = h => [-100, 45, h, -100, 49, h, -100, 49, 0];
  expect(jamaisVu(p, yeux, bord(rase - 0.05))).toBe(true); expect(jamaisVu(p, yeux, bord(rase + 0.05))).toBe(false);
  // seuls les yeux du bout de la région voient au-delà des bouts
  expect(jamaisVu(p, yeux, [-100, M.bouts[1] + 40, 0, -100, M.bouts[1] + 40, 5, -100, M.bouts[1] + 41, 0])).toBe(false);
  // le mur du fond n'est jamais vu au-delà de ses propres bouts (±50 m) par le premier passage
  const F = p.murs[1], champ = M.demi + 2 * M.demi / (M.face - M.fond) * (M.fond - F.fond); expect(champ).toBeLessThan(50);
});
it('au bord de la région, ±0,2 m : dedans, l\'œil ne voit rien de ce qu\'elle retire ; dehors, tout est dessiné', () => {
  // (un triangle à cheval sur le bout d'un passage est gardé, dans le doute, par l'œil seul)
  const [a, b, c, d] = p.yeux, t = caches.filter((q, i) => i % 7 === 0 && !p.murs.some(m => q.some(v => v[0] > m.fond) && q.some(v => v[0] < m.fond))).map(q => q.flat()); expect(t.length).toBeGreaterThan(3000);
  for (const [s, u, ds, du] of [[a, 0, 1, 0], [a, 30, 1, 0], [b, 0, -1, 0], [40, c, 0, 1], [40, d, 0, -1]]) for (const z of [p.yeux[4], p.yeux[5]]) {
    const S = s + 0.2 * ds, U = u + 0.2 * du;
    expect(t.filter(q => !pasVu(p, S, U, z, q)).length, `${S}, ${U}`).toBe(0);
    expect([devantPorche(p, S, U, z), devantPorche(p, s - 0.2 * ds, u - 0.2 * du, z)]).toEqual([true, false]);
  }
  expect(devantPorche(p, 40, d + 0.2, 2.4, true)).toBe(true);
});
it('de la place, moins des deux cinquièmes des deux lieux reste à dessiner', () => { expect(caches.length).toBeGreaterThan(tris * 0.6); });
it('un œil trouve dans la plage dessinée tout ce qu\'il peut voir des tranches, et elles n\'ont ni perdu ni ajouté un triangle', () => {
  const y = p.yeux, plage = [0, 0]; let dessines = 0, gardes = 0;
  for (const { nom, r, tout } of ranges) {
    const cle = (i, k) => `${i[k]},${i[k + 1]},${i[k + 2]}`, avant = new Set(); for (let k = 0; k < tout.length; k += 3) avant.add(cle(tout, k));
    let fin = tout.length; for (const t of r.tranches) { expect(t.debut, nom).toBe(fin); fin += t.nb; } expect(fin, nom).toBe(r.idx.length);
    for (let k = tout.length; k < r.idx.length; k += 3) if (!avant.has(cle(r.idx, k))) throw new Error(`${nom} : triangle ajouté`);
  }
  for (let n = 0; n < 60; n++) {
    const s = y[0] + (y[1] - y[0]) * alea(), t = y[2] + (y[3] - y[2]) * alea(), z = y[4] + (y[5] - y[4]) * alea();
    for (const { nom, r, tout, S } of ranges) {
      const [a, nb] = plageVue(p, s, t, z, r.tranches, plage); dessines += nb; gardes += r.idx.length - tout.length;
      for (let k = tout.length; k < r.idx.length; k += 3) if (k < a || k >= a + nb) { if (!pasVu(p, s, t, z, [...S(r.idx[k]), ...S(r.idx[k + 1]), ...S(r.idx[k + 2])])) throw new Error(`${nom} : triangle vu de (${s}, ${t}, ${z}), hors de la plage`); }
    }
  }
  expect(dessines).toBeGreaterThan(0); expect(dessines).toBeLessThan(0.5 * gardes);
}, 60_000);
