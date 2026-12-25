// T271 : rue Royale et Madeleine, troisième passe d'après photos. Ce que le paquet doit porter pour que la pierre à l'ombre reste
// de la pierre, que les fenêtres aient une épaisseur, et que le lointain de la place dise les mêmes teintes.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { reunir } from './blocs-zone.mjs';
import { ROYALE_RENVOI } from '../src/lointain';
import { basculerRenvois, renvoyer } from '../src/soleil';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => reunir(paquet, nom);
/** Triangles d'un maillage dans le repère de la simulation : { p: [[x, y, h] × 3], n: [nx, ny, nh] }. */
const triangles = m => { const { position: { a: p }, normal: { a: n } } = m.att, r = [];
  for (let i = 0; i < m.idx.length; i += 3) r.push({ k: m.idx[i], v: [m.idx[i], m.idx[i + 1], m.idx[i + 2]], p: [0, 1, 2].map(j => { const v = m.idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; }), n: [n[m.idx[i] * 3], -n[m.idx[i] * 3 + 2], n[m.idx[i] * 3 + 1]] });
  return r; };

describe('T271 : rue Royale, lumière et relief', () => {
  it('les murs dos au soleil ont leur matériau, éclairé par un renvoi chaud ; le lointain de la place porte la même teinte', () => {
    const dos = paquet.mats.find(m => m.nom === 'z-mur-dos'); expect(maille('royale-murs-dos').mat).toBe('z-mur-dos');
    expect(dos.coul).toEqual(ROYALE_RENVOI); expect(dos.coul[0]).toBeGreaterThan(dos.coul[2] * 1.2); expect(CAT.remplace).toContain('royale-murs-dos');
    // aucun mur tourné vers le soleil n'y est, aucun mur qui lui tourne le dos n'est resté dans l'autre
    const versSoleil = n => -0.92 * n[0] - 0.39 * n[1] + n[2] / 1.7;
    for (const t of triangles(maille('royale-murs-dos'))) if (Math.abs(t.n[2]) < 0.1) expect(versSoleil(t.n)).toBeLessThan(0.05);
    for (const t of triangles(maille('royale-murs'))) if (Math.abs(t.n[2]) < 0.1) expect(versSoleil(t.n)).toBeGreaterThan(0);
  });
  it('rue au sud du carrefour : chaque travée a ses deux fenêtres encadrées en relief et une travée sur deux son archivolte', () => {
    for (const [nom, x, sens] of [['royale-murs', 14.4, -1], ['royale-murs-dos', -13.9, 1]]) {
      // tranches de façade avancées de 9 cm (chambranles) et de 12 cm (archivoltes) devant le nu du mur
      const T = triangles(maille(nom)), devant = d => T.filter(t => t.p.every(q => Math.abs(q[0] - (x + sens * d)) < 0.004 && q[1] > 205 && q[1] < 342));
      const linteaux = h => new Set(devant(0.09).filter(t => t.p.some(q => Math.abs(q[2] - h) < 0.01) && t.p.some(q => Math.abs(q[2] - h - 0.17) < 0.01)).map(t => Math.round(Math.min(...t.p.map(q => q[1])) / 3.8333))).size;
      expect(linteaux(10.6)).toBeGreaterThanOrEqual(33); expect(linteaux(14.15)).toBeGreaterThanOrEqual(33);
      expect(devant(0.12).length).toBeGreaterThan(300);
    }
  });
  it('église : un pan au soleil ne passe jamais au noir, un pan à l’ombre ne prend jamais le soleil ; fûts, fronton et niches lisent leur morceau d’atlas', () => {
    const L = Math.hypot(0.92, 0.39, 1 / 1.7), nl = n => (-0.92 * n[0] - 0.39 * n[1] + n[2] / 1.7) / L, S = maille('royale-eglise'), D = maille('royale-eglise-dos');
    expect(paquet.mats.find(m => m.nom === D.mat).coul).toEqual(ROYALE_RENVOI);
    for (const [m, ok] of [[S, v => v > 0.1], [D, v => v < 0.03]]) for (let i = 0; i < m.att.normal.a.length; i += 3) expect(ok(nl([m.att.normal.a[i], -m.att.normal.a[i + 2], m.att.normal.a[i + 1]]))).toBe(true);
    // fûts : entre 5,2 et 22 m autour de la première colonne de face, tous dans le morceau cannelé (200 × 212 px à (0, 300) sur 1024 × 512)
    let fut = 0; for (const m of [S, D]) for (const t of triangles(m)) if (t.p.every(q => Math.hypot(q[0] + 19.5, q[1] - 513.1) < 0.96 && q[2] > 5.1 && q[2] < 22.3)) { fut++;
      for (const v of t.v) { const u = m.att.uv.a[v * 2] * 1024; expect(u).toBeGreaterThan(-0.5); expect(u).toBeLessThan(200.5); } }
    expect(fut).toBeGreaterThanOrEqual(20);
    // tympan de devant au soleil, d'un seul tenant, sur toute la largeur de l'atlas
    const tym = triangles(S).filter(t => t.p.some(q => q[2] > 35) && t.p.filter(q => Math.abs(q[2] - 27.8) < 0.1 && Math.abs(q[0]) > 20).length === 2 && t.n[1] < -0.9); expect(tym.length).toBe(1);
  });
  it('place : platanes élancés, marché aux fleurs garni, quatre terrasses et leurs solides, refuge aux coins arrondis', () => {
    // T284 : les platanes sont un bois du paquet et des houppiers découpés (t284.test.mjs) ; ici, leur nombre et leur taille
    const a = paquet.inst.find(i => i.nom === 'platanes'); expect(a.poses.length / 5).toBe(86);
    for (let i = 4; i < a.poses.length; i += 5) { expect(a.poses[i]).toBeGreaterThan(0.9); expect(a.poses[i]).toBeLessThan(1.3); }
    const m = maille('royale-mobilier'), P = m.att.position.a, dans = (x0, x1, y0, y1, z0, z1) => { let n = 0; for (let i = 0; i < P.length; i += 3) if (P[i] > x0 && P[i] < x1 && -P[i + 2] > y0 && -P[i + 2] < y1 && P[i + 1] > z0 && P[i + 1] < z1) n++; return n; };
    expect(dans(38.7, 40.3, 584, 599, 0.5, 1.3)).toBeGreaterThan(400);   // seaux et fleurs d'un étal, devant la baraque
    expect(paquet.sim.solides.filter(s => s.tag === 'zone-terrasse').length).toBe(4);
    const iles = paquet.sim.trottoirs.filter(t => t.length > 12 && t.every(q => q[1] > 471 && q[1] < 485)); expect(iles.length).toBe(2);
  });
  it('la nuit ne renvoie rien : la teinte des murs dos au soleil perd son gain, et le retrouve le jour', () => {
    let c = null; const mat = { color: { setRGB: (...v) => { c = v; } } }; renvoyer(mat, [1, 0.5, 0.25], [2, 2, 2]); expect(c).toEqual([2, 1, 0.5]);
    basculerRenvois('nuit'); expect(c).toEqual([1, 0.5, 0.25]); basculerRenvois('jour'); expect(c).toEqual([2, 1, 0.5]);
  });
});
