// Mains gantées et manches (T1434), dessinées déjà refermées sur une prise, dans le repère des armes (−z canon, y haut, x droite).
// Mêmes mains pour la vue à la première personne (`fin`) et, allégées, pour les soldats.
import type { Camp } from '@shared/assaut/types';
import type { Mailleur, V3 } from './mailleur';

export const TENUE = {
  attaque: { manche: '#9c6232', taches: 0.5, gant: '#5f4a34', plaque: '#a88a58', paume: '#33261b', veste: '#a8632c', pantalon: '#7e6a4a', echarpe: '#b9a37c', gilet: '#5d4a33', botte: '#4a3422' },
  defense: { manche: '#4f6076', taches: 0.55, gant: '#3b434d', plaque: '#6d7986', paume: '#20252b', veste: '#4d6078', pantalon: '#36414f', echarpe: '#2b333d', gilet: '#272e37', botte: '#1b1d21' },
} as const;
/** Poignets, par rapport au centre de la prise. */
export const POIGNET_D: V3 = [0.03, -0.038, 0.098], POIGNET_COUPE: V3 = [-0.066, -0.066, 0.066], POIGNET_POING: V3 = [-0.04, -0.05, 0.1];

const tissu = { rug: 0.9, metal: 0, plis: 0.45, taches: 0.1 }, cuir = { rug: 0.72, metal: 0, plis: 0.3 }, dur = { rug: 0.5, metal: 0.05 };
function doigt(m: Mailleur, pts: V3[], r: number, t: typeof TENUE[Camp], dos: V3): void {
  const K = pts.length; m.encre(t.gant, tissu, 0.92).tube(pts, pts.map((_, k) => r * (1 - k / K * 0.2) * (k === 1 || k === 2 ? 1.06 : 1)), 8, [0, 1, 0]);
  // bout renforcé et protège-phalange
  const a = pts[K - 2], b = pts[K - 1]; if (!m.fin) return;
  m.encre(t.paume, cuir, 0.85).tube([[a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45, a[2] + (b[2] - a[2]) * 0.45], b], [r * 0.9, r * 0.84], 8, [0, 1, 0]);
  const c = pts[0], d = pts[1], q: V3 = [(c[0] + d[0]) / 2 + dos[0] * r * 0.75, (c[1] + d[1]) / 2 + dos[1] * r * 0.75, (c[2] + d[2]) / 2 + dos[2] * r * 0.75], l: V3 = [(d[0] - c[0]) * 0.3, (d[1] - c[1]) * 0.3, (d[2] - c[2]) * 0.3];
  m.encre(t.plaque, dur).tube([[q[0] - l[0], q[1] - l[1], q[2] - l[2]], [q[0] + l[0], q[1] + l[1], q[2] + l[2]]], [[r * 0.72, r * 0.5], [r * 0.66, r * 0.45]], 8, [0, 1, 0]);
}
/** Main droite refermée sur une poignée verticale ; `detente` : l'index est sur la détente, sinon il serre aussi. `gros` : rayon de la prise (gauche par-dessus la droite). */
export function mainDroite(m: Mailleur, camp: Camp, detente = true, gros = 0): void {
  const t = TENUE[camp], g = gros;
  if (!m.fin) {
    // au loin et sur les soldats : paume, trois doigts d'un bloc, index, pouce
    m.encre(t.gant, tissu).tube([[0.031 + g, -0.038, 0.1], [0.037 + g, -0.036, 0.04], [0.037 + g, -0.035, -0.008]], [[0.03, 0.024], [0.042, 0.02], [0.04, 0.013]], 10, [0, 1, 0]);
    m.tube([[0.04 + g, -0.048, 0.002], [0.03 + g, -0.05, -0.022], [-0.004, -0.052, -0.026], [-0.026 - g, -0.05, 0.004]], [[0.03, 0.012], [0.03, 0.011], [0.029, 0.011], [0.026, 0.009]], 8, [0, 1, 0]).tube([[0.038, -0.007, -0.008], [0.03, -0.005, -0.05], [0, -0.008, -0.061]], [0.0105, 0.0105, 0.009], 6).tube([[0.026, -0.02, 0.06], [-0.01, -0.002, 0.036], [-0.026, -0.008, -0.022]], [0.017, 0.013, 0.01], 6); return;
  }
  m.encre(t.gant, tissu).tube([[0.031 + g, -0.038, 0.1], [0.033 + g, -0.037, 0.078], [0.037 + g, -0.036, 0.045], [0.038 + g, -0.036, 0.012], [0.037 + g, -0.035, -0.012]], [[0.029, 0.023], [0.031, 0.022], [0.039, 0.0185], [0.042, 0.0165], [0.039, 0.0115]], 12, [0, 1, 0]);
  // éminence du pouce, puis pouce couché sur le flanc gauche
  m.encre(t.paume, cuir, 0.9).tube([[0.028 + g, -0.03, 0.075], [0.021 + g, -0.012, 0.05], [0.008, -0.004, 0.04 + g]], [0.018, 0.018, 0.0135], 9);
  m.encre(t.gant, tissu).tube([[0.014 + g, -0.008, 0.045 + g], [-0.006, -0.002, 0.038 + g], [-0.022 - g, -0.003, 0.018], [-0.0265 - g, -0.006, -0.008], [-0.026 - g, -0.01, -0.03]], [0.013, 0.0122, 0.0112, 0.0102, 0.0088], 9);
  for (let k = detente ? 1 : 0; k < 4; k++) {
    const y = [-0.008, -0.029, -0.05, -0.0695][k], s = -y * 0.2, r = [0.0102, 0.0104, 0.0099, 0.0088][k];
    doigt(m, [[0.038 + g, y, -0.006 + s], [0.0335 + g, y - 0.001, -0.029 + s - g], [0.007, y - 0.002, -0.0365 + s - g], [-0.0175 - g, y - 0.002, -0.029 + s - g], [-0.0255 - g, y - 0.002, -0.007 + s]], r, t, [0.8, 0, -0.6]);
  }
  if (detente) doigt(m, [[0.038, -0.007, -0.008], [0.0335, -0.006, -0.036], [0.0235, -0.005, -0.056], [0.005, -0.007, -0.0615], [-0.004, -0.009, -0.06]], 0.0097, t, [1, 0, 0]);
  if (m.fin) {
    // coque des articulations, dos matelassé, patte de serrage
    m.encre(t.plaque, dur).tube([[0.0505 + g, 0.0, -0.007], [0.054 + g, -0.022, -0.006], [0.054 + g, -0.046, -0.001], [0.049 + g, -0.07, 0.006]], [[0.012, 0.0065], [0.0125, 0.0075], [0.0125, 0.0075], [0.011, 0.006]], 10, [0, 0, 1]);
    for (let k = 0; k < 3; k++) m.encre(t.paume, cuir, 0.9).tube([[0.0545 + g, -0.014 - k * 0.021, 0.024], [0.0535 + g, -0.016 - k * 0.019, 0.058]], [[0.008, 0.0035], [0.0065, 0.003]], 8, [0, 1, 0]);
  }
  m.encre(t.paume, cuir).tube([[0.0315 + g, -0.038, 0.076], [0.031 + g, -0.038, 0.096]], [[0.0335, 0.0262], [0.0325, 0.0262]], 14, [0, 1, 0]); if (m.fin) m.encre(t.plaque, dur).pave(0.058 + g, -0.038, 0.086, 0.006, 0.026, 0.013, 0.002);
}
/** Main gauche en coupe sous un garde-main. */
export function mainCoupe(m: Mailleur, camp: Camp): void {
  const t = TENUE[camp], cote: V3 = [0.55, 0, 0.83];
  if (!m.fin) {
    m.encre(t.gant, tissu).tube([[-0.066, -0.066, 0.066], [-0.03, -0.051, 0.026], [0.009, -0.043, -0.002]], [[0.029, 0.023], [0.04, 0.019], [0.039, 0.013]], 10, cote);
    m.tube([[0.004, -0.0435, -0.004], [0.027, -0.037, -0.006], [0.038, -0.015, -0.008], [0.03, 0.013, -0.009]], [[0.04, 0.012], [0.041, 0.011], [0.04, 0.011], [0.036, 0.009]], 8, [0, 0, 1]).tube([[-0.05, -0.044, 0.04], [-0.04, -0.014, 0.006], [-0.034, 0.008, -0.034]], [0.017, 0.012, 0.009], 6); return;
  }
  m.encre(t.gant, tissu).tube([[-0.066, -0.066, 0.066], [-0.052, -0.06, 0.05], [-0.032, -0.051, 0.028], [-0.01, -0.045, 0.008], [0.009, -0.042, -0.001]], [[0.028, 0.022], [0.03, 0.021], [0.037, 0.0175], [0.04, 0.0155], [0.037, 0.0115]], 12, cote);
  m.encre(t.paume, cuir, 0.9).tube([[-0.052, -0.05, 0.048], [-0.043, -0.036, 0.03], [-0.039, -0.022, 0.012]], [0.0165, 0.0155, 0.0125], 9);
  m.encre(t.gant, tissu).tube([[-0.043, -0.032, 0.024], [-0.0395, -0.014, 0.006], [-0.036, 0.0, -0.014], [-0.0335, 0.009, -0.034]], [0.0125, 0.0115, 0.0105, 0.009], 9);
  for (let k = 0; k < 4; k++) { const z = [-0.037, -0.0155, 0.006, 0.026][k], r = [0.0101, 0.0104, 0.0099, 0.0088][k]; doigt(m, [[0.004, -0.0435, z + 0.004], [0.0265, -0.038, z], [0.0385, -0.018, z - 0.002], [0.0365, 0.003, z - 0.003], [0.0285, 0.015, z - 0.003]], r, t, [0.5, -0.85, 0]); }
  if (m.fin) { m.encre(t.plaque, dur).tube([[0.012, -0.0545, -0.039], [0.015, -0.0575, -0.016], [0.013, -0.0575, 0.008], [0.006, -0.0545, 0.03]], [[0.0115, 0.006], [0.012, 0.007], [0.012, 0.007], [0.0105, 0.006]], 10, [1, 0, 0]); }
  m.encre(t.paume, cuir).tube([[-0.051, -0.06, 0.05], [-0.064, -0.065, 0.064]], [[0.0325, 0.025], [0.0315, 0.0255]], 14, cote);
}
/** Main gauche refermée (par-dessus la droite au pistolet, sur une poignée avant ou un chargeur). */
export function mainPoing(m: Mailleur, camp: Camp, gros = 0.004): void { m.dans([0, 0, 0], [0, 0, 0], () => mainDroite(m, camp, false, gros), [-1, 1, 1]); }
/** Avant-bras : du poignet (origine) vers le coude, le long de +z. */
export function avantBras(m: Mailleur, camp: Camp): void {
  const t = TENUE[camp], n = m.fin ? 17 : 5, pts: V3[] = [], ray: [number, number][] = [];
  for (let k = 0; k < n; k++) { const u = k / (n - 1), pli = m.fin ? (k % 2 ? 0.0028 : -0.0014) * (1 - u * 0.5) + Math.sin(k * 2.3) * 0.0016 : 0; pts.push([Math.sin(k * 1.7) * 0.0012, Math.cos(k * 1.3) * 0.0015 - u * 0.006, -0.006 + u * 0.33]); ray.push([0.0365 + u * 0.02 + pli, 0.0335 + u * 0.021 + pli]); }
  m.encre(t.manche, { rug: 0.95, metal: 0, plis: 1, taches: t.taches }); m.grain = 2.2; m.tube(pts, ray, 16, [1, 0, 0], false); m.grain = 3;
  m.encre(t.manche, { rug: 0.95, metal: 0, plis: 0.5, taches: 0.1 }, 0.8).tube([[0, 0, -0.012], [0, 0, -0.008], [0, 0, 0.018], [0, 0, 0.022]], [[0.034, 0.031], [0.0395, 0.0365], [0.0405, 0.0375], [0.036, 0.033]], 16, [1, 0, 0], false);
  if (m.fin && camp === 'defense') m.encre(t.plaque, { rug: 0.9, metal: 0, plis: 0.3 }).pave(0, 0.0385, 0.005, 0.03, 0.006, 0.024, 0.002);
  if (m.fin && camp === 'attaque') m.encre(t.echarpe, { rug: 0.95, metal: 0, plis: 0.7 }).tube([[0, -0.001, 0.05], [0, -0.001, 0.056], [0, -0.001, 0.078], [0, -0.001, 0.084]], [[0.038, 0.035], [0.0435, 0.041], [0.0445, 0.042], [0.04, 0.037]], 16, [1, 0, 0], false);
}
