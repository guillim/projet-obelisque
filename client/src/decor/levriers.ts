// Le cynodrome de l'esplanade (docs/domaines/jeu/levriers.md) : piste de sable, lices, arche d'arrivée, tunnel du chenil, guichet, tableau des
// cotes, fanions, boîtes de départ, poussière et confettis. Monté avec l'esplanade (`completerZone`), jamais avant. Tout ce qui est fixe tient
// en trois maillages : le sol, la charpente, les enseignes (une seule toile). Repère de construction : x vers l'est de l'esplanade, y en
// hauteur, z vers la Seine (le « y » de shared/levriers.ts, changé de signe).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANNEAU, BOITES, CHENIL, ECURIE, GUICHET, LICE_DEDANS, LICE_DEHORS, ligneBoite, N_CHIENS, surAnneau, surPiste, TABLEAU, TOUR, versJeu, type Partant } from '@shared/levriers';
import { CASAQUES, creerMeute, SABLE, type Meute } from './levrier';
import { monterTribune, type Tribune } from './tribune';
import { ball, box, colored, cyl, vcFlat, vcSmooth, type Part } from './outils';

/** Hauteur de la pelouse, et du sable posé dessus. */
export const HERBE = 0.1, SOL = HERBE + 0.03;
const ROUGE = 0xb5232c, CREME = 0xf3ead6, OR = 0xd9a63a, BLANC = 0xf2f2ee, VERT = 0x1d4a34, BOIS = 0x6b4a30, NOIR = 0x1b1c20;
const p0 = { x: 0, y: 0, h: 0 }, p1 = { x: 0, y: 0, h: 0 };
/** Du repère de construction à la scène. */
export function repere(): THREE.Matrix4 {
  const o = versJeu(0, 0, { x: 0, y: 0 }), a = versJeu(1, 0, { x: 0, y: 0 }), b = versJeu(0, 1, { x: 0, y: 0 });
  return new THREE.Matrix4().makeBasis(new THREE.Vector3(a.x - o.x, 0, -(a.y - o.y)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-(b.x - o.x), 0, b.y - o.y)).setPosition(o.x, 0, -o.y);
}
/** Une forme tournée de l'angle de la piste puis posée au point `s`, `lat` : sa longueur (x) suit la course, son z va vers le dehors. */
export const surLaPiste = (g: THREE.BufferGeometry, s: number, lat: number, h = 0): THREE.BufferGeometry => { surAnneau(s, lat, p0); return g.rotateY(Math.PI / 2 + p0.h).translate(p0.x, h, -p0.y); };

