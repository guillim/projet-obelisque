// T1453 : les brins d'une tête nés sur le téléphone, depuis une densité peinte sur la peau et un poil guide par sommet (T1450, tools/humans/joueur/page/coupe.js),
// puis leur rangement pour n'en dessiner que ce qui se voit. Calcul pur, par tranches (un `yield` rend la main), tirage reproductible.
import { BRIN, PAR_BRIN, partCou, type Nombres } from './tetes-corps';
import type { Pousse } from './tetes-paquet';

/** La tête où l'on plante : forme, normales, places de carte, part de ciel (trois nombres par sommet, le premier), hauteur de la coupe. */
export interface Sol { ind: Uint16Array; visage: number; uv: Float32Array; pos: Float32Array; nor: Float32Array; cuit: Float32Array; coupe: Float32Array }
/** Guides (écarts de rang, trois points depuis la racine) ; densités du visage et du reste. */
export interface Guides { I: Nombres; P: Float32Array; D: readonly [Nombres, Nombres | null] }
/** Nombres par poil pendant la pousse : p0 à p3, normale (12), rayon (15), frisure (16), tours (17), hasard (18), creux (19), coupe (20). */
const N = 21;
/** Une boucle, sur seize bits : rayon (cm), tours. */
export const FRISE = { large: 0.5, tours: 128 } as const;

