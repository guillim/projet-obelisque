// Moto de course (modèle 3) et son pilote en combinaison, casque intégral. Dessin et livrée originaux générés par code (rouge,
// blanc, touches jaunes) : aucun logo, aucun nom, aucune reprise exacte d'une moto réelle. Deux roues dans l'axe : la flotte (cars.ts)
// n'en dessine que deux et les penche avec le reste. Le pilote est un maillage à part, montré seulement quand quelqu'un conduit.
import * as THREE from 'three';
import { Buf, CAR_MODELS, PAINT, TAIL, type ModelGeo, type Out, type Spec, type V3 } from './cars';
import { barre, ring4, ring8, skin, tour } from './cars-hd';

const CARBONE = 0x17181b, METAL = 0x8b9098, BLANC = 0xeeeeea, JAUNE = 0xf6c022, SOMBRE = 0x0a0a0c, OR = 0xb98a3a;
const Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
type Sect = [number, number, number, number, number];          // x, hauteur du centre, demi-largeur, demi-hauteur, coin
const anneaux = (l: Sect[]) => l.map(([x, y, a, b, c]) => ring8([x, y, 0], Z, Y, a, b, c));
const FLANC = (j: number) => j % 4 !== 1;                     // livrée : le nez et une bande des flancs en blanc
const AV = 0.72, AR = -0.73, R = 0.31;

function caisse(o: Out, lv: number): void {
  const T = o.trim, P = o.paint;
  T.mat(0.3, 0.3, 0); P.mat(0.2, 0.3, 0);
  // carénage : nez au-dessus de la roue avant, flancs, sabot
  // la peinture prend la couleur de la voiture, donc le blanc de la livrée va dans l'autre maillage
  const coque = anneaux([[1.0, 0.8, 0.035, 0.03, 0.015], [0.92, 0.815, 0.11, 0.065, 0.03], [0.74, 0.825, 0.165, 0.115, 0.05], [0.5, 0.76, 0.2, 0.19, 0.07], [0.3, 0.62, 0.205, 0.32, 0.08], [0.02, 0.48, 0.185, 0.33, 0.08], [-0.26, 0.38, 0.14, 0.2, 0.06]]), blanc = (i: number, j: number) => i === 0 || i === 1 || (i === 3 && FLANC(j));
  skin(P, coque, (i, j) => (blanc(i, j) ? -1 : PAINT), { cap1: true }); skin(T, coque, (i, j) => (blanc(i, j) ? BLANC : -1), { cap0: true });
  skin(T, anneaux([[0.31, 0.63, 0.2065, 0.312, 0.08], [0.265, 0.6, 0.205, 0.32, 0.08]]), (_i, j) => (FLANC(j) ? JAUNE : -1));
  // réservoir, selle, dosseret relevé
  skin(P, anneaux([[0.42, 0.88, 0.11, 0.05, 0.03], [0.24, 0.93, 0.155, 0.085, 0.05], [0.0, 0.91, 0.15, 0.09, 0.05], [-0.18, 0.84, 0.1, 0.07, 0.03]]), PAINT, { cap0: true, cap1: true });
  skin(P, anneaux([[-0.3, 0.77, 0.11, 0.035, 0.02], [-0.55, 0.84, 0.14, 0.05, 0.03], [-0.72, 0.93, 0.12, 0.075, 0.04], [-0.95, 1.0, 0.05, 0.03, 0.015]]), PAINT, { cap0: true, cap1: true });
  skin(T, [ring4([-0.16, 0.8, 0], Z, Y, 0.1, 0.02), ring4([-0.38, 0.815, 0], Z, Y, 0.13, 0.02), ring4([-0.6, 0.895, 0], Z, Y, 0.12, 0.012)], SOMBRE, { cap0: true, cap1: true });
  // moteur, cadre, bras oscillant, échappement
  skin(T, [ring4([0.2, 0.42, 0], Z, Y, 0.12, 0.2), ring4([-0.32, 0.42, 0], Z, Y, 0.11, 0.16)], CARBONE, { cap0: true, cap1: true });
  barre(T, [0.4, 0.78, 0.13], [-0.28, 0.5, 0.15], 0.018, 0.045, METAL, Y, true);
  barre(T, [-0.24, 0.42, 0.12], [AR, R, 0.125], 0.018, 0.035, METAL, Y, true);
  barre(T, [-0.15, 0.7, 0.07], [-0.62, 0.84, 0.06], 0.014, 0.02, CARBONE, Y, true);
  barre(T, [-0.05, 0.22, -0.12], [-0.62, 0.36, -0.17], 0.045, 0.045, METAL); barre(T, [-0.62, 0.36, -0.17], [-0.68, 0.375, -0.173], 0.036, 0.036, SOMBRE);
  // fourche dorée, garde-boue
  barre(T, [0.52, 0.8, 0.105], [AV, R, 0.115], 0.022, 0.022, OR, Y, true);
  skin(P, [ring4([0.98, 0.52, 0], Z, Y, 0.05, 0.008), ring4([0.86, 0.625, 0], Z, Y, 0.075, 0.008), ring4([0.68, 0.64, 0], Z, Y, 0.075, 0.008), ring4([0.52, 0.57, 0], Z, Y, 0.06, 0.008)], PAINT, { cap0: true, cap1: true });
  // feu arrière
  skin(o.lamps, [ring4([-0.945, 0.995, 0], Z, Y, 0.045, 0.018), ring4([-0.97, 1.0, 0], Z, Y, 0.035, 0.012)], TAIL, { cap1: true });
  if (lv === 0) return;
  // guidon-bracelets, leviers, repose-pieds, disques, béquille
  barre(T, [0.47, 0.86, 0.1], [0.4, 0.84, 0.33], 0.013, 0.013, CARBONE, Y, true); barre(T, [0.42, 0.845, 0.23], [0.4, 0.84, 0.34], 0.02, 0.02, SOMBRE, Y, true);
  barre(T, [-0.27, 0.36, 0.14], [-0.27, 0.36, 0.25], 0.012, 0.01, METAL, Y, true); barre(T, [-0.05, 0.2, -0.12], [-0.12, 0.02, -0.24], 0.011, 0.011, CARBONE);
  // bulle
  const g = (x: number, y: number, z: number): V3 => [x, y, z], n: V3 = [0.6, 0.8, 0];
  o.glass.quad(g(0.86, 0.885, -0.1), g(0.86, 0.885, 0.1), g(0.58, 1.06, 0.11), g(0.58, 1.06, -0.11), n, n, n, n, 0x4a5868, false, 0.55);
  o.glass.quad(g(0.86, 0.885, 0.1), g(0.6, 0.93, 0.18), g(0.5, 0.96, 0.18), g(0.58, 1.06, 0.11), [0.3, 0.5, 0.8], [0.2, 0.3, 0.9], [0.2, 0.3, 0.9], [0.3, 0.6, 0.7], 0x4a5868, true, 0.55);
}

