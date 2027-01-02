// T1451 : la tête détaillée prend place sur le corps d'un joueur. Calcul pur, par tranches (un `yield` rend la main) : normales, brins plantés sur la
// forme, poids des os, maillot fondu dans celui du corps, paupières. Rien n'est refait ensuite : pendant le plan, la carte graphique plie tout seule.
// Les formes dérivent d'ICT-FaceKit (USC Institute for Creative Technologies), licence MIT : public/tex/LICENCES-TEXTURES.md.

export type Nombres = Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
/** Corps au repos du joueur (`People.maillage`). */
export interface Repos { pos: ArrayLike<number>; bi: ArrayLike<number>; bw: ArrayLike<number>; idx: ArrayLike<number> }
/** Os suivis, dans l'ordre de `uOs` (noms de `B`, personnages/os.ts) : la tête d'abord, puis le cou. */
export const OS = ['head', 'neck_01', 'spine_03', 'clavicle_l', 'upperarm_l', 'clavicle_r', 'upperarm_r', 'spine_02'] as const;
/** Du repère de la tête (cm : x vers sa gauche, y en haut, z devant) à celui du corps au repos (m : x devant, y depuis le sol, z vers sa droite). Les trois corps du match ont le même squelette au repos. */
export const CALE = { x: 0.021, y: 1.64 } as const;
/** Centimètres. Le maillot détaillé garde sa forme au col et rejoint la surface du corps plus bas ; il s'arrête là où le tissu du corps reprend. `marge` :
 *  de combien il passe au-dessus. `peau` : du bord du col (cm au-dessus, cm dessous)
 *  à l'endroit où la peau est enfoncée, et de combien. */
export const MAILLOT = { libre: -14.5, pose: -23, bas: -37, large: 24, aisselle: 16, fondu: 3, marge: 0.5, dessous: -0.5, peau: [0.5, -1.2, 1.6] } as const;

const TAU = Math.PI * 2, borne = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const doux = (a: number, b: number, v: number): number => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function unir(a: Float32Array, o: number): void { const l = Math.sqrt(a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2]) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; }

/** Normales et tangentes de la tête, depuis sa forme et ses places de carte ; `ret` : celles que la forme a retouchées (écarts de rang, normales).
 *  `sommet` : 1 quand le sommet en ouvre un nouveau, 0 quand une couture de carte le double. */
export function* reliefs(P: Float32Array, uv: Float32Array, I: Uint16Array, sommet: Uint8Array, retI: Uint16Array, retN: Float32Array): Generator<void, { nor: Float32Array; tan: Float32Array }> {
  const n = P.length / 3, so = new Uint32Array(n), N = new Float32Array(n * 3), nor = new Float32Array(n * 3), tan = new Float32Array(n * 3);
  for (let i = 0, s = 0; i < n; i++) so[i] = s += sommet[i];
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2], u1 = uv[2 * b] - uv[2 * a], v1 = uv[2 * b + 1] - uv[2 * a + 1], u2 = uv[2 * c] - uv[2 * a], v2 = uv[2 * c + 1] - uv[2 * a + 1], s = Math.sign(u1 * v2 - u2 * v1);
    for (let k = 0; k < 3; k++) {
      const x = (k + 1) % 3, y = (k + 2) % 3, pa = P[3 * a + x], qa = P[3 * a + y], z = (P[3 * b + x] - pa) * (P[3 * c + y] - qa) - (P[3 * b + y] - qa) * (P[3 * c + x] - pa), t = ((P[3 * b + k] - P[3 * a + k]) * v2 - (P[3 * c + k] - P[3 * a + k]) * v1) * s;
      N[3 * so[a] + k] += z; N[3 * so[b] + k] += z; N[3 * so[c] + k] += z; tan[3 * a + k] += t; tan[3 * b + k] += t; tan[3 * c + k] += t;
    }
    if (f % 12288 === 0) yield;
  }
  for (let i = 0; i < n * 3; i++) nor[i] = N[3 * so[i / 3 | 0] + i % 3];
  for (let k = 0, r = 0; k < retI.length; k++) { r += retI[k]; for (let c = 0; c < 3; c++) nor[3 * r + c] = retN[3 * k + c]; }
  for (let i = 0; i < n * 3; i += 3) { unir(nor, i); const q = nor[i] * tan[i] + nor[i + 1] * tan[i + 1] + nor[i + 2] * tan[i + 2]; for (let c = 0; c < 3; c++) tan[i + c] -= q * nor[i + c]; unir(tan, i); }
  return { nor, tan };
}

