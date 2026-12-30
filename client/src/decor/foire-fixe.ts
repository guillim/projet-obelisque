// Ce qui ne bouge pas à la foire (T930) : voie du grand huit et ses poteaux, gare, piste des autos, pied de la roue, tunnel de la peur,
// bassin, baraques, arche d'entrée et guirlandes. Moulé par `Moule` (une matière par sommet, une planche peinte), en un maillage par
// manège pour que ce qui sort du champ ne coûte rien ; toutes les ampoules fixes sont un seul nuage de points. Les emprises au sol sont
// celles de shared/foire.ts (`solidesFoire`, `STANDS`, `POTEAUX`) : rien n'est dessiné à hauteur d'homme hors d'un obstacle.
import * as THREE from 'three';
import { SH } from '../soleil';
import { ARCHE, BASSIN, NOIR, piedsVoie, PISTE, POTEAUX, QUAI, ROUE, STANDS, tunnel, vols } from '@shared/foire';
import { laVoie, PAS_VOIE, V_AIR, V_CHAINE } from '@shared/foire-rail';
import { FORMES, part, ZONE, type Peinture, type Zone } from './foire-atlas';
import { ampoulesMot, type P2 } from './foire-lettres';
import { ACIER_M, add, CHROME, CUIR, ENSEIGNE, fois, LAQUE, Lampions, MAT, Moule, R, sub, TOILE, unit, type Matiere, type V } from './foire-moule';

export const ROUGE = 0xc8162c, CREME = 0xf3e6c6, OR = 0xe0a02c, BLEU = 0x1b3a9a, VIOLET = 0x4a2080, TURQ = 0x149a98, ACIER = 0x8a929e, NOIRC = 0x15131a, BLANC = 0xf4f2ec, BETON = 0x9a958a;
const CHAUD = 0xffc46a, TEINTES_AMP = [CHAUD, CHAUD, 0xff5a4a, CHAUD, CHAUD, 0x5ad0ff] as const, FILE = [CHAUD] as const;
const DORE: Matiere = [0.9, 0.85, 0, 0.5], X: V = [1, 0, 0], Y: V = [0, 1, 0];

/** Contour d'une enseigne : bas droit, épaules, fronton bombé. */
function fronton(l: number, h: number): P2[] {
  const o: P2[] = [[0, h * 0.06], [l * 0.03, 0], [l * 0.97, 0], [l, h * 0.06], [l, h * 0.62], [l * 0.985, h * 0.7]]; for (let k = 0; k <= 14; k++) { const t = k / 14; o.push([l * (0.94 - 0.88 * t), h * (0.76 + 0.24 * Math.sin(Math.PI * t))]); } o.push([l * 0.015, h * 0.7], [0, h * 0.62]); return o;
}
/** Une enseigne debout, vue du sud (ou selon u) : découpe peinte, moulure dorée, ampoules au bord et, pour les grandes, dans les lettres. */
function enseigne(t: Moule, L: Lampions, cle: Peinture, bas: V, l: number, h: number, u: V = X, lettres = 0, pas = 0.34): void {
  const c = fronton(l, h), o = add(bas, u, -l / 2), n: V = [-u[2], 0, u[0]], at = (q: P2, d: number): V => add(add(add(o, u, q[0]), Y, q[1]), n, d);
  t.en(0xffffff, ENSEIGNE).decoupe(c, o, u, Y, 0.12, ZONE[cle], l, h, 0x5a1420); t.en(OR, DORE).tube(c.map(q => at(q, 0.02)), Math.min(0.085, h * 0.04), 4, true);
  let reste = 0, rang = 0; const r = Math.min(0.06, h * 0.03); for (let k = 0; k < c.length; k++) { const a = c[k], b = c[(k + 1) % c.length], m = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = reste; for (; s < m; s += pas) { const q: P2 = [a[0] + (b[0] - a[0]) * s / m, a[1] + (b[1] - a[1]) * s / m]; L.pose(at([l / 2 + (q[0] - l / 2) * (1 - 0.32 * h / l * 0.35), h / 2 + (q[1] - h / 2) * 0.88], 0.05), r, CHAUD, (rang++ % 4) / 4); } reste = s - m; }
  if (lettres) for (const [a, b] of ampoulesMot(FORMES[cle as keyof typeof FORMES], lettres)) L.pose(at([a * l, b * h], 0.05), r * 0.72, 0xfff0c0, a * 1.5, 0.45);
}
/** Colonne tournée : socle, fût galbé, bagues dorées, chapiteau. */
function colonne(t: Moule, x: number, y: number, z0: number, z1: number, r: number, hex: number, seg = 8): void {
  const h = z1 - z0; t.en(hex, LAQUE).tour(R(x, y, z0), [[r * 1.7, 0], [r * 1.7, 0.18], [r * 1.15, 0.28], [r * 0.95, h * 0.3], [r * 0.85, h - 0.5], [r * 1.5, h - 0.12], [r * 1.5, h]], seg);
  t.fin(() => { t.en(OR, DORE); for (const [z, k] of [[0.3, 1.35], [h * 0.3, 1.2], [h - 0.55, 1.15]]) t.tour(R(x, y, z0 + z), [[r * k * 0.8, -0.05], [r * k, 0], [r * k * 0.8, 0.05]], seg); });
}
/** Dallage : la zone de la planche répétée par carreaux */
function dalle(t: Moule, x0: number, x1: number, y0: number, y1: number, z: number, zn: Zone, e: number): void {
  const nx = Math.max(1, Math.round((x1 - x0) / e)), ny = Math.max(1, Math.round((y1 - y0) / e)), a = (x1 - x0) / nx, b = (y1 - y0) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) t.pan(R(x0 + i * a, y0 + j * b, z), R(x0 + (i + 1) * a, y0 + j * b, z), R(x0 + (i + 1) * a, y0 + (j + 1) * b, z), R(x0 + i * a, y0 + (j + 1) * b, z), zn);
}
/** Bandeau peint répété le long de a→b (a à gauche, vu de dehors), haut de h. */
function ruban(t: Moule, a: V, b: V, h: number, zn: Zone, e: number, mat: Matiere = LAQUE): void { const n = Math.max(1, Math.round(Math.hypot(...sub(b, a)) / e)), d = fois(sub(b, a), 1 / n); t.en(0xffffff, mat); for (let k = 0; k < n; k++) { const p = add(a, d, k), q = add(p, d); t.pan(p, q, add(q, Y, h), add(p, Y, h), zn); } }
/** Garde-corps en laiton : main courante, lisse et poteaux à boule. */
function rambarde(t: Moule, a: V, b: V, h = 0.95, e = 1.1): void { const n = Math.max(1, Math.round(Math.hypot(...sub(b, a)) / e)); t.en(OR, DORE); { for (const k of [h, h * 0.55]) t.tube([add(a, Y, k), add(b, Y, k)], k === h ? 0.03 : 0.018, 5); } for (let k = 0; k <= n; k++) { const p = add(a, sub(b, a), k / n); t.tube([p, add(p, Y, h)], 0.026, 4); t.fin(() => t.boule(add(p, Y, h + 0.04), 0.055, 0.055, 0.055, 6, 4)); } }
/** Drapeau au bout de son mât. */
function fanion(t: Moule, o: V, h: number, hex: number): void { t.en(OR, DORE).tube([o, add(o, Y, h)], 0.03, 5); t.boule(add(o, Y, h + 0.05), 0.08, 0.08, 0.08, 7, 5); t.en(hex, TOILE); const f = (e: number): void => t.nappe((a, b) => [o[0] + a * h * 0.75, o[1] + h * (0.97 - 0.36 * b * (1 - a * 0.9) - a * 0.18), o[2] + 0.09 * h * Math.sin(a * 6)], 5, 1, { inv: e < 0 }); f(1); f(-1); }

