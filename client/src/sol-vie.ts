// T46 — sol vivant : ce qui casse les grandes surfaces unies, peint dans la grande texture du sol (aucun texel ni draw call de
// plus, aucun calcul par pixel). La texture fait 11 cm par texel : on n'y met que ce qui est plus large que 30 cm (teintes de dalles
// entières, crasse et poussière le long des bordures, taches, coulures d'huile, panneaux de reprise) ; le grain fin et net reste
// celui de la texture de détail.
import { EDGE, ISLETS, BLOCKS, LANES, PLAZA, WORLD, surfaceAt } from '../../shared/world';
import { OSM_ISLAND } from '../../shared/map-data';
import * as THREE from 'three';

type G = CanvasRenderingContext2D;
/** Repère de la toile du sol (scene.ts) : échelles en pixels par mètre, passage du repère de la simulation aux pixels. */
export interface Toile { c: G; s: number; X(x: number): number; Y(y: number): number; poly(p: readonly [number, number][]): void; blob(x: number, y: number, r: number, seed: number): void }

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const DALLAGES: readonly (readonly [number, number][])[] = [...ISLETS, ...BLOCKS, OSM_ISLAND];
/** Gravier compacté (promenade sud, entrée des Tuileries) : même tracé que scene.ts. */
const gravier = (x: number, y: number) => (y < EDGE.south - 4.5 && Math.abs(x) > EDGE.bridgeHalf) || (x > EDGE.east && Math.abs(y) < EDGE.gateHalf);
const dallage = (x: number, y: number) => { const k = surfaceAt(x, y); return (k === 'island' || k === 'block' || k === 'walk') && !gravier(x, y); };

/** Bordures, côté chaussée : fil d'eau encrassé (bande sombre de 28 cm), puis sable et poussière claire poussés par les roues et
 *  le vent (jusqu'à 1,3 m, s'estompe). Peint sur la chaussée avant les dallages, la demi-place et le gravier, qui le recouvrent de
 *  leur côté (un découpage pair-impair aurait rouvert les coins où deux trottoirs se recouvrent). */
export function peindreCaniveaux(T: Toile, walks: readonly [number, number, number, number][]): void {
  const { c: g, s, X, Y } = T, r = rng(4602), sy = Y(0) - Y(1);
  g.lineJoin = 'round';
  const trace = (p: readonly [number, number][]) => p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
  const bords = () => { g.beginPath(); for (const b of DALLAGES) { trace(b); g.closePath(); } for (const [x0, x1, y0, y1] of walks) g.rect(X(x0), Y(y1), (x1 - x0) * s, (y1 - y0) * sy); };
  for (const [w, col] of [[1.3, 'rgba(214,198,164,0.12)'], [0.8, 'rgba(206,190,156,0.16)'], [0.5, 'rgba(78,70,60,0.16)'], [0.28, 'rgba(52,46,40,0.24)']] as const) { g.lineWidth = w * 2 * s; g.strokeStyle = col; bords(); g.stroke(); }
  // grumeaux de sable et de saletés dans le fil d'eau : taches de 15 à 35 cm le long des bordures
  for (const b of DALLAGES) for (let i = 0; i < b.length; i++) { const [ax, ay] = b[i], [bx, by] = b[(i + 1) % b.length], L = Math.hypot(bx - ax, by - ay);
    for (let k = 0; k < L / 2.5; k++) { const t = r(), nx = (by - ay) / L, ny = -(bx - ax) / L, o = 0.12 + r() * 0.25;
      for (const sg of [-1, 1]) { const x = ax + (bx - ax) * t + nx * o * sg, y = ay + (by - ay) * t + ny * o * sg;
        g.fillStyle = r() < 0.6 ? `rgba(196,178,140,${0.14 + r() * 0.14})` : `rgba(60,52,44,${0.12 + r() * 0.12})`; T.blob(x, y, 0.08 + r() * 0.12, 40000 + i * 97 + k); g.fill(); } } }
}

