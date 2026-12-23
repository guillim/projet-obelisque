// Marquages au sol et bordures de granit (T16 D-2).
// Positions réelles : passages piétons et îlots directionnels du plan de voirie de la Ville de Paris (opendata.paris.fr,
// Licence Ouverte v2), axes des chaussées et bordures abaissées d'OpenStreetMap (ODbL) ; voir tools/map/marks.py.
// Les marquages sont peints dans la grande texture du sol (aucun draw call) ; ils ne vont que sur les chaussées
// ouvertes aux voitures (rien sur la demi-place est piétonne) et sont usés : écaillés, effacés dans les traces de roues.
// Les dallages (terre-plein, anciens fossés, refuges, trottoirs) sont surélevés : leur dessus est fusionné dans le
// maillage du sol (même matériau, même texture), leur bordure de granit est un seul maillage à couleurs de sommets.
import * as THREE from 'three';
import { OMBRE_SOL, ombreUniquePars } from './soleil';
import { BLOCKS, DIR_ISLETS, EDGE, groundAt, ISLETS, KERB_H, lanePoint, LANES, PLAZA, SLAB_H, surfaceAt, WORLD } from '@shared/world';
import { OSM_ISLAND, OSM_ROADS } from '@shared/map-data';
import { OSM_KERB_DROPS, PARIS_CROSSINGS } from '@shared/marks-data';

type P2 = [number, number];
type Poly = readonly P2[];
type G = CanvasRenderingContext2D;
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
function inPoly(poly: Poly, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c;
  }
  return c;
}

// ---------- Dallages surélevés ----------
// Trottoirs du pourtour : quatre « L » (union des bandes de shared/world.ts EDGE), ouverts sur les quatre débouchés.
const { halfW: HW, halfH: HH } = WORLD;
const PAVEMENTS: P2[][] = [
  [[-HW, EDGE.avenueHalf], [EDGE.west, EDGE.avenueHalf], [EDGE.west, EDGE.north], [-EDGE.royaleHalf, EDGE.north], [-EDGE.royaleHalf, HH], [-HW, HH]],
  [[EDGE.royaleHalf, HH], [EDGE.royaleHalf, EDGE.north], [EDGE.east, EDGE.north], [EDGE.east, EDGE.gateHalf], [HW, EDGE.gateHalf], [HW, HH]],
  [[EDGE.east, -EDGE.gateHalf], [EDGE.east, EDGE.south], [EDGE.bridgeHalf, EDGE.south], [EDGE.bridgeHalf, -HH], [HW, -HH], [HW, -EDGE.gateHalf]],
  [[-HW, -HH], [-EDGE.bridgeHalf, -HH], [-EDGE.bridgeHalf, EDGE.south], [EDGE.west, EDGE.south], [EDGE.west, -EDGE.avenueHalf], [-HW, -EDGE.avenueHalf]],
];
export const RAISED: Poly[] = [OSM_ISLAND, ...BLOCKS, ...ISLETS, ...DIR_ISLETS, ...PAVEMENTS];
const area = (p: Poly) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return a / 2; };
const ccw = (p: Poly): P2[] => (area(p) > 0 ? [...p] : [...p].reverse()) as P2[];
const onBorder = (a: P2, b: P2) => (Math.abs(a[0]) >= HW - 0.01 && Math.abs(b[0]) >= HW - 0.01 && a[0] === b[0]) || (Math.abs(a[1]) >= HH - 0.01 && Math.abs(b[1]) >= HH - 0.01 && a[1] === b[1]);

