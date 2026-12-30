// T438 : les portes au fond des arcades des palais nord. Une seule porte noire revenait dix-sept fois par palais. Huit portes sont peintes
// dans la texture des arcades, sous ses quatre travées ; de près, chacune est posée au fond d'une embrasure de 30 cm (cadre en épaisseur), et
// l'une est ouverte sur un vestibule de 2,6 m. Au loin (façade plate), la travée peinte montre la porte de la même famille.
// Même matériau, même maillage, mêmes appels de dessin que le mur percé des arcades.
import * as THREE from 'three';
import { ARC, arcX, LANTERNE, ombrer, ombreGalerie, PORTE } from '../facades';
import type { Monde } from '../soleil';
import { LUEUR_PORTES } from './fenetres-nuit';

type G = CanvasRenderingContext2D;
type V3 = [number, number, number];
/** Texture des arcades : quatre travées de 256 × 320 en haut, huit portes de 128 × 256 dessous. */
export const ATLAS = { w: 1024, h: 576, travee: [256, 320], porte: [128, 256], n: 8 } as const;
/** Porte de chaque arcade, d'ouest en est. Familles (une travée peinte chacune) : 0-1 vert sombre, 2-3 chêne, 4-5 vitrée et éclairée,
 *  6 ouverte et 7 grille devant une entrée. Jamais deux fois la même porte côte à côte. Le palais de l'ouest est un hôtel : plus de portes vitrées. */
export const PORTES: Record<'ouest' | 'est', number[]> = {
  ouest: [0, 2, 5, 1, 7, 0, 3, 4, 6, 4, 2, 0, 5, 1, 3, 7, 0],
  est: [2, 0, 1, 7, 0, 3, 5, 0, 2, 6, 1, 0, 4, 2, 7, 0, 1],
};
/** Demi-largeur, hauteur des vantaux et haut de l'imposte, en mètres (cotes de `PORTE`). */
const L = PORTE.hw, HV = PORTE.h, HT = PORTE.h + PORTE.hw;