/** Part du cou d'un point de la tête : 0 au crâne et à la mâchoire, 1 à la base du cou ; le menton et la gorge suivent la tête. */
export const partCou = (y: number, z: number): number => 1 - doux(-12.5, -4.5, y + 0.55 * Math.max(0, z - 3));

/** Ce que la peau et le col suivent du cou plutôt que du buste, à cette hauteur : la même part pour les deux, sinon la peau perce le col quand l'épaule monte. */
const suitCou = (y: number): number => doux(-17, -10, y);
/** La peau tout entière sous le maillot ne se dessine pas : elle percerait au bord du tissu. */
export const cachee = (x: number, y: number): boolean => y < -19 || (y < -12 && Math.abs(x) > 10);

/** Ce que les paupières ont à parcourir (rad), par pas d'azimut autour de chaque globe : `haut`, bord de la paupière du haut, `ecart`, jusqu'à celle du bas ;
 *  `milieu` : élévation du milieu de la fente, l'œil droit devant. */
export interface Fentes { haut: Float32Array; ecart: Float32Array; milieu: [number, number] }
const PAS_AZ = 16, AZ = 1.15;
const casier = (az: number): number => (borne(az / AZ, -1, 1) + 1) / 2 * (PAS_AZ - 1);
type Globes = readonly (readonly number[])[];
/** Place d'un point autour de son globe : rang du globe, azimut, élévation, distance en rayons. */
const O = { g: 0, az: 0, el: 0, r: 0 };
function autour(x0: number, y0: number, z0: number, globes: Globes): boolean {
  O.g = x0 > 0 ? 0 : 1; const c = globes[O.g], x = x0 - c[0], y = y0 - c[1], z = z0 - c[2]; if (z <= 0) return false;
  O.r = Math.sqrt(x * x + y * y + z * z) / c[3]; O.az = Math.atan2(x, z); O.el = Math.atan2(y, Math.sqrt(x * x + z * z)); return O.r < 2.2 && Math.abs(O.az) <= AZ;
}
export function fentes(P: Float32Array, globes: Globes): Fentes {
  const haut = new Float32Array(2 * PAS_AZ).fill(9), bas = new Float32Array(2 * PAS_AZ).fill(-9), ecart = new Float32Array(2 * PAS_AZ), milieu: [number, number] = [0, 0], pres: number[][] = [[], []], bord = (): boolean => O.r > 0.85 && O.r < 1.22;
  // le milieu : au plus grand vide entre les points de peau, droit devant le globe
  for (let i = 0; i < P.length; i += 3) if (autour(P[i], P[i + 1], P[i + 2], globes) && bord() && Math.abs(O.az) < 0.25 && Math.abs(O.el) < 0.9) pres[O.g].push(O.el);
  for (let g = 0; g < 2; g++) { const l = pres[g].sort((a, b) => a - b); let vide = 0; for (let k = 1; k < l.length; k++) if (l[k] - l[k - 1] > vide) { vide = l[k] - l[k - 1]; milieu[g] = (l[k] + l[k - 1]) / 2; } }
  for (let i = 0; i < P.length; i += 3) {
    if (!autour(P[i], P[i + 1], P[i + 2], globes) || !bord()) continue;
    const c = O.g * PAS_AZ + Math.round(casier(O.az)); if (O.el > milieu[O.g]) haut[c] = Math.min(haut[c], O.el); else bas[c] = Math.max(bas[c], O.el);
  }
  for (let c = 0; c < 2 * PAS_AZ; c++) { ecart[c] = haut[c] < 2 && bas[c] > -2 ? (haut[c] - bas[c]) * doux(1, 0.8, Math.abs(c % PAS_AZ / (PAS_AZ - 1) * 2 - 1)) : 0; if (haut[c] > 2) haut[c] = milieu[c / PAS_AZ | 0]; }
  // un bord se lit sur des sommets rares : lissé d'un pas à l'autre
  for (const t of [haut, ecart]) for (let g = 0; g < 2; g++) { let av = t[g * PAS_AZ]; for (let k = 1; k < PAS_AZ - 1; k++) { const c = g * PAS_AZ + k, v = t[c]; t[c] = (av + 2 * v + t[c + 1]) / 4; av = v; } }
  return { haut, ecart, milieu };
}
/** Angle (rad) que parcourt ce point quand l'œil se ferme : tout l'écart au bord de la paupière du haut, rien au pli. 0 hors d'elle. */
export function paupiere(x: number, y: number, z: number, f: Fentes, globes: Globes): number {
  if (!autour(x, y, z, globes) || O.el < f.milieu[O.g]) return 0;
  const k = casier(O.az), i = Math.min(PAS_AZ - 2, Math.floor(k)), t = k - i, o = O.g * PAS_AZ + i, h = mix(f.haut[o], f.haut[o + 1], t), e = mix(f.ecart[o], f.ecart[o + 1], t);
  return e * (1 - doux(0.04, 0.5, O.el - h)) * (1 - doux(1.35, 1.95, O.r));
}