// Dessus des dallages dans le repère local du plan du sol (x, y de la simulation, z = hauteur), avec les UV de la grande
// texture : fusionné dans le maillage du sol par scene.ts.
// holes : contours à ne pas couvrir (tranchée du tunnel sud, T16 D-6), retirés du dallage qui les contient.
export function raisedTops(holes: P2[][] = []): THREE.BufferGeometry[] {
  return RAISED.map(raw => {
    const p0 = ccw(raw), hs = holes.filter(h => inPoly(raw, h[0][0], h[0][1])).map(h => [...h].reverse() as P2[]), p = [...p0, ...hs.flat()];
    const tri = THREE.ShapeUtils.triangulateShape(p0.map(([x, y]) => new THREE.Vector2(x, y)), hs.map(h => h.map(([x, y]) => new THREE.Vector2(x, y))));
    const pos = new Float32Array(p.length * 3), nrm = new Float32Array(p.length * 3), uv = new Float32Array(p.length * 2);
    p.forEach(([x, y], i) => { pos.set([x, y, SLAB_H], i * 3); nrm[i * 3 + 2] = 1; uv.set([(x + HW) / (2 * HW), (y + HH) / (2 * HH)], i * 2); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(tri.flat()); return g;
  });
}

// Bordures (T81) : deux bandes par côté de contour (face verticale de 12 cm, dessus de 22 cm), quatre triangles, au lieu de
// douze par bloc de pierre. Les longueurs de pierre, leur teinte, le joint, l'arête usée plus claire et la crasse du pied sont
// dessinés par le shader à partir de `aK` : [mètres le long du contour, travers (0 pied, 1 arête, 2 bord intérieur du dessus)].
// Angles en onglet pour que les bandes se rejoignent sans trou.
export function kerbGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], aK: number[] = [];
  const TOP = 0.22;
  for (const raw of RAISED) {
    const p = ccw(raw), n = p.length;
    // décalage vers l'intérieur à chaque sommet (onglet borné)
    const inward = p.map((v, i) => {
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n];
      const d1 = norm(v[0] - a[0], v[1] - a[1]), d2 = norm(b[0] - v[0], b[1] - v[1]);
      const n1: P2 = [-d1[1], d1[0]], n2: P2 = [-d2[1], d2[0]], m = norm(n1[0] + n2[0], n1[1] + n2[1]);
      const k = 1 / Math.max(0.35, m[0] * n2[0] + m[1] * n2[1]);
      return [m[0] * k, m[1] * k] as P2;
    });
    let s = 0;
    for (let i = 0; i < n; i++) {
      const A = p[i], B = p[(i + 1) % n], mA = inward[i], mB = inward[(i + 1) % n];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), s0 = s; s += L;
      if (onBorder(A, B) || L < 0.05) continue;
      const ox = (B[1] - A[1]) / L, oy = -(B[0] - A[0]) / L;   // normale de la face, vers la chaussée
      // [x, y, hauteur, normale (monde), le long, en travers]
      const v = (q: P2, m: P2, d: number, h: number, up: boolean, a: number, t: number) => { pos.push(q[0] + m[0] * d, h, -(q[1] + m[1] * d)); nrm.push(up ? 0 : ox, up ? 1 : 0, up ? 0 : -oy); aK.push(a, t); };
      const bande = (d0: number, h0: number, t0: number, d1: number, h1: number, t1: number, up: boolean) => {
        v(A, mA, d0, h0, up, s0, t0); v(B, mB, d0, h0, up, s, t0); v(B, mB, d1, h1, up, s, t1);
        v(A, mA, d0, h0, up, s0, t0); v(B, mB, d1, h1, up, s, t1); v(A, mA, d1, h1, up, s0, t1); };
      bande(0, 0, 0, 0, KERB_H, 1, false); bande(0, KERB_H, 1, TOP, KERB_H, 2, true);
    }
  }
  // Plaques de fonte (T81 étape 2) : un carré à plat par plaque, 12 mm au-dessus du sol, dans le même maillage et le même
  // matériau (aK.y ≥ 10 : repère de la plaque, en rayons, décalé de 11). Aucun draw call de plus, et le disque reste net de
  // près : peint dans la texture du sol (11 cm par texel), il faisait sept texels de large et se lisait en tache de fusain.
  for (const [x, y, r] of plaquesFonte()) for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
    pos.push(x + u * r * COLLERETTE, groundAt(x, y) + 0.012, -(y + w * r * COLLERETTE)); nrm.push(0, 1, 0); aK.push(u * COLLERETTE, 11 + w * COLLERETTE); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(aK, 2));
  return g;
}
/** Granit gris pâle des bordures (T81) : pierres de 1,2 à 1,8 m chacune sa teinte, joint sombre, arête usée plus claire, pied
 *  sali ; l'ombre cuite du sol (canal V de `sol`) y est lue par pixel et l'ombre dynamique y est reçue (étape 2), dans la teinte de l'ombre unique : la plus forte des deux compte. Un seul matériau. */
