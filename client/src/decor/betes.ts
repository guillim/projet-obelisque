// Les animaux et les bonshommes qui bougent autour de la patinoire de Noël (jeu/patinoire.ts les mène) : une géométrie par espèce, en instances,
// avec la matière lisse commune sans neige (aucun programme nouveau). Tous regardent vers +x, pieds à 0.
import * as THREE from 'three';
import { boulette as b, bonhomme, cone } from './noel-objets';
import { box, colored, cyl, vcSmooth, type Part } from './outils';
import { nu } from '../neige';

const NOIR = 0x1d222d, BLANC = 0xeef2f7, ORANGE = 0xe8892b, ROUGE = 0xb3141f, ACIER = 0xc4ccd6;
const echarpe = (r: number, y: number, c: number, x = 0): Part[] => [[new THREE.TorusGeometry(r, r * 0.27, 5, 12).rotateX(Math.PI / 2).translate(x, y, 0), c], [box(r * 0.25, r * 1.5, r * 0.55, x + r * 0.95, y - r * 0.75, r * 0.5), c]];
function pingouin(): THREE.BufferGeometry {
  const p: Part[] = [[b(0.21, 0, 0.36, 0, 0.92, 1.45, 0.98), NOIR], [b(0.185, 0.055, 0.34, 0, 0.88, 1.4, 0.86), BLANC], [b(0.13, 0.02, 0.73, 0, 1.05, 1, 1), NOIR], [cone(0.036, 0.15, 6).rotateZ(-Math.PI / 2).translate(0.21, 0.71, 0), ORANGE], [cone(0.07, 0.2, 5).rotateZ(1.9).translate(-0.24, 0.11, 0), NOIR]];
  for (const s of [-1, 1]) p.push([b(0.066, 0.075, 0.725, s * 0.055, 0.9, 1.1, 0.85), BLANC], [b(0.018, 0.133, 0.755, s * 0.058), 0x0b0d11], [b(0.15, 0, 0, 0, 0.55, 1.45, 0.2).rotateX(-s * 0.3).translate(-0.02, 0.4, s * 0.225), NOIR], [b(0.16, 0.07, 0.03, s * 0.09, 1, 0.2, 0.55), ORANGE]);
  return colored([...p, ...echarpe(0.135, 0.6, ROUGE)]);
}
function lapin(): THREE.BufferGeometry {
  const C = 0xe9e4dc, p: Part[] = [[b(0.16, -0.03, 0.17, 0, 1.3, 1, 0.95), C], [b(0.105, 0.19, 0.31, 0, 1.1, 1, 0.95), C], [b(0.062, -0.24, 0.2, 0), BLANC], [b(0.02, 0.305, 0.315, 0), 0xd98a90]];
  for (const s of [-1, 1]) p.push([b(0.16, 0.13, 0.5, s * 0.052, 0.24, 0.92, 0.3).rotateZ(0.06), C], [b(0.15, 0.148, 0.5, s * 0.052, 0.16, 0.72, 0.18).rotateZ(0.06), 0xd9a0a4], [b(0.014, 0.275, 0.345, s * 0.062), 0x14100f], [b(0.15, -0.09, 0.075, s * 0.11, 1, 0.5, 0.42), C], [b(0.05, 0.15, 0.045, s * 0.06, 1.3, 0.9, 0.8), C]);
  return colored(p);
}
function renard(): THREE.BufferGeometry {
  const R = 0xc9571b, p: Part[] = [[b(0.17, 0, 0.36, 0, 1.75, 0.95, 0.82), R], [b(0.15, 0.2, 0.37, 0, 0.9, 1.05, 0.75), BLANC], [b(0.125, 0.38, 0.53, 0, 1.05, 0.95, 1.05), R], [cone(0.068, 0.2, 6).rotateZ(-Math.PI / 2).translate(0.55, 0.495, 0), BLANC], [b(0.024, 0.655, 0.5, 0), 0x14100f], [b(0.16, -0.44, 0.42, 0, 1.75, 0.72, 0.68).rotateZ(-0.12), R], [b(0.1, -0.75, 0.5, 0, 1.25, 0.8, 0.75), BLANC]];
  for (const s of [-1, 1]) { p.push([cone(0.05, 0.13, 4, 0.33, 0.69, s * 0.075), R], [b(0.016, 0.475, 0.565, s * 0.07), 0x14100f]); for (const x of [-0.18, 0.2]) p.push([cyl(0.028, 0.02, 0.3, 5, x + s * 0.05, 0.15, s * 0.08), 0x2a1a14]); }
  return colored(p);
}
/** Ours blanc debout sur ses patins, bras ouverts. */
function ours(): THREE.BufferGeometry {
  const C = 0xdfd8c8, p: Part[] = [[b(0.6, 0, 1.15, 0, 0.92, 1.25, 1), C], [b(0.46, 0.17, 1.05, 0, 0.9, 1.2, 0.85), 0xece7da], [b(0.33, 0.06, 2.05, 0, 1.05, 0.95, 1), C], [b(0.19, 0.36, 1.97, 0, 1.2, 0.8, 0.95), 0xece7da], [b(0.06, 0.575, 2.02, 0), 0x14100f], [b(0.12, -0.55, 0.85, 0), C]];
  for (const s of [-1, 1]) p.push([b(0.11, 0.02, 2.33, s * 0.23), C], [b(0.036, 0.325, 2.13, s * 0.13), 0x14100f], [new THREE.CylinderGeometry(0.14, 0.19, 0.85, 7).rotateX(s * 1.15).translate(0.06, 1.62, s * 0.78), C], [b(0.17, 0.06, 1.8, s * 1.17), C], [cyl(0.25, 0.21, 0.55, 8, 0, 0.42, s * 0.3), C], [box(0.52, 0.17, 0.25, 0.08, 0.17, s * 0.3), 0x7a4a2a], [box(0.62, 0.07, 0.024, 0.08, 0.045, s * 0.3), ACIER]);
  return colored([...p, ...echarpe(0.33, 1.74, 0x1d6b43, 0.03)]);
}
export type Espece = 'pingouin' | 'bonhomme' | 'lapin' | 'renard' | 'ours';
export const EFFECTIF: Record<Espece, number> = { pingouin: 9, bonhomme: 4, lapin: 7, renard: 2, ours: 2 };
/** Au-delà (m, de la caméra au bord du groupe), une espèce n'est plus dessinée. */
const LOIN = 80;
export interface Betes { objets: THREE.InstancedMesh[]; poser(e: Espece, i: number, x: number, y: number, z: number, h: number, tangage: number, roulis: number, k: number): void; fin(cx: number, cz: number): void }
export function* construireBetes(): Generator<void, Betes> {
  const mat = nu(vcSmooth), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), K = new THREE.Vector3(), l = {} as Record<Espece, THREE.InstancedMesh>;
  const G: [Espece, () => THREE.BufferGeometry][] = [['pingouin', pingouin], ['bonhomme', () => bonhomme(1, true)], ['lapin', lapin], ['renard', renard], ['ours', ours]];
  for (const [e, g] of G) { const m = l[e] = new THREE.InstancedMesh(g(), mat, EFFECTIF[e]); m.name = 'noel-' + e; m.castShadow = true; m.boundingSphere = new THREE.Sphere(); m.visible = false; yield; }
  const objets = Object.values(l);
  return { objets, poser(e, i, x, y, z, h, tangage, roulis, k) { l[e].setMatrixAt(i, M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(roulis, h, tangage)), K.setScalar(k))); }, fin(cx, cz) {   // la boule de chaque groupe suit ses bêtes : hors du champ ou loin, l'espèce ne part pas
    for (let i = 0; i < objets.length; i++) { const m = objets[i], a = m.instanceMatrix.array, n = m.count; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < n; k++) { const x = a[k * 16 + 12], z = a[k * 16 + 14]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const s = m.boundingSphere!; s.center.set((x0 + x1) / 2, 1, (z0 + z1) / 2); s.radius = Math.sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2) / 2 + 2.5; m.instanceMatrix.needsUpdate = true; m.visible = Math.sqrt((cx - s.center.x) ** 2 + (cz - s.center.z) ** 2) - s.radius < LOIN; } } };
}