/** Peint la vie du sol sur la toile, après les matériaux et les marquages, avant les ombres cuites et l'occlusion de contact. */
export function peindreSolVie(T: Toile): void {
  const { c: g, s, X, Y } = T, r = rng(4601);
  const sy = (Y(0) - Y(1));                                                          // pixels par mètre en y (l'échelle x est s)
  // --- Dalles entières plus sombres (encrassées), plus claires (remplacées) ou tachées, alignées sur la grille de la texture de
  // détail (1,2 × 0,6 m, rangs décalés d'une demi-dalle, origine au coin sud-ouest de la place) : la teinte suit les joints.
  const dalle = (x: number, y: number): [number, number] => { const yd = y + WORLD.halfH, sj = Math.floor(yd / 0.6), off = sj % 2 ? 0.6 : 0;
    return [-WORLD.halfW + off + Math.floor((x + WORLD.halfW - off) / 1.2) * 1.2, -WORLD.halfH + sj * 0.6]; };
  for (let i = 0, n = 0; n < 7000 && i < 90000; i++) {
    const x = -WORLD.halfW + r() * WORLD.halfW * 2, y = -WORLD.halfH + r() * WORLD.halfH * 2;
    if (!dallage(x, y)) continue;
    const [x0, y0] = dalle(x, y); if (!dallage(x0 + 0.05, y0 + 0.05) || !dallage(x0 + 1.15, y0 + 0.55)) continue;
    n++; const t = r();
    // un tiers en grappes (deux à quatre dalles voisines encrassées ensemble), le reste isolé
    const nb = t < 0.33 ? 2 + Math.floor(r() * 3) : 1;
    const col = t < 0.72 ? `rgba(70,64,56,${0.1 + r() * 0.14})` : t < 0.88 ? `rgba(252,250,242,${0.14 + r() * 0.14})` : `rgba(100,86,64,${0.14 + r() * 0.12})`;
    g.fillStyle = col;
    for (let k = 0; k < nb; k++) { const dx = k ? (r() < 0.5 ? 1.2 : -1.2) * Math.ceil(r() * 1.5) : 0, dy = k && r() < 0.4 ? 0.6 * (r() < 0.5 ? 1 : -1) : 0;
      const [a, b] = dalle(x0 + 0.6 + dx, y0 + 0.3 + dy); if (!dallage(a + 0.6, b + 0.3)) continue;
      g.fillRect(X(a), Y(b + 0.6), 1.2 * s, 0.6 * sy); }
  }
  // --- Taches sur les dallages et la demi-place : boissons, graisse, auréoles ; irrégulières, bord doux, 0,15 à 0,7 m
  for (let i = 0, n = 0; n < 2600 && i < 40000; i++) {
    const x = -WORLD.halfW + r() * WORLD.halfW * 2, y = -WORLD.halfH + r() * WORLD.halfH * 2, k = surfaceAt(x, y);
    if (!(dallage(x, y) || (k === 'plaza' && r() < 0.4))) continue; n++;
    // deux à quatre gouttes alignées : une coulure ou une flaque séchée, jamais un rond régulier
    const rad = 0.12 + r() ** 2 * 0.45, dark = r() < 0.8, a = r() * 7, m = 1 + Math.floor(r() * 3);
    g.fillStyle = dark ? `rgba(${r() < 0.5 ? '58,50,44' : '44,44,48'},${0.08 + r() * 0.14})` : `rgba(240,236,224,${0.1 + r() * 0.1})`;
    for (let q = 0; q <= m; q++) { const d = q * rad * 0.9; T.blob(x + Math.cos(a) * d, y + Math.sin(a) * d, rad * (1 - q * 0.18), 9000 + i * 5 + q); g.fill(); }
    if (dark && r() < 0.35) { g.fillStyle = 'rgba(40,36,34,0.12)'; T.blob(x + (r() - 0.5) * rad, y + (r() - 0.5) * rad, rad * 0.45, 19000 + i); g.fill(); }   // cœur plus sombre
  }
  // --- Chaussées : gouttes d'huile au milieu des files, plus serrées là où l'on s'arrête (avant les passages, aux virages serrés)
  for (const l of LANES) for (let k = 0; k < l.n; k += 2) {
    const turn = Math.abs(Math.sin(l.h[(k + 3) % l.n] - l.h[k])) > 0.05, p = turn ? 0.5 : 0.18; if (r() > p) continue;
    const x = l.x[k] + (r() - 0.5) * 0.5, y = l.y[k] + (r() - 0.5) * 0.5; if (surfaceAt(x, y) !== 'road') continue;
    g.fillStyle = `rgba(34,30,32,${0.12 + r() * 0.16})`; T.blob(x, y, 0.12 + r() * 0.3, 30000 + k); g.fill();
  }
  // --- Demi-place est : grands panneaux de reprise du revêtement, à peine plus clairs ou plus sombres, bord net d'un côté
  g.save(); T.poly(PLAZA); g.clip();
  for (let i = 0; i < 60; i++) { const x = -10 + r() * 110, y = -140 + r() * 280, w = 3 + r() * 9, h = 3 + r() * 14, v = r() < 0.4;
    g.fillStyle = v ? `rgba(80,78,74,${0.04 + r() * 0.05})` : `rgba(250,250,244,${0.07 + r() * 0.08})`; g.fillRect(X(x), Y(y + h), w * s, h * sy);
    g.strokeStyle = 'rgba(60,58,56,0.24)'; g.lineWidth = Math.max(1, 0.04 * s); g.strokeRect(X(x), Y(y + h), w * s, h * sy); }
  // fissures colmatées au bitume : lignes sombres sinueuses de quelques mètres (un texel de large, à demi opaques)
  g.strokeStyle = 'rgba(34,32,34,0.42)'; g.lineWidth = Math.max(0.8, 0.06 * s); g.lineJoin = 'round';
  for (let i = 0; i < 46; i++) { let x = -10 + r() * 110, y = -140 + r() * 280, a = r() * 7; g.beginPath(); g.moveTo(X(x), Y(y));
    for (let k = 0, n = 6 + r() * 16; k < n; k++) { a += (r() - 0.5) * 0.9; const l = 0.5 + r() * 0.9; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(X(x), Y(y)); } g.stroke(); }
  // zones d'encrassement (là où l'on s'assoit, où l'eau stagne) et passages plus propres, 2 à 7 m, bord doux
  for (let i = 0; i < 70; i++) { const x = X(-10 + r() * 110), y = Y(-140 + r() * 280), rad = (2 + r() * 5) * s, d = r() < 0.6, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = d ? '70,64,58' : '252,250,244', a = d ? 0.1 + r() * 0.1 : 0.08 + r() * 0.08;
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.6, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.restore();
  // --- Transitions douces : le gravier de la promenade sud déborde sur le dallage voisin (grains et poussière beige sur 1,5 m)
  const ybord = EDGE.south - 4.5;
  for (const sx of [-1, 1]) for (let i = 0; i < 160; i++) { const x = sx * (EDGE.bridgeHalf + r() * (WORLD.halfW - EDGE.bridgeHalf)), y = ybord + r() ** 2 * 1.6;
    g.fillStyle = `rgba(206,186,140,${0.12 + r() * 0.16})`; T.blob(x, y, 0.15 + r() * 0.4, 50000 + i + (sx > 0 ? 500 : 0)); g.fill(); }
}

// ---------- Jardins derrière la grille ouest (T46) ----------
// Hors de l'aire de jeu, vus à travers la grille et de loin : bordure fleurie au pied de la grille, pelouse sous les deux
// alignements, allée de gravier, pelouses tondues en bandes avec bordures fleuries et corbeilles ovales. Un maillage à couleurs par sommet, un draw call ; le grain
// vient de la texture de détail du sol déjà en mémoire (canal du gravier), lue en coordonnées du monde : les fleurs sont les grains
// clairs de ce bruit sur un fond de feuillage (alpha du sommet à 0), l'herbe et le gravier y prennent leur rugosité.
export function buildJardins(detail: THREE.Texture): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], r = rng(4603), c = new THREE.Color();
  const H = 0.03;                                                                     // au-dessus du sol lointain (−0,06)
  const v = (x: number, y: number, hex: number, k: number, a = 1) => { c.setHex(hex).multiplyScalar(k); pos.push(x, H + (a < 1 ? 0.04 : 0), -y); col.push(c.r, c.g, c.b, a); return pos.length / 3 - 1; };
  // grille de quadrilatères à sommets propres (bord net avec la zone voisine), teinte par sommet
  const zone = (x0: number, x1: number, y0: number, y1: number, pas: number, teinte: (x: number, y: number) => [number, number, number?]) => {
    const nx = Math.max(1, Math.round((x1 - x0) / pas)), ny = Math.max(1, Math.round((y1 - y0) / pas)), b = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny, [h, k, a] = teinte(x, y); v(x, y, h, k, a); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); } };
  const FLEURS = [0xc8282c, 0xe04a6a, 0xf2f0e6, 0x8a4fb0, 0xf0b830, 0xe86a28];
  // massif ovale : centre et deux anneaux, feuillage sombre et fleurs d'une ou deux couleurs
  const corbeille = (x: number, y: number, rx: number, ry: number) => { const f1 = FLEURS[Math.floor(r() * FLEURS.length)], f2 = r() < 0.5 ? f1 : FLEURS[Math.floor(r() * FLEURS.length)], n = 14, b = v(x, y, f2, 1, 0);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; v(x + Math.cos(a) * rx * 0.55, y + Math.sin(a) * ry * 0.55, k % 3 ? f1 : f2, 1, 0); v(x + Math.cos(a) * rx, y + Math.sin(a) * ry, 0x2f5a22, 0.9, 0.35); }
    for (let k = 0; k < n; k++) { const i0 = b + 1 + k * 2, i1 = b + 1 + ((k + 1) % n) * 2; idx.push(b, i0, i1, i0, i0 + 1, i1 + 1, i0, i1 + 1, i1); } };
  const GRAVIER = 0xc9b48a, HERBE = 0x4b6a30;   // herbe d'été un peu sèche, moins saturée qu'un vert de gazon neuf
  for (const sg of [-1, 1]) {
    const ya = 31, yb = 168, Y = (y: number) => sg * y;
    // derrière la grille : bordure de fleurs (1,2 m), pelouse où se dressent les deux rangs d'arbres, allée de gravier de 7 m
    zone(-108.4, -107.2, Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 1.2, () => [r() < 0.3 ? 0x2f5a22 : FLEURS[Math.floor(r() * 3)], 1, 0]);
    for (let x = -117, k = 0; x < -108.4; x += 2.15, k++) zone(x, Math.min(x + 2.15, -108.4), Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 6, () => [HERBE, (k % 2 ? 1.05 : 0.95) * (0.82 + r() * 0.3)]);
    zone(-124, -117, Math.min(Y(ya), Y(yb)), Math.max(Y(ya), Y(yb)), 6, () => [GRAVIER, 0.92 + r() * 0.12]);
    const panneaux = [[ya, 58], [63, 106], [111, 146], [151, yb]];
    for (const [p0, p1] of [[58, 63], [106, 111], [146, 151]]) zone(-185, -124, Math.min(Y(p0), Y(p1)), Math.max(Y(p0), Y(p1)), 8, () => [GRAVIER, 0.9 + r() * 0.1]);
    for (const [p0, p1] of panneaux) {
      const y0 = Math.min(Y(p0), Y(p1)), y1 = Math.max(Y(p0), Y(p1));
      for (let x = -185, k = 0; x < -125.4; x += 2.4, k++) { const x1 = Math.min(x + 2.4, -125.4), t = k % 2 ? 1.07 : 0.93;
        zone(x, x1, y0, y1, 6, (xx, yy) => [HERBE, t * (0.82 + r() * 0.3) * (1 - 0.12 * Math.max(0, Math.sin(xx * 0.21 + yy * 0.13)))]); }
      // bordure de fleurs le long de l'allée (1,4 m), puis une corbeille ovale ou deux au milieu du panneau
      zone(-125.4, -124, y0, y1, 1.2, () => [r() < 0.3 ? 0x2f5a22 : FLEURS[Math.floor(r() * 3)], 1, 0]);
      const n = (y1 - y0) > 30 ? 2 : 1;
      for (let k = 0; k < n; k++) corbeille(-138 - r() * 10, y0 + (y1 - y0) * (k + 1) / (n + 1), 2.2 + r() * 1.2, 4 + r() * 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.detailMap = { value: detail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvJw = vec2( position.x, -position.z ) / 2.4;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vJw;\nuniform sampler2D detailMap;')
      .replace('#include <color_fragment>', `
	// grain du gravier (moyenne 0,5) ; sur un massif (alpha < 1), fleurs = grains clairs, feuillage vert sombre ailleurs
	// lu sans filtrage anisotrope (niveau de mip choisi sur le plus grand axe) : de biais, la lecture anisotrope de cette grande
	// surface coûtait 12 % de temps d'image jardin plein cadre ; le flou de l'herbe au loin ne se voit pas
	vec2 jd = max( abs( dFdx( vJw ) ), abs( dFdy( vJw ) ) ) * 512.0;
	float jg = textureLod( detailMap, vJw, log2( max( max( jd.x, jd.y ), 1.0 ) ) ).a, jf = 1.0 - vColor.a;
	vec3 jc = mix( vColor.rgb * ( 0.35 + 1.3 * jg ), mix( vec3( 0.035, 0.09, 0.025 ), vColor.rgb, smoothstep( 0.5, 0.56, jg ) ), jf );
	diffuseColor.rgb *= jc;`);
  };
  m.customProgramCacheKey = () => 't46-jardins';
  const mesh = new THREE.Mesh(g, m); mesh.name = 't46-jardins'; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = -1;   // dessiné avant le sol lointain qu'il recouvre : celui-ci échoue alors au test de profondeur (pas de double remplissage)
  return mesh;
}
