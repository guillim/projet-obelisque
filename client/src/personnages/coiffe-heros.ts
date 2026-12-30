// Mèches des joueurs vus de près (T1125) : des cartes étroites et courbes plantées sur le crâne, du même maillage découpé que le duvet
// (meches.ts) : aucun appel de dessin de plus, aucune texture. Elles séparent les cheveux en mèches, donnent un contour irrégulier et
// un peu d'épaisseur. Un promeneur du même modèle ne les a pas : le nuanceur les replie (code de motif sous 7).
// Une carte se reconnaît à ses UV, hors de l'atlas : u = 2 + rang + travers (0,02 à 0,98), v = 2 + avancée (0 racine, 1 pointe).
import type { Proche } from './proches';
import { CENTRE_TETE } from './meches';
import { B } from './squelette';

type V = [number, number, number];
const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], pt = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = Math.sqrt(pt(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Par rang de modèle (h1, f1) : nombre de cartes du crâne et du chignon, longueur et largeur (m), hauteur de la pointe au-dessus du crâne (m), écart de direction (rad). */
export const COIFFE_HEROS: Record<number, { crane: number; chignon: number; long: [number, number]; large: [number, number]; leve: [number, number]; ecart: number; epi: V }> = {
  0: { crane: 130, chignon: 0, long: [0.038, 0.072], large: [0.018, 0.031], leve: [0.004, 0.019], ecart: 0.55, epi: [-0.55, 0.83, 0.08] },
  1: { crane: 80, chignon: 40, long: [0.035, 0.07], large: [0.012, 0.021], leve: [0.001, 0.01], ecart: 0.3, epi: [-0.62, 0.78, 0] },
};
const SEG = 2;

/** Le modèle avec ses mèches de joueur, à la fin de la liste découpée (`sans` : longueur de la liste sans elles) ; `racine` : place dans l'atlas d'où elles prennent leur couleur. */
export function mechesHeros(m: Proche, rang: number): { mod: Proche; racine: [number, number]; sans: number } | null {
  const o = COIFFE_HEROS[rang], coupe = m.listes.findIndex(l => l.coupe); if (!o || coupe < 0) return null;
  const c: V = [m.joints[B.head].x, m.joints[B.head].y + CENTRE_TETE, m.joints[B.head].z], T = m.listes.find(l => !l.coupe)!.idx[0], P = (i: number): V => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], N = (i: number): V => [m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]];
  // cuir chevelu : les triangles de la tête au-dessus du front et derrière les oreilles
  const tri: [number, number, number, number][] = []; let aire = 0, haut = -1, y1 = -1;
  for (let j = 0; j < T.length; j += 3) { const t = [T[j], T[j + 1], T[j + 2]]; if (!t.every(i => m.uv[i * 2 + 1] > 0.6667 && m.uv[i * 2] < 0.5)) continue;
    const g: V = [0, 1, 2].map(k => (P(t[0])[k] + P(t[1])[k] + P(t[2])[k]) / 3 - c[k]) as V, n = croix(plus(P(t[1]), P(t[0]), -1), plus(P(t[2]), P(t[0]), -1)), a = Math.sqrt(pt(n, n)) / 2;
    const cuir = g[0] > 0.03 ? g[1] > 0.075 : g[0] > -0.03 ? g[1] > 0.02 : g[1] > -0.045;
    if (!cuir || pt(unit(n), unit(g)) < 0.1) continue;
    tri.push([t[0], t[1], t[2], aire += a]); const v = Math.abs(g[0] + 0.03) + Math.abs(g[2]) - g[1]; if (haut < 0 || v < y1) { y1 = v; haut = t[0]; } }
  if (!tri.length) return null;
  let g0 = 0x51f15e; const al = () => { g0 = Math.imul(g0 ^ g0 >>> 15, g0 | 1); g0 ^= g0 + Math.imul(g0 ^ g0 >>> 7, g0 | 61); return ((g0 ^ g0 >>> 14) >>> 0) / 4294967296; }, entre = (r: readonly number[]) => r[0] + (r[1] - r[0]) * al();
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ix: number[] = [], n0 = m.pos.length / 3; let k = 0;
  // une carte : `p` racine, `n` dehors, `d` direction ; `centre`, `r` : la surface qu'elle suit
  const carte = (p: V, n: V, d: V, long: number, large: number, leve: number, centre: V, tombe = 0) => {
    let q = plus(p, n, 0.0005), nn = n, dd = d; const w = croix(n, d), r0 = Math.sqrt(pt(plus(p, centre, -1), plus(p, centre, -1))), courbe = (al() - 0.5) * 0.5;
    for (let s = 0; s <= SEG; s++) { const u = s / SEG, l = large * (1 - 0.45 * u) / 2, base = n0 + pos.length / 3;
      for (const b of [-1, 1]) { pos.push(...plus(q, w, b * l)); nrm.push(...unit(plus(nn, w, b * 0.35))); uv.push(2 + k + (b < 0 ? 0.02 : 0.98), 2 + u); }
      if (s < SEG) { ix.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        q = plus(q, dd, long / SEG); q[1] -= tombe * (u + 1 / SEG) * long / SEG;
        nn = unit(plus(q, centre, -1)); const h = r0 + leve * (s + 1) / SEG, e = Math.sqrt(pt(plus(q, centre, -1), plus(q, centre, -1)));
        // elle garde la hauteur du crâne à sa racine, plus sa levée : jamais dedans, au pire un peu au-dessus
        if (tombe === 0) q = plus(q, nn, Math.max(-0.002, h - e) * 0.8);
        dd = unit(plus(plus(dd, nn, -pt(dd, nn)), w, courbe / SEG)); } }
    k++; };
  const epi = unit(o.epi), arriere: V = unit([-0.75, 0.62, 0]);
  // chignon de f1 : son centre autour de celui de la tête, mesuré sur le modèle
  const bun: V = [c[0] - 0.108, c[1] + 0.078, 0];
  for (let j = 0; j < o.crane; j++) {
    const a = al() * aire, t = tri[tri.findIndex(q => q[3] >= a)], u = al(), v = al() * (1 - u), p: V = plus(plus(P(t[0]), plus(P(t[1]), P(t[0]), -1), u), plus(P(t[2]), P(t[0]), -1), v), n = unit(plus(N(t[0]), unit(plus(p, c, -1)), 0.8));
    let d: V = o.chignon ? unit(plus(bun, p, -1)) : unit(plus(p, plus(c, epi, 0.1), -1)); d = unit(plus(d, n, -pt(d, n)));
    const e = (al() + al() - 1) * o.ecart, w = croix(n, d); d = unit([0, 1, 2].map(i => d[i] * Math.cos(e) + w[i] * Math.sin(e)) as V);
    const bas = Math.max(0, Math.min(1, (0.05 - (p[1] - c[1])) / 0.09)); carte(p, n, d, entre(o.long) * (1 - 0.4 * bas), entre(o.large), entre(o.leve) * (1 - 0.5 * bas), c);
  }
  for (let j = 0; j < o.chignon; j++) { const th = al() * 6.283, z = al() * 2 - 1, s = Math.sqrt(1 - z * z), n: V = unit([s * Math.cos(th) - 0.15, z + 0.25, s * Math.sin(th)]), r = 0.035 + 0.006 * al(), p = plus(bun, n, r);
    let d: V = unit(croix(n, arriere)); if (al() < 0.5) d = [-d[0], -d[1], -d[2]]; d = unit(plus(d, [al() - 0.5, al() - 0.5, al() - 0.5], 0.9)); d = unit(plus(d, n, -pt(d, n))); carte(p, n, d, entre([0.03, 0.055]), entre([0.005, 0.011]), entre([0.001, 0.011]), bun); }
  // petites mèches échappées sur la nuque
  if (o.chignon) for (let j = 0; j < 16; j++) { const t = tri.filter(q => P(q[0])[1] - c[1] < -0.012 && P(q[0])[0] < c[0] - 0.03), q = t[Math.floor(al() * t.length)]; if (!q) break; const p = P(q[0]), n = N(q[0]); let d: V = [0, -1, (al() - 0.5) * 0.6]; d = unit(plus(d, n, -pt(d, n))); carte(p, n, d, entre([0.025, 0.045]), 0.006, 0.004, c, 0.4); }
  const nv = pos.length / 3, joindre = (a: Float32Array, b: ArrayLike<number>) => { const r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  if (n0 + nv > 65535) return null;
  const bi = new Float32Array(nv * 4), bw = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) { bi[i * 4] = B.head; bw[i * 4] = 1; }
  const l = m.listes[coupe], t = new Uint16Array(l.idx[0].length + ix.length); t.set(l.idx[0]); t.set(ix, l.idx[0].length);
  return { sans: l.idx[0].length, racine: [m.uv[haut * 2], m.uv[haut * 2 + 1]], mod: { ...m, pos: joindre(m.pos, pos), nrm: joindre(m.nrm, nrm), uv: joindre(m.uv, uv), bi: joindre(m.bi, bi), bw: joindre(m.bw, bw), listes: m.listes.map((x, j) => j === coupe ? { coupe: true, idx: [t, x.idx[1], x.idx[2]] } : x) } };
}