/** Une porte dans le repère courant : x de −0,85 à 0,85, y vers le haut depuis le seuil, en mètres. */
export function peindrePorte(g: G, type: number, monde: Monde): void {
  const soir = monde !== 'jour', R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const lueur = (b: string, m: string, h: string) => { const d = g.createLinearGradient(0, 0, 0, HT); d.addColorStop(0, b); d.addColorStop(0.55, m); d.addColorStop(1, h); return d; };
  const cintre = () => { g.beginPath(); g.moveTo(-L, 0); g.lineTo(-L, HV); g.arc(0, HV, L, Math.PI, 0, true); g.lineTo(L, 0); g.closePath(); };
  g.save(); cintre(); g.clip();
  const imposte = (fond: string | CanvasGradient, bois: string, rayons: number) => {   // demi-lune vitrée, rayons de bois et cerce
    g.fillStyle = fond; g.fillRect(-L, HV, 2 * L, L); g.strokeStyle = bois; g.lineWidth = 0.05;
    for (let k = 1; k < rayons; k++) { const a = Math.PI * k / rayons; g.beginPath(); g.moveTo(0.2 * Math.cos(a), HV + 0.2 * Math.sin(a)); g.lineTo(L * Math.cos(a), HV + L * Math.sin(a)); g.stroke(); }
    g.lineWidth = 0.06; g.beginPath(); g.arc(0, HV, 0.22, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(0, HV, 0.55, 0, Math.PI); g.stroke(); g.lineWidth = 0.1; g.beginPath(); g.arc(0, HV, L - 0.05, 0, Math.PI); g.stroke();
    R(-L, HV - 0.09, 2 * L, 0.18, bois); R(-L, HV - 0.09, 2 * L, 0.03, 'rgba(0,0,0,0.4)'); R(-L, HV + 0.07, 2 * L, 0.03, 'rgba(255,255,255,0.3)');
  };
  const NUIT_VERRE = '#26303a', CIEL = (() => { const d = g.createLinearGradient(-L, HV, L, HV + L); d.addColorStop(0, '#222b34'); d.addColorStop(0.5, soir ? '#26303a' : '#7d8f9f'); d.addColorStop(1, '#2b3641'); return d; })();
  const chaud = soir ? lueur('#c98a45', '#ffd58a', '#ffe9bd') : lueur('#6b4a2a', '#c99a5a', '#e6c48a');
  if (type <= 3) {   // vantaux pleins à panneaux moulurés
    const [fond, clair, creux] = [['#24382e', '#4a6a58', '#101b15'], ['#1d2f33', '#48646a', '#0d1719'], ['#6b4629', '#a5764a', '#33200f'], ['#7a6a55', '#ab9a80', '#3e3528']][type];
    R(-L, 0, 2 * L, HV, fond);
    const pans = type === 0 ? [[0.42, 0.75], [1.28, 1.75]] : type === 1 ? [[0.42, 0.5], [1.05, 0.9], [2.1, 0.95]] : type === 2 ? [[0.42, 0.85], [1.4, 0.45], [2.0, 1.05]] : [[0.42, 2.6]];
    for (const s of [-1, 1]) { const x0 = s < 0 ? -L + 0.13 : 0.12, w = L - 0.25;
      for (const [y, h] of pans) { R(x0, y, w, h, creux); R(x0 + 0.03, y, w - 0.03, h - 0.04, clair); R(x0 + 0.04, y + 0.035, w - 0.08, h - 0.08, fond); R(x0 + 0.1, y + 0.1, w - 0.2, h - 0.2, creux); R(x0 + 0.1, y + 0.1, w - 0.23, h - 0.23, clair); R(x0 + 0.125, y + 0.125, w - 0.25, h - 0.25, fond); }
      if (type === 3) for (let k = 1; k < 5; k++) R(x0 + w * k / 5, 0.45, 0.018, 2.54, creux);   // lames
      R(x0 - 0.03, 0.05, w + 0.06, 0.24, type < 2 ? '#8a7440' : creux); R(x0 - 0.03, 0.25, w + 0.06, 0.03, type < 2 ? '#c9ae6a' : clair); }   // plinthe de laiton
    for (const s of [-1, 1]) { g.fillStyle = '#d2b468'; g.beginPath(); g.arc(s * 0.13, 1.12, 0.055, 0, 7); g.fill(); }
    if (type === 0 || type === 2) for (const s of [-1, 1]) { g.strokeStyle = '#b89a55'; g.lineWidth = 0.035; g.beginPath(); g.arc(s * 0.42, 1.62, 0.1, 0, 7); g.stroke(); }   // heurtoirs
    imposte(type === 2 ? chaud : CIEL, clair, type === 1 ? 8 : 5);
  } else if (type <= 5) {   // vitrées sur une entrée éclairée
    g.fillStyle = chaud; g.fillRect(-L, 0, 2 * L, HT);
    R(-L, 0, 2 * L, 0.5, 'rgba(60,34,18,0.45)'); R(-0.62, 1.6, 0.36, 1.3, 'rgba(255,244,214,0.5)'); R(0.2, 0.35, 0.5, 1.15, 'rgba(84,46,26,0.6)'); R(0.3, 1.5, 0.3, 0.35, 'rgba(66,96,52,0.7)');   // entrée : miroir, console, plante
    const met = type === 4 ? '#3a2f22' : '#23292b', clair = type === 4 ? '#8b7146' : '#5d676a';
    for (const s of [-1, 1]) { const x0 = s < 0 ? -L : 0.03, w = L - 0.03; R(x0, 0, w, 0.32, met); R(x0, 0.32, 0.11, HV, met); R(x0 + w - 0.11, 0.32, 0.11, HV, met); R(x0 + 0.11, 0.3, 0.018, HV, clair); R(x0, HV - 0.14, w, 0.14, met);
      if (type === 4) { for (const y of [1.05, 2.1]) R(x0, y, w, 0.06, met); R(s * 0.17 - 0.02, 0.85, 0.04, 0.9, '#d8bb70'); } else { for (let k = 1; k < 5; k++) R(x0 + 0.11 + (w - 0.22) * k / 5, 0.3, 0.025, HV - 0.4, met); for (const y of [0.95, 1.9, 2.75]) R(x0, y, w, 0.05, met); g.strokeStyle = met; g.lineWidth = 0.03; for (const y of [1.42, 2.32]) { g.beginPath(); g.arc(x0 + w / 2, y, 0.21, 0, 7); g.stroke(); } } }
    R(-0.02, 0, 0.04, HV, '#0e0f10'); imposte(chaud, met, type === 4 ? 6 : 9);
  } else if (type === 6) {   // vestibule vu par la porte ouverte : plafond, murs, dallage en damier, escalier, lanterne
    R(-L, 0, 2 * L, HT, soir ? '#8a6236' : '#8b7a62'); const F = 0.44, y0 = 0.62, y1 = 3.0, coin = (s: number) => { g.beginPath(); g.moveTo(s * L, 0); g.lineTo(s * F, y0); g.lineTo(s * F, y1); g.lineTo(s * L, HT); g.closePath(); g.fill(); };
    g.fillStyle = soir ? '#a97b45' : '#a8977b'; coin(-1); g.fillStyle = soir ? '#7a5630' : '#6f6250'; coin(1);
    for (let r = 0; r < 5; r++) for (let c = -3; c < 3; c++) { const t = (k: number) => 1 - (1 - k / 5) ** 1.7, a = t(r), b = t(r + 1), l = (q: number) => L + (F - L) * q; g.fillStyle = (r + c) & 1 ? '#3a3632' : '#cfc6b4';
      g.beginPath(); g.moveTo(l(a) * c / 3, y0 * a); g.lineTo(l(a) * (c + 1) / 3, y0 * a); g.lineTo(l(b) * (c + 1) / 3, y0 * b); g.lineTo(l(b) * c / 3, y0 * b); g.closePath(); g.fill(); }
    g.fillStyle = chaud; g.fillRect(-F, y0, 2 * F, y1 - y0); for (let k = 0; k < 7; k++) { R(-F, y0 + k * 0.16, 2 * F, 0.09, k & 1 ? '#d9c39c' : '#e8d6b4'); R(-F, y0 + k * 0.16 + 0.09, 2 * F, 0.07, '#8d6f4b'); } R(-0.13, y0 + 1.12, 0.26, 0.12, '#7e2d28'); R(-0.17, y0, 0.34, 1.12, 'rgba(126,45,40,0.72)');
    R(-F, y0 + 1.12, 0.05, 1.25, '#e9dcc0'); R(F - 0.05, y0 + 1.12, 0.05, 1.25, '#e9dcc0'); R(-0.01, 2.75, 0.02, 1.4, '#2a241c'); R(-0.12, 2.42, 0.24, 0.36, '#fff0c4'); R(-0.14, 2.76, 0.28, 0.04, '#3a2f1e'); R(-0.14, 2.4, 0.28, 0.04, '#3a2f1e');
  } else {   // grille de fer forgé devant une entrée sombre
    g.fillStyle = lueur('#2f2a24', '#453d33', '#5d5344'); g.fillRect(-L, 0, 2 * L, HT); R(-0.34, 0.2, 0.68, 2.5, 'rgba(210,176,118,0.32)'); R(-0.24, 0.2, 0.48, 2.3, soir ? '#f2bd6c' : 'rgba(214,190,140,0.5)');
    g.fillStyle = '#12171a'; for (let k = 0; k <= 12; k++) g.fillRect(-L + k * 2 * L / 12 - 0.013, 0, 0.026, HT); for (const y of [0.05, 0.6, 1.55, HV - 0.12]) g.fillRect(-L, y, 2 * L, 0.06); R(-L, 0.1, 2 * L, 0.5, '#1a2124'); R(-0.045, 0, 0.09, HV, '#12171a');
    g.strokeStyle = '#1a2023'; g.lineWidth = 0.035; for (const s of [-1, 1]) for (const y of [0.92, 1.25]) { g.beginPath(); g.arc(s * 0.43, y, 0.15, 0, 7); g.stroke(); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { g.fillStyle = '#c9a94f'; g.fillRect(s * (0.14 + k * 0.142) - 0.02, HV - 0.36, 0.04, 0.13); }
    g.strokeStyle = '#12171a'; g.lineWidth = 0.05; for (const r of [0.3, 0.55]) { g.beginPath(); g.arc(0, HV, r, 0, Math.PI); g.stroke(); } R(-0.24, 0.2, 0.48, 0.02, NUIT_VERRE);
  }
  // ombre du tableau sur la porte : en haut et du côté du soleil ; seuil sali
  g.strokeStyle = 'rgba(0,0,0,0.34)'; g.lineWidth = 0.13; cintre(); g.stroke(); R(-L, 0, 2 * L, 0.05, 'rgba(120,108,90,0.5)');
  g.restore();
}

/** Couleurs unies prises dans l'atlas (coin haut gauche des cellules, hors du cintre de la porte) : tableau de la porte, fond de l'embrasure
 *  de la porte ouverte, sol, fer des lanternes. */
const UNIES = ['tableau', 'couloir', 'sol', 'fer'] as const;
/** Peint les huit portes sous les travées. */
export function peindreAtlas(g: G, monde: Monde): void {
  const [cw, ch] = ATLAS.porte, y0 = ATLAS.travee[1];
  g.fillStyle = '#2b2925'; g.fillRect(0, y0, ATLAS.w, ch);
  for (let t = 0; t < ATLAS.n; t++) { g.save(); g.translate((t + 0.5) * cw, y0 + ch - 4); g.scale((cw - 8) / (2 * L), -(ch - 8) / HT); peindrePorte(g, t, monde); g.restore(); }
  const O = ombreGalerie(1.5, monde), css = (hex: number, k: number) => '#' + ombrer(hex, [O[0] * k, O[1] * k, O[2] * k]).toString(16).padStart(6, '0');
  [css(0xf0ede5, 1), css(0xb9a88c, 0.7), css(0xcfc6b4, 0.75), '#' + LANTERNE.corps.toString(16).padStart(6, '0')].forEach((c, k) => { g.fillStyle = c; g.fillRect(k * cw, y0, 14, 14); });
}
/** UV d'un point (x, y) de la porte `t`, en mètres. */
const uvPorte = (t: number, x: number, y: number): [number, number] => { const [cw, ch] = ATLAS.porte;
  return [((t + 0.5) * cw + x * (cw - 8) / (2 * L)) / ATLAS.w, (4 + y * (ch - 8) / HT) / ATLAS.h]; };
const uvUnie = (k: typeof UNIES[number]): [number, number] => [(UNIES.indexOf(k) * ATLAS.porte[0] + 6) / ATLAS.w, 1 - (ATLAS.travee[1] + 6) / ATLAS.h];
/** UV d'un point de la travée peinte `v` : `x` depuis l'axe de l'arcade, `y` depuis le sol. */
export const uvTravee = (v: number, x: number, y: number): [number, number] => [(v + 0.5 + Math.min(0.5, Math.max(-0.5, x * ARC.n / ARC.w))) / 4, 1 - Math.min(ATLAS.travee[1] - 2, ATLAS.travee[1] * (1 - y / ARC.h)) / ATLAS.h];

/** Reporte le mur percé (`arcadesMur`, uv en largeur de façade) sur l'atlas : chaque triangle, sur la travée peinte de son arcade. */
export function surAtlas(g: THREE.BufferGeometry, suite: number[]): THREE.BufferGeometry {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let k = 0; k < p.count; k += 3) { const i = Math.min(ARC.n - 1, Math.max(0, Math.floor(((p.getX(k) + p.getX(k + 1) + p.getX(k + 2)) / 3 / ARC.w + 0.5) * ARC.n)));
    for (let q = k; q < k + 3; q++) uv.setXY(q, ...uvTravee(suite[i] >> 1, p.getX(q) - arcX(i), p.getY(q))); }
  return g;
}
class Uv {
  p: number[] = []; n: number[] = []; u: number[] = [];
  tri(q: [V3, V3, V3], n: V3, uv: [number, number][]): void { for (const k of [0, 1, 2]) { this.p.push(...q[k]); this.n.push(...n); this.u.push(...uv[k]); } }
  quad(q: [V3, V3, V3, V3], n: V3, uv: [number, number][]): void { for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[k]); this.n.push(...n); this.u.push(...uv[uv.length > 1 ? k : 0]); } }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; }
}
/** Soubassement plein d'un palais (niveau lointain) : face par arcade, chacune sur sa travée peinte ; `face` faux : flancs et dos seuls (de près). */
export function soubassement(suite: number[], face = true): THREE.BufferGeometry {
  const m = new Uv(), pas = ARC.w / ARC.n, D = 20, h = ARC.h, W = ARC.w / 2;
  const mur = (a: V3, dir: V3, n: V3, long: number, dec: number) => { for (let i = 0; i * pas < long - 0.01; i++) { const s0 = i * pas, l = Math.min(pas, long - s0), v = suite[(i + dec) % ARC.n] >> 1, P = (s: number, y: number): V3 => [a[0] + dir[0] * s, y, a[2] + dir[2] * s];
    const u = (s: number, y: number) => uvTravee(v, s - pas / 2, y); m.quad([P(s0, 0), P(s0 + l, 0), P(s0 + l, h), P(s0, h)], n, [u(0, 0), u(l, 0), u(l, h), u(0, h)]); } };
  if (face) { mur([-W, 0, 0], [1, 0, 0], [0, 0, 1], ARC.w, 0);
    // la porte de chaque arcade et sa lanterne, 5 cm devant : les mêmes que de près, rien ne change au passage d'un niveau à l'autre
    const z = 0.05, Z: V3 = [0, 0, 1], S = 4, a = LANTERNE.hw;
    suite.forEach((t, i) => { const x = arcX(i), u = (q: [number, number]) => uvPorte(t, q[0], q[1]), P = (q: [number, number]): V3 => [x + q[0], q[1], z], c = (k: number): [number, number] => [-L * Math.cos(Math.PI * k / S), HV + L * Math.sin(Math.PI * k / S)];
      const b: [number, number][] = [[-L, 0], [L, 0], c(S), c(0)]; m.quad([P(b[0]), P(b[1]), P(b[2]), P(b[3])], Z, b.map(u));
      m.quad([P(c(0)), P(c(4)), P(c(3)), P(c(1))], Z, [c(0), c(4), c(3), c(1)].map(u)); m.tri([P(c(1)), P(c(3)), P(c(2))], Z, [c(1), c(3), c(2)].map(u));
      m.quad([[x - a, LANTERNE.bas, z], [x + a, LANTERNE.bas, z], [x + a, LANTERNE.haut, z], [x - a, LANTERNE.haut, z]], Z, [uvUnie('fer')]); }); }
  mur([W, 0, 0], [0, 0, -1], [1, 0, 0], D, 3); mur([-W, 0, -D], [0, 0, 1], [-1, 0, 0], D, 9); mur([W, 0, -D], [-1, 0, 0], [0, 0, -1], ARC.w, 5);
  return m.geo();
}
export const EMBRASURE = { porte: 0.3, vestibule: 2.6, seg: 6 };
/** De près : fond de chaque arcade percé d'une porte en retrait dans son embrasure ; la porte ouverte donne sur un vestibule. */
export function portesPres(suite: number[]): THREE.BufferGeometry {
  const m = new Uv(), Z: V3 = [0, 0, 1], S = EMBRASURE.seg, z = -ARC.prof;
  suite.forEach((t, i) => {
    const x = arcX(i), v = t >> 1, ouvert = t === 6, z1 = z - (ouvert ? EMBRASURE.vestibule : EMBRASURE.porte), zv = z - EMBRASURE.porte;
    // contour de l'arcade et contour de la porte, au même nombre de points
    const pt = (hw: number, h: number, k: number): [number, number] => k === 0 ? [-hw, -0.1] : k === S + 2 ? [hw, -0.1] : [-hw * Math.cos(Math.PI * (k - 1) / S), h + hw * Math.sin(Math.PI * (k - 1) / S)];
    for (let k = 0; k <= S + 1; k++) {
      const a = pt(ARC.r / Math.cos(Math.PI / 2 / S), ARC.yc, k), b = pt(ARC.r / Math.cos(Math.PI / 2 / S), ARC.yc, k + 1), c = pt(L, HV, k + 1), d = pt(L, HV, k), P = (q: [number, number], zz: number): V3 => [x + q[0], q[1], zz];
      const u = (q: [number, number]) => uvTravee(v, q[0], q[1]);
      m.quad([P(d, z), P(c, z), P(b, z), P(a, z)], Z, [u(d), u(c), u(b), u(a)]);
      const mx = (c[0] + d[0]) / 2, my = k === 0 || k === S + 1 ? 0 : (c[1] + d[1]) / 2 - HV, l = Math.hypot(mx, my) || 1;
      m.quad([P(c, z), P(d, z), P(d, z1), P(c, z1)], [-mx / l, -my / l, 0], [uvUnie(ouvert ? 'couloir' : 'tableau')]);
      if (k && k <= S) m.tri([P([0, HV], z1), P(c, z1), P(d, z1)], Z, [uvPorte(t, 0, HV), uvPorte(t, c[0], c[1]), uvPorte(t, d[0], d[1])]);
    }
    m.quad([[x - L, -0.1, z1], [x + L, -0.1, z1], [x + L, HV, z1], [x - L, HV, z1]], Z, [uvPorte(t, -L, 0), uvPorte(t, L, 0), uvPorte(t, L, HV), uvPorte(t, -L, HV)]);
    if (ouvert) {
      m.quad([[x - L, 0.03, z], [x + L, 0.03, z], [x + L, 0.03, z1], [x - L, 0.03, z1]], [0, 1, 0], [uvUnie('sol')]);
      for (const s of [-1, 1]) { const xa = x + s * L, xb = x + s * (L - 0.16), zb = zv - 0.8, q: [V3, V3, V3, V3] = [[xa, 0.03, zv], [xb, 0.03, zb], [xb, HV, zb], [xa, HV, zv]]; m.quad(s < 0 ? q : [q[1], q[0], q[3], q[2]], [-s * 0.98, 0, 0.2], s < 0 ? [uvPorte(2, -L, 0), uvPorte(2, -0.02, 0), uvPorte(2, -0.02, HV), uvPorte(2, -L, HV)] : [uvPorte(2, 0.02, 0), uvPorte(2, L, 0), uvPorte(2, L, HV), uvPorte(2, 0.02, HV)]); }
    }
  });
  return m.geo();
}