export function kerbMaterial(sol: THREE.Texture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xb9b7b0 });
  m.onBeforeCompile = sh => { sh.uniforms.solCarte = { value: sol }; sh.uniforms.solOmbre = OMBRE_SOL;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK;\nvarying vec4 vK;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vK = vec4( aK, ( position.x + ${HW.toFixed(2)} ) / ${(2 * HW).toFixed(2)}, ( ${HH.toFixed(2)} - position.z ) / ${(2 * HH).toFixed(2)} );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vK;
uniform sampler2D solCarte;
float plaqueFonte = 0.0;
float kH( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }`)
      .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>' + ombreUniquePars('Lambert'))
      .replace('#include <color_fragment>', `#include <color_fragment>
	vec2 solK = texture2D( solCarte, vK.zw ).rg;
	solReste = solCuit = 1.0 - solK.g;
	if ( vK.y > 9.0 ) {
	  // Plaque de fonte (étape 2) : disque gris moyen à bossages carrés, cadre plus clair poli par les roues, joint fin, collerette
	  // de béton du ton du sol autour (sa luminance, lue dans la carte) ; bords filtrés à la taille du pixel, motif effacé au loin
	  vec2 q = vec2( vK.x, vK.y - 11.0 ); float d = length( q ), w = max( fwidth( d ), 1e-4 );
	  vec2 c = abs( fract( q * 4.5 + 0.5 ) - 0.5 );
	  float bos = ( 1.0 - smoothstep( 0.24, 0.34, max( c.x, c.y ) ) ) * clamp( 1.3 - w * 9.0, 0.0, 1.0 ) * step( 0.2, d ) * step( d, 0.76 ) + ( 1.0 - smoothstep( 0.1, 0.14, d ) );
	  float dedans = clamp( ( 0.86 - d ) / w + 0.5, 0.0, 1.0 ), cadre = clamp( ( 1.0 - d ) / w + 0.5, 0.0, 1.0 ), joint = clamp( ( 1.06 - d ) / w + 0.5, 0.0, 1.0 ) * min( 1.0, 0.06 / w );
	  vec3 col = mix( vec3( pow( solK.r, 2.2 ) ) * vec3( 0.84, 0.79, 0.70 ), vec3( 0.07 ), joint * ( 1.0 - cadre ) );
	  col = mix( col, vec3( 0.31, 0.30, 0.29 ), cadre );
	  diffuseColor.rgb = mix( col, vec3( 0.176, 0.172, 0.166 ) * ( 1.0 + 0.55 * bos ), dedans );
	  plaqueFonte = cadre;
	} else { float f = vK.x / 1.5, i = floor( f ), ja = i + ( kH( i ) - 0.5 ) * 0.4, jb = i + 1.0 + ( kH( i + 1.0 ) - 0.5 ) * 0.4;
	  float id = f < ja ? i - 1.0 : ( f > jb ? i + 1.0 : i ), dj = min( abs( f - ja ), abs( f - jb ) ) * 1.5, px = max( fwidth( vK.x ), 1e-4 );
	  // joint de 2,4 cm, filtré à la taille du pixel : il s'efface au loin au lieu de scintiller
	  float joint = clamp( ( 0.012 - dj ) / px + 0.5, 0.0, 1.0 ) * min( 1.0, 0.03 / px );
	  float ton = 0.9 + 0.2 * kH( id + 7.3 ), arete = 1.0 - smoothstep( 0.0, 0.3, abs( vK.y - 1.0 ) ), pied = 1.0 - smoothstep( 0.0, 0.75, vK.y );
	  float grain = ( kH( floor( vK.x * 40.0 ) + floor( vK.y * 9.0 ) * 57.0 ) - 0.5 ) * 0.1 * clamp( 1.0 - px * 20.0, 0.0, 1.0 );
	  diffuseColor.rgb *= ( ton + grain + 0.12 * arete ) * mix( vec3( 1.0 ), vec3( 0.82, 0.78, 0.72 ), pied ) * ( 1.0 - 0.6 * joint ) * ( 1.0 - 0.3 * smoothstep( 1.9, 2.0, vK.y ) ); }`)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        `vec3 outgoingLight = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) * mix( solOmbre, vec3( 1.0 ), solReste ) + totalEmissiveRadiance;
	#if NUM_DIR_LIGHTS > 0
	// la fonte luit un peu face au soleil (un lobe large, sur la plaque seulement, éteint dans l'ombre)
	if ( plaqueFonte > 0.0 ) outgoingLight += directionalLights[ 0 ].color * ( plaqueFonte * solReste * 0.22 * pow( max( dot( normal, normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ) ), 0.0 ), 24.0 ) );
	#endif`); };
  m.customProgramCacheKey = () => 'bordure';
  return m;
}
function norm(x: number, y: number): P2 { const m = Math.hypot(x, y) || 1; return [x / m, y / m]; }

