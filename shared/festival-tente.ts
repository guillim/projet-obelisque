// Nuit du festival : la grande tente du bain de gong (docs/lieux/tente-gong-spec.md). Ici, la partie pure, la même sur tous les
// téléphones : la place, l'emprise solide (posée avec la nuit, retirée au retour), la portée de l'entrée, les étapes de la séquence
// d'entrée et le repère de l'intérieur (celui de la scène rejouée : a vers la droite de l'image, b en profondeur, z vers le haut).
// La tente n'est pas dans PIECES_FESTIVAL : shared/ambiance.ts y réserve des places même de jour, et la foule de jour changerait.
// La foule de nuit s'écarte d'elle par `sousTente` (jeu/passage.ts, ecarterFoule).
import * as det from './maths';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** Centre, rayon de la toile au sol, hauteur au mât et au bord (m), cap de l'entrée (0 = est, sens trigonométrique). */
export const TENTE = { x: 12, y: -93, r: 10, mat: 5.2, bord: 2.1, h: 0.9 };
const cx = det.cos(TENTE.h), cy = det.sin(TENTE.h);
/** Point devant l'entrée, à d m de la toile (0 : sur le seuil). */
export const devantEntree = (d: number) => ({ x: TENTE.x + cx * (TENTE.r + d), y: TENTE.y + cy * (TENTE.r + d) });
/** On peut entrer à moins de PORTEE m du point d'arrêt devant l'entrée, à ARRET m de la toile. */
export const PORTEE = 1.6, ARRET = 0.7;
export function presEntree(x: number, y: number): boolean { const p = devantEntree(ARRET); return det.hypot(x - p.x, y - p.y) < PORTEE; }
/** Sous la toile (ou contre elle) : la foule de nuit n'y passe pas. */
export const sousTente = (x: number, y: number) => det.hypot(x - TENTE.x, y - TENTE.y) < TENTE.r + 0.6;

/** Emprise solide : un cercle de la taille de la toile, la nuit seulement (marche, voitures : STATICS ; ballon : SOLIDS). */
export const SOLIDE_TENTE: SolidShape = { kind: 'circle', x: TENTE.x, y: TENTE.y, r: TENTE.r, tag: 'tente', z: TENTE.mat };
/** Pose ou retire le solide de la tente. Sans effet si c'est déjà fait. */
export function poserTente(on: boolean): void {
  for (const liste of [STATICS, SOLIDS] as SolidShape[][]) { const i = liste.indexOf(SOLIDE_TENTE); if (on && i < 0) liste.push(SOLIDE_TENTE); else if (!on && i >= 0) liste.splice(i, 1); }
}
/** Point du bord (à `marge` m de la toile) le plus proche de (x, y), écrit dans `o` ; faux si (x, y) est déjà dehors. */
export function horsTente(x: number, y: number, marge: number, o: { x: number; y: number }): boolean {
  const dx = x - TENTE.x, dy = y - TENTE.y, d = det.hypot(dx, dy), R = TENTE.r + marge; if (d >= R) return false;
  const ux = d > 1e-6 ? dx / d : cx, uy = d > 1e-6 ? dy / d : cy; o.x = TENTE.x + ux * R; o.y = TENTE.y + uy * R; return true;
}

