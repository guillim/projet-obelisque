// T46 — sol vivant : ce qui casse les grandes surfaces unies, peint dans la grande texture du sol (aucun texel ni draw call de
// plus, aucun calcul par pixel). La texture fait 11 cm par texel : on n'y met que ce qui est plus large que 30 cm (teintes de dalles
// entières, crasse et poussière le long des bordures, taches, coulures d'huile, panneaux de reprise) ; le grain fin et net reste
// celui de la texture de détail.
import { EDGE, ISLETS, BLOCKS, LANES, PLAZA, WORLD, surfaceAt } from '../../shared/world';
import { OSM_FOUNTAINS, OSM_ISLAND } from '../../shared/map-data';
import * as THREE from 'three';
import { SH } from './soleil';
import { CALEPIN } from './decor/calepinage';
import { piedFeuillage } from './decor/feuillage';

type G = CanvasRenderingContext2D;
/** Repère de la toile du sol (scene.ts) : échelles en pixels par mètre, passage du repère de la simulation aux pixels. */
export interface Toile { c: G; s: number; X(x: number): number; Y(y: number): number; poly(p: readonly [number, number][]): void }

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const DALLAGES: readonly (readonly [number, number][])[] = [...ISLETS, ...BLOCKS, OSM_ISLAND];
/** Trottoirs du pourtour (x0, x1, y0, y1), ouverts devant la rue Royale, le pont, la grille des Tuileries et l'avenue. */
export const TROTTOIRS: readonly [number, number, number, number][] = [
  [-WORLD.halfW, -EDGE.royaleHalf, EDGE.north, WORLD.halfH], [EDGE.royaleHalf, WORLD.halfW, EDGE.north, WORLD.halfH],
  [-WORLD.halfW, -EDGE.bridgeHalf, -WORLD.halfH, EDGE.south], [EDGE.bridgeHalf, WORLD.halfW, -WORLD.halfH, EDGE.south],
  [EDGE.east, WORLD.halfW, EDGE.gateHalf, WORLD.halfH], [EDGE.east, WORLD.halfW, -WORLD.halfH, -EDGE.gateHalf],
  [-WORLD.halfW, EDGE.west, EDGE.avenueHalf, WORLD.halfH], [-WORLD.halfW, EDGE.west, -WORLD.halfH, -EDGE.avenueHalf],
];
/** Gravier compacté (promenade sud, entrée des Tuileries) : même tracé que scene.ts. */
const gravier = (x: number, y: number) => (y < EDGE.south - 4.5 && Math.abs(x) > EDGE.bridgeHalf) || (x > EDGE.east && Math.abs(y) < EDGE.gateHalf);
const dallage = (x: number, y: number) => { const k = surfaceAt(x, y); return (k === 'island' || k === 'block' || k === 'walk') && !gravier(x, y); };
/** Hors de la couronne de pavés en rangs droits autour des fontaines (rayon du bassin + 0,1 à + 4,9 m, scene.ts), avec une marge m :
 *  ces pavés gardent leur dessin, ni teinte de dalle ni tache n'y sont posées (revue T46). T253 : hors aussi du cours de dalles
 *  qui borde cette couronne et des deux cours de pavés de l'obélisque (calepinage.ts). */
export const horsAnneaux = (x: number, y: number, m: number) => OSM_FOUNTAINS.every(([fx, fy, fr]) => Math.hypot(x - fx, y - fy) > fr + CALEPIN.couronne + CALEPIN.tablier + m)
  && CALEPIN.obelisque.every(([r0, r1]) => { const d = Math.hypot(x, y); return d < r0 - m || d > r1 + m; });
/** Couleur rgba à alpha arrondi au cinquantième : les formes de même teinte sont réunies en un seul tracé, remplies d'un coup
 *  par lots (deux formes d'un même lot qui se chevauchent n'assombrissent pas deux fois). */