// ---------- Marquages peints ----------
// Passage gardé s'il est sur une chaussée ouverte aux voitures (plus de la moitié de son emprise), pas sur la demi-place.
function roadShare(p: Poly): number {
  let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9; for (const [x, y] of p) { xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y); }
  let n = 0, k = 0;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = xa + (i + 0.5) / 12 * (xb - xa), y = ya + (j + 0.5) / 12 * (yb - ya);
    if (!inPoly(p, x, y)) continue; n++; if (surfaceAt(x, y) === 'road') k++; }
  return n ? k / n : 0;
}
export const CROSSINGS: Poly[] = PARIS_CROSSINGS.filter(p => roadShare(p) > 0.5);
/** Le point est-il sur un passage piéton, ou à moins de `marge` m de l'un d'eux ? Plaques et reprises du sol les évitent (T81). */
export const surPassage = (x: number, y: number, marge = 0): boolean => CROSSINGS.some(p => inPoly(p, x, y) || (marge > 0 && [[marge, 0], [-marge, 0], [0, marge], [0, -marge], [marge * 0.7, marge * 0.7], [-marge * 0.7, marge * 0.7], [marge * 0.7, -marge * 0.7], [-marge * 0.7, -marge * 0.7]].some(([dx, dy]) => inPoly(p, x + dx, y + dy))));
let plaquesListe: [number, number, number][] | null = null;
/** Plaques de fonte (T81 étape 2) : [x, y, rayon en m], tirées une fois, sur la chaussée et la demi-place (sol à la cote 0).
 *  Aucune sur un passage piéton, à moins de 2 m d'un bord de chaussée (là où sont les potelets) ni à moins de 7 m d'une autre. Dessinées par le matériau des bordures (`kerbGeometry`). */
export function plaquesFonte(): readonly [number, number, number][] {
  if (plaquesListe) return plaquesListe;
  const r = rng(8107), out: [number, number, number][] = [], p = { x: 0, y: 0, h: 0 };
  const pose = (x: number, y: number, rad: number) => { const sf = surfaceAt(x, y);
    if ((sf === 'road' || sf === 'plaza') && Math.abs(x) < WORLD.halfW - 2 && Math.abs(y) < WORLD.halfH - 2 && groundAt(x, y) < 0.02 && [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([u, w]) => surfaceAt(x + u, y + w) === sf) && !surPassage(x, y, 1.4) && out.every(q => Math.hypot(q[0] - x, q[1] - y) > 7)) out.push([x, y, rad]); };
  // le collecteur le long de la chaussée ouest, quelques regards isolés, puis au hasard le long des files et sur la demi-place
  for (let y = -88; y < -12; y += 17) pose(-73.5, y, 0.44);
  for (const [x, y] of [[-60, 60], [-38, 118], [-66, 138], [-12, 152], [30, 156], [-90, 85], [-20, -130], [-72, -122]]) pose(x, y, 0.42);
  for (let i = 0; i < 36; i++) { const l = LANES[Math.floor(r() * LANES.length)]; lanePoint(l, r() * l.L, p); const d = (r() - 0.5) * 5; pose(p.x + Math.sin(p.h) * d, p.y - Math.cos(p.h) * d, 0.4); }
  for (let i = 0; i < 40; i++) pose((r() * 2 - 1) * (WORLD.halfW - 2), (r() * 2 - 1) * (WORLD.halfH - 2), 0.36);
  return plaquesListe = out;
}
/** Les deux bouts de chaque passage piéton, 1 m au-delà de ses bandes : là où l'on attend (gommes au sol, T81 étape 2). */
export function boutsPassages(): [number, number][] {
  const out: [number, number][] = [];
  for (const p of CROSSINGS) { const f = frame(p), vm = (f.v0 + f.v1) / 2;
    for (const u of [f.u0 - 1, f.u1 + 1]) out.push(f.at(u, vm)); }
  return out;
}
/** Demi-côté de la collerette carrée d'une plaque, en rayons de la plaque. */
const COLLERETTE = 1.42;
// Repère propre d'un passage : axe de marche u (grand côté du plus petit rectangle englobant), largeur v.
function frame(p: Poly) {
  let best = { a: 0, u0: 0, u1: 0, v0: 0, v1: 0, area: 1e18 };
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length], a = Math.atan2(y1 - y0, x1 - x0), ca = Math.cos(a), sa = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of p) { const u = x * ca + y * sa, v = -x * sa + y * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const ar = (u1 - u0) * (v1 - v0);
    if (ar < best.area - 1e-6) best = { a: u1 - u0 >= v1 - v0 ? a : a + Math.PI / 2, u0, u1, v0, v1, area: ar };
  }
  // ramène u0..v1 dans l'orientation retenue
  const ca = Math.cos(best.a), sa = Math.sin(best.a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, y] of p) { const u = x * ca + y * sa, v = -x * sa + y * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  return { ca, sa, u0, u1, v0, v1, at: (u: number, v: number): P2 => [u * ca - v * sa, u * sa + v * ca] };
}