/** Unité des points d'un brin (cm), de son rayon (cm), de sa coupe (cm), de l'angle d'un cil (rad) : tout est rangé sur seize bits. */
export const BRIN = { lieu: 32, rayon: 0.02, coupe: 4, cil: 2 } as const;
/** Nombres de seize bits par brin : p0 à p3, la normale et le rayon, puis hasard, creux, coupe, part du cou ou angle du cil. */
export const PAR_BRIN = 20;
/** Les racines sont rangées par rapport à la maille commune (triangle, poids) : une coupe sert à toutes les têtes. `L` : F, W, P, N, G d'une famille. */
export function* planter(total: number, L: { F: Nombres; W: Float32Array; P: Float32Array; N: Float32Array; G: Float32Array }, ind: Uint16Array, pos: Float32Array, nor: Float32Array, tan: Float32Array, coupe: Float32Array | null, cil: ((x: number, y: number, z: number) => number) | null): Generator<void, Int16Array> {
  const o = new Int16Array(total * PAR_BRIN), r = new Float32Array(9), { F, W, P, N, G } = L; let f = 0, q = 0, g = 1, w0 = 0, w1 = 0, w2 = 0, a = 0, b = 0, c = 0;
  const hasard = () => (g = g * 16807 % 2147483647) / 2147483647, s16 = (v: number): number => Math.round(borne(v, -1, 1) * 32767);
  const mel = (t: Float32Array, k: number): void => { for (let j = 0; j < 3; j++) r[k + j] = t[3 * a + j] * w0 + t[3 * b + j] * w1 + t[3 * c + j] * w2; };
  for (let i = 0; i < F.length; i++) {
    f += F[i]; a = ind[3 * f]; b = ind[3 * f + 1]; c = ind[3 * f + 2];
    for (let v = 0, n = Math.round(G[4 * i + 3] * 255); v <= n && q < o.length; v++, q += PAR_BRIN) {
      w1 = W[2 * i]; w2 = W[2 * i + 1]; if (v) { w1 = hasard(); w2 = hasard(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } } w0 = 1 - w1 - w2;
      mel(pos, 0); mel(nor, 3); unir(r, 3); mel(tan, 6); const e = r[6] * r[3] + r[7] * r[4] + r[8] * r[5]; for (let j = 0; j < 3; j++) r[6 + j] -= r[3 + j] * e; unir(r, 6);
      for (let j = 0; j < 3; j++) {
        const x = (j + 1) % 3, y = (j + 2) % 3, B = r[3 + x] * r[6 + y] - r[3 + y] * r[6 + x];
        for (let k = 0; k < 4; k++) o[q + 3 * k + j] = s16((r[j] + r[6 + j] * P[12 * i + 3 * k] + B * P[12 * i + 3 * k + 1] + r[3 + j] * P[12 * i + 3 * k + 2]) / BRIN.lieu);
        o[q + 12 + j] = s16(N[3 * i + j]);
      }
      o[q + 15] = s16(G[4 * i] * 0.01 / BRIN.rayon); o[q + 16] = s16((G[4 * i + 1] + v * 0.371) % 1); o[q + 17] = s16(G[4 * i + 2]);
      o[q + 18] = coupe ? s16((coupe[a] * w0 + coupe[b] * w1 + coupe[c] * w2) / BRIN.coupe) : 0; o[q + 19] = cil ? -s16(cil(r[0], r[1], r[2]) / BRIN.cil) : s16(partCou(r[1], r[2]));
    }
    if (i % 500 === 499) yield;
  }
  return o;
}

