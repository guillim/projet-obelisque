// Banc du câlin sur la peau (T241, B188) : deux corps posés comme dans le jeu (règle de shared/hug.ts), leurs maillages déplacés avec leurs
// quatre os par sommet, et la profondeur à laquelle la peau de l'avant-bras de l'un entre dans les vêtements de l'autre. Aucun navigateur.
import * as THREE from 'three';
import * as REGLE from '@shared/hug';
import type { Banc } from './banc-pose';

const NB = 22, AVANT = [8, 12], MAINS = [9, 13];
export interface Fond { prof: number; /** os du vêtement traversé le plus profondément */ os: number; bras: 'dessus' | 'dessous'; nb: number;
  /** place de la main (os du poignet) : écart latéral à la colonne de l'autre et hauteur sous son épaule ; coude : écart en dehors de sa propre épaule (m) */ colonne: number; sous: number; coude: number }

/** Page factice : etreinte.mjs (contrôles du navigateur) joué sur le banc, mêmes mesures, mêmes seuils. */
export const pageDe = (b: Banc) => {
  const g = globalThis as unknown as { window?: Record<string, unknown> }; g.window ??= {};
  (g.window as Record<string, unknown>).__game = { people: b.P, hugRegle: REGLE };
  return { evaluate: async (f: (a: unknown) => unknown, a?: unknown) => f(a) };
};

export type Corps = { i: number; pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number>; dom: Uint8Array; R: number[]; tri: Uint32Array; av: number[][]; m: Float32Array };
const corps = new Map<unknown, Omit<Corps, 'i' | 'm'>>();
/** Corps affiché pour la personne i : os dominant de chaque sommet, triangles du niveau proche sans avant-bras ni main, sommets des avant-bras. */
function lire(b: Banc, i: number): Corps {
  const { pos, bi, bw } = b.P.maillage(i); let c = corps.get(pos);
  if (!c) {
    const nv = pos.length / 3, dom = new Uint8Array(nv), av: number[][] = [[], []], tri: number[] = [];
    for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
    b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return;
      const x = me.geometry.index!.array; for (let k = 0; k < x.length; k += 3) if (![...AVANT, ...MAINS].includes(dom[x[k]])) tri.push(x[k], x[k + 1], x[k + 2]); });
    const vus = new Set<string>();
    for (let s = 0; s < nv; s++) for (const e of [0, 1]) if (dom[s] === AVANT[e]) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 100)).join(); if (!vus.has(k)) { vus.add(k); av[e].push(s); } }
    c = { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), av }; corps.set(pos, c);
  }
  return { ...c, i, m: new Float32Array(pos.length) };
}
/** Maillage posé, dans le monde (la sonde vient d'être écrite par people.pose). */
export function peau(C: Corps, J: Float32Array, x: number, y: number, h: number): void {
  const { pos, bi, bw, R, m } = C, q = Array.from({ length: NB }, (_, k) => new THREE.Quaternion().fromArray(J, NB * 3 + 1 + k * 4)), w = new THREE.Vector3(), c = Math.cos(h), s = Math.sin(h);
  for (let v = 0; v < m.length / 3; v++) {
    let X = 0, Y = 0, Z = 0, W = 0;
    for (let j = 0; j < 4; j++) { const p = bw[v * 4 + j], o = bi[v * 4 + j] * 3; if (!(p > 0)) continue; w.set(pos[v * 3] - R[o], pos[v * 3 + 1] - R[o + 1], pos[v * 3 + 2] - R[o + 2]).applyQuaternion(q[o / 3]); X += p * (w.x + J[o]); Y += p * (w.y + J[o + 1]); Z += p * (w.z + J[o + 2]); W += p; }
    X /= W; Y /= W; Z /= W; m[v * 3] = X * c + Z * s + x; m[v * 3 + 1] = Y; m[v * 3 + 2] = -X * s + Z * c - y;
  }
}
/** Profondeur (m) du point p dans le corps D : 0 dehors (nombre d'enroulement sous un demi), sinon distance au triangle le plus proche. */
const T = new THREE.Triangle(), PT = new THREE.Vector3(), PP = new THREE.Vector3();
export function profondeur(px: number, py: number, pz: number, D: Corps): [number, number] {
  const { m, tri } = D; let om = 0;
  for (let k = 0; k < tri.length; k += 3) {
    const a = tri[k] * 3, b = tri[k + 1] * 3, c = tri[k + 2] * 3;
    const ax = m[a] - px, ay = m[a + 1] - py, az = m[a + 2] - pz, bx = m[b] - px, by = m[b + 1] - py, bz = m[b + 2] - pz, cx = m[c] - px, cy = m[c + 1] - py, cz = m[c + 2] - pz;
    const la = Math.sqrt(ax * ax + ay * ay + az * az), lb = Math.sqrt(bx * bx + by * by + bz * bz), lc = Math.sqrt(cx * cx + cy * cy + cz * cz);
    om += Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb);
  }
  if (Math.abs(om) < Math.PI) return [0, -1];
  let d = 1e9, os = -1; PT.set(px, py, pz);
  for (let k = 0; k < tri.length; k += 3) {
    const a = tri[k] * 3; if (Math.abs(m[a] - px) > 0.2 || Math.abs(m[a + 1] - py) > 0.2) continue;
    T.a.fromArray(m, a); T.b.fromArray(m, tri[k + 1] * 3); T.c.fromArray(m, tri[k + 2] * 3); T.closestPointToPoint(PT, PP); const e = PP.distanceToSquared(PT); if (e < d) { d = e; os = D.dom[tri[k]]; }
  }
  return [Math.sqrt(d), os];
}