// Points de dessin dans un petit calque (emprise du marquage), puis usure et collage dans la grande texture.
type Layer = { c: G; x0: number; y1: number; s: number; X(x: number): number; Y(y: number): number; poly(p: Poly): void };
function layer(x0: number, x1: number, y0: number, y1: number, s: number): Layer {
  const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.ceil((x1 - x0) * s)); cv.height = Math.max(2, Math.ceil((y1 - y0) * s));
  const c = cv.getContext('2d')!;
  const L: Layer = { c, x0, y1, s, X: x => (x - x0) * s, Y: y => (y1 - y) * s,
    poly(p) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(L.X(x), L.Y(y)) : c.moveTo(L.X(x), L.Y(y))); c.closePath(); } };
  return L;
}
const PLAZA_P = PLAZA as Poly;
// Tampon d'usure 512 px (≈ 57 m) : alpha à effacer, nappes douces et écailles de 1 à 2 px
let stamp: HTMLCanvasElement | null = null;
function wearStamp(s: number): HTMLCanvasElement {
  if (stamp) return stamp;
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d')!, r = rng(4242);
  for (let i = 0, n = Math.round(N * N / (s * s) / 5); i < n; i++) {
    const x = r() * N, y = r() * N, rad = (0.4 + r() * 1.6) * s, a = 0.2 + r() * 0.4;
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { const gr = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); } }
  const img = c.getImageData(0, 0, N, N), d = img.data;
  for (let i = 0, n = Math.round(N * N * 0.07); i < n; i++) { const x = (r() * N) | 0, y = (r() * N) | 0, a = 90 + r() * 165, sz = r() < 0.5 ? 1 : 2;
    for (let yy = 0; yy < sz; yy++) for (let xx = 0; xx < sz; xx++) { const k = (((y + yy) % N) * N + (x + xx) % N) * 4; d[k + 3] = Math.max(d[k + 3], a); } }
  c.putImageData(img, 0, 0);
  return (stamp = cv);
}
function finish(L: Layer, g: G, gx: (x: number) => number, gy: (y: number) => number, seed: number, wear = 1): void {
  const { c } = L, w = c.canvas.width, h = c.canvas.height, r = rng(seed), s = L.s;
  c.globalCompositeOperation = 'destination-out';
  // jamais sur les dallages ni sur la demi-place piétonne
  c.fillStyle = '#000'; for (const p of [...RAISED, PLAZA_P]) { L.poly(p); c.fill(); }
  // traces de roues : peinture effacée par le passage des pneus
  c.lineWidth = 0.5 * s; c.lineJoin = 'round'; c.strokeStyle = `rgba(0,0,0,${0.5 * wear})`;
  const xa = L.x0 - 2, xb = L.x0 + w / s + 2, ya = L.y1 - h / s - 2, yb = L.y1 + 2;
  for (const l of LANES) for (const side of [-0.8, 0.8]) {
    let on = false; c.beginPath();
    for (let i = 0; i < l.n; i++) { const x = l.x[i] - Math.sin(l.h[i]) * side, y = l.y[i] + Math.cos(l.h[i]) * side;
      if (x < xa || x > xb || y < ya || y > yb) { on = false; continue; }
      if (on) c.lineTo(L.X(x), L.Y(y)); else c.moveTo(L.X(x), L.Y(y)); on = true; }
    c.stroke(); }
  // nappes usées et écailles : un tampon d'usure tiré une fois, posé en motif avec un décalage par marquage
  const ox = r() * 512, oy = r() * 512;
  c.save(); c.globalAlpha = Math.min(1, wear); c.translate(-ox, -oy); c.fillStyle = c.createPattern(wearStamp(s), 'repeat')!;
  c.fillRect(ox, oy, w, h); c.restore();
  c.globalCompositeOperation = 'source-over';
  g.drawImage(c.canvas, gx(L.x0), gy(L.y1));
}