const teinte = (rgb: string, a: number) => `rgba(${rgb},${(Math.round(a * 50) / 50).toFixed(2)})`;
function lots(T: Toile) {
  // tracés de 64 formes au plus : un seul tracé de milliers de formes se remplit plus lentement que des milliers de petits
  const m = new Map<string, [Path2D, number]>(), { X, Y } = T, get = (st: string) => { let e = m.get(st);
    if (e && e[1] >= 64) { T.c.fillStyle = st; T.c.fill(e[0]); e = undefined; }
    if (!e) m.set(st, e = [new Path2D(), 0]); e[1]++; return e[0]; };
  return {
    // même forme que la tache de scene.ts (neuf sommets, rayon tiré de 65 à 115 %)
    blob(st: string, x: number, y: number, r: number, seed: number) { const p = get(st), rr = rng(seed);
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, q = r * (0.65 + rr() * 0.5); k ? p.lineTo(X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q)) : p.moveTo(X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q)); }
      p.closePath(); },
    forme(st: string, c: readonly [number, number][]) { const p = get(st); c.forEach(([x, y], k) => k ? p.lineTo(X(x), Y(y)) : p.moveTo(X(x), Y(y))); p.closePath(); },
    rect(st: string, x: number, y: number, w: number, h: number) { get(st).rect(X(x), Y(y + h), X(x + w) - X(x), Y(y) - Y(y + h)); },
    vider() { for (const [st, [p]] of m) { T.c.fillStyle = st; T.c.fill(p); } m.clear(); },
  };
}

/** Bordures, côté chaussée : fil d'eau encrassé (bande sombre de 28 cm), puis sable et poussière claire poussés par les roues et
 *  le vent (jusqu'à 1,3 m, s'estompe). Peint sur la chaussée avant les dallages, la demi-place et le gravier, qui le recouvrent de
 *  leur côté (un découpage pair-impair aurait rouvert les coins où deux trottoirs se recouvrent). */
export function peindreCaniveaux(T: Toile): void {
  const { c: g, s, X, Y } = T, r = rng(4602), sy = Y(0) - Y(1), L2 = lots(T);
  g.lineJoin = 'round';
  const trace = (p: readonly [number, number][]) => p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
  const bords = () => { g.beginPath(); for (const b of DALLAGES) { trace(b); g.closePath(); } for (const [x0, x1, y0, y1] of TROTTOIRS) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * sy); };
  for (const [w, col] of [[1.3, 'rgba(214,198,164,0.12)'], [0.8, 'rgba(206,190,156,0.16)'], [0.5, 'rgba(78,70,60,0.16)'], [0.28, 'rgba(52,46,40,0.24)']] as const) { g.lineWidth = w * 2 * s; g.strokeStyle = col; bords(); g.stroke(); }
  // grumeaux de sable et de saletés dans le fil d'eau : taches de 15 à 35 cm le long des bordures
  for (const b of DALLAGES) for (let i = 0; i < b.length; i++) { const [ax, ay] = b[i], [bx, by] = b[(i + 1) % b.length], L = Math.hypot(bx - ax, by - ay);
    for (let k = 0; k < L / 2.5; k++) { const t = r(), nx = (by - ay) / L, ny = -(bx - ax) / L, o = 0.12 + r() * 0.25;
      for (const sg of [-1, 1]) { const x = ax + (bx - ax) * t + nx * o * sg, y = ay + (by - ay) * t + ny * o * sg;
        L2.blob(r() < 0.6 ? teinte('196,178,140', 0.14 + r() * 0.14) : teinte('60,52,44', 0.12 + r() * 0.12), x, y, 0.08 + r() * 0.12, 40000 + i * 97 + k); } } }
  L2.vider();
}

/** Rectangle de dalle (x0, y0 au coin sud-ouest, 1,2 × 0,6 m) contenant le point, sur la grille de la texture de détail
 *  (rangs décalés d'une demi-dalle, origine au coin sud-ouest de la place) : une teinte posée là suit les joints. */
const dalle = (x: number, y: number): [number, number] => { const sj = Math.floor((y + WORLD.halfH) / 0.6), off = sj % 2 ? 0.6 : 0;
  return [-WORLD.halfW + off + Math.floor((x + WORLD.halfW - off) / 1.2) * 1.2, -WORLD.halfH + sj * 0.6]; };
/** Dalle entière sur un dallage (ses quatre coins), hors des couronnes de pavés. */
const COINS = [[0.05, 0.05], [1.15, 0.55], [1.15, 0.05], [0.05, 0.55]];
const dalleLibre = (x0: number, y0: number) => horsAnneaux(x0 + 0.6, y0 + 0.3, 0.7) && COINS.every(([u, v]) => dallage(x0 + u, y0 + v));
/** (T291) Nombre de tirages de dalles teintées une à une (7 000 avant : avec la teinte par dalle du shader et de la texture de
 *  détail, un damier de trois gris). */
