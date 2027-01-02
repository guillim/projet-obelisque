// Les armes de l'Assaut (T1434), dessins originaux sans marque ni modèle réel. Repère d'une arme : −z vers le canon, y en haut, x à droite,
// origine en haut de la poignée, là où se loge la paume. Pièces : 0 fixe, 1 chargeur, 2 culasse, glissière ou pompe. Mètres.
import type { ObjetId } from '@shared/assaut/types';
import { Mailleur, type Fini, type V3 } from './mailleur';
import { dessinerGrenades } from './armes-petites';

export type PriseGauche = 'coupe' | 'poing' | 'libre';
export interface PlanArme {
  dessin(m: Mailleur): void;
  /** Bout du canon (y, z). */
  bouche: readonly [number, number];
  /** Ligne de mire (hauteur) et recul de l'œil derrière l'origine, arme épaulée. */
  visee: readonly [number, number];
  /** Plaque de couche (y, z) : au creux de l'épaule ; null pour une arme tenue à bout de bras. */
  epaule: readonly [number, number] | null;
  /** Main gauche : sorte de prise et centre. */
  gauche: PriseGauche; prise: V3;
  /** Chargeur (centre du bas, pour la main) ; course de la culasse (m) ; fenêtre d'éjection. */
  chargeur: V3; course: number; ejection: V3;
  /** Recul à l'image : pas en arrière (m) et cabrage (rad). */
  recul: readonly [number, number];
}

const vmat: Fini = { rug: 0.56, metal: 0.45 };
export const ACIER: Fini = { rug: 0.44, metal: 0.95 }, BRONZE: Fini = { rug: 0.42, metal: 0.9 }, MAT: Fini = { rug: 0.55, metal: 0.8 }, POLY: Fini = { rug: 0.66, metal: 0 }, GOMME: Fini = { rug: 0.85, metal: 0 }, BOIS: Fini = { rug: 0.48, metal: 0, taches: 0.5 }, PEINT: Fini = { rug: 0.62, metal: 0.32, taches: 0.1 };
const bleui = '#35363a', noir = '#242527', bois = '#5d4230', boisFonce = '#4a3324', sable = '#8c7b60', ardoise = '#3c4044', olive = '#50543f', laiton = '#c9a24a';

const coque = (m: Mailleur, pts: [number, number][], l: number, b = 0.003, coin = 0.006) => m.profil(pts, -l / 2, l / 2, b, coin);
/** Détente et pontet. */
function pontet(m: Mailleur, z0: number, z1: number, y: number, bas: number, teinte = bleui): void {
  m.encre(teinte, MAT, 0.8).tube([[0, y + 0.004, z1], [0, bas + 0.008, z1 - 0.003], [0, bas, z1 - 0.014], [0, bas, z0 + 0.016], [0, bas + 0.01, z0 + 0.003], [0, y + 0.004, z0]], [0, 1, 2, 3, 4, 5].map(() => [0.0055, 0.0017] as const), 6, [1, 0, 0], false);
  m.encre('#1d1f22', ACIER, 0.75).tube([[0, y, z1 - 0.027], [0, y - 0.012, z1 - 0.027], [0, y - 0.024, z1 - 0.033]], [[0.0035, 0.003], [0.0035, 0.0025], [0.003, 0.002]], 6);
}
/** Poignée pistolet quadrillée, inclinée vers l'arrière ; `h` hauteur. */
function poignee(m: Mailleur, h: number, l: number, hex: string, f: Fini, creux = 0.006): void {
  m.encre(hex, f); m.profil([[0.02, 0.022], [0.021, 0.002], [0.029, -0.02], [0.033 + h * 0.08, -h * 0.55], [0.036 + h * 0.2, -h], [-0.006 + h * 0.2, -h - 0.004], [-0.022 + h * 0.1, -h * 0.62], [-0.019 + creux * 0.5, -h * 0.38], [-0.024, -h * 0.14], [-0.02, 0.02]], -l / 2, l / 2, l * 0.27);
  if (m.fin) { m.ao(0.72); for (let k = 0; k < 6; k++) { const y = -0.024 - k * (h - 0.036) / 6; m.pave(0, y, 0.011 - y * 0.2, l + 0.0016, 0.004, 0.03, 0.0008); } }
}
/** Petites pièces du flanc : vis fendues, goupilles, renforts ; chacune (z, y, rayon). */
const vis = (m: Mailleur, x: number, l: readonly V3[], hex = '#4a4b4d'): void => { m.encre(hex, ACIER, 0.9); for (const [z, y, r] of l) m.axe(z, y, r, x); };
/** Anneau de sangle au flanc gauche. */
function anneau(m: Mailleur, x: number, y: number, z: number): void { if (m.fin) m.encre(noir, ACIER, 0.85).tube([[x, y + 0.006, z], [x - 0.007, y + 0.005, z], [x - 0.0095, y - 0.004, z], [x - 0.007, y - 0.014, z], [x, y - 0.0145, z]], [0.0014, 0.0014, 0.0014, 0.0014, 0.0014], 6).pave(x, y - 0.004, z, 0.003, 0.014, 0.01, 0.0008); }
/** Lunette : corps, bagues, tourelles, verre. */
function lunette(m: Mailleur, y: number, z: number, L: number, r: number): void {
  m.encre('#2a2c30', { rug: 0.42, metal: 0.55 }).tour([[z - L / 2, 0], [z - L / 2, r * 1.2], [z - L / 2, r * 1.55], [z - L * 0.26, r * 1.55], [z - L * 0.15, r], [z + L * 0.22, r], [z + L * 0.28, r * 1.3], [z + L * 0.34, r * 1.3], [z + L * 0.345, r * 1.38], [z + L * 0.4, r * 1.38], [z + L * 0.405, r * 1.3], [z + L * 0.49, r * 1.3], [z + L / 2, r * 1.24], [z + L / 2, r * 1.08], [z + L * 0.42, r * 1.02]], 24, 0, y);
  m.tour([[z - 0.014, 0], [z - 0.014, r * 1.5], [z + 0.018, r * 1.5], [z + 0.018, 0]], 16, 0, y);
  m.dans([0, y, z + 0.002], [-Math.PI / 2, 0, 0], () => m.tour([[r, r * 0.9], [r * 2.3, r * 0.9], [r * 2.4, r * 0.78], [r * 2.4, 0]], 14)).dans([0, y, z + 0.002], [0, -Math.PI / 2, 0], () => m.tour([[r, r * 0.85], [r * 2.2, r * 0.85], [r * 2.3, r * 0.7], [r * 2.3, 0]], 14));
  if (m.fin) { m.encre('#1c1d1f', MAT, 0.8); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, c = Math.cos(a) * r, q = Math.sin(a) * r; m.pave(c * 0.9, y + r * 2, z + 0.002 + q * 0.9, 0.0016, r * 0.5, 0.0016, 0.0003); } }
  m.encre('#1d2a3a', { rug: 0.2, metal: 0.7 }).tour([[z - L * 0.47, 0], [z - L * 0.47, r * 1.5]], 20, 0, y).tour([[z + L * 0.44, r * 1.15], [z + L * 0.445, 0]], 18, 0, y);
  for (const q of [-0.045, 0.045]) m.encre('#33363b', MAT).profil([[z + q - 0.011, y - r * 1.35], [z + q + 0.011, y - r * 1.35], [z + q + 0.011, y + r * 0.5], [z + q - 0.011, y + r * 0.5]], -r * 1.22, r * 1.22, 0.002).pave(0, y - r * 1.7, z + q, 0.024, 0.016, 0.024), vis(m, r * 1.22, [[z + q - 0.006, y - r * 0.5, 0.0024], [z + q + 0.006, y - r * 0.5, 0.0024]]);
}
/** Mire avant à oreilles et œilleton arrière. */
function mires(m: Mailleur, y: number, zAv: number, zAr: number, yMire: number): void {
  m.encre(noir, MAT).pave(0, (y + yMire) / 2 - 0.004, zAv, 0.014, yMire - y - 0.006, 0.014, 0.002).tube([[0, yMire - 0.012, zAv], [0, yMire, zAv]], [0.0013, 0.001], 6);
  for (const s of [-1, 1]) m.profil([[zAv - 0.006, yMire - 0.014], [zAv + 0.006, yMire - 0.014], [zAv + 0.003, yMire + 0.005], [zAv - 0.003, yMire + 0.005]], s * 0.0075 - 0.0013, s * 0.0075 + 0.0013, 0.0005);
  m.pave(0, (y + yMire) / 2 - 0.006, zAr, 0.022, yMire - y - 0.004, 0.02, 0.002); for (const s of [-1, 1]) m.pave(s * 0.0066, yMire - 0.004, zAr, 0.0075, 0.011, 0.006, 0.001);
}
const flute = (m: Mailleur, y: number, z: number, L: number, r: number) => { m.encre('#2b2d31', ACIER).tour([[z - L, r * 0.45], [z - L, r * 0.9], [z - L + 0.003, r], [z, r], [z, 0]], 14, 0, y); if (m.fin) { m.encre('#0c0c0d', MAT, 0.3); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) m.pave(s * r * 0.9, y, z - L * (0.25 + k * 0.23), r * 0.35, r * 0.8, L * 0.1, 0.0004); } };