const WHITE = 'rgba(236,233,224,0.86)', YELLOW = 'rgba(222,178,48,0.84)';
// Pictogrammes vélo des traversées cyclables (nœuds OSM crossing:markings=pictograms)
const BIKE_PICTOS: P2[] = [[-45.3, 25.3], [-31.1, 25.2], [-17.6, 25.2], [-45.2, -22.3], [-30.6, -22.6], [-18.2, -22.5]];
// Couloirs de bus (OSM busway:right) : double ligne jaune continue côté droit, à une voie de bus du bord
const BUSWAYS = ['14882355', '517156336'];

// Peint tous les marquages dans la grande texture. bikeLanes : traversées cyclables [x0, x1, y0, y1] (scene.ts).
export function paintMarks(g: G, X: (x: number) => number, Y: (y: number) => number, s: number, bikeLanes: readonly [number, number, number, number][]): { crossings: number; pads: number } {
  let seed = 500;
  // --- Fil d'eau : crasse au pied de toutes les bordures, côté chaussée ---
  g.lineJoin = 'round'; g.lineWidth = 0.7 * s; g.strokeStyle = 'rgba(48,42,36,0.24)';
  for (const p of RAISED) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); g.stroke(); }
  // Avaloirs : grilles rectangulaires au fil d'eau, tous les 30 à 45 m le long des bordures bordant une chaussée
  const ra = rng(61);
  for (const raw of RAISED) { const p = ccw(raw); let acc = 12 + ra() * 20;
    for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (onBorder(A, B)) continue;
      const d: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], out: P2 = [d[1], -d[0]];
      for (let t = acc; t < L; t += 30 + ra() * 15) {
        const x = A[0] + d[0] * t + out[0] * 0.32, y = A[1] + d[1] * t + out[1] * 0.32;
        if (surfaceAt(x + out[0] * 0.6, y + out[1] * 0.6) !== 'road') continue;
        g.save(); g.translate(X(x), Y(y)); g.rotate(-Math.atan2(d[1], d[0]));
        g.fillStyle = 'rgba(70,68,64,0.9)'; g.fillRect(-0.42 * s, -0.27 * s, 0.84 * s, 0.54 * s);
        g.fillStyle = 'rgba(28,27,28,0.95)'; g.fillRect(-0.32 * s, -0.18 * s, 0.64 * s, 0.36 * s);
        g.restore(); acc = 0; }
      acc = Math.max(0, acc - L); } }

  // --- Passages piétons : bandes de 50 cm tous les mètres, parallèles à la circulation ---
  for (const p of CROSSINGS) {
    const f = frame(p), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const L = layer(Math.min(...xs) - 0.5, Math.max(...xs) + 0.5, Math.min(...ys) - 0.5, Math.max(...ys) + 0.5, s), c = L.c, r = rng(seed++);
    c.save(); L.poly(p); c.clip(); c.fillStyle = WHITE;
    const len = f.u1 - f.u0, nb = Math.floor((len + 0.5) / 1.0), start = f.u0 + (len - (nb * 1.0 - 0.5)) / 2;
    for (let k = 0; k < nb; k++) {
      const u = start + k * 1.0 + (r() - 0.5) * 0.05, w = 0.5 + (r() - 0.5) * 0.06;
      const q = [f.at(u, f.v0 - 0.3), f.at(u + w, f.v0 - 0.3), f.at(u + w, f.v1 + 0.3), f.at(u, f.v1 + 0.3)];
      L.poly(q); c.fill(); }
    c.restore();
    finish(L, g, X, Y, seed++, 1.1);
  }

  // --- Traversées cyclables : deux lignes de carrés de 50 cm, pictogrammes vélo ---
  for (const [x0, x1, y0, y1] of bikeLanes) {
    const L = layer(x0 - 1, x1 + 1, y0 - 1, y1 + 1, s), c = L.c; c.fillStyle = WHITE;
    for (const y of [y0 - 0.05, y1 + 0.05]) for (let x = x0 + 0.25; x < x1 - 0.5; x += 1.0) c.fillRect(L.X(x), L.Y(y + 0.25), 0.5 * s, 0.5 * s);
    for (const [px, py] of BIKE_PICTOS) if (px > x0 - 1 && px < x1 + 1 && py > y0 - 1.5 && py < y1 + 1.5) {
      c.strokeStyle = WHITE; c.lineWidth = Math.max(1, 0.12 * s);
      for (const ox of [-0.55, 0.55]) { c.beginPath(); c.arc(L.X(px + ox), L.Y(py - 0.1), 0.38 * s, 0, 7); c.stroke(); }
      c.beginPath(); c.moveTo(L.X(px - 0.55), L.Y(py - 0.1)); c.lineTo(L.X(px - 0.1), L.Y(py + 0.45)); c.lineTo(L.X(px + 0.35), L.Y(py + 0.45)); c.lineTo(L.X(px + 0.55), L.Y(py - 0.1));
      c.moveTo(L.X(px - 0.1), L.Y(py + 0.45)); c.lineTo(L.X(px), L.Y(py - 0.1)); c.lineTo(L.X(px + 0.35), L.Y(py + 0.45)); c.stroke(); }
    finish(L, g, X, Y, seed++, 1.0);
  }

  // --- Lignes de voies : tirets de 3 m (intervalle 7 m), 15 cm, entre les voies des chaussées ouvertes ---
  const inCrossing = (x: number, y: number) => CROSSINGS.some(p => inPoly(p, x, y)) || bikeLanes.some(([a, b, c, d]) => x > a - 1 && x < b + 1 && y > c - 1 && y < d + 1);
  const offsetAt = (pts: P2[], cum: number[], t: number, o: number): P2 => {
    let i = 1; while (i < pts.length - 1 && cum[i] < t) i++;
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], seg = cum[i] - cum[i - 1] || 1, u = Math.min(1, Math.max(0, (t - cum[i - 1]) / seg));
    const d = norm(bx - ax, by - ay); return [ax + (bx - ax) * u + d[1] * o, ay + (by - ay) * u - d[0] * o];   // o > 0 : à droite
  };
  const ok = (q: P2) => Math.abs(q[0]) < HW && Math.abs(q[1]) < HH && surfaceAt(q[0], q[1]) === 'road' && !inCrossing(q[0], q[1]);
  // ajoute un tronçon au chemin courant (un seul trait par ligne)
  const strokeAlong = (L: Layer, pts: P2[], cum: number[], o: number, t0: number, t1: number) => {
    for (let t = t0; ; t = Math.min(t1, t + 1)) { const q = offsetAt(pts, cum, t, o); if (t === t0) L.c.moveTo(L.X(q[0]), L.Y(q[1])); else L.c.lineTo(L.X(q[0]), L.Y(q[1])); if (t >= t1) break; } };
  for (const [id, rd] of Object.entries(OSM_ROADS)) {
    if (rd.restricted || rd.lanes < 2 || rd.lanes > 6) continue;
    const pts = rd.pts.filter(([x, y]) => Math.abs(x) < HW + 30 && Math.abs(y) < HH + 30) as P2[]; if (pts.length < 2) continue;
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1], bus = BUSWAYS.includes(id); if (len < 20) continue;
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), m = rd.lanes * 1.6 + 2;
    const L = layer(Math.max(-HW, Math.min(...xs) - m), Math.min(HW, Math.max(...xs) + m), Math.max(-HH, Math.min(...ys) - m), Math.min(HH, Math.max(...ys) + m), s);
    if (L.c.canvas.width < 4 || L.c.canvas.height < 4) continue;
    L.c.lineCap = 'butt'; L.c.lineJoin = 'round';
    // lignes entre voies (la voie de bus, à droite, est séparée par la double ligne jaune)
    L.c.strokeStyle = WHITE; L.c.lineWidth = 0.15 * s;
    for (let k = 1; k < rd.lanes; k++) { const o = (k - rd.lanes / 2) * 3.2; if (bus && k === rd.lanes - 1) continue; L.c.beginPath();
      for (let t = 9; t + 3 < len - 9; t += 10) { const a = offsetAt(pts, cum, t, o), b = offsetAt(pts, cum, t + 3, o), mid = offsetAt(pts, cum, t + 1.5, o);
        if (ok(a) && ok(b) && ok(mid)) strokeAlong(L, pts, cum, o, t, t + 3); }
      L.c.stroke(); }
    if (bus) { const o = rd.lanes * 1.6 - 3.3; L.c.strokeStyle = YELLOW; L.c.lineWidth = 0.11 * s;
      for (const oo of [o - 0.13, o + 0.13]) { L.c.beginPath(); let run = -1;
        for (let t = 6; t < len - 6; t += 1) { const good = ok(offsetAt(pts, cum, t, oo));
          if (good && run < 0) run = t; if ((!good || t + 1 >= len - 6) && run >= 0) { if (t - run >= 1) strokeAlong(L, pts, cum, oo, run, t); run = -1; } }
        L.c.stroke(); } }
    finish(L, g, X, Y, seed++, 0.9);
  }

  // --- Hachures jaunes de carrefour devant l'Hôtel de la Marine (relevé photo, oct. 2026) ---
  { const cx = 73, cy = 154.5, a = Math.atan2(15.76, 21.51), hl = 10, hw = 5, ca = Math.cos(a), sa = Math.sin(a);
    const at = (u: number, v: number): P2 => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    const L = layer(cx - 13, cx + 13, cy - 11, cy + 11, s), c = L.c; c.strokeStyle = YELLOW; c.lineWidth = 0.2 * s;
    const quad = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)];
    L.poly(quad); c.stroke(); c.save(); L.poly(quad); c.clip(); c.lineWidth = 0.15 * s;
    for (let k = -hl - hw * 2; k <= hl + hw * 2; k += 2.2) for (const sg of [-1, 1]) {
      const p0 = at(k - sg * hw * 1.2, -hw * 1.2), p1 = at(k + sg * hw * 1.2, hw * 1.2); c.beginPath(); c.moveTo(L.X(p0[0]), L.Y(p0[1])); c.lineTo(L.X(p1[0]), L.Y(p1[1])); c.stroke(); }
    c.restore(); finish(L, g, X, Y, seed++, 1.3); }

  // --- Bandes d'éveil de vigilance (podotactiles) : au bout de chaque passage sur le dallage, et aux bateaux OSM ---
  const pads: [P2, P2, number][] = [];   // centre, direction de la bordure, longueur
  const nearestEdge = (x: number, y: number): { q: P2; d: P2; inw: P2; dist: number } => {
    let best = { q: [x, y] as P2, d: [1, 0] as P2, inw: [0, 1] as P2, dist: 1e9 };
    for (const raw of RAISED) { const p = ccw(raw);
      for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.3 || onBorder(A, B)) continue;
        const d: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], t = Math.max(0, Math.min(L, (x - A[0]) * d[0] + (y - A[1]) * d[1])), q: P2 = [A[0] + d[0] * t, A[1] + d[1] * t];
        const dist = Math.hypot(x - q[0], y - q[1]); if (dist < best.dist) best = { q, d, inw: [-d[1], d[0]], dist }; } }
    return best; };
  for (const p of CROSSINGS) { const f = frame(p), vm = (f.v0 + f.v1) / 2, wid = Math.min(6, f.v1 - f.v0);
    for (const u of [f.u0, f.u1]) { const e = f.at(u, vm), k = nearestEdge(e[0], e[1]); if (k.dist > 1.5) continue;
      pads.push([[k.q[0] + k.inw[0] * 0.55, k.q[1] + k.inw[1] * 0.55], k.d, wid]); } }
  for (const [x, y, tac] of OSM_KERB_DROPS) { if (!tac || pads.some(([q]) => Math.hypot(q[0] - x, q[1] - y) < 4)) continue;
    const k = nearestEdge(x, y); if (k.dist > 2.5) continue; pads.push([[k.q[0] + k.inw[0] * 0.55, k.q[1] + k.inw[1] * 0.55], k.d, 3.6]); }
  const rp = rng(71);
  for (const [[x, y], d, len] of pads) {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-Math.atan2(d[1], d[0]));
    g.fillStyle = 'rgba(214,210,198,0.9)'; g.fillRect(-len / 2 * s, -0.3 * s, len * s, 0.6 * s);
    // plots en relief : grain clair et sombre au pas de la texture, bords encrassés
    for (let i = 0, n = Math.round(len * 0.6 * 90); i < n; i++) { g.fillStyle = rp() < 0.5 ? 'rgba(250,248,240,0.55)' : 'rgba(110,104,96,0.35)'; g.fillRect((rp() - 0.5) * len * s, (rp() - 0.5) * 0.6 * s, 1, 1); }
    g.strokeStyle = 'rgba(90,84,76,0.35)'; g.lineWidth = 0.05 * s; g.strokeRect(-len / 2 * s, -0.3 * s, len * s, 0.6 * s);
    g.restore(); }
  return { crossings: CROSSINGS.length, pads: pads.length };
}
