// Les couvre-chefs des personnages à caractère (T857b, T859b) : béret, casquette plate, bob. Une grille recousue sur le tour de tête du
// corps affiché, cheveux compris, et portée par l'os de la tête : elle suit chaque hochement et ne laisse rien dépasser.
import { B } from '../squelette';
import type { Atelier, Mesures } from './allure';

/** Tête d'un corps : sommet, et ellipse de la tête à la hauteur du bord (milieu, demi-axes). */
interface Tour { haut: number; x: number; a: number; b: number }
const TOURS = new WeakMap<Mesures, Tour>();
/** Du bord au sommet du crâne (m). */
const CALOTTE = 0.115;
function tour(m: Mesures): Tour {
  let t = TOURS.get(m); if (t) return t;
  let haut = m.R[B.head].y; while (m.tranche(haut + 0.01).avant > -1) haut += 0.01;
  // une tranche fait 4 cm de part et d'autre : le sommet est 4 cm plus bas que la dernière qui trouve quelque chose
  haut -= 0.04; const s = m.tranche(haut - CALOTTE + 0.02);
  TOURS.set(m, t = { haut, x: (s.avant + s.arriere) / 2, a: (s.avant - s.arriere) / 2, b: s.cote }); return t;
}
/** Un rang de la coiffe : rayon (1 : le tour de tête), hauteur depuis le sommet du crâne (m), décalage (m : devant, à droite), débord à la visière (m). */
interface Rang { r: number; y: number; dx?: number; dz?: number; visiere?: number }
const COLS = 21;
/** Coud une coiffe, du centre du dessus vers le bord ; `couleur` par rang. */
function coiffe(at: Atelier, rangs: readonly Rang[], couleur: (rang: number) => number): void {
  at.vetement({ large: COLS, haut: rangs.length, os: [B.head], couleur: (_i, j) => couleur(j), coudre(m, i, j, out, w) {
    const t = tour(m), q = rangs[j], a = (i / (COLS - 1) - 0.5) * 2 * Math.PI, c = Math.cos(a), av = Math.max(0, c) ** 1.5;
    out.set(t.x + (q.dx ?? 0) + (t.a + 0.012) * q.r * c + (q.visiere ?? 0) * av, t.haut + q.y - (q.visiere ? 0.02 * av : 0), (q.dz ?? 0) - (t.b + 0.012) * q.r * Math.sin(a)); w[0] = 1;
  } });
}
/** Béret : large galette qui tombe sur l'oreille droite, bord roulé, petite queue au milieu. */
export function beret(at: Atelier, teinte: number, ourlet: number): void {
  coiffe(at, [{ r: 0.03, y: 0.055, dz: 0.012 }, { r: 0.05, y: 0.028, dz: 0.012 }, { r: 0.6, y: 0.03, dz: 0.012 }, { r: 1.12, y: 0.008, dz: 0.022 }, { r: 1.38, y: -0.028, dz: 0.034 }, { r: 1.32, y: -0.052, dz: 0.03 }, { r: 1.03, y: -0.062, dz: 0.004 }, { r: 1.02, y: -0.092 }], j => j > 5 ? ourlet : teinte);
}
/** Casquette plate : dessus bas tiré vers l'avant, visière courte. */
export function casquette(at: Atelier, teinte: number, visiere: number): void {
  coiffe(at, [{ r: 0.02, y: 0.026 }, { r: 0.6, y: 0.02, dx: 0.006 }, { r: 1.02, y: -0.012, dx: 0.014 }, { r: 1.16, y: -0.045, dx: 0.016 }, { r: 1.08, y: -0.078, dx: 0.008 }], () => teinte);
  coiffe(at, [{ r: 1.06, y: -0.05, visiere: 0.012 }, { r: 1.03, y: -0.076, visiere: 0.055 }, { r: 1.03, y: -0.084, visiere: 0.05 }, { r: 1.0, y: -0.088 }], () => visiere);
}
/** Bob : calotte droite, ruban, bord qui tombe tout autour. */
export function bob(at: Atelier, teinte: number, ruban: number): void {
  coiffe(at, [{ r: 0.02, y: 0.03 }, { r: 0.7, y: 0.028 }, { r: 0.98, y: 0.008 }, { r: 1.05, y: -0.045 }, { r: 1.07, y: -0.05 }, { r: 1.09, y: -0.078 }, { r: 1.1, y: -0.08 }, { r: 1.42, y: -0.118 }, { r: 1.68, y: -0.162 }], j => j === 4 || j === 5 ? ruban : teinte);
}