const s16 = (v: number): number => Math.round(v > 1 ? 32767 : v < -1 ? -32767 : v * 32767);
const long3 = (a: Float32Array, o: number, x = 0, y = 0, z = 0): number => Math.sqrt((a[o] - x) ** 2 + (a[o + 1] - y) ** 2 + (a[o + 2] - z) ** 2);
const tirage = (g: number) => (): number => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function* pousser(k: string, R: Pousse, g: Guides, s: Sol): Generator<void, Float32Array> {
  const cheveux = k.startsWith('cheveux'), { ind, uv, pos, nor, cuit, coupe } = s, G = g.P, rang = new Int32Array(pos.length / 3).fill(-1), lu = new Float32Array(g.I.length), X = new Float32Array(9), c3 = [0, 0, 0], m = [0, 0, 0], j1 = [0, 0, 0], r = [0, 0, 0], w = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
  let graine = 7; for (let i = 0; i < k.length; i++) graine = graine * 31 + k.charCodeAt(i) | 0;
  const h = tirage(graine), cloche = (): number => (h() + h() + h() + h() - 2) * 1.73, haute = R.max ?? 1e9, basse = R.min ?? 0, court = R.court ?? 1e9; let o = new Float32Array(N * 8192), q = 0;
  for (let i = 0, x = 0; i < g.I.length; i++) { rang[x += g.I[i]] = i; const p = 9 * i; lu[i] = long3(G, p) + long3(G, p + 3, G[p], G[p + 1], G[p + 2]) + long3(G, p + 6, G[p + 3], G[p + 4], G[p + 5]); }
  for (let f = 0; f < ind.length; f += 3) {
    if (f % 768 === 765) yield;
    for (let c = 0; c < 3; c++) { a[c] = ind[f + c]; b[c] = rang[a[c]]; } const D = g.D[f < s.visage ? 0 : 1]; if (b[0] < 0 || b[1] < 0 || b[2] < 0 || !D) continue;
    const S = Math.sqrt(D.length), A = 3 * a[0], B = 3 * a[1], C = 3 * a[2], x1 = pos[B] - pos[A], y1 = pos[B + 1] - pos[A + 1], z1 = pos[B + 2] - pos[A + 2], x2 = pos[C] - pos[A], y2 = pos[C + 1] - pos[A + 1], z2 = pos[C + 2] - pos[A + 2];
    const aire = 0.5 * Math.sqrt((y1 * z2 - z1 * y2) ** 2 + (z1 * x2 - x1 * z2) ** 2 + (x1 * y2 - y1 * x2) ** 2);
    for (let n = Math.floor(aire * R.par + h()); n > 0; n--) {
      w[1] = h(); w[2] = h(); if (w[1] + w[2] > 1) { w[1] = 1 - w[1]; w[2] = 1 - w[2]; } w[0] = 1 - w[1] - w[2];
      const u = uv[2 * a[0]] * w[0] + uv[2 * a[1]] * w[1] + uv[2 * a[2]] * w[2], v = uv[2 * a[0] + 1] * w[0] + uv[2 * a[1] + 1] * w[1] + uv[2 * a[2] + 1] * w[2];
      const de = D[Math.min(S - 1, Math.max(0, (1 - v) * S | 0)) * S + Math.min(S - 1, Math.max(0, u * S | 0))] / 255; if (h() >= de) continue;
      // longueur tirée ; au bord de la coupe les poils sont plus courts
      const L0 = lu[b[0]] * w[0] + lu[b[1]] * w[1] + lu[b[2]] * w[2]; if (L0 < basse || L0 >= haute) continue; const L = Math.min(L0, court) * (R.lg[0] + (R.lg[1] - R.lg[0]) * h()) * (0.35 + 0.65 * de);
      // le guide le plus proche l'emporte quand ses voisins partent ailleurs (raie, épi)
      const pres = w[0] > w[1] ? w[0] > w[2] ? 0 : 2 : w[1] > w[2] ? 1 : 2, P = 9 * b[pres] + 6; let t = 0; X.fill(0);
      for (let i = 0; i < 3; i++) { const Q = 9 * b[i], co = i === pres ? 1 : Math.max(0, (G[Q + 6] * G[P] + G[Q + 7] * G[P + 1] + G[Q + 8] * G[P + 2]) / (long3(G, Q + 6) * long3(G, P) + 1e-6)), z = w[i] * co * co; t += z; for (let c = 0; c < 9; c++) X[c] += G[Q + c] * z; }
      const e = L / Math.max(t * L0, 1e-3), hv = R.lift * h() ** 2; for (let c = 0; c < 3; c++) { m[c] = nor[A + c] * w[0] + nor[B + c] * w[1] + nor[C + c] * w[2]; r[c] = pos[A + c] * w[0] + pos[B + c] * w[1] + pos[C + c] * w[2]; j1[c] = cloche() * R.jit * L; }
      const l = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) || 1; for (let c = 0; c < 3; c++) m[c] /= l;
      if (q + N > o.length) { const plus = new Float32Array(o.length * 2); plus.set(o); o = plus; }
      for (let c = 0; c < 3; c++) { o[q + c] = r[c] - m[c] * 0.02; o[q + 3 + c] = r[c] + X[c] * e + j1[c] * 0.12 + m[c] * hv * 0.35; o[q + 6 + c] = r[c] + X[3 + c] * e + j1[c] * 0.6 + m[c] * hv * 0.9; o[q + 9 + c] = r[c] + X[6 + c] * e + j1[c] + m[c] * hv * 0.8; o[q + 12 + c] = m[c]; }
      // jamais sous la peau
      const fond = (o[q + 9] - r[0]) * m[0] + (o[q + 10] - r[1]) * m[1] + (o[q + 11] - r[2]) * m[2]; if (L < 1 && fond < 0.02) for (let c = 0; c < 3; c++) o[q + 9 + c] += m[c] * (0.02 - fond);
      o[q + 15] = R.epais[0] + (R.epais[1] - R.epais[0]) * h(); o[q + 16] = R.frise[0] && Math.min(L * 0.09, R.frise[0]) * (0.7 + 0.6 * h()); o[q + 17] = L * R.frise[1] * (0.82 + 0.36 * h()); o[q + 18] = h();
      o[q + 19] = cuit[A] * w[0] + cuit[B] * w[1] + cuit[C] * w[2]; o[q + 20] = cheveux ? coupe[a[0]] * w[0] + coupe[a[1]] * w[1] + coupe[a[2]] * w[2] : 0; q += N;
    }
  }
  const F = o.subarray(0, q); if (R.meche[0] && q) yield* mecher(F, R, h, c3); return F;
}
/** Mèches : chaque poil est tiré vers le chef le plus proche, de plus en plus de la racine à la pointe ; une boucle partage le tour de son chef. */
function* mecher(F: Float32Array, R: Pousse, h: () => number, k0: number[]): Generator<void, void> {
  const CASE = 0.8, cases = new Map<number, number[]>(), cle = (x: number, y: number, z: number): number => (Math.floor(x / CASE) + 40) * 10000 + (Math.floor(y / CASE) + 40) * 100 + Math.floor(z / CASE) + 40, S = F.slice(), chef = new Uint8Array(F.length / N); let nb = 0;
  // chefs : (place, numéro) à la file
  for (let q = 0; q < F.length; q += N) if (h() * R.meche[0] < 1) { const k = cle(F[q], F[q + 1], F[q + 2]), l = cases.get(k); if (l) l.push(q, nb); else cases.set(k, [q, nb]); nb++; chef[q / N] = 1; }
  yield;
  for (let q = 0; q < F.length; q += N) {
    if (q / N % 400 === 399) yield; if (chef[q / N] && !R.frise[0]) continue; let d0 = 1e9, b = -1, rg = 0;
    for (let c = 0; c < 3; c++) k0[c] = F[q + c];
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const l = cases.get(cle(k0[0] + x * CASE, k0[1] + y * CASE, k0[2] + z * CASE)); if (l) for (let i = 0; i < l.length; i += 2) { const p = l[i], d = (S[p] - k0[0]) ** 2 + (S[p + 1] - k0[1]) ** 2 + (S[p + 2] - k0[2]) ** 2; if (d < d0) { d0 = d; b = p; rg = l[i + 1]; } } }
    if (b < 0) continue;
    // pas de chef de l'autre côté d'une raie
    let sens = 0; for (let c = 0; c < 3; c++) sens += (S[q + 9 + c] - S[q + c]) * (S[b + 9 + c] - S[b + c]); if (sens < 0 && !R.frise[0]) continue;
    const s = R.meche[1] + (R.meche[2] - R.meche[1]) * h(); for (let j = 1; j < 4; j++) { const t = s * (j / 3) ** 1.4; for (let c = 0; c < 3; c++) F[q + 3 * j + c] += (S[b + 3 * j + c] - S[q + 3 * j + c]) * t; }
    if (R.frise[0]) { F[q + 16] = S[b + 16] * (0.8 + 0.4 * h()); F[q + 17] = S[b + 17] * (0.95 + 0.1 * h()); F[q + 18] = rg * 0.379 % 1 * 0.157 + 0.15708 * (1 + Math.floor(h() * 6)); }
  }
}
/** Cils livrés : racine, trois points depuis elle, normale, (épaisseur, hasard). */
export function cils(R: Float32Array, P: Float32Array, M: Float32Array, G: Float32Array): Float32Array {
  const n = R.length / 3, o = new Float32Array(n * N);
  for (let i = 0; i < n; i++) { const q = i * N; for (let c = 0; c < 3; c++) { const r = o[q + c] = R[3 * i + c]; for (let j = 0; j < 3; j++) o[q + 3 * j + 3 + c] = r + P[9 * i + 3 * j + c]; o[q + 12 + c] = M[3 * i + c]; } o[q + 15] = G[2 * i] * 0.01; o[q + 18] = G[2 * i + 1]; o[q + 19] = 0.8; }
  return o;
}
/** Sur seize bits, dans l'ordre de `planter` ; `frise` : (rayon, tours) par brin, rien quand aucun ne boucle. */
export function* serrerBrins(F: Float32Array, cil: ((x: number, y: number, z: number) => number) | null): Generator<void, { b: Int16Array; frise: Int16Array | null }> {
  const n = F.length / N, b = new Int16Array(n * PAR_BRIN), frise = new Int16Array(n * 2); let boucle = false;
  for (let i = 0; i < n; i++) {
    const q = i * N, o = i * PAR_BRIN; for (let c = 0; c < 12; c++) b[o + c] = s16(F[q + c] / BRIN.lieu); for (let c = 12; c < 15; c++) b[o + c] = s16(F[q + c]);
    b[o + 15] = s16(F[q + 15] / BRIN.rayon); b[o + 16] = s16(F[q + 18] % 1); b[o + 17] = s16(F[q + 19]); b[o + 18] = s16(F[q + 20] / BRIN.coupe); b[o + 19] = cil ? -s16(cil(F[q], F[q + 1], F[q + 2]) / BRIN.cil) : s16(partCou(F[q + 1], F[q + 2]));
    frise[2 * i] = s16(F[q + 16] / FRISE.large); frise[2 * i + 1] = s16(F[q + 17] / FRISE.tours); boucle ||= frise[2 * i] > 0;
    if (i % 4000 === 3999) yield;
  }
  return { b, frise: boucle ? frise : null };
}