/** Le jumeau de `colFoot` (personnages/motifs.ts) : où le corps dessiné porte ce point du col, sa normale dans `n`. */
export function colFoot(p: Float32Array, n: Float32Array, o: number): void {
  const h = p[o + 1] - 1.46, s = p[o + 2] < 0 ? -1 : 1, az = Math.abs(p[o + 2]), b = h > 0.03 ? Math.min(az, mix(0.2, 0.084, doux(0.03, 0.09, h))) : az; if (h < -0.24 || h > 0.2 || az > 0.2) return;
  const w = p[o] >= 0.03 && h <= 0.02 ? doux(-0.24, -0.18, h) * (1 - doux(0.09, 0.12, az)) : 0, x = p[o], z = p[o + 2], k = 0.85 * doux(-0.1, -0.05, h) * (1 - doux(0.1, 0.16, az)), l = Math.sqrt((x + 0.02) ** 2 + 0.0025 + (z * 0.7) ** 2);
  n[o] = mix(mix(n[o], 0.9, w), (x + 0.02) / l, k); n[o + 1] = mix(mix(n[o + 1], 0.3, w), 0.05 / l, k); n[o + 2] = mix(mix(n[o + 2], z * 3, w), z * 0.7 / l, k); unir(n, o);
  const X = mix(x, 0.135 - 0.41 * Math.max(0, h + 0.12) - 1.5 * z * z, w);
  p[o] = h < -0.1 ? X : borne(X, -mix(0.13, 0.08, borne(h / 0.1, 0, 1)), mix(0.125, 0.072, Math.min(h * 7 + 0.7, 1))); p[o + 1] = 1.46 + Math.min(h, 0.075 - 0.5 * Math.max(0, b - 0.07)); p[o + 2] = s * b;
}

