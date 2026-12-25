// La foire des Tuileries dessinée (docs/domaines/zones.md) : montée avec le jardin (zones/zones.ts, `completerZone`), jamais avant. Tout est
// fait de couleurs de sommets : le décor fixe et ce qui bouge portent le matériau du mobilier (`vcFlat`), les ampoules et les monstres un
// matériau sans lumière. Ce qui bouge est posé à chaque image par jeu/foire.ts.
import * as THREE from 'three';
import { AUTO, BASSIN, NOIR, piedsVoie, PISTE, QUAI, ROUE, TRAIN, tunnel, vols } from '@shared/foire';
import { laVoie, PAS_VOIE, V_AIR, V_CHAINE } from '@shared/foire-rail';
import { R, Tas, type V } from './foire-geo';
import { vcFlat } from './outils';

const ROUGE = 0xd9243c, CREME = 0xf5ecd6, OR = 0xf0b429, NUIT = 0x24306e, VIOLET = 0x5b2a86, TURQ = 0x17a7a5, ACIER = 0x6d7683, NOIRC = 0x16131c, BOIS = 0xb98a55, ROSE = 0xff5fa2;
const X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1];
const k3 = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k], plus = (...a: V[]): V => a.reduce((s, b) => [s[0] + b[0], s[1] + b[1], s[2] + b[2]], [0, 0, 0] as V);