export const DALLES_TEINTEES = 1400;
/** Tirage des dalles encrassées (sombres), remplacées (claires) ou tachées (brunes) : [x0, y0, rvb, alpha]. Pur, testé. */
export function tirerDalles(): [number, number, string, number][] {
  const r = rng(4601), out: [number, number, string, number][] = [];
  // tirage dans les boîtes englobantes des dallages et des trottoirs, au prorata de leur aire : peu de points rejetés (le tirage
  // dans toute la place en rejetait la plupart, 60 ms de chargement)
  const boites = [...DALLAGES.map(b => [Math.min(...b.map(p => p[0])), Math.max(...b.map(p => p[0])), Math.min(...b.map(p => p[1])), Math.max(...b.map(p => p[1]))]), ...TROTTOIRS];
  const aires = boites.map(([x0, x1, y0, y1]) => (x1 - x0) * (y1 - y0)), total = aires.reduce((a, b) => a + b, 0);
  for (let i = 0, n = 0; n < DALLES_TEINTEES && i < 30000; i++) {
    let q = r() * total, k = 0; while (q > aires[k] && k < aires.length - 1) q -= aires[k++];
    const [bx0, bx1, by0, by1] = boites[k], [x0, y0] = dalle(bx0 + r() * (bx1 - bx0), by0 + r() * (by1 - by0)); if (!dalleLibre(x0, y0)) continue;
    n++; const t = r(), nb = t < 0.33 ? 2 + Math.floor(r() * 3) : 1;             // un tiers en grappes de deux à quatre dalles voisines
    // T91 : teintes par dalle ramenées à ± 4 % environ (0,10 à 0,28 avant : un damier)
    // T291 : cinq fois moins de dalles teintées, et plus légères : une dalle remplacée ou tachée de loin en loin, plus un semis
    const [rgb, a] = t < 0.72 ? ['70,64,56', 0.03 + r() * 0.04] : t < 0.88 ? ['252,250,242', 0.04 + r() * 0.05] : ['100,86,64', 0.04 + r() * 0.04];
    for (let k = 0; k < nb; k++) { const dx = k ? (r() < 0.5 ? 1.2 : -1.2) * Math.ceil(r() * 1.5) : 0, dy = k && r() < 0.4 ? 0.6 * (r() < 0.5 ? 1 : -1) : 0;
      const [u, v] = dalle(x0 + 0.6 + dx, y0 + 0.3 + dy); if (dalleLibre(u, v)) out.push([u, v, rgb, a]); }
  }
  return out;
}
/** (T253) Taches de la demi-place : part du rayon et de l'opacité qu'elles gardent. */
export const PLACE_TACHE = { rayon: 0.6, alpha: 0.7 };
/** (T323) Taches : rayon (m), opacité du fond et du cerne, part du fond qui reste dans une tache cernée (une flaque séchée : sombres, au-dessus de `rcerne`). Un texel du sol
 *  fait 11 cm : c'est le contour lobé, le cerne et les éclaboussures détachées qui disent « tache » ; un rond plein, fondu par
 *  le filtrage, se lisait comme une ombre sans objet. */
export const TACHE = { rmin: 0.12, rmax: 0.52, fond: [0.08, 0.14], creux: 0.35, cerne: 0.3, rcerne: 0.26, ecart: 0.35 } as const;
/** Demi-longueur d'une tache, éclaboussures comprises, en rayons. */
export const PORTEE_TACHE = 2.6;
export type Tache = [number, number, number, string, number, number, number, number, boolean];
/** Tirage des taches : [x, y, rayon, rvb, alpha, angle, éclaboussures, graine, cernée]. Jamais à moins de 2 m d'une couronne de pavés ;
 *  jamais deux l'une sur l'autre (T323 : trois ronds pleins réunis, 1,5 m sur 1, aux pieds du joueur en (0 ; 46)). Pur, testé. */
