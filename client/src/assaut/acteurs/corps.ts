// Les deux tenues de l'Assaut (T1434) : un corps entier cousu par équipe, près et loin, sur les articulations du jeu (profil 1, 1,80 m).
// Dessiné dans le repère des armes (−z devant, x à droite), rangé dans celui du corps (+x devant, +z à droite). Deux os par sommet.
import * as THREE from 'three';
import type { Camp } from '@shared/assaut/types';
import { META } from '../../humans-data';
import { B, NB } from '../../personnages/squelette';
import { mainCoupe, mainDroite, mainPoing, POIGNET_COUPE, POIGNET_D, POIGNET_POING, TENUE } from './gants';
import { Mailleur, type Fini, type V3 } from './mailleur';

/** Articulations au repos, repère du corps. */
export const REPOS = META.profiles[1].joints.map(j => new THREE.Vector3(j[0], j[1], j[2]));
/** Os en plus de ceux du jeu : la seconde main gauche (refermée) ; une seule des deux est dessinée. */
export const POING_G = NB, NOS = NB + 1;
type Poids = (x: number, y: number, z: number) => readonly [number, number, number];
const k01 = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const drap = (plis: number, taches = 0): Fini => ({ rug: 0.95, metal: 0, plis, taches }), sangle: Fini = { rug: 0.88, metal: 0, plis: 0.15 }, dur: Fini = { rug: 0.5, metal: 0.05, taches: 0.12 };
/** Bassin → buste, par la hauteur. */
const tronc: Poids = (_x, y) => { const s = [[B.pelvis, 1.0], [B.spine_01, 1.1], [B.spine_02, 1.2], [B.spine_03, 1.32]] as const; for (let k = 0; k < 3; k++) if (y < s[k + 1][1]) return [s[k + 1][0], s[k][0], k01(s[k][1], s[k + 1][1], y)]; return [B.neck_01, B.spine_03, k01(1.5, 1.6, y) * 0.8]; };
const rigide = (b: number): Poids => () => [b, b, 1];
const jambe = (c: 'l' | 'r'): Poids => (_x, y) => y > 0.7 ? [B[`thigh_${c}`], B.pelvis, 1 - k01(0.84, 0.99, y)] : [B[`thigh_${c}`], B[`calf_${c}`], k01(0.455, 0.585, y)];
const pied = (c: 'l' | 'r'): Poids => (_x, y, z) => y > 0.1 ? [B[`calf_${c}`], B[`foot_${c}`], k01(0.1, 0.16, y)] : [B[`ball_${c}`], B[`foot_${c}`], k01(-0.1, -0.16, z)];
const bras = (c: 'l' | 'r'): Poids => x => { const a = Math.abs(x); return a < 0.27 ? [B[`upperarm_${c}`], B[`clavicle_${c}`], k01(0.1, 0.19, a)] : [B[`lowerarm_${c}`], B[`upperarm_${c}`], k01(0.325, 0.4, a)]; };

