// Les tribunes du cynodrome (docs/domaines/jeu/levriers.md) : la grande, en face, et deux petites, avant et après l'arrivée. Le public
// (corps de la foule du concert) et ses drapeaux tiennent en un maillage par ligne droite, les gradins en un seul ; les gens lèvent les bras, sautent et
// font la ola sur la carte graphique : par image, quatre nombres changent. Banderoles et tifo : une seule toile. Fumigènes et flammes : un
// seul maillage d'instances, dont la place ne dépend que de l'heure. Monté avec l'esplanade (`monterCynodrome`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LICE_DEHORS, surPiste, TOUR, TRIBUNES } from '@shared/levriers';
import { SLAB_H } from '@shared/world';
import { FOULE, geometriesFoule } from '../personnages/foule';
import { PEND, poser, Tas, type Geste, type V } from './gp-public';
import { CASAQUES } from './levrier';
import { HERBE, repere, surLaPiste } from './levriers';
import { box, colored, cyl, rng, vcFlat, type Part } from './outils';

const ROUGE = 0xb5232c, CREME = 0xf3ead6, NOIR = 0x1b1c20, ACIER = 0x8d949c, VERT = 0x1d4a34;
/** Une marche : sa profondeur, sa hauteur ; le premier rang au-dessus de l'herbe (m). */
const PAS = 0.8, MONTE = 0.5, BAS = 0.95;
const lat0 = LICE_DEHORS + 0.75, sol = (rang: number): number => HERBE + BAS + rang * MONTE, latRang = (rang: number): number => lat0 + 0.3 + (rang + 0.5) * PAS;

/** Ce que lit la carte graphique : l'heure, l'énervement (0 à 1), où en est la ola (m) et sa force. */
const U = { uT: { value: 0 }, uFeu: { value: 0 }, uOla: { value: new THREE.Vector2(-99, 0) }, uLong: { value: new THREE.Vector3() }, uVers: { value: new THREE.Vector3() } };