function sable(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], c: number[] = [], ix: number[] = [], col = new THREE.Color(), LATS = [LICE_DEDANS - 0.25, 0.1, 1.6, 3.2, 4.8, 6.4, LICE_DEHORS + 0.25], K = 132;
  for (let i = 0; i <= K; i++) for (let j = 0; j < LATS.length; j++) {
    surAnneau(i / K * TOUR, LATS[j], p0); p.push(p0.x, SOL, -p0.y); n.push(0, 1, 0);
    // aux bords, l'herbe mord un peu
    col.setHex(SABLE).multiplyScalar(j === 0 || j === LATS.length - 1 ? 0.72 : 1); c.push(col.r, col.g, col.b);
  }
  const m = LATS.length; for (let i = 0; i < K; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  // le damier de l'arrivée, puis la ligne des boîtes
  const carre = (s0: number, s1: number, l0: number, l1: number, hex: number): void => { const d = p.length / 3; col.setHex(hex); for (const [s, l] of [[s0, l0], [s0, l1], [s1, l1], [s1, l0]]) { surAnneau(s, l, p0); p.push(p0.x, SOL + 0.004, -p0.y); n.push(0, 1, 0); c.push(col.r, col.g, col.b); } ix.push(d, d + 1, d + 2, d, d + 2, d + 3); };
  for (let i = 0; i < 2; i++) for (let j = 0; j < 14; j++) carre((i - 1) * 0.5, i * 0.5, j / 2, (j + 1) / 2, (i + j) % 2 ? BLANC : NOIR);
  carre(BOITES - 0.1, BOITES + 0.05, 0, ANNEAU.l, BLANC);
  // un os géant dans la pelouse du milieu
  const os = (x: number, y: number, r: number, k: number): void => { const d = p.length / 3; col.setHex(0xf6f3ea); p.push(x, HERBE + 0.02, -y); n.push(0, 1, 0); c.push(col.r, col.g, col.b); for (let i = 0; i < k; i++) { const a = i / k * 2 * Math.PI; p.push(x + r * Math.cos(a), HERBE + 0.02, -(y + r * Math.sin(a))); n.push(0, 1, 0); c.push(col.r, col.g, col.b); ix.push(d, d + 1 + i, d + 1 + (i + 1) % k); } };
  const X = ANNEAU.x, Y = ANNEAU.y; for (const a of [-1, 1]) for (const b of [-1, 1]) os(X + a * 1.9, Y + b * 11, 2.3, 18);
  { const d = p.length / 3; col.setHex(0xf6f3ea); for (const [x, y] of [[-1.6, -11], [1.6, -11], [1.6, 11], [-1.6, 11]]) { p.push(X + x, HERBE + 0.024, -(Y + y)); n.push(0, 1, 0); c.push(col.r, col.g, col.b); } ix.push(d, d + 1, d + 2, d, d + 2, d + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}

/** Une barre d'un point à l'autre, d'épaisseur `e` et de hauteur `h`, son milieu à `y`. */
function barre(x0: number, z0: number, x1: number, z1: number, y: number, h: number, e: number, pente = 0): THREE.BufferGeometry {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); const g = box(l, h, e); if (pente) g.rotateZ(Math.atan2(pente, l)); return g.rotateY(-Math.atan2(dz, dx)).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
}
function* charpente(): Generator<void, THREE.BufferGeometry> {
  const l: Part[] = [];
  // lices : la basse porte le leurre, la haute retient le public ; un poteau tous les 3 m environ
  const K = 84;
  for (const [lat, haut, h] of [[LICE_DEDANS, 0.52, 0.1], [LICE_DEHORS, 0.98, 0.09]] as const) for (let i = 0; i < K; i++) {
    surAnneau(i / K * TOUR, lat, p0); surAnneau((i + 1) / K * TOUR, lat, p1); l.push([barre(p0.x, -p0.y, p1.x, -p1.y, HERBE + haut, h, 0.07), lat > 0 && i % 4 === 0 ? ROUGE : BLANC], [box(0.06, haut, 0.06, p0.x, HERBE + haut / 2, -p0.y), BLANC]);
    if (lat > 0) l.push([barre(p0.x, -p0.y, p1.x, -p1.y, HERBE + 0.5, 0.05, 0.05), BLANC]);
  }
  yield;
  // arche de l'arrivée
  for (const lat of [LICE_DEDANS - 0.45, LICE_DEHORS + 0.45]) l.push([surLaPiste(box(0.42, 5, 0.42), 0, lat, 2.5), ROUGE], [surLaPiste(box(0.56, 0.3, 0.56), 0, lat, 5.1), OR], [surLaPiste(box(0.7, 0.35, 0.7), 0, lat, 0.27), CREME], [surLaPiste(new THREE.SphereGeometry(0.24, 10, 8), 0, lat, 5.45), OR]);
  l.push([surLaPiste(box(0.3, 1.16, LICE_DEHORS - LICE_DEDANS + 0.5), 0, ANNEAU.l / 2, 4.2), VERT]);
  // tunnel du chenil : une toile rayée sur ses arceaux, qui suit le virage
  const A = ARCEAUX, S = 10, sect = arceau;
  for (let i = 0; i < S; i++) {
    const s0 = CHENIL.s - CHENIL.l / 2 + i / S * CHENIL.l, s1 = s0 + CHENIL.l / S, p: number[] = [];
    for (let j = 0; j < A; j++) for (const r of [1, 0.97]) {
      const [la, ha] = sect(j, r), [lb, hb] = sect(j + 1, r), v = (s: number, lat: number, h: number): number[] => { surAnneau(s, lat, p0); return [p0.x, h, -p0.y]; };
      const a = v(s0, la, ha), b = v(s0, lb, hb), c = v(s1, lb, hb), d = v(s1, la, ha); if (r === 1) p.push(...a, ...d, ...b, ...b, ...d, ...c); else p.push(...a, ...b, ...d, ...b, ...c, ...d);
      // la tranche de la toile, aux deux bouches
      if (r === 1 && (i === 0 || i === S - 1)) { const [lc, hc] = sect(j, 0.93), [ld, hd] = sect(j + 1, 0.93), s = i ? s1 + 0.02 : s0 - 0.02, e = v(s, la, ha), f = v(s, lb, hb), g = v(s, ld, hd), h = v(s, lc, hc); if (i) p.push(...e, ...h, ...f, ...f, ...h, ...g); else p.push(...e, ...f, ...h, ...f, ...g, ...h); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); l.push([g, i % 2 ? CREME : ROUGE]);
  }
  yield;
  // guichet : comptoir, montants, auvent rayé
  const G = GUICHET, gx = G.x, gz = -G.y;
  l.push([box(2 * G.hx, 1.02, 2 * G.hy, gx, HERBE + 0.51, gz), VERT], [box(2 * G.hx + 0.3, 0.08, 2 * G.hy + 0.2, gx + 0.05, HERBE + 1.06, gz), BOIS], [box(0.1, 1.6, 2 * G.hy, gx - G.hx + 0.05, HERBE + 1.85, gz), 0x24543c], [box(2 * G.hx + 0.1, 0.1, 2 * G.hy + 0.1, gx, HERBE + 2.62, gz), CREME]);
  for (const c of [-1, 1]) l.push([box(2 * G.hx - 0.1, 1.6, 0.08, gx, HERBE + 1.85, gz + c * (G.hy - 0.04)), 0x24543c]);
  for (let i = 0; i < 8; i++) l.push([box(1.25, 0.05, 2 * G.hy / 8 + 0.03).rotateZ(-0.38).translate(gx + G.hx + 0.52, HERBE + 2.38, gz - G.hy + (i + 0.5) * G.hy / 4), i % 2 ? CREME : ROUGE]);
  // sur le comptoir : un bocal de croquettes, une clochette, une pile de tickets
  l.push([cyl(0.14, 0.14, 0.3, 10, gx + 0.7, HERBE + 1.25, gz + 1.15), 0xb9773c], [cyl(0.15, 0.15, 0.05, 10, gx + 0.7, HERBE + 1.42, gz + 1.15), ROUGE], [cyl(0.02, 0.1, 0.1, 10, gx + 0.8, HERBE + 1.15, gz - 0.9), OR], [box(0.2, 0.09, 0.3, gx + 0.75, HERBE + 1.14, gz - 0.35), 0xf4d7dc]);
  // le guichetier : un lévrier assis, visière et nœud papillon
  { const x = gx - 0.35, z = gz + 0.1, y = HERBE + 1.06, F = 0xc78a4c, D = 0x5a3a24; l.push([ball(0.24, x, y + 0.02, z, 0.9, 1.5, 0.95), F], [ball(0.17, x + 0.1, y + 0.1, z, 0.8, 1.4, 0.9), CREME], [cyl(0.075, 0.12, 0.34, 9).rotateZ(-0.22).translate(x + 0.05, y + 0.46, z), F], [ball(0.12, x + 0.14, y + 0.68, z, 1.15, 0.95, 0.9), F], [cyl(0.03, 0.075, 0.34, 8).rotateZ(-Math.PI / 2 - 0.12).translate(x + 0.35, y + 0.645, z), D], [ball(0.032, x + 0.52, y + 0.63, z), NOIR]);
    for (const c of [-1, 1]) l.push([cyl(0.005, 0.045, 0.17, 5).rotateX(c * 0.5).translate(x + 0.08, y + 0.84, z + c * 0.09), D], [ball(0.019, x + 0.245, y + 0.71, z + c * 0.06), NOIR], [cyl(0.04, 0.05, 0.42, 7).rotateZ(1.25).translate(x + 0.32, y + 0.05, z + c * 0.17), F], [box(0.03, 0.09, 0.1).rotateX(c * 0.35).translate(x + 0.2, y + 0.36, z + c * 0.06), ROUGE]);
    l.push([cyl(0.125, 0.13, 0.05, 12, x + 0.12, y + 0.765, z), 0x1f9d55], [box(0.17, 0.018, 0.2).rotateZ(-0.2).translate(x + 0.3, y + 0.755, z), 0x27b865]); }
  // tableau : cadre et pieds
  const T = TABLEAU, tz = -T.y, ty = T.bas + T.h / 2;
  l.push([box(0.24, T.h + 0.3, T.l + 0.3, T.x, ty, tz), NOIR], [box(0.5, 0.18, T.l + 0.7, T.x, T.bas + T.h + 0.22, tz), OR]); for (const c of [-1, 1]) l.push([box(0.24, T.bas + 0.2, 0.24, T.x, T.bas / 2, tz + c * (T.l / 2 - 0.4)), NOIR]);
  for (let i = 0; i < 13; i++) l.push([box(0.1, 0.1, 0.1, T.x + 0.14, T.bas + T.h + 0.08, tz + (i - 6) * T.l / 13), 0xfff1c0]);
  yield;
  // mâts et guirlandes de fanions au-dessus de la pelouse du milieu
  const M: [number, number][] = []; for (const [dx, dy] of [[-8.5, -46], [8.5, -46], [8.5, 0], [8.5, 46], [-8.5, 46], [-8.5, 0]]) M.push([ANNEAU.x + dx, ANNEAU.y + dy]);
  const TEINTES = [ROUGE, CREME, 0x1f5fd0, OR, 0x1f9d55];
  for (const [x, y] of M) l.push([cyl(0.05, 0.08, 6.4, 6, x, 3.2, -y), BLANC], [new THREE.SphereGeometry(0.13, 8, 6).translate(x, 6.45, -y), OR]);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 5]]) {
    const [x0, y0] = M[a], [x1, y1] = M[b], d = Math.hypot(x1 - x0, y1 - y0), n = Math.round(d / 1.15), p = (i: number): [number, number, number] => { const u = i / n; return [x0 + (x1 - x0) * u, 6.2 - 4 * u * (1 - u) * Math.min(1.7, d * 0.035), -(y0 + (y1 - y0) * u)]; };
    for (let i = 0; i < n; i++) { const A0 = p(i), A1 = p(i + 1), m = [(A0[0] + A1[0]) / 2, (A0[1] + A1[1]) / 2 - 0.62, (A0[2] + A1[2]) / 2], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A0, ...m, ...A1, ...A0, ...A1, ...m], 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); l.push([g, TEINTES[i % 5]]); }
  }
  // bottes de paille, à la corde des virages
  for (let i = 0; i < 9; i++) for (const b of [0, 1]) { const a = (i + 0.5) / 9 * Math.PI + b * Math.PI, r = ANNEAU.r - 1.5; l.push([box(1.1, 0.6, 0.6).rotateY(a + Math.PI / 2 + 0.1 * Math.sin(i * 5)).translate(ANNEAU.x + r * Math.cos(a), HERBE + 0.3, -(ANNEAU.y + (b ? -1 : 1) * ANNEAU.a + r * Math.sin(a))), i % 2 ? 0xd9b45a : 0xcda548]); }
  yield; return colored(l.map(([g, c]) => [g.index ? g.toNonIndexed() : g, c]));
}

