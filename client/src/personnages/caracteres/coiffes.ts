// Les couvre-chefs des personnages à caractère (T857b, T859b, T866b, T869b) : béret, casquette plate, bob, casque de vélo, képi. Une grille recousue sur le tour de tête du
// corps affiché, cheveux compris, et portée par l'os de la tête : elle suit chaque hochement et ne laisse rien dépasser.
import type * as THREE from 'three';
import { B } from '../squelette';
import type { Atelier, Mesures } from './allure';
import { sm } from './coutures';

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
/** Coud une coiffe, du centre du dessus vers le bord ; `couleur` par rang et colonne (milieu : devant). */
function coiffe(at: Atelier, rangs: readonly Rang[], couleur: (rang: number, col: number) => number, forme?: (o: THREE.Vector3, t: Tour, rang: number) => void): void {
  at.vetement({ large: COLS, haut: rangs.length, os: [B.head], couleur: (i, j) => couleur(j, i), coudre(m, i, j, out, w) {
    const t = tour(m), q = rangs[j], a = (i / (COLS - 1) - 0.5) * 2 * Math.PI, c = Math.cos(a), av = Math.max(0, c) ** 1.5;
    out.set(t.x + (q.dx ?? 0) + (t.a + 0.012) * q.r * c + (q.visiere ?? 0) * av, t.haut + q.y - (q.visiere ? 0.02 * av : 0), (q.dz ?? 0) - (t.b + 0.012) * q.r * Math.sin(a)); w[0] = 1; forme?.(out, t, j);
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
/** Foulard noué sous le menton : le tissu suit le crâne en arrière du front, descend le long des joues, `bord` au premier rang. */
export function foulard(at: Atelier, teinte: number, bord: number): void {
  const LARGE = 19, HAUT = 7;
  at.vetement({ large: LARGE, haut: HAUT, os: [B.head], couleur: (_i, j) => j < 2 ? bord : teinte, coudre(m, i, j, out, w) {
    const t = tour(m), u = (i / (LARGE - 1)) * 2 - 1, th = u * 2.62, bas = sm(0.45, 1, Math.abs(u)), k = j < 2 ? j * 0.12 : 0.12 + 0.88 * (j - 1) / (HAUT - 2);
    // de face : une ellipse de la calotte au menton ; de profil : le bord avant recule en haut, laisse voir une mèche, et avance sous la mâchoire
    const devant = 0.3 + 0.34 * bas, phi = devant + (-1.45 - devant) * k, r = Math.cos(phi) / Math.cos(Math.max(0, devant) * (1 - k));
    out.set(t.x + (t.a + 0.018) * Math.sin(phi), t.haut - 0.115 + 0.135 * Math.cos(th) * r, -(t.b + 0.016) * Math.sin(th) * r); w[0] = 1;
  } });
}
/** Fichu de ménage noué sur le devant (T865b) : il serre la tête, les cheveux du front dépassent. */
export function fichu(at: Atelier, teinte: number, ourlet: number): void {
  coiffe(at, [{ r: 0.02, y: 0.02, dx: -0.02 }, { r: 0.6, y: 0.012, dx: -0.022 }, { r: 0.94, y: -0.022, dx: -0.026 }, { r: 1.05, y: -0.07, dx: -0.028 }, { r: 1.04, y: -0.105, dx: -0.03 }], j => j === 4 ? ourlet : teinte);
  // le nœud, dressé sur le dessus : deux coques
  for (const c of [1, -1]) at.vetement({ large: 4, haut: 3, os: [B.head], couleur: (i, _j) => i === 3 ? ourlet : teinte, coudre(m, i, j, o, w) {
    const t = tour(m), h = [0.008, 0.026, 0.036, 0.022][i]; o.set(t.x + t.a * 0.42 + (j === 1 ? 0.018 : 0), t.haut + 0.022 + 0.017 * i + (j - 1) * h, c * 0.028 * i); w[0] = 1; } });
}
/** Chapeau de paille d'un autre temps (T871b) : calotte haute, large ruban, grand bord qui ondule, relevé d'un côté. */
export function chapeauPaille(at: Atelier, teinte: number, ruban: number): void {
  coiffe(at, [{ r: 0.02, y: 0.085 }, { r: 0.72, y: 0.082 }, { r: 0.96, y: 0.055 }, { r: 1.04, y: 0.005 }, { r: 1.07, y: 0.001 }, { r: 1.09, y: -0.056 }, { r: 1.1, y: -0.06 }, { r: 1.5, y: -0.046, dx: -0.012, dz: 0.01 }, { r: 1.86, y: -0.056, dx: -0.03, dz: 0.02 }, { r: 1.88, y: -0.066, dx: -0.03, dz: 0.02 }], j => j === 4 || j === 5 ? ruban : teinte);
}
/** Roses et plume au ruban d'un chapeau (T871b), devant à gauche : trois boules de tissu et une plume couchée vers l'arrière. */
export function fleurs(at: Atelier, teintes: readonly number[], plume: number): void {
  teintes.forEach((q, n) => at.vetement({ large: 7, haut: 4, os: [B.head], couleur: (_i, j) => j === 3 ? 0x7a1f33 : q, coudre(m, i, j, o, w) {
    // de face vers la gauche (-z) ; chaque rang est un cercle autour de l'axe qui sort du chapeau
    const t = tour(m), a = 0.35 + n * 0.42, u = [0.045, 0.036, 0.014, 0.034][j], r = [0.003, 0.028, 0.036, 0.012][j] * (n === 1 ? 1.25 : 1), g = (i / 6) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), l = r * Math.cos(g);
    o.set(t.x + ((t.a + 0.012) * 1.06 + u) * c - l * s, t.haut - 0.022 + r * Math.sin(g), -((t.b + 0.012) * 1.06 + u) * s - l * c); w[0] = 1; } }));
  at.vetement({ large: 2, haut: 7, os: [B.head], couleur: () => plume, coudre(m, i, j, o, w) {
    const t = tour(m), u = j / 6, a = 1.35 + 1.1 * u, e = 0.07 * u, large = 0.075 * Math.sin(Math.PI * (0.12 + 0.8 * u));
    o.set(t.x + ((t.a + 0.012) * 1.1 + e) * Math.cos(a), t.haut - 0.02 + 0.17 * Math.sin(u * 1.9) + (i - 0.5) * large * 0.7, -((t.b + 0.012) * 1.1 + e + (i - 0.5) * large * 0.7) * Math.sin(a)); w[0] = 1; } });
}
/** Casque de vélo : coque haute et longue, rebord, fentes sombres d'avant en arrière, sangles jusque sous le menton. */
export function casqueVelo(at: Atelier, coque: number, fente: number): void {
  coiffe(at, [{ r: 0.02, y: 0.056 }, { r: 0.5, y: 0.05 }, { r: 0.84, y: 0.028 }, { r: 1.05, y: -0.012 }, { r: 1.12, y: -0.06 }, { r: 1.12, y: -0.092, visiere: 0.016 }, { r: 1.02, y: -0.1 }], (j, i) => j > 0 && j < 4 && i % 5 === 2 ? fente : j > 4 ? fente : coque);
  for (const s of [-1, 1]) at.vetement({ large: 2, haut: 6, os: [B.head], couleur: () => fente, coudre(m, i, j, out, w) {
    const t = tour(m), u = j / 5; out.set(t.x + 0.02 + 0.05 * u + (i - 0.5) * 0.018, t.haut - 0.07 - 0.165 * u, s * (t.b + 0.01) * Math.sqrt(1 - 0.96 * u ** 3)); w[0] = 1;
  } });
}
/** Képi : fût raide un peu évasé vers le bas, dessus plat penché vers l'avant, galon, visière vernie. */
export function kepi(at: Atelier, drap: number, galon: number, visiere: number): void {
  coiffe(at, [{ r: 0.02, y: 0.072, dx: 0.012 }, { r: 0.9, y: 0.07, dx: 0.012 }, { r: 0.95, y: 0.062, dx: 0.012 }, { r: 0.96, y: 0.052, dx: 0.011 }, { r: 1.05, y: -0.028 }, { r: 1.07, y: -0.03 }, { r: 1.09, y: -0.066 }, { r: 1.05, y: -0.074 }], j => j === 2 || j === 5 || j === 6 ? galon : drap);
  coiffe(at, [{ r: 1.05, y: -0.056, visiere: 0.006 }, { r: 1.05, y: -0.074, visiere: 0.062 }, { r: 1.04, y: -0.082, visiere: 0.057 }, { r: 1, y: -0.078 }], () => visiere);
}
/** Grand chapeau de feutre : calotte pincée de `haut` m au-dessus du crâne, ruban, bord de `bord` fois le tour de tête qui plonge devant et
 *  derrière (m) ; `penche` : relevé à gauche, bas sur l'oreille droite (m par m). */
export function capeline(at: Atelier, teinte: number, ruban: number, { bord, haut, plonge, penche = 0 }: { bord: number; haut: number; plonge: number; penche?: number }): void {
  const rangs: Rang[] = [{ r: 0.03, y: haut - 0.022 }, { r: 0.55, y: haut }, { r: 0.92, y: haut - 0.02 }, { r: 1.04, y: -0.03 }, { r: 1.07, y: -0.034 }, { r: 1.09, y: -0.074 }, { r: 1.09, y: -0.078 }, { r: bord * 0.75, y: -0.08 }, { r: bord, y: -0.07 }, { r: bord - 0.05, y: -0.079 }];
  coiffe(at, rangs, j => j === 4 || j === 5 ? ruban : teinte, (o, t, j) => { const u = Math.max(0, rangs[j].r - 1.1) / (bord - 1.1), c = (o.x - t.x) / ((t.a + 0.012) * bord); o.y -= plonge * u * 2.4 * c * c + penche * o.z; });
}