export function tirerTaches(): Tache[] {
  const r = rng(4604), out: Tache[] = [], cases = new Map<number, Tache[]>(), M = 2.5, cle = (i: number, j: number) => i * 1000 + j;
  for (let i = 0; out.length < 2600 && i < 60000; i++) {
    const x = -WORLD.halfW + r() * WORLD.halfW * 2, y = -WORLD.halfH + r() * WORLD.halfH * 2, pl = r() < 0.4;
    if (!((dallage(x, y) || (pl && surfaceAt(x, y) === 'plaza')) && horsAnneaux(x, y, 2.0))) continue;
    // T253 : sur la demi-place, des taches plus petites et plus légères (× 0,6 et × 0,7)
    const k = dallage(x, y) ? 1 : PLACE_TACHE.rayon, rad = (TACHE.rmin + r() ** 2 * (TACHE.rmax - TACHE.rmin)) * k, dark = r() < 0.8, ka = k < 1 ? PLACE_TACHE.alpha : 1;
    const t: Tache = [x, y, rad, dark ? (r() < 0.6 ? '104,76,44' : '70,66,60') : '240,236,224', (TACHE.fond[0] + r() * (TACHE.fond[1] - TACHE.fond[0])) * ka, r() * 7, 2 + Math.floor(r() * 4), i, dark && rad > TACHE.rcerne];
    const ci = Math.floor((x + WORLD.halfW) / M), cj = Math.floor((y + WORLD.halfH) / M); let pris = false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cases.get(cle(ci + a, cj + b)) ?? []) pris ||= Math.hypot(o[0] - x, o[1] - y) < (o[2] + rad) * PORTEE_TACHE + TACHE.ecart * k;
    if (pris) continue;
    const c = cle(ci, cj); (cases.get(c) ?? cases.set(c, []).get(c)!).push(t); out.push(t);
  }
  return out;
}
/** Contour d'une tache : dix-huit points, des lobes et des creux inégaux, une fois et demie plus long que large. */
export function contourTache([x, y, rad, , , an, , graine]: Tache): [number, number][] {
  const r = rng(9000 + graine * 5), p1 = r() * 6.3, p2 = r() * 6.3, ca = Math.cos(an), sa = Math.sin(an);
  return Array.from({ length: 18 }, (_, k) => { const a = k / 18 * Math.PI * 2, q = rad * (0.74 + 0.2 * Math.sin(a * 3 + p1) + 0.12 * Math.sin(a * 5 + p2) + (r() - 0.5) * 0.24), u = Math.cos(a) * q * 1.25, v = Math.sin(a) * q * 0.8;
    return [x + ca * u - sa * v, y + sa * u + ca * v]; });
}
/** Éclaboussures d'une tache : [x, y, rayon], détachées du contour, plus petites en s'éloignant, d'un seul côté. */
export function eclaboussures([x, y, rad, , , an, n, graine]: Tache): [number, number, number][] {
  const r = rng(19000 + graine * 3);
  return Array.from({ length: n }, (_, k) => { const d = rad * (1.65 + 0.8 * (k + r()) / n), a = an + (r() - 0.5) * 1.1; return [x + Math.cos(a) * d, y + Math.sin(a) * d, rad * (0.16 - 0.08 * k / n)]; });
}

