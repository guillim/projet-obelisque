// Morceaux de vêtement partagés par les personnages (T858b) : le pan et les manches d'un manteau, recousus sur chaque corps.
import * as THREE from 'three';
import { B } from '../squelette';
import type { Mesures } from './allure';

export const sm = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Os qui portent les pans d'un manteau, dans l'ordre des poids de `pan`. */
export const OS_PAN = [B.pelvis, B.thigh_l, B.calf_l, B.thigh_r, B.calf_r] as const;
/** Pan de manteau, de la taille à `ourlet` (m), fermé devant et fendu derrière : grille de cols × rangs, évasée de `ampleur` (m) en bas. */
export const pan = (cols: number, rangs: number, ourlet: number, ampleur: number) => (m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void => {
  const R = m.R, haut = R[B.spine_01].y + 0.03, y = haut + (ourlet - haut) * (j / (rangs - 1)), hanche = R[B.pelvis].y - 0.03, s = m.tranche(Math.max(y, hanche)), bas = (haut - y) / (haut - ourlet);
  const a = (i / (cols - 1) - 0.5) * 6.2, marge = 0.034 + ampleur * bas, pli = 0.012 * Math.cos(i * Math.PI) * bas;
  out.set((s.avant + s.arriere) / 2 + ((s.avant - s.arriere) / 2 + marge + pli) * Math.cos(a), y, -(s.cote + marge + pli) * Math.sin(a));
  // les cuisses ne portent que les trois quarts du drap : la jambe libre ne le tire pas tout entier de son côté
  const jambe = 0.75 - 0.75 * sm(R[B.thigh_l].y - 0.35, R[B.thigh_l].y + 0.02, y), droit = sm(-0.1, 0.1, out.z), genou = R[B.calf_l].y, sous = 1 - sm(genou - 0.1, genou + 0.1, y);
  w[0] = 1 - jambe; w[1] = jambe * (1 - droit) * (1 - sous); w[2] = jambe * (1 - droit) * sous; w[3] = jambe * droit * (1 - sous); w[4] = jambe * droit * sous;
};

/** Manche longue, de l'épaule au poignet : grille de cols × rangs, os [bras, avant-bras] du côté `droit`. */
export const manche = (cols: number, rangs: number, droit: boolean) => (m: Mesures, i: number, j: number, out: THREE.Vector3, w: number[]): void => {
  const E = m.R[droit ? B.upperarm_r : B.upperarm_l], C = m.R[droit ? B.lowerarm_r : B.lowerarm_l], P = m.R[droit ? B.hand_r : B.hand_l];
  // les deux derniers rangs, serrés : le revers
  const u = j < rangs - 2 ? (j / (rangs - 3)) * 1.77 - 0.02 : 1.77 + 0.075 * (j - rangs + 2), bas = u > 1, a = (i / (cols - 1)) * Math.PI * 2, r = 0.074 - 0.014 * u + 0.02 * Math.max(0, 1 - Math.abs(u - 1) * 3);
  X.subVectors(P, E).normalize(); Z.set(1, 0, 0).addScaledVector(X, -X.x).normalize(); W.crossVectors(X, Z);
  if (bas) out.lerpVectors(C, P, u - 1); else out.lerpVectors(E, C, u);
  out.addScaledVector(Z, r * Math.cos(a)).addScaledVector(W, r * Math.sin(a)); w[1] = sm(0.85, 1.15, u); w[0] = 1 - w[1];
};
const X = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3();
