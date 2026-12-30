// La planche peinte de la foire (T930) : enseignes, frontons à volutes, fresques du tunnel, peluches, sols et flancs, sur une seule toile de
// 2048 × 1024 dessinée par le jeu à l'ouverture du jardin et gardée ensuite. Une seule texture : un seul matériau pour toute la foire.
import * as THREE from 'three';
import { mot, placer, type Forme, type P2 } from './foire-lettres';
import { canvasTex, rng, type G } from './outils';

const W = 2048, H = 1024;
/** Partie de la planche : u gauche, v bas, u droite, v haut. */
export type Zone = readonly [number, number, number, number];
type Px = readonly [number, number, number, number];
const PX = {
  huit: [0, 0, 1024, 256], roue: [1024, 0, 1024, 256], tunnel: [0, 256, 1024, 256], autos: [1024, 256, 1024, 256],
  fresqueA: [0, 512, 640, 320], fresqueB: [640, 512, 640, 320], barbe: [1280, 512, 384, 96], canards: [1664, 512, 384, 96], loterie: [1280, 608, 384, 96], caisse: [1664, 608, 384, 96], gaufres: [1280, 704, 384, 96], fete: [1664, 704, 384, 96],
  fronton: [0, 832, 512, 96], frise: [0, 928, 512, 96], peluches: [512, 832, 384, 192], planches: [1088, 832, 192, 192], flammes: [1280, 832, 256, 96], wagon: [1280, 928, 256, 96], grille: [1536, 832, 96, 96], tarif: [1536, 928, 96, 96], lambris: [1632, 832, 256, 192],
} as const satisfies Record<string, Px>;
export type Peinture = keyof typeof PX;
const zone = ([x, y, w, h]: Px, m = 2): Zone => [(x + m) / W, 1 - (y + h - m) / H, (x + w - m) / W, 1 - (y + m) / H];
export const ZONE = Object.fromEntries(Object.entries(PX).map(([k, v]) => [k, zone(v)])) as unknown as Record<Peinture, Zone>;
/** Point blanc de la planche : ce qui n'est pas peint y puise. */
export const UNI: P2 = [1968 / W, 1 - 928 / H];
/** Une part d'une zone, en fractions. */
export const part = (z: Zone, a0: number, b0: number, a1: number, b1: number): Zone => [z[0] + (z[2] - z[0]) * a0, z[1] + (z[3] - z[1]) * b0, z[0] + (z[2] - z[0]) * a1, z[1] + (z[3] - z[1]) * b1];

/** Le texte de chaque enseigne et sa mise en forme ; les ampoules des grandes suivent les mêmes lettres. */
export const FORMES = {
  huit: { texte: 'GRAND HUIT', u0: 0.13, u1: 0.87, v0: 0.2, v1: 0.72, arc: 0.55 }, roue: { texte: 'GRANDE ROUE', u0: 0.12, u1: 0.88, v0: 0.2, v1: 0.72, arc: 0.55 },
  tunnel: { texte: 'TUNNEL DE LA PEUR', u0: 0.06, u1: 0.94, v0: 0.2, v1: 0.74, arc: 0.3 }, autos: { texte: 'AUTOS TAMPONNEUSES', u0: 0.05, u1: 0.95, v0: 0.22, v1: 0.76, arc: 0.18 },
  barbe: { texte: 'BARBE À PAPA', u0: 0.1, u1: 0.9, v0: 0.18, v1: 0.72, arc: 0.12 }, canards: { texte: 'PÊCHE AUX CANARDS', u0: 0.07, u1: 0.93, v0: 0.2, v1: 0.72, arc: 0.12 }, loterie: { texte: 'LOTERIE', u0: 0.2, u1: 0.8, v0: 0.18, v1: 0.76, arc: 0.2 },
  caisse: { texte: 'CAISSE', u0: 0.22, u1: 0.78, v0: 0.18, v1: 0.8, arc: 0 }, gaufres: { texte: 'GAUFRES', u0: 0.18, u1: 0.82, v0: 0.18, v1: 0.78, arc: 0.15 }, fete: { texte: 'FÊTE FORAINE', u0: 0.1, u1: 0.9, v0: 0.18, v1: 0.72, arc: 0.3 },
} as const satisfies Partial<Record<Peinture, Forme>>;