// ---- Grand huit
interface Rep { o: V; f: V; u: V; d: V }
function repere(i: number): Rep { const v = laVoie(), a = 3 * i, f = R(v.f[a], v.f[a + 1], v.f[a + 2]), u = R(v.u[a], v.u[a + 1], v.u[a + 2]); return { o: R(v.p[a], v.p[a + 1], v.p[a + 2]), f, u, d: [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]] }; }
const sur = (r: Rep, d: number, h: number, f = 0): V => add(add(add(r.o, r.d, d), r.u, h), r.f, f);
/** Points gardés le long de la voie : serrés dans les virages, espacés dans le droit. */
function rangsVoie(): number[][] {
  const v = laVoie(), o: number[][] = []; let l: number[] = [];
  for (let i = 0; i < v.n; i++) { if (v.genre[i] === V_AIR) { if (l.length > 1) { if (l[l.length - 1] !== i - 1) l.push(i - 1); o.push(l); } l = []; continue; } if (!l.length) { l.push(i); continue; }
    const j = l[l.length - 1], c = (q: Float64Array): number => q[3 * i] * q[3 * j] + q[3 * i + 1] * q[3 * j + 1] + q[3 * i + 2] * q[3 * j + 2]; if (i - j >= 20 || i - j >= 3 && Math.min(c(v.f), c(v.u)) < 0.978 || i === v.n - 1) l.push(i); }
  if (l.length > 1) o.push(l); return o;
}
export function* voie(t: Moule, L: Lampions): Generator<void, void, void> {
  const v = laVoie();
  for (const l of rangsVoie()) {
    const P = l.map(repere); t.en(ROUGE, LAQUE); for (const s of [-0.55, 0.55]) t.tube(P.map(r => sur(r, s, -0.18)), 0.075, 3); t.spectral(() => t.tube(P.map(r => sur(r, 0, -0.62)), 0.19, 3));
    // épine : la rampe à chaîne est dorée
    let d = 0; for (let k = 1; k <= l.length; k++) if (k === l.length || (v.genre[l[k]] === V_CHAINE) !== (v.genre[l[d]] === V_CHAINE)) { const c = v.genre[l[d]] === V_CHAINE; t.en(c ? OR : CREME, LAQUE).tube(P.slice(d, Math.min(l.length, k + 1)).map(r => sur(r, 0, -0.62)), 0.19, 4, false, true); d = k; }
  }
  yield;
  for (let i = 2, n = 0; i < v.n - 2; i += 12, n++) {
    if (v.genre[i] === V_AIR) continue; const r = repere(i), pt = (s: number, h: number, f: number): V => sur(r, s, h, f);
    // éclisse : une tôle en V de l'épine aux rails, vue des deux côtés
    t.en(BLEU, LAQUE); { t.pan(pt(-0.55, -0.24, -0.05), pt(-0.1, -0.52, -0.09), pt(-0.1, -0.52, 0.09), pt(-0.55, -0.24, 0.05), null, true); t.pan(pt(0.1, -0.52, -0.09), pt(0.55, -0.24, -0.05), pt(0.55, -0.24, 0.05), pt(0.1, -0.52, 0.09), null, true); }
    if (v.genre[i] !== V_CHAINE && !(r.o[0] > NOIR.x0 && r.o[0] < NOIR.x1 && -r.o[2] > NOIR.y0)) for (const s of [-1, 1]) L.pose(pt(s * 0.2, -0.74, 0), 0.055, TEINTES_AMP[n % 6], (n % 6) / 6);
    // passerelle de service le long de la montée, et la chaîne
    if (v.genre[i] === V_CHAINE && r.o[1] > 3) { t.en(0x5a616c, ACIER_M); t.pan(pt(0.75, -0.5, -0.7), pt(1.35, -0.5, -0.7), pt(1.35, -0.5, 0.7), pt(0.75, -0.5, 0.7), null, true); t.en(CREME, LAQUE).tube([pt(1.35, -0.5, 0), add(pt(1.35, -0.5, 0), Y, 0.95)], 0.025, 3); const q = v.genre[i + 12] === V_CHAINE ? repere(i + 12) : r; t.tube([add(pt(1.35, -0.5, 0), Y, 0.95), add(sur(q, 1.35, -0.5), Y, 0.95)], 0.025, 3); if (n % 2) L.pose(add(pt(1.35, -0.5, 0), Y, 1.02), 0.06, CHAUD, (n % 8) / 8); }
  }
  yield; const F = piedsVoie();
  for (const [x, y, z] of F) {
    t.en(BETON, MAT).bloc(x, y, 0, 0.3, 1.1, 1.1); t.en(ACIER, ACIER_M).tour(R(x, y, 0.3), [[0.42, 0], [0.42, 0.05], [0.26, 0.05], [0.24, 0.3]], 5); t.fin(() => { for (let k = 0; k < 4; k++) { const a = Math.PI * (k / 2 + 0.25); t.tour(R(x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.34, 0.34), [[0.045, 0], [0, 0.07]], 4); } });
    t.en(BLANC, LAQUE).tube([R(x, y, 0.3), R(x, y, z)], q => 0.23 - 0.05 * q, 5); t.spectral(() => t.tube([R(x, y, 0.3), R(x, y, z)], 0.21, 3)); { if (z > 3) { t.en(BLEU, LAQUE).tour(R(x, y, 0.3), [[0.25, 0], [0.245, 1.5]], 5); t.en(OR, DORE).tour(R(x, y, 1.8), [[0.25, -0.05], [0.32, 0], [0.25, 0.05]], 5); } t.en(BLANC, LAQUE); for (let k = 1; k < z / 7; k++) t.tour(R(x, y, k * 7), [[0.32, -0.06], [0.32, 0.06]], 5); }
    t.en(ROUGE, LAQUE).tour(R(x, y, z - 0.2), [[0.27, -0.45], [0.32, 0], [0.32, 0.12], [0, 0.12]], 5);
  }
  // croisillons entre les poteaux voisins de la montée, au-dessus des têtes
  { t.en(BLANC, LAQUE); for (let k = 1; k < F.length; k++) { const a = F[k - 1], b = F[k], h = Math.min(a[2], b[2]) - 1; if (Math.abs(a[1] - b[1]) > 0.1 || Math.abs(a[0] - b[0]) > 9 || a[0] > 458 || h < 6) continue; const n = Math.max(1, Math.round((h - 4) / 6)); for (let j = 0; j < n; j++) { const z0 = 4 + (h - 4) * j / n, z1 = 4 + (h - 4) * (j + 1) / n; t.tube([R(a[0], a[1], z0), R(b[0], b[1], z1)], 0.055, 3); t.tube([R(a[0], a[1], z1), R(b[0], b[1], z0)], 0.055, 3); t.tube([R(a[0], a[1], z1), R(b[0], b[1], z1)], 0.07, 3); } } }
  // au bord de chaque vol : butée rayée et grand cerceau d'ampoules que le train traverse
  for (const [s0, s1] of vols()) for (const s of [s0, s1]) {
    const r = repere(Math.round(s / PAS_VOIE)), n = 24; for (let k = 0; k < 6; k++) t.en(k % 2 ? OR : NOIRC, LAQUE).boite(sur(r, -0.6 + k * 0.24, -0.34), fois(r.d, 0.12), fois(r.u, 0.13), fois(r.f, 0.1));
    const c = Array.from({ length: n }, (_, k): V => sur(r, Math.cos(k / n * 6.2832) * 2.5, 0.75 + Math.sin(k / n * 6.2832) * 2.5)); t.en(VIOLET, LAQUE).tube(c, 0.14, 4, true); t.en(OR, DORE).tube(c.map((_, k) => sur(r, Math.cos(k / n * 6.2832) * 2.66, 0.75 + Math.sin(k / n * 6.2832) * 2.66)), 0.055, 3, true);
    for (let k = 0; k < n; k++) L.pose(sur(r, Math.cos(k / n * 6.2832) * 2.34, 0.75 + Math.sin(k / n * 6.2832) * 2.34), 0.1, k % 2 ? CHAUD : 0xff4a3a, (k % 8) / 8); t.en(VIOLET, LAQUE).tube([sur(r, 0, -1.75), sur(r, 0, -0.75)], 0.12, 6);
  }
}
/** Toit de toile à deux pans galbés, rayé, avec lambrequin et ampoules ; faîte dans l'axe x. */
function toitRaye(t: Moule, L: Lampions, x0: number, x1: number, y0: number, y1: number, z: number, h: number, n: number, c1: number, c2: number): void {
  const m = (y0 + y1) / 2, l = (x1 - x0) / n; for (let k = 0; k < n; k++) { t.en(k % 2 ? c2 : c1, TOILE); const a = x0 + k * l; for (const s of [-1, 1]) for (const inv of [false, true]) t.nappe((u, v) => { const w = v, y = s < 0 ? y0 + (m - y0) * w : y1 + (m - y1) * w; return R(a + (s < 0 ? u : 1 - u) * l, y, z + h * (0.55 * w + 0.45 * w * w * w)); }, 1, 3, { inv }); }
  { t.feston(R(x0, y0, z + 0.03), R(x1, y0, z + 0.03), 0.42, n * 2, c1, c2); t.feston(R(x1, y1, z + 0.03), R(x0, y1, z + 0.03), 0.42, n * 2, c1, c2); }
  t.en(OR, DORE).tube([R(x0, y0, z + 0.04), R(x1, y0, z + 0.04)], 0.05, 6); t.tube([R(x0, m, z + h), R(x1, m, z + h)], 0.07, 6); L.rang(R(x0 + 0.1, y0 - 0.07, z + 0.06), R(x1 - 0.1, y0 - 0.07, z + 0.06), 0.38, 0.055, TEINTES_AMP, 6);
}
export function gare(t: Moule, L: Lampions): void {
  const { x0, x1, y0, y1, z } = QUAI, l = x1 - x0, xm = (x0 + x1) / 2, ex = 1.7; t.en(0x3a1420, MAT).bloc(xm, (y0 + y1) / 2, 0, z - 0.02, l - 0.04, y1 - y0 - 0.04); ruban(t, R(x0, y0, 0.12), R(x1, y0, 0.12), z - 0.2, ZONE.lambris, 1.75); ruban(t, R(x1, y0, 0.12), R(x1, y1, 0.12), z - 0.2, part(ZONE.lambris, 0, 0, 0.5, 1), 1.6); ruban(t, R(x0, y1, 0.12), R(x0, y0, 0.12), z - 0.2, part(ZONE.lambris, 0, 0, 0.5, 1), 1.6);
  t.en(OR, DORE).bloc(xm, (y0 + y1) / 2, z - 0.09, z - 0.01, l + 0.14, y1 - y0 + 0.14, 0.03); t.en(0xffffff, CUIR); dalle(t, x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, z, ZONE.planches, 1.7); t.en(0xf2c230, MAT).pan(R(x0, y1 - 0.18, z + 0.006), R(x1, y1 - 0.18, z + 0.006), R(x1, y1, z + 0.006), R(x0, y1, z + 0.006));
  // escalier, et son garde-corps
  for (let k = 0; k < 4; k++) { const h = z - (k + 1) * 0.3, y = y0 - 0.2 - k * 0.32; t.en(0x6a2030, MAT).bloc(xm, y, 0, h - 0.04, 3.36, 0.32); t.en(0xffffff, CUIR).bloc(xm, y, h - 0.04, h, 3.4, 0.36, 0.015); t.en(OR, DORE).tube([R(xm - 1.7, y - 0.18, h - 0.01), R(xm + 1.7, y - 0.18, h - 0.01)], 0.02, 4); }
  for (const s of [-1, 1]) { t.en(OR, DORE).tube([R(xm + s * ex, y0, z + 0.95), R(xm + s * ex, y0 - 1.2, 1.15)], 0.032, 6); t.tube([R(xm + s * ex, y0 - 1.2, 0), R(xm + s * ex, y0 - 1.2, 1.15)], 0.03, 5); t.boule(R(xm + s * ex, y0 - 1.2, 1.2), 0.065, 0.065, 0.065, 7, 5); rambarde(t, R(s < 0 ? x0 + 0.06 : xm + ex, y0 + 0.06, z), R(s < 0 ? xm - ex : x1 - 0.06, y0 + 0.06, z)); }
  for (let k = 0; k <= 3; k++) { const x = x0 + 0.3 + k * (l - 0.6) / 3; colonne(t, x, y0 + 0.2, z, 4.55, 0.085, k % 3 ? CREME : ROUGE); colonne(t, x, 140.6, 0, 4.55, 0.085, CREME); }
  toitRaye(t, L, x0 - 0.4, x1 + 0.4, 134.85, 141.2, 4.5, 1.5, 10, ROUGE, CREME); for (const y of [136.6, 139.4]) L.rang(R(x0 + 0.4, y, 4.86), R(x1 - 0.4, y, 4.86), 0.9, 0.07, FILE, 1);
  enseigne(t, L, 'huit', R(xm, 134.72, 4.55), 9.2, 2.3, X, 0.3); for (const s of [-1, 1]) { fanion(t, R(xm + s * (l / 2 + 0.2), 138, 6), 1.5, s < 0 ? BLEU : ROUGE); t.en(CREME, LAQUE).tube([R(xm + s * 3.6, 134.9, 4.55), R(xm + s * 3.6, 137, 5.6)], 0.05, 5); }
}
export function bassin(t: Moule): void {
  const { x0, x1, y0, y1, z } = BASSIN, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  for (const s of [y0, y1]) { t.en(0xffffff, LAQUE); ruban(t, s === y0 ? R(x0, s - 0.23, 0.02) : R(x1, s + 0.23, 0.02), s === y0 ? R(x1, s - 0.23, 0.02) : R(x0, s + 0.23, 0.02), z - 0.02, ZONE.frise, 3.4); t.en(CREME, LAQUE).bloc(xm, s, z - 0.02, z + 0.1, x1 - x0 + 0.2, 0.62, 0.05); t.en(0x5a6a70, MAT).pan(R(x0, s + (s === y0 ? 0.22 : -0.22), z), R(x1, s + (s === y0 ? 0.22 : -0.22), z), R(x1, s + (s === y0 ? 0.22 : -0.22), 0.3), R(x0, s + (s === y0 ? 0.22 : -0.22), 0.3), null, true); }
  for (const s of [x0, x1]) t.en(CREME, LAQUE).bloc(s, ym, 0, 0.5, 0.45, y1 - y0, 0.05);
  // l'eau : nappe ridée, brillante ; le ciel s'y reflète
  const b = (k: number): number => 1 - Math.abs(2 * k - 1) ** 8; t.en(0x2f9ab8, [1, 0.12, 0, 0.5]).nappe((a, c) => R(x0 + 0.2 + (x1 - x0 - 0.4) * a, y0 + 0.2 + (y1 - y0 - 0.4) * c, 0.58 + 0.028 * b(a) * (Math.sin(a * 61 + c * 9) + Math.sin(a * 23 - c * 31))), 28, 6, { teinte: (a, c) => 0.85 + 0.3 * Math.abs(Math.sin(a * 37 + c * 17) * Math.cos(c * 23 - a * 11)) });
  const caillou = (x: number, y: number, h: number, q: number, k: number): void => t.nappe((a, c) => { const A = a * 6.2832, C = c * 2.4, w = q * (1 + 0.16 * Math.sin(3 * A + k) * Math.sin(C) + 0.1 * Math.sin(5 * A + 2 * k + 4 * C)); return R(x + w * Math.sin(C) * Math.cos(A), y + w * Math.sin(C) * Math.sin(A), h * (1 - Math.cos(C)) / 1.74 * 0.9 + h * 0.9 * Math.cos(C) ** 3 * 0.15); }, 8, 4, { ferme: true, inv: true, teinte: (a, c) => 0.8 + 0.3 * Math.abs(Math.sin(a * 19 + k)) - 0.25 * c });
  for (let k = 0; k < 13; k++) { t.en(k % 3 ? 0x8d8375 : 0x6f7a62, MAT); caillou(x0 + 0.8 + k * 1.8, y1 + 0.9 + (k % 2) * 0.35, 0.9 + (k * 5 % 4) * 0.32, 1.15, k * 1.7); }
}

