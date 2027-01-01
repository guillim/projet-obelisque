// T325 (B603) — scooters et motos garés (`shared/deux-roues.ts`) : deux maillages fusionnés pour toute la place, un proche et un
// lointain, sur le matériau commun du métal (`vcMetal`, celui des réverbères, du camion à crêpes et des engins : peinture brillante,
// chrome et glace teintée par sommet) : aucun programme, texture ni matériau de plus, 1 à 2 appels de dessin.
// Chaque deux-roues occupe une plage de sommets dans les deux maillages, écrite en coordonnées du monde ; l'index de chaque
// maillage ne liste que les triangles des deux-roues de son niveau (proche en deçà de DR_PRES du joueur, lointain au-delà de
// DR_SORT, le même entre les deux), donc rien de plié ni de dessiné pour rien. Rien n'est écrit tant que rien ne change : un
// changement de niveau réécrit l'index, une chute réécrit la plage du deux-roues touché pendant DR_CHUTE_MS.
// Seconde passe (B671) : le niveau proche est fait de peaux tendues sur des couples (tablier, coque, selle, réservoir), de pièces
// tournées (roues, phare, rétroviseurs) et de garde-boue en arc, à sommets partagés : deux fois plus de triangles qu'en boîtes
// pour moitié moins de sommets. Modèles originaux, sans marque.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEUX_ROUES, DR_COFFRE, DR_MOTO, DR_SCOOTER } from '@shared/deux-roues';
import { groundAt, PK, type Prop } from '@shared/world';
import { mparts, vcMetal, type MP } from '../ornements';
import { angleRue, DIRECTIONS } from '../guidon';
import { G_MOTO, G_SCOOTER } from '@shared/montures';
import { CHROME, PEINT, tige, tour, VERRE } from './camion-caisse';
import { box } from './outils';
import type { Decor } from './contexte';

/** Niveau proche : entre à DR_PRES m du joueur, ressort à DR_SORT (hystérésis de 3 m). */
export const DR_PRES = 16, DR_SORT = 19;
export const drProche = (deja: boolean, dist: number): boolean => dist < (deja ? DR_SORT : DR_PRES);
/** Chute : durée (ms), angle couché (rad, sur le guidon et le flanc), montée de l'axe au plus (m) et glissement (m). */
export const DR_CHUTE_MS = 420, DR_COUCHE = 1.42, DR_MONTE = 0.21, DR_GLISSE = 0.35;
/** Inclinaison au repos (rad, vers la gauche du modèle) : béquille latérale de la moto et d'un scooter sur trois, sinon centrale. */
export const drPenche = (i: number): number => DEUX_ROUES[i].modele === DR_MOTO ? -0.17 : i % 3 === 1 ? -0.11 : 0;

// La carrosserie est bâtie dans cette couleur repère, remplacée par la teinte de chaque deux-roues à l'écriture.
const TEINTE = 0xff00ff;
const NOIR = 0x17181a, PNEU = 0x1b1b1d, ALU = 0x9a9ea2, FONTE = 0x3b3d40, SELLE = 0x1e1d1c, PHARE = 0xdfe1e2, FEU = 0x8a1512, PLAQUE = 0xd6d4cb, POT = 0x8a8d90, BULLE = 0x56626c, JANTE = 0xb3b6b9, FLANC = 0x6c6f72;
// Classes de matière de `vcMetal` (alpha du sommet) : gomme et skaï mats, plastique satiné, métal brossé ; PEINT, CHROME, VERRE du camion.
const MAT = 0, SATIN = 0.18, ALLIAGE = 0.38, BROSSE = 0.72;
const PI = Math.PI, pw = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
/** Peau tendue sur des couples [x, y, r, rz, cap?] : section superelliptique (exposant `e` : 1 ellipse, moins : plus carrée) de centre
 *  (x, y), de demi-largeur `rz` en travers et de rayon `r` le long de la direction `cap` du plan médian (défaut `ang`), sur l'arc
 *  a0..a1 compté depuis cette direction. Tour complet : sommets partagés à la couture et bouts fermés. Normales lissées. */
