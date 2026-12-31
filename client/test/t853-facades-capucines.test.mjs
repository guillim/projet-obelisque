// T853 : façades et commerces de `capucines` sur son vrai paquet, sans écran (docs/details-capucines.md, « Façades »).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version, style, constructeur } = JSON.parse(readFileSync(new URL('../../tools/lieux/capucines/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T853_PAQUET ?? new URL(`../public/zones/capucines-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const attribut = (m, cle) => { const [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
const a = 40.17 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 507, dy = -z - 893; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
const sommets = re => d.mailles.filter(m => re.test(m.nom)).flatMap(m => attribut(m, 'position')).map(lieu);
const murs = sommets(/^capucines-murs/), second = sommets(/^capucines-murs(-dos)?-b/);
// nu de façade des plus longs fronts : côté, y0, y1, x à y0, x à y1 (`NUS` de boutiques_capucines.py)
const FRONTS = [['nord', 2.9, 91.7, -16.3, -16.2], ['nord', 174.2, 239.7, -17.1, -17.4], ['sud', 3.9, 81.1, 18.8, 17.8], ['sud', 167.9, 240.2, 18.6, 17.9]];
/** Profondeur d'un sommet derrière le nu du front (m). */
const creux = ([cote, y0, y1, x0, x1], p) => (cote === 'nord' ? -1 : 1) * (p[0] - (x0 + (x1 - x0) * (p[1] - y0) / (y1 - y0)));

describe('T853 : façades de capucines', () => {
  it('les croisées du premier étage sont en creux de 0,3 à 0,45 m sur tout le long des fronts', () => {
    for (const q of FRONTS) for (let y = q[1] + 1; y + 8 < q[2]; y += 8) {
      const l = murs.filter(p => p[1] > y && p[1] < y + 8 && p[2] > 5 && p[2] < 8.6 && creux(q, p) > 0.3 && creux(q, p) < 0.45);
      expect(l.length, `${q[0]}, y ${y.toFixed(0)}`).toBeGreaterThanOrEqual(4);
    }
  });
  it('la pierre change de ton d\'un immeuble à l\'autre, des deux côtés', () => {
    for (const q of FRONTS) {
      const de = (y0, y1) => second.some(p => p[1] > y0 && p[1] < y1 && p[2] > 5 && Math.abs(creux(q, p)) < 0.5);
      let change = 0; for (let y = q[1] + 3; y + 6 < q[2]; y += 3) if (de(y, y + 0.5 + 2.5) !== de(y + 3, y + 6)) change++;
      expect(change, q[0] + ' ' + q[1]).toBeGreaterThanOrEqual(2);
    }
  });
  it('une devanture par commerce, au nu d\'une façade, sans que deux se recouvrent', () => {
    expect(constructeur).toBe('boutiques_capucines');
    const c = style.commerces; expect(new Set(c.map(q => q[2])).size).toBe(c.length); expect(c.length).toBe(38);
    for (const s of [-1, 1]) {
      const l = c.filter(q => Math.sign(q[0][0]) === s).map(([[, y], w]) => [y - w / 2, y + w / 2]).sort((p, q) => p[0] - q[0]);
      l.slice(1).forEach((q, i) => expect(q[0], `y ${q[0]}`).toBeGreaterThanOrEqual(l[i][1]));
    }
  });
});

const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
describe.skipIf(!outils)('T853 : `numeros/` branché', () => {
  it('le dessin d\'un numéro remplace la devanture ordinaire ; les autres restent', () => {
    const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun');
    const r = spawnSync('python3', ['-c', `
import json, sys, types
sys.path[:0] = [sys.argv[1], sys.argv[1] + '/../../map']
import numeros
vu = []
m = types.SimpleNamespace(LIEU='capucines', FACADES={'cap9-telephonie': lambda F, s0, s1, H: vu.append('propre')}, LOIN={'cap9-telephonie': ((0.0, None, 0.0, (1, 2, 3)),)}, images=lambda: {})
numeros.charger = lambda lieu, *a: numeros.Numeros([('capucines_009.py', m)] if lieu == 'capucines' else [])
import boutiques_capucines as C
C.BL.Devanture.boutique = lambda F, s0, s1, H, cle, pierre: vu.append(cle)
B = C.Boutiques.__new__(C.Boutiques); B.vus = set(); B.E = {1: None, -1: types.SimpleNamespace(O=None)}; B.loin = None
C.GM.Etal = lambda *a: None
C.Devanture = C.BL.Devanture = type('D', (), {'__init__': lambda s, *a: None, 'boutique': C.BL.Devanture.boutique, 'pan': lambda s, *a: None})
B.poser((18.0, 81.0, 18.8, 4.0, -1.0, 0.0), [(50.0, 57.0, 3.6, 'cap9-telephonie'), (42.0, 48.0, 3.6, 'cap7-telephonie')], False)
print(json.dumps(vu))`, commun], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    expect(r.stderr).toBe('');
    expect(JSON.parse(r.stdout)).toEqual(['propre', 'cap7-telephonie']);
  });
});