/** Le buste du corps dessiné, seuls triangles proches du maillot détaillé, rangés par cases de `CASE` m. */
interface Buste { p: Float32Array; n: Float32Array; I: Uint32Array; cases: Map<number, number[]>; r: Repos }
const CASE = 0.03, cle = (x: number, y: number, z: number): number => (Math.floor(x / CASE) + 64) * 262144 + (Math.floor(y / CASE) + 64) * 512 + Math.floor(z / CASE) + 64;
function* buste(r: Repos): Generator<void, Buste> {
  const p = Float32Array.from(r.pos), n = new Float32Array(p.length), I: number[] = [], cases = new Map<number, number[]>(), ici = new Map<string, number>(), m = new Uint32Array(p.length / 3);
  for (let i = 0; i < m.length; i++) { if (p[3 * i + 1] < 1.1) continue; const k = `${Math.round(p[3 * i] * 1e4)},${Math.round(p[3 * i + 1] * 1e4)},${Math.round(p[3 * i + 2] * 1e4)}`; m[i] = ici.get(k) ?? i; if (m[i] === i) ici.set(k, i); }
  yield;
  for (let t = 0; t < r.idx.length; t += 3) {
    const a = r.idx[t] * 3, b = r.idx[t + 1] * 3, c = r.idx[t + 2] * 3; if (p[a + 1] < 1.15 || p[a + 1] > 1.66 || Math.abs(p[a + 2]) > 0.32) continue;
    I.push(a / 3, b / 3, c / 3);
    for (let k = 0; k < 3; k++) { const x = (k + 1) % 3, y = (k + 2) % 3, v = (p[b + x] - p[a + x]) * (p[c + y] - p[a + y]) - (p[b + y] - p[a + y]) * (p[c + x] - p[a + x]); n[3 * m[a / 3] + k] += v; n[3 * m[b / 3] + k] += v; n[3 * m[c / 3] + k] += v; }
  }
  for (let i = 0; i < m.length; i++) if (m[i] !== i) for (let k = 0; k < 3; k++) n[3 * i + k] = n[3 * m[i] + k];
  for (let i = 0; i < p.length; i += 3) { unir(n, i); colFoot(p, n, i); } yield;
  for (let t = 0; t < I.length; t += 3) {
    const B = [0, 1, 2].map(k => { const v = [0, 1, 2].map(j => p[3 * I[t + j] + k]); return [Math.floor(Math.min(...v) / CASE), Math.floor(Math.max(...v) / CASE)]; });
    for (let x = B[0][0]; x <= B[0][1]; x++) for (let y = B[1][0]; y <= B[1][1]; y++) for (let z = B[2][0]; z <= B[2][1]; z++) { const k = cle((x + 0.5) * CASE, (y + 0.5) * CASE, (z + 0.5) * CASE), l = cases.get(k); if (l) l.push(t); else cases.set(k, [t]); }
    if (t % 1500 === 0) yield;
  }
  return { p, n, I: Uint32Array.from(I), cases, r };
}
/** Le point de la surface le plus proche de (x, y, z) qui regarde vers (nx, ny, nz) : rang du triangle dans `t`, poids dans `w` ; faux à plus de 9 cm. */
const T = { t: 0, w: new Float32Array(3), d: 0 }, W = new Float32Array(3);
function proche(b: Buste, x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
  T.d = Infinity; const { p, n, I } = b;
  for (let a = 1; a <= 3 && T.d > ((a - 1) * CASE) ** 2; a++) for (let i = -a; i <= a; i++) for (let j = -a; j <= a; j++) for (let k = -a; k <= a; k++) {
    if (a > 1 && Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) < a) continue;
    const l = b.cases.get(cle(x + i * CASE, y + j * CASE, z + k * CASE)); if (!l) continue;
    for (const t of l) {
      const A = 3 * I[t], B = 3 * I[t + 1], C = 3 * I[t + 2]; if ((n[A] + n[B] + n[C]) * nx + (n[A + 1] + n[B + 1] + n[C + 1]) * ny + (n[A + 2] + n[B + 2] + n[C + 2]) * nz < 0.3) continue;
      const d = surTriangle(p, A, B, C, x, y, z); if (d < T.d) { T.d = d; T.t = t; T.w.set(W); }
    }
  }
  return T.d < Infinity;
}
/** Carré de la distance au triangle ; les poids du point le plus proche dans `W`. */
function surTriangle(p: Float32Array, A: number, B: number, C: number, x: number, y: number, z: number): number {
  const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2], qx = x - p[A], qy = y - p[A + 1], qz = z - p[A + 2];
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, qu = qx * ux + qy * uy + qz * uz, qv = qx * vx + qy * vy + qz * vz, D = uu * vv - uv * uv;
  let s = D > 1e-14 ? (vv * qu - uv * qv) / D : -1, t = D > 1e-14 ? (uu * qv - uv * qu) / D : -1, d = Infinity;
  if (s < 0 || t < 0 || s + t > 1) {
    const a = borne(qu / (uu || 1), 0, 1), c = borne(qv / (vv || 1), 0, 1), e = borne((uu - uv - qu + qv) / (uu - 2 * uv + vv || 1), 0, 1);
    for (let k = 0; k < 3; k++) { const S = k === 0 ? a : k === 1 ? 0 : 1 - e, R = k === 0 ? 0 : k === 1 ? c : e, l = (qx - S * ux - R * vx) ** 2 + (qy - S * uy - R * vy) ** 2 + (qz - S * uz - R * vz) ** 2; if (l < d) { d = l; s = S; t = R; } }
  } else d = (qx - s * ux - t * vx) ** 2 + (qy - s * uy - t * vy) ** 2 + (qz - s * uz - t * vz) ** 2;
  W[0] = 1 - s - t; W[1] = s; W[2] = t; return d;
}
/** Dans `S`, ce que chaque os de `OS` porte de ce point du buste ; `rangs` : os du corps vers rang dans `OS`. Le reste va au dos, le plus proche. */
function porter(b: Buste, rangs: Int8Array, cou: number, tete: number, S: Float32Array): void {
  S.fill(0); const { bi, bw } = b.r, corps = Math.max(0, 1 - cou - tete);
  for (let k = 0; k < 3; k++) { const v = b.I[T.t + k]; for (let j = 0; j < 4; j++) { const r = rangs[bi[4 * v + j]]; S[r < 0 ? 7 : r] += T.w[k] * bw[4 * v + j]; } }
  let s = 0; for (let k = 0; k < S.length; k++) s += S[k];
  for (let k = 0; k < S.length; k++) S[k] *= corps / (s || 1); S[0] += tete; S[1] += cou;
}
/** Les quatre plus forts, sur 255. */
function ranger(S: Float32Array, os: Uint8Array, poids: Uint8Array, o: number): void {
  let total = 0; const q = [0, 0, 0, 0];
  for (let j = 0; j < 4; j++) { let m = 0; for (let k = 1; k < S.length; k++) if (S[k] > S[m]) m = k; os[o + j] = m; q[j] = S[m]; total += S[m]; S[m] = -1; }
  let reste = 255; for (let j = 3; j > 0; j--) { poids[o + j] = Math.round(q[j] / (total || 1) * 255); reste -= poids[o + j]; } poids[o] = reste;
}