/** Roue dans l'axe : pneu lisse et rond, jante à cinq branches vue des deux côtés, deux disques de frein. */
function roue(seg = 22): Buf {
  const b = new Buf(), h = 0.085, rim = R * 0.7;
  b.mat(0.75, 0); tour(b, [[rim, -h * 0.75, 0x161617], [R - 0.05, -h, 0x19191b], [R - 0.012, -h * 0.55, 0x19191b], [R, 0, 0x19191b], [R - 0.012, h * 0.55, 0x19191b], [R - 0.05, h, 0x161617], [rim, h * 0.75, -1]], seg, (r, z) => [r - (rim + R) / 2, z]);
  b.mat(0.3, 0.8); tour(b, [[rim, -h * 0.75, 0x23252a], [rim - 0.012, 0, 0x23252a], [rim, h * 0.75, -1]], seg, () => [-1, 0]);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; barre(b, [0.03 * Math.cos(a), 0.03 * Math.sin(a), 0], [(rim - 0.006) * Math.cos(a), (rim - 0.006) * Math.sin(a), 0], 0.02, 0.018, k ? 0x33363c : JAUNE, Z); }
  tour(b, [[0, -0.07, 0x3a3d43], [0.045, -0.07, 0x3a3d43], [0.045, 0.07, 0x3a3d43], [0, 0.07, -1]], 10, (r, z) => [r, z * 2]);
  for (const s of [-1, 1]) tour(b, [[0.09, s * 0.062, METAL], [0.155, s * 0.062, -1]], seg, () => [0, s]);
  return b;
}