// ------------------------------------------------------------------ public
const LEVES: readonly Geste[] = [
  [[[0.15, 0.8, 0.5], [0.1, 0.95, 0.2]], [[0.15, 0.8, 0.5], [0.1, 0.95, 0.2]]], [[[0.2, 0.9, 0.3], [0.15, 0.97, -0.1]], [[0.2, 0.9, 0.3], [0.15, 0.97, -0.1]]],
  [[[0.2, 0.8, 0.4], [0.15, 0.97, -0.05]], [[0.5, 0.3, 0.6], [0.6, 0.75, -0.2]]], [PEND, [[0.25, 0.85, 0.35], [0.2, 0.96, 0]]],
];
const CALMES: readonly Geste[] = [[PEND, PEND], [[[0.4, -0.85, 0.25], [0.8, 0.4, -0.42]], [[0.4, -0.85, 0.25], [0.8, 0.4, -0.42]]], [PEND, [[0.65, -0.7, 0.1], [0.7, 0.7, -0.15]]]];
/** Qui est là : par tribune, rang et place ; les blocs se reconnaissent à leur couleur. Tirage fixe. */
export function gens(): { t: number; s: number; rang: number; corps: number; calme: number; leve: number; haut: number; taille: number; phase: number }[] {
  const r = rng(1373), o: ReturnType<typeof gens> = [], BLOCS = [1, 0, 6, 4, 5];
  TRIBUNES.forEach((t, q) => { for (let rang = 0; rang < t.rangs; rang++) for (let s = t.s0 + 0.5; s < t.s1 - 0.4; s += 0.64) {
    const bloc = Math.floor((s - t.s0) / 12); if ((s - t.s0) % 12 < 0.95 && s - t.s0 > 2 || r() < 0.05) continue;   // un escalier entre deux blocs, quelques places vides
    o.push({ t: q, s: s + 0.24 * (r() - 0.5), rang, corps: Math.floor(r() * FOULE.length), calme: Math.floor(r() * CALMES.length), leve: Math.floor(r() * LEVES.length), haut: r() < 0.68 ? CASAQUES[BLOCS[(bloc + q * 2) % BLOCS.length]][0] : r() < 0.5 ? CASAQUES[Math.floor(r() * 10)][0] : -1, taille: 0.93 + 0.14 * r(), phase: r() });
  } });
  return o;
}
/** Au-delà de cette distance (m) de l'œil, une tribune montre ses gens simplifiés : 48 triangles chacun au lieu de 130. */
export const LOIN = 32;
const PEAUX = [0xe8b896, 0xd09a72, 0xa06a46, 0x6e4630], CHEVEUX = [0x2a1d16, 0x4a3222, 0x15120f, 0xb08a4e], BASSES = [0x2b3550, 0x25262b, 0x4b4238, 0x3c4a66];
/** Un corps simplifié : jambes, buste, tête, deux bras ; mêmes sommets quel que soit le geste. */
function simple(t: Tas, o: { x: number; y: number; h: number }, geste: Geste, taille: number, haut: number, teinte: number, sol: number): void {
  const peau = PEAUX[teinte % 4], anneau = (c: V, rx: number, rz: number, n: number): number => { const de = t.pos.length / 3; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a); t.sommet(o, (c[0] + rx * x) * taille, sol + c[1] * taille, (c[2] + rz * z) * taille, x * 0.94, 0.34, z * 0.94); } return de; };
  const joindre = (a: number, b: number, n: number): void => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; t.idx.push(a + i, b + i, b + j, a + i, b + j, a + j); } };
  t.c.setHex(BASSES[(teinte >> 2) % 4]); joindre(anneau([0, 0, 0], 0.09, 0.15, 4), anneau([0, 0.9, 0], 0.13, 0.19, 4), 4);
  t.c.setHex(haut >= 0 ? haut : BASSES[(teinte >> 3) % 4]); const b = anneau([0, 0.86, 0], 0.13, 0.19, 4), e = anneau([0, 1.4, 0], 0.15, 0.25, 4); joindre(b, e, 4); t.idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  t.c.setHex(peau); const q = anneau([0.02, 1.58, 0], 0.11, 0.1, 5), bas = t.pos.length / 3; t.sommet(o, 0.03 * taille, sol + 1.42 * taille, 0, 0.5, -0.8, 0); t.c.setHex(CHEVEUX[(teinte >> 4) % 4]); t.sommet(o, -0.02 * taille, sol + 1.79 * taille, 0, 0, 1, 0);
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; t.idx.push(q + i, bas + 1, q + j, q + i, q + j, bas); }
  geste.forEach(([v, w], i) => {
    const s = i ? 1 : -1, l = Math.hypot(...v), m = Math.hypot(...w), k: V = [0, 1.36, s * 0.22], main: V = [v[0] / l * 0.27 + w[0] / m * 0.32, 1.36 + v[1] / l * 0.27 + w[1] / m * 0.32, s * (0.22 + v[2] / l * 0.27 + w[2] / m * 0.32)];
    t.c.setHex(haut >= 0 ? haut : peau); const a = anneau(k, 0.06, 0.06, 3); t.c.setHex(peau); joindre(a, anneau(main, 0.045, 0.045, 3), 3);
  });
}
let matPublic: THREE.MeshLambertMaterial | null = null;
/** Le public de la tribune `q`, avec le détail des corps de foule ou simplifié (`loin`). */
function* publicTribune(corps: THREE.BufferGeometry[][], q: number, loin: boolean): Generator<void, THREE.Mesh> {
  const A = new Tas(), B = new Tas(), marque: number[] = [], p = { x: 0, y: 0, h: 0 }, fait = new Map<string, ReturnType<typeof poser>>(); yield;
  const pose = (c: number, k: number, g: Geste): ReturnType<typeof poser> => { const cle = `${c}-${k}`; let q = fait.get(cle); if (!q) { q = poser(corps[c][2], c, g); fait.set(cle, q); } return q; };
  let n = 0;
  for (const g of gens()) {
    if (g.t !== q) continue;
    surPiste(g.s, latRang(g.rang) + 0.05, p); const o = { x: p.x, y: p.y, h: p.h + Math.PI / 2 + (g.phase - 0.5) * 0.5 }, h = sol(g.rang) - SLAB_H, geo = corps[g.corps][2];
    if (loin) { const c = Math.floor(g.phase * 997); simple(A, o, CALMES[g.calme], g.taille, g.haut, c, h); simple(B, o, LEVES[g.leve], g.taille, g.haut, c, h); }
    else { A.personne(o, geo, pose(g.corps, g.calme, CALMES[g.calme]), g.taille, g.haut, h); B.personne(o, geo, pose(g.corps, 9 + g.leve, LEVES[g.leve]), g.taille, g.haut, h); }
    for (let i = marque.length / 4; i < A.pos.length / 3; i++) marque.push(g.phase, g.s < 60 ? g.s + TOUR : g.s, 1, 0); if (++n % 60 === 0) yield;
  }
  // les drapeaux, portés du haut des gradins : hampe puis tissu à deux bandes, ses deux faces
  const r = rng(77 + q), c = new THREE.Color();
  const sommet = (s: number, lat: number, y: number, m: readonly number[], sens: number): void => { surPiste(s, lat, p); for (const t of [A, B]) { t.pos.push(p.x, y, -p.y); t.nor.push(-Math.sin(p.h) * sens, 0.35, -Math.cos(p.h) * sens); t.col.push(c.r, c.g, c.b); } marque.push(...m); };
  const t = TRIBUNES[q]; for (let s = t.s0 + 2.2; s < t.s1 - 2; s += 4.1) {
    const rang = Math.floor(r() * t.rangs), lat = latRang(rang) - 0.15, y0 = sol(rang) + 1.55, H = 2.1, ph = r(), [f, e] = CASAQUES[Math.floor(r() * 10)], m = (d: number, y: number): number[] => [ph, s, d, 0.01 + y];
    const quad = (v: [number, number][], sens = 1): void => { const de = A.pos.length / 3; for (const [d, y] of v) sommet(s + d, lat, y0 + y, m(Math.max(0, d), y), sens); for (const q of [A, B]) q.idx.push(de, de + 1, de + 2, de, de + 2, de + 3); };
    c.setHex(0xc9b48a); quad([[-0.03, -0.4], [0.03, -0.4], [0.03, H], [-0.03, H]]); quad([[-0.03, -0.4], [-0.03, H], [0.03, H], [0.03, -0.4]], -1);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { c.setHex(j ? f : e); const a = 0.03 + i * 0.34, b = a + 0.34, y = H - 1.2 + j * 0.6; quad([[a, y], [b, y], [b, y + 0.6], [a, y + 0.6]]); quad([[a, y], [a, y + 0.6], [b, y + 0.6], [b, y]], -1); }
  }
  yield;
  const g = A.geometrie(); g.setAttribute('aLeve', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('aGens', new THREE.Float32BufferAttribute(marque, 4));
  if (matPublic) return new THREE.Mesh(g, matPublic);
  const mat = matPublic = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.name = 'levriers-tribune';
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aLeve; attribute vec4 aGens; uniform float uT, uFeu; uniform vec2 uOla; uniform vec3 uLong, uVers;`).replace('#include <begin_vertex>', `vec3 transformed = position;
	if ( aGens.w > 0.0 ) {
		// un drapeau : la hampe balance, le tissu traîne et ondule
		float b = sin( uT * ( 2.2 + 1.6 * aGens.x ) + aGens.x * 40.0 ) * ( 0.14 + 0.3 * uFeu );
		transformed += uLong * b * max( 0.0, aGens.w ) + uVers * aGens.z * 0.28 * sin( aGens.z * 4.0 - uT * 7.0 + aGens.x * 20.0 );
		transformed.y += aGens.z * 0.16 * sin( aGens.z * 2.6 - uT * 5.0 ) - aGens.z * 0.1;
	} else {
		float d = ( aGens.y - uOla.x ) / 2.6, ola = uOla.y * exp( - d * d );
		// chacun s'énerve à son heure : les plus calmes ne lèvent les bras qu'à la fin
		float k = max( ola, smoothstep( aGens.x * 0.75, aGens.x * 0.75 + 0.25, uFeu ) * ( 0.78 + 0.22 * sin( uT * 9.0 + aGens.x * 50.0 ) ) );
		transformed = mix( position, aLeve, k );
		float saut = abs( sin( uT * ( 5.2 + 0.5 * aGens.x ) + aGens.x * 3.0 ) );
		transformed.y += 0.3 * saut * smoothstep( 0.35, 0.9, uFeu - 0.25 * aGens.x ) + 0.16 * ola;
		transformed += uLong * 0.05 * sin( uT * 2.1 + aGens.x * 30.0 );
	}`); };
  mat.customProgramCacheKey = () => 'levriers-tribune'; return new THREE.Mesh(g, mat);
}

// ------------------------------------------------------------------ gradins
function gradins(): THREE.BufferGeometry {
  const l: Part[] = [];
  for (const t of TRIBUNES) {
    const L = t.s1 - t.s0, m = (t.s0 + t.s1) / 2, fond = lat0 + 0.3 + t.rangs * PAS, haut = sol(t.rangs - 1), pose = (w: number, h: number, d: number, s: number, lat: number, y: number, c: number): void => { l.push([surLaPiste(box(w, h, d), s, lat, y), c]); };
    for (let i = 0; i < t.rangs; i++) { const h = sol(i) - HERBE; pose(L, h, PAS, m, latRang(i), HERBE + h / 2, i % 2 ? 0x8f1a22 : ROUGE); pose(L, 0.05, 0.07, m, latRang(i) - PAS / 2 + 0.03, sol(i) + 0.01, CREME); }
    for (let s = t.s0 + 12.5; s < t.s1 - 2; s += 12) for (let i = 0; i < t.rangs; i++) pose(0.8, 0.04, PAS, s, latRang(i), sol(i) + 0.02, 0xf2c53a);
    // garde-corps devant, dossier derrière, joues
    pose(L, 0.07, 0.07, m, lat0 + 0.12, sol(0) + 0.95, NOIR); for (let s = t.s0 + 0.1; s < t.s1; s += 3) pose(0.06, 1.0, 0.06, s, lat0 + 0.12, sol(0) + 0.45, NOIR);
    pose(L, 1.15, 0.08, m, fond + 0.02, haut + 0.55, VERT); pose(L, haut - HERBE, 0.06, m, fond + 0.02, (haut + HERBE) / 2, 0x24583f);
    for (const s of [t.s0 - 0.05, t.s1 + 0.05]) for (let i = 0; i < t.rangs; i++) { const h = sol(i) - HERBE + 0.9; pose(0.1, h, PAS, s, latRang(i), HERBE + h / 2, VERT); }
    // mâts et poutre, et les enceintes aux deux bouts
    for (let s = t.s0 + 0.2; s <= t.s1; s += (L - 0.4) / Math.round(L / 7.5)) { l.push([surLaPiste(cyl(0.05, 0.06, haut + 3.6, 6), s, fond + 0.16, (haut + 3.6) / 2), ACIER]); }
    pose(L, 0.1, 0.1, m, fond + 0.16, haut + 3.4, ACIER); pose(L, 0.06, 0.06, m, fond + 0.16, haut + 2.9, ACIER);
    for (let i = 0; i < L / 1.1 - 1; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.42, 0, 0, 0, -0.75, 0, 0.42, 0, 0, -0.42, 0, 0, 0.42, 0, 0, 0, -0.75, 0], 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); l.push([surLaPiste(g, t.s0 + 0.8 + i * 1.1, fond + 0.16, haut + 3.35), CASAQUES[i % 7][0]]); }
    for (const s of [t.s0 - 0.75, t.s1 + 0.75]) for (let k = 0; k < 3; k++) { pose(1.05, 0.95, 0.9, s, lat0 + 0.75, HERBE + 0.5 + k * 1, NOIR); l.push([surLaPiste(cyl(0.34, 0.34, 0.04, 14).rotateX(Math.PI / 2), s, lat0 + 0.29, HERBE + 0.5 + k), 0x3a3d45], [surLaPiste(cyl(0.13, 0.13, 0.04, 10).rotateX(Math.PI / 2), s, lat0 + 0.26, HERBE + 0.5 + k), k === 1 ? 0xf2c53a : ROUGE]); }
  }
  return colored(l);
}

// ------------------------------------------------------------------ banderoles et tifo
const W = 1024, TIFO_H = 330, LIGNE = 86, MOTS: readonly [string, string, string][] = [
  ['KOP DES CROQUETTES', '#b5232c', '#f3ead6'], ['ALLEZ COUSCOUS BOULETTE !', '#f2c53a', '#1b1c20'], ['BELLE-MAMAN, ON T’AIME', '#f3ead6', '#b5232c'], ['LA SAUCISSE EST À NOUS', '#1d4a34', '#f3ead6'], ['ICI C’EST LE CHENIL', '#1b1c20', '#f2c53a'], ['RENDEZ LES CROQUETTES !', '#1f5fd0', '#ffffff'], ['PAPY TURBO, UNE LÉGENDE', '#f3ead6', '#1d4a34'],
];
function peindre(g: CanvasRenderingContext2D): void {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // le tifo : un lévrier couronné qui tire la langue, sur des rayons, et sa devise
  const H = TIFO_H; g.fillStyle = '#b5232c'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9a63a'; for (let i = 0; i < 24; i += 2) { const a = i / 24 * 2 * Math.PI, b = (i + 1) / 24 * 2 * Math.PI; g.beginPath(); g.moveTo(W / 2, 130); g.lineTo(W / 2 + 900 * Math.cos(a), 130 + 900 * Math.sin(a)); g.lineTo(W / 2 + 900 * Math.cos(b), 130 + 900 * Math.sin(b)); g.fill(); }
  const f = (c: string, d: () => void): void => { g.fillStyle = c; g.beginPath(); d(); g.fill(); }, x = W / 2;
  f('#23242a', () => { g.moveTo(x - 70, 90); g.lineTo(x - 128, 30); g.lineTo(x - 112, 128); g.moveTo(x + 70, 90); g.lineTo(x + 128, 30); g.lineTo(x + 112, 128); });
  f('#3b3d46', () => { g.ellipse(x, 110, 84, 72, 0, 0, 7); }); f('#f3ead6', () => { g.ellipse(x, 168, 46, 74, 0, 0, 7); }); f('#1b1c20', () => { g.ellipse(x, 212, 26, 18, 0, 0, 7); });
  f('#e0455a', () => { g.ellipse(x + 20, 250, 17, 32, -0.25, 0, 7); });
  for (const c of [-1, 1]) { f('#fff', () => { g.ellipse(x + c * 38, 104, 20, 17, 0, 0, 7); }); f('#1b1c20', () => { g.ellipse(x + c * 34, 107, 9, 11, 0, 0, 7); }); g.strokeStyle = '#1b1c20'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + c * 64, 72); g.lineTo(x + c * 16, 90); g.stroke(); }
  f('#ffcf4a', () => { g.moveTo(x - 58, 52); g.lineTo(x - 66, 2); g.lineTo(x - 30, 26); g.lineTo(x, -4); g.lineTo(x + 30, 26); g.lineTo(x + 66, 2); g.lineTo(x + 58, 52); });
  g.font = 'bold 74px Georgia,"Times New Roman",serif'; g.lineWidth = 12; g.strokeStyle = '#1b1c20'; g.fillStyle = '#fff'; g.lineJoin = 'round';
  for (const [t, xx, y] of [['QUE LE', 205, 92], ['MEILLEUR', 205, 176], ['MUSEAU', 820, 92], ['GAGNE !', 820, 176]] as const) { g.strokeText(t, xx, y, 370); g.fillText(t, xx, y, 370); }
  g.font = 'bold 40px Georgia,"Times New Roman",serif'; g.fillStyle = '#1b1c20'; g.fillRect(0, H - 46, W, 46); g.fillStyle = '#ffcf4a'; g.fillText('TRIBUNE DES CROQUETTES ★ INVALIDES', x, H - 22, W - 60);
  MOTS.forEach(([t, fond, encre], i) => { const y = H + 4 + i * LIGNE; g.fillStyle = fond; g.fillRect(0, y, W, LIGNE); g.fillStyle = encre; g.font = 'bold 66px "Arial Black","Helvetica Neue",Arial,sans-serif'; g.fillText(t, x, y + LIGNE / 2 + 4, W - 50); });
}
/** Un tissu en bandes de `n` morceaux, face à la piste, de (s0, lat, bas) à (s1, lat + recule, haut) : il ondule de `aOnde` m. */
function tissu(s0: number, s1: number, l0: number, l1: number, y0: number, y1: number, v0: number, v1: number, onde: number, n = 20, m = 1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], o: number[] = [], ix: number[] = [], p = { x: 0, y: 0, h: 0 };
  // vu de la piste, le dehors devant soi, la course va de droite à gauche : l'écriture court donc à l'envers de `s`
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n, b = j / m; surPiste(s1 + (s0 - s1) * a, l0 + (l1 - l0) * b, p); pos.push(p.x, y0 + (y1 - y0) * b, -p.y); uv.push(a, 1 - (v0 + (v1 - v0) * (1 - b)) / W); o.push(onde * Math.min(1, 4 * Math.min(a, 1 - a) + 0.15), b); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aOnde', new THREE.Float32BufferAttribute(o, 2)); g.setIndex(ix); return g;
}
const DEPLI = { value: 1 };
let toile: THREE.MeshBasicMaterial | null = null, toileTifo: THREE.MeshBasicMaterial | null = null;
function toiles(): void {
  if (toile) return; const cv = document.createElement('canvas'); cv.width = cv.height = W; peindre(cv.getContext('2d')!); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const faire = (nom: string, depli: { value: number }): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: 0xe4e4e4 }); m.name = nom;
    m.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uDepli = depli; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOnde; uniform float uT, uDepli;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += aOnde.x * sin( uv.x * 26.0 - uT * 4.0 + aOnde.y * 5.0 ) + step( uDepli, aOnde.y ) * - 60.0;'); };
    m.customProgramCacheKey = () => 'levriers-toile'; return m; };
  toile = faire('levriers-banderoles', { value: 2 }); toileTifo = faire('levriers-tifo', DEPLI);
}

// ------------------------------------------------------------------ fumigènes et flammes
const FUMEE = 96, FLAMMES = 72, FOYERS = 6, JETS = 6;
const TEINTES = [0xe23b32, 0xf0a020, 0x2f9e57, 0xe23b32, 0x3a78e0, 0xf0a020], foyers = new Float32Array(FOYERS * 3), jets = new Float32Array(JETS * 3);
const M4 = new THREE.Matrix4(), part = (i: number, k: number): number => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Une bouffée : un carré tourné vers l'œil, au flou bosselé ; la troisième échelle de sa matrice porte son opacité. */
function bouffees(): THREE.MeshBasicMaterial {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!;
  for (let i = 0; i < 26; i++) { const a = part(i, 7) * 6.283, d = 17 * Math.sqrt(part(i, 8)), x = 32 + d * Math.cos(a), y = 32 + d * Math.sin(a), r = 9 + 6 * part(i, 9), q = g.createRadialGradient(x, y, 0, x, y, r), v = Math.round(200 + 55 * part(i, 10)); q.addColorStop(0, `rgba(${v},${v},${v},0.5)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); m.name = 'levriers-fumee';
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOpa;').replace('#include <project_vertex>', `vOpa = length( instanceMatrix[ 2 ].xyz );
	vec4 mvPosition = modelViewMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ); mvPosition.xy += position.xy * vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ) ); gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOpa;').replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.a *= vOpa;');
  };
  m.customProgramCacheKey = () => 'levriers-fumee'; return m;
}
/** Le public d'une tribune, détaillé et simplifié, et le segment qui la porte (repère du rendu). */
interface Public { pres: THREE.Mesh; loin: THREE.Mesh; ax: number; az: number; bx: number; bz: number }
export interface Tribune { publics: Public[]; tifo: THREE.Mesh; fumee: THREE.InstancedMesh }
export function* monterTribune(pose: <T extends THREE.Mesh>(o: T, nom: string, mobile?: boolean) => T): Generator<void, Tribune> {
  const g = pose(new THREE.Mesh(gradins().applyMatrix4(repere()), vcFlat), 'gradins'); g.receiveShadow = true; yield;
  const corps = geometriesFoule(); yield;
  const publics: Public[] = [];
  for (let q = 0; q < TRIBUNES.length; q++) {
    const m = [false, true].map(() => null as THREE.Mesh | null); for (const loin of [false, true]) { const o = m[+loin] = pose(yield* publicTribune(corps, q, loin), `public-${q}${loin ? '-loin' : ''}`, true); o.geometry.computeBoundingSphere(); o.geometry.boundingSphere!.radius += 1; yield; }
    const a = { x: 0, y: 0, h: 0 }, b = { x: 0, y: 0, h: 0 }, l = lat0 + 2; surPiste(TRIBUNES[q].s0, l, a); surPiste(TRIBUNES[q].s1, l, b); publics.push({ pres: m[0]!, loin: m[1]!, ax: a.x, az: -a.y, bx: b.x, bz: -b.y });
  }
  { const a = { x: 0, y: 0, h: 0 }, b = { x: 0, y: 0, h: 0 }, c = { x: 0, y: 0, h: 0 }; surPiste(110, 0, a); surPiste(111, 0, b); surPiste(110, 1, c); U.uLong.value.set(b.x - a.x, 0, a.y - b.y); U.uVers.value.set(c.x - a.x, 0, a.y - c.y); }
  toiles(); const B: THREE.BufferGeometry[] = []; let k = 0, p = { x: 0, y: 0, h: 0 };
  for (const t of TRIBUNES) { const n = Math.round((t.s1 - t.s0) / 13), l = (t.s1 - t.s0) / n; for (let i = 0; i < n; i++) { const q = k++ % MOTS.length, v = TIFO_H + 4 + q * LIGNE; B.push(tissu(t.s0 + i * l + 0.25, t.s0 + (i + 1) * l - 0.25, lat0 + 0.06, lat0 + 0.06, HERBE + 0.2, HERBE + 1.22, v, v + LIGNE, 0.035)); } }
  // et une au dos de la petite, pour qui arrive par l'allée : le même tissu, retourné
  { const t = TRIBUNES[1], f = lat0 + 0.3 + t.rangs * PAS + 0.12, m = (t.s0 + t.s1) / 2, v = TIFO_H + 4, q = tissu(m - 7, m + 7, f, f, HERBE + 1.3, HERBE + 2.4, v, v + LIGNE, 0.035), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); B.push(q); }
  pose(new THREE.Mesh(mergeGeometries(B)!, toile!), 'banderoles'); yield;
  const t = TRIBUNES[0], m = (t.s0 + t.s1) / 2 - 4, tifo = pose(new THREE.Mesh(tissu(m - 15, m + 15, lat0 + 0.1, latRang(t.rangs - 1) + 0.3, sol(0) + 1.7, sol(t.rangs - 1) + 3.2, 2, TIFO_H - 1, 0.13, 30, 10), toileTifo!), 'tifo', true); tifo.geometry.boundingSphere = null; tifo.frustumCulled = false;
  const ico = new THREE.PlaneGeometry(2, 2), mat = bouffees();
  const fumee = pose(new THREE.InstancedMesh(ico, mat, FUMEE + FLAMMES), 'fumigenes', true); fumee.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fumee.frustumCulled = false; fumee.renderOrder = 3; const c = new THREE.Color();
  for (let i = 0; i < FUMEE; i++) fumee.setColorAt(i, c.setHex(TEINTES[i % FOYERS]).multiplyScalar(0.8 + 0.45 * part(i, 4))); for (let i = 0; i < FLAMMES; i++) fumee.setColorAt(FUMEE + i, c.setHex([0xff3800, 0xff7400, 0xffb818][i % 3]));
  for (let i = 0; i < FOYERS; i++) { const q = i < 4 ? TRIBUNES[0] : TRIBUNES[1], a = i < 4 ? (i + 0.5) / 4 : (i - 3.6) / 2, rang = (i * 2 + 1) % q.rangs; surPiste(q.s0 + a * (q.s1 - q.s0), latRang(rang), p); foyers.set([p.x, sol(rang) + 2, -p.y], i * 3); }
  for (let i = 0; i < JETS; i++) { surPiste(t.s0 + 2 + i * (t.s1 - t.s0 - 4) / (JETS - 1), lat0 - 0.25, p); jets.set([p.x, HERBE + 0.3, -p.y], i * 3); }
  return { publics, tifo, fumee };
}
/** Montre de chaque tribune le public qui convient à l'œil. */
export function choisirPublic(T: Tribune, oeil: THREE.Vector3): void {
  for (const p of T.publics) { const ux = p.bx - p.ax, uz = p.bz - p.az, k = Math.max(0, Math.min(1, ((oeil.x - p.ax) * ux + (oeil.z - p.az) * uz) / (ux * ux + uz * uz))), dx = oeil.x - p.ax - k * ux, dz = oeil.z - p.az - k * uz, loin = dx * dx + dz * dz + oeil.y * oeil.y > LOIN * LOIN; p.loin.visible = loin; p.pres.visible = !loin; }
}
/** Chaque image : `t` l'heure (s), `feu` l'énervement, `ola` sa place (m) et `force` ; `depli` du tifo (0 plié) ; `gaz` les flammes ; `fume` les fumigènes (0 à 1). */
export function animerTribune(T: Tribune, t: number, feu: number, ola: number, force: number, depli: number, gaz: number, fume: number): void {
  U.uT.value = t % 3600; U.uFeu.value = feu; U.uOla.value.set(ola, force); const on = depli > 0.02; if (T.tifo.visible !== on) T.tifo.visible = on; DEPLI.value = depli >= 1 ? 2 : depli;
  const f = T.fumee, montre = fume > 0.02 || gaz > 0.02; if (f.visible !== montre) f.visible = montre; if (!montre) return;
  for (let i = 0; i < FUMEE; i++) {
    const e = i % FOYERS * 3, v = t / 5 + part(i, 1), a = v - Math.floor(v), r = (0.4 + 3.1 * Math.sqrt(a)) * (0.75 + 0.5 * part(i, 2)), w = a * a;
    M4.makeScale(r, r * 0.85, Math.max(0.001, fume * 0.95 * Math.min(1, a * 12) * (1 - a))).setPosition(foyers[e] + 2.6 * w + 1.3 * (part(i, 3) - 0.5) * a, foyers[e + 1] + 4.6 * a, foyers[e + 2] - 1.4 * w + 1.3 * (part(i, 5) - 0.5) * a); f.setMatrixAt(i, M4);
  }
  for (let i = 0; i < FLAMMES; i++) {
    const e = i % JETS * 3, v = t / 0.55 + part(i, 1), a = v - Math.floor(v), r = gaz * 1.15 * (1 - a * a) * (0.6 + 0.8 * a) * (0.7 + 0.6 * part(i, 2));
    M4.makeScale(r, r * 1.5, Math.max(0.001, gaz * (1 - a * 0.7))).setPosition(jets[e] + 0.35 * (part(i, 3) - 0.5) * a, jets[e + 1] + 4.2 * a * (0.5 + 0.5 * gaz), jets[e + 2] + 0.35 * (part(i, 5) - 0.5) * a); f.setMatrixAt(FUMEE + i, M4);
  }
  f.instanceMatrix.needsUpdate = true;
}