/** Ce que la carte graphique reçoit pour la peau ou le tissu, en plus de la forme. */
export interface Porte { os: Uint8Array; poids: Uint8Array; plus: Float32Array }
export interface Vetement extends Porte { pos: Float32Array; nor: Float32Array; ind: Uint16Array; /** rangs gardés du maillot commun */ garde: number[] }
/** Le maillot détaillé va jusqu'à la couture de la manche, mais reste sur le torse à l'aisselle : un bras levé l'y déchirait. Même passage que le corps (proches.ts). */
const largeur = (y: number): number => mix(MAILLOT.aisselle, MAILLOT.large, doux(-27, -19, y));
/** Hauteur du bord du col, par pas d'azimut autour du cou. */
function bordDuCol(P: Float32Array): (x: number, z: number) => number {
  const N = 24, h = new Float32Array(N).fill(-99), pas = (x: number, z: number): number => (Math.atan2(x, z + 2) / TAU + 0.5) * N;
  for (let i = 0; i < P.length; i += 3) if (P[i] * P[i] + (P[i + 2] + 2) ** 2 < 144) { const k = Math.floor(pas(P[i], P[i + 2])) % N; h[k] = Math.max(h[k], P[i + 1]); }
  return (x, z) => { const k = pas(x, z) - 0.5 + N, i = Math.floor(k); return mix(h[i % N], h[(i + 1) % N], k - i); };
}
/** Habille le corps `r` : poids de la peau (`pos` rentre sous le col, sur place), maillot fondu dans celui du corps. */
export function* habiller(r: Repos, rangs: Int8Array, pos: Float32Array, nor: Float32Array, paupieres: (x: number, y: number, z: number) => number, M: { pos: Float32Array; nor: Float32Array; ind: Uint16Array }): Generator<void, { peau: Porte; maillot: Vetement }> {
  const b = yield* buste(r), col = bordDuCol(M.pos), S = new Float32Array(OS.length), nv = pos.length / 3, peau: Porte = { os: new Uint8Array(nv * 4), poids: new Uint8Array(nv * 4), plus: new Float32Array(nv * 3) };
  for (let i = 0; i < nv; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], k = partCou(y, z), c = suitCou(y); peau.plus[3 * i] = y > 0 ? paupieres(x, y, z) : 0;
    if (c < 1 && proche(b, z / 100 + CALE.x, y / 100 + CALE.y, -x / 100, nor[3 * i + 2], nor[3 * i + 1], -nor[3 * i])) { porter(b, rangs, k * c, (1 - k) * c, S); ranger(S, peau.os, peau.poids, 4 * i); }
    else { S.fill(0); S[0] = 1 - k; S[1] = k; ranger(S, peau.os, peau.poids, 4 * i); }
    const e = MAILLOT.peau[2] * doux(MAILLOT.peau[0], MAILLOT.peau[1], y - col(x, z)); for (let j = 0; j < 3; j++) pos[3 * i + j] -= nor[3 * i + j] * e;
    if (i % 150 === 149) yield;
  }
  // le maillot : d'abord ce qu'on en garde
  const n = M.pos.length / 3, dedans = (i: number): boolean => Math.abs(M.pos[3 * i]) < largeur(M.pos[3 * i + 1]) && M.pos[3 * i + 1] > MAILLOT.bas, rang = new Int32Array(n).fill(-1), ind: number[] = [], garde: number[] = [];
  for (let t = 0; t < M.ind.length; t += 3) { const a = M.ind[t], c = M.ind[t + 1], d = M.ind[t + 2]; if (!dedans(a) || !dedans(c) || !dedans(d)) continue; for (const v of [a, c, d]) { if (rang[v] < 0) { rang[v] = garde.length; garde.push(v); } ind.push(rang[v]); } }
  const G = garde.length, m: Vetement = { pos: new Float32Array(G * 3), nor: new Float32Array(G * 3), ind: Uint16Array.from(ind), os: new Uint8Array(G * 4), poids: new Uint8Array(G * 4), plus: new Float32Array(G * 3), garde };
  // `va` : du tissu détaillé à la surface du corps, lissé de proche en proche pour que les plis restent ; `bord` : 0 au cœur, 1 où il s'arrête
  let va = new Float32Array(G * 3), lisse = new Float32Array(G * 3); const but = new Float32Array(G * 3), nc = new Float32Array(G * 3), bord = new Float32Array(G), voisins = new Float32Array(G);
  // une couture de carte double ses sommets : ils bougent ensemble, au premier d'entre eux (`un`). `tient` : poids des os, lissés comme `va`, sinon l'aisselle se déchire bras levés
  const un = new Uint16Array(G), lieux = new Map<string, number>(); for (let g = 0; g < G; g++) { const i = 3 * garde[g], k = `${Math.round(M.pos[i] * 50)},${Math.round(M.pos[i + 1] * 50)},${Math.round(M.pos[i + 2] * 50)}`, u = lieux.get(k); if (u === undefined) lieux.set(k, g); un[g] = u ?? g; }
  let tient = new Float32Array(G * 8), tenu = new Float32Array(G * 8);
  for (let g = 0; g < G; g++) {
    const i = garde[g], x = M.pos[3 * i], y = M.pos[3 * i + 1], z = M.pos[3 * i + 2], nx = M.nor[3 * i], ny = M.nor[3 * i + 1], nz = M.nor[3 * i + 2];
    bord[g] = Math.max(doux(MAILLOT.bas + MAILLOT.fondu, MAILLOT.bas + 0.6, y), doux(largeur(y) - MAILLOT.fondu, largeur(y) - 0.6, Math.abs(x)));
    if (!proche(b, z / 100 + CALE.x, y / 100 + CALE.y, -x / 100, nz, ny, -nx)) { tient[8 * un[g] + 2] += 1; but.set([x, y, z], 3 * g); nc.set([nx, ny, nz], 3 * g); m.plus.set([z / 100 + CALE.x, y / 100 + CALE.y, -x / 100], 3 * g); continue; }
    { const c = suitCou(y), v = partCou(y, z); porter(b, rangs, v * c, (1 - v) * c, S); for (let j = 0; j < 8; j++) tient[8 * un[g] + j] += S[j]; }
    const q = [0, 0, 0], k = [0, 0, 0]; for (let c = 0; c < 3; c++) { const v = 3 * b.I[T.t + c]; for (let j = 0; j < 3; j++) { q[j] += b.p[v + j] * T.w[c]; k[j] += b.n[v + j] * T.w[c]; } }
    m.plus.set(q, 3 * g); nc.set([-k[2], k[1], k[0]], 3 * g); unir(nc, 3 * g); but.set([-q[2] * 100, (q[1] - CALE.y) * 100, (q[0] - CALE.x) * 100], 3 * g);
    for (let j = 0; j < 3; j++) va[3 * g + j] = but[3 * g + j] + nc[3 * g + j] * MAILLOT.marge - M.pos[3 * i + j];
    if (g % 100 === 99) yield;
  }
  for (let t = 0; t < ind.length; t++) ind[t] = un[ind[t]];
  for (let g = 0; g < G; g++) { let s = 0; for (let j = 0; j < 8; j++) s += tient[8 * g + j]; if (s) for (let j = 0; j < 8; j++) tient[8 * g + j] /= s; }
  for (let tour = 0; tour < 14; tour++) {
    lisse.fill(0); tenu.fill(0); voisins.fill(0);
    for (let t = 0; t < ind.length; t += 3) for (let e = 0; e < 3; e++) { const a = ind[t + e], c = ind[t + (e + 1) % 3]; voisins[a]++; voisins[c]++; for (let j = 0; j < 3; j++) { lisse[3 * a + j] += va[3 * c + j]; lisse[3 * c + j] += va[3 * a + j]; } for (let j = 0; j < 8; j++) { tenu[8 * a + j] += tient[8 * c + j]; tenu[8 * c + j] += tient[8 * a + j]; } }
    for (let g = 0; g < G; g++) { const v = voisins[g] || 1; for (let j = 0; j < 3; j++) lisse[3 * g + j] = (va[3 * g + j] + lisse[3 * g + j] / v) / 2; for (let j = 0; j < 8; j++) tenu[8 * g + j] = (tient[8 * g + j] + tenu[8 * g + j] / v) / 2; }
    const l = va, k = tient; va = lisse; lisse = l; tient = tenu; tenu = k; if (tour % 4 === 3) yield;
  }
  for (let g = 0; g < G; g++) { for (let j = 0; j < 3; j++) va[3 * g + j] = va[3 * un[g] + j]; S.set(tient.subarray(8 * un[g], 8 * un[g] + 8)); ranger(S, m.os, m.poids, 4 * g); }
  for (let g = 0; g < G; g++) {
    const i = 3 * garde[g], k = 1 - doux(MAILLOT.pose, MAILLOT.libre, M.pos[i + 1]), e = bord[g], p = (j: number): number => M.pos[i + j] + va[3 * g + j] * k;
    // au cœur, jamais sous la surface du corps d'où l'on a tiré la marge ; au bord, juste dessous : le tissu du corps reprend
    const h = (p(0) - but[3 * g]) * nc[3 * g] + (p(1) - but[3 * g + 1]) * nc[3 * g + 1] + (p(2) - but[3 * g + 2]) * nc[3 * g + 2], leve = k * Math.max(0, MAILLOT.marge * 0.5 - h);
    for (let j = 0; j < 3; j++) { m.pos[3 * g + j] = mix(p(j) + nc[3 * g + j] * leve, but[3 * g + j] + nc[3 * g + j] * MAILLOT.dessous, e); m.nor[3 * g + j] = mix(M.nor[i + j], nc[3 * g + j], Math.max(0.35 * k, e)); }
    unir(m.nor, 3 * g);
  }
  return { peau, maillot: m };
}