/** Fusil d'assaut des attaquants : tôle bleuie, bois huilé, grand chargeur courbe. */
function assaut(m: Mailleur): void {
  m.encre(bleui, ACIER); coque(m, [[-0.225, 0.014], [0.055, 0.014], [0.062, 0.03], [0.062, 0.068], [-0.225, 0.068]], 0.034, 0.003);
  coque(m, [[-0.16, 0.064], [0.058, 0.064], [0.056, 0.078], [0.03, 0.09], [-0.15, 0.09], [-0.165, 0.08]], 0.03, 0.006, 0.01);
  if (m.fin) { m.ao(0.8); for (let k = 0; k < 6; k++) m.pave(0, 0.0905, 0.022 - k * 0.026, 0.022, 0.003, 0.008, 0.001); m.ao(0.4).pave(0.0145, 0.074, -0.075, 0.004, 0.016, 0.085, 0.001); m.ao(1); }
  for (const z of [-0.2, -0.085, 0.04]) m.axe(z, 0.032, 0.0042, 0.017); m.axe(0.012, 0.027, 0.006, 0.017);
  m.encre('#30343a', ACIER).profil([[-0.07, 0.052], [0.024, 0.048], [0.024, 0.06], [-0.07, 0.06]], 0.0165, 0.0195, 0.0008);
  poignee(m, 0.098, 0.03, boisFonce, BOIS); pontet(m, -0.088, -0.02, 0.014, -0.03);
  // flanc : rivets, platine de rail, renfort embouti, sélecteur, bouton d'arrêt
  if (m.fin) {
    vis(m, 0.017, [[-0.212, 0.03, 0.0028], [-0.198, 0.056, 0.0028], [-0.16, 0.022, 0.0026], [0.03, 0.056, 0.0028], [0.05, 0.038, 0.003], [-0.045, 0.024, 0.0026]]);
    m.encre(bleui, ACIER).pave(0, 0.0655, -0.08, 0.0362, 0.003, 0.28, 0.0008).pave(-0.0185, 0.044, -0.03, 0.0035, 0.015, 0.1, 0.001); vis(m, 0.0202, [[-0.066, 0.044, 0.0034], [0.006, 0.044, 0.0034]]);
    m.ao(0.5).pave(0, 0.036, -0.14, 0.0346, 0.018, 0.05, 0.0012); m.ao(1).pave(0, 0.0345, -0.14, 0.0352, 0.009, 0.036, 0.001);
    m.encre('#55565a', ACIER).tour([[0.054, 0.006], [0.063, 0.006], [0.0655, 0.0045], [0.0655, 0]], 12, 0, 0.0775).pave(0.0205, 0.046, -0.052, 0.004, 0.005, 0.014, 0.001);
    m.encre(noir, MAT).pave(0, 0.0925, -0.176, 0.026, 0.008, 0.05, 0.0015).pave(0, 0.0985, -0.166, 0.014, 0.006, 0.05, 0.001).pave(0, 0.1, -0.15, 0.019, 0.0055, 0.008, 0.001); m.ao(0.6); for (let k = 0; k < 4; k++) m.pave(0, 0.1018, -0.185 + k * 0.009, 0.0135, 0.0014, 0.0012, 0);
    m.encre('#3a3b3e', ACIER).pave(0, 0.067, 0.082, 0.015, 0.003, 0.056, 0.0008); for (const z of [0.068, 0.098]) m.dans([0, 0.0684, z], [-Math.PI / 2, 0, 0], () => m.tour([[0, 0.0036], [0.0008, 0.0036], [0.0012, 0.0026], [0.0003, 0.002], [0.0003, 0]], 10));
  }
  anneau(m, -0.019, 0.045, -0.398); anneau(m, -0.017, 0.0, 0.2);
  // crosse de bois et plaque
  m.encre(bois, BOIS); m.fil = 0.12; coque(m, [[0.056, 0.062], [0.056, 0.024], [0.14, -0.002], [0.292, -0.062], [0.3, 0.045], [0.18, 0.056]], 0.031, 0.01, 0.01);
  m.encre('#2d2f33', MAT); coque(m, [[0.292, -0.064], [0.304, -0.066], [0.31, 0.05], [0.299, 0.054]], 0.034, 0.004);
  // garde-main à ouïes, tube des gaz
  m.encre(bois, BOIS); m.fil = 0.12; coque(m, [[-0.225, 0.022], [-0.235, 0.014], [-0.36, 0.018], [-0.405, 0.028], [-0.405, 0.052], [-0.225, 0.052]], 0.042, 0.011, 0.008);
  coque(m, [[-0.24, 0.066], [-0.24, 0.09], [-0.39, 0.088], [-0.39, 0.064]], 0.032, 0.009, 0.006);
  m.encre('#0e0e0f', MAT, 0.25); for (let k = 0; k < 3; k++) m.pave(0, 0.059, -0.27 - k * 0.045, 0.0365, 0.008, 0.03, 0.001);
  m.encre(bleui, ACIER).tour([[-0.6, 0.0035], [-0.6, 0.0078], [-0.4, 0.0088], [-0.22, 0.0095]], 14, 0, 0.052).tour([[-0.465, 0], [-0.465, 0.009], [-0.385, 0.009]], 12, 0, 0.078);
  m.pave(0, 0.062, -0.452, 0.019, 0.042, 0.028).pave(0, 0.04, -0.408, 0.03, 0.02, 0.014); flute(m, 0.052, -0.595, 0.055, 0.012); m.tube([[0, 0.036, -0.44], [0, 0.036, -0.58]], [0.0024, 0.0024], 6);
  mires(m, 0.06, -0.545, -0.19, 0.106); m.encre(bleui, ACIER).pave(0, 0.066, -0.545, 0.02, 0.034, 0.022);
  // chargeur courbe nervuré
  m.piece(1).encre('#3a3632', { rug: 0.5, metal: 0.6 }); const arc = (d: number): [number, number][] => Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [-0.128 + d - t * 0.016 - t * t * 0.072, 0.02 - t * 0.198 + d * t * 0.42]; });
  m.profil([...arc(0.031), ...arc(-0.031).reverse()], -0.0125, 0.0125, 0.003); m.ao(0.7); if (m.fin) for (const d of [-0.012, 0.01]) m.profil([...arc(d + 0.003).slice(1, 6), ...arc(d - 0.003).slice(1, 6).reverse()], -0.0138, 0.0138, 0.001);
  m.dans([0, -0.182, -0.213], [-0.5, 0, 0], () => m.pave(0, 0, 0, 0.029, 0.009, 0.07));
  m.piece(2).encre('#b4b6b8', ACIER).pave(0.014, 0.0745, -0.06, 0.004, 0.012, 0.07, 0.001).tube([[0.012, 0.072, -0.085], [0.036, 0.074, -0.087]], [0.0045, 0.0052], 8); m.piece(0);
}
/** Carabine des défenseurs : polymère ardoise, rails, viseur à point, crosse réglable. */
function carabine(m: Mailleur): void {
  m.encre(ardoise, PEINT); coque(m, [[-0.175, 0.02], [-0.16, -0.012], [-0.095, -0.016], [-0.09, 0.012], [0.03, 0.012], [0.05, 0.03], [0.05, 0.046], [-0.175, 0.046]], 0.027, 0.003, 0.004);
  coque(m, [[-0.185, 0.043], [0.052, 0.043], [0.05, 0.08], [-0.185, 0.08]], 0.03, 0.004, 0.005);
  m.encre(noir, MAT, 0.5).pave(0.0145, 0.062, -0.075, 0.003, 0.016, 0.062, 0.001); m.encre('#3b434b', PEINT).profil([[-0.045, 0.05], [-0.033, 0.05], [-0.03, 0.074], [-0.045, 0.07]], 0.013, 0.021, 0.002);
  for (const [z, y] of [[-0.16, 0.034], [0.036, 0.032], [-0.02, 0.027]]) m.axe(z, y, 0.0035, 0.0135); m.encre('#6d757c', ACIER).tube([[-0.0135, 0.027, -0.002], [-0.018, 0.027, -0.002]], [0.005, 0.005], 8).pave(-0.0185, 0.03, 0.006, 0.004, 0.006, 0.02, 0.0015);
  poignee(m, 0.1, 0.029, '#27292b', POLY); pontet(m, -0.084, -0.02, 0.012, -0.03, '#27292b');
  // tube et crosse réglable
  m.encre(noir, MAT).tour([[0.045, 0.0165], [0.056, 0.0165], [0.058, 0.0135], [0.2, 0.0135], [0.2, 0]], 14, 0, 0.05);
  m.encre('#2b2d30', POLY); coque(m, [[0.1, 0.072], [0.1, 0.036], [0.135, 0.026], [0.2, -0.045], [0.25, -0.055], [0.258, 0.07], [0.16, 0.076]], 0.034, 0.008, 0.01); m.encre('#1f2225', GOMME); coque(m, [[0.25, -0.058], [0.266, -0.056], [0.272, 0.066], [0.257, 0.072]], 0.033, 0.005);
  m.encre('#14161a', POLY, 0.4); coque(m, [[0.18, 0.004], [0.232, -0.03], [0.236, 0.016], [0.19, 0.022]], 0.0352, 0.001);
  // garde-main octogonal à fentes, rails
  m.encre(ardoise, PEINT); m.dans([0, 0.057, 0], [0, 0, Math.PI / 8], () => m.tour([[-0.425, 0.012], [-0.425, 0.0235], [-0.421, 0.0262], [-0.19, 0.0262], [-0.186, 0.024], [-0.186, 0.01]], m.fin ? 8 : 12));
  m.encre('#101114', MAT, 0.3); for (let k = 0; k < 5; k++) { for (const s of [-1, 1]) m.pave(s * 0.0236, 0.057, -0.22 - k * 0.041, 0.0022, 0.009, 0.029, 0.0008); m.pave(0, 0.0332, -0.22 - k * 0.041, 0.009, 0.0022, 0.029, 0.0008); }
  m.encre('#2b2f34', MAT).rail(-0.42, 0.045, 0.083); m.encre('#383e44', MAT).tour([[-0.55, 0.0035], [-0.55, 0.0075], [-0.42, 0.0085]], 14, 0, 0.057); flute(m, 0.057, -0.545, 0.046, 0.0115); m.pave(0, 0.064, -0.448, 0.018, 0.026, 0.022);
  // poignée avant courte
  m.encre('#27292b', POLY); coque(m, [[-0.305, 0.031], [-0.345, 0.031], [-0.338, -0.006], [-0.326, -0.03], [-0.3, -0.026], [-0.31, 0.004]], 0.026, 0.007);
  // lampe au flanc, sélecteur, arrêtoir, renflement de la culasse, sangle, écrou du tube
  if (m.fin) {
    m.encre('#1f2123', vmat).tour([[-0.415, 0.0085], [-0.415, 0.0125], [-0.39, 0.0125], [-0.382, 0.0105], [-0.33, 0.0105], [-0.327, 0.009], [-0.327, 0]], 14, -0.0385, 0.066).pave(-0.03, 0.062, -0.358, 0.014, 0.01, 0.028, 0.0015); m.encre('#5d6a74', { rug: 0.2, metal: 0.6 }).tour([[-0.412, 0], [-0.412, 0.0095]], 14, -0.0385, 0.066); m.encre('#151617', GOMME).tube([[-0.0385, 0.068, -0.327], [-0.034, 0.074, -0.3], [-0.026, 0.08, -0.27], [-0.017, 0.086, -0.25]], [0.0018, 0.0018, 0.0018, 0.0018], 6);
    m.encre(ardoise, PEINT).pave(0.0165, 0.064, -0.01, 0.006, 0.013, 0.02, 0.0025); vis(m, 0.0152, [[-0.17, 0.064, 0.0026], [0.03, 0.064, 0.0026], [-0.115, 0.053, 0.0024]]); vis(m, 0.0137, [[-0.105, 0.024, 0.0026], [-0.06, 0.022, 0.0024]]);
    m.encre('#5b5f63', ACIER).pave(-0.0152, 0.034, -0.082, 0.003, 0.02, 0.008, 0.001).pave(0.0148, 0.02, -0.088, 0.003, 0.01, 0.01, 0.001); m.encre(ardoise, PEINT).pave(0, 0.0445, -0.07, 0.0312, 0.0022, 0.235, 0.0006);
    m.encre(noir, MAT).tour([[0.05, 0.0185], [0.0565, 0.0185], [0.0565, 0.014]], 12, 0, 0.05).tour([[0.0595, 0.0138], [0.0595, 0.0168], [0.068, 0.0168], [0.068, 0.0138]], 14, 0, 0.05); m.ao(0.6); for (let k = 0; k < 4; k++) m.pave(0, 0.0365, 0.105 + k * 0.012, 0.007, 0.0022, 0.005, 0);
    m.encre('#202224', MAT).pave(0, 0.0925, -0.385, 0.019, 0.009, 0.03, 0.0015).tube([[0, 0.098, -0.39], [0, 0.109, -0.389]], [0.0016, 0.0013], 6); for (const q of [-1, 1]) m.pave(q * 0.0068, 0.103, -0.389, 0.0022, 0.016, 0.009, 0.0006);
  }
  anneau(m, -0.0175, 0.05, 0.061);
  // viseur à point : capot ouvert, deux vitres
  const vis2: Fini = { rug: 0.58, metal: 0.35 }; m.encre('#202224', vis2).pave(0, 0.0905, -0.056, 0.03, 0.009, 0.064, 0.002).pave(0.0185, 0.0905, -0.056, 0.008, 0.011, 0.026, 0.002).pave(0, 0.0965, -0.056, 0.036, 0.006, 0.05, 0.002);
  m.tube([[-0.0178, 0.097, -0.06], [-0.0178, 0.127, -0.06], [-0.0165, 0.1325, -0.06], [-0.0115, 0.1365, -0.06], [0.0115, 0.1365, -0.06], [0.0165, 0.1325, -0.06], [0.0178, 0.127, -0.06], [0.0178, 0.097, -0.06]], Array.from({ length: 8 }, () => [0.018, 0.0017] as const), 8, [0, 0, 1], false);
  vis(m, 0.0195, [[-0.047, 0.101, 0.0026]]); if (m.fin) m.encre('#37393c', ACIER).dans([0.0225, 0.0905, -0.056], [0, Math.PI / 2, 0], () => m.tour([[-0.002, 0.0065], [0.0035, 0.0065], [0.0042, 0.0055], [0.0042, 0]], 12)).dans([0, 0.139, -0.056], [-Math.PI / 2, 0, 0], () => m.tour([[-0.003, 0.0055], [0.001, 0.0055], [0.0016, 0.0045], [0.0016, 0]], 12));
  m.encre('#ff2010', POLY); { const a = [[-0.0009, -0.0009], [0.0009, -0.0009], [0.0009, 0.0009], [-0.0009, 0.0009]].map(([x, y]) => m.som(x, 0.119 + y, -0.07, 0, 0, 1)); m.quad(a[0], a[1], a[2], a[3]); }
  // chargeur à fenêtre, levier d'armement
  m.piece(1).encre('#2c2f32', POLY); const c = (d: number): [number, number][] => Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [-0.127 + d - t * 0.006 - t * t * 0.03, 0 - t * 0.155 + d * t * 0.2]; });
  m.profil([...c(0.029), ...c(-0.029).reverse()], -0.0115, 0.0115, 0.003); m.ao(0.7); if (m.fin) for (let k = 0; k < 4; k++) m.dans([0, -0.05 - k * 0.022, -0.131 - k * 0.006], [0.1 + k * 0.03, 0, 0], () => m.pave(0, 0, 0, 0.0245, 0.004, 0.05, 0.0008)); m.encre('#262a2e', GOMME); m.dans([0, -0.158, -0.163], [-0.3, 0, 0], () => m.pave(0, 0, 0, 0.027, 0.011, 0.066));
  m.piece(2).encre('#8d9297', ACIER).pave(0.0148, 0.062, -0.075, 0.003, 0.0125, 0.058, 0.0008); m.encre(noir, MAT).profil([[0.05, 0.0765], [0.06, 0.0765], [0.0615, 0.0815], [0.05, 0.0815]], -0.0155, 0.0155, 0.0018, 0.002).pave(-0.019, 0.079, 0.05, 0.006, 0.0065, 0.013, 0.001); m.piece(0);
}
/** Pistolet-mitrailleur compact, carcasse sable, crosse squelette repliable. */
function pm(m: Mailleur): void {
  m.encre(sable, { ...POLY, taches: 0.1 }); coque(m, [[-0.2, 0.012], [0.03, 0.012], [0.05, 0.03], [0.05, 0.05], [-0.25, 0.05], [-0.25, 0.026]], 0.032, 0.005, 0.006); coque(m, [[-0.155, 0.014], [-0.095, 0.014], [-0.097, -0.03], [-0.15, -0.03]], 0.029, 0.004);
  m.encre('#2b2d30', MAT); coque(m, [[-0.27, 0.047], [0.052, 0.047], [0.05, 0.082], [-0.262, 0.082]], 0.034, 0.006, 0.006); m.encre('#101113', MAT, 0.35).pave(0.0165, 0.066, -0.08, 0.003, 0.014, 0.05, 0.0008);
  for (const [z, y] of [[-0.225, 0.038], [0.03, 0.036], [-0.012, 0.03]]) m.axe(z, y, 0.004, 0.016);
  poignee(m, 0.095, 0.03, sable, POLY); pontet(m, -0.084, -0.02, 0.012, -0.03, sable);
  m.encre('#2b2d30', MAT).tour([[-0.318, 0.0045], [-0.318, 0.0095], [-0.265, 0.0105]], 14, 0, 0.066); m.encre('#26282c', MAT).tour([[-0.333, 0.006], [-0.333, 0.0135], [-0.316, 0.0145], [-0.312, 0.01]], 14, 0, 0.066).rail(-0.24, 0.03, 0.084); mires(m, 0.086, -0.225, 0.008, 0.106);
  m.encre(sable, POLY); coque(m, [[-0.205, 0.016], [-0.243, 0.022], [-0.248, -0.03], [-0.236, -0.056], [-0.212, -0.056], [-0.212, -0.016]], 0.027, 0.008);
  if (m.fin) { vis(m, 0.017, [[-0.24, 0.066, 0.0028], [-0.18, 0.066, 0.0028], [0.035, 0.066, 0.003], [-0.125, 0.058, 0.0024]]); m.encre('#55585c', ACIER).pave(-0.0172, 0.031, -0.004, 0.004, 0.005, 0.016, 0.001).pave(-0.0158, 0.022, -0.088, 0.004, 0.012, 0.009, 0.001); m.encre('#2a2c2f', MAT).pave(0, 0.0495, -0.1, 0.0352, 0.003, 0.3, 0.0008); m.encre('#1a1b1c', MAT, 0.35); for (let k = 0; k < 4; k++) m.pave(0, 0.036, -0.17 - k * 0.018, 0.0332, 0.011, 0.0055, 0.0005); m.encre('#3a3d41', ACIER).pave(0, 0.085, 0.04, 0.02, 0.007, 0.014, 0.0015); }
  anneau(m, -0.0165, 0.06, 0.036);
  m.encre('#2b2d30', MAT); for (const s of [-1, 1]) m.tube([[s * 0.0125, 0.064, 0.045], [s * 0.0125, 0.06, 0.2]], [0.0042, 0.0042], 8); m.encre('#1f2225', GOMME); coque(m, [[0.196, 0.076], [0.196, -0.038], [0.214, -0.044], [0.212, 0.08]], 0.032, 0.006); m.pave(0, 0.055, 0.05, 0.031, 0.036, 0.014);
  m.piece(1).encre('#2c2e31', { rug: 0.5, metal: 0.5 }); const c = (d: number): [number, number][] => Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [-0.125 + d - t * t * 0.035, -0.02 - t * 0.16 + d * t * 0.2]; }); m.profil([...c(0.0185), ...c(-0.0185).reverse()], -0.0095, 0.0095, 0.0025); m.encre('#1d1f22', GOMME); m.dans([0, -0.182, -0.16], [-0.38, 0, 0], () => m.pave(0, 0, 0, 0.024, 0.011, 0.045));
  m.piece(2).encre('#8d9297', ACIER).pave(0.0168, 0.066, -0.08, 0.0028, 0.011, 0.046, 0.0006); m.encre(noir, MAT).tube([[-0.014, 0.072, -0.16], [-0.036, 0.074, -0.162]], [0.004, 0.0052], 8); m.piece(0);
}
/** Fusil à pompe : bois, acier bleui, cartouches rouges au flanc. */
function pompe(m: Mailleur): void {
  m.encre(bleui, ACIER); coque(m, [[-0.17, 0.014], [0.03, 0.014], [0.06, 0.028], [0.068, 0.056], [0.05, 0.074], [0.0, 0.081], [-0.17, 0.083]], 0.033, 0.005, 0.006); m.encre('#0d0d0e', MAT, 0.35).pave(0.0178, 0.06, -0.08, 0.002, 0.022, 0.075, 0.0006); for (const z of [-0.14, 0.03]) m.axe(z, 0.028, 0.004, 0.018);
  pontet(m, -0.09, -0.02, 0.012, -0.03);
  if (m.fin) { vis(m, 0.0166, [[-0.155, 0.05, 0.003], [0.012, 0.03, 0.0034], [-0.075, 0.026, 0.003], [0.045, 0.052, 0.003]]); m.encre('#4b4c50', ACIER).pave(0, 0.0815, 0.03, 0.007, 0.004, 0.016, 0.001).pave(0, 0.0835, -0.085, 0.009, 0.0025, 0.165, 0.0006); m.ao(0.5); for (let k = 0; k < 14; k++) m.pave(0, 0.085, -0.155 + k * 0.011, 0.0085, 0.0012, 0.0045, 0); m.encre(bleui, ACIER); for (let k = 0; k < 9; k++) m.pave(0, 0.0785, -0.2 - k * 0.045, 0.004, 0.006, 0.007, 0.0006); m.tour([[-0.512, 0], [-0.512, 0.0105], [-0.5, 0.0122], [-0.49, 0.0122]], 14, 0, 0.036); }
  anneau(m, -0.012, 0.03, -0.47);
  m.encre(bois, BOIS); m.fil = 0.12; coque(m, [[0.055, 0.066], [0.03, 0.014], [0.0, 0.006], [0.012, -0.028], [0.052, -0.052], [0.09, -0.036], [0.16, -0.032], [0.31, -0.066], [0.318, 0.046], [0.18, 0.052], [0.1, 0.044]], 0.037, 0.013, 0.012); m.encre('#2a1a14', GOMME); coque(m, [[0.308, -0.068], [0.33, -0.066], [0.338, 0.044], [0.315, 0.05]], 0.036, 0.007);
  m.encre(bleui, ACIER).tour([[-0.6, 0.0092], [-0.6, 0.0112], [-0.17, 0.0125]], 18, 0, 0.066).tour([[-0.5, 0], [-0.5, 0.0115], [-0.494, 0.0135], [-0.17, 0.0135]], 16, 0, 0.036).pave(0, 0.052, -0.485, 0.02, 0.05, 0.014).pave(0, 0.079, -0.38, 0.007, 0.0035, 0.43, 0.0008);
  m.encre('#e8dcc0', POLY).tube([[0, 0.083, -0.592], [0, 0.087, -0.592]], [0.0026, 0.0026], 8);
  // porte-cartouches
  m.encre('#1a1b1d', GOMME).pave(-0.0178, 0.05, -0.065, 0.004, 0.032, 0.125, 0.0012).pave(-0.0275, 0.045, -0.065, 0.02, 0.008, 0.122, 0.0015); for (let k = 0; k < 5; k++) m.dans([-0.0275, 0.05, -0.018 - k * 0.0235], [-Math.PI / 2, 0, 0], () => { m.encre('#4f1813', { rug: 0.6, metal: 0 }).tour([[-0.017, 0.0092], [0.026, 0.0092], [0.029, 0.0075], [0.029, 0]], 12); m.encre(laiton, BRONZE).tour([[-0.029, 0], [-0.029, 0.0101], [-0.027, 0.0101], [-0.0265, 0.0095], [-0.015, 0.0095]], 12); });
  m.piece(2).encre(bois, BOIS); m.fil = 0.12; m.tour([[-0.43, 0.014], [-0.43, 0.0205], [-0.424, 0.0235], [-0.286, 0.0235], [-0.28, 0.0205], [-0.28, 0.014]], 18, 0, 0.036); m.ao(0.55); if (m.fin) for (let k = 0; k < 8; k++) m.tour([[-0.418 + k * 0.016, 0.0239], [-0.4155 + k * 0.016, 0.0249], [-0.411 + k * 0.016, 0.0249], [-0.4085 + k * 0.016, 0.0239]], 18, 0, 0.036);
  m.encre('#9fa2a5', ACIER).pave(0.0172, 0.06, -0.08, 0.002, 0.019, 0.072, 0.0005); m.piece(1); m.piece(0);
}
/** Fusil de précision : châssis olive, canon lourd, grosse lunette, bipied replié. */
function precision(m: Mailleur): void {
  m.encre(olive, PEINT); coque(m, [[-0.26, 0.05], [-0.4, 0.046], [-0.42, 0.03], [-0.38, 0.016], [-0.17, 0.008], [-0.03, 0.008], [0.035, 0.018], [0.05, 0.054]], 0.044, 0.01, 0.01);
  coque(m, [[0.04, 0.054], [0.03, 0.014], [0.1, 0.006], [0.2, -0.05], [0.315, -0.066], [0.32, 0.048], [0.22, 0.05], [0.13, 0.04]], 0.038, 0.01, 0.01); m.encre('#4a5039', PEINT); coque(m, [[0.14, 0.05], [0.28, 0.056], [0.28, 0.078], [0.155, 0.074]], 0.034, 0.008); m.encre('#15171a', POLY, 0.35); coque(m, [[0.15, 0.006], [0.25, -0.03], [0.26, 0.018], [0.17, 0.026]], 0.0386, 0.001); m.encre('#1e2023', GOMME); coque(m, [[0.313, -0.068], [0.333, -0.066], [0.338, 0.05], [0.319, 0.054]], 0.037, 0.006);
  poignee(m, 0.1, 0.033, olive, PEINT); pontet(m, -0.088, -0.02, 0.01, -0.03);
  m.encre('#34383d', ACIER).tour([[-0.25, 0], [-0.25, 0.018], [0.05, 0.018], [0.054, 0.015], [0.054, 0]], 18, 0, 0.066).tour([[-0.78, 0.0045], [-0.78, 0.0095], [-0.5, 0.011], [-0.25, 0.0155]], 18, 0, 0.066); flute(m, 0.066, -0.775, 0.075, 0.0165); m.encre('#0e0f10', MAT, 0.35).pave(0.0165, 0.07, -0.1, 0.004, 0.017, 0.085, 0.001);
  m.encre('#26292d', MAT).rail(-0.23, 0.04, 0.086); lunette(m, 0.117, -0.095, 0.27, 0.0135);
  if (m.fin) { vis(m, 0.0222, [[-0.22, 0.03, 0.0034], [-0.05, 0.03, 0.0034], [-0.36, 0.032, 0.0034]]); vis(m, 0.0188, [[-0.19, 0.072, 0.0026], [0.02, 0.072, 0.0026]]); m.encre('#17181a', MAT, 0.35); for (let k = 0; k < 4; k++) for (const q of [-1, 1]) m.pave(q * 0.0212, 0.036, -0.265 - k * 0.032, 0.0022, 0.008, 0.021, 0.0006); m.encre('#55585c', ACIER).pave(0.019, 0.058, 0.03, 0.005, 0.005, 0.016, 0.001); m.encre('#202224', MAT).dans([0.0195, 0.05, 0.215], [0, Math.PI / 2, 0], () => m.tour([[-0.002, 0.0085], [0.004, 0.0085], [0.005, 0.0075], [0.005, 0]], 12)); }
  anneau(m, -0.021, 0.03, -0.33);
  for (const s of [-1, 1]) m.encre('#26292d', MAT).tube([[s * 0.014, 0.014, -0.385], [s * 0.02, 0.008, -0.56]], [0.005, 0.0042], 8).encre('#15171a', GOMME).tube([[s * 0.02, 0.008, -0.56], [s * 0.021, 0.0075, -0.585]], [0.0068, 0.006], 8); m.encre('#26292d', MAT).pave(0, 0.018, -0.39, 0.038, 0.016, 0.03);
  m.piece(1).encre('#23262a', MAT); coque(m, [[-0.165, 0.02], [-0.095, 0.02], [-0.09, -0.06], [-0.162, -0.066]], 0.026, 0.004, 0.005);
  m.piece(2).encre('#6b6c6f', MAT).tour([[-0.13, 0.0118], [0.075, 0.0118], [0.085, 0.009], [0.085, 0]], 14, 0, 0.066).tube([[0.008, 0.066, 0.035], [0.03, 0.052, 0.04], [0.052, 0.036, 0.046]], [0.0045, 0.0042, 0.0042], 8); m.encre('#26282c', POLY).tube([[0.05, 0.038, 0.0455], [0.062, 0.029, 0.049]], [0.0085, 0.0095], 10); m.piece(0);
}
/** Les deux pistolets : carcasse, glissière mobile, chargeur. `gros` : acier brossé et plaquettes de bois. */
function pistolet(m: Mailleur, gros: boolean): void {
  const e = gros ? 1.16 : 1, L = gros ? 0.185 : 0.15, w = gros ? 0.03 : 0.0265;
  m.encre(gros ? '#6c6e71' : '#27292b', gros ? { rug: 0.3, metal: 0.95 } : POLY); coque(m, [[-L + 0.006, 0.028], [-L + 0.01, 0.012], [-0.085, 0.01], [-0.02, 0.01], [0.022, 0.014], [0.034, 0.03], [0.02, 0.034], [-L + 0.006, 0.034]], w * 0.92, 0.003, 0.003);
  if (gros) { m.encre('#6a6c70', { rug: 0.34, metal: 0.95 }); m.profil([[0.02, 0.022], [0.021, 0], [0.03, -0.02], [0.056, -0.108], [0.012, -0.11], [-0.012, -0.066], [-0.02, -0.02], [-0.02, 0.02]], -0.011, 0.011, 0.003); m.encre(boisFonce, BOIS); m.fil = 0.3; m.profil([[0.016, 0.006], [0.025, -0.02], [0.049, -0.104], [0.016, -0.105], [-0.007, -0.064], [-0.014, -0.012]], -0.0165, 0.0165, 0.0045, 0.006); m.encre(laiton, BRONZE).axe(0.004, -0.014, 0.0032, 0.0165).axe(0.03, -0.092, 0.0032, 0.0165); } else poignee(m, 0.1, 0.029, '#2d3136', POLY);
  pontet(m, -0.08, -0.018, 0.011, -0.028, gros ? '#6c6e71' : '#27292b');
  m.encre(gros ? '#8f7a45' : '#7a7d81', ACIER).tour([[-L - 0.002, 0.0035], [-L - 0.002, 0.0062 * e], [-L * 0.6, 0.0062 * e]], 14, 0, 0.049);
  if (!gros) m.encre('#202327', POLY).pave(0, 0.004, -0.115, 0.02, 0.012, 0.045, 0.002);
  m.piece(1).encre('#23262a', { rug: 0.45, metal: 0.6 }); coque(m, [[-0.012, -0.02], [0.018, -0.02], [0.05, -0.1], [0.014, -0.102]], 0.017, 0.002); m.encre('#1c1e21', GOMME); m.dans([0, -0.108, 0.034], [0, 0, 0], () => m.pave(0, 0, 0, 0.027, 0.01, 0.05));
  m.piece(2).encre(gros ? '#85868a' : '#2f3134', gros ? { rug: 0.34, metal: 1 } : ACIER); coque(m, [[-L, 0.036], [0.03, 0.036], [0.034, 0.044], [0.03, 0.066 + (gros ? 0.004 : 0)], [-L + 0.004, 0.066 + (gros ? 0.004 : 0)], [-L, 0.056]], w, 0.004, 0.003);
  if (m.fin) { m.ao(0.55); for (let k = 0; k < 6; k++) m.pave(0, 0.05, 0.022 - k * 0.0062, w + 0.0009, 0.024, 0.0026, 0.0005); for (let k = 0; gros && k < 4; k++) m.pave(0, 0.05, -L + 0.022 + k * 0.0062, w + 0.0009, 0.024, 0.0026, 0.0005); m.encre('#b9bcc0', ACIER, 0.8).pave(w * 0.36, 0.06, -0.055, w * 0.34, 0.014, 0.036, 0.001); }
  if (m.fin) { m.piece(0); vis(m, w * 0.47, [[-0.064, 0.022, 0.0024], [0.006, 0.024, 0.0026]]); m.encre('#4a4d51', ACIER).pave(-w * 0.49, 0.03, -0.035, 0.003, 0.006, 0.034, 0.001).pave(-w * 0.49, 0.0285, -0.083, 0.003, 0.006, 0.012, 0.0008); m.encre('#17181a', POLY, 0.45); for (let k = 0; k < 3; k++) m.pave(0, 0.0135, -L + 0.022 + k * 0.011, w * 0.94, 0.0045, 0.004, 0.0004); m.piece(2); if (!gros) { m.encre('#2f3236', ACIER, 0.55); for (let k = 0; k < 4; k++) m.pave(0, 0.05, -L + 0.02 + k * 0.0062, w + 0.0009, 0.022, 0.0026, 0.0005); } }
  const y = gros ? 0.07 : 0.066; m.encre('#1c1e21', MAT).pave(0, y + 0.003, -L + 0.012, 0.0035, 0.0085, 0.01, 0.0008); for (const s of [-1, 1]) m.pave(s * 0.0062, y + 0.003, 0.02, 0.0075, 0.0085, 0.01, 0.0008); m.encre('#e9efe2', POLY).pave(0, y + 0.004, -L + 0.0172, 0.002, 0.002, 0.001, 0); m.piece(0);
}
/** Couteau de combat : lame à deux pentes, garde, manche quadrillé ; tenu lame vers l'avant. */
function couteau(m: Mailleur): void {
  m.encre('#2a2d31', GOMME).tube([[0, -0.088, 0.018], [0, -0.06, 0.01], [0, -0.02, 0.003], [0, 0.012, -0.004]], [[0.013, 0.016], [0.0125, 0.0165], [0.0115, 0.0145], [0.012, 0.016]], 10); m.ao(0.6); if (m.fin) for (let k = 0; k < 5; k++) m.pave(0, -0.006 - k * 0.016, 0.0005 + k * 0.0042, 0.0255, 0.003, 0.03, 0.001);
  m.encre('#4a4e54', ACIER).pave(0, 0.02, -0.005, 0.02, 0.007, 0.062, 0.002).pave(0, -0.096, 0.02, 0.02, 0.009, 0.028, 0.003);
  const d = [[0.008, 0.022], [0.009, 0.14], [0.002, 0.178], [-0.008, 0.2]] as const, t = [[-0.02, 0.022], [-0.02, 0.034], [-0.023, 0.13], [-0.018, 0.17], [-0.008, 0.2]] as const, mid = [[-0.004, 0.022], [-0.004, 0.14], [-0.006, 0.175], [-0.008, 0.2]] as const;
  for (const s of [-1, 1]) { const f = (q: readonly (readonly [number, number])[], x: number, nz: number) => q.map(([z, y]) => m.som(s * x, y, z, s, 0.05, nz, y, z)); m.encre('#34363a', { rug: 0.5, metal: 0.7 }); const a = f(d, 0.0012, 0.25), b = f(mid, 0.0024, 0.12); for (let k = 0; k < 3; k++) s > 0 ? m.quad(a[k], a[k + 1], b[k + 1], b[k]) : m.quad(b[k], b[k + 1], a[k + 1], a[k]); m.encre('#8e9194', { rug: 0.3, metal: 1 }); const c = f(mid, 0.0024, -0.28), e = f([t[0], t[2], t[3], t[4]], 0.0001, -0.28); for (let k = 0; k < 3; k++) s > 0 ? m.quad(c[k], c[k + 1], e[k + 1], e[k]) : m.quad(e[k], e[k + 1], c[k + 1], c[k]); }
}

