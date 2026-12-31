// T873 : façades et commerces de `montmartre` sur son vrai paquet, sans écran (docs/details-montmartre.md, « Façades »).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const { version, style, constructeur } = JSON.parse(readFileSync(new URL('../../tools/lieux/montmartre/fiche.json', import.meta.url), 'utf8')).paquet;
const f = process.env.T873_PAQUET ?? new URL(`../public/zones/montmartre-v${version}.txt`, import.meta.url);
const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
const attribut = (m, cle) => { const [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
const a = 40.5 * Math.PI / 180, lieu = ([X, h, z]) => { const dx = X - 783, dy = -z - 1126; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a), h]; };
const sommets = re => d.mailles.filter(m => re.test(m.nom)).flatMap(m => attribut(m, 'position')).map(lieu);
const murs = sommets(/^montmartre-murs/), second = sommets(/^montmartre-murs(-dos)?-b/), reste = sommets(/^montmartre-(?!murs|sol|loin)/), mobilier = sommets(/^montmartre-mobilier/);
// nus de façade des plus longs fronts, dans le sens de la marche (`NUS` de boutiques_montmartre.py) : nom, côté (1 = sud), x0, y0, x1, y1
const FRONTS = [['Italiens, nord, 16-18', -1, -17.8, -2.3, -17.9, 46.9], ['Italiens, nord', -1, -17.8, 71.2, -17.8, 117.4], ['Italiens, sud', 1, 17.7, 66.4, 17.5, 180.8],
  ['Montmartre, nord', -1, -11.2, 215.4, 65.6, 355.3], ['Montmartre, sud', 1, 17.6, 195.4, 68.4, 288.9], ['Montmartre, sud, après Vivienne', 1, 74.1, 299.4, 114.5, 372.9]];
/** Un point dans le repère d'un front : [mètres le long, mètres derrière le nu]. */
const vers = ([, cote, x0, y0, x1, y1], p) => { const L = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / L, v = (y1 - y0) / L, e = p[0] - x0, g = p[1] - y0; return [e * u + g * v, cote * (e * v - g * u)]; };
const long = ([, , x0, y0, x1, y1]) => Math.hypot(x1 - x0, y1 - y0);

describe('T873 : façades de montmartre', () => {
  it('en creux sur tout le long des boulevards : croisées du premier de 0,3 à 0,45 m, portes et baies du rez-de-chaussée de 0,3 m au moins', () => {
    // T927 : les bureaux des 3-5 Italiens (52 à 92,4 m le long du front) ont de grandes vitres au lieu de croisées, donc moins d'arêtes, au même creux
    const vitres = (q, s) => q[0] === 'Italiens, sud' && s + 8 > 52 && s < 92.4;
    for (const q of FRONTS) {
      const creux = [...murs, ...reste].map(p => [...vers(q, p), p[2]]).filter(p => p[1] > 0.3 && p[1] < 0.8), l = (s, h0, h1, fond) => creux.filter(p => p[0] > s && p[0] < s + 8 && p[2] > h0 && p[2] < h1 && p[1] < fond).length;
      for (let s = 1; s + 8 < long(q); s += 8) { expect(l(s, 5, 8.6, 0.45), `${q[0]}, à ${s} m, premier étage`).toBeGreaterThanOrEqual(vitres(q, s) ? 3 : 4); expect(l(s, 0.1, 3.7, 0.8), `${q[0]}, à ${s} m, rez-de-chaussée`).toBeGreaterThanOrEqual(3); }
    }
  });
  it('la pierre change de ton d\'un immeuble à l\'autre', () => {
    for (const q of FRONTS.slice(2)) {
      const l = second.map(p => [...vers(q, p), p[2]]).filter(p => Math.abs(p[1]) < 0.5 && p[2] > 5).map(p => p[0]), de = s => l.some(x => x > s && x < s + 3);
      let change = 0; for (let s = 3; s + 6 < long(q); s += 3) if (de(s) !== de(s + 3)) change++;
      expect(change, q[0]).toBeGreaterThanOrEqual(2);
    }
  });
  it('une devanture par commerce, au nu d\'une façade, sans que deux se recouvrent', () => {
    expect(constructeur).toBe('boutiques_montmartre');
    const c = style.commerces; expect(new Set(c.map(q => q[2])).size).toBe(c.length); expect(c.length).toBe(37);
    c.forEach(([[x, y], w, cle], i) => c.slice(i + 1).forEach(([[u, v], l, autre]) => expect(Math.hypot(u - x, v - y), `${cle} et ${autre}`).toBeGreaterThanOrEqual((w + l) / 2 - 0.02)));
  });
  it('aucune barrière basse le long des façades de la rue Vivienne', () => {
    // la barrière qui ferme la rue, en travers, touche le mur nord à 38,6 m : seule sa borne y reste
    for (const [q, fin] of [[['Vivienne, sud', -1, 134.4, 243.5, 68.4, 289.0], 80], [['Vivienne, nord', -1, 74.1, 299.4, 134.8, 257.7], 38]]) {
      const l = mobilier.map(p => [...vers(q, p), p[2]]).filter(p => p[0] > 1 && p[0] < fin && p[1] < -0.3 && p[1] > -1.6 && p[2] > 0.4 && p[2] < 1.4);
      expect(l.map(p => +p[0].toFixed(1)), q[0]).toEqual([]);
    }
  });
});

