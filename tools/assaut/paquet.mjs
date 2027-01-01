// Décor de l'Assaut (T1433) : écriture du paquet. Taille (4 octets) + deflate( longueur d'en-tête (4) + en-tête JSON + sections ), en base64, comme les autres zones.
import { deflateSync } from 'node:zlib';
import { NOMS, MATIERES } from './matieres.mjs';

/** Entiers de 16 bits : écart au précédent de même rang, puis octets bas et octets hauts séparés. */
export function seize(A, rang) { const n = A.length, o = new Uint8Array(2 * n), q = n / rang; for (let k = 0; k < rang; k++) { let p = 0; for (let i = 0; i < q; i++) { const v = A[i * rang + k], d = (v - p) & 65535; p = v; o[k * q + i] = d & 255; o[n + k * q + i] = d >> 8; } } return o; }
const huit = (A, rang) => { const n = A.length, o = new Uint8Array(n), q = n / rang; for (let k = 0; k < rang; k++) { let p = 0; for (let i = 0; i < q; i++) { const v = A[i * rang + k]; o[k * q + i] = (v - p) & 255; p = v; } } return o; };
/** Rend { texte, sections, brut }. `poses` : sortie de `decouper` ; `plus` : sections toutes faites ; `tete` : champs de l'en-tête. */
export function ecrire(poses, plus, tete) {
  const M = [...new Set(poses.map(p => p.m))], modeles = [], P = [], N = [], U = [], C = [], F = [], T = [], W = [], I = [];
  for (const m of M) {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let v = 0; v < m.p.length; v++) { a[v % 3] = Math.min(a[v % 3], m.p[v]); b[v % 3] = Math.max(b[v % 3], m.p[v]); }
    const e = Math.max(...b.map((v, k) => v - a[k]), 1e-3) / 65535; modeles.push([m.nv, m.i.length, ...a.map(v => +v.toFixed(5)), e]);
    for (let v = 0; v < m.p.length; v++) P.push(Math.round((m.p[v] - a[v % 3]) / e)); for (const v of m.n) N.push(Math.round(v * 127) & 255);
    // les matières se répètent : on retire le tour entier, feuille par feuille, pour tenir sur 16 bits
    const dec = m.feuilles.map(() => [1e9, 1e9]); for (let v = 0; v < m.nv; v++) for (const k of [0, 1]) dec[m.ch[v]][k] = Math.min(dec[m.ch[v]][k], m.uv[2 * v + k]);
    for (let v = 0; v < m.nv; v++) { const f = m.feuilles[m.ch[v]]; for (const k of [0, 1]) { const u = Math.round((m.uv[2 * v + k] - Math.floor(dec[m.ch[v]][k])) * 1024); if (u < 0 || u > 65535) throw new Error('matière trop étalée : ' + m.nom + ' ' + u); U.push(u); } C.push(Math.round(Math.min(1, m.cu[2 * v] / f.l) * 65535), Math.round(Math.min(1, m.cu[2 * v + 1] / f.h) * 65535)); F.push(m.ch[v]); T.push(m.m[v]); W.push(Math.max(0, Math.min(255, Math.round(m.w[v])))); }
    for (const v of m.i) I.push(v);
  }
  const f32 = Float32Array.from(poses.flatMap(p => [p.x, p.y, p.z, p.cap, ...p.e, p.clair])), R = poses.flatMap(p => p.rects.flat());
  const sections = { p: seize(P, 3), n: huit(N, 3), uv: seize(U, 2), cu: seize(C, 2), ch: seize(F, 1), m: huit(T, 1), w: Uint8Array.from(W), i: seize(I, 1), poses: new Uint8Array(f32.buffer), de: seize(poses.flatMap(p => [M.indexOf(p.m), p.bloc + 256 * p.rang]), 2), rects: seize(R, 4), ...plus };
  const t = { ...tete, modeles, poses: poses.length, sections: {} }; let o = 0; for (const [k, v] of Object.entries(sections)) { t.sections[k] = [o, v.length]; o += v.length; }
  const j = Buffer.from(JSON.stringify(t)), l = Buffer.alloc(4); l.writeUInt32LE(j.length); const brut = Buffer.concat([l, j, ...Object.values(sections).map(v => Buffer.from(v.buffer, v.byteOffset, v.length))]), g = Buffer.alloc(4); g.writeUInt32LE(brut.length);
  return { texte: Buffer.concat([g, deflateSync(brut, { level: 9 })]).toString('base64'), sections: Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, [v.length, deflateSync(v, { level: 9 }).length]])), brut: brut.length };
}