/** Une touffe : les brins d'un même côté de la tête, les plus tenaces d'abord (`BRINS` écarte un brin selon fract(hasard * 13,37) : plus il est petit, plus il reste de loin).
 *  `cumul[i]` : combien en dessiner quand la part gardée vaut au plus i / CRANS. `bord` : ses normales les plus avancées, qui disent si elle se voit ; `haut` : ce qu'elle dépasse de la peau (cm). */
export interface Touffe { b: Int16Array; frise: Int16Array | null; cumul: Uint32Array; rayon: number; /** normales du bord, dans les directions de BORDS */ bord: Float32Array; haut: number }
export const CRANS = 64;
const COTES = 8;
/** Directions régulières où se cherche la normale la plus avancée d'un côté : elles disent s'il se voit encore. */
const BORDS = Array.from({ length: 40 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 40, s = Math.sqrt(1 - y * y), a = i * 2.399963; return [s * Math.cos(a), y, s * Math.sin(a)] as const; });
export function* touffes(b: Int16Array, frise: Int16Array | null, partage: boolean): Generator<void, Touffe[]> {
  const n = b.length / PAR_BRIN, nc = partage ? COTES + 1 : 1, place = new Uint16Array(n), compte = new Uint32Array(nc * CRANS);
  for (let i = 0; i < n; i++) {
    const o = i * PAR_BRIN, x = b[o + 12], y = b[o + 13], z = b[o + 14], c = !partage ? 0 : y > 0.8 * 32767 ? COTES : Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 1) * COTES + 0.5) % COTES, v = b[o + 16] / 32767 * 13.37;
    place[i] = c * CRANS + Math.min(CRANS - 1, Math.floor((v - Math.floor(v)) * CRANS)); compte[place[i]]++; if (i % 8000 === 7999) yield;
  }
  const r: Touffe[] = [], de = new Uint32Array(nc * CRANS), loin = new Float32Array(nc * BORDS.length).fill(-2);
  for (let c = 0; c < nc; c++) {
    const cumul = new Uint32Array(CRANS + 1); for (let k = 0; k < CRANS; k++) { de[c * CRANS + k] = cumul[k]; cumul[k + 1] = cumul[k] + compte[c * CRANS + k]; }
    const t = cumul[CRANS]; r.push({ b: new Int16Array(t * PAR_BRIN), frise: frise && new Int16Array(t * 2), cumul, rayon: 0, bord: new Float32Array(BORDS.length * 3), haut: 0 });
  }
  yield;
  for (let i = 0; i < n; i++) {
    const o = i * PAR_BRIN, c = place[i] / CRANS | 0, T = r[c], d = de[place[i]]++ * PAR_BRIN; for (let k = 0; k < PAR_BRIN; k++) T.b[d + k] = b[o + k]; if (frise) { const e = d / PAR_BRIN * 2; T.frise![e] = frise[2 * i]; T.frise![e + 1] = frise[2 * i + 1]; }
    T.rayon = Math.max(T.rayon, b[o + 15] / 32767 * BRIN.rayon);
    for (let k = 0; k < BORDS.length; k++) { const D = BORDS[k], v = (b[o + 12] * D[0] + b[o + 13] * D[1] + b[o + 14] * D[2]) / 32767, q = c * BORDS.length + k; if (v > loin[q]) { loin[q] = v; for (let j = 0; j < 3; j++) T.bord[3 * k + j] = b[o + 12 + j] / 32767; } }
    for (let k = 3; k < 12; k += 3) T.haut = Math.max(T.haut, ((b[o + k] - b[o]) * b[o + 12] + (b[o + k + 1] - b[o + 1]) * b[o + 13] + (b[o + k + 2] - b[o + 2]) * b[o + 14]) / 32767 / 32767 * BRIN.lieu);
    if (i % 4000 === 3999) yield;
  }
  return r.filter(T => T.b.length);
}
/** Crâne (cm) pris pour rond : au-delà de l'horizon, une touffe ne dépasse que de sa hauteur. */
const CRANE = 7.5;
/** Combien de brins dessiner. (vx, vy, vz) : direction de l'objectif depuis la tête ; `part` : plus grande part gardée à cette distance par la nuance. */
export function combien(T: Touffe, vx: number, vy: number, vz: number, part: number): number {
  let c = -1; const B = T.bord; for (let k = 0; k < B.length; k += 3) { const d = B[k] * vx + B[k + 1] * vy + B[k + 2] * vz; if (d > c) c = d; }
  const k = CRANE / (CRANE + T.haut); if (c + 0.06 < -Math.sqrt(1 - k * k)) return 0;
  return T.cumul[part >= 1 ? CRANS : Math.ceil(part * CRANS)];
}
