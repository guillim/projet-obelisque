// Décor de l'Assaut (T1433) : contrôle du dessin contre les boîtes de la carte, et pire vue. node tools/assaut/controle.mjs
// 1. Des rayons horizontaux partent d'endroits libres, de 0,3 à 2,2 m : la première boîte et le premier triangle doivent être à la même distance.
// 2. Depuis chaque case de la carte, huit directions : triangles et appels des blocs gardés (liste cuite, champ de la caméra, petits objets de loin).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BOITES, EMPRISE } from '../../shared/assaut/carte.ts';
import { construire } from './scene.mjs';
import { arbre, lanceur } from './rayons.mjs';
import { BLOCS, POCHOIRS, decouper } from './blocs.mjs';
import { NOMS } from './matieres.mjs';
import { hasard } from './fabrique.mjs';

const S = construire(); for (const m of S.modeles) { m.matDe = []; for (let v = 0; v < m.nv; v++) m.matDe[m.ch[v]] = m.m[v]; }
const poses = decouper(S, S.poses.map(p => p.m.feuilles.map(() => [0, 0, 1, 1]))), h = hasard(5), P = [], noms = [], B = BLOCS.map(() => ({ b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], n: [0, 0, 0] }));
for (const p of poses) {
  const m = p.m, c = Math.cos(p.cap), s = Math.sin(p.cap), b = B[p.bloc], n = m.i.length / 3; b.n[p.rang] += n;
  for (const v of m.i) { const x = m.p[3 * v] * p.e[0], y = m.p[3 * v + 1] * p.e[1], q = [p.x + x * c - y * s, p.y + x * s + y * c, p.z + m.p[3 * v + 2] * p.e[2]]; for (let k = 0; k < 3; k++) { b.b[k] = Math.min(b.b[k], q[k]); b.b[k + 3] = Math.max(b.b[k + 3], q[k]); } if (p.bloc !== POCHOIRS) P.push(...q); }
  if (p.bloc !== POCHOIRS) for (let t = 0; t < n; t++) noms.push(m.nom + '/' + NOMS[m.m[m.i[3 * t]]]);
}
const L = lanceur(arbre(Float64Array.from(P))), dans = (x, y, z, e = 0.3) => BOITES.some(b => x > b.x0 - e && x < b.x1 + e && y > b.y0 - e && y < b.y1 + e && z > b.z0 && z < b.z1);
const boite = (x, y, z, dx, dy) => { let r = 1e9, q = null; for (const b of BOITES) { if (z < b.z0 || z > b.z1) continue; const a = (b.x0 - x) / dx, c = (b.x1 - x) / dx, d = (b.y0 - y) / dy, e = (b.y1 - y) / dy, t0 = Math.max(Math.min(a, c), Math.min(d, e)), t1 = Math.min(Math.max(a, c), Math.max(d, e)); if (t1 > Math.max(t0, 0) && t0 > 0 && t0 < r) { r = t0; q = b; } } return [r, q]; };
const nb = +(process.argv[2] ?? 30000), faux = new Map(); let faits = 0;
while (faits < nb) {
  const x = EMPRISE.x0 + h() * (EMPRISE.x1 - EMPRISE.x0), y = EMPRISE.y0 + h() * (EMPRISE.y1 - EMPRISE.y0), z = 0.3 + 1.9 * h(); if (dans(x, y, z) || dans(x, y, 0.5) || dans(x, y, 1.5)) continue;
  const w = h() * 2 * Math.PI, dx = Math.cos(w), dy = Math.sin(w), [d, b] = boite(x, y, z, dx, dy); if (!b) continue; faits++;
  const l = L.coup(x, y, z, dx, dy, 0, 400, false), t = l < 0 ? 1e9 : l; if (Math.abs(t - d) <= 0.25) continue;
  const k = t < d ? `dessiné sans boîte : ${noms[L.t]}` : `boîte sans dessin : ${b.genre} ${b.nom ?? ''} [${b.x0.toFixed(1)}, ${b.y0.toFixed(1)}, ${b.z0.toFixed(1)}]`, a = faux.get(k) ?? [0, 0, '']; a[0]++; if (Math.abs(t - d) > a[1]) { a[1] = Math.abs(t - d); a[2] = [x + dx * Math.min(t, d), y + dy * Math.min(t, d), z].map(v => v.toFixed(1)).join(' '); } faux.set(k, a);
}
const total = [...faux.values()].reduce((a, v) => a + v[0], 0); console.log(`rayons : ${total} écarts de plus de 25 cm sur ${nb}, soit ${(total / nb * 100).toFixed(2)} %`);
for (const [k, a] of [...faux].sort((p, q) => q[1][0] - p[1][0]).slice(0, 22)) console.log(`  ${a[0]} × ${k}, au pire ${a[1].toFixed(2)} m en ${a[2]}`);