/** Peint la vie du sol sur la toile, après les matériaux et les marquages, avant les ombres cuites et l'occlusion de contact. */
export function peindreSolVie(T: Toile): void {
  const { c: g, s, X, Y } = T, r = rng(4601), L = lots(T);
  for (const [x0, y0, rgb, a] of tirerDalles()) L.rect(teinte(rgb, a), x0, y0, 1.2, 0.6);
  L.vider();
  // --- Taches sur les dallages et la demi-place : boissons, graisse, auréoles séchées (T323 : un fond léger d'un seul tenant, un
  // cerne interrompu, quelques éclaboussures ; rien ne se superpose)
  for (const t of tirerTaches()) {
    const [, , , rgb, a, , , graine, cernee] = t, c = contourTache(t); L.forme(teinte(rgb, cernee ? a * TACHE.creux : a), c);
    for (const [x, y, q] of eclaboussures(t)) L.blob(teinte(rgb, a), x, y, Math.max(0.05, q), graine);
    if (cernee) { g.strokeStyle = teinte(rgb, TACHE.cerne); g.lineWidth = Math.max(0.6, 0.07 * s); g.beginPath();
      for (let k = 0; k <= 18; k++) { const [x, y] = c[k % 18]; if (k && (k + graine) % 7) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); } g.stroke(); }
  }
  // --- Chaussées : gouttes d'huile au milieu des files, plus serrées là où l'on s'arrête (avant les passages, aux virages serrés)
  for (const l of LANES) for (let k = 0; k < l.n; k += 2) {
    const turn = Math.abs(Math.sin(l.h[(k + 3) % l.n] - l.h[k])) > 0.05, p = turn ? 0.5 : 0.18; if (r() > p) continue;
    const x = l.x[k] + (r() - 0.5) * 0.5, y = l.y[k] + (r() - 0.5) * 0.5; if (surfaceAt(x, y) !== 'road') continue;
    L.blob(teinte('34,30,32', 0.12 + r() * 0.16), x, y, 0.12 + r() * 0.3, 30000 + k);
  }
  L.vider();
  // --- Demi-place est (T81 : grandes dalles dessinées par le shader du sol, chacune sa teinte) : plus de panneaux de reprise ni
  // de fissures colmatées au bitume, qui étaient ceux d'un enrobé ; quelques fissures fines de dalles
  g.save(); T.poly(PLAZA); g.clip();
  // T323 : au plus trois segments (la largeur d'une ou deux dalles) ; en serpentin de 5 m, elles se lisaient comme une traînée d'ombre
  g.strokeStyle = 'rgba(34,32,34,0.22)'; g.lineWidth = Math.max(0.5, 0.05 * s); g.lineJoin = 'round';
  for (let i = 0; i < 14; i++) { let x = -10 + r() * 110, y = -140 + r() * 280, a = r() * 7; g.beginPath(); g.moveTo(X(x), Y(y));
    for (let k = 0, n = 3 + r() * 5; k < n; k++) { a += (r() - 0.5) * 0.9; const l = 0.4 + r() * 0.7; x += Math.cos(a) * l; y += Math.sin(a) * l; if (k < 3) g.lineTo(X(x), Y(y)); } g.stroke(); }
  // zones d'encrassement et passages plus propres, 2 à 7 m, bord doux ; à peine visibles depuis T81 (taches de camouflage)
  for (let i = 0; i < 70; i++) { const x = X(-10 + r() * 110), y = Y(-140 + r() * 280), rad = (2 + r() * 5) * s, d = r() < 0.6, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = d ? '70,64,58' : '252,250,244', a = d ? 0.03 + r() * 0.03 : 0.03 + r() * 0.03;
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.6, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.restore();
  // --- Transitions douces : le gravier de la promenade sud déborde sur le dallage voisin (grains et poussière beige sur 1,5 m)
  const ybord = EDGE.south - 4.5;
  for (const sx of [-1, 1]) for (let i = 0; i < 160; i++) { const x = sx * (EDGE.bridgeHalf + r() * (WORLD.halfW - EDGE.bridgeHalf)), y = ybord + r() ** 2 * 1.6;
    L.blob(teinte('206,186,140', 0.12 + r() * 0.16), x, y, 0.15 + r() * 0.4, 50000 + i + (sx > 0 ? 500 : 0)); }
  L.vider();
}

// ---------- Jardins derrière la grille ouest (T46) ----------
// Hors de l'aire de jeu, vus à travers la grille et de loin : bordure fleurie au pied de la grille, pelouse sous les deux
// alignements, allée de gravier, pelouses tondues en bandes avec bordures fleuries et corbeilles ovales. Un maillage à couleurs par sommet, un draw call ; le grain
// vient de la texture de détail du sol déjà en mémoire (canal du gravier), lue en coordonnées du monde : les fleurs sont les grains
// clairs de ce bruit sur un fond de feuillage (alpha du sommet à 0), l'herbe et le gravier y prennent leur rugosité.
export type Arbre = { x: number; y: number; sc: number };
/** (T257) Jardins ouest la nuit du festival : leur jour cuit, divisé par deux, restait vert olive et ocre sous des arbres bleus ;
 *  teinte multipliée en plus de la part des matières sans éclairage (`NUIT.plat`), vers le bleu-vert sombre des couronnes. */
