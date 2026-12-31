// T492 : les vraies sculptures réduites (tools/lieux/commun/scans/) sont saines, légères et créditées
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const LA = path.resolve(__dirname, '../../tools/lieux/commun/scans');
const noms = fs.readdirSync(LA).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const licences = fs.readFileSync(path.join(LA, 'LICENCES.md'), 'utf8');
const ouvre = s => { const b = zlib.inflateSync(Buffer.from(s, 'base64')); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

describe('T492 : scans réduits', () => {
  it('il y a des œuvres, moins de 450 ko en tout', () => {
    expect(noms).toContain('louis-xiv');
    expect(noms.filter(n => n.startsWith('soldat-'))).toHaveLength(8);
    expect(noms.reduce((s, n) => s + fs.statSync(path.join(LA, n + '.json')).size, 0)).toBeLessThan(450e3);
  });
  it.each(noms)('%s : crédité, deux niveaux, indices, normales et tenue debout', nom => {
    expect(licences).toMatch(new RegExp('`' + nom.replace(/^soldat-.*/, 'soldat-\\*') + '`'));
    const d = JSON.parse(fs.readFileSync(path.join(LA, nom + '.json'), 'utf8')), hauts = [];
    expect(d.niveaux).toHaveLength(2);
    expect(d.niveaux[0].triangles).toBeLessThanOrEqual(4000);
    expect(d.niveaux[1].triangles * 3.5).toBeLessThan(d.niveaux[0].triangles);
    for (const n of d.niveaux) {
      const p = new Int16Array(ouvre(n.p)), v = new Int8Array(ouvre(n.n)), o = new Uint8Array(ouvre(n.o)), t = new Uint16Array(ouvre(n.i));
      expect([p.length, v.length, o.length, t.length]).toEqual([n.sommets * 3, n.sommets * 3, n.sommets, n.triangles * 3]);
      expect(Math.max(...t)).toBe(n.sommets - 1);
      for (let i = 0; i < v.length; i += 3) expect(Math.abs(Math.hypot(v[i], v[i + 1], v[i + 2]) / 127 - 1)).toBeLessThan(0.02);
      const z = Array.from(p).filter((_, i) => i % 3 === 2).map(q => q * n.pas);
      expect(Math.abs(Math.min(...z))).toBeLessThan(0.12);
      expect(new Set(o).size).toBeGreaterThan(Math.min(20, n.sommets / 4));
      hauts.push(Math.max(...z));
    }
    expect(Math.abs(hauts[1] - hauts[0])).toBeLessThan(0.05 * hauts[0]);
  });
  it('les 86 hommes illustres sont numérotés, dans la cour', () => {
    const h = JSON.parse(fs.readFileSync(path.join(LA, '../hommes_illustres.json'), 'utf8')).statues;
    expect(h.map(s => s[0])).toEqual(Array.from({ length: 86 }, (_, i) => i + 1));
    for (const [, , x, y] of h) { expect(x).toBeGreaterThan(1085); expect(x).toBeLessThan(1330); expect(Math.abs(y - 17)).toBeLessThan(135); }
  });
});