// ---- Autos tamponneuses
/** Normale couchée juste hors du soleil de jour : la face n'en reçoit rien et garde la lumière du ciel. */
const A_L_OMBRE: V = (() => { const s = unit([-SH.dx * SH.k, 1, SH.dy * SH.k]); return unit(add([0, 1, 0], s, -s[1] - 0.02)); })();
const F_PISTE = 0.75, H_PISTE = 5.2, CARREAU = 1.65;
/** Le plancher des autos, carreau par carreau puis ses joints : coins (sens direct vu de dessus), teinte linéaire, au soleil ou non.
 *  L'ombre du toit est peinte : le soleil de jour ne bouge pas, et lire la carte d'ombres sur tout le plancher coûtait un dixième de l'image. */
function carreaux(pose: (x0: number, y0: number, x1: number, y1: number, c: V, soleil: boolean) => void): void {
  const { x, y, hw, hh } = PISTE, nx = Math.round(2 * hw / CARREAU), ny = Math.round(2 * hh / CARREAU), a = 2 * hw / nx, b = 2 * hh / ny, e = 0.02, X0 = x - hw, Y0 = y - hh;
  const sx = x - hw - F_PISTE + SH.dx * SH.k * H_PISTE, sy = y - hh - F_PISTE + SH.dy * SH.k * H_PISTE, soleil = (u: number, v: number): boolean => u < sx || v < sy;
  const cx = Array.from({ length: 2 * nx + 1 }, (_, i) => X0 + (i >> 1) * a + (i % 2 ? e : -e)), cy = Array.from({ length: 2 * ny + 1 }, (_, j) => Y0 + (j >> 1) * b + (j % 2 ? e : -e)); cx[0] = X0; cy[0] = Y0; cx[2 * nx] = x + hw; cy[2 * ny] = y + hh;
  for (let i = 0; i < 2 * nx; i++) for (let j = 0; j < 2 * ny; j++) {
    const joint = i % 2 === 0 || j % 2 === 0, use = 0.86 + 0.28 * ((i * 0.618 + j * 0.7548) % 1), c: V = joint ? [0.012, 0.014, 0.02] : (i + j) % 4 ? [0.063 * use, 0.077 * use, 0.098 * use] : [0.105 * use, 0.122 * use, 0.153 * use];
    pose(cx[i], cy[j], cx[i + 1], cy[j + 1], c, soleil(X0 + ((i >> 1) + 0.5) * a, Y0 + ((j >> 1) + 0.5) * b));
  }
}
/** Le plancher, à part du reste de la piste : sans planche ni reflet, c'est la plus grande surface de l'écran depuis une auto. */
export function plancher(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], c: number[] = [], i: number[] = [];
  carreaux((x0, y0, x1, y1, t, soleil) => { const s = p.length / 3, k = soleil ? 1 : 1.35, m = soleil ? [0, 1, 0] : A_L_OMBRE; for (const [u, v] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { p.push(...R(u, v, 0.19)); n.push(...m); c.push(t[0] * k, t[1] * k, t[2] * k); } i.push(s, s + 1, s + 2, s, s + 2, s + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
export function piste(t: Moule, L: Lampions): void {
  const { x, y, hw, hh } = PISTE, a = hw + 0.4, b = hh + 0.4, H = H_PISTE, c = [[-a, -b], [a, -b], [a, b], [-a, b]] as const, f = hw + F_PISTE, g = hh + F_PISTE, C = [[-f, -g], [f, -g], [f, g], [-f, g]] as const;
  for (let k = 0; k < 4; k++) {
    const p = c[k], q = c[(k + 1) % 4], P = (e: readonly number[], z: number, m = 1): V => R(x + e[0] * m, y + e[1] * m, z), l = Math.hypot(q[0] - p[0], q[1] - p[1]), h = C[k], i = C[(k + 1) % 4];
    ruban(t, P(p, 0.02), P(q, 0.02), 0.62, ZONE.frise, 3.3); const s = (e: readonly number[], d: number): V => R(x + Math.sign(e[0]) * (Math.abs(e[0]) - d), y + Math.sign(e[1]) * (Math.abs(e[1]) - d), 0.6);
    t.en(CREME, LAQUE).tube([s(p, 0.2), s(q, 0.2)], 0.2, 8); t.en(NOIRC, CUIR).pan(add(s(q, 0.4), Y, -0.42), add(s(p, 0.4), Y, -0.42), add(s(p, 0.4), Y, 0.1), add(s(q, 0.4), Y, 0.1)); t.en(ROUGE, LAQUE).tube([add(s(p, 0.38), Y, -0.1), add(s(q, 0.38), Y, -0.1)], 0.07, 6);
    // toit : bandeau à médaillons, corniche, festons, trois rangs d'ampoules
    const n = Math.round(l / 1.2), z0 = H - 0.05; ruban(t, P(h, z0), P(i, z0), 1.2, ZONE.fronton, 6.4, [0.5, 0, 0.45, 0.6]); t.feston(P(h, z0), P(i, z0), 0.46, n, CREME, TURQ); t.en(OR, DORE); for (const z of [z0, z0 + 1.2]) t.tube([P(h, z), P(i, z)], 0.075, 6); const d = 1 + 0.07 / hw; L.rang(P(h, z0 + 0.02, d), P(i, z0 + 0.02, d), 0.4, 0.06, TEINTES_AMP, 6); L.rang(P(h, z0 + 1.22, d), P(i, z0 + 1.22, d), 0.55, 0.06, FILE, 4);
    // toile du toit, en pyramide basse
    const m = 10; for (let j = 0; j < m; j++) { const u = (w: number): V => add(P(h, z0 + 1.2), sub(P(i, z0 + 1.2), P(h, z0 + 1.2)), w), top = R(x, y, H + 2.9); t.en(j % 2 ? CREME : TURQ, TOILE); const s0 = add(u(j / m), sub(top, u(j / m)), 0.5), s1 = add(u((j + 1) / m), sub(top, u((j + 1) / m)), 0.5); t.pan(u(j / m), u((j + 1) / m), add(s1, Y, -0.25), add(s0, Y, -0.25)); t.pan(add(s0, Y, -0.25), add(s1, Y, -0.25), top, top); }
  }
  fanion(t, R(x, y, H + 2.8), 1.9, ROUGE);
  for (const cx of [-1, 0, 1]) for (const cy of [-1, 1]) colonne(t, x + cx * (hw + 0.2), y + cy * (hh + 0.2), 0.6, H, 0.13, cx ? CREME : ROUGE);
  // grille d'alimentation, ses longerons et les tubes qui éclairent la piste
  t.en(0xffffff, [0, 0, 0.3, 1]); { const nx = 13, ny = 8; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) t.pan(R(x - hw + i * 2 * hw / nx, y - hh + (j + 1) * 2 * hh / ny, H - 0.02), R(x - hw + (i + 1) * 2 * hw / nx, y - hh + (j + 1) * 2 * hh / ny, H - 0.02), R(x - hw + (i + 1) * 2 * hw / nx, y - hh + j * 2 * hh / ny, H - 0.02), R(x - hw + i * 2 * hw / nx, y - hh + j * 2 * hh / ny, H - 0.02), ZONE.grille); }
  t.en(ACIER, ACIER_M); for (let k = -3; k <= 3; k++) t.boite(R(x + k * hw / 3, y, H - 0.1), [0.05, 0, 0], [0, 0.07, 0], [0, 0, hh]); for (const s of [-1, 0, 1]) for (let k = 0; k < 6; k++) { t.en([0xff5fb0, 0x5fe0ff, 0xffe07a][(k + s + 1) % 3], [0, 0, 1, 1]).tube([R(x - hw + 1 + k * 4.3, y + s * 5.4, H - 0.2), R(x - hw + 3.6 + k * 4.3, y + s * 5.4, H - 0.2)], 0.05, 6); }
}

/** L'enseigne des autos pend sous le lambrequin : plus haut, les feuilles de l'allée la cachaient au piéton. À hauteur de caméra, elle se cache à qui serait derrière (`enseigneVue`). */
export function enseigneAutos(t: Moule, L: Lampions): void {
  const { x, y, hh } = PISTE; enseigne(t, L, 'autos', R(x, y - hh - 0.95, 2), 8, 1.95, X, 0.3); for (const s of [-1, 1]) t.en(OR, DORE).tube([R(x + s * 3, y - hh - 0.95, 3.3), R(x + s * 3, y - hh - 0.78, H_PISTE)], 0.04, 5);
}
/** L'enseigne des autos se dessine-t-elle ? Devant son plan (côté allée) seulement, et jamais pour qui conduit une auto ; 0,5 m de marge entre les deux sens. */
export const enseigneVue = (camY: number, avant: boolean, conduit: boolean): boolean => !conduit && camY < PISTE.y - PISTE.hh - 0.95 + (avant ? 0.5 : 0);

// ---- Grande roue : pieds en treillis, quai, portique
function treillis(t: Moule, a: V, b: V, r0: number, r1: number, n: number): void {
  const f = sub(b, a), l = Math.hypot(...f), w = fois(f, 1 / l), u: V = [w[1], -w[0], 0], lu = Math.hypot(...u), U = fois(u, 1 / lu), W: V = [0, 0, 1], at = (k: number, s: number): V => { const q = k * 2.0944 + 0.52, r = r0 + (r1 - r0) * s; return add(add(add(a, f, s), U, Math.cos(q) * r), W, Math.sin(q) * r); };
  t.en(BLANC, LAQUE); for (let k = 0; k < 3; k++) { t.tube([at(k, 0), at(k, 1)], 0.1, 5); { for (let j = 0; j < n; j++) t.tube([at(j % 2 ? k : k + 1, j / n), at(j % 2 ? k + 1 : k, (j + 1) / n)], 0.046, 3); } }
}
export function roueFixe(t: Moule, L: Lampions): void {
  const { x, y, z } = ROUE;
  for (const d of [-1, 1]) {
    for (const c of [-1, 1]) { const p = R(x + c * 9, y + d * 3, 0.7), q = R(x, y + d * 2.1, z); treillis(t, p, q, 0.5, 0.26, 13); t.en(BETON, MAT).bloc(x + c * 9, y + d * 3, 0, 0.45, 1.6, 1.6, 0.06); t.en(BLEU, LAQUE).bloc(x + c * 9, y + d * 3, 0.45, 0.75, 1.25, 1.25, 0.05); for (let k = 0; k < 24; k++) { const s = 0.09 + k * 0.037, b = add(p, sub(q, p), s); L.pose([b[0], b[1], b[2] + (d < 0 ? 0.48 : -0.48) * (1 - 0.45 * s)], 0.085, k % 3 ? CHAUD : 0xff5a4a, (k % 6) / 6); } }
    t.en(BLANC, LAQUE).tube([R(x + 5, y + d * 2.6, z * 0.45), R(x - 5, y + d * 2.6, z * 0.45)], 0.12, 7);
    // moyeu : roulement et rosace dorée
    t.en(BLEU, LAQUE).tour(R(x, y + d * 1.75, z), [[0.9, 0], [0.9, 0.5], [0.62, 0.62], [0.4, 0.95], [0, 1]], 18, [0, 0, -d]); t.en(OR, DORE).tour(R(x, y + d * 1.75, z), [[0.92, 0.2], [1, 0.25], [0.92, 0.3]], 18, [0, 0, -d]);
  }
  t.en(ACIER, CHROME).tube([R(x, y - 2.5, z), R(x, y + 2.5, z)], 0.42, 12);
  // quai d'embarquement
  ruban(t, R(x - 5, y - 1.9, 0.02), R(x + 5, y - 1.9, 0.02), 0.46, ZONE.fronton, 2.5); ruban(t, R(x + 5, y + 1.9, 0.02), R(x - 5, y + 1.9, 0.02), 0.46, ZONE.fronton, 2.5); for (const s of [-1, 1]) t.en(ROUGE, LAQUE).pan(R(x + s * 5, y - s * 1.9, 0), R(x + s * 5, y + s * 1.9, 0), R(x + s * 5, y + s * 1.9, 0.48), R(x + s * 5, y - s * 1.9, 0.48));
  t.en(OR, DORE).bloc(x, y, 0.42, 0.5, 10.14, 3.94, 0.03); t.en(0xffffff, CUIR); dalle(t, x - 5, x + 5, y - 1.9, y + 1.9, 0.53, ZONE.planches, 1.9); for (let k = 0; k < 2; k++) t.en(0x8a5a34, CUIR).bloc(x, y - 2.1 - k * 0.35, 0, 0.36 - k * 0.18, 3.4, 0.36, 0.02);
  for (const s of [-1, 1]) { rambarde(t, R(x + s * 1.8, y - 1.84, 0.53), R(x + s * 4.94, y - 1.84, 0.53)); rambarde(t, R(x + s * 4.94, y - 1.84, 0.53), R(x + s * 4.94, y - 1.1, 0.53)); }
  // portique d'entrée : deux colonnes sur leur socle, l'enseigne entre les deux
  for (const s of [-1, 1]) { colonne(t, x + s * 4.6, y - 1.6, 0.53, 3.5, 0.12, s < 0 ? ROUGE : BLEU); t.en(OR, DORE).boule(R(x + s * 4.6, y - 1.6, 5.4), 0.16); t.tube([R(x + s * 4.6, y - 1.6, 3.4), R(x + s * 4.6, y - 1.6, 5.3)], 0.06, 6); }
  // sous les feuilles de l'allée, elle aussi
  enseigne(t, L, 'roue', R(x, y - 1.75, 2.8), 7.8, 1.95, X, 0.29); t.feston(R(x - 4.4, y - 1.7, 4.4), R(x + 4.4, y - 1.7, 4.4), 0.34, 16, ROUGE, CREME);
}

// ---- Tunnel de la peur
export function noir(t: Moule, S: Moule, L: Lampions): void {
  const { x0, x1, y0, y1, z } = NOIR, v = laVoie(), g = (s: number) => v.p[3 * Math.round(s / PAS_VOIE) + 1], [s0, s1] = tunnel(), ye = g(s0), yo = g(s1), w = 2.3, h = 5.2, MUR = 0x4a3560;
  // coque dehors, intérieur noir, une ouverture à chaque bout
  const mur = (T: Moule, x: number, a: number, b: number, c0: number, c1: number, s: number): void => { if (s > 0) T.pan(R(x, a, c0), R(x, b, c0), R(x, b, c1), R(x, a, c1)); else T.pan(R(x, b, c0), R(x, a, c0), R(x, a, c1), R(x, b, c1)); };
  t.en(MUR, MAT); S.en(0x020104, MAT); for (const [x, yt, s] of [[x1, ye, 1], [x0, yo, -1]] as const) for (const [T, e, q] of [[t, 0, s], [S, -s * 0.15, -s]] as const) { mur(T, x + e, y0, yt - w, 0, z, q); mur(T, x + e, yt + w, y1, 0, z, q); mur(T, x + e, yt - w, yt + w, h, z, q); }
  t.en(MUR, MAT, 0.8).pan(R(x1, y1, 0), R(x0, y1, 0), R(x0, y1, z), R(x1, y1, z)); t.en(0x2a2036, MAT).pan(R(x0, y0, z), R(x1, y0, z), R(x1, y1, z), R(x0, y1, z));
  const e = 0.15; S.pan(R(x1, y0 + e, 0), R(x0, y0 + e, 0), R(x0, y0 + e, z - e), R(x1, y0 + e, z - e)); S.pan(R(x0, y1 - e, 0), R(x1, y1 - e, 0), R(x1, y1 - e, z - e), R(x0, y1 - e, z - e)); S.pan(R(x0, y1, z - e), R(x1, y1, z - e), R(x1, y0, z - e), R(x0, y0, z - e)); S.pan(R(x0, y0, 0.03), R(x1, y0, 0.03), R(x1, y1, 0.03), R(x0, y1, 0.03));
  // façade : cinq fresques entre des tours de pierre, soubassement de moellons, corniche de crânes
  const n = 5, l = (x1 - x0) / n, F = y0 - 0.06; for (let k = 0; k < n; k++) { const a = x0 + k * l + 0.5, b = x0 + (k + 1) * l - 0.5; t.en(0xffffff, [0.2, 0, 0.55, 0.55]).pan(R(a, F, 0.7), R(b, F, 0.7), R(b, F, z - 0.05), R(a, F, z - 0.05), k % 2 ? ZONE.fresqueA : ZONE.fresqueB); }
  // (l'arrière est aplati contre le mur : rien ne dépasse dans le tunnel)
  const tour = (x: number, haut: number, toit: number): void => { const d = t.p.length; t.en(0x6a5a86, MAT).tour(R(x, y0 + 0.35, 0), [[0.95, 0], [0.9, 0.7], [0.72, 0.85], [0.68, haut - 0.6], [0.95, haut - 0.15], [0.95, haut + 0.35]], 12); t.fin(() => { for (let j = 1; j < haut - 1; j += 2) { t.en(0x3a2c50, MAT); t.tour(R(x, y0 + 0.35, j), [[0.745, -0.03], [0.745, 0.03]], 12); } }); t.en(toit, LAQUE).tour(R(x, y0 + 0.35, haut + 0.35), [[1.15, 0], [0.8, 0.5], [0.42, 1.5], [0.05, 2.9]], 12); t.en(0xffb02a, [0, 0, 1, 1]); t.boite(R(x, y0 - 0.37, haut - 1.5), [0.17, 0, 0], [0, 0.42, 0], [0, 0, 0.04]); fanion(t, R(x, y0 + 0.35, haut + 3.2), 0.9, 0x6fd02a); for (let k = d; k < t.p.length; k += 3) if (t.p[k + 1] < z + 0.1) t.p[k + 2] = Math.max(t.p[k + 2], -(y0 + 0.1)); };
  for (let k = 0; k <= n; k++) if (k) tour(k === n ? x1 - 0.8 : x0 + k * l, 7.8, k % 2 ? 0x7a1a3a : 0x3a1a78); tour(x0 + 0.8, 7.8, 0x3a1a78);
  { for (let k = 0; k < 47; k++) { const a = x0 + 0.75 + k * 1.5; for (const j of [0, 1]) { t.en([0x6b6078, 0x7c7088, 0x5c526c][(k + j * 2) % 3], MAT); const e = y0 - 0.24 - (k % 3) * 0.03, z0 = 0.015 + j * 0.34, P = (q: number, w: number, h: number): V => R(a + j * 0.7 - 0.35 + q * 0.72, w, z0 + h); t.pan(P(-1, e, 0), P(1, e, 0), P(1, e, 0.33), P(-1, e, 0.33)); t.pan(P(-1, e, 0.33), P(1, e, 0.33), P(1, y0, 0.33), P(-1, y0, 0.33)); } } }
  // créneaux découpés, coulures de bave verte, lanternes
  t.en(0x5a4878, MAT); for (let k = 0; k < 35; k++) if (Math.abs(x0 + 1 + k * 2 - (x0 + x1) / 2) > 8.2) t.bloc(x0 + 1 + k * 2, y0 + 0.2, z, z + 0.9 + (k * 7 % 3) * 0.18, 1.15, 0.45, 0); t.en(0x7d6a9a, MAT).bloc((x0 + x1) / 2, y0 + 0.1, z - 0.12, z + 0.12, x1 - x0, 0.75, 0.06);
  t.en(0x6fd23a, [1, 0, 0.12, 0.5]); { for (let k = 0; k < 40; k++) { const a = x0 + 1.4 + k * 1.72, q = 0.5 + (k * 13 % 7) * 0.2; t.nappe((u, b) => { const f = 1 - b, r = 0.13 * (0.35 + 0.65 * f ** 3) + 0.09 * Math.exp(-(((b - 0.9) / 0.1) ** 2)); return R(a - Math.cos(u * Math.PI) * r * (1 + 1.6 * f ** 6), y0 - 0.3 - Math.sin(u * Math.PI) * r * 0.6, z + 0.05 - b * q); }, 2, 4, { inv: true }); } }
  enseigne(t, L, 'tunnel', R((x0 + x1) / 2, y0 - 0.35, z + 0.1), 15.6, 3.9, X, 0.34, 0.42); for (let k = 0; k < n; k++) L.rang(R(x0 + k * l + 1.1, y0 - 0.2, 7.2), R(x0 + (k + 1) * l - 1.1, y0 - 0.2, 7.2), 0.6, 0.065, [0x9dff4a, 0xb05aff, 0xff7a2a], 6);
  // retour de la façade à l'est, au pied de la gueule
  t.en(0xffffff, [0.2, 0, 0.55, 0.55]).pan(R(x1 + 0.05, y0 + 0.9, 0.7), R(x1 + 0.05, ye - 3.7, 0.7), R(x1 + 0.05, ye - 3.7, z - 0.05), R(x1 + 0.05, y0 + 0.9, z - 0.05), part(ZONE.fresqueA, 0.62, 0, 0.8, 1));
  // sortie : arche de voussoirs
  for (let k = 0; k < 13; k++) { const a = Math.PI * k / 12, c = R(x0 - 0.12, yo + Math.cos(a) * 2.6, 2.6 + Math.sin(a) * 2.9), d: V = [0, Math.sin(a), -Math.cos(a)], q: V = [0, Math.cos(a), Math.sin(a)]; t.en(k % 2 ? 0x7c7088 : 0x655a78, MAT).boite(c, [0.3, 0, 0], fois(d, 0.42), fois(q, 0.36), 0.05); } for (const s of [-1, 1]) for (let k = 0; k < 4; k++) t.en(k % 2 ? 0x655a78 : 0x7c7088, MAT).bloc(x0 - 0.12, yo + s * 2.6, k * 0.65, (k + 1) * 0.65, 0.6, 0.84, 0.05);
}
/** La gueule à sa place, dans sa propre maille : loin d'elle, le reste du tunnel garde ses détails sans elle. */
export function gueuleTunnel(t: Moule): void {
  const { x1, z } = NOIR; gueule(t, x1, laVoie().p[3 * Math.round(tunnel()[0] / PAS_VOIE) + 1]);
  // le bas du crâne s'arrête au mur : le plafond du tunnel reste noir
  for (let k = 0; k < t.p.length; k += 3) if (t.p[k + 1] < z + 0.1) t.p[k] = Math.max(t.p[k], x1);
}
/** La gueule du tunnel : une tête de monstre moulée ; le train entre entre ses dents (elle regarde vers l'est, d'où il arrive). */
function gueule(t: Moule, x1: number, ye: number): void {
  const m = (dx: number, dy: number, dz: number): V => R(x1 + dx, ye + dy, dz), PEAU: Matiere = [0.45, 0, 0, 0.6], VERT = 0x4f9a34, SOMBRE = 0x2f6a24;
  // lèvre et gencive d'un seul tenant autour de l'ouverture, dents plantées dedans
  const arc = (r: number, h: number, dx: number, n = 26): V[] => Array.from({ length: n + 1 }, (_, k): V => { const a = Math.PI * (1.08 * k / n - 0.04); return m(dx, Math.cos(a) * r, Math.max(0, 1.2 + Math.sin(a) * h)); });
  t.en(0x8a1230, [0.9, 0, 0, 0.6]).tube(arc(3.15, 4.7, 0.45), q => 0.72 + 0.1 * Math.sin(q * 31), 9); t.en(0xd8486a, [0.95, 0, 0, 0.6]).tube(arc(2.7, 4.2, 0.85), q => 0.34 + 0.05 * Math.sin(q * 80), 7);
  t.en(0xfff3d2, [0.9, 0, 0.05, 0.6]); for (let k = 0; k < 13; k++) { const b = Math.PI * (k + 0.5) / 13, long = k === 3 || k === 9 ? 1.75 : 1.05 + 0.2 * (k % 2), c = m(0.95, Math.cos(b) * 2.5, 1.2 + Math.sin(b) * 4), f: V = [0.1, -Math.sin(b), Math.cos(b)]; t.tube([c, add(add(c, f, long * 0.55), X, 0.16), add(add(c, f, long), X, 0.1)], q => 0.27 * (1 - q) ** 0.7 + 0.01, 6); }
  // crâne bosselé, museau, arcades, joues
  t.en(VERT, PEAU).nappe((a, b) => { const A = a * 6.2832, B = b * Math.PI, w = 1 + 0.045 * Math.sin(A * 5 + B * 3) * Math.sin(B * 6) + 0.03 * Math.sin(A * 9 - B * 7); return m(-1.5 + 2.9 * w * Math.sin(B) * Math.cos(A), 4.5 * w * Math.sin(B) * Math.sin(A), 8.3 - 2.9 * w * Math.cos(B)); }, 22, 13, { ferme: true, teinte: (a, b) => 0.82 + 0.3 * b + 0.12 * Math.sin(a * 60) * Math.sin(b * 25) });
  t.boule(m(0.9, 0, 7.15), 1.35, 0.85, 1.7, 18, 10); for (const s of [-1, 1]) {
    t.en(VERT, PEAU).boule(m(0.1, s * 3.1, 6.3), 1.2, 1.5, 1.1, 14, 9); t.en(0x120a08, [0.3, 0, 0, 0]).boule(m(2.12, s * 0.6, 7.25), 0.24, 0.3, 0.26, 9, 6); t.en(SOMBRE, PEAU).tube(Array.from({ length: 9 }, (_, k): V => { const a = k / 8 * Math.PI * 1.5 - 0.5; return m(2.05 - 0.1 * Math.cos(a), s * 0.6 + Math.cos(a) * 0.36 * s, 7.25 + Math.sin(a) * 0.34); }), 0.1, 6);
    t.en(0xfff0c0, [1, 0, 0.25, 0.8]).boule(m(0.75, s * 1.85, 8.95), 1.15, 1.2, 1.15, 16, 8); t.en(0xe8480c, [1, 0, 0.9, 0.8]).boule(m(1.32, s * 1.75, 8.92), 0.64, 0.68, 0.64, 12, 6); t.en(0x080404, [1, 0, 0, 0]).boule(m(1.82, s * 1.68, 8.92), 0.18, 0.48, 0.2, 8, 6);
    t.en(SOMBRE, PEAU).tube([m(1.2, s * 0.55, 9.6), m(1.65, s * 1.3, 9.95), m(1.5, s * 2.3, 10.45), m(0.7, s * 3.3, 10.75)], q => 0.42 * Math.sin(Math.PI * (0.18 + 0.75 * q)) + 0.06, 10); t.en(VERT, PEAU, 0.85).tube([m(1.5, s * 0.8, 8.0), m(1.75, s * 1.7, 7.75), m(1.35, s * 2.75, 8.1)], q => 0.2 + 0.12 * Math.sin(q * Math.PI), 8);
    // cornes annelées et oreilles
    const c = Array.from({ length: 15 }, (_, k): V => { const q = k / 14; return m(-1 + 0.5 * q, s * (3 + 2.1 * Math.sin(q * 1.7)), 10 + 3.6 * q * q + 1.1 * q); }); t.en(0xd9c69a, [0.6, 0, 0, 0.5]).tube(c, q => (0.78 * (1 - q) + 0.03) * (1 + 0.09 * Math.cos(q * 14 * 6.2832 * 0.5)), 8);
    t.en(VERT, PEAU, 0.9); for (const inv of [false, true]) t.nappe((a, b) => m(-1.3 - 0.5 * b, s * (4.1 + 2.3 * b), 8.2 + (a - 0.5) * 2.1 * (1 - b) ** 0.7 + 0.9 * b + 0.25 * Math.sin(a * Math.PI)), 6, 5, { inv }); }
  t.fin(() => { t.en(SOMBRE, PEAU); for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.4 + (k % 5) * 0.62; t.boule(m(0.75 - r * 0.45, Math.cos(a) * r, 9.9 + Math.sin(a) * 0.5 + (k % 3) * 0.3), 0.17 + (k % 3) * 0.06, undefined, undefined, 7, 5); } });
}

// ---- Baraques, arche et guirlandes
function baraque(t: Moule, L: Lampions, s: typeof STANDS[number]): void {
  const { x, y, l, p, nom } = s, x0 = x - l / 2, x1 = x + l / 2, y0 = y - p / 2, y1 = y + p / 2, H = 2.75, [c1, c2] = nom === 'barbe' ? [0xff7ab4, BLANC] : nom === 'canards' ? [BLEU, 0xffd23c] : [ROUGE, CREME];
  t.en(0x5a4636, MAT).bloc(x, y, 0, 0.16, l, p, 0.02); ruban(t, R(x0, y0, 0.16), R(x1, y0, 0.16), 0.82, ZONE.lambris, 1.25); t.en(0xffffff, [0.6, 0, 0, 0.8]).bloc(x, y0 + 0.24, 0.98, 1.06, l + 0.1, 0.62, 0.03); t.en(OR, DORE).tube([R(x0, y0 - 0.06, 1.02), R(x1, y0 - 0.06, 1.02)], 0.035, 6);
  t.en(c1, LAQUE, 0.8).pan(R(x1, y1, 0.16), R(x0, y1, 0.16), R(x0, y1, H), R(x1, y1, H)); for (const e of [-1, 1]) { const q = x + e * l / 2; t.en(c1, LAQUE); const a = R(q, y0 + 0.5, 0.16), b = R(q, y1, 0.16), u = R(q, y1, H), v = R(q, y0 + 0.5, H); if (e > 0) t.pan(a, b, u, v, null, true); else t.pan(b, a, v, u, null, true); const c = q + e * 0.02, d = R(c, y0 + 0.5, 0.16), f = R(c, y1, 0.16), [g, h] = e > 0 ? [d, f] : [f, d]; ruban(t, g, h, 0.82, ZONE.lambris, 1.25); ruban(t, add(g, Y, 1.75), add(h, Y, 1.75), 0.6, ZONE.frise, 2.4); colonne(t, q - e * 0.08, y0 + 0.08, 0.16, H, 0.05, BLANC, 8); }
  t.en(c1, TOILE, 0.55).pan(R(x0, y1, H), R(x1, y1, H), R(x1, y0, H), R(x0, y0, H)); toitRaye(t, L, x0 - 0.25, x1 + 0.25, y0 - 0.75, y1 + 0.1, H, 0.85, Math.round(l), c1, c2); L.rang(R(x0 + 0.3, y0 + 0.7, H - 0.07), R(x1 - 0.3, y0 + 0.7, H - 0.07), 0.6, 0.05, FILE, 1);
  const w = Math.min(l - 0.4, 6), e = nom === 'gaufres' ? 'gaufres' : nom; enseigne(t, L, e as Peinture, R(x, y0 - 0.35, H + 0.42), w, w / 4 * 0.98, X, 0, 0.26); for (const q of [-1, 1]) t.en(OR, DORE).tube([R(x + q * w * 0.4, y0 - 0.3, H + 0.1), R(x + q * w * 0.4, y0 - 0.3, H + 0.6)], 0.03, 5);
  t.en(0xffffff, [0.1, 0, 0.3, 0.9]); const fond = (z: Zone, a: number, b: number, c0: number, c1b: number): void => t.pan(R(a, y1 - 0.06, c0), R(b, y1 - 0.06, c0), R(b, y1 - 0.06, c1b), R(a, y1 - 0.06, c1b), z), pan = (a: number): void => { t.en(0xffffff, [0.2, 0, 0.35, 0.6]).pan(R(a - 0.32, y0 - 0.02, 0.24), R(a + 0.32, y0 - 0.02, 0.24), R(a + 0.32, y0 - 0.02, 0.9), R(a - 0.32, y0 - 0.02, 0.9), ZONE.tarif); };
  t.fin(() => { if (nom === 'barbe') {
    fond(ZONE.frise, x0 + 0.05, x1 - 0.05, 1.5, 2.6); pan(x1 - 0.7); const nuage = (o: V, r: number, hex: number, k: number): void => { t.en(hex, [0, 0, 0.12, 0.7]).nappe((a, b) => { const A = a * 6.2832, B = b * Math.PI, w = r * (1 + 0.14 * Math.sin(A * 3 + k + B * 2) * Math.sin(B * 4) + 0.07 * Math.sin(A * 7 - B * 5)); return [o[0] + w * Math.sin(B) * Math.cos(A), o[1] - w * 1.3 * Math.cos(B), o[2] - w * Math.sin(B) * Math.sin(A)]; }, 9, 6, { ferme: true, teinte: (a, b) => 0.88 + 0.15 * Math.sin(a * 40 + k) * Math.sin(b * 17) }); t.en(0xf6efe0, MAT).tube([add(o, Y, -r * 2.1), add(o, Y, -r)], 0.013, 4); };
    for (let k = 0; k < 9; k++) nuage(R(x0 + 0.5 + k * (l - 1.8) / 8, y0 + 0.24, 1.6 + 0.06 * (k % 2)), 0.2, [0xff9cc8, 0x9fd8ff, 0xffc2de, 0xfff0a8][k % 4], k * 2); t.en(ACIER, CHROME).tour(R(x1 - 0.75, y0 + 0.75, 1.06), [[0.3, 0], [0.3, 0.2], [0.12, 0.22], [0.42, 0.3], [0.5, 0.52], [0.47, 0.52], [0.38, 0.32], [0, 0.3]], 16); nuage(R(x1 - 0.75, y0 + 0.75, 1.62), 0.26, 0xffb0d4, 3);
  } else if (nom === 'canards') {
    fond(ZONE.peluches, x0 + 0.05, x1 - 0.05, 1.25, 2.7); pan(x0 + 0.7); t.en(BLANC, LAQUE).tour(R(x, y0 + 1.15, 0.7), [[0, 0], [1, 0]], 4); const e2 = l / 2 - 0.45; t.en(TURQ, LAQUE).bloc(x, y0 + 1.2, 0.7, 1.12, l - 0.7, 1.35, 0.06); t.en(0x4fc4e0, [1, 0.1, 0.05, 0.9]).nappe((a, b) => R(x - e2 + 2 * e2 * a, y0 + 0.62 + 1.16 * b, 1.13 + 0.012 * Math.sin(a * 50 + b * 9)), 20, 4);
    for (let k = 0; k < 15; k++) { const a = k * 2.399, px = x - e2 + 0.25 + (2 * e2 - 0.5) * ((k * 0.618) % 1), py = y0 + 0.78 + 0.84 * ((k * 0.7548) % 1), M4 = new THREE.Matrix4().makeRotationY(a).setPosition(...R(px, py, 1.15)); t.sous(M4, () => { t.en(k % 5 === 2 ? 0xff9cc0 : 0xffd21e, [0.9, 0, 0.05, 0.7]).boule([0, 0.05, 0], 0.13, 0.08, 0.1, 9, 6); t.tube([[-0.09, 0.07, 0], [-0.17, 0.15, 0]], q => 0.05 * (1 - q) + 0.005, 6); t.boule([0.08, 0.17, 0], 0.072, 0.072, 0.07, 9, 6); t.en(0xf0701a, LAQUE).boule([0.155, 0.16, 0], 0.045, 0.014, 0.035, 6, 4); t.en(NOIRC, LAQUE); for (const s2 of [-1, 1]) t.boule([0.125, 0.195, s2 * 0.045], 0.014, 0.018, 0.014, 5, 4); }); }
    for (let k = 0; k < 5; k++) { const a = x0 + 0.9 + k * (l - 1.8) / 4; t.en(0x9a6a3a, MAT).tube([R(a, y0 + 0.25, 1.09), R(a + 0.25, y0 + 1.3, 1.75)], 0.014, 4); }
  } else if (nom === 'loterie') {
    fond(ZONE.peluches, x0 + 0.05, x1 - 0.05, 1.05, 2.7); pan(x1 - 0.7); const o = R(x, y0 + 1.1, 1.9), n = 12, q = 0.72, F: V = [0, 0, 1]; for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, P = (u: number, r: number): V => add(o, [Math.cos(u) * r, Math.sin(u) * r, 0]); t.en([ROUGE, CREME, BLEU, 0xffc62a][k % 4], [0.8, 0, 0.3, 0.8]).pan(o, P(a, q), P((a + b) / 2, q), P(b, q)); L.pose(add(P(a, q + 0.05), F, 0.05), 0.035, CHAUD, k / n); } t.en(OR, DORE).tube(Array.from({ length: 24 }, (_, k): V => add(o, [Math.cos(k / 24 * 6.2832) * (q + 0.04), Math.sin(k / 24 * 6.2832) * (q + 0.04), 0.01])), 0.045, 6, true); t.boule(add(o, F, 0.04), 0.1, 0.1, 0.07, 10, 6); t.en(BLANC, LAQUE).tube([add(o, [0, -0.85, -0.08]), add(o, [0, 0.9, -0.08])], 0.05, 6); t.en(ROUGE, LAQUE).tube([add(o, [0, 1, 0.06]), add(o, [0, 0.68, 0.06])], w2 => 0.07 * (1 - w2) + 0.005, 6);
    for (const [k, h] of [[-2.6, 0x9a5ad0], [-1.7, 0xc88a4a], [1.7, 0x4a9ae0], [2.6, 0xe86a8a]] as const) ourson(t, R(x + k * l / 7.4, y0 + 0.35, 1.06), 0.3, h);
  } else { // gaufres
    fond(ZONE.fronton, x0 + 0.05, x1 - 0.05, 1.5, 2.6); pan(x0 + 0.7); for (let k = 0; k < 6; k++) { const o = R(x0 + 0.7 + k * (l - 1.4) / 5, y0 + 0.24, 1.09); t.en(0xf6efe0, LAQUE).tour(o, [[0.12, 0], [0.19, 0.03]], 10); for (let j = 0; j < 3; j++) t.en(0xd08a34, [0.3, 0, 0, 0.7]).boite(add(o, Y, 0.05 + j * 0.05), [0.14, 0, 0], [0, 0.022, 0], [0, 0, 0.1], 0.015); t.en(k % 2 ? BLANC : 0x5a2a12, [0.6, 0, 0, 0.7]).boule(add(o, Y, 0.2), 0.08, 0.05, 0.07, 8, 5); }
  } });
}
/** Un grand ours en peluche assis, face à l'allée. */
function ourson(t: Moule, o: V, r: number, hex: number): void { const M4 = new THREE.Matrix4().makeRotationY(-Math.PI / 2).scale(new THREE.Vector3(r, r, r)).setPosition(...o); t.sous(M4, () => { const B = (x: number, y: number, z: number, a: number, b = a, c = a): void => t.boule([x, y, z], a, b, c, 9, 5); t.en(hex, [0, 0, 0.08, 0.7]); B(0, 0.62, 0, 0.5, 0.62, 0.52); B(0.05, 1.45, 0, 0.42); for (const s of [-1, 1]) { B(-0.02, 1.8, s * 0.32, 0.12, 0.17, 0.17); B(0.45, 0.22, s * 0.36, 0.42, 0.2, 0.2); B(0.22, 0.85, s * 0.5, 0.32, 0.15, 0.15); } t.en(0xf6e6cc, [0, 0, 0.1, 0.7]); B(0.36, 0.6, 0, 0.2, 0.4, 0.34); B(0.4, 1.34, 0, 0.15, 0.13, 0.18); t.en(NOIRC, LAQUE); B(0.54, 1.4, 0, 0.05, 0.045, 0.06); for (const s of [-1, 1]) B(0.42, 1.56, s * 0.15, 0.045); }); }
export function stands(t: Moule, L: Lampions): void {
  for (const s of STANDS) if (s.x > 400) baraque(t, L, s);
}
/** La caisse ronde et son dôme, les gaufres, l'arche d'entrée : avec la grande roue, dont elles sont voisines. */
export function entree(t: Moule, L: Lampions): void {
  const c = STANDS.find(s => s.nom === 'caisse')!, o = R(c.x, c.y, 0), n = 8, r = c.l / 2, P = (k: number, q: number, z: number): V => { const a = (k + 0.5) / n * 6.2832 - Math.PI / 2 + 6.2832 / n / 2 - 6.2832 / n; return R(c.x + Math.cos(a) * q, c.y + Math.sin(a) * q, z); };
  for (let k = 0; k < n; k++) { const a = P(k, r, 0.1), b = P(k + 1, r, 0.1), h = (z: number, q: V): V => [q[0], z, q[2]]; t.en(0xffffff, LAQUE).pan(a, b, h(1.05, b), h(1.05, a), part(ZONE.lambris, 0, 0, 0.5, 1)); if (k % 2 || k > 4) t.en(0x223a4a, [1, 0.3, 0.25, 0.9]).pan(h(1.1, a), h(1.1, b), h(2.35, b), h(2.35, a)); else t.en(0x2a3f4e, [1, 0.35, 0.3, 0.9]).pan(h(1.1, a), h(1.1, b), h(2.35, b), h(2.35, a)); t.en(OR, DORE).tube([a, h(2.5, a)], 0.045, 6); t.en(k % 2 ? CREME : TURQ, LAQUE).pan(h(2.35, a), h(2.35, b), h(2.6, b), h(2.6, a)); }
  t.en(OR, DORE).tour(add(o, Y, 1.05), [[r * 1.02, 0], [r * 1.08, 0.04], [r * 1.02, 0.08]], n * 2); t.en(BETON, MAT).tour(o, [[r * 1.04, 0], [r * 1.04, 0.12], [r * 0.9, 0.12]], n * 2);
  for (let k = 0; k < 16; k++) { t.en(k % 2 ? CREME : ROUGE, LAQUE); const a0 = k / 16 * 6.2832, d = 6.2832 / 16; t.nappe((a, b) => { const A = a0 + a * d, q = b < 0.25 ? 1.32 - b * 0.5 : 1.2 * Math.cos((b - 0.25) / 0.75 * 1.5); return R(c.x + r * q * Math.cos(A), c.y + r * q * Math.sin(A), 2.6 + (b < 0.25 ? b * 0.9 : 0.22 + 1.05 * Math.sin((b - 0.25) / 0.75 * 1.5))); }, 1, 8); L.pose(R(c.x + r * 1.33 * Math.cos(a0), c.y + r * 1.33 * Math.sin(a0), 2.6), 0.05, CHAUD, (k % 4) / 4); }
  t.en(CREME, MAT).tour(add(o, Y, 2.6), [[0, 0], [r * 1.32, 0]].reverse() as unknown as P2[], 16); fanion(t, add(o, Y, 3.85), 1, BLEU); enseigne(t, L, 'caisse', R(c.x, c.y - r * 1.28, 2.62), 2.3, 0.6, X, 0, 0.2);
  baraque(t, L, STANDS.find(s => s.nom === 'gaufres')!);
  // arche : deux mâts galbés, un cintre et l'enseigne, face à la place
  const { x, y0, y1, r: ra } = ARCHE, H = 3.7, u: V = [0, 0, 1], ym = (y0 + y1) / 2, l = y1 - y0; for (const y of [y0, y1]) { colonne(t, x, y, 0, H + 0.6, ra * 0.55, y === y0 ? ROUGE : BLEU, 14); t.en(OR, DORE).boule(R(x, y, H + 0.85), 0.26, 0.26, 0.26, 14, 9); fanion(t, R(x, y, H + 1), 1.3, y === y0 ? BLEU : ROUGE); for (let k = 0; k < 14; k++) { const a = k * 1.05; L.pose(R(x + Math.cos(a) * ra * 0.62, y + Math.sin(a) * ra * 0.62, 0.55 + k * 0.23), 0.045, TEINTES_AMP[k % 6], (k % 6) / 6); } }
  for (const d of [0, 0.42]) t.en(CREME, LAQUE).tube(Array.from({ length: 13 }, (_, k): V => R(x, y0 + l * k / 12, H - 0.35 + d + 0.55 * Math.sin(Math.PI * k / 12))), 0.055, 6); for (let k = 0; k < 24; k++) { const f = (a: number, d: number): V => R(x, y0 + l * a / 24, H - 0.35 + d + 0.55 * Math.sin(Math.PI * a / 24)); t.tube([f(k, k % 2 ? 0.42 : 0), f(k + 1, k % 2 ? 0 : 0.42)], 0.025, 4); L.pose(add(f(k + 0.5, -0.09), [-0.02, 0, 0]), 0.05, TEINTES_AMP[k % 6], (k % 6) / 6); }
  for (const s of [-1, 1]) enseigne(t, L, 'fete', R(x + s * 0.12, ym, H + 0.1), Math.min(6, l - 0.6), 1.5, fois(u, -s), 0.42, 0.28);
}
/** Ombre portée de tout ce qui est posé, en une seule silhouette de boîtes : rangée dans la passe d'ombre de la voie, elle remplace celles de quatre maillages. */
export function ombres(t: Moule): void {
  t.spectral(() => {
    const mat = (x: number, y: number, z: number, r: number, z0 = 0): void => t.tube([R(x, y, z0), R(x, y, z)], r, 3);
    { const { x, y, hw, hh } = PISTE, l = 2 * (hw + F_PISTE) - 0.1, p = 2 * (hh + F_PISTE) - 0.1; t.bloc(x, y, H_PISTE, H_PISTE + 1.1, l, p); t.bloc(x, y, H_PISTE + 1.1, H_PISTE + 2, l * 0.6, p * 0.6); for (const s of [-1, 1]) { t.bloc(x, y + s * (hh + 0.3), 0, 0.7, 2 * hw + 0.6, 0.2); t.bloc(x + s * (hw + 0.3), y, 0, 0.7, 0.2, 2 * hh + 0.6); for (const c of [-1, 0, 1]) mat(x + c * (hw + 0.2), y + s * (hh + 0.2), H_PISTE, 0.13); } }
    { const { x0, x1, y0, y1, z } = NOIR, l = (x1 - x0) / 5; t.bloc((x0 + x1) / 2, (y0 + y1) / 2 + 0.1, 0, z - 0.1, x1 - x0 - 0.3, y1 - y0 - 0.3); for (let k = 0; k <= 5; k++) { const x = Math.min(x1 - 0.8, Math.max(x0 + 0.8, x0 + k * l)); t.tube([R(x, y0 + 0.45, 6), R(x, y0 + 0.45, 8.1), R(x, y0 + 0.45, 11)], q => q > 0.9 ? 0.05 : 0.8, 5); } t.bloc((x0 + x1) / 2, y0 + 0.2, z, z + 2.6, 13, 0.25); }
    { const { x0, x1, y0, y1, z } = QUAI; t.bloc((x0 + x1) / 2, (y0 + y1) / 2, 0, z - 0.1, x1 - x0 - 0.2, y1 - y0 - 0.2); t.bloc((x0 + x1) / 2, 138.02, 4.6, 5.3, x1 - x0 + 0.7, 6.2); for (let k = 0; k <= 3; k++) for (const y of [y0 + 0.2, 140.6]) mat(x0 + 0.3 + k * (x1 - x0 - 0.6) / 3, y, 4.6, 0.09); }
    { const { x, y, z } = ROUE; for (const d of [-1, 1]) for (const c of [-1, 1]) { t.tube([R(x + c * 9, y + d * 3, 0), R(x, y + d * 2.1, z)], q => 0.5 - 0.2 * q, 3); mat(x + c * 4.6, y - 1.6, 5.3, 0.1); } t.bloc(x, y, 0, 0.45, 10, 3.8); t.bloc(x, y - 1.75, 2.8, 4.7, 7.4, 0.2); }
    { const { x, y, z, x0 } = { ...BASSIN, x: (BASSIN.x0 + BASSIN.x1) / 2, y: (BASSIN.y0 + BASSIN.y1) / 2 }; t.bloc(x, BASSIN.y1 + 0.9, 0, 1.3, BASSIN.x1 - x0, 1.4); for (const s of [-1, 1]) t.bloc(x, y + s * ((BASSIN.y1 - BASSIN.y0) / 2 - 0.2), 0, z - 0.05, BASSIN.x1 - x0, 0.3); }
    for (const s of STANDS) { const { x, y, l, p } = s; if (s.nom === 'caisse') { mat(x, y, 3.4, l / 2 + 0.2); continue; } t.bloc(x, y, 2.8, 3.3, l, p); t.bloc(x, y + p / 2 - 0.1, 0, 2.8, l - 0.1, 0.1); for (const e of [-1, 1]) t.bloc(x + e * (l / 2 - 0.08), y + 0.25, 0, 2.8, 0.1, p - 0.6); }
    { const { x, y0, y1 } = ARCHE; for (const y of [y0, y1]) mat(x, y, 4.6, 0.24); t.bloc(x, (y0 + y1) / 2, 3.7, 5, 0.2, 5.8); }
  });
}
/** Guirlandes de mât en mât le long de l'allée, au-dessus des têtes. */
export function guirlandes(t: Moule, L: Lampions): void {
  for (const [x, y] of POTEAUX) { t.en(BETON, MAT).tour(R(x, y, 0), [[0.26, 0], [0.26, 0.14], [0.12, 0.2]], 10); t.en(ROUGE, LAQUE).tube([R(x, y, 0.15), R(x, y, 4.5)], q => 0.075 - 0.02 * q, 8); t.en(CREME, LAQUE); t.fin(() => { for (let k = 0; k < 6; k++) t.tube(Array.from({ length: 5 }, (_, j): V => { const a = j / 4 * 3.1416, z = 0.45 + k * 0.66 + j / 4 * 0.33; return R(x + Math.cos(a) * 0.074, y + Math.sin(a) * 0.074, z); }), 0.02, 3); }); t.en(OR, DORE).boule(R(x, y, 4.58), 0.13, 0.13, 0.13, 10, 7); }
  for (let k = 1; k < POTEAUX.length; k++) { const a = POTEAUX[k - 1], b = POTEAUX[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 16) continue; const f = (q: number): V => R(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, 4.45 - 0.075 * l * 4 * q * (1 - q)); t.en(NOIRC, MAT).tube(Array.from({ length: 11 }, (_, j) => f(j / 10)), 0.012, 3); const n = Math.round(l / 0.55); for (let j = 1; j < n; j++) L.pose(add(f(j / n), Y, -0.07), 0.052, [CHAUD, 0xff5a4a, CHAUD, 0x6adf6a, CHAUD, 0x5ab4ff, CHAUD, 0xff8ad0][j % 8], 0, 0); }
}
/** Lueurs au sol des guirlandes, la nuit : disques dont la couleur s'éteint vers le bord. */
export function lueurs(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], i: number[] = [], D: [number, number, number, number][] = [[331, 141.5, 9, 0xffa850], [354, 135.4, 8, 0xffa850], [367, 136.2, 11, 0x9ad0ff], [380, 135.4, 8, 0xffa850], [406, 134.6, 9, 0xffa850], [420, 135.6, 7, 0xffa850], [ARCHE.x, (ARCHE.y0 + ARCHE.y1) / 2, 8, 0xffb060], [486, 141, 10, 0x7aff6a], [508, 141, 12, 0xb07aff], [530, 141, 10, 0x7aff6a], ...STANDS.map((s): [number, number, number, number] => [s.x, s.y - s.p / 2 - 0.6, s.l * 0.95, s.nom === 'barbe' ? 0xff9ac0 : 0xffb060])], k = new THREE.Color();
  for (const [x, y, r, h] of D) { const s = p.length / 3; k.setHex(h); p.push(...R(x, y, 0.05)); c.push(k.r, k.g, k.b); for (const [q, f] of [[0.33, 0.6], [0.66, 0.2], [1, 0]]) for (let j = 0; j < 16; j++) { const a = j / 16 * 6.2832; p.push(...R(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q * 0.75, 0.05)); c.push(k.r * f, k.g * f, k.b * f); } for (let j = 0; j < 16; j++) { const n = (j + 1) % 16; i.push(s, s + 1 + j, s + 1 + n); for (const b of [1, 17]) i.push(s + b + j, s + b + 16 + j, s + b + 16 + n, s + b + j, s + b + 16 + n, s + b + n); } }
  // sous les tubes allumés, le plancher des autos luit de sa propre teinte
  carreaux((x0, y0, x1, y1, t) => { const s = p.length / 3; for (const [u, v] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { p.push(...R(u, v, 0.2)); c.push(t[0] * 1.9, t[1] * 1.2, t[2] * 0.6); } i.push(s, s + 1, s + 2, s, s + 2, s + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