// ------------------------------------------------------------------ enseignes
const L = 1024, H = 1024, Z = { tableau: [0, 0, 1024, 590], arrivee: [0, 600, 1024, 140], paris: [0, 750, 500, 120], chenil: [512, 750, 500, 120] } as const;
type G2 = CanvasRenderingContext2D;
const TITRE = 'Georgia,"Times New Roman",serif', CHIFFRE = '"Helvetica Neue",Arial,sans-serif';
export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
function mot(g: G2, z: readonly number[], texte: string, fond: string, encre: string, taille: number): void { g.fillStyle = fond; g.fillRect(z[0], z[1], z[2], z[3]); g.strokeStyle = encre; g.lineWidth = 4; g.strokeRect(z[0] + 10, z[1] + 10, z[2] - 20, z[3] - 20); g.fillStyle = encre; g.font = `bold ${taille}px ${TITRE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texte, z[0] + z[2] / 2, z[1] + z[3] / 2 + 4, z[2] - 50); }
/** Ce que dit le tableau : les partants et leurs cotes, puis l'arrivée. Le monde ne se traduit pas : en français. */
export function peindreTableau(g: G2, numero: number, l: readonly Partant[], quoi: 'ouvert' | 'ferme' | 'course' | 'fini', ordre: readonly number[]): void {
  const [x0, y0, w, h] = Z.tableau; g.fillStyle = '#0d1512'; g.fillRect(x0, y0, w, h); g.textBaseline = 'middle';
  g.fillStyle = '#ffcf4a'; g.font = `bold 46px ${CHIFFRE}`; g.textAlign = 'left'; g.fillText(`COURSE ${numero}`, 26, 42);
  const [m, c] = quoi === 'ouvert' ? ['PARIS OUVERTS', '#6df08e'] : quoi === 'ferme' ? ['RIEN NE VA PLUS', '#ff7a5c'] : quoi === 'course' ? ['EN COURSE', '#ff7a5c'] : [`ARRIVÉE ${ordre.slice(0, 3).map(i => i + 1).join(' - ')}`, '#ffffff']; g.textAlign = 'right'; g.fillStyle = c; g.fillText(m, w - 26, 42);
  g.fillStyle = '#ffcf4a'; g.fillRect(20, 78, w - 40, 3);
  l.forEach((p, i) => {
    const col = i < 5 ? 0 : 1, x = 24 + col * 500, y = 132 + (i % 5) * 99, [f, e] = CASAQUES[i], rang = quoi === 'fini' ? ordre.indexOf(i) : -1;
    if (rang >= 0 && rang < 3) { g.fillStyle = 'rgba(255,207,74,.24)'; g.fillRect(x - 8, y - 44, 484, 88); }
    g.fillStyle = css(f); g.fillRect(x, y - 34, 68, 68); g.fillStyle = css(e); g.font = `bold 46px ${CHIFFRE}`; g.textAlign = 'center'; g.fillText(String(i + 1), x + 34, y + 3);
    g.textAlign = 'left'; g.fillStyle = '#e9f1ea'; g.font = `bold 32px ${CHIFFRE}`; g.fillText(ECURIE[p.chien].nom, x + 82, y + 2, 268);
    g.textAlign = 'right'; g.fillStyle = '#ffcf4a'; g.font = `bold 44px ${CHIFFRE}`; g.fillText(String(p.gagnant).replace('.', ','), x + 466, y + 2, 108);
  });
}
/** Un panneau face à +x (retourné par `dos`), large de `l` selon z. */
function panneau(z: readonly number[], x: number, y: number, zz: number, l: number, h: number, dos = false): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(l, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (z[0] + 1 + uv.getX(i) * (z[2] - 2)) / L, 1 - (z[1] + 1 + (1 - uv.getY(i)) * (z[3] - 2)) / H);
  return g.rotateY(dos ? -Math.PI / 2 : Math.PI / 2).translate(x, y, zz);
}

// ------------------------------------------------------------------ boîtes de départ
/** Repère d'un chien : x dans le sens de la course, z vers le dehors ; l'origine à la lice, sur la ligne. */
function boites(): { fixe: THREE.BufferGeometry; portes: THREE.BufferGeometry } {
  const l: Part[] = [], q: Part[] = [], P = 1.75, av = 0.72, W = 0.65, h = 1.12;
  for (let i = 0; i <= N_CHIENS; i++) l.push([box(P, h, 0.045, av - P / 2, h / 2, ligneBoite(0) - W / 2 + i * W), BLANC]);
  const z0 = ligneBoite(0) - W / 2, z1 = z0 + N_CHIENS * W, zm = (z0 + z1) / 2;
  l.push([box(0.06, h, z1 - z0, av - P, h / 2, zm), BLANC], [box(P * 0.72, 0.05, z1 - z0, av - P * 0.64, h, zm), VERT], [box(0.12, 0.34, z1 - z0 + 0.1, av - 0.06, h + 0.12, zm), VERT], [box(P + 0.1, 0.08, 0.1, av - P / 2, 0.05, z0 - 0.06), NOIR], [box(P + 0.1, 0.08, 0.1, av - P / 2, 0.05, z1 + 0.06), NOIR]);
  for (let i = 0; i < N_CHIENS; i++) {
    const z = ligneBoite(i); l.push([box(0.02, 0.28, 0.5, av + 0.01, h + 0.12, z), CASAQUES[i][0]]);
    for (let k = -2; k <= 2; k++) q.push([box(0.03, h - 0.12, 0.025, av, h / 2, z + k * 0.13), 0xb9bec4]); q.push([box(0.035, 0.05, W - 0.06, av, h * 0.5, z), 0xb9bec4]);
  }
  return { fixe: colored(l), portes: colored(q) };
}

/** La coupe de la tente du chenil, `r` de sa taille : écart à la lice, hauteur. */
const ARCEAUX = 12, arceau = (j: number, r: number): [number, number] => { const a = j / ARCEAUX * Math.PI; return [ANNEAU.l / 2 - Math.cos(a) * 4.35 * r, HERBE + Math.sin(a) ** 0.8 * 3.3 * r]; };
/** Les deux rideaux du chenil, en lés : les chiens s'effacent et paraissent entre les deux, sans qu'on le voie. */
function rideau(): THREE.BufferGeometry {
  const l: Part[] = [], N = 24, haut = (lat: number): number => { const c = (ANNEAU.l / 2 - lat) / (4.35 * 0.965); return HERBE + Math.max(0, 1 - c * c) ** 0.4 * 3.3 * 0.965; }, demi = 4.35 * 0.965;
  for (const c of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = ANNEAU.l / 2 - demi + i / N * 2 * demi, b = a + 2 * demi / N, s = CHENIL.s + c * CHENIL.rideau, v = (lat: number, h: number, d: number): number[] => { surAnneau(s + d, lat, p0); return [p0.x, h, -p0.y]; };
    // chaque lé est un pli : un bord en avant, l'autre en retrait ; les deux faces
    const d = i % 2 ? 0.09 : -0.09, A = v(a, 0, -d), B0 = v(b, 0, d), C = v(b, haut(b), d), D = v(a, haut(a), -d), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B0, ...C, ...A, ...C, ...D, ...A, ...C, ...B0, ...A, ...D, ...C], 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); l.push([g, i % 2 ? VERT : 0x24583f]);
  }
  return colored(l);
}

export interface Cynodrome { meute: Meute; tribune: Tribune; rideau: THREE.Mesh; boites: THREE.Mesh; portes: THREE.Mesh; grains: THREE.InstancedMesh; ecrire(numero: number, l: readonly Partant[], quoi: 'ouvert' | 'ferme' | 'course' | 'fini', ordre: readonly number[]): void; /** `mobiles`, aussi dans `mailles` : leur vue est réglée par jeu/levriers.ts. */ mailles: THREE.Mesh[]; mobiles: THREE.Mesh[] }
export const GRAINS = 90;
let toile: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial } | null = null;
export function* monterCynodrome(): Generator<void, Cynodrome> {
  const M = repere(), mailles: THREE.Mesh[] = [], mobiles: THREE.Mesh[] = [];
  const pose = <T extends THREE.Mesh>(o: T, nom: string, mobile = false): T => { o.name = `zone-esplanade-levriers-${nom}`; o.matrixAutoUpdate = false; o.visible = false; mailles.push(o); if (mobile) mobiles.push(o); return o; };
  const sol = pose(new THREE.Mesh(sable().applyMatrix4(M), vcSmooth), 'sable'); sol.receiveShadow = true; yield;
  const bati = pose(new THREE.Mesh((yield* charpente()).applyMatrix4(M), vcFlat), 'charpente'); bati.castShadow = bati.receiveShadow = true; yield;
  if (!toile) {
    const cv = document.createElement('canvas'); cv.width = L; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    toile = { cv, tex, mat: new THREE.MeshBasicMaterial({ map: tex }) }; toile.mat.name = 'levriers-enseignes'; const g = cv.getContext('2d')!; g.fillStyle = '#0d1512'; g.fillRect(0, 0, L, H);
    mot(g, Z.arrivee, 'CYNODROME DES INVALIDES', '#1d4a34', '#f3ead6', 62); mot(g, Z.paris, 'PARIS', '#b5232c', '#f3ead6', 78); mot(g, Z.chenil, 'CHENIL', '#f3ead6', '#b5232c', 78);
  }
  const T = TABLEAU, e: THREE.BufferGeometry[] = [], ty = T.bas + T.h / 2; for (const d of [false, true]) e.push(panneau(Z.tableau, T.x + (d ? -0.125 : 0.125), ty, -T.y, T.l, T.h, d));
  // l'arche se lit des deux côtés de la ligne ; le chenil, à chaque bouche
  const large = LICE_DEHORS - LICE_DEDANS + 0.3; for (const c of [-1, 1]) e.push(surLaPiste(panneau(Z.arrivee, c * 0.16, 0, 0, large, 1.06, c < 0), 0, ANNEAU.l / 2, 4.2), surLaPiste(panneau(Z.chenil, c * 0.1, 0, 0, 3, 0.72, c < 0), CHENIL.s + c * CHENIL.l / 2, ANNEAU.l / 2, HERBE + 3.45));
  e.push(panneau(Z.paris, GUICHET.x + GUICHET.hx + 0.09, HERBE + 2.98, -GUICHET.y, 2.6, 0.62)); pose(new THREE.Mesh(mergeGeometries(e)!.applyMatrix4(M), toile.mat), 'enseignes'); yield;
  const b = boites(), bo = pose(new THREE.Mesh(b.fixe, vcFlat), 'boites', true), po = pose(new THREE.Mesh(b.portes, vcFlat), 'portes', true), ri = pose(new THREE.Mesh(rideau().applyMatrix4(M), vcFlat), 'rideau', true); yield;
  const tribune = yield* monterTribune(pose); yield;
  const meute = creerMeute(); mailles.push(meute.maille); mobiles.push(meute.maille); yield;
  const grain = new THREE.IcosahedronGeometry(1, 0); grain.setAttribute('color', new THREE.BufferAttribute(new Float32Array(grain.attributes.position.count * 3).fill(1), 3));
  const grains = pose(new THREE.InstancedMesh(grain, vcSmooth, GRAINS), 'grains', true); grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < GRAINS; i++) grains.setColorAt(i, new THREE.Color(SABLE)); grains.instanceColor!.setUsage(THREE.DynamicDrawUsage); grains.frustumCulled = false; grains.count = 0;
  const { cv, tex } = toile;
  return { meute, tribune, rideau: ri, boites: bo, portes: po, grains, mailles, mobiles, ecrire(numero, l, quoi, ordre) { peindreTableau(cv.getContext('2d')!, numero, l, quoi, ordre); tex.needsUpdate = true; } };
}
const B = { x: 0, y: 0, h: 0 }, HAUT = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), V = new THREE.Vector3(), UN = new THREE.Vector3(1, 1, 1);
/** Place les boîtes : `k` 0 en travers de la piste, 1 rangées dans l'anneau ; `ouverture` 0 à 1 : les portes montent. */
export function poserBoites(c: Cynodrome, k: number, ouverture: number): void {
  surPiste(BOITES, -8.2 * k, B); c.boites.matrix.compose(V.set(B.x, SOL, -B.y), Q.setFromAxisAngle(HAUT, B.h), UN); c.portes.matrix.compose(V.set(B.x, SOL + ouverture * 0.95, -B.y), Q, UN);
}
/** Les rideaux du chenil : 1 levés, 0 à terre. */
export function poserRideaux(c: Cynodrome, k: number): void { const on = k > 0.01; if (c.rideau.visible !== on) c.rideau.visible = on; if (on) c.rideau.matrix.makeScale(1, k, 1); }