/** Pilote couché sur le réservoir, dans le repère de la moto. */
export function buildPilote(): THREE.BufferGeometry {
  const T = new Buf(), ROUGE = 0xc62a18, NOIR = 0x1a1b1f; T.mat(0.5, 0, 0);
  const membre = (a: V3, b: V3, ra: number, rb: number, col: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), v = u.clone().cross(d);
    const U: V3 = [u.x, u.y, u.z], V: V3 = [v.x, v.y, v.z], m = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], rg = (k: number, r: number) => ring8(m(k), U, V, r, r, r * 0.55);
    skin(T, [rg(-0.02, ra * 0.6), rg(0.06, ra), rg(0.45, (ra + rb) / 2 * 1.04), rg(0.94, rb), rg(1.02, rb * 0.6)], col, { cap0: true, cap1: true, mirror: true });
  };
  // buste et bassin, bosse aérodynamique entre les épaules
  skin(T, anneaux([[-0.52, 0.92, 0.1, 0.07, 0.05], [-0.44, 0.95, 0.165, 0.115, 0.07], [-0.26, 1.02, 0.16, 0.12, 0.07], [-0.05, 1.11, 0.185, 0.125, 0.07], [0.1, 1.15, 0.19, 0.11, 0.06], [0.2, 1.16, 0.12, 0.07, 0.04]]), (i, j) => (i >= 2 && j >= 1 && j <= 3 ? BLANC : ROUGE), { cap0: true, cap1: true });
  skin(T, anneaux([[-0.18, 1.17, 0.03, 0.02, 0.012], [-0.02, 1.245, 0.075, 0.05, 0.03], [0.1, 1.27, 0.07, 0.05, 0.03]]), NOIR, { cap0: true, cap1: true });
  // bras, gants
  membre([0.09, 1.13, 0.19], [0.17, 0.95, 0.36], 0.068, 0.052, ROUGE); membre([0.17, 0.95, 0.36], [0.39, 0.86, 0.3], 0.052, 0.04, BLANC); membre([0.37, 0.865, 0.3], [0.45, 0.85, 0.29], 0.045, 0.04, NOIR);
  // jambes, genoux écartés, bottes sur les repose-pieds
  membre([-0.4, 0.9, 0.11], [0.05, 0.72, 0.25], 0.095, 0.07, ROUGE); membre([0.05, 0.72, 0.25], [-0.27, 0.45, 0.22], 0.068, 0.052, BLANC); membre([0.03, 0.71, 0.285], [0.09, 0.69, 0.29], 0.05, 0.035, JAUNE); membre([-0.31, 0.42, 0.215], [-0.13, 0.36, 0.225], 0.05, 0.038, NOIR);
  // casque intégral, écran sombre
  const tete = new THREE.Matrix4().makeRotationZ(-0.12).setPosition(0.34, 1.25, 0), casque = new THREE.SphereGeometry(0.145, 16, 11).scale(1.12, 1, 0.92).applyMatrix4(tete);
  T.mat(0.2, 0.1, 0); T.geo(casque, BLANC);
  T.geo(new THREE.SphereGeometry(0.1475, 14, 4, Math.PI - 1.05, 2.1, 1.12, 0.62).scale(1.12, 1, 0.92).applyMatrix4(tete), 0x14161c);
  T.geo(new THREE.SphereGeometry(0.1472, 16, 3, 0, Math.PI * 2, 0.2, 0.42).scale(1.12, 1, 0.92).applyMatrix4(tete), ROUGE);
  return T.build();
}

export function buildMoto(): ModelGeo {
  const s: Spec = { ...CAR_MODELS[1], xF: 1.0, xR: -0.97, axF: AV, axR: AR, wr: R, tw: 0.17, wz: 0, hw: [[1, 0.3], [-1, 0.3]] };
  const o: Out = { paint: new Buf(), glass: new Buf(true), trim: new Buf(), lamps: new Buf(), simple: new Buf(), hd: null };
  caisse(o, 2);
  const seul = (lv: 0 | 1) => { const b = new Buf(); caisse({ paint: b, glass: b, trim: b, lamps: b, simple: b, hd: null }, lv); for (const x of [AV, AR]) b.geo(roue(lv ? 14 : 9).build().translate(x, R, 0), 0x1c1d20); return b.build(); };
  return { trimHD: o.trim.build(true), wheelHD: roue(30).build(true), paint: o.paint.build(), glass: o.glass.build(), trim: o.trim.build(), lamps: o.lamps.build(), wheel: roue().build(true), mid: seul(1), far: seul(0), spec: s };
}