/** Diffusion de la lumière dans la peau : profil en six gaussiennes, selon l'angle au soleil (colonnes) et la courbure (rangs). */
export const DIFFUSION = { l: 128, h: 48 } as const;
export function* diffusion(): Generator<void, Uint8Array> {
  const { l, h } = DIFFUSION, G = [[.0064, .233, .455, .649], [.0484, .1, .336, .344], [.187, .118, .198, 0], [.567, .113, .007, .007], [1.99, .358, .004, 0], [7.41, .078, 0, 0]], d = new Uint8Array(l * h * 4).fill(255), K = 180, p = new Float32Array(K * 3), a = new Float32Array(K);
  for (let j = 0; j < h; j++) {
    const R = 10 / Math.max((j + 0.5) / h, 0.02); let n0 = 0, n1 = 0, n2 = 0; p.fill(0);
    for (let k = 0; k < K; k++) { const x = a[k] = (k - K / 2 + 0.5) / (K / 2) * Math.min(Math.PI, 12 / R), c = 2 * R * Math.sin(Math.abs(x) / 2); for (const [v, r, g, b] of G) { const e = Math.exp(-c * c / (2 * v)) / Math.sqrt(TAU * v); p[3 * k] += e * r; p[3 * k + 1] += e * g; p[3 * k + 2] += e * b; } n0 += p[3 * k]; n1 += p[3 * k + 1]; n2 += p[3 * k + 2]; }
    for (let i = 0; i < l; i++) { const th = Math.acos((i + 0.5) / l * 2 - 1); let r = 0, g = 0, b = 0; for (let k = 0; k < K; k++) { const c = Math.cos(th + a[k]); if (c > 0) { r += p[3 * k] * c; g += p[3 * k + 1] * c; b += p[3 * k + 2] * c; } } const o = (j * l + i) * 4; d[o] = Math.round(255 * r / n0); d[o + 1] = Math.round(255 * g / n1); d[o + 2] = Math.round(255 * b / n2); }
    if (j % 3 === 2) yield;
  }
  return d;
}