const long = (o: Partial<PlanArme> & Pick<PlanArme, 'dessin' | 'bouche' | 'visee' | 'epaule' | 'prise' | 'chargeur'>): PlanArme => ({ gauche: 'coupe', course: 0.05, ejection: [0.018, 0.07, -0.08], recul: [0.022, 0.018], ...o });
const petit = (dessin: (m: Mailleur) => void, o: Partial<PlanArme> = {}): PlanArme => ({ dessin, bouche: [0.049, -0.15], visee: [0.074, 0.36], epaule: null, gauche: 'libre', prise: [0, 0, 0], chargeur: [0, -0.11, 0.03], course: 0, ejection: [0.01, 0.06, -0.05], recul: [0.02, 0.05], ...o });
export const ARMES: Record<ObjetId, PlanArme> = {
  couteau: petit(couteau), pistolet: petit(m => pistolet(m, false), { gauche: 'poing', course: 0.026 }), pistolet_lourd: petit(m => pistolet(m, true), { gauche: 'poing', course: 0.032, visee: [0.078, 0.36], bouche: [0.049, -0.187], recul: [0.032, 0.12] }),
  pm: long({ dessin: pm, bouche: [0.066, -0.335], visee: [0.106, 0.17], epaule: [0.02, 0.21], prise: [0, -0.018, -0.224], gauche: 'poing', chargeur: [0, -0.15, -0.15], recul: [0.014, 0.012] }),
  pompe: long({ dessin: pompe, bouche: [0.066, -0.6], visee: [0.09, 0.21], epaule: [-0.01, 0.335], prise: [0, 0.034, -0.355], chargeur: [0, 0.0, -0.1], course: 0.095, recul: [0.06, 0.09] }),
  assaut: long({ dessin: assaut, bouche: [0.052, -0.65], visee: [0.106, 0.18], epaule: [-0.005, 0.305], prise: [0, 0.03, -0.315], chargeur: [0, -0.15, -0.2], recul: [0.026, 0.022] }),
  carabine: long({ dessin: carabine, bouche: [0.057, -0.592], visee: [0.119, 0.17], epaule: [0.008, 0.268], prise: [0, 0.046, -0.27], chargeur: [0, -0.13, -0.155], recul: [0.02, 0.017] }),
  precision: long({ dessin: precision, bouche: [0.066, -0.85], visee: [0.117, 0.16], epaule: [-0.008, 0.335], prise: [0, 0.022, -0.3], chargeur: [0, -0.05, -0.13], course: 0.085, recul: [0.07, 0.085], ejection: [0.018, 0.07, -0.1] }),
  explosive: petit(m => dessinerGrenades(m, 'explosive')), fumigene: petit(m => dessinerGrenades(m, 'fumigene')), aveuglante: petit(m => dessinerGrenades(m, 'aveuglante')),
};
export const OBJETS = Object.keys(ARMES) as ObjetId[];
