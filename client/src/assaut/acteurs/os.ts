// Squelette d'un soldat (T1434) : cinématique directe et membres à deux os, dans le repère du corps (+x devant, +y haut, +z à droite).
// Rotations globales par rapport au repos, comme dans le reste du jeu. Rien n'est alloué après la création.
import * as THREE from 'three';
import { META } from '../../humans-data';
import { B, NB } from '../../personnages/squelette';
import { REPOS } from './corps';

const PARENT = META.parent, D = REPOS.map((r, b) => b ? r.clone().sub(REPOS[PARENT[b]]) : r.clone());
const u = new THREE.Vector3(), w = new THREE.Vector3(), k = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3(), M = new THREE.Matrix4();
/** Rotation du repère (d, n, d × n). */
function base(out: THREE.Quaternion, d: THREE.Vector3, nn: THREE.Vector3): THREE.Quaternion { u.copy(d).normalize(); w.crossVectors(u, nn); M.makeBasis(u, nn, w); return out.setFromRotationMatrix(M); }
export interface Membre { a: number; b: number; c: number; l1: number; l2: number; r1: THREE.Quaternion; r2: THREE.Quaternion }
function membre(a: string, b: string, c: string, pole: THREE.Vector3 | null): Membre {
  const A = REPOS[B[a]], E = REPOS[B[b]], C = REPOS[B[c]], d = C.clone().sub(A).normalize(), e = E.clone().sub(A), p = (pole ?? e).clone(); p.addScaledVector(d, -p.dot(d)).normalize();
  const nn = d.clone().cross(p).normalize(), fin = (x: THREE.Vector3) => { const v = x.clone().normalize(), m = nn.clone(); m.addScaledVector(v, -m.dot(v)).normalize(); return base(new THREE.Quaternion(), v, m).invert(); };
  return { a: B[a], b: B[b], c: B[c], l1: e.length(), l2: C.distanceTo(E), r1: fin(e), r2: fin(C.clone().sub(E)) };
}
export const JAMBES = [membre('thigh_l', 'calf_l', 'foot_l', new THREE.Vector3(1, 0, 0)), membre('thigh_r', 'calf_r', 'foot_r', new THREE.Vector3(1, 0, 0))] as const;
export const BRAS = [membre('upperarm_l', 'lowerarm_l', 'hand_l', null), membre('upperarm_r', 'lowerarm_r', 'hand_r', null)] as const;

export class Os {
  Q = Array.from({ length: NB }, () => new THREE.Quaternion()); P = Array.from({ length: NB }, () => new THREE.Vector3());
  /** Position de l'os `b` depuis son parent. */
  suivre(b: number): void { const p = PARENT[b]; this.P[b].copy(D[b]).applyQuaternion(this.Q[p]).add(this.P[p]); }
  tout(): void { for (let b = 1; b < NB; b++) this.suivre(b); }
  /** Membre dont le bout vise `cible`, coude ou genou du côté de `pole` ; trop loin, il se tend sans s'étirer. */
  plier(m: Membre, cible: THREE.Vector3, pole: THREE.Vector3): void {
    const A = this.P[m.a]; dir.copy(cible).sub(A); const d = dir.length() || 1e-4; dir.multiplyScalar(1 / d); const L = Math.min(Math.max(d, Math.abs(m.l1 - m.l2) + 0.03), (m.l1 + m.l2) * 0.9985);
    const co = (m.l1 * m.l1 + L * L - m.l2 * m.l2) / (2 * m.l1 * L), si = Math.sqrt(Math.max(0, 1 - co * co)); k.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (k.lengthSq() < 1e-6) k.set(0.01, -1, 0.02); k.normalize(); n.crossVectors(dir, k);
    const E = this.P[m.b].copy(A).addScaledVector(dir, m.l1 * co).addScaledVector(k, m.l1 * si); this.P[m.c].copy(A).addScaledVector(dir, L);
    k.copy(E).sub(A); base(this.Q[m.a], k, n).multiply(m.r1); k.copy(this.P[m.c]).sub(E); base(this.Q[m.b], k, n).multiply(m.r2);
  }
}