/** Repère de la voie au rang i : point, avant, haut, droite (rendu). */
function repere(i: number): { o: V; f: V; u: V; d: V } {
  const v = laVoie(), a = 3 * i, f = R(v.f[a], v.f[a + 1], v.f[a + 2]), u = R(v.u[a], v.u[a + 1], v.u[a + 2]);
  return { o: R(v.p[a], v.p[a + 1], v.p[a + 2]), f, u, d: [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]] };
}
function voie(t: Tas, A: Tas, B: Tas): void {
  const v = laVoie(), pas = 4; let avant: ReturnType<typeof repere> | null = null;
  const at = (r: ReturnType<typeof repere>, d: number, h: number): V => plus(r.o, k3(r.d, d), k3(r.u, h));
  for (let i = 0, n = 0; i < v.n; i += pas, n++) {
    const r = repere(i), air = v.genre[i] === V_AIR;
    if (avant && !air) {
      for (const s of [-0.55, 0.55]) { const a = avant, q = 0.07; for (const [d0, h0, d1, h1, w] of [[-q, 0, q, 0, 1], [q, 0, q, -0.14, 0], [-q, -0.14, -q, 0, 0]] as const) t.quad(at(a, s + d0, h0 - 0.12), at(a, s + d1, h1 - 0.12), at(r, s + d1, h1 - 0.12), at(r, s + d0, h0 - 0.12), ROUGE, w ? r.u : k3(r.d, d0 > 0 ? 1 : -1)); }
      const c = v.genre[i] === V_CHAINE ? OR : CREME, q = 0.17; for (const [d0, h0, d1, h1, w] of [[-q, q, q, q, 0], [q, q, q, -q, 1], [q, -q, -q, -q, 2], [-q, -q, -q, q, 3]] as const) t.quad(at(avant, d0, h0 - 0.62), at(avant, d1, h1 - 0.62), at(r, d1, h1 - 0.62), at(r, d0, h0 - 0.62), c, w === 0 ? r.u : w === 2 ? k3(r.u, -1) : k3(r.d, w === 1 ? 1 : -1));
      // traverse en V, de l'épine aux deux rails
      for (const s of [-1, 1]) for (const e of [1, -1]) t.quad(at(r, s * 0.1, -0.5), at(r, s * 0.55, -0.24), plus(at(r, s * 0.55, -0.24), k3(r.f, 0.12)), plus(at(r, s * 0.1, -0.5), k3(r.f, 0.12)), NUIT, k3(r.u, e));
      if (n % 3 === 0 && v.genre[i] !== V_CHAINE) (n % 2 ? A : B).ampoule(at(r, 0, -0.86), 0.09, n % 4 ? OR : ROSE);
    }
    avant = air ? null : r;
  }
  for (const [x, y, z] of piedsVoie()) { t.tube(R(x, y, 0), R(x, y, z), 0.24, CREME, 6, 0.17); t.bloc(x, y, 0, 0.35, 1, 1, ACIER); }
  // au bord de chaque vol : butée rayée et grand cerceau d'ampoules que le train traverse
  for (const [s0, s1] of vols()) for (const s of [s0, s1]) {
    const r = repere(Math.round(s / PAS_VOIE)); for (let k = 0; k < 4; k++) t.boite(at(r, -0.6 + k * 0.4, -0.3), k3(r.d, 0.2), k3(r.u, 0.16), k3(r.f, 0.12), k % 2 ? OR : NOIRC);
    const n = 28, o = (k: number, q: number): V => at(r, Math.cos(k / n * 6.2832) * q, 0.75 + Math.sin(k / n * 6.2832) * q);
    for (let k = 0; k < n; k++) { t.tube(o(k, 2.5), o(k + 1, 2.5), 0.1, VIOLET, 4); (k % 2 ? A : B).ampoule(o(k, 2.3), 0.14, k % 4 < 2 ? OR : 0xff3b30); }
    t.tube(at(r, 0, -1.75), at(r, 0, -0.6), 0.1, VIOLET, 5);
  }
}
function gare(t: Tas, A: Tas, B: Tas): void {
  const l = QUAI.x1 - QUAI.x0, xm = (QUAI.x0 + QUAI.x1) / 2; t.bloc(xm, (QUAI.y0 + QUAI.y1) / 2, 0, QUAI.z, l, QUAI.y1 - QUAI.y0, VIOLET); t.bloc(xm, (QUAI.y0 + QUAI.y1) / 2, QUAI.z, QUAI.z + 0.08, l + 0.2, QUAI.y1 - QUAI.y0 + 0.2, CREME);
  for (let k = 0; k < 4; k++) t.bloc(xm, QUAI.y0 - 0.2 - k * 0.32, 0, QUAI.z - (k + 1) * 0.3, 3.4, 0.34, BOIS);
  for (let k = 0; k <= 3; k++) for (const y of [QUAI.y0 + 0.15, 140.6]) t.tube(R(QUAI.x0 + 0.3 + k * (l - 0.6) / 3, y, 0), R(QUAI.x0 + 0.3 + k * (l - 0.6) / 3, y, 4.6), 0.09, OR, 6);
  // toit rayé en deux pans
  const n = 10; for (let k = 0; k < n; k++) { const a = QUAI.x0 - 0.4 + k * (l + 0.8) / n, b = a + (l + 0.8) / n, c = k % 2 ? CREME : ROUGE;
    for (const [y0, w] of [[134.8, 1], [141.2, -1]] as const) for (const e of [1, -1]) t.quad(R(a, y0, 4.5), R(b, y0, 4.5), R(b, 138, 5.9), R(a, 138, 5.9), c, k3([0, 1, w * 0.4], e)); }
  for (let k = 0; k < 30; k++) (k % 2 ? A : B).ampoule(R(QUAI.x0 - 0.2 + k * (l + 0.4) / 29, 134.75, 4.42), 0.1, k % 3 ? OR : ROSE);
  B.texte('GRAND HUIT', R(xm, 134.7, 6.2), X, Y, 0.27, 0xffd23f); t.boite(R(xm, 135.1, 6.75), [6.1, 0, 0], [0, 1, 0], [0, 0, 0.12], VIOLET); for (const c of [-5, 5]) t.tube(R(xm + c, 135.1, 4.6), R(xm + c, 135.1, 6), 0.08, OR, 5);
}
function piste(t: Tas, A: Tas, B: Tas): void {
  const { x, y, hw, hh } = PISTE; t.bloc(x, y, 0, 0.18, hw * 2, hh * 2, 0x353a44);
  for (let i = -6; i < 6; i++) for (let j = -4; j < 4; j++) if ((i + j) & 1) t.quad(R(x + i * hw / 6, y + j * hh / 4, 0.19), R(x + (i + 1) * hw / 6, y + j * hh / 4, 0.19), R(x + (i + 1) * hw / 6, y + (j + 1) * hh / 4, 0.19), R(x + i * hw / 6, y + (j + 1) * hh / 4, 0.19), 0x474e5b, Y);
  for (const s of [-1, 1]) { t.bloc(x, y + s * (hh + 0.2), 0, 0.62, hw * 2 + 0.8, 0.4, ROUGE); t.bloc(x + s * (hw + 0.2), y, 0, 0.62, 0.4, hh * 2, ROUGE); t.bloc(x, y + s * (hh + 0.2), 0.62, 0.78, hw * 2 + 0.8, 0.5, CREME); t.bloc(x + s * (hw + 0.2), y, 0.62, 0.78, 0.5, hh * 2, CREME); }
  const H = 5.2; for (const cx of [-1, 0, 1]) for (const cy of [-1, 1]) { t.tube(R(x + cx * (hw + 0.2), y + cy * (hh + 0.2), 0.6), R(x + cx * (hw + 0.2), y + cy * (hh + 0.2), H), 0.14, CREME, 7); }
  // le toit : grille d'alimentation dessous, bandeau rayé, ampoules
  t.boite(R(x, y, H + 0.1), [hw + 0.7, 0, 0], [0, 0.1, 0], [0, 0, hh + 0.7], NUIT); for (let k = -8; k <= 8; k++) t.boite(R(x + k * hw / 8, y, H - 0.06), [0.03, 0, 0], [0, 0.03, 0], [0, 0, hh], ACIER);
  const n = 22; for (let k = 0; k < n; k++) for (const s of [-1, 1]) t.boite(R(x - hw - 0.7 + (k + 0.5) * (hw + 0.7) * 2 / n, y + s * (hh + 0.75), H + 0.55), [(hw + 0.7) / n, 0, 0], [0, 0.6, 0], [0, 0, 0.06], k % 2 ? CREME : TURQ);
  const m = 14; for (let k = 0; k < m; k++) for (const s of [-1, 1]) t.boite(R(x + s * (hw + 0.75), y - hh - 0.7 + (k + 0.5) * (hh + 0.7) * 2 / m, H + 0.55), [0.06, 0, 0], [0, 0.6, 0], [0, 0, (hh + 0.7) / m], k % 2 ? CREME : TURQ);
  for (let k = 0; k <= 44; k++) for (const s of [-1, 1]) (k % 2 ? A : B).ampoule(R(x - hw - 0.7 + k * (hw + 0.7) * 2 / 44, y + s * (hh + 0.85), H - 0.05), 0.09, k % 3 ? OR : ROSE);
  t.boite(R(x, y - hh - 0.9, H + 2.05), [8.6, 0, 0], [0, 1, 0], [0, 0, 0.1], VIOLET); A.texte('AUTOS TAMPON', R(x, y - hh - 1.05, H + 1.55), X, Y, 0.28, 0x5ff2ff);
}
function roueFixe(t: Tas, A: Tas): void {
  const { x, y, z } = ROUE; for (const d of [-1, 1]) { for (const c of [-1, 1]) { t.tube(R(x + c * 9, y + d * 3, 0), R(x, y + d * 2.1, z), 0.38, CREME, 7, 0.26); t.bloc(x + c * 9, y + d * 3, 0, 0.7, 1.7, 1.7, ACIER); t.tube(R(x + c * 4.6, y + d * 2.6, z * 0.49), R(x - c * 4.6, y + d * 2.6, z * 0.49), 0.12, CREME, 5); } t.tube(R(x + 9, y + d * 3, 0.4), R(x - 9, y + d * 3, 0.4), 0.12, CREME, 5); }
  t.tube(R(x, y - 2.5, z), R(x, y + 2.5, z), 0.55, OR, 10);
  t.bloc(x, y, 0, 0.45, 10, 3.8, VIOLET); t.bloc(x, y, 0.45, 0.53, 10.2, 4, CREME); for (let k = 0; k < 2; k++) t.bloc(x, y - 2.1 - k * 0.35, 0, 0.3 - k * 0.15, 3.4, 0.36, BOIS);
  t.boite(R(x, y - 3.4, 6.3), [6.2, 0, 0], [0, 0.95, 0], [0, 0, 0.1], NUIT); for (const c of [-5.6, 5.6]) t.tube(R(x + c, y - 3.4, 0), R(x + c, y - 3.4, 7.2), 0.1, OR, 6); A.texte('GRANDE ROUE', R(x, y - 3.55, 5.8), X, Y, 0.25, 0xffd23f);
}
function noir(t: Tas, S: Tas, L: Tas): void {
  const { x0, x1, y0, y1, z } = NOIR, v = laVoie(), g = (s: number) => v.p[3 * Math.round(s / PAS_VOIE) + 1], [s0, s1] = tunnel(), ye = g(s0), yo = g(s1), w = 2.3, h = 5.2;
  // coque dehors, intérieur noir, une ouverture à chaque bout
  const face = (x: number, yt: number, s: number) => { for (const [T, xx, c, d] of [[t, x, 0x2c1a45, s], [S, x - s * 0.15, 0x020104, -s]] as const) { const q = (a: number, b: number, c0: number, c1: number) => T.quad(R(xx, a, c0), R(xx, b, c0), R(xx, b, c1), R(xx, a, c1), c, [d, 0, 0]); q(y0, yt - w, 0, z); q(yt + w, y1, 0, z); q(yt - w, yt + w, h, z); } };
  face(x1, ye, 1); face(x0, yo, -1);
  for (const [T, e, c, d] of [[t, 0, 0x33204f, 1], [S, 0.15, 0x020104, -1]] as const) { for (const [y, s] of [[y0 + e, -1], [y1 - e, 1]] as const) T.quad(R(x0, y, 0), R(x1, y, 0), R(x1, y, z), R(x0, y, z), c, [0, 0, -s * d]); T.quad(R(x0, y0, z - e), R(x1, y0, z - e), R(x1, y1, z - e), R(x0, y1, z - e), T === t ? 0x1c1130 : c, [0, d, 0]); }
  S.quad(R(x0, y0, 0.03), R(x1, y0, 0.03), R(x1, y1, 0.03), R(x0, y1, 0.03), 0x030206, Y);
  // façades : créneaux, fausses fenêtres rouges, coulures vertes
  for (let k = 0; k < 24; k++) t.bloc(x0 + (k + 0.5) * (x1 - x0) / 24, y0 + 0.3, z, z + (k % 2 ? 0.5 : 1.3), 1.8, 0.6, 0x2c1a45);
  for (let k = 0; k < 9; k++) { const x = x0 + 5 + k * 7.6; L.quad(R(x - 0.7, y0 - 0.04, 3.4), R(x + 0.7, y0 - 0.04, 3.4), R(x + 0.45, y0 - 0.04, 5.4), R(x - 0.45, y0 - 0.04, 5.2), k % 3 ? 0xff5a1f : 0x7dff3a, Z); for (const e of [-0.25, 0.25]) t.boite(R(x + e, y0 - 0.1, 4.4), [0.05, 0, 0], [0, 1.1, 0], [0, 0, 0.04], NOIRC); for (let j = 0; j < 3; j++) t.quad(R(x + 2 + j * 0.8, y0 - 0.03, z), R(x + 2.6 + j * 0.8, y0 - 0.03, z), R(x + 2.35 + j * 0.8, y0 - 0.03, z - 1 - (k * 7 + j * 5) % 4 * 0.6), R(x + 2.3 + j * 0.8, y0 - 0.03, z - 1 - (k * 7 + j * 5) % 4 * 0.6), 0x4fae3b, Z); }
  L.texte('TUNNEL DE LA PEUR', R((x0 + x1) / 2, y0 - 0.12, z + 1.9), X, Y, 0.42, 0xff2d2d); t.boite(R((x0 + x1) / 2, y0 + 0.1, z + 2.75), [16.5, 0, 0], [0, 1.45, 0], [0, 0, 0.1], NOIRC);
  // la gueule : le train entre entre ses dents (elle regarde vers l'est, d'où il arrive)
  const m = (dx: number, dy: number, dz: number): V => R(x1 + dx, ye + dy, dz); const VERT = 0x3f8f3a, LEVRE = 0x9c1f3b;
  for (let k = 0; k < 14; k++) { const a = Math.PI * k / 13, b = Math.PI * (k + 0.5) / 13; t.boule(m(0.5, Math.cos(a) * 3.1, 1.2 + Math.sin(a) * 4.6), 0.8, 0.75, 0.75, LEVRE, 7, 5); if (k > 1 && k < 12) { const c = m(0.9, Math.cos(b) * 2.5, 1.2 + Math.sin(b) * 4); t.tube(c, plus(c, [0.2, -1.25 * Math.sin(b), 0.5 * Math.cos(b)]), 0.32, CREME, 6, 0.02); } }
  t.boule(m(-1.4, 0, 8.3), 3, 2.9, 4.6, VERT, 12, 8); for (const s of [-1, 1]) { t.boule(m(0.9, s * 1.9, 8.9), 1.1, 1.2, 1.2, CREME, 10, 8); L.boule(m(1.75, s * 1.75, 8.8), 0.4, 0.6, 0.55, 0xff2200, 8, 6); t.boite(m(1.3, s * 2, 10.1), [0.9, 0, 0], [0, 0.22, s * 0.12], [0, 0.35 * s, 1.3], 0x24551f); t.tube(m(-1, s * 3.2, 10), m(-1, s * 4.6, 12.6), 0.7, 0xd8c9a0, 7, 0.05); t.boule(m(1.6, s * 0.45, 7.5), 0.3, 0.3, 0.25, 0x24551f, 6, 5); }
}
function bassin(t: Tas): void {
  const { x0, x1, y0, y1, z } = BASSIN, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2; for (const s of [y0, y1]) { t.bloc(xm, s, 0, z, x1 - x0, 0.45, CREME); t.bloc(xm, s, z, z + 0.08, x1 - x0 + 0.1, 0.6, TURQ); } for (const s of [x0, x1]) t.bloc(s, ym, 0, 0.5, 0.45, y1 - y0, CREME);
  // rochers
  for (let k = 0; k < 9; k++) t.boule(R(x0 + 1 + k * 2.7, y1 + 0.9 + (k % 2) * 0.3, 0.4), 1.2, 0.9 + (k * 5 % 3) * 0.45, 0.9, k % 2 ? 0x7a746a : 0x938c80, 6, 4);
}