/** Étapes de la séquence d'entrée et leur durée (s), dans l'ordre. Puis le bain, sans fin. */
export const ETAPES_TENTE = [
  ['approche', 0.6],   // le joueur se place face à l'entrée
  ['ouvre', 0.9],      // la toile s'écarte, la lumière dorée tombe sur lui
  ['entre', 1.1],      // il entre ; seuil franchi
  ['noir', 0.8],       // fondu au noir ; bascule vers l'intérieur
  ['photo', 2.6],      // l'image fixe, cadre blanc
  ['eveil', 2.4],      // coup de gong : le cadre s'ouvre, tout se met à bouger
  ['frappe', 4.0],     // la caméra avance vers le gong
  ['glisse', 5.0],     // elle passe derrière le gong, découvre les dormeurs et le plafond
  ['couche', 2.2],     // elle descend sur le matelas libre
] as const;
export type EtapeTente = typeof ETAPES_TENTE[number][0] | 'bain';
export const DUREE_ENTREE = ETAPES_TENTE.reduce((s, e) => s + e[1], 0);
/** Avant cette étape, un coup ou une chute annule l'entrée. */
export const ENGAGE_TENTE: EtapeTente = 'entre';
/** À partir de cette étape, un appui saute à `couche`. */
export const SAUTABLE: EtapeTente = 'photo';
export const rangTente = (e: EtapeTente) => e === 'bain' ? ETAPES_TENTE.length : ETAPES_TENTE.findIndex(s => s[0] === e);
/** Début d'une étape (s depuis le début de la séquence). */
export const debutEtape = (e: EtapeTente) => { let t = 0; for (const [n, d] of ETAPES_TENTE) { if (n === e) return t; t += d; } return t; };
/** Étape et avancement (0..1) au temps t (s) ; au-delà de la dernière, le bain (k : secondes de bain). */
export function etapeTente(t: number, o: { e: EtapeTente; k: number } = { e: 'approche', k: 0 }): { e: EtapeTente; k: number } {
  for (const [e, d] of ETAPES_TENTE) { if (t < d) { o.e = e; o.k = t / d; return o; } t -= d; }
  o.e = 'bain'; o.k = t; return o;
}
/** Instant 0 de la partition du gong : le début d'`eveil`. */
export const DEBUT_EVEIL = debutEtape('eveil');

// --- L'intérieur : le repère de la scène rejouée. La caméra du plan fixe est à 3 m du centre, du côté opposé à l'entrée, regard vers
// la paroi du fond (à 7 m) : b part de l'entrée vers le fond, a va vers la droite de l'image.
const bx = -cx, by = -cy;   // vers le fond
/** Origine du repère (la caméra du plan fixe, au sol) et ses axes, en coordonnées du monde (x, y). */
export const DEDANS = { x: TENTE.x + bx * 3, y: TENTE.y + by * 3, b: { x: bx, y: by }, a: { x: by, y: -bx }, cap: det.atan2(by, bx) };
/** (a, b) du repère de l'intérieur → (x, y) du monde, écrit dans `o`. */
export function versMonde(a: number, b: number, o: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  o.x = DEDANS.x + DEDANS.a.x * a + DEDANS.b.x * b; o.y = DEDANS.y + DEDANS.a.y * a + DEDANS.b.y * b; return o;
}
/** Cap du monde d'une direction donnée dans le repère de l'intérieur (0 = vers le fond, +π/2 = vers la gauche de l'image). */
export const capDedans = (c: number) => DEDANS.cap + c;

/** La scène de la photo, relevée au pixel près (spécification, §5). Positions [a, b, z] en m. */
export const SCENE = {
  camera: { a: 0, b: 0, z: 0.62, champ: 36 },
  gong: { a: 0.68, b: 1.8, z: 0.62, r: 0.45 },
  cadre: { a: 0.72, b: 1.85, haut: 1.25 },
  carillon: { a: 0.40, b: 1.8, z: 1.22, n: 36 },
  joueur: { a: -0.15, b: 1.8 },
  mailloche: { a: 0.44, b: 1.8, z: 0.68 },
  gong2: { a: 1.43, b: 2.5, z: 0.57, r: 0.45 },
  mat: { a: 0.92, b: 1.6 },
  bras2: { a: 1.6, b: 2.3, z: 1.0 },
  dormeurs: [[-1.8, 4.6], [-1.2, 5.2], [-1.0, 5.8]] as [number, number][],
  matelas: { a: -1.5, b: 2.3, z: 0.25 },
  hublot: { a: -1.65, b: 7, z: 0.84, l: 0.55, h: 0.9 },
  coffre: { a: 1.1, b: 1.6 },
};
