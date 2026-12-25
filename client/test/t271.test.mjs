// T271 : rue Royale et Madeleine, troisième passe d'après photos. Ce que le paquet doit porter pour que la pierre à l'ombre reste
// de la pierre, que les fenêtres aient une épaisseur, et que le lointain de la place dise les mêmes teintes.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { ROYALE_RENVOI } from '../src/lointain';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => paquet.mailles.find(m => m.nom === nom);
/** Triangles d'un maillage dans le repère de la simulation : { p: [[x, y, h] × 3], n: [nx, ny, nh] }. */
const triangles = m => { const { position: { a: p }, normal: { a: n } } = m.att, r = [];
  for (let i = 0; i < m.idx.length; i += 3) r.push({ k: m.idx[i], p: [0, 1, 2].map(j => { const v = m.idx[i + j] * 3; return [p[v], -p[v + 2], p[v + 1]]; }), n: [n[m.idx[i] * 3], -n[m.idx[i] * 3 + 2], n[m.idx[i] * 3 + 1]] });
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
});
