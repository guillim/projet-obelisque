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
  return () => { peau(C, b.J, 0, 0, 0); const f = [0, 0]; for (const v of ma) { const c = dom[v] < 10 ? 0 : 1; f[c] = Math.max(f[c], 100 * profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]); } return f; };
}
