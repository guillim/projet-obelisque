// Mesures communes aux essais des mouvements capturés (T1471, T1494), sur des os et une peau posés par le vrai code de pose. Aucun navigateur.
import type * as THREE from 'three';
import type { Banc } from './banc-pose';
import { peau, profondeur, type Corps } from './peau-calin';

const BRAS = new Set([7, 8, 9, 11, 12, 13]);
/** Une image posée : instant, nom du mouvement, os dans le monde (x, hauteur, z). */
export interface Posee { t: number; m: string; os: number[][] }
/** Chemin parcouru au sol (cm) par le point d'appui de chaque pied posé : tant que sa cheville ou l'avant du pied reste à moins de 1 cm de sa
 *  hauteur posée pendant 0,12 s au moins (un pied lancé qui frôle le sol n'est pas un appui) ; les 2 images du bord ne comptent pas. */
export function glisse(E: Posee[], hz: number): { nb: number; moyen: number; max: number; ou: string } {
  const os = [16, 17, 20, 21], bas = os.map(q => Math.min(...E.map(e => e.os[q][1]))), v: number[] = []; let ou = '', max = 0;
  for (const p of [0, 2]) { const pose = E.map(e => [p, p + 1].some(a => e.os[os[a]][1] < bas[a] + 0.01));
    for (let k = 0; k < E.length; k++) { if (!pose[k]) continue; let z = k; while (z + 1 < E.length && pose[z + 1]) z++;
      if (z - k >= 0.12 * hz) { let m = 0; for (let j = k + 3; j < z - 1; j++) m += 100 * Math.min(...[p, p + 1].map(a => Math.hypot(E[j].os[os[a]][0] - E[j - 1].os[os[a]][0], E[j].os[os[a]][2] - E[j - 1].os[os[a]][2]))); v.push(m); if (m > max) { max = m; ou = `${E[k].m} ${E[k].t.toFixed(2)} a ${E[z].t.toFixed(2)}`; } }
      k = z; } }
  return { nb: v.length, moyen: v.reduce((a, x) => a + x, 0) / v.length, max, ou };
}
/** Pour la personne i : combien (cm) sa main et son avant-bras gauches, puis les droits, entrent dans son corps, à la pose qu'on vient de poser (sonde b.J). */
export function brasDans(b: Banc, i: number): () => number[] {
  const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), ma: number[] = [], tri: number[] = [], vus = new Set<string>();
  for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
  b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return; const x = me.geometry.index!.array, D = me.geometry.drawRange, fin = Math.min(x.length, D.start + D.count); for (let k = D.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
  for (let s = 0; s < nv; s++) if ([8, 9, 12, 13].includes(dom[s])) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 40)).join(); if (!vus.has(k)) { vus.add(k); ma.push(s); } }
  const C = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), i, m: new Float32Array(pos.length) } as unknown as Corps;
  const { groupes, loin } = paquets(C);
  return () => { peau(C, b.J, 0, 0, 0); groupes(); const f = [0, 0]; for (const v of ma) { const x = C.m[v * 3], y = C.m[v * 3 + 1], z = C.m[v * 3 + 2]; if (loin(x, y, z)) continue; const c = dom[v] < 10 ? 0 : 1; f[c] = Math.max(f[c], 100 * profondeur(x, y, z, C)[0]); } return f; };
}
/** Tri rapide des points qui sont dehors : l'enroulement de `profondeur`, où un groupe de triangles éloigné compte pour un seul. Un point qui
 *  n'est pas nettement dehors (moins de 0,3 de la borne) passe par le calcul exact : le chiffre rendu est toujours celui de `profondeur`. */
function paquets(C: Corps): { groupes: () => void; loin: (x: number, y: number, z: number) => boolean } {
  const { m, pos } = C, src = C.tri, G: number[][] = [], mil = (k: number, a: number): number => pos[src[k] * 3 + a] + pos[src[k + 1] * 3 + a] + pos[src[k + 2] * 3 + a];
  const coupe = (l: number[]): void => { if (l.length <= 24) { G.push(l); return; }
    const e = [0, 1, 2].map(a => { let d = 1e9, f = -1e9; for (const k of l) { const v = mil(k, a); d = Math.min(d, v); f = Math.max(f, v); } return f - d; }), a = e.indexOf(Math.max(...e));
    l.sort((p, q) => mil(p, a) - mil(q, a)); coupe(l.slice(0, l.length >> 1)); coupe(l.slice(l.length >> 1)); };
  coupe(Array.from({ length: src.length / 3 }, (_, k) => k * 3));
  // par groupe : centre, rayon au carré, somme des aires orientées
  const g = new Float64Array(G.length * 7);
  const groupes = (): void => G.forEach((l, n) => { let x = 0, y = 0, z = 0, r = 0, nx = 0, ny = 0, nz = 0;
    for (const k of l) for (let j = 0; j < 3; j++) { const v = src[k + j] * 3; x += m[v]; y += m[v + 1]; z += m[v + 2]; } x /= l.length * 3; y /= l.length * 3; z /= l.length * 3;
    for (const k of l) { const a = src[k] * 3, b = src[k + 1] * 3, c = src[k + 2] * 3, ux = m[b] - m[a], uy = m[b + 1] - m[a + 1], uz = m[b + 2] - m[a + 2], vx = m[c] - m[a], vy = m[c + 1] - m[a + 1], vz = m[c + 2] - m[a + 2];
      nx += (uy * vz - uz * vy) / 2; ny += (uz * vx - ux * vz) / 2; nz += (ux * vy - uy * vx) / 2; for (const v of [a, b, c]) r = Math.max(r, (m[v] - x) ** 2 + (m[v + 1] - y) ** 2 + (m[v + 2] - z) ** 2); }
    g.set([x, y, z, r, nx, ny, nz], n * 7); });
  const loin = (px: number, py: number, pz: number): boolean => { let om = 0;
    for (let n = 0; n < G.length; n++) { const o = n * 7, x = g[o] - px, y = g[o + 1] - py, z = g[o + 2] - pz, d = x * x + y * y + z * z;
      if (d > 6 * g[o + 3]) { om += (x * g[o + 4] + y * g[o + 5] + z * g[o + 6]) / (2 * d * Math.sqrt(d)); continue; }
      for (const k of G[n]) { const a = src[k] * 3, b = src[k + 1] * 3, c = src[k + 2] * 3, ax = m[a] - px, ay = m[a + 1] - py, az = m[a + 2] - pz, bx = m[b] - px, by = m[b + 1] - py, bz = m[b + 2] - pz, cx = m[c] - px, cy = m[c + 1] - py, cz = m[c + 2] - pz;
        const la = Math.sqrt(ax * ax + ay * ay + az * az), lb = Math.sqrt(bx * bx + by * by + bz * bz), lc = Math.sqrt(cx * cx + cy * cy + cz * cz);
        om += Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb); } }
    return Math.abs(om) < Math.PI - 0.3; };
  return { groupes, loin };
}