// ---- Ce qui bouge
function roueMobile(): [Tas, Tas] {
  const t = new Tas(), L = new Tas(1.25), n = 40, at = (k: number, q: number, y: number): V => [Math.sin(k / n * 6.28318) * q, -Math.cos(k / n * 6.28318) * q, y], r = ROUE.r;
  for (const y of [-1.35, 1.35]) for (let k = 0; k < n; k++) { t.tube(at(k, r, y), at(k + 1, r, y), 0.14, CREME, 5); t.tube(at(k, r - 2.2, y), at(k + 1, r - 2.2, y), 0.08, ROUGE, 4); t.tube(at(k, r, y), at(k + (k % 2 ? 1 : -1), r - 2.2, y), 0.05, CREME, 3); if (k % 2 === 0) { t.tube([0, 0, y * 1.2], at(k, r - 2.2, y), 0.06, CREME, 3); for (let j = 1; j < 9; j++) L.ampoule(at(k, 2 + j * 1.9, y * 1.12), 0.13, [OR, ROSE, 0x5ff2ff][(k / 2 + j) % 3]); } L.ampoule(at(k, r + 0.2, y * 1.1), 0.17, k % 2 ? OR : 0xff3b30); }
  for (let k = 0; k < ROUE.n; k++) t.tube(at(k * 2, r, -1.35), at(k * 2, r, 1.35), 0.09, ACIER, 5);
  return [t, L];
}
/** Une nacelle, origine à son axe ; ouverte sur les côtés. */
function nacelleGeo(): Tas {
  const t = new Tas(), h = ROUE.pend, W = CREME; t.boite([0, -h - 0.06, 0], [0.95, 0, 0], [0, 0.07, 0], [0, 0, 0.75], NUIT);
  for (const s of [-1, 1]) { t.boite([s * 0.93, -h + 0.4, 0], [0.04, 0, 0], [0, 0.42, 0], [0, 0, 0.75], W); t.boite([0, -h + 0.4, s * 0.73], [0.95, 0, 0], [0, 0.42, 0], [0, 0, 0.04], W); t.boite([s * 0.66, -h + 0.38, 0], [0.24, 0, 0], [0, 0.07, 0], [0, 0, 0.66], 0x8d949c); for (const d of [-1, 1]) t.tube([s * 0.9, -h + 0.8, d * 0.7], [s * 0.5, -0.25, d * 0.4], 0.035, ACIER, 4); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, b = (k + 1) / 8 * 6.2832, P = (q: number): V => [Math.cos(q) * 1.15, -0.35, Math.sin(q) * 0.95]; for (const e of [1, -1]) t.quad(P(a), P(b), [0, 0.12, 0], [0, 0.12, 0], k % 2 ? CREME : W, [Math.cos(a), e, Math.sin(a)]); }
  return t;
}
/** Wagon : origine au plancher, avant vers +x. */
function wagonGeo(tete: boolean): Tas {
  const t = new Tas(), C = tete ? ROUGE : NUIT; t.boite([0, -0.02, 0], [1.2, 0, 0], [0, 0.08, 0], [0, 0, 0.68], NOIRC);
  for (const s of [-1, 1]) { t.boite([0, 0.3, s * 0.7], [1.2, 0, 0], [0, 0.3, 0], [0, 0, 0.05], C); t.boite([0, 0.61, s * 0.7], [1.22, 0, 0], [0, 0.03, 0], [0, 0, 0.07], OR); for (const x of [-0.8, 0.8]) t.boite([x, -0.14, s * 0.55], [0.17, 0, 0], [0, 0.1, 0], [0, 0, 0.1], ACIER); }
  t.boite([1.2, 0.32, 0], [0.05, 0, 0], [0, 0.32, 0], [0, 0, 0.72], C); t.boite([-1.2, 0.5, 0], [0.05, 0, 0], [0, 0.55, 0], [0, 0, 0.72], C);
  t.boite([-0.55, 0.32, 0], [0.32, 0, 0], [0, 0.09, 0], [0, 0, 0.62], 0x2b2f3a); t.boite([-0.9, 0.75, 0], [0.08, 0, 0], [0, 0.42, 0], [0, 0, 0.62], 0x2b2f3a); t.tube([0.12, 0.78, -0.6], [0.12, 0.78, 0.6], 0.045, OR, 5);
  if (tete) { // figure de proue : tête de dragon
    t.boule([1.65, 0.35, 0], 0.75, 0.42, 0.5, 0x2f8f4a, 9, 6); t.boule([2.2, 0.28, 0], 0.5, 0.26, 0.36, 0x3aa557, 8, 5); for (const s of [-1, 1]) { t.boule([1.95, 0.7, s * 0.27], 0.17, 0.17, 0.15, CREME, 7, 5); t.boule([2.07, 0.72, s * 0.29], 0.08, 0.1, 0.08, 0xc01010, 6, 4); t.tube([1.55, 0.65, s * 0.25], [1.05, 1.15, s * 0.4], 0.1, CREME, 5, 0.01); for (let k = 0; k < 3; k++) t.tube([2.2 + k * 0.17, 0.16, s * (0.3 - k * 0.05)], [2.2 + k * 0.17, -0.04, s * (0.3 - k * 0.05)], 0.05, CREME, 4, 0.005); } }
  return t;
}
/** Mannequin de crash-test assis, origine au plancher ; `leve` : bras en l'air. */
function mannequin(leve: boolean): Tas {
  const t = new Tas(), J = 0xf2b705, N = 0x1b1b1f; t.boule([-0.5, 0.72, 0], 0.17, 0.36, 0.22, J, 7, 5); t.boule([-0.46, 1.24, 0], 0.14, 0.17, 0.13, J, 8, 6); t.boite([-0.5, 0.98, 0], [0.05, 0, 0], [0, 0.08, 0], [0, 0, 0.05], N);
  for (const s of [-1, 1]) { t.quad([-0.31, 0.72, 0], [-0.31, 0.72, s * 0.1], [-0.31, 0.82, s * 0.1], [-0.31, 0.82, 0], s > 0 ? N : CREME, X); t.tube([-0.5, 0.48, s * 0.12], [-0.08, 0.52, s * 0.14], 0.075, N, 5); t.tube([-0.08, 0.52, s * 0.14], [0.02, 0.12, s * 0.14], 0.065, J, 5); if (leve) { t.tube([-0.5, 0.95, s * 0.2], [-0.4, 1.25, s * 0.34], 0.05, N, 5); t.tube([-0.4, 1.25, s * 0.34], [-0.3, 1.58, s * 0.4], 0.045, J, 5); } else { t.tube([-0.5, 0.95, s * 0.2], [-0.2, 0.72, s * 0.26], 0.05, N, 5); t.tube([-0.2, 0.72, s * 0.26], [0.1, 0.8, s * 0.14], 0.045, J, 5); } }
  return t;
}
/** Auto tamponneuse : boudin (fixe) et carrosserie (teintée par auto), origine au sol, avant vers +x. */
function autoGeo(): [Tas, Tas] {
  const b = new Tas(), t = new Tas(), n = 18, P = (k: number, q: number, h: number): V => { const a = k / n * 6.2832, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.7) * 1.08 * q, h, Math.sign(s) * Math.pow(Math.abs(s), 0.7) * 0.82 * q]; };
  for (let k = 0; k < n; k++) { const d: V = [Math.cos(k / n * 6.28), 0, Math.sin(k / n * 6.28)]; b.quad(P(k, 1, 0.12), P(k + 1, 1, 0.12), P(k + 1, 1, 0.4), P(k, 1, 0.4), NOIRC, d); b.quad(P(k, 1, 0.4), P(k + 1, 1, 0.4), P(k + 1, 0.86, 0.44), P(k, 0.86, 0.44), 0x2a2a30, Y); t.quad(P(k, 0.86, 0.42), P(k + 1, 0.86, 0.42), P(k + 1, 0.76, 0.78), P(k, 0.76, 0.78), 0xffffff, plus(d, Y)); t.quad(P(k, 0.76, 0.78), P(k + 1, 0.76, 0.78), P(k + 1, 0.62, 0.74), P(k, 0.62, 0.74), 0xffffff, Y); b.quad(P(k, 0.62, 0.74), P(k + 1, 0.62, 0.74), P(k + 1, 0.55, 0.16), P(k, 0.55, 0.16), 0x23262e, k3(d, -1)); b.quad(P(k, 0.6, 0.17), P(k + 1, 0.6, 0.17), [0, 0.17, 0], [0, 0.17, 0], 0x15171c, Y); }
  t.boule([0.72, 0.66, 0], 0.42, 0.2, 0.46, 0xffffff, 9, 5); b.boite([-0.42, 0.36, 0], [0.24, 0, 0], [0, 0.07, 0], [0, 0, 0.36], 0xb0231f); b.boite([-0.68, 0.72, 0], [0.06, 0, 0], [0, 0.36, 0], [0, 0, 0.38], 0xb0231f); b.tube([0.42, 0.7, 0], [0.16, 0.86, 0], 0.03, ACIER, 5); b.tube([0.17, 0.85, 0], [0.13, 0.88, 0], 0.17, NOIRC, 9);
  for (const s of [-1, 1]) b.boule([1, 0.62, s * 0.3], 0.07, 0.08, 0.08, 0xfff6c8, 6, 4); b.tube([-0.82, 0.6, 0], [-0.82, 5.05, 0], 0.025, ACIER, 4); b.boite([-0.82, 5.06, 0], [0.14, 0, 0], [0, 0.02, 0], [0, 0, 0.05], OR); return [b, t];
}
/** Les monstres du tunnel, chacun face à +x (d'où vient le train), origine au sol. Éclairés par en dessous. */
export const MONSTRES = ['yeux', 'araignee', 'squelette', 'gluant', 'gueule'] as const;
function monstre(nom: typeof MONSTRES[number]): Tas {
  const t = new Tas(3.2, [0.75, -0.62, 0.22]), F = new Tas(3.4);
  if (nom === 'yeux') { for (let k = 0; k < 26; k++) { const s = k % 2 ? 1 : -1, x = -k * 1.05, h = 1 + (k * 37 % 17) / 17 * 4.4, z = s * (3.2 + (k * 13 % 7) / 7 * 0.7), c = [0xff2a1a, 0xffc21a, 0x9dff2a][k % 3], q = 0.11 + (k * 5 % 4) * 0.035; for (const d of [-1, 1]) { F.boule([x, h, z + d * q * 1.3], q, q * 0.75, q, c, 8, 5); t.boule([x + d * 0.02 + q * 0.75, h, z + d * q * 1.3], q * 0.4, q * 0.62, q * 0.3, 0, 5, 4); } } }
  if (nom === 'araignee') { const C = 0x4b2a6e; t.boule([-1.3, 0, 0], 1.6, 1.25, 1.4, C, 10, 7); t.boule([0.35, -0.1, 0], 0.85, 0.75, 0.85, 0x5d3787, 9, 6); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) { const a = 0.55 + k * 0.62, x = Math.cos(a), z = s * Math.sin(a), g: V = [x * 1.9, 1.35, z * 1.9]; t.tube([x * 0.5, 0, z * 0.5], g, 0.13, C, 5, 0.1); t.tube(g, [x * 3.1, -1.5, z * 3.1], 0.1, 0x8a4fc4, 5, 0.02); } for (let k = 0; k < 3; k++) F.boule([1.05 - k * 0.13, 0.12 + k * 0.23, s * (0.18 + k * 0.14)], 0.15 - k * 0.025, 0.15 - k * 0.025, 0.14, 0xff1a1a, 6, 5); t.tube([1, -0.35, s * 0.25], [1.25, -1.05, s * 0.12], 0.12, 0xf2e8c8, 5, 0.01); } t.tube([-1.2, 1, 0], [-1.2, 9, 0], 0.03, 0xaaaaaa, 3); }
  if (nom === 'squelette') { const O = 0xe9e2c4; t.boule([0, 3.3, 0], 0.85, 0.95, 0.8, O, 11, 8); t.boite([0.3, 2.35, 0], [0.45, 0, 0], [0, 0.16, 0], [0, 0, 0.45], O); for (let k = -2; k <= 2; k++) for (const h of [2.62, 2.52]) t.boite([0.74, h, k * 0.17], [0.04, 0, 0], [0, 0.09, 0], [0, 0, 0.06], h > 2.6 ? 0xffffff : 0xd6cc9e); for (const s of [-1, 1]) { t.boule([0.62, 3.35, s * 0.32], 0.27, 0.3, 0.24, 0x050308, 7, 5); F.boule([0.76, 3.33, s * 0.31], 0.15, 0.13, 0.11, 0x3affd0, 6, 4); for (let k = 0; k < 5; k++) t.tube([-0.1, 1.9 - k * 0.28, 0], [0.35, 1.8 - k * 0.28, s * 0.62], 0.055, O, 4); t.tube([0, 1.95, s * 0.65], [1.1, 2.5, s * 1.3], 0.08, O, 5); t.tube([1.1, 2.5, s * 1.3], [2.1, 2.9, s * 0.95], 0.07, O, 5); for (let k = -1; k <= 1; k++) t.tube([2.1, 2.9, s * 0.95], [2.65, 2.85 + k * 0.1, s * 0.95 + k * 0.24], 0.045, O, 4, 0.01); } t.tube([-0.15, 0, 0], [-0.1, 2.3, 0], 0.09, O, 5); for (let k = 0; k < 9; k++) t.tri([-0.5, 2.2, -1 + k * 0.22], [-0.5, 2.2, -0.75 + k * 0.22], [-0.6, 0.1 + (k * 7 % 3) * 0.3, -0.9 + k * 0.22], 0x2c4a7a); }
  if (nom === 'gluant') { const V1 = 0x57c72b; t.boule([0, 1.6, 0], 1.3, 1.7, 1.5, V1, 12, 9); t.boule([0.75, 1.25, 0], 0.65, 0.5, 0.95, 0x2a0410, 9, 6); for (let k = -3; k <= 3; k++) { t.tube([1.25, 1.68, k * 0.24], [1.35, 1.32, k * 0.23], 0.09, 0xffffff, 4, 0.01); t.tube([1.2, 0.85, k * 0.24], [1.32, 1.15, k * 0.23], 0.08, 0xffffff, 4, 0.01); } for (const [z, h, q] of [[0, 2.65, 0.42], [-0.75, 2.3, 0.26], [0.8, 2.35, 0.3]] as const) { F.boule([0.85, h, z], q, q, q, 0xfff3b0, 8, 6); t.boule([0.88 + q * 0.75, h, z], q * 0.42, q * 0.5, q * 0.42, 0x050505, 6, 4); } for (const s of [-1, 1]) { t.tube([0.2, 1.7, s * 1.3], [1.6, 2.4, s * 2], 0.24, V1, 6, 0.18); t.tube([1.6, 2.4, s * 2], [2.5, 1.9, s * 1.7], 0.18, V1, 6, 0.1); for (let k = -1; k <= 1; k++) t.tube([2.5, 1.9, s * 1.7], [2.95, 1.75, s * 1.7 + k * 0.22], 0.07, 0xf2e8c8, 4, 0.01); } }
  if (nom === 'gueule') { const C = 0xb8262a; for (let k = 0; k < 20; k++) { const a = k / 20 * 6.2832, y = 2.6 + Math.sin(a) * 2.35, z = Math.cos(a) * 2.6; t.boule([0, y, z], 0.75, 0.6, 0.65, C, 7, 5); t.tube([0.35, 2.6 + Math.sin(a) * 2, Math.cos(a) * 2.25], [0.75, 2.6 + Math.sin(a) * 1.05, Math.cos(a) * 1.4], 0.3, 0xfff2cf, 5, 0.01); } for (const s of [-1, 1]) { F.boule([0.3, 5.7, s * 1.5], 0.62, 0.55, 0.62, 0xffe03a, 9, 7); t.boule([0.85, 5.7, s * 1.45], 0.16, 0.42, 0.16, 0x050505, 6, 5); t.boite([0.35, 6.35, s * 1.55], [0.5, 0, 0], [0, 0.17, 0], [0, 0.34 * s, 0.85], 0x7a1518); t.tube([-0.4, 5.9, s * 2.4], [-0.2, 7.3, s * 3.3], 0.45, 0xd8c9a0, 6, 0.02); } }
  t.p.push(...F.p); t.c.push(...F.c); t.n.push(...F.n); return t;
}
/** Gerbe de la chute d'eau : gouttes de part et d'autre du wagon, posées par `poserGerbe`. */
const GOUTTES = 220;
const gd = new Float32Array(GOUTTES * 4);

