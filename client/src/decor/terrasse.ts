// La terrasse du serveur vexé (T856b) : un guéridon de marbre et une seule chaise, vide. Ils rejoignent le maillage des ornements
// (`d.metal`) : aucun appel de dessin. Places et solides : shared/comportements/caracteres/postes.ts et shared/world.ts.
import * as THREE from 'three';
import { CHAISE, TABLE } from '@shared/comportements/caracteres/postes';
import { groundAt } from '@shared/world';
import { BRASS, MAT, mparts, type MP } from '../ornements';
import { box, cyl, lathe, T } from './outils';

const FONTE = 0x1d2420, ROTIN = 0xb98a4e, VERT = 0x2c5a45, CREME = 0xe9e0c8;
const tube = (r: number, ...p: [number, number, number][]): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), (p.length - 1) * 4, r, 5);

function gueridon(): MP[] {
  const { r, z } = TABLE, l: MP[] = [
    [cyl(r, r, 0.024, 28, 0, z - 0.012), 0xe6e3da, MAT.marble],
    [lathe([[r - 0.004, z - 0.03], [r + 0.008, z - 0.03], [r + 0.008, z - 0.002], [r - 0.002, z + 0.001]], 28), BRASS, MAT.gold],
    [lathe([[0.03, 0.06], [0.045, 0.1], [0.022, 0.16], [0.02, 0.5], [0.034, 0.56], [0.022, 0.62], [0.09, z - 0.03]], 10), FONTE, MAT.paint],
  ];
  for (let k = 0; k < 3; k++) l.push([tube(0.016, [0.02, 0.12, 0], [0.12, 0.1, 0], [0.21, 0.018, 0]).rotateY(k * 2.094 + 0.4), FONTE, MAT.paint]);
  return l;
}
/** Chaise de bistrot, tournée vers +x : piètement de rotin, assise et dossier tressés vert et crème. */
function chaise(): MP[] {
  const l: MP[] = [[cyl(0.205, 0.2, 0.028, 18, 0, 0.455), CREME, MAT.paint], [lathe([[0.2, 0.436], [0.216, 0.445], [0.216, 0.468], [0.2, 0.476]], 18), ROTIN, MAT.paint]];
  for (const s of [-1, 1]) { l.push([tube(0.013, [0.15, 0.45, s * 0.13], [0.19, 0, s * 0.16]), ROTIN, MAT.paint], [tube(0.013, [-0.15, 0.45, s * 0.13], [-0.2, 0, s * 0.16]), ROTIN, MAT.paint]); }
  l.push([tube(0.014, [-0.15, 0.44, 0.15], [-0.2, 0.7, 0.18], [-0.225, 0.85, 0.11], [-0.23, 0.885, 0], [-0.225, 0.85, -0.11], [-0.2, 0.7, -0.18], [-0.15, 0.44, -0.15]), ROTIN, MAT.paint]);
  // tressage du dossier : bandes alternées ; de l'assise : barres vertes
  for (let k = 0; k < 7; k++) l.push([box(0.012, 0.028, 0.31 - Math.max(0, k - 4) * 0.035, -0.186 - k * 0.005, 0.62 + k * 0.033, 0), k % 2 ? CREME : VERT, MAT.paint]);
  for (let k = -2; k <= 2; k++) l.push([box(0.3 - Math.abs(k) * 0.04, 0.004, 0.024, 0, 0.471, k * 0.07), VERT, MAT.paint]);
  return l;
}
export function terrasse(): THREE.BufferGeometry[] {
  return [mparts(gueridon()).applyMatrix4(T(TABLE.x, groundAt(TABLE.x, TABLE.y), -TABLE.y)), mparts(chaise()).applyMatrix4(T(CHAISE.x, groundAt(CHAISE.x, CHAISE.y), -CHAISE.y, CHAISE.h))];
}