/** Position monde de l'os o d'après la sonde J d'une personne en (x, y) au cap h. */
const os = (J: Float32Array, o: number, x: number, y: number, h: number) => { const c = Math.cos(h), s = Math.sin(h), X = J[o * 3], Z = J[o * 3 + 2]; return [X * c + Z * s + x, J[o * 3 + 1], -X * s + Z * c - y]; };
/** Joue le câlin de ia (qui câline) et ib ; aux instants `mes` (s) rend, pour chacun et pour chaque bras, la peau de l'avant-bras dans l'autre. */
export function enlace(b: Banc, ia: number, ib: number, mes: number[], hz = 60, T0 = 100): { s: number; qui: 0 | 1; bras: 0 | 1; fond: Fond }[] {
  const { P, J } = b, { HUG_DIST: F, HUG_NEAR: N, HUG_SIDE: SD, hugNear, HUG_GESTURE_S } = REGLE, A = lire(b, ia), B = lire(b, ib), D0 = 1.2, out: ReturnType<typeof enlace> = [];
  const yS = (C: Corps) => (C.R[22] + C.R[34]) / 2, dH = yS(A) - yS(B); let t = T0, pa = 0, pb = D0, ph = 0, ph2 = 0;
  for (let n = -Math.round(1.5 * hz); n <= Math.round(HUG_GESTURE_S * hz) - 1; n++) {
    const s = n / hz, u = Math.max(0, Math.min(1, s / 0.3)), w = hugNear(Math.max(0, s)), hug = s >= 0; t += 1 / hz;
    const xa = 0.7 * (D0 - F) * u + 0.7 * (F - N) * w, ya = SD / 2 * w, xb = D0 - 0.3 * (D0 - F) * u - 0.3 * (F - N) * w, va = Math.abs(xa - pa) * hz, vb = Math.abs(xb - pb) * hz; pa = xa; pb = xb; ph += va / hz * 4.4; ph2 += vb / hz * 4.4;
    const m = mes.some(x => Math.round(x * hz) === n);
    P.probe(ia); P.pose(ia, { x: xa, y: ya, h: 0, phase: ph, speed: va, hug, avec: ib }, t); const Ja = J.slice(); if (m) peau(A, J, xa, ya, 0);
    P.probe(ib); P.pose(ib, { x: xb, y: -ya, h: Math.PI, phase: ph2, speed: vb, hug, avec: ia }, t); if (m) peau(B, J, xb, -ya, Math.PI);
    if (!m) continue;
    const oa = (o: number) => os(Ja, o, xa, ya, 0), ob = (o: number) => os(J, o, xb, -ya, Math.PI);
    for (const [qui, X, Y, d, moi, lui] of [[0, A, B, dH, oa, ob], [1, B, A, -dH, ob, oa]] as [0 | 1, Corps, Corps, number, typeof oa, typeof oa][]) for (const e of [0, 1] as const) {
      const fond: Fond = { prof: 0, os: -1, bras: d < -0.07 || d <= 0.07 && e === 1 ? 'dessous' : 'dessus', nb: 0, colonne: Math.abs(moi(MAINS[e])[2] - lui(3)[2]), sous: (lui(7)[1] + lui(11)[1]) / 2 - moi(MAINS[e])[1], coude: Math.abs(moi(AVANT[e])[2] - moi(3)[2]) - Math.abs(moi(AVANT[e] - 1)[2] - moi(3)[2]) };
      for (const v of X.av[e]) { const [p, o] = profondeur(X.m[v * 3], X.m[v * 3 + 1], X.m[v * 3 + 2], Y); if (p > 0) fond.nb++; if (p > fond.prof) { fond.prof = p; fond.os = o; } }
      out.push({ s, qui, bras: e, fond });
    }
  }
  P.hide(ia); P.hide(ib); return out;
}
