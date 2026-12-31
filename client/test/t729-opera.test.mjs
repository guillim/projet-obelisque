// T729 : finitions du tour de l'Opéra (B935) sur les vrais paquets, sans écran. Le reste (B934 : la banque reste montée tout le tour) est dans
// `t625-raccord`, et les angles fermés par une borne dans la règle `marche-mur-invisible` de `lieux`.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';

const lire = nom => {
  const f = process.env[`T729_${nom.toUpperCase()}`] ?? new URL(`../public/zones/${nom}-v${ZONES.find(z => z.nom === nom).version}.txt`, import.meta.url);
  const b = inflateSync(Buffer.from(readFileSync(f, 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4); return { d: JSON.parse(b.subarray(8, 8 + n)), o: b.subarray(8 + n) };
};
const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
/** Un attribut d'un maillage, en triplets ; ses indices. */
const attribut = ({ d, o }, nom, cle) => { const m = d.mailles.find(q => q.nom === nom), [de, n, t] = m.att[cle], b = o.subarray(de, de + 4 * n), v = m.plans ? remettre(b, 4 * t) : b; return Array.from({ length: n / t }, (_, i) => Array.from({ length: t }, (_, k) => v.readFloatLE(4 * (i * t + k)))); };
const indices = ({ d, o }, nom) => { const m = d.mailles.find(q => q.nom === nom), t = m.u32 ? 4 : 2, b = o.subarray(m.idx[0], m.idx[0] + t * m.idx[1]), v = m.plans ? remettre(b, t) : b; return Array.from({ length: m.idx[1] }, (_, i) => (t === 4 ? v.readUInt32LE(4 * i) : v.readUInt16LE(2 * i))); };
const G = lire('garnier'), O = lire('opera');
// direction du soleil du jeu (`VERS_SOLEIL`, tools/map/zones_outils.py), en repère de rendu (x, haut, -y)
const SOLEIL = [-0.793, 0.507, 0.336];

describe('T729 : finitions de l\'Opéra', () => {
  it('le flanc du perron suit ses marches : une joue par marche de chaque côté, plus un seul pan penché', () => {
    const P = attribut(G, 'garnier-palais', 'position'), I = indices(G, 'garnier-palais'), T = [];
    for (let i = 0; i < I.length; i += 3) {
      const q = [P[I[i]], P[I[i + 1]], P[I[i + 2]]], u = q[1].map((v, k) => v - q[0][k]), w = q[2].map((v, k) => v - q[0][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n), h = q.map(p => p[1]);
      if (l > 1e-6 && Math.abs(n[1]) / l < 0.01) T.push({ n: [n[0] / l, n[2] / l], bas: Math.min(...h), haut: Math.max(...h) });
    }
    // les contremarches donnent le front ; un flanc lui est perpendiculaire et part du sol
    const front = T.find(t => Math.abs(t.bas - 0.2) < 0.01 && Math.abs(t.haut - 0.4) < 0.01).n, flanc = T.filter(t => t.bas < 0.01 && Math.abs(t.n[0] * front[0] + t.n[1] * front[1]) < 0.02);
    for (let k = 1; k <= 7; k++) expect(flanc.filter(t => Math.abs(t.haut - 0.2 * k) < 0.01).length, `joues de ${(0.2 * k).toFixed(1)} m`).toBe(4);
  });

  it('les vitres du palais ne renvoient plus l\'éclat du soleil : rugosité d\'au moins 0,7 où le masque est du verre', () => {
    const t = G.d.tex.find(q => q.nom === 'garnier-m'), n = t.l * t.h, plan = k => G.o.subarray(t.o[0] + k * n, t.o[0] + (k + 1) * n), rug = plan(1), metal = plan(2), verre = [...metal.keys()].filter(i => metal[i] >= 119);
    expect(verre.length).toBeGreaterThan(200); expect(Math.min(...verre.map(i => rug[i])) / 255).toBeGreaterThan(0.7);
  });

  it('la banque : aucune face du matériau de l\'ombre ne prend le vrai soleil en plus', () => {
    const N = attribut(O, 'opera-est-ombre', 'normal'); expect(N.length).toBeGreaterThan(500);
    expect(N.filter(n => n[0] * SOLEIL[0] + n[1] * SOLEIL[1] + n[2] * SOLEIL[2] > 0.31).length).toBe(0);
  });
});