const TAU = Math.PI * 2, hsl = (h: number, s: number, l: number, a = 1): string => `hsla(${h},${s}%,${l}%,${a})`;
const lin = (g: G, y0: number, y1: number, ...c: string[]): CanvasGradient => { const d = g.createLinearGradient(0, y0, 0, y1); c.forEach((q, k) => d.addColorStop(k / (c.length - 1), q)); return d; };
const rad = (g: G, x: number, y: number, r: number, ...c: string[]): CanvasGradient => { const d = g.createRadialGradient(x, y, 0, x, y, r); c.forEach((q, k) => d.addColorStop(k / (c.length - 1), q)); return d; };
const disque = (g: G, x: number, y: number, rx: number, ry = rx): void => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); };
/** Une boule peinte à l'aérographe : reflet en haut à gauche, bord sombre. */
const boule = (g: G, x: number, y: number, rx: number, ry: number, h: number, s: number, l: number): void => { const d = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.05, x, y, Math.max(rx, ry) * 1.15); d.addColorStop(0, hsl(h, s, Math.min(96, l + 24))); d.addColorStop(0.45, hsl(h, s, l)); d.addColorStop(1, hsl(h, s, l * 0.45)); g.fillStyle = d; disque(g, x, y, rx, ry); g.fill(); };
function etoile(g: G, x: number, y: number, r: number, c: string, n = 5): void { g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = k / n * Math.PI - Math.PI / 2, q = k % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); }
/** Volute dorée : une crosse qui s'enroule, tracée en perles de largeur décroissante (ombre, or, filet clair). */
function volute(g: G, x: number, y: number, r: number, sx: number, sy: number, tours = 1.5): void {
  for (const [dx, dy, k, c] of [[1.5, 2.5, 1.1, 'rgba(40,8,0,0.55)'], [0, 0, 1, '#d99a22'], [-0.6, -1, 0.42, '#fff0a8']] as const) { g.fillStyle = c; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * tours * TAU, q = r * (1 - t * 0.82); disque(g, x + sx * (Math.cos(a) * q - r) + dx, y + sy * Math.sin(a) * q + dy, (r * 0.13 * (1 - t * 0.55) + (t > 0.94 ? r * 0.08 : 0)) * k); g.fill(); } }
  for (const [a, l] of [[0.35, 0.55], [0.62, 0.42]] as const) { const t = a * TAU, px = x + sx * (Math.cos(t) * r * 0.75 - r), py = y + sy * Math.sin(t) * r * 0.75; g.fillStyle = '#e9b53a'; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px - sx * r * l * 0.2, py + sy * r * l * 0.9, px - sx * r * l, py + sy * r * l * 0.8); g.quadraticCurveTo(px - sx * r * l * 0.7, py + sy * r * l * 0.2, px, py); g.fill(); }
}
interface Teintes { fond: [string, string]; rayon: string; bas: string; ombre: string; face: string[]; filet: string }
/** Les lettres d'une enseigne : épaisseur, contour, filet d'or et face en dégradé. */
function lettres(g: G, z: Px, f: Forme, t: Teintes): void {
  const [x, y, w, h] = z, k = (f.v1 - f.v0) * h, M = mot(f.texte), P = M.poly.map(p => p.map(q => { const [a, b] = placer(f, q); return [x + a * w, y + (1 - b) * h] as const; }));
  const chemin = (dx: number, dy: number): void => { g.beginPath(); for (const p of P) { p.forEach((q, i) => { if (i) g.lineTo(q[0] + dx, q[1] + dy); else g.moveTo(q[0] + dx, q[1] + dy); }); g.closePath(); } };
  g.lineJoin = 'round'; const e = k * 0.1;
  for (let i = 7; i >= 1; i--) { chemin(e * i / 7, e * 1.3 * i / 7); g.fillStyle = g.strokeStyle = t.ombre; g.lineWidth = k * 0.085; g.stroke(); g.fill(); }
  chemin(0, 0); g.strokeStyle = t.bas; g.lineWidth = k * 0.13; g.stroke(); g.strokeStyle = t.filet; g.lineWidth = k * 0.045; g.stroke(); g.fillStyle = lin(g, y + (1 - f.v1) * h, y + (1 - f.v0) * h, ...t.face); g.fill();
}
function enseigne(g: G, z: Px, f: Forme, t: Teintes): void {
  const [x, y, w, h] = z, cx = x + w / 2, cy = y + h * 1.15; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = rad(g, cx, y + h * 0.6, w * 0.56, t.fond[0], t.fond[1]); g.fillRect(x, y, w, h);
  g.fillStyle = t.rayon; for (let k = 0; k < 26; k++) { const a = Math.PI + (k + 0.25) / 26 * Math.PI, b = a + Math.PI / 52; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); g.lineTo(cx + Math.cos(b) * w, cy + Math.sin(b) * w); g.closePath(); g.fill(); }
  const r = h * 0.15; for (const s of [-1, 1]) { volute(g, cx + s * w * 0.485, y + h * 0.8, r, s, -1); volute(g, cx + s * w * 0.4, y + h * 0.88, r * 0.6, s, 1); etoile(g, cx + s * w * 0.42, y + h * 0.2, h * 0.075, '#ffe27a'); etoile(g, cx + s * w * 0.35, y + h * 0.1, h * 0.04, '#fff6cf'); }
  g.fillStyle = lin(g, y, y + h * 0.5, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)'); g.fillRect(x, y, w, h * 0.5); lettres(g, z, f, t); g.restore();
}
const OR = ['#fffbe0', '#ffe36a', '#ffbe1e', '#e8740c'], ROUGES: Teintes = { fond: ['#e3262f', '#7c0a1c'], rayon: 'rgba(255,190,60,0.13)', bas: '#3a0410', ombre: '#4b0612', face: OR, filet: '#fff3c4' }, BLEUS: Teintes = { fond: ['#2a56c8', '#0c1650'], rayon: 'rgba(140,200,255,0.13)', bas: '#050a2c', ombre: '#0a1040', face: OR, filet: '#fff3c4' };
const ROSES: Teintes = { fond: ['#ff86bd', '#c42a7d'], rayon: 'rgba(255,255,255,0.18)', bas: '#5c0b3c', ombre: '#7a1450', face: ['#ffffff', '#fff2f8', '#ffd0e6', '#ff9cc9'], filet: '#ffffff' }, VERTS: Teintes = { fond: ['#1fb5b0', '#075a68'], rayon: 'rgba(255,255,255,0.14)', bas: '#022a34', ombre: '#04343e', face: OR, filet: '#fff3c4' };
const PEUR: Teintes = { fond: ['#4a1a78', '#0d0420'], rayon: 'rgba(120,255,120,0.07)', bas: '#0a0212', ombre: '#1c0502', face: ['#f4ff9a', '#9be62a', '#e2701a', '#a01208'], filet: '#1a0410' }, CUIVRE: Teintes = { ...ROUGES, fond: ['#f0a03c', '#a04a10'], ombre: '#4a1c04', bas: '#331202', face: ['#fffdf0', '#fff0c8', '#ffe09a', '#ffc85a'], filet: '#7a2f08' };