const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun');
const python = code => { const r = spawnSync('python3', ['-c', `import json, sys, types
sys.path[:0] = [sys.argv[1], sys.argv[1] + '/../../map']
import numeros
${code}`, commun], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); expect(r.stderr).toBe(''); return JSON.parse(r.stdout); };
describe.skipIf(!outils)('T873 : la liste et `numeros/`', () => {
  it('deux devantures voisines n\'ont ni le même métier ni la même teinte, deux maisons voisines pas le même dessin', () => {
    const r = python(`import boutiques_montmartre as M
print(json.dumps([[r, [[q[5], str(M.BO.BOUTIQUES[q[3]]['c']) + str(M.BO.BOUTIQUES[q[3]]['store'])] for q in sorted(M.LISTE, key=lambda q: q[1]) if q[0] == r], [q[1:3] for q in M.MAISONS[r]]] for r in M.NUS]))`);
    for (const [rive, boutiques, maisons] of r) {
      boutiques.slice(1).forEach((q, i) => { expect(q[0], `${rive}, ${i}`).not.toBe(boutiques[i][0]); expect(q[1], `${rive}, ${i}`).not.toBe(boutiques[i][1]); });
      maisons.slice(1).forEach((q, i) => expect(q, `${rive}, ${i}`).not.toEqual(maisons[i]));
    }
  });
  it('le dessin d\'un numéro remplace la devanture ordinaire, et chaque lieu ne charge que ses fichiers', () => {
    const r = python(`import pathlib, tempfile
vu, vrai, d = [], numeros.charger, tempfile.mkdtemp()
for f, lieu, cle in (('italiens_003.py', 'capucines', 'ita3-x'), ('montmartre_italiens_003.py', 'montmartre', 'mita3-jeux')):
    pathlib.Path(d, f).write_text("LIEU = %r\\nFACADES = {%r: lambda F, s0, s1, H: F.vu.append('propre')}\\nLOIN = {%r: ((0.0, None, 0.0, (1, 2, 3)),)}\\ndef images(): return {}\\n" % (lieu, cle, cle))
numeros.charger = lambda lieu: vrai(lieu, d)
import boutiques_montmartre as M
class F:
    vu = vu
    def __init__(self, *a): pass
    def pan(self, *a): pass
    def boutique(self, s0, s1, H, cle, pierre): vu.append(cle)
M.Devanture = M.BL.Devanture = F; M.DO.loin = lambda *a: None
B = M.Boutiques.__new__(M.Boutiques); B.vus = set(); B.E = {1: None, -1: types.SimpleNamespace(O=None)}; B.loin = None
B.poser((17.7, 66.4, 17.5, 180.8, -1.0, 0.0), [(67.0, 91.0, 3.6, 'mita3-jeux'), (0.8, 9.2, 3.6, 'mita9-banque')], False)
print(json.dumps([vu, [f for f, _ in vrai('capucines', d).fichiers], sorted(M.NU.facades)]))`);
    expect(r).toEqual([['propre', 'mita9-banque'], ['italiens_003.py'], ['mita3-jeux']]);
  });
});