export const JARDIN_NUIT = [0.3, 0.5, 1.2] as const;
/** (T254) Jardins ouest sous la neige, monde de Noël : albédo de la neige et des allées foulées, avant la lumière cuite du jour. */
export const JARDIN_NEIGE = { neige: ['1.6', '2.6', '5.6'], allee: ['1.15', '1.75', '3.7'] };
/** Ombre des arbres sur les jardins : x de −200 à −107 m, y de −168 à 168 m (R : 255 au soleil, 0 à l'ombre). */
const JX0 = -200, JX1 = -107, JY = 168;
export function buildJardins(detail: THREE.Texture, arbres: readonly Arbre[], scene: THREE.Scene): THREE.Mesh[] {
  let pos: number[] = [], col: number[] = [], idx: number[] = [];
  const r = rng(4603), c = new THREE.Color(), loin = new THREE.Color(0xb3b0a6), geos: THREE.BufferGeometry[] = [];
  const H = 0.03;                                                                     // au-dessus du sol lointain (−0,06)
  const v = (x: number, y: number, hex: number, k: number, a = 1, f = 0) => { c.setHex(hex).multiplyScalar(k).lerp(loin, f); pos.push(x, H + (a < 1 ? 0.04 : 0), -y); col.push(c.r, c.g, c.b, a); return pos.length / 3 - 1; };
  // grille de quadrilatères à sommets propres (bord net avec la zone voisine), teinte par sommet
  const zone = (x0: number, x1: number, y0: number, y1: number, pas: number, teinte: (x: number, y: number) => [number, number, number?, number?]) => {
    const nx = Math.max(1, Math.round((x1 - x0) / pas)), ny = Math.max(1, Math.round((y1 - y0) / pas)), b = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny, [h, k, a, f] = teinte(x, y); v(x, y, h, k, a, f); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } };
  const FLEURS = [0xc8282c, 0xe04a6a, 0xf2f0e6, 0x8a4fb0, 0xf0b830, 0xe86a28];
  // massif ovale : centre et deux anneaux, feuillage sombre et fleurs d'une ou deux couleurs
  const corbeille = (x: number, y: number, rx: number, ry: number) => { const f1 = FLEURS[Math.floor(r() * FLEURS.length)], f2 = r() < 0.5 ? f1 : FLEURS[Math.floor(r() * FLEURS.length)], n = 14, b = v(x, y, f2, 1, 0);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; v(x + Math.cos(a) * rx * 0.55, y + Math.sin(a) * ry * 0.55, k % 3 ? f1 : f2, 1, 0); v(x + Math.cos(a) * rx, y + Math.sin(a) * ry, 0x2f5a22, 0.9, 0.35); }
    for (let k = 0; k < n; k++) { const i0 = b + 1 + k * 2, i1 = b + 1 + ((k + 1) % n) * 2; idx.push(b, i0, i1, i0, i0 + 1, i1 + 1, i0, i1 + 1, i1); } };
  // bord ouest : de −185 à −200 m, la teinte rejoint celle du sol lointain (plus d'arête nette entre pelouse et sol)
  const fond = (x: number) => Math.min(1, Math.max(0, (-185 - x) / 15));
  const GRAVIER = 0xc9b48a, HERBE = 0x4b6a30;   // herbe d'été un peu sèche, moins saturée qu'un vert de gazon neuf
  for (const sg of [-1, 1]) {
    const ya = 31, yb = 168, Y = (y: number) => sg * y;
    // derrière la grille : bordure de fleurs (1,2 m), pelouse où se dressent les deux rangs d'arbres, allée de gravier de 7 m
    zone(-108.4, -107.2, Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 1.2, () => [r() < 0.3 ? 0x2f5a22 : FLEURS[Math.floor(r() * 3)], 1, 0]);
    for (let x = -117, k = 0; x < -108.4; x += 2.15, k++) zone(x, Math.min(x + 2.15, -108.4), Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 6, () => [HERBE, (k % 2 ? 1.05 : 0.95) * (0.82 + r() * 0.3)]);
    zone(-124, -117, Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 6, () => [GRAVIER, 0.92 + r() * 0.12]);
    const panneaux = [[ya, 58], [63, 106], [111, 146], [151, yb]];
    for (const [p0, p1] of [[58, 63], [106, 111], [146, 151]]) zone(-200, -124, Math.min(Y(p0), Y(p1)), Math.max(Y(p0), Y(p1)), 8, (xx) => [GRAVIER, 0.9 + r() * 0.1, 1, fond(xx)]);
    for (const [p0, p1] of panneaux) {
      const y0 = Math.min(Y(p0), Y(p1)), y1 = Math.max(Y(p0), Y(p1));
      for (let x = -200, k = 0; x < -125.4; x += 2.4, k++) { const x1 = Math.min(x + 2.4, -125.4), t = k % 2 ? 1.07 : 0.93;
        zone(x, x1, y0, y1, 6, (xx, yy) => [HERBE, t * (0.82 + r() * 0.3) * (1 - 0.12 * Math.max(0, Math.sin(xx * 0.21 + yy * 0.13))), 1, fond(xx)]); }
      // bordure de fleurs le long de l'allée (1,4 m), puis une corbeille ovale ou deux au milieu du panneau
      zone(-125.4, -124, y0, y1, 1.2, () => [r() < 0.3 ? 0x2f5a22 : FLEURS[Math.floor(r() * 3)], 1, 0]);
      const n = (y1 - y0) > 30 ? 2 : 1;
      for (let k = 0; k < n; k++) corbeille(-138 - r() * 10, y0 + (y1 - y0) * (k + 1) / (n + 1), 2.2 + r() * 1.2, 4 + r() * 3);
    }
    // une moitié par maillage (sud, nord) : une vue qui ne regarde qu'un côté écarte l'autre par son frustum
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
    geos.push(g); pos = []; col = []; idx = [];
  }
  // Sol plat, normale vers le haut : l'éclairage de Lambert y est le même partout. Il est calculé une fois ici depuis les lumières de
  // la scène (soleil sur la normale, ciel de l'hémisphère, comme le shader de Three : irradiance / π) et le matériau est sans
  // éclairage : la vue jardin plein cadre coûtait +6,8 % de temps d’image avec Lambert et l’ombre des arbres, +1,9 % ainsi (même image).
  const lum = new THREE.Color(0, 0, 0), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  scene.traverse(o => { if (o instanceof THREE.DirectionalLight) { o.updateMatrixWorld(); o.target.updateMatrixWorld();
      const k = Math.max(0, dir.subVectors(o.position, o.target.position).normalize().dot(up)); lum.add(o.color.clone().multiplyScalar(o.intensity * k)); }
    else if (o instanceof THREE.HemisphereLight) lum.add(o.color.clone().multiplyScalar(o.intensity));
    else if (o instanceof THREE.AmbientLight) lum.add(o.color.clone().multiplyScalar(o.intensity)); });
  lum.multiplyScalar(1 / Math.PI);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), ombre = ombreJardins(arbres);
  m.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: detail }; sh.uniforms.jOmbre = { value: ombre }; sh.uniforms.jLum = { value: lum };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvJw = vec2( position.x, -position.z ) / 2.4;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vJw;\nuniform sampler2D detailMap, jOmbre;\nuniform vec3 jLum;')
      .replace('#include <color_fragment>', `
	// grain du gravier (moyenne 0,5) ; sur un massif (alpha < 1), fleurs = grains clairs, feuillage vert sombre ailleurs
	// lu sans filtrage anisotrope (niveau de mip choisi sur le plus grand axe) : de biais, la lecture anisotrope de cette grande
	// surface coûtait 12 % de temps d'image jardin plein cadre ; le flou de l'herbe au loin ne se voit pas
	vec2 jd = max( abs( dFdx( vJw ) ), abs( dFdy( vJw ) ) ) * 512.0;
	float jg = textureLod( detailMap, vJw, log2( max( max( jd.x, jd.y ), 1.0 ) ) ).a, jf = 1.0 - vColor.a;
	vec3 jc = mix( vColor.rgb * ( 0.35 + 1.3 * jg ), mix( vec3( 0.035, 0.09, 0.025 ), vColor.rgb, smoothstep( 0.5, 0.56, jg ) ), jf );
	// ombre des arbres peinte à 35 cm par texel (ombreJardins) : à l'ombre, la couleur tombe à 45 %
	float jo = texture2D( jOmbre, vec2( ( vJw.x * 2.4 - ${JX0.toFixed(1)} ) / ${(JX1 - JX0).toFixed(1)}, ( ${JY.toFixed(1)} - vJw.y * 2.4 ) / ${(2 * JY).toFixed(1)} ) ).r;
#ifdef NEIGE
	// T254, monde de Noël : pelouses, massifs et bordures sous la neige (la teinte rejoint celle de la neige éclairée de la place,
	// une fois multipliée par la lumière du jour cuite ici et par la part des matières sans éclairage) ; les allées de gravier
	// (plus rouges que vertes) restent foulées : plus sombres, le grain du gravier y perce ; sous cette lumière diffuse l'ombre des arbres ne retire plus que le quart (0,45 × 1,67)
	{ float jA = smoothstep( 0.02, 0.10, vColor.r - vColor.g ) * ( 1.0 - jf );
	jc = mix( vec3( ${JARDIN_NEIGE.neige.join(', ')} ) * ( 0.9 + 0.2 * jg ), vec3( ${JARDIN_NEIGE.allee.join(', ')} ) * ( 0.7 + 0.6 * jg ), jA ) * mix( 1.67, 1.0, jo ); }
#endif
	diffuseColor.rgb *= jc * mix( 0.45, 1.0, jo ) * jLum;`);
  };
  m.customProgramCacheKey = () => 't46-jardins';
  m.userData.teinteNuit = JARDIN_NUIT;   // T257 : lue par `eclairer` (decor/nuit.ts), la nuit du festival seulement
  m.userData.givre = true;   // T254 : variante `NEIGE` dans le monde de Noël seulement (`neige.ts`) ; le programme du jour n'en contient rien
  return geos.map((g, i) => { const mesh = new THREE.Mesh(g, m); mesh.name = i ? 't46-jardins-nord' : 't46-jardins-sud'; mesh.matrixAutoUpdate = false;
    mesh.renderOrder = -1;   // dessiné avant le sol lointain qu'il recouvre : celui-ci échoue alors au test de profondeur (pas de double remplissage)
    return mesh; });
}