export function peau(c: number[][], seg: number, ang = PI / 2, e = 1, a0 = -PI, a1 = PI): THREE.BufferGeometry {
  const ferme = a1 - a0 > 6.28, m = ferme ? seg : seg + 1, p: number[] = [], idx: number[] = [];
  for (const [x, y, r, rz, cap = ang] of c) for (let j = 0; j < m; j++) { const t = a0 + (a1 - a0) * j / seg, u = pw(Math.cos(t), e) * r; p.push(x + Math.cos(cap) * u, y + Math.sin(cap) * u, pw(Math.sin(t), e) * rz); }
  for (let i = 0; i + 1 < c.length; i++) for (let j = 0; j < seg; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  if (ferme) for (const i of [0, c.length - 1]) { const k = p.length / 3; p.push(c[i][0], c[i][1], 0); for (let j = 0; j < seg; j++) { const a = i * m + j, b = i * m + (j + 1) % m; if (i) idx.push(k, a, b); else idx.push(k, b, a); } }
  // sens des faces : vers l'extérieur du premier couple, quel que soit l'ordre dans lequel les couples sont donnés
  const j = seg >> 1, A = j * 3, B = (j + 1) * 3, D = (m + j) * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[D] - p[A], vy = p[D + 1] - p[A + 1], vz = p[D + 2] - p[A + 2];
  const sens = (uy * vz - uz * vy) * (p[A] - c[0][0]) + (uz * vx - ux * vz) * (p[A + 1] - c[0][1]) + (ux * vy - uy * vx) * p[A + 2];
  if (sens < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Tube de (x0, y0, z0) à (x1, y1, z1) ; pièce tournée d'axe x (profil [rayon, x, couleur, matière], vers l'avant si s > 0) ;
// boîte basculée de `a` autour de l'axe transversal (a > 0 : le haut part vers l'arrière).
const tube = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, seg = 4) => tige([x0, -z0, y0], [x1, -z1, y1], r, seg);
const tourX = (prof: [number, number, number, number][], seg: number, s: number, x: number, y: number, z = 0) => tour(prof, seg).rotateZ(-s * PI / 2).translate(x, y, z);
const incl = (w: number, h: number, d: number, a: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(a).translate(x, y, z);
const paire = (f: (z: number) => THREE.BufferGeometry, z: number, c: number, m: number): MP[] => [[f(z), c, m], [f(-z), c, m]];
// Roue vue des deux côtés : pneu mince aux épaules rondes, jante creusée, moyeu clair.
const roue = (x: number, r: number, l: number, seg: number, jante: number, rj: number): MP => {
  const w = l / 2, cote: [number, number, number, number][] = [[0, w * 0.9, FONTE, SATIN], [r * rj * 0.9, w * 0.25, jante, ALLIAGE], [r * rj, w * 0.9, PNEU, MAT], [r * 0.95, w * 0.78, PNEU, MAT]];
  return [tour([...cote.map((q): [number, number, number, number] => [q[0], -q[1], q[2], q[3]]), ...cote.reverse()], seg).rotateX(PI / 2).translate(x, r, 0), -1, 0];
};
// Roue lointaine : cylindre à six pans, ses flancs à la teinte moyenne de la jante et du pneu du niveau proche (pas de saut de ton à la bascule).
const roueLoin = (x: number, r: number, l: number): MP => { const g = new THREE.CylinderGeometry(r * 0.97, r * 0.97, l, 6), n = g.attributes.position.count, c = new Float32Array(n * 4), f = new THREE.Color(FLANC), p = new THREE.Color(PNEU);
  for (let i = 0; i < n; i++) c.set(i < 14 ? [p.r, p.g, p.b, MAT] : [f.r, f.g, f.b, SATIN], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return [g.rotateX(PI / 2).translate(x, r, 0), -1, 0]; };
// Garde-boue : demi-coque en arc autour de la roue de centre (cx, cy), du cap f0 au cap f1 (rad, 0 vers l'avant, π/2 en haut).
const garde = (cx: number, cy: number, R: number, h: number, w: number, f0: number, f1: number, n: number) =>
  peau(Array.from({ length: n + 1 }, (_, k) => { const f = f0 + (f1 - f0) * k / n; return [cx + R * Math.cos(f), cy + R * Math.sin(f), h, w, f]; }), 4, 0, 1, -PI / 2, PI / 2);
// Rétroviseur : tige coudée vers l'extérieur, coquille ovale, glace vers l'arrière.
const retro = (x: number, y: number, z: number): MP[] => { const s = Math.sign(z);
  return [[tube(x, y, z, x - 0.03, y + 0.17, z + s * 0.06, 0.007, 3), NOIR, SATIN],
    [tourX([[0, -0.022, NOIR, SATIN], [0.05, -0.01, NOIR, SATIN], [0.06, 0.004, NOIR, SATIN], [0.05, 0.007, PHARE, VERRE], [0, 0.007, PHARE, VERRE]], 6, -1, 0, 0).scale(1, 0.68, 1).translate(x - 0.03, y + 0.2, z + s * 0.085), -1, 0]]; };
// Phare rond : cuvelage, cerclage chromé, glace bombée.
const phare = (x: number, y: number, r: number, fond: number, m: number, seg: number): MP => [tourX([[0, -r * 1.2, fond, m], [r * 0.95, -r * 0.4, fond, m], [r, 0.004, ALU, CHROME], [r * 0.84, 0.012, PHARE, PEINT], [0, r * 0.22, PHARE, PEINT]], seg, 1, x, y), -1, 0];
const envers = (g: THREE.BufferGeometry) => { const h = g.clone(), i = h.index!.array, n = h.attributes.normal.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } for (let k = 0; k < n.length; k++) n[k] = -n[k]; return h; };

/** T1315 : [ce qui tourne avec le guidon, le reste]. */
type Modele = [MP[], MP[]];
function scooter(coffre: boolean, loin: boolean): Modele {
  if (loin) return [[roueLoin(0.66, 0.24, 0.1), [incl(0.14, 0.12, 0.42, 0.23, 0.33, 1.03), TEINTE, PEINT],
    ...(coffre ? [[incl(0.02, 0.27, 0.32, 0.3, 0.4, 1.2), BULLE, VERRE] as MP] : [])], [roueLoin(-0.62, 0.24, 0.11),
    [box(0.6, 0.05, 0.28, 0.18, 0.3, 0), TEINTE, PEINT], [incl(0.08, 0.64, 0.3, 0.23, 0.45, 0.63), TEINTE, PEINT], [box(0.76, 0.3, 0.26, -0.5, 0.55, 0), TEINTE, PEINT],
    [box(0.74, 0.07, 0.26, -0.46, 0.76, 0), SELLE, MAT],
    ...(coffre ? [[box(0.34, 0.27, 0.34, -0.9, 0.98, 0), NOIR, SATIN] as MP] : [])]];
  const bulle = peau([[0.44, 1.07, 0.065, 0.2], [0.365, 1.33, 0.055, 0.15]], 5, 0.28, 1, -1.25, 1.25);
  return [[roue(0.66, 0.24, 0.1, 14, JANTE, 0.68),
    // garde-boue (court derrière : braqué, il ne mord pas le tablier) et fourche avant
    [garde(0.66, 0.24, 0.235, 0.085, 0.085, 2.3, 0.3, 4), TEINTE, PEINT], ...paire(z => tube(0.66, 0.24, z, 0.5, 0.6, z, 0.016, 5), 0.07, ALU, BROSSE),
    // tête de guidon, phare rond, poignées, rétroviseurs, bulle
    [new THREE.SphereGeometry(1, 8, 4).scale(0.11, 0.075, 0.27).translate(0.33, 1.03, 0), TEINTE, PEINT], phare(0.425, 1.02, 0.07, TEINTE, PEINT, 12),
    ...paire(z => tube(0.31, 1.04, z, 0.31, 1.04, z + Math.sign(z) * 0.11, 0.019, 4), 0.24, NOIR, MAT), ...retro(0.33, 1.07, 0.2), ...retro(0.33, 1.07, -0.2),
    ...(coffre ? [[bulle, BULLE, VERRE] as MP, [envers(bulle), BULLE, VERRE] as MP] : [])], [roue(-0.62, 0.24, 0.11, 12, JANTE, 0.68),
    // tablier galbé, plancher et son tapis
    [peau([[0.36, 0.97, 0.045, 0.13], [0.39, 0.85, 0.06, 0.2], [0.43, 0.66, 0.068, 0.22], [0.48, 0.46, 0.062, 0.21], [0.52, 0.3, 0.05, 0.17]], 10, 0.23, 0.8), TEINTE, PEINT],
    [peau([[-0.14, 0.3, 0.034, 0.16], [0.52, 0.3, 0.034, 0.17]], 8, PI / 2, 0.45), TEINTE, PEINT], [box(0.4, 0.012, 0.22, 0.16, 0.336, 0), NOIR, MAT],
    // coque arrière fuselée, feu, selle
    [peau([[-0.08, 0.5, 0.19, 0.12], [-0.24, 0.52, 0.22, 0.17], [-0.5, 0.55, 0.19, 0.18], [-0.76, 0.6, 0.13, 0.15], [-0.91, 0.64, 0.07, 0.09]], 10, PI / 2, 0.78), TEINTE, PEINT],
    [new THREE.SphereGeometry(1, 6, 3).scale(0.03, 0.04, 0.075).translate(-0.925, 0.64, 0), FEU, PEINT],
    [peau([[-0.06, 0.725, 0.03, 0.1], [-0.2, 0.75, 0.045, 0.15], [-0.5, 0.755, 0.05, 0.16], [-0.72, 0.785, 0.05, 0.14], [-0.87, 0.78, 0.03, 0.09]], 8, PI / 2, 0.8), SELLE, MAT],
    // carter de transmission, échappement, garde-boue arrière, plaque vierge, béquille
    [box(0.44, 0.16, 0.09, -0.42, 0.28, -0.11), FONTE, SATIN], [peau([[-0.26, 0.29, 0.03, 0.03], [-0.38, 0.3, 0.055, 0.055], [-0.78, 0.33, 0.06, 0.06], [-0.85, 0.335, 0.035, 0.035]], 6).translate(0, 0, 0.15), POT, BROSSE],
    [garde(-0.62, 0.24, 0.25, 0.04, 0.07, 3.3, 2.2, 2), NOIR, SATIN], [incl(0.012, 0.1, 0.15, -0.3, -0.93, 0.43), PLAQUE, SATIN], [box(0.03, 0.2, 0.2, -0.25, 0.1, 0), FONTE, SATIN],
    ...(coffre ? [[peau([[-0.72, 0.98, 0.1, 0.14], [-0.8, 0.98, 0.15, 0.19], [-1.0, 0.98, 0.15, 0.19], [-1.08, 0.98, 0.1, 0.14]], 6, PI / 2, 0.6), NOIR, SATIN] as MP] : [])]];
}

function moto(loin: boolean): Modele {
  if (loin) return [[roueLoin(0.72, 0.3, 0.1), [incl(0.045, 0.72, 0.22, 0.36, 0.6, 0.63), ALU, BROSSE], [box(0.1, 0.1, 0.72, 0.42, 1.02, 0), NOIR, SATIN]], [roueLoin(-0.7, 0.31, 0.14),
    [box(0.5, 0.26, 0.3, 0.12, 0.85, 0), TEINTE, PEINT], [box(0.78, 0.09, 0.24, -0.48, 0.83, 0), SELLE, MAT],
    [box(0.5, 0.4, 0.3, 0.02, 0.47, 0), FONTE, SATIN]]];
  return [[roue(0.72, 0.3, 0.1, 18, JANTE, 0.74),
    // fourche, garde-boue avant, phare rond, compteur, guidon, poignées, rétroviseurs
    ...paire(z => tube(0.72, 0.3, z, 0.47, 0.98, z, 0.02, 5), 0.09, ALU, CHROME), [garde(0.72, 0.3, 0.3, 0.07, 0.08, 2.5, 0.7, 4), TEINTE, PEINT],
    phare(0.56, 0.9, 0.085, NOIR, SATIN, 12), [tube(0.43, 0.97, 0, 0.46, 1.03, 0, 0.045, 6), NOIR, SATIN],
    [tube(0.4, 1.05, -0.3, 0.4, 1.05, 0.3, 0.014, 5), ALU, CHROME], ...paire(z => tube(0.4, 1.05, z, 0.4, 1.05, z + Math.sign(z) * 0.11, 0.019, 4), 0.26, NOIR, MAT),
    ...retro(0.4, 1.05, 0.22), ...retro(0.4, 1.05, -0.22)], [roue(-0.7, 0.31, 0.14, 14, JANTE, 0.74),
    // réservoir en goutte, selle, coque arrière relevée, feu
    [peau([[0.37, 0.85, 0.09, 0.09], [0.27, 0.875, 0.14, 0.17], [0.08, 0.865, 0.14, 0.17], [-0.08, 0.835, 0.1, 0.12], [-0.17, 0.815, 0.06, 0.08]], 10, PI / 2, 0.85), TEINTE, PEINT],
    [peau([[-0.12, 0.8, 0.04, 0.09], [-0.3, 0.815, 0.045, 0.14], [-0.55, 0.835, 0.04, 0.13], [-0.68, 0.865, 0.03, 0.1]], 8, PI / 2, 0.8), SELLE, MAT],
    [peau([[-0.5, 0.775, 0.05, 0.11], [-0.7, 0.82, 0.05, 0.1], [-0.89, 0.875, 0.03, 0.06]], 8, PI / 2, 0.8), TEINTE, PEINT],
    [new THREE.SphereGeometry(1, 6, 3).scale(0.025, 0.03, 0.06).translate(-0.9, 0.875, 0), FEU, PEINT],
    // moteur, culasse, carters, cadre, bras oscillant
    [tour([[0, -0.16, ALU, BROSSE], [0.1, -0.155, ALU, BROSSE], [0.15, -0.11, FONTE, SATIN], [0.15, 0.11, FONTE, SATIN], [0.1, 0.155, ALU, BROSSE], [0, 0.16, ALU, BROSSE]], 8).rotateX(PI / 2).translate(0.04, 0.42, 0), -1, 0],
    [incl(0.17, 0.24, 0.24, -0.3, 0.15, 0.64), ALU, ALLIAGE], [box(0.26, 0.2, 0.22, -0.14, 0.45, 0), FONTE, SATIN],
    ...paire(z => tube(0.385, 0.9, z * 0.6, -0.2, 0.5, z, 0.018), 0.13, NOIR, SATIN), ...paire(z => tube(-0.14, 0.4, z, -0.7, 0.31, z, 0.026), 0.115, FONTE, SATIN),
    // échappement, garde-boue arrière et plaque vierge, béquille latérale
    [tube(0.2, 0.52, 0.11, 0.12, 0.25, 0.15, 0.022), POT, CHROME], [tube(0.12, 0.25, 0.15, -0.22, 0.31, 0.19, 0.022), POT, CHROME],
    [peau([[-0.2, 0.32, 0.035, 0.035], [-0.32, 0.34, 0.062, 0.062], [-0.82, 0.44, 0.068, 0.068], [-0.89, 0.455, 0.04, 0.04]], 6).translate(0, 0, 0.2), POT, BROSSE],
    [garde(-0.7, 0.31, 0.33, 0.04, 0.085, 2.9, 1.9, 2), NOIR, SATIN], [incl(0.012, 0.1, 0.15, -0.3, -0.99, 0.52), PLAQUE, SATIN],
    [tube(-0.05, 0.33, -0.12, -0.05, 0.03, -0.27, 0.014), FONTE, SATIN]]];
}

interface Gabarit { pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint16Array; n: number; /** T1315 : ses premiers sommets, ceux qui tournent avec le guidon. */ nAv: number; /** triangles */ t: number }
// Sommets soudés (deux fois moins qu'à plat), triangles sans surface retirés (ceux d'une pièce tournée sur son axe).
function gabarit([devant, reste]: Modele): Gabarit {
  const a = souder(devant), b = souder(reste), bout = (p: Float32Array, q: Float32Array) => { const r = new Float32Array(p.length + q.length); r.set(p); r.set(q, p.length); return r; };
  const idx = new Uint16Array(a.idx.length + b.idx.length); idx.set(a.idx); b.idx.forEach((v, k) => { idx[a.idx.length + k] = v + a.n; });
  return { pos: bout(a.pos, b.pos), nor: bout(a.nor, b.nor), col: bout(a.col, b.col), idx, n: a.n + b.n, nAv: a.n, t: a.t + b.t };
}
function souder(parts: MP[]): Omit<Gabarit, 'nAv'> {
  const g = mergeVertices(mparts(parts)), pos = g.attributes.position.array as Float32Array, i = g.index!.array, idx: number[] = [];
  const meme = (a: number, b: number) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) < 1e-6;
  for (let k = 0; k < i.length; k += 3) if (!meme(i[k], i[k + 1]) && !meme(i[k + 1], i[k + 2]) && !meme(i[k], i[k + 2])) idx.push(i[k], i[k + 1], i[k + 2]);
  g.dispose(); return { pos, nor: g.attributes.normal.array as Float32Array, col: g.attributes.color.array as Float32Array, idx: new Uint16Array(idx), n: pos.length / 3, t: idx.length / 3 };
}
/** Gabarits [proche, lointain] des trois modèles (repère du modèle : avant +x, haut +y, droite +z). */
export function gabarits(): [Gabarit, Gabarit][] {
  return [DR_SCOOTER, DR_COFFRE, DR_MOTO].map((m): [Gabarit, Gabarit] => m === DR_MOTO ? [gabarit(moto(false)), gabarit(moto(true))]
    : [gabarit(scooter(m === DR_COFFRE, false)), gabarit(scooter(m === DR_COFFRE, true))]);
}

export interface RenduDeuxRoues {
  pres: THREE.Mesh; loin: THREE.Mesh; /** T594 : ceux partis loin de leur place. */ emmenes: THREE.Mesh;
  /** À chaque image : t (s), position du joueur. Rend vrai si un tampon a été réécrit. */
  maj(t: number, px: number, py: number): boolean;
  /** Pose le deux-roues i qu'on a pris (jeu/rendu.ts) : place, cap, roulis (rad). Il ne suit plus son mobilier. */
  placer(i: number, x: number, y: number, h: number, roulis: number, haut?: number, tangage?: number): void;
  /** Niveau de chacun (vrai : proche), pour les essais. */
  proches: readonly boolean[];
}

/** Bâtit les deux maillages. `props` : la liste de `makeProps` (les deux-roues en sont les derniers) ; `sol` : hauteur du sol. */
// au-delà de DR_EMMENE (m) de sa place un deux-roues est « emmené », en deçà de DR_RENDU il est rentré
const DR_EMMENE = 8, DR_RENDU = 6;
export function batirDeuxRoues(props: readonly Prop[], sol: (x: number, y: number) => number = groundAt): RenduDeuxRoues {
  const N = DEUX_ROUES.length, base = props.length - N, G = gabarits(), teinte = new THREE.Color();
  if (base < 0 || props[base].kind !== PK.DEUX_ROUES) throw new Error('deux-roues : absents de la liste du mobilier');
  const gy = DEUX_ROUES.map(d => sol(d.x, d.y));
  // Montée de l'axe d'un modèle couché sur sa droite ou sa gauche : ce qu'il faut pour que rien ne passe sous le sol (guidon, flanc,
  // échappement), bornée à DR_MONTE (la béquille latérale de la moto couchée dessus s'enfonce alors de 7 cm, sous la moto).
  const monte = G.map(([g]) => [1, -1].map(c => { const a = -c * DR_COUCHE; let m = 0; for (let j = 0; j < g.n * 3; j += 3) m = Math.max(m, g.pos[j + 2] * Math.sin(a) - g.pos[j + 1] * Math.cos(a)); return Math.min(DR_MONTE, m); }));
  const niveau = (k: 0 | 1) => {
    const v0: number[] = []; let n = 0; for (const d of DEUX_ROUES) { v0.push(n); n += G[d.modele][k].n; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), ni = DEUX_ROUES.reduce((s, d) => s + G[d.modele][k].idx.length, 0);
    DEUX_ROUES.forEach((d, i) => { const g = G[d.modele][k]; teinte.setHex(d.teinte);
      for (let j = 0; j < g.n * 4; j += 4) { const o = v0[i] * 4 + j, repere = g.col[j] === 1 && g.col[j + 1] === 0 && g.col[j + 2] === 1;
        col[o] = repere ? teinte.r : g.col[j]; col[o + 1] = repere ? teinte.g : g.col[j + 1]; col[o + 2] = repere ? teinte.b : g.col[j + 2]; col[o + 3] = g.col[j + 3]; } });
    const geo = new THREE.BufferGeometry(), index = new THREE.BufferAttribute(new Uint16Array(ni), 1);
    const aPos = new THREE.BufferAttribute(pos, 3), aNor = new THREE.BufferAttribute(nor, 3);
    geo.setAttribute('position', aPos); geo.setAttribute('normal', aNor); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(index);
    geo.boundingSphere = new THREE.Sphere();
    const mesh = new THREE.Mesh(geo, vcMetal); mesh.name = k ? 't325-loin' : 't325-pres'; mesh.matrixAutoUpdate = false; mesh.castShadow = false;
    return { v0, pos, nor, aPos, aNor, index, geo, mesh };
  };
  // place de chacun à cet instant (px, py), et ce que `placer` a écrit en dernier
  const ou = DEUX_ROUES.map(d => ({ x: d.x, y: d.y, h: d.h, r: NaN, sol: 0, t: 0 }));
  const L = [niveau(0), niveau(1)];
  // T594 : un deux-roues emmené loin de sa place est dessiné à part (les sommets du niveau proche, son propre index) : ce maillage
  // bouge avec son pilote, les zones ne l'effacent pas avec le décor fixe de la place (zones/zones.ts, `userData.mobile`)
  const hors = new THREE.BufferGeometry(), iHors = new THREE.BufferAttribute(new Uint16Array(L[0].index.count), 1), emmenes = DEUX_ROUES.map(() => false);
  for (const n of ['position', 'normal', 'color']) hors.setAttribute(n, L[0].geo.getAttribute(n));
  hors.setIndex(iHors); hors.boundingSphere = new THREE.Sphere();
  const loinDeChezLui = new THREE.Mesh(hors, vcMetal);
  loinDeChezLui.name = 't325-emmenes'; loinDeChezLui.matrixAutoUpdate = false; loinDeChezLui.castShadow = false; loinDeChezLui.userData.mobile = true;
  const proches = DEUX_ROUES.map(() => false), pose = DEUX_ROUES.map(() => -1), M = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4();
  // Écrit le deux-roues i, avancé de `a` (0 debout, 1 couché) dans sa chute, dans les deux niveaux.
  const ecrire = (i: number, a: number) => {
    const d = DEUX_ROUES[i], q = props[base + i], e = 1 - (1 - a) * (1 - a), cote = q.dx * -Math.sin(d.h) + q.dy * Math.cos(d.h) >= 0 ? 1 : -1;
    // penché sur sa béquille, il est remonté du peu dont le bord du pneu passerait sous le sol
    const p0 = drPenche(i), roulis = p0 + (-cote * DR_COUCHE - p0) * e;
    M.makeRotationY(d.h).multiply(R.makeRotationX(roulis)).setPosition(d.x + q.dx * DR_GLISSE * e, gy[i] + monte[d.modele][cote > 0 ? 0 : 1] * e + 0.07 * Math.abs(Math.sin(p0)) * (1 - e), -(d.y + q.dy * DR_GLISSE * e));
    braq[i] = 0; verser(i); pose[i] = a;
  };
  // Une plage déjà demandée ne l'est pas deux fois : le niveau qui n'est pas à l'image n'envoie rien, et sa liste grandirait sans fin.
  const demander = (a: THREE.BufferAttribute, o: number, n: number) => { a.needsUpdate = true; for (let k = 0; k < a.updateRanges.length; k++) if (a.updateRanges[k].start === o) return; a.addUpdateRange(o, n); };
  // Les sommets du deux-roues i, posés par la matrice M, dans les deux niveaux.
  function verser(i: number): void {
    const d = DEUX_ROUES[i], D = DIRECTIONS[d.modele === DR_MOTO ? G_MOTO : G_SCOOTER];
    if (braq[i]) { MA.copy(M).multiply(T.makeTranslation(D.x, 0, 0)).multiply(R.makeRotationAxis(axe.set(-Math.sin(D.pente), Math.cos(D.pente), 0), braq[i])).multiply(T.makeTranslation(-D.x, 0, 0)); } else MA.copy(M);
    for (let k = 0; k < 2; k++) { const l = L[k], g = G[d.modele][k], o0 = l.v0[i] * 3;
      for (let j = 0; j < g.n * 3; j += 3) { const m = j < g.nAv * 3 ? MA.elements : M.elements, x = g.pos[j], y = g.pos[j + 1], z = g.pos[j + 2], nx = g.nor[j], ny = g.nor[j + 1], nz = g.nor[j + 2], o = o0 + j;
        l.pos[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; l.pos[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; l.pos[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        l.nor[o] = m[0] * nx + m[4] * ny + m[8] * nz; l.nor[o + 1] = m[1] * nx + m[5] * ny + m[9] * nz; l.nor[o + 2] = m[2] * nx + m[6] * ny + m[10] * nz; }
      demander(l.aPos, o0, g.n * 3); demander(l.aNor, o0, g.n * 3); }
  }
  // l'angle du guidon écrit en dernier (0 : droit), et la matrice de ce qui tourne avec lui
  const braq = new Float32Array(N), MA = new THREE.Matrix4(), axe = new THREE.Vector3();
  const placer = (i: number, x: number, y: number, h: number, roulis: number, haut?: number, tangage = 0): void => {
    const p = ou[i], y0 = haut ?? sol(x, y), a = Math.fround(angleRue(i)); if (a === braq[i] && p.x === x && p.y === y && p.h === h && p.r === roulis && p.sol === y0 && p.t === tangage) return;
    p.x = x; p.y = y; p.h = h; p.r = roulis; p.sol = y0; p.t = tangage; braq[i] = a;
    M.makeRotationY(h).multiply(R.makeRotationZ(tangage)).multiply(T.makeRotationX(roulis)).setPosition(x, y0 + 0.07 * Math.abs(Math.sin(roulis)), -y); verser(i);
    // à plus de 8 m de sa place il change de maillage, et n'y revient qu'à moins de 6 m
    const d = DEUX_ROUES[i], e = Math.hypot(x - d.x, y - d.y) > (emmenes[i] ? DR_RENDU : DR_EMMENE);
    if (e !== emmenes[i]) { emmenes[i] = e; indexer(); return; }
    // la sphère de son maillage le suit
    const s = e ? hors.boundingSphere! : L[proches[i] ? 0 : 1].geo.boundingSphere!; s.radius = Math.max(s.radius, Math.hypot(x - s.center.x, y0 + 0.6 - s.center.y, -y - s.center.z) + 2);
  };
  // Refait les index et leurs sphères englobantes d'après `proches` et `emmenes` : les deux niveaux, puis les emmenés.
  const indexer = () => {
    for (let k = 0; k < 3; k++) { const l = L[k & 1], geo = k < 2 ? l.geo : hors, mesh = k < 2 ? l.mesh : loinDeChezLui, ix = k < 2 ? l.index : iHors, idx = ix.array as Uint16Array;
      const la = (i: number) => k < 2 ? !emmenes[i] && proches[i] === (k === 0) : emmenes[i], niveau = k < 2 ? k : 0, s = geo.boundingSphere!; let n = 0, cx = 0, cy = 0, cz = 0, nb = 0, r = 0;
      DEUX_ROUES.forEach((d, i) => { if (!la(i)) return; const c = G[d.modele][niveau].idx, v = L[niveau].v0[i]; for (let j = 0; j < c.length; j++) idx[n++] = v + c[j]; cx += ou[i].x; cy += ou[i].sol + 0.6; cz -= ou[i].y; nb++; });
      if (nb) { cx /= nb; cy /= nb; cz /= nb; ou.forEach((d, i) => { if (la(i)) r = Math.max(r, Math.hypot(d.x - cx, d.sol + 0.6 - cy, -d.y - cz)); }); }
      s.center.set(cx, cy, cz); s.radius = r + 2; geo.setDrawRange(0, n); ix.needsUpdate = true; mesh.visible = n > 0; }
  };
  for (let i = 0; i < N; i++) ecrire(i, 0);
  indexer();
  const maj = (t: number, px: number, py: number): boolean => {
    let change = false, ecrit = false;
    for (let i = 0; i < N; i++) { const d = ou[i], q = props[base + i];
      const pr = drProche(proches[i], Math.hypot(d.x - px, d.y - py)); if (pr !== proches[i]) { proches[i] = pr; change = true; }
      if (q.pris) continue;
      const a = q.down ? Math.min(1, Math.max(0, (t * 1000 - q.t0) / DR_CHUTE_MS)) : 0; if (a !== pose[i]) { ecrire(i, a); ecrit = true; } }
    if (change) indexer();
    return change || ecrit;
  };
  return { pres: L[0].mesh, loin: L[1].mesh, emmenes: loinDeChezLui, maj, placer, proches };
}

/** Pièce du décor : après `renversables`, qui laisse `d.props`. */
export function deuxRoues(d: Decor): void {
  const r = batirDeuxRoues(d.props);
  d.deuxRoue = r.placer; d.scene.add(r.loin, r.pres, r.emmenes); d.maj.push((t, px, py) => { r.maj(t, px, py); });
}