// faces à l'envers : dans toutes les directions, la première feuille touchée doit montrer son endroit
const envers = new Map(); for (let k = 0; k < nb; ) {
  const x = EMPRISE.x0 + h() * (EMPRISE.x1 - EMPRISE.x0), y = EMPRISE.y0 + h() * (EMPRISE.y1 - EMPRISE.y0), z = 1 + 0.8 * h(); if (dans(x, y, z) || dans(x, y, 0.5)) continue; k++;
  const w = h() * 2 * Math.PI, s = h() * 1.6 - 0.8, c = Math.sqrt(1 - s * s), dx = Math.cos(w) * c, dy = Math.sin(w) * c, t = L.coup(x, y, z, dx, dy, s, 400, false); if (t < 0 || !L.dos) continue;
  const a = envers.get(noms[L.t]) ?? [0, [x, y, z], [x + dx * t, y + dy * t, z + s * t]]; a[0]++; envers.set(noms[L.t], a);
}
console.log('faces à l’envers vues : ' + ([...envers].sort((p, q) => q[1][0] - p[1][0]).slice(0, 12).map(([k, [n, a, b]]) => `\n  ${n} × ${k}, de ${a.map(v => v.toFixed(1)).join(' ')} vu en ${b.map(v => v.toFixed(1)).join(' ')}`).join('') || 'aucune'));

// pire vue : la liste cuite est relue dans le paquet
const o = Buffer.from(readFileSync(new URL('../../client/public/zones/assaut-decor-v1.txt', import.meta.url), 'utf8'), 'base64'), brut = inflateSync(o.subarray(4)), n = brut.readUInt32LE(0), tete = JSON.parse(brut.subarray(4, 4 + n).toString()), [deb, lon] = tete.sections.vis, vis = new Uint32Array(new Uint8Array(brut.subarray(4 + n + deb, 4 + n + deb + lon)).buffer), [CASE, NX, NY, X0, Y0] = tete.cases;
// mêmes distances que le client
const [LOIN, TRAVERS] = ['LOIN', 'TRAVERS'].map(k => +readFileSync(new URL('../../client/src/assaut/decor/blocs.ts', import.meta.url), 'utf8').match(new RegExp(`\\b${k} = (\\d+)`))[1]);
const champ = 50 * Math.PI / 180, demi = Math.atan(Math.tan(champ / 2) * 2.17), vues = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + (i + 0.5) * CASE, y = Y0 + (j + 0.5) * CASE; if (Math.abs(x) > 31 || y > 83 || dans(x, y, 1.6, 0)) continue;
  for (let q = 0; q < 16; q++) {
    const w = q * Math.PI / 8; let tri = 0, ap = 2;
    B.forEach((b, k) => { if (!(vis[j * NX + i] >>> k & 1) || !b.n[0]) return; for (const s of [-1, 1]) { const a = w + s * (demi + Math.PI / 2), nx = -Math.cos(a), ny = -Math.sin(a); if (Math.max((b.b[0] - x) * nx, (b.b[3] - x) * nx) + Math.max((b.b[1] - y) * ny, (b.b[4] - y) * ny) < 0) return; }
      const d = Math.hypot(Math.max(b.b[0] - x, 0, x - b.b[3]), Math.max(b.b[1] - y, 0, y - b.b[4])); tri += b.n[0] + (d < LOIN || (Math.abs(y) < 41 && (Math.abs(x) > 26.4 || (Math.abs(y) > 36.4 && d < TRAVERS))) ? b.n[1] : 0) + (d < LOIN ? b.n[2] : 0); ap++; });
    vues.push([tri, ap, x, y, q * 22.5]);
  }
}
vues.sort((a, b) => b[0] - a[0]); console.log('blocs :', BLOCS.map((b, i) => `${b} ${B[i].n.join('+')}`).join(', ')); console.log('pires vues (triangles, appels, x, y, cap) :', vues.filter((_, i) => i % 12 === 0).slice(0, 8).map(v => v.join(' ')).join(' | '), '; appels au plus', Math.max(...vues.map(v => v[1])), '; médiane', vues[vues.length >> 1][0]);
