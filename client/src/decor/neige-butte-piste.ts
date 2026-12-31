// T1251 : ce que la neige ajoute à la Butte : le manteau de la piste (la surface même que lit le skieur, `altitudeNeige`), ses filets, ses
// bottes de paille, son portillon, la pancarte du funiculaire et les flocons ; et, l'été, les skis contre le mur. Matériaux de la
// place, sous une forme de dessin déjà compilée (`vcSmooth` n'y est dessiné qu'en copies : le manteau est une copie unique).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { altitudeNeige, bosse, CHAMPS, PISTE, PROFIL, REPERE, versJeu } from '@shared/bosses';
import { MANTEAU, SKIS_CACHES } from '@shared/neige-butte';
import { groundAt } from '@shared/world';
import { materiau, variante } from '../zones/zones';
import { ball, box, canvasTex, colored, rng, vcFlat, vcSmooth, type Part } from './outils';

const P = { x: 0, y: 0 }, CAP = REPERE.cap * Math.PI / 180;
const sol = (u: number, v: number): number => { versJeu(u, v, P); return groundAt(P.x, P.y); };
/** Du repère du lieu (u, altitude, −v) au monde du rendu. */
const LIEU = new THREE.Matrix4().makeRotationY(CAP).setPosition(REPERE.x, 0, -REPERE.y);