export interface Foire {
  roue: THREE.Mesh; ampoulesRoue: THREE.Mesh; nacelles: THREE.InstancedMesh; train: THREE.InstancedMesh; tete: THREE.Mesh; passagers: THREE.InstancedMesh;
  boudins: THREE.InstancedMesh; caisses: THREE.InstancedMesh; pilotes: THREE.InstancedMesh; monstres: THREE.Mesh[]; gerbe: THREE.Mesh; lampes: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  mailles: THREE.Mesh[]; mobiles: THREE.Mesh[];
}
export const TEINTES = [0xff2e44, 0x1f8bff, 0xffc21a, 0x25c76a, 0xff5fc0, 0xff7a1a, 0x8a4bff, 0x18c9d6, 0xf2f2f2, 0xb6f22a];
/** Construit la foire, une étape par `yield` (tranches du chantier de la zone). */
export function* monterFoire(): Generator<void, Foire, void> {
  const lum = () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); m.name = 'foire-lumiere'; m.userData.devant = false; return m; };
  const mA = lum(), mB = lum(), mM = lum(), mailles: THREE.Mesh[] = [], mobiles: THREE.Mesh[] = [];
  const pose = (o: THREE.Mesh, nom: string, mobile: boolean): void => { o.name = `zone-tuileries-foire-${nom}`; o.matrixAutoUpdate = false; o.receiveShadow = !mobile; o.visible = false; if (mobile) mobiles.push(o); mailles.push(o); };
  const un = (t: Tas, m: THREE.Material, nom: string, mobile = false): THREE.Mesh => { const o = new THREE.Mesh(t.geo(), m); pose(o, nom, mobile); return o; };
  // sphère englobante fixe (la piste, la roue) ou suivie (le train) : hors du champ, un manège ne coûte aucun appel de dessin
  const des = (t: Tas, n: number, nom: string, x = 0, z = 0, r = 0): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(t.geo(), vcFlat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, r > 0 ? r * 0.5 : 0, z), r); pose(o, nom, true); return o; };
  const A = new Tas(1.3), B = new Tas(1.3), T = new Tas(), S = new Tas();   // T : tout ce qui est fixe et mat, en un seul maillage (un appel de dessin, un d'ombre)
  voie(T, A, B); yield; gare(T, A, B); yield;
  piste(T, A, B); roueFixe(T, A); yield;
  noir(T, S, B); bassin(T); un(S, mM, 'interieur'); yield;
  un(A, mA, 'ampoules-a'); un(B, mB, 'ampoules-b'); yield;
  { const { x0, x1, y0, y1 } = BASSIN; for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const a = x0 + (x1 - x0) * i / 12, b = x0 + (x1 - x0) * (i + 1) / 12, c = y0 + (y1 - y0) * j / 4, d = y0 + (y1 - y0) * (j + 1) / 4; T.quad(R(a, c, 0.6), R(b, c, 0.6), R(b, d, 0.6), R(a, d, 0.6), [0x3a9ab8, 0x3f9fbc, 0x47a6c1, 0x3896b4][(i * 3 + j * 5) % 4], Y); } }
  yield; un(T, vcFlat, 'fixe').castShadow = true; yield;
  const [r, l] = roueMobile(), roue = un(r, vcFlat, 'roue', true), ampoulesRoue = un(l, mB, 'roue-ampoules', true); yield;
  const nacelles = des(nacelleGeo(), ROUE.n, 'nacelles', ROUE.x, -ROUE.y, 50), train = des(wagonGeo(false), TRAIN.wagons - 1, 'train', 0, 0, 14), tete = un(wagonGeo(true), vcFlat, 'tete', true), passagers = des(mannequin(true), TRAIN.wagons * 2, 'passagers', 0, 0, 14); yield;
  const [bo, ca] = autoGeo(), boudins = des(bo, AUTO.n, 'boudins', PISTE.x, -PISTE.y, 17), caisses = des(ca, AUTO.n, 'caisses', PISTE.x, -PISTE.y, 17), pilotes = des(mannequin(false), AUTO.n, 'pilotes', PISTE.x, -PISTE.y, 17); yield;
  { const c = new THREE.Color(); for (let i = 0; i < AUTO.n; i++) caisses.setColorAt(i, c.setHex(TEINTES[i])); for (let i = 0; i < ROUE.n; i++) nacelles.setColorAt(i, c.setHex([0xffffff, 0xffb3b3, 0xffe08a, 0xa8e6ff][i % 4])); c.setHex(0xffffff); for (const o of [train, passagers, boudins, pilotes]) for (let i = 0; i < o.count; i++) o.setColorAt(i, c); }
  const monstres = MONSTRES.map(n => un(monstre(n), mM, `monstre-${n}`, true)); yield;
  const g = new Tas(1.1); for (let i = 0; i < GOUTTES; i++) { g.ampoule([0, 0, 0], 1, i % 3 ? 0xffffff : 0xbfe6f5); const k = i * 4; gd[k] = (i * 0.618) % 1; gd[k + 1] = (i * 0.7548) % 1; gd[k + 2] = i % 2 ? 1 : -1; gd[k + 3] = 0.05 + 0.11 * ((i * 0.5698) % 1); }
  const gerbe = un(g, mM, 'gerbe', true); gerbe.frustumCulled = false; (gerbe.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); gerbeBase = Float32Array.from(g.p);
  return { roue, ampoulesRoue, nacelles, train, tete, passagers, boudins, caisses, pilotes, monstres, gerbe, lampes: [mA, mB], mailles, mobiles };
}
let gerbeBase = new Float32Array(0);
/** La gerbe à l'âge `t` (s), le wagon étant entré dans l'eau à x0 et rendu à x (l'écume le suit) ; fausse quand elle est retombée. */
export function poserGerbe(o: THREE.Mesh, t: number, x0: number, x: number, y: number): boolean {
  const a = (o.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array, par = a.length / 3 / GOUTTES; let vivante = false;
  for (let i = 0; i < GOUTTES; i++) {
    const k = i * 4, ne = gd[k] * 1.1, age = t - ne, xe = x0 + (x - x0) * gd[k], vh = 5.5 + 6 * gd[k + 1], vl = 1.6 + 4.5 * (1 - gd[k + 1]); let r = 0, px = 0, py = 0, pz = 0;
    if (age > 0) { const h = 0.4 + vh * age - 4.9 * age * age; if (h > 0.3) { r = gd[k + 3] * (1.4 - 0.4 * Math.min(1, age)); px = xe - age * (1.5 + 3 * gd[k + 1]); py = h; pz = -(y + gd[k + 2] * (0.8 + vl * age)); vivante = true; } } else vivante = true;
    for (let j = i * par; j < (i + 1) * par; j++) { a[3 * j] = gerbeBase[3 * j] * r + px; a[3 * j + 1] = gerbeBase[3 * j + 1] * r + py; a[3 * j + 2] = gerbeBase[3 * j + 2] * r + pz; }
  }
  o.geometry.getAttribute('position').needsUpdate = true; return vivante;
}