function fantome(g: G, x: number, y: number, s: number, sens: number): void {
  g.fillStyle = lin(g, y - s, y + s * 1.6, 'rgba(240,255,250,0.95)', 'rgba(170,230,235,0.75)', 'rgba(90,150,200,0)'); g.beginPath(); g.moveTo(x - s * 0.7, y + s * 1.6); g.bezierCurveTo(x - s * 1.1, y, x - s * 0.8, y - s, x, y - s); g.bezierCurveTo(x + s * 0.8, y - s, x + s * 0.9, y, x + s * 0.8 + sens * s * 0.6, y + s * 1.5); g.quadraticCurveTo(x + s * 0.3, y + s * 1.1, x, y + s * 1.7); g.quadraticCurveTo(x - s * 0.3, y + s * 1.1, x - s * 0.7, y + s * 1.6); g.fill();
  g.fillStyle = '#0a0f22'; for (const d of [-0.3, 0.26]) { disque(g, x + d * s, y - s * 0.3, s * 0.15, s * 0.24); g.fill(); } disque(g, x, y + s * 0.22, s * 0.17, s * 0.3); g.fill();
}
function chauve(g: G, x: number, y: number, s: number): void { g.fillStyle = '#07030f'; g.beginPath(); g.moveTo(x, y + s * 0.3); for (const d of [1, -1]) { const p = (a: number, b: number): [number, number] => [x + d * a * s, y + b * s]; if (d > 0) { g.quadraticCurveTo(...p(0.3, 0.1), ...p(0.5, 0.35)); g.quadraticCurveTo(...p(0.8, 0), ...p(1.3, 0.3)); g.quadraticCurveTo(...p(1.1, -0.5), ...p(0.5, -0.4)); g.lineTo(...p(0.15, -0.15)); g.lineTo(...p(0.12, -0.4)); g.lineTo(x, y - s * 0.22); } else { g.lineTo(...p(0.12, -0.4)); g.lineTo(...p(0.15, -0.15)); g.lineTo(...p(0.5, -0.4)); g.quadraticCurveTo(...p(1.1, -0.5), ...p(1.3, 0.3)); g.quadraticCurveTo(...p(0.8, 0), ...p(0.5, 0.35)); g.quadraticCurveTo(...p(0.3, 0.1), x, y + s * 0.3); } } g.fill(); }
function arbre(g: G, x: number, y: number, h: number, s: number, r: () => number): void { g.strokeStyle = g.fillStyle = '#06030c'; g.lineCap = 'round'; const br = (px: number, py: number, a: number, l: number, e: number): void => { const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; g.lineWidth = e; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a + 0.4 * s) * l * 0.6, py + Math.sin(a + 0.4 * s) * l * 0.6, qx, qy); g.stroke(); if (e > 1.6) for (let k = 0; k < 3; k++) br(qx, qy, a + (r() - 0.5) * 1.9, l * (0.55 + 0.2 * r()), e * 0.55); }; br(x, y, -Math.PI / 2 + 0.12 * s, h * 0.42, h * 0.09); }
function fresqueA(g: G, [x, y, w, h]: Px): void {
  const r = rng(11); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = lin(g, y, y + h, '#120733', '#3b1570', '#8a2f8e', '#e0673c', '#3a1030'); g.fillRect(x, y, w, h);
  const lx = x + w * 0.66, ly = y + h * 0.33; g.fillStyle = rad(g, lx, ly, h * 0.75, 'rgba(255,240,170,0.95)', 'rgba(255,200,120,0.35)', 'rgba(255,160,120,0)'); g.fillRect(x, y, w, h); boule(g, lx, ly, h * 0.23, h * 0.23, 48, 85, 80); g.fillStyle = 'rgba(190,140,60,0.35)'; for (const [a, b, q] of [[-0.07, -0.05, 0.05], [0.09, 0.04, 0.035], [-0.02, 0.11, 0.04], [0.05, -0.12, 0.025]]) { disque(g, lx + a * h, ly + b * h, q * h); g.fill(); }
  g.fillStyle = 'rgba(30,10,60,0.45)'; for (let k = 0; k < 9; k++) { disque(g, x + r() * w, y + h * (0.12 + 0.4 * r()), w * (0.08 + 0.1 * r()), h * 0.02); g.fill(); }
  // château sur sa colline
  g.fillStyle = '#170a2c'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.8); g.bezierCurveTo(x + w * 0.2, y + h * 0.7, x + w * 0.3, y + h * 0.5, x + w * 0.42, y + h * 0.56); g.bezierCurveTo(x + w * 0.55, y + h * 0.6, x + w * 0.7, y + h * 0.86, x + w, y + h * 0.74); g.lineTo(x + w, y + h); g.fill();
  const tr = (a: number, b: number, l: number, t: number): void => { const X = x + a * w, Y = y + b * h, Lg = l * w, T = t * h; g.fillStyle = '#170a2c'; g.fillRect(X, Y, Lg, h * 0.62 - b * h); g.beginPath(); g.moveTo(X - Lg * 0.25, Y); g.lineTo(X + Lg / 2, Y - T); g.lineTo(X + Lg * 1.25, Y); g.fill(); g.fillStyle = '#ffca45'; for (const q of [0.12, 0.3]) { g.beginPath(); g.arc(X + Lg / 2, Y + q * h * 0.5 + 4, Lg * 0.17, Math.PI, 0); g.rect(X + Lg * 0.33, Y + q * h * 0.5 + 4, Lg * 0.34, h * 0.03); g.fill(); } };
  tr(0.28, 0.34, 0.05, 0.16); tr(0.35, 0.22, 0.065, 0.2); tr(0.44, 0.38, 0.05, 0.15); g.fillStyle = '#170a2c'; g.fillRect(x + w * 0.27, y + h * 0.45, w * 0.23, h * 0.2);
  arbre(g, x + w * 0.09, y + h, h * 1.05, 1, r); arbre(g, x + w * 0.93, y + h, h * 0.95, -1, r); for (const [a, b, s] of [[0.5, 0.14, 0.05], [0.58, 0.24, 0.035], [0.82, 0.16, 0.045], [0.24, 0.16, 0.04], [0.76, 0.42, 0.03]]) chauve(g, x + a * w, y + b * h, s * w);
  fantome(g, x + w * 0.19, y + h * 0.58, h * 0.15, 1); fantome(g, x + w * 0.78, y + h * 0.66, h * 0.17, -1);
  g.fillStyle = lin(g, y + h * 0.72, y + h, 'rgba(120,230,150,0)', 'rgba(110,240,140,0.55)'); g.fillRect(x, y + h * 0.72, w, h * 0.28); g.fillStyle = '#0b0615'; for (let k = 0; k < 8; k++) { const X = x + w * (0.06 + 0.125 * k), T = h * (0.12 + 0.05 * (k * 7 % 3)); g.beginPath(); g.moveTo(X, y + h); g.lineTo(X, y + h - T); g.arc(X + w * 0.025, y + h - T, w * 0.025, Math.PI, 0); g.lineTo(X + w * 0.05, y + h); g.fill(); g.fillRect(X + w * 0.07, y + h - T * 0.7, w * 0.008, T); g.fillRect(X + w * 0.056, y + h - T * 0.5, w * 0.036, h * 0.018); } g.restore();
}
function fresqueB(g: G, [x, y, w, h]: Px): void {
  const r = rng(5); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = rad(g, x + w / 2, y + h * 0.5, w * 0.62, '#b8f05a', '#2f9a4a', '#0d3a4a', '#0a0622'); g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(230,255,170,0.10)'; g.lineWidth = 9; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; g.beginPath(); g.moveTo(x + w / 2, y + h / 2); g.lineTo(x + w / 2 + Math.cos(a) * w, y + h / 2 + Math.sin(a) * w); g.stroke(); }
  // grand crâne au chapeau, face à la foule
  const cx = x + w / 2, cy = y + h * 0.46; boule(g, cx, cy, h * 0.33, h * 0.33, 44, 45, 74); boule(g, cx, cy + h * 0.27, h * 0.21, h * 0.16, 42, 40, 66);
  for (const s of [-1, 1]) { g.fillStyle = 'rgba(120,80,30,0.45)'; disque(g, cx + s * h * 0.26, cy + h * 0.14, h * 0.07, h * 0.1); g.fill(); g.fillStyle = rad(g, cx + s * h * 0.13, cy + h * 0.02, h * 0.12, '#ff5a1a', '#7a0a08', '#0a0204'); disque(g, cx + s * h * 0.13, cy, h * 0.1, h * 0.115); g.fill(); g.fillStyle = '#fff6b0'; disque(g, cx + s * h * 0.13, cy + h * 0.01, h * 0.022); g.fill(); }
  g.fillStyle = '#1b0a05'; g.beginPath(); g.moveTo(cx, cy + h * 0.09); g.lineTo(cx + h * 0.045, cy + h * 0.18); g.lineTo(cx, cy + h * 0.16); g.lineTo(cx - h * 0.045, cy + h * 0.18); g.fill(); g.fillRect(cx - h * 0.17, cy + h * 0.24, h * 0.34, h * 0.1); g.fillStyle = lin(g, cy + h * 0.22, cy + h * 0.38, '#fffbe2', '#d9b96a'); for (let k = -4; k <= 3; k++) for (const b of [0.23, 0.295]) { g.beginPath(); g.roundRect?.(cx + (k + 0.08) * h * 0.042, cy + b * h, h * 0.036, h * 0.055, 4); g.fill(); }
  g.fillStyle = lin(g, y, y + h * 0.3, '#3a1060', '#160528'); disque(g, cx, cy - h * 0.25, h * 0.42, h * 0.055); g.fill(); g.beginPath(); g.moveTo(cx - h * 0.25, cy - h * 0.26); g.lineTo(cx - h * 0.2, y - 4); g.lineTo(cx + h * 0.2, y - 4); g.lineTo(cx + h * 0.25, cy - h * 0.26); g.fill(); g.fillStyle = '#d9242f'; g.fillRect(cx - h * 0.245, cy - h * 0.33, h * 0.49, h * 0.055);
  // mains griffues, citrouilles et bougies
  for (const s of [-1, 1]) { const mx = cx + s * w * 0.31, my = y + h * 0.62; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + (k - 1.5) * 0.34 + s * 0.12, l = h * (0.22 - Math.abs(k - 1.6) * 0.02); for (const [e, c] of [[0.06, '#1d4a1c'], [0.043, '#6fc23a'], [0.014, '#d6ff8a']] as const) { g.strokeStyle = c; g.lineWidth = h * e; g.beginPath(); g.moveTo(mx + Math.cos(a) * h * 0.05, my + Math.sin(a) * h * 0.05); g.lineTo(mx + Math.cos(a) * l, my + Math.sin(a) * l); g.lineTo(mx + Math.cos(a - s * 0.25) * l * 1.45, my + Math.sin(a - s * 0.25) * l * 1.45); g.stroke(); } etoile(g, mx + Math.cos(a - s * 0.27) * l * 1.6, my + Math.sin(a - s * 0.27) * l * 1.6, h * 0.022, '#f5f0d0', 3); } boule(g, mx, my + h * 0.04, h * 0.1, h * 0.11, 98, 55, 42); g.fillStyle = lin(g, my + h * 0.1, y + h, '#5a1a7a', '#1c0730'); g.beginPath(); g.moveTo(mx - h * 0.09, my + h * 0.1); g.lineTo(mx + h * 0.09, my + h * 0.1); g.lineTo(mx + h * 0.17, y + h); g.lineTo(mx - h * 0.17, y + h); g.fill(); }
  for (const [a, s] of [[0.06, 0.12], [0.94, 0.13], [0.36, 0.08], [0.64, 0.08]]) { const px = x + a * w, py = y + h * (1 - s * 0.85); boule(g, px, py, h * s, h * s * 0.8, 26, 95, 50); g.strokeStyle = 'rgba(120,40,0,0.5)'; g.lineWidth = 3; for (const d of [-0.5, 0, 0.5]) { disque(g, px + d * h * s, py, h * s * 0.32, h * s * 0.78); g.stroke(); } g.fillStyle = '#ffe75a'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(px + d * h * s * 0.2, py - h * s * 0.08); g.lineTo(px + d * h * s * 0.6, py - h * s * 0.08); g.lineTo(px + d * h * s * 0.42, py - h * s * 0.42); g.fill(); } g.beginPath(); g.arc(px, py + h * s * 0.1, h * s * 0.55, 0.1, Math.PI - 0.1); g.fill(); g.fillStyle = '#2f5a1c'; g.fillRect(px - 4, py - h * s, 8, h * s * 0.3); }
  for (let k = 0; k < 6; k++) chauve(g, x + w * (0.07 + 0.17 * k), y + h * (0.1 + 0.16 * r()), w * 0.028); g.restore();
}
function peluches(g: G, [x, y, w, h]: Px): void {
  g.fillStyle = lin(g, y, y + h, '#7a1440', '#4a0a2c'); g.fillRect(x, y, w, h); const T = [[28, 60, 42], [330, 75, 68], [205, 70, 58], [45, 85, 62], [280, 50, 62], [130, 45, 52], [0, 70, 56], [35, 25, 82]];
  for (let j = 0; j < 3; j++) { const Y = y + (j + 1) * h / 3; g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, Y - h / 3, w, 9); for (let i = 0; i < 9; i++) { const [a, s, l] = T[(i * 3 + j * 5) % 8], cx = x + (i + 0.5) * w / 9, q = h / 3 * 0.46, cy = Y - q * 0.8, o = (i + j) % 3;
    if (o === 1) for (const d of [-1, 1]) boule(g, cx + d * q * 0.25, cy - q * 1.0, q * 0.13, q * 0.4, a, s, l); else for (const d of [-1, 1]) boule(g, cx + d * q * 0.4, cy - q * 0.78, q * 0.2, q * 0.2, a, s, l);
    for (const d of [-1, 1]) { boule(g, cx + d * q * 0.55, cy + q * 0.1, q * 0.2, q * 0.3, a, s, l); boule(g, cx + d * q * 0.38, cy + q * 0.58, q * 0.26, q * 0.2, a, s, l); } boule(g, cx, cy + q * 0.2, q * 0.5, q * 0.52, a, s, l); boule(g, cx, cy + q * 0.25, q * 0.28, q * 0.32, a, s * 0.6, Math.min(92, l + 22)); boule(g, cx, cy - q * 0.45, q * 0.47, q * 0.42, a, s, l); boule(g, cx, cy - q * 0.32, q * 0.2, q * 0.15, a, s * 0.4, 88);
    g.fillStyle = '#120a0a'; for (const d of [-1, 1]) { disque(g, cx + d * q * 0.17, cy - q * 0.53, q * 0.06); g.fill(); } disque(g, cx, cy - q * 0.37, q * 0.07, q * 0.05); g.fill(); if (o === 2) { g.fillStyle = '#ff3a50'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy - q * 0.05); g.lineTo(cx + d * q * 0.3, cy - q * 0.2); g.lineTo(cx + d * q * 0.3, cy + q * 0.1); g.fill(); } } }
    g.fillStyle = lin(g, Y - 7, Y, '#ffe28a', '#a8660c'); g.fillRect(x, Y - 6, w, 6); }
}
/** Bandeau de manège : laque, volutes affrontées et médaillon à miroir ; se répète sans couture. */
function bandeau(g: G, [x, y, w, h]: Px, a: string, b: string, med: string[]): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = lin(g, y, y + h, a, b); g.fillRect(x, y, w, h); for (const [Y, e] of [[y, 8], [y + h - 8, 8]]) { g.fillStyle = lin(g, Y, Y + e, '#fff0a8', '#d99a22', '#7a4a08'); g.fillRect(x, Y, w, e); }
  for (let k = 0; k < 2; k++) { const cx = x + w * (0.25 + 0.5 * k), cy = y + h / 2; for (const s of [-1, 1]) { volute(g, cx + s * w * 0.2, cy + h * 0.1, h * 0.24, s, -1); volute(g, cx + s * w * 0.245, cy - h * 0.12, h * 0.17, s, 1, 1.2); } g.fillStyle = '#7a4a08'; disque(g, cx + 1, cy + 2, h * 0.52, h * 0.37); g.fill(); g.fillStyle = lin(g, cy - h * 0.36, cy + h * 0.36, '#fff3b0', '#e0a024', '#9a5c0c'); disque(g, cx, cy, h * 0.5, h * 0.35); g.fill(); g.fillStyle = lin(g, cy - h * 0.27, cy + h * 0.27, ...med); disque(g, cx, cy, h * 0.4, h * 0.26); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; disque(g, cx - h * 0.12, cy - h * 0.12, h * 0.16, h * 0.05); g.fill(); etoile(g, x + w * 0.5 * k, cy, h * 0.13, '#ffe27a'); if (!k) etoile(g, x + w, cy, h * 0.13, '#ffe27a'); } g.restore();
}
function sols(g: G): void {
  { const [x, y, w, h] = PX.planches, r = rng(9); for (let k = 0; k < 8; k++) { const l = 40 + r() * 13; g.fillStyle = hsl(28 + r() * 7, 34, l); g.fillRect(x, y + k * h / 8, w, h / 8); g.strokeStyle = 'rgba(60,30,10,0.22)'; g.lineWidth = 1; for (let j = 0; j < 5; j++) { const Y = y + (k + 0.12 + j * 0.18) * h / 8; g.beginPath(); g.moveTo(x, Y); g.bezierCurveTo(x + w * 0.3, Y + r() * 4 - 2, x + w * 0.7, Y + r() * 4 - 2, x + w, Y); g.stroke(); } g.fillStyle = 'rgba(20,10,4,0.75)'; g.fillRect(x, y + (k + 1) * h / 8 - 2, w, 2); const v = x + ((k * 67) % 160) + 8; g.fillRect(v, y + k * h / 8, 1.5, h / 8); for (const d of [-6, 6]) for (const q of [6, 16]) { disque(g, v + d, y + k * h / 8 + q, 1.3); g.fill(); } } }
  { const [x, y, w, h] = PX.grille; g.fillStyle = '#1b2036'; g.fillRect(x, y, w, h); g.strokeStyle = '#9aa3b4'; g.lineWidth = 2; for (let k = -6; k <= 12; k++) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.beginPath(); g.moveTo(x + k * 16, y); g.lineTo(x + k * 16 + h, y + h); g.moveTo(x + k * 16 + h, y); g.lineTo(x + k * 16, y + h); g.stroke(); g.restore(); } }
  { const [x, y, w, h] = PX.lambris; g.fillStyle = lin(g, y, y + h, '#a3152a', '#5c0a1c'); g.fillRect(x, y, w, h); for (let i = 0; i < 2; i++) { const X = x + i * w / 2 + 10, l = w / 2 - 20, Y = y + 16, t = h - 32; g.fillStyle = lin(g, Y, Y + t, '#ffe48c', '#b87a14'); g.fillRect(X, Y, l, t); g.save(); g.beginPath(); g.rect(X + 5, Y + 5, l - 10, t - 10); g.clip(); g.fillStyle = lin(g, Y, Y + t, '#24409c', '#101c56'); g.fillRect(X, Y, l, t); for (let a = -1; a < 4; a++) for (let b = -1; b < 5; b++) { g.fillStyle = (a + b) % 2 ? 'rgba(255,226,140,0.9)' : 'rgba(255,255,255,0.08)'; const px = X + a * l / 3 + l / 6, py = Y + b * t / 3 + t / 6; if ((a + b) % 2) etoile(g, px, py, 10, g.fillStyle as string || '#ffe28c'); else { g.beginPath(); g.moveTo(px, py - t / 6); g.lineTo(px + l / 6, py); g.lineTo(px, py + t / 6); g.lineTo(px - l / 6, py); g.fill(); } } g.restore(); } }
}
function flancs(g: G): void {
  // flanc d'auto : flammes en gris, la carrosserie leur donne sa teinte
  { const [x, y, w, h] = PX.flammes; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); for (const [k, c] of [[1, '#c9c9c9'], [0.72, '#8c8c8c']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x + w, y + h * (0.5 - 0.5 * k)); for (let i = 0; i < 4; i++) { const Y = y + h * (0.5 + (i / 4 - 0.5) * k), d = h * k / 4, L0 = w * [0.62, 0.9, 0.78, 0.5][i] * k; g.bezierCurveTo(x + w - L0 * 0.5, Y, x + w - L0 * 0.6, Y + d * 0.7, x + w - L0, Y + d * 0.35); g.bezierCurveTo(x + w - L0 * 0.7, Y + d * 1.2, x + w - L0 * 0.4, Y + d * 0.8, x + w - w * 0.22, Y + d); } g.lineTo(x + w, y + h * (0.5 + 0.5 * k)); g.closePath(); g.fill(); } g.restore(); }
  { const [x, y, w, h] = PX.wagon; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = lin(g, y, y + h, '#2f63d8', '#152c86', '#0b1648'); g.fillRect(x, y, w, h); for (const [k, ...c] of [[1, '#ff2a1c', '#a8101a'], [0.74, '#ffb21e', '#ff6a10'], [0.45, '#fff6b0', '#ffd23c']] as const) { const d = g.createLinearGradient(x + w, 0, x, 0); d.addColorStop(0, c[0]); d.addColorStop(1, c[1]); g.fillStyle = d; g.beginPath(); g.moveTo(x + w, y + h * (0.5 - 0.46 * k)); for (let i = 0; i < 5; i++) { const Y = y + h * (0.5 + (i / 5 - 0.5) * 0.92 * k), e = h * 0.92 * k / 5, l = w * [0.55, 0.82, 0.95, 0.7, 0.5][i] * (0.35 + 0.65 * k); g.bezierCurveTo(x + w - l * 0.5, Y, x + w - l * 0.6, Y + e * 0.7, x + w - l, Y + e * 0.3); g.bezierCurveTo(x + w - l * 0.7, Y + e * 1.3, x + w - l * 0.4, Y + e * 0.8, x + w - w * 0.16 * k, Y + e); } g.closePath(); g.fill(); } etoile(g, x + w * 0.12, y + h * 0.5, h * 0.22, '#ffe27a'); g.restore(); }
  { const [x, y, w, h] = PX.tarif; g.fillStyle = '#fbf3dc'; g.fillRect(x, y, w, h); g.fillStyle = '#b3152c'; g.fillRect(x, y, w, 20); etoile(g, x + w / 2, y + 10, 8, '#ffe27a'); g.fillStyle = '#2a1a14'; for (let k = 0; k < 5; k++) { g.fillRect(x + 10, y + 30 + k * 12, 30 + (k * 17) % 20, 4); g.fillRect(x + 70, y + 30 + k * 12, 14, 4); } }
}
let toile: THREE.CanvasTexture | null = null;
/** Peint la planche par tranches ; la même est rendue aux ouvertures suivantes du jardin. */
export function* peindrePlanche(): Generator<void, THREE.CanvasTexture, void> {
  if (toile) return toile; let g: G | null = null;
  const t = canvasTex(W, H, c => { g = c; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }), c = g as unknown as G; t.anisotropy = 1; yield;
  const S: [keyof typeof FORMES, Teintes][] = [['huit', ROUGES], ['roue', BLEUS], ['tunnel', PEUR], ['autos', VERTS], ['barbe', ROSES], ['canards', BLEUS], ['loterie', ROUGES], ['caisse', VERTS], ['gaufres', CUIVRE], ['fete', ROUGES]];
  for (const [k, v] of S) { enseigne(c, PX[k], FORMES[k], v); yield; }
  fresqueA(c, PX.fresqueA); yield; fresqueB(c, PX.fresqueB); yield; peluches(c, PX.peluches); yield;
  bandeau(c, PX.fronton, '#d4212f', '#7a0a1c', ['#dff3ff', '#7fb8d8', '#c9e6f2']); bandeau(c, PX.frise, '#1d9d9c', '#075560', ['#ffe9f2', '#f07fb0', '#ffc9de']); yield;
  sols(c); flancs(c); yield; t.needsUpdate = true; return toile = t;
}