export function coudre(camp: Camp, fin: boolean): THREE.BufferGeometry {
  const m = new Mailleur(fin); m.leger = !fin; const t = TENUE[camp], os: number[] = [], A = new THREE.Vector3(), att = camp === 'attaque';
  const peser = (p: Poids, f: () => void) => { const a = m.sommets; f(); for (let k = a; k < m.sommets; k++) { m.lire(k, A); const [b0, b1, w] = p(A.z, A.y, -A.x); os.push(b0, b1, Math.round(w * 255), 0); } };
  /** Manchon de tissu : points et rayons lissés, `n` anneaux, bourrelets de `pli` mètres. */
  const manchon = (pts: readonly V3[], ray: readonly (readonly [number, number])[], n: number, pli: number, cotes: number, cote: V3 = [1, 0, 0], bouts = true) => {
    const c = new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a)), false, 'centripetal'), N = fin ? n : Math.max(4, Math.round(n * 0.55)), P: V3[] = [], R: [number, number][] = [];
    for (let k = 0; k <= N; k++) { const u = k / N, q = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), f = q - i, e = fin ? pli * (Math.sin(k * 2.4 + pts[0][0] * 50) * 0.6 + (k % 2 ? 0.55 : -0.35)) : 0; c.getPoint(u, A); P.push([A.x, A.y, A.z]); R.push([ray[i][0] + (ray[i + 1][0] - ray[i][0]) * f + e, ray[i][1] + (ray[i + 1][1] - ray[i][1]) * f + e * 1.2]); }
    m.tube(P, R, cotes, cote, bouts);
  };
  const poche = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tour: number, hex: string, rabat = true) => m.dans([x, y, z], [0, tour, 0], () => { m.encre(hex, sangle).pave(0, 0, 0, sx, sy, sz, 0.007); if (fin && rabat) m.pave(0, sy * 0.3, -sz * 0.12, sx * 1.06, sy * 0.42, sz * 0.92, 0); });
  const sanglette = (pts: V3[], l: number, e: number, hex: string, cote: V3 = [1, 0, 0]) => m.encre(hex, sangle).tube(pts, pts.map(() => [l, e] as const), 4, cote, false);

  m.repere(new THREE.Matrix4().makeRotationY(-Math.PI / 2), () => {
    // pantalon, veste
    peser(tronc, () => { m.encre(t.pantalon, drap(0.6, 0.35)).tube([[0, 0.9, 0], [0, 0.95, 0.002], [0, 1.03, 0]], [[0.11, 0.085], [0.165, 0.122], [0.165, 0.12]], 14);
      m.encre(t.veste, drap(0.9, t.taches)); manchon([[0, 0.925, 0], [0, 1.0, 0], [0, 1.06, 0], [0, 1.16, -0.002], [0, 1.28, -0.006], [0, 1.39, -0.006], [0, 1.465, 0], [0, 1.52, 0.006], [0, 1.57, 0.002]], [[0.186, 0.138], [0.18, 0.13], [0.168, 0.122], [0.172, 0.124], [0.19, 0.134], [0.198, 0.136], [0.168, 0.116], [0.105, 0.084], [0.066, 0.066]], 12, 0.0045, 16, [1, 0, 0], false);
      m.encre('#2a2520', sangle).tube([[0, 1.02, 0], [0, 1.025, 0], [0, 1.065, 0], [0, 1.07, 0]], [[0.17, 0.124], [0.181, 0.134], [0.179, 0.133], [0.168, 0.122]], 18, [1, 0, 0], false); if (fin) m.encre('#6c6a62', { rug: 0.4, metal: 0.8 }).pave(0, 1.044, -0.137, 0.05, 0.034, 0.012, 0.004); });
    for (const c of ['r', 'l'] as const) {
      const s = c === 'r' ? 1 : -1, X = (pts: V3[]): V3[] => pts.map(a => [a[0] * s, a[1], a[2]]);
      peser(jambe(c), () => { m.encre(t.pantalon, drap(1, 0.35)); manchon(X([[0.088, 0.985, 0.004], [0.104, 0.9, 0.006], [0.115, 0.79, 0.002], [0.128, 0.68, -0.008], [0.14, 0.58, -0.02], [0.15, 0.51, -0.024], [0.158, 0.43, -0.014], [0.168, 0.34, 0], [0.178, 0.25, 0.004], [0.184, 0.205, 0.004], [0.187, 0.17, 0.002]]), [[0.085, 0.115], [0.098, 0.116], [0.093, 0.104], [0.085, 0.094], [0.078, 0.085], [0.075, 0.082], [0.073, 0.082], [0.071, 0.082], [0.071, 0.08], [0.073, 0.081], [0.052, 0.058]], 14, 0.0048, 10, [1, 0, 0], false);
        // poche de cuisse
        m.dans([s * 0.208, 0.72, 0.004], [0, 0, s * 0.11], () => m.encre(t.pantalon, drap(0.7, 0.35), 0.92).pave(0, 0, 0, 0.034, 0.17, 0.125, 0.01)); });
      peser(pied(c), () => { const x = s * 0.195, cu = { rug: 0.66, metal: 0, plis: 0.5 } as Fini;
        m.encre(t.botte, cu).tube(X([[0.186, 0.22, 0.003], [0.19, 0.15, 0.004], [0.194, 0.095, 0.002], [0.195, 0.07, -0.004]]), [[0.053, 0.06], [0.049, 0.058], [0.047, 0.062], [0.045, 0.07]], 10, [1, 0, 0], false);
        m.profil([[0.062, 0.012], [0.07, 0.05], [0.056, 0.1], [-0.022, 0.108], [-0.085, 0.078], [-0.15, 0.07], [-0.196, 0.058], [-0.212, 0.03], [-0.2, 0.012]], x - 0.047, x + 0.047, 0.02);
        m.encre('#16130f', { rug: 0.9, metal: 0 }).profil([[0.07, -0.004], [0.071, 0.02], [-0.08, 0.018], [-0.214, 0.022], [-0.214, 0.002], [-0.16, -0.004]], x - 0.05, x + 0.05, 0.006); if (fin) { m.encre('#786f5c', sangle); for (let k = 0; k < 4; k++) m.dans([x, 0.112 + k * 0.022, -0.058 + k * 0.005 - 0.004 * k], [0.3, 0, 0], () => m.pave(0, 0, 0, 0.056, 0.006, 0.006, 0)); } });
      if (!att) peser(rigide(B[`calf_${c}`]), () => m.dans([s * 0.15, 0.505, -0.102], [0.06, 0, 0], () => { m.encre('#1d2127', dur); m.profil([[0.03, 0.085], [-0.012, 0.075], [-0.024, 0.03], [-0.024, -0.03], [-0.008, -0.075], [0.03, -0.08]], -0.062, 0.062, 0.02); m.pave(0, 0.004, -0.02, 0.07, 0.07, 0.016, 0.007); }));
      // manche
      peser(bras(c), () => { m.encre(t.manche, drap(1, t.taches)); manchon(X([[0.1, 1.478, 0.012], [0.16, 1.478, 0.016], [0.205, 1.44, 0.02], [0.255, 1.385, 0.022], [0.31, 1.325, 0.024], [0.355, 1.275, 0.024], [0.385, 1.245, -0.01], [0.43, 1.2, -0.09], [0.465, 1.167, -0.155], [0.487, 1.146, -0.198]]), [[0.055, 0.07], [0.068, 0.076], [0.069, 0.073], [0.063, 0.066], [0.058, 0.06], [0.056, 0.058], [0.054, 0.056], [0.05, 0.051], [0.044, 0.045], [0.038, 0.039]], 12, 0.004, 9, [0, 0, 1]);
        if (att) m.encre(t.echarpe, drap(0.5)).tube(X([[0.262, 1.378, 0.022], [0.268, 1.372, 0.0225], [0.292, 1.346, 0.0235], [0.298, 1.34, 0.024]]), [[0.06, 0.063], [0.069, 0.072], [0.068, 0.071], [0.058, 0.061]], 10, [0, 0, 1], false); });
      if (!att) peser(rigide(B[`upperarm_${c}`]), () => m.dans([s * 0.222, 1.438, 0.02], [0, 0, s * 0.72], () => { m.encre(t.gilet, { ...dur, rug: 0.75 }); m.dans([0, -0.05, 0], [0, 0, 0], () => m.tube([[0, 0.13, 0], [0, 0.11, 0], [0, 0.02, 0], [0, 0, 0]], [[0.05, 0.05], [0.078, 0.082], [0.084, 0.088], [0.078, 0.082]], 12, [1, 0, 0], false)); }));
      // coudière ou montre : un peu de relief à l'avant-bras
      peser(rigide(B[`lowerarm_${c}`]), () => { if (!att) m.dans([s * 0.4, 1.25, 0.03], [0.5, s * -0.6, 0], () => m.encre('#1d2127', dur).pave(0, 0, 0, 0.07, 0.095, 0.04, 0.014)); });
    }
    // mains : gants des armes, poignet sur l'os
    const f0 = m.fin; m.fin = false;
    const main = (b: number, os2: number, p: V3, f: () => void) => peser(rigide(b), () => { const r = REPOS[os2]; m.dans([r.z - p[0], r.y - p[1], -r.x - p[2]], [0, 0, 0], f); });
    main(B.hand_r, B.hand_r, POIGNET_D, () => mainDroite(m, camp)); main(B.hand_l, B.hand_l, POIGNET_COUPE, () => mainCoupe(m, camp)); main(POING_G, B.hand_l, POIGNET_POING, () => mainPoing(m, camp, 0)); m.fin = f0;

    // tête : peau entre l'écharpe et le front (attaquants), cagoule (défenseurs)
    const cou: Poids = (_x, y) => [B.head, B.neck_01, k01(1.56, 1.62, y)], tete = rigide(B.head), verre: Fini = { rug: 0.1, metal: 0.7 };
    peser(cou, () => m.encre(att ? '#a5714e' : '#222529', drap(att ? 0.05 : 0.5)).tube([[0, 1.52, 0.004], [0, 1.575, -0.012], [0, 1.6, -0.042], [0, 1.635, -0.048], [0, 1.675, -0.046], [0, 1.72, -0.042], [0, 1.765, -0.037], [0, 1.795, -0.034]], [[0.06, 0.064], [0.058, 0.064], [0.055, 0.076], [0.066, 0.09], [0.0725, 0.095], [0.077, 0.098], [0.071, 0.09], [0.045, 0.058]], 14));
    peser(tete, () => {
      // lunettes de protection, sangle
      m.encre('#17191c', dur).tube([[0, 1.69, -0.044], [0, 1.692, -0.044], [0, 1.712, -0.042], [0, 1.714, -0.042]], [[0.074, 0.096], [0.0805, 0.101], [0.0815, 0.102], [0.076, 0.097]], 14, [1, 0, 0], false);
      m.profil([[-0.118, 1.668], [-0.118, 1.728], [-0.15, 1.73], [-0.156, 1.718], [-0.154, 1.676], [-0.147, 1.668]], -0.071, 0.071, 0.014); m.encre(att ? '#8a5524' : '#35516c', verre).profil([[-0.13, 1.676], [-0.13, 1.721], [-0.156, 1.723], [-0.163, 1.713], [-0.161, 1.685], [-0.153, 1.676]], -0.06, 0.06, 0.013);
      if (att) {
        // écharpe : bas du visage, tête enveloppée, nœud et pan
        m.encre(t.echarpe, drap(1, 0.22)); manchon([[0, 1.565, -0.02], [0, 1.6, -0.046], [0, 1.64, -0.054], [0, 1.676, -0.05]], [[0.072, 0.085], [0.074, 0.096], [0.08, 0.104], [0.076, 0.1]], 7, 0.004, 14, [1, 0, 0], false); if (fin) m.pave(0, 1.655, -0.153, 0.034, 0.04, 0.03, 0.012);
        m.encre('#7c725d', drap(1, 0.3)); manchon([[0, 1.716, -0.04], [0, 1.74, -0.038], [0, 1.775, -0.034], [0, 1.806, -0.03], [0, 1.824, -0.028]], [[0.082, 0.104], [0.089, 0.111], [0.088, 0.108], [0.07, 0.085], [0.03, 0.036]], 8, 0.004, 14); m.dans([0.012, 1.728, 0.083], [0.4, 0.2, 0], () => m.pave(0, 0, 0, 0.05, 0.034, 0.036, 0.013)); for (const s of [-1, 1]) m.dans([s * 0.022, 1.66, 0.085], [-0.14, 0, s * 0.16], () => m.pave(0, 0, 0, 0.032, 0.14, 0.01, 0.003));
      } else {
        // casque : coque, bord, écouteurs, rails, support
        m.encre('#454b52', { rug: 0.72, metal: 0.05, taches: 0.5 }).dans([0, 1.7, -0.038], [-Math.PI / 2, 0, 0], () => m.tour([[0.008, 0.099], [0.008, 0.104], [0.04, 0.107], [0.075, 0.097], [0.1, 0.075], [0.116, 0.042], [0.121, 0]], 18), [1, 1.22, 1]); m.encre('#1f242b', dur);
        for (const s of [-1, 1]) { m.pave(s * 0.092, 1.682, -0.03, 0.036, 0.075, 0.062, 0.014); m.pave(s * 0.104, 1.737, -0.035, 0.012, 0.022, 0.13, 0.004); if (fin) sanglette([[s * 0.083, 1.69, -0.06], [s * 0.066, 1.62, -0.095], [s * 0.02, 1.583, -0.118]], 0.008, 0.003, '#15181c', [0, 0, 1]); } m.encre('#1f242b', dur).pave(0, 1.765, -0.153, 0.042, 0.045, 0.02, 0.005); if (fin) m.encre('#6d7f95', drap(0.4, 0.4)).pave(0, 1.79, 0.075, 0.07, 0.05, 0.02, 0.006);
      }
    });
    const devant = (x: number, r: number): [number, number, number] => { const a = Math.asin(Math.max(-1, Math.min(1, x / 0.24))); return [x, -Math.cos(a) * r, -a]; };
    peser(tronc, () => {
      if (att) {
        // écharpe au cou, gilet léger : bande, bretelles, chargeurs, sacoche, petit sac et couverture roulée
        m.encre(t.echarpe, drap(1, 0.22)); manchon([[0, 1.455, -0.012], [0, 1.49, -0.014], [0, 1.53, -0.012], [0, 1.575, -0.014], [0, 1.6, -0.02]], [[0.115, 0.118], [0.128, 0.13], [0.108, 0.112], [0.096, 0.102], [0.075, 0.084]], 9, 0.006, 16, [1, 0, 0], false); m.dans([0.018, 1.395, -0.158], [-0.12, 0, 0.1], () => m.profil([[-0.008, 0.075], [-0.008, 0.02], [0, -0.1], [0.006, -0.1], [0.012, 0.075]], -0.05, 0.05, 0.004));
        m.encre(t.gilet, sangle); m.tube([[0, 1.13, 0], [0, 1.14, 0], [0, 1.3, -0.004], [0, 1.31, -0.004]], [[0.172, 0.126], [0.187, 0.142], [0.204, 0.15], [0.19, 0.134]], 18, [1, 0, 0], false); for (const s of [-1, 1]) sanglette([[s * 0.1, 1.29, -0.148], [s * 0.112, 1.42, -0.142], [s * 0.115, 1.492, -0.06], [s * 0.112, 1.5, 0.02], [s * 0.1, 1.42, 0.128], [s * 0.07, 1.28, 0.146]], 0.021, 0.006, t.gilet);
        for (let k = 0; k < 4; k++) { const x = -0.123 + k * 0.082, [a, z, r] = devant(x, 0.176); poche(a, 1.205, z, 0.07, 0.145, 0.05, r, k % 2 ? '#4e4537' : '#584e3d'); if (fin) m.dans([a, 1.285, z], [0, r, 0], () => m.encre('#2d2d2e', { rug: 0.4, metal: 0.7 }).pave(0, 0, 0, 0.055, 0.03, 0.024, 0)); }
        poche(-0.205, 1.02, 0.03, 0.05, 0.15, 0.14, 0, '#5c5242'); poche(0, 1.3, 0.19, 0.25, 0.28, 0.11, 0, '#4f4739', false); if (fin) poche(0, 1.24, 0.25, 0.17, 0.13, 0.045, Math.PI, '#584e3d'); m.dans([0, 1.465, 0.185], [0, Math.PI / 2, 0], () => m.encre('#938b79', drap(0.9, 0.2)).tour([[-0.16, 0], [-0.16, 0.05], [-0.155, 0.056], [0.155, 0.056], [0.16, 0.05], [0.16, 0]], 12)); if (fin) for (const s of [-1, 1]) m.dans([s * 0.09, 1.465, 0.185], [0, Math.PI / 2, 0], () => m.encre('#3a2c1e', sangle).tour([[-0.011, 0.058], [-0.009, 0.0605], [0.009, 0.0605], [0.011, 0.058]], 12));
      } else {
        // gilet lourd : coque, col, plastron, chargeurs, pan, dos, radio
        m.encre(t.gilet, { rug: 0.9, metal: 0, plis: 0.22, taches: 0.25 }); manchon([[0, 1.075, -0.002], [0, 1.09, -0.002], [0, 1.2, -0.004], [0, 1.33, -0.006], [0, 1.43, -0.006], [0, 1.495, 0.002], [0, 1.515, 0.004]], [[0.175, 0.13], [0.203, 0.158], [0.209, 0.166], [0.214, 0.17], [0.19, 0.156], [0.135, 0.118], [0.1, 0.09]], 6, 0, 16, [1, 0, 0], false); m.encre('#323b46', drap(0.3, 0.2)).tube([[0, 1.5, 0], [0, 1.505, 0], [0, 1.565, -0.008], [0, 1.57, -0.008]], [[0.085, 0.085], [0.112, 0.112], [0.1, 0.104], [0.08, 0.084]], 14, [1, 0, 0], false);
        m.encre('#2a2e33', sangle).profil([[-0.13, 1.25], [-0.13, 1.44], [-0.178, 1.432], [-0.196, 1.38], [-0.196, 1.25]], -0.125, 0.125, 0.014, 0.012); if (fin) for (let k = 0; k < 3; k++) m.encre('#1e242b', sangle).pave(0, 1.29 + k * 0.042, -0.197, 0.235, 0.014, 0.006, 0);
        for (let k = 0; k < 3; k++) { const x = -0.09 + k * 0.09, [a, z, r] = devant(x, 0.196); poche(a, 1.165, z, 0.08, 0.135, 0.05, r, '#303439'); } for (const s of [-1, 1]) poche(s * 0.208, 1.17, 0.0, 0.05, 0.14, 0.12, 0, '#272b2f');
        poche(0, 1.3, 0.19, 0.27, 0.3, 0.085, 0, '#272b2f', false); if (fin) { poche(-0.06, 1.24, 0.24, 0.11, 0.15, 0.045, Math.PI, '#303439'); poche(0.07, 1.24, 0.24, 0.1, 0.15, 0.045, Math.PI, '#303439'); } m.encre('#15181b', dur).pave(-0.125, 1.41, -0.168, 0.045, 0.1, 0.032, 0.006).tube([[-0.14, 1.45, -0.165], [-0.143, 1.62, -0.15]], [0.0045, 0.003], 6);
        m.encre('#272b2f', sangle).pave(0, 0.955, -0.142, 0.15, 0.15, 0.018, 0.007);
      }
    });
    // étui à la cuisse droite
    peser(rigide(B.thigh_r), () => { m.dans([0.222, 0.83, -0.015], [0.05, 0, 0.1], () => { m.encre('#1c1e21', dur).profil([[-0.045, 0.085], [0.04, 0.085], [0.035, -0.03], [0.018, -0.09], [-0.025, -0.09], [-0.038, -0.02]], -0.02, 0.02, 0.007); if (fin) m.encre('#2b2d31', dur).pave(0, 0.1, 0.02, 0.026, 0.06, 0.04, 0.007); }); });
  });
  const g = m.geometrie(); g.deleteAttribute('aPiece'); g.setAttribute('aOs', new THREE.BufferAttribute(new Uint8Array(os), 4)); return g;
}