/** B803 : les portes vitrées du soubassement sont peintes dans l'image des arcades, sans masque : la lumière d'ambiance de nuit, retenue
 *  sur la pierre, les laissait brun terne sous des fenêtres allumées. Leurs verres rendent leur propre couleur : pixels orangés
 *  (rouge − bleu, en linéaire, entre `seuil[0]` et `seuil[1]`) de la bande des portes seule, sous `v` dans l'atlas (`portes.ts`). */
export const PORTES_NUIT = { seuil: [0.34, 0.6], v: 1 - ATLAS.travee[1] / ATLAS.h } as const;
/** Jumeau TypeScript de la ligne du shader : lueur ajoutée à une couleur linéaire lue à la hauteur `v` de l'atlas. */
export function lueurPorte([r, g, b]: number[], v: number): number[] {
  const t = Math.min(1, Math.max(0, (r - b - PORTES_NUIT.seuil[0]) / (PORTES_NUIT.seuil[1] - PORTES_NUIT.seuil[0]))), k = v < PORTES_NUIT.v ? LUEUR_PORTES.value * t * t * (3 - 2 * t) : 0;
  return [r * k, g * k, b * k];
}
/** À ajouter à tout matériau de clé `CLE_ARCADES` : ils partagent un programme, donc le même texte. `allume` faux pour l'obélisque, sans portes. */
export function portesAllumees(sh: { uniforms: Record<string, unknown>; fragmentShader: string }, allume = true): void {
  sh.uniforms.uPortes = allume ? LUEUR_PORTES : { value: 0 };
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPortes;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	totalEmissiveRadiance += diffuseColor.rgb * ( uPortes * step( vMapUv.y, ${PORTES_NUIT.v.toFixed(5)} ) * smoothstep( ${PORTES_NUIT.seuil[0].toFixed(2)}, ${PORTES_NUIT.seuil[1].toFixed(2)}, diffuseColor.r - diffuseColor.b ) );`);
}