/** Pas du maillage (m) : serré dans les bosses, large où la neige est droite entre deux nœuds. */
export const MAILLE = { bosses: 0.5, plat: 2.2, u: 1 } as const;
/** Rangées du manteau, de haut en bas : une à chaque nœud de `PROFIL`, une à chaque bord d'un champ de bosses, puis le pas entre elles. */
export function rangees(): number[] {
  const n = [...new Set([...PROFIL.map(p => p[0]), ...CHAMPS.flat()])].sort((a, b) => b - a), l = [MANTEAU.haut, 142];
  for (let i = 0; i < n.length - 1; i++) {
    const a = n[i], b = n[i + 1], m = (a + b) / 2, pas = CHAMPS.some(c => m < c[0] && m > c[1]) ? MAILLE.bosses : MAILLE.plat, k = Math.max(1, Math.ceil((a - b) / pas - 1e-9));
    for (let j = 0; j < k; j++) l.push(a + (b - a) * j / k);
  }
  l.push(PISTE.v0, MANTEAU.bas); return l;
}
/** Altitude du manteau dessiné : la piste, et ses deux bouts qui se fondent dans l'escalier du parvis et dans la place basse. */
function altitude(u: number, v: number): number {
  if (v > PISTE.v1) return altitudeNeige(u, PISTE.v1) + (v - PISTE.v1) * 0.12;
  return v < PISTE.v0 ? sol(u, v) - 0.1 : altitudeNeige(u, v);
}
/** Le manteau, dans le repère du lieu. Chaque rangée : le pied du talus, le bord, la surface, le bord, le pied. */
export function manteau(): THREE.BufferGeometry {
  const V = rangees(), n = (PISTE.u1 - PISTE.u0) / MAILLE.u, L = n + 3, pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (const v of V) for (let i = 0; i < L; i++) {
    const bord = i === 0 || i === L - 1, u = bord ? (i ? PISTE.u1 + MANTEAU.bord : PISTE.u0 - MANTEAU.bord) : PISTE.u0 + (i - 1) * MAILLE.u, z = bord ? sol(u, v) - 0.3 : altitude(u, v);
    pos.push(u, Math.min(z, bord ? altitude(i ? PISTE.u1 : PISTE.u0, v) : z), -v);
    // les creux entre deux bosses sont bleutés et plus sombres : sous un ciel gris, c'est tout ce qui dit le relief
    const k = bord ? 0.55 : v <= PISTE.v1 && v >= PISTE.v0 ? champs(v) ? 0.45 + 0.55 * Math.min(1, bosse(u, v) / 0.32) : 0.92 : 1;
    col.push(0.5 + 0.32 * k, 0.57 + 0.28 * k, 0.68 + 0.22 * k);
  }
  for (let r = 0; r < V.length - 1; r++) for (let i = 0; i < L - 1; i++) { const a = r * L + i, b = a + L; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const champs = (v: number): boolean => CHAMPS.some(c => v <= c[0] && v >= c[1]);

const NEIGE = 0xe6ebf1, PAILLE = 0xd6b362, ORANGE = 0xf0561c;
const pose = (g: THREE.BufferGeometry, u: number, z: number, v: number, h = 0): THREE.BufferGeometry => g.rotateY(h).translate(u, z, -v);
/** Piquets, bottes de paille coiffées de neige, portillon de départ et sa planche. */
function bricoles(): THREE.BufferGeometry {
  const p: Part[] = [], r = rng(7);
  for (let v: number = PISTE.v0; v <= PISTE.v1; v += 8) for (const u of [PISTE.u0, PISTE.u1]) p.push([pose(box(0.06, 1.5, 0.06), u, altitude(u, v) + 0.55, v), 0xd8dde3]);
  const botte = (u: number, v: number, z: number, h: number) => p.push([pose(box(0.95, 0.46, 0.5), u, z + 0.2, v, h), r() > 0.5 ? PAILLE : 0xe2c27a], [pose(box(0.97, 0.09, 0.52), u, z + 0.47, v, h), NEIGE]);
  for (let i = 0; i < 10; i++) botte(PISTE.u0 + 0.6 + i * 1.2, MANTEAU.bas - 0.2 + 0.2 * r(), sol(PISTE.u0 + i, MANTEAU.bas), (r() - 0.5) * 0.5);
  // un second rang, posé à cheval
  for (let i = 0; i < 6; i++) botte(PISTE.u0 + 1.2 + i * 1.2 + (i > 2 ? 2.4 : 0), MANTEAU.bas - 0.15, sol(PISTE.u0 + i, MANTEAU.bas) + 0.46, (r() - 0.5) * 0.4);
  for (const u of [PISTE.u0 + 0.7, PISTE.u1 - 0.7]) for (const v of [100, 74, 45, 18]) botte(u, v, altitude(u, v), Math.PI / 2 + (r() - 0.5) * 0.3);
  const z = altitude(PISTE.milieu, PISTE.depart);
  for (const s of [-1, 1]) p.push([pose(box(0.14, 2.9, 0.14), PISTE.milieu + s * 1.7, z + 1.4, PISTE.depart), ORANGE]);
  p.push([pose(box(3.9, 0.5, 0.1), PISTE.milieu, z + 2.7, PISTE.depart), ORANGE], [pose(box(3.9, 0.1, 0.16), PISTE.milieu, z + 3, PISTE.depart), NEIGE], [pose(box(1.5, 0.05, 0.05), PISTE.milieu, z + 0.65, PISTE.depart), 0xf4f5f7]);
  return colored(p);
}
/** Filet (tuile de 1 m, moitié gauche) et pancarte (moitié droite), dans la même petite texture. */
const image = (): THREE.CanvasTexture => canvasTex(256, 128, g => {
  g.clearRect(0, 0, 256, 128); g.strokeStyle = '#f0561c'; g.lineWidth = 5;
  for (let k = -128; k < 128; k += 25.6) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.moveTo(k + 128, 0); g.lineTo(k, 128); g.stroke(); }
  g.clearRect(124, 0, 132, 128); g.fillStyle = '#f0561c'; g.fillRect(0, 0, 124, 9); g.fillRect(0, 119, 124, 9);
  g.fillStyle = '#f3f1ea'; g.fillRect(132, 4, 120, 120); g.fillStyle = '#b3261e'; g.fillRect(132, 4, 120, 30); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '700 17px sans-serif'; g.fillText('FUNICULAIRE', 192, 25, 112);
  g.fillStyle = '#1d232b'; g.font = '700 20px sans-serif'; g.fillText('Interrompu :', 192, 72, 112); g.fillText('neige', 192, 100, 112);
});
/** La pancarte, contre la façade d'entrée de la gare basse (repère du lieu). */
export const PANCARTE = { u: -44, v: -11.62, z: 1.75, l: 1.5 } as const;
function toiles(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const face = (q: readonly (readonly number[])[], a: number, b: number, n: number[]) => { const U = [a, b, b, a], W = [0, 0, 1, 1]; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); nor.push(...n); uv.push(U[i], W[i]); } };
  // un panneau tous les 2 m, vu des deux côtés (le matériau de la grille n'a qu'une face)
  for (const u of [PISTE.u0, PISTE.u1]) for (let v: number = PISTE.v0; v < PISTE.v1; v += 2) {
    const a = altitude(u, v) + 0.06, b = altitude(u, v + 2) + 0.06, h = MANTEAU.filet - 0.1, q = [[u, a, -v], [u, b, -v - 2], [u, b + h, -v - 2], [u, a + h, -v]];
    face(q, 0.004, 0.48, [-1, 0, 0]); face([q[1], q[0], q[3], q[2]], 0.48, 0.004, [1, 0, 0]);
  }
  const { u, v, z, l } = PANCARTE, y = sol(u, v - 0.6) + z, d = l / 2;
  face([[u - d, y, -v], [u + d, y, -v], [u + d, y + l, -v], [u - d, y + l, -v]], 0.52, 0.98, [0, 0, 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const nommer = <T extends THREE.Object3D>(o: T, nom: string): T => { o.name = nom; o.matrixAutoUpdate = false; o.matrix.copy(LIEU); o.updateMatrixWorld(true); return o; };
export interface Piste { objets: THREE.Object3D[]; textures: THREE.Texture[]; materiaux: THREE.Material[] }
export function* construirePiste(scene: THREE.Scene): Generator<void, Piste> {
  const m = nommer(new THREE.InstancedMesh(manteau(), vcSmooth, 1), 'neige-piste'); m.setMatrixAt(0, new THREE.Matrix4()); m.receiveShadow = true; yield;
  const b = nommer(new THREE.Mesh(bricoles(), vcFlat), 'neige-bricoles'); b.receiveShadow = true; yield;
  const fer = materiau(scene, 'grille-fer'), objets: THREE.Object3D[] = [m, b], textures: THREE.Texture[] = [], materiaux: THREE.Material[] = [];
  if (fer) { const t = image(), f = variante(fer, { nom: 'neige-filet', base: 'grille-fer', tex: { map: 't' } } as unknown as Parameters<typeof variante>[1], new Map([['t', t]])); textures.push(t); materiaux.push(f); objets.push(nommer(new THREE.Mesh(toiles(), f), 'neige-filets')); }
  return { objets, textures, materiaux };
}

/** Flocons : petits losanges opaques, dans une boîte qui suit la caméra. */
export const FLOCONS = { n: 480, large: 28, haut: 13, taille: 0.034 } as const;
export interface Flocons { objet: THREE.Mesh; maj: (t: number, c: THREE.Vector3) => void }
const mod = (a: number, n: number): number => ((a % n) + n) % n;
export function flocons(): Flocons {
  const { n, large: L, haut: H, taille: e } = FLOCONS, p = new Float32Array(n * 12), c = new Float32Array(n * 12).fill(1.5), nor = new Float32Array(n * 12), idx = new Uint16Array(n * 6), g = new THREE.BufferGeometry(), r = rng(3), S = new Float32Array(n * 4);
  for (let i = 0; i < S.length; i++) S[i] = r();
  for (let i = 0; i < n; i++) { idx.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6); for (let k = 0; k < 4; k++) nor[i * 12 + k * 3 + 1] = 1; }
  const a = new THREE.BufferAttribute(p, 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', a); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const o = new THREE.Mesh(g, vcFlat); o.name = 'neige-flocons'; o.frustumCulled = false; o.matrixAutoUpdate = false;
  return { objet: o, maj: (t, m) => {
    for (let i = 0; i < n; i++) {
      const s = S[i * 4 + 3], x = m.x - L / 2 + mod(S[i * 4] * L + t * 0.6 + 0.6 * Math.sin(t * 0.8 + s * 40) - m.x, L), y = m.y - H * 0.55 + mod(S[i * 4 + 1] * H - t * (0.9 + 0.6 * s) - m.y, H), z = m.z - L / 2 + mod(S[i * 4 + 2] * L + 0.5 * Math.cos(t * 0.6 + s * 30) - m.z, L);
      // de face à la caméra autour de la verticale ; à moins de 2 m il rapetisse, sinon il traverse l'écran en losange
      const dx = x - m.x, dz = z - m.z, d = Math.sqrt(dx * dx + dz * dz) + 1e-3, w = e * (0.6 + 0.6 * s) * Math.min(1, d / 2), cx = -dz / d * w, cz = dx / d * w, k = i * 12;
      p[k] = x - cx; p[k + 1] = y; p[k + 2] = z - cz; p[k + 3] = x; p[k + 4] = y - w; p[k + 5] = z; p[k + 6] = x + cx; p[k + 7] = y; p[k + 8] = z + cz; p[k + 9] = x; p[k + 10] = y + w; p[k + 11] = z;
    }
    a.needsUpdate = true;
  } };
}

/** Une paire de skis légère, debout, spatules en haut, bouts au sol à l'origine ; adossée au plan x = 0. */
function paire(): Part[] {
  const p: Part[] = [];
  for (const s of [-1, 1]) p.push([box(0.022, 1.62, 0.06).translate(0.01, 0.81, s * 0.048), 0x2f6fc4], [box(0.018, 0.2, 0.055).rotateZ(-0.35).translate(0.043, 1.7, s * 0.048), 0xe2342c], [box(0.05, 0.24, 0.05).translate(0.035, 0.78, s * 0.048), 0x15181e], [box(0.024, 0.16, 0.061).translate(0.01, 1.35, s * 0.048), 0xf1efe8]);
  return p;
}
/** L'été : les skis et un bonnet contre le mur de la gare basse, un reste de neige dessous. Dans le repère du lieu, déjà posé au monde. */
export function skisCaches(): THREE.Mesh {
  const { u, v, z } = SKIS_CACHES, g = mergeGeometries([
    colored(paire()).rotateZ(0.09).translate(u + 0.03, z + 0.05, -v),
    colored([[ball(0.115, 0, 0, 0, 1, 0.95, 1), 0xb3261e], [ball(0.045, 0, 0.125, 0), 0xf1efe8]]).translate(u + 0.06, z + 1.92, -v + 0.04),
    colored([[ball(1, 0, 0, 0, 0.45, 0.13, 0.7), 0xeef2f7], [ball(1, 0.42, 0, 0.45, 0.24, 0.08, 0.3), 0xe4eaf2]]).rotateX(0.1).rotateZ(0.07).translate(u + 0.14, z + 0.02, -v),
  ])!;
  g.applyMatrix4(LIEU); const o = new THREE.Mesh(g, vcFlat); o.name = 'zone-butte-skis'; o.matrixAutoUpdate = false; o.visible = false; o.userData.portee = 45; g.computeBoundingBox(); g.computeBoundingSphere(); return o;
}
/** Les skis portés : le long de x, spatules devant, l'origine au point d'appui sur l'épaule. */
export function skisPortes(): THREE.Mesh {
  const o = new THREE.Mesh(colored(paire()).rotateZ(-Math.PI / 2).translate(-0.85, 0, 0), vcFlat); o.name = 'neige-skis'; o.matrixAutoUpdate = false; return o;
}
