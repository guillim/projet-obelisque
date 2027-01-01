// T1383 : la pierre de l'Arc lue dans le vrai maillage du paquet `etoile`, en carte de hauteurs, pour mesurer ce qui y entre.
import { ARC, FACES, VOIES, type Voie } from '@shared/arc';
// @ts-expect-error module JavaScript sans types
import { charger } from './lieu/monde.mjs';

const PAS = 0.04, LARGE = 6, NS = 2 * LARGE / PAS + 1, NZ = 50 / PAS + 1;
/** Avancée (m) du triangle le plus au-dehors, hors du nu du mur, à `s` et `z` sur la face de la voie. */
export type Pierre = (voie: number, s: number, z: number) => number;
export async function lirePierre(): Promise<Pierre> {
  const { paquet } = await charger('etoile'), t: number[] = [];
  for (const m of paquet.mailles) if (m.nom === 'etoile-arc' || m.nom === 'etoile-arc-dos') { const p = m.att.position.a; for (const i of m.idx) t.push(p[i * 3] - ARC.x, -p[i * 3 + 2] - ARC.y, p[i * 3 + 1]); }
  const cartes = VOIES.map((v: Voie) => {
    const f = FACES[v.face], c = new Float32Array(NS * NZ).fill(-9), q = new Float64Array(9);
    for (let i = 0; i < t.length; i += 9) {
      for (let k = 0; k < 9; k += 3) { q[k] = (t[i + k] * f.tx + t[i + k + 1] * f.ty - v.s0 + LARGE) / PAS; q[k + 1] = t[i + k + 2] / PAS; q[k + 2] = t[i + k] * f.nx + t[i + k + 1] * f.ny - f.fond; }
      const x1 = q[3] - q[0], y1 = q[4] - q[1], x2 = q[6] - q[0], y2 = q[7] - q[1], a = x1 * y2 - x2 * y1; if (Math.abs(a) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(q[0], q[3], q[6]))), i1 = Math.min(NS - 1, Math.floor(Math.max(q[0], q[3], q[6]))), j0 = Math.max(0, Math.ceil(Math.min(q[1], q[4], q[7]))), j1 = Math.min(NZ - 1, Math.floor(Math.max(q[1], q[4], q[7])));
      for (let j = j0; j <= j1; j++) for (let b = i0; b <= i1; b++) {
        const u = ((b - q[0]) * y2 - x2 * (j - q[1])) / a, w = (x1 * (j - q[1]) - (b - q[0]) * y1) / a; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
        const d = q[2] + u * (q[5] - q[2]) + w * (q[8] - q[2]), o = j * NS + b; if (d > c[o]) c[o] = d;
      }
    }
    return c;
  });
  return (voie, s, z) => {
    const a = Math.max(0, Math.min(NS - 1.001, (s - VOIES[voie].s0 + LARGE) / PAS)), b = Math.max(0, Math.min(NZ - 1.001, z / PAS)), i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j, c = cartes[voie], o = j * NS + i;
    return (c[o] * (1 - p) + c[o + 1] * p) * (1 - q) + (c[o + NS] * (1 - p) + c[o + NS + 1] * p) * q;
  };
}