/** Ombres portées des arbres sur les jardins, comme celles cuites au sol de la place (scene.ts, T36) : tronc, couronne en
 *  ellipses allongées dans l'axe du soleil, trouées de soleil ; plus les massifs du lointain (x < −168), tirés en couronnes sur une
 *  grille de 7 m. Toile 256 × 1024 (36 × 33 cm par texel), rendue en texture d'un canal (R : 255 au soleil). */
function ombreJardins(arbres: readonly Arbre[]): THREE.DataTexture {
  const W = 256, Hh = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const c = cv.getContext('2d', { willReadFrequently: true })!, sx = W / (JX1 - JX0), sy = Hh / (2 * JY), X = (x: number) => (x - JX0) * sx, Y = (y: number) => (JY - y) * sy;
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#000';
  const ang = -Math.atan2(SH.dy, SH.dx), st = Math.hypot(1, SH.k), r = rng(4605);
  const ell = (x: number, y: number, rr: number) => { c.beginPath(); c.ellipse(X(x), Y(y), rr * st * sx, rr * sy, ang, 0, 7); c.fill(); };
  const at = (cx: number, cy: number, u: number, v: number): [number, number] => [cx + SH.dx * u * st - SH.dy * v, cy + SH.dy * u * st + SH.dx * v];
  const tous: Arbre[] = arbres.filter(t => t.x < -100 && t.x > JX0 - 20);
  for (const s of [-1, 1]) for (const [y0, y1] of [[17, 84], [96, 160]]) for (let x = -248; x < -168; x += 7) for (let y = y0 + 3; y < y1; y += 7) tous.push({ x: x + (r() - 0.5) * 3, y: s * (y + (r() - 0.5) * 3), sc: 1.1 + r() * 0.4 });
  const pres: [number, number, number][] = [];
  for (const t of tous) { const Lc = (piedFeuillage(t.sc) + 8 * t.sc) * SH.k, cx = t.x + SH.dx * Lc, cy = t.y + SH.dy * Lc, px = -SH.dy, py = SH.dx, L = 6 * t.sc * SH.k, h = 0.28 * t.sc; pres.push([cx, cy, t.sc]);
    c.beginPath(); ([[h, 0], [-h, 0], [-h * 0.7, L], [h * 0.7, L]] as const).forEach(([u, v], i) => { const x = t.x + px * u + SH.dx * v, y = t.y + py * u + SH.dy * v; if (i) c.lineTo(X(x), Y(y)); else c.moveTo(X(x), Y(y)); });
    c.closePath(); c.fill();                                                          // tronc
    for (let i = 0; i < 5; i++) { const a = r() * 7, d = i ? 2.0 * t.sc : 0; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (i ? 2.5 + r() * 0.6 : 3.0) * t.sc); } }
  // trouées de soleil : on repeint en blanc (au lieu d'effacer : la toile reste opaque, R se lit seul)
  c.fillStyle = '#fff';
  for (const [cx, cy, k] of pres) for (let i = 0; i < 7; i++) { const a = r() * 7, d = (1.2 + r() * 3.2) * k; c.globalAlpha = 0.45 + r() * 0.4; ell(...at(cx, cy, Math.cos(a) * d, Math.sin(a) * d), (0.22 + r() * 0.3) * k); }
  const px = c.getImageData(0, 0, W, Hh).data, d = new Uint8Array(W * Hh);
  for (let i = 0; i < W * Hh; i++) d[i] = px[i * 4];
  cv.width = cv.height = 0;
  const tex = new THREE.DataTexture(d, W, Hh, THREE.RedFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}
