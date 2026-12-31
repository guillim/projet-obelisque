// Édifices que l'on reconnaît autour de la place (T558), hors paquet, avec le matériau de la ville lointaine : ni texture ni programme
// de plus. Ambassade des États-Unis au nord-ouest (dans le maillage de la ville) et musée d'Orsay sur l'autre rive (maillage `orsay-loin`,
// qu'un lieu peut remplacer, dessiné avec les autres pièces dans `lieux-loin`), d'après le relevé (OSM) et des photos libres ; dôme des Invalides et tour Eiffel, des cartes qui gardent leur vraie place d'où qu'on les regarde.
import * as THREE from 'three';
import { BLANC, boite, CLAIR, massif, type Maille } from '../lointain';
import { rng } from './outils';
import { PLACE } from '@shared/zones';

type V3 = [number, number, number];
const ton = (t: V3, k: number): V3 => [t[0] * k, t[1] * k, t[2] * k];
const NOIR: V3 = [0.05, 0.05, 0.06], BAIE: V3 = [0.12, 0.13, 0.16], ARDOISE: V3 = [0.3, 0.34, 0.42];

/** Repère d'une façade : `u` de gauche à droite pour qui la regarde, `v` vers lui, `h` en hauteur. `s` = 1 : elle regarde le sud, −1 : le nord. */
function facade(m: Maille, ox: number, oy: number, s: 1 | -1) {
  const P = (u: number, v: number, h: number): V3 => [ox + s * u, h, -(oy - s * v)];
  const objet = (u: number, v = 0): void => m.objet(ox + s * u, oy - s * v);
  const face = (u0: number, u1: number, v: number, h0: number, h1: number, t: V3, kb = 1, kt = 1): void => m.quad(P(u0, v, h0), P(u1, v, h0), P(u1, v, h1), P(u0, v, h1), BLANC, t, kb, kt, true);
  /** Bandeau saillant : devant, dessus et ombre qu'il porte dessous. */
  const bandeau = (u0: number, u1: number, v: number, h0: number, h1: number, sort: number, t: V3): void => {
    face(u0 - sort, u1 + sort, v + sort, h0, h1, t); m.quad(P(u0 - sort, v + sort, h1), P(u1 + sort, v + sort, h1), P(u1 + sort, v - 1, h1), P(u0 - sort, v - 1, h1), BLANC, t);
    for (const [u, q] of [[u0 - sort, 1], [u1 + sort, -1]]) m.quad(P(u, v - q * sort, h0), P(u, v + q * sort, h0), P(u, v + q * sort, h1), P(u, v - q * sort, h1), BLANC, t);
    face(u0, u1, v + 0.12, h0 - (h1 - h0) * 0.8, h0, ton(t, 0.62)); };
  /** Secteur de couronne (ou disque, `r0` = 0) dans le plan de la façade, de l'angle a0 à a1. */
  const arc = (u: number, v: number, h: number, r0: number, r1: number, a0: number, a1: number, n: number, t: V3): void => {
    for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0) * k / n, b = a0 + (a1 - a0) * (k + 1) / n, Q = (r: number, q: number) => P(u + Math.cos(q) * r, v, h + Math.sin(q) * r);
      if (r0) m.quad(Q(r0, a), Q(r1, a), Q(r1, b), Q(r0, b), BLANC, t); else m.tri(P(u, v, h), Q(r1, a), Q(r1, b), t); } };
  /** Baie en plein cintre : encadrement clair, vitre, petits bois. */
  const cintre = (u: number, v: number, r: number, bas: number, naissance: number, vitre: V3, cadre: V3, bois: number): void => {
    face(u - r - 0.9, u - r, v + 0.25, bas, naissance, cadre); face(u + r, u + r + 0.9, v + 0.25, bas, naissance, cadre); arc(u, v + 0.25, naissance, r, r + 1.1, 0, Math.PI, 6, cadre);
    face(u - r, u + r, v + 0.15, bas, naissance, vitre, 0.8, 1); arc(u, v + 0.15, naissance, 0, r, 0, Math.PI, 6, ton(vitre, 1.12));
    for (let k = 1; k <= bois; k++) { const x = -r + 2 * r * k / (bois + 1), y = Math.sqrt(r * r - x * x); face(u + x - 0.14, u + x + 0.14, v + 0.4, bas, naissance + y, NOIR); }
    if (bois) face(u - r, u + r, v + 0.4, naissance - 0.15, naissance + 0.15, NOIR); };
  /** Toit en pavillon (quatre pans bombés) sur un plan de demi-côtés a × b. */
  const pavillon = (u: number, v: number, a: number, b: number, h0: number, h1: number, prof: number[], t: V3): void => {
    for (let k = 0; k + 1 < prof.length; k++) { const [p, q] = [prof[k], prof[k + 1]], z0 = h0 + (h1 - h0) * k / (prof.length - 1), z1 = h0 + (h1 - h0) * (k + 1) / (prof.length - 1), c: [number, number][] = [[-a, b], [a, b], [a, -b], [-a, -b]];
      for (let j = 0; j < 4; j++) { const [d, e] = [c[j], c[(j + 1) % 4]]; m.quad(P(u + d[0] * p, v + d[1] * p, z0), P(u + e[0] * p, v + e[1] * p, z0), P(u + e[0] * q, v + e[1] * q, z1), P(u + d[0] * q, v + d[1] * q, z1), BLANC, t); } }
    const f = prof[prof.length - 1]; m.quad(P(u - a * f, v + b * f, h1), P(u + a * f, v + b * f, h1), P(u + a * f, v - b * f, h1), P(u - a * f, v - b * f, h1), BLANC, t); };
  /** Volume droit : devant, côtés et dessus ; l'arrière, que personne ne voit, n'est pas dessiné. */
  const volume = (u0: number, u1: number, v0: number, v1: number, h: number, t: V3, toit: V3): void => {
    const c: [number, number][] = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
    for (const k of [0, 1, 3]) { const [a, b] = [c[k], c[(k + 1) % 4]]; m.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), BLANC, t, 0.82, 1, true); }
    m.quad(P(u0, v1, h), P(u1, v1, h), P(u1, v0, h), P(u0, v0, h), BLANC, toit); };
  return { P, objet, face, bandeau, arc, cintre, pavillon, volume };
}

/** Musée d'Orsay (OSM 63178753), façade de la Seine : pavillons d'horloge et baies relevés en x ; hauteurs mesurées sur photo (sol, corniche
 *  17,5 m, centre des cadrans 24 m, toits 35 m). La façade est à `av` m devant l'alignement du quai du jeu. */
export const ORSAY = { x0: 528, x1: 716, av: 1, prof: 64, horloges: [582, 705], baies: [599.5, 614, 628.5, 644.6, 657.6, 672.2, 686.7], cadran: 24, rayon: 4.2, corniche: 17.5, faite: 30 } as const;
/** Le musée se replie quand un lieu redessine la rive gauche : il suit `rive-loin`, la pièce que `quai` et `galerie` remplacent (T503,
 *  `decor/rive-loin.ts`) et que les zones cachent (`visible`) ou retirent (`zc`). Sans elle, il est toujours montré. */
export function riveMontree(scene: THREE.Scene): () => boolean {
  let rive: THREE.Object3D | undefined; const elle = (o: THREE.Object3D): boolean => o.name === 'rive-loin';
  return () => { rive ??= scene.children.find(elle); return !rive || rive.visible && !rive.userData.zc; };
}
export function orsay(m: Maille, q0: number): void {
  const O = ORSAY, D = O.prof, X = (x: number) => O.x1 - x, F = facade(m, O.x1, q0 + O.av, -1), C = O.corniche, ap = m.appoint;
  const MUR: V3 = [0.8, 0.73, 0.6], VITRE: V3 = [0.25, 0.42, 0.46], ZINC: V3 = [0.42, 0.47, 0.52], TOILE: V3 = [0.62, 0.62, 0.6];
  // la façade regarde le nord : même lumière d'appoint que le palais du pont
  m.appoint = [0, -1, 0.36, 0.335, 0.285];
  const [g0, g1] = [X(O.horloges[1]) + 11, X(O.horloges[0]) - 10];
  F.objet(94, -D / 2); F.volume(0, X(572), -D, 0, C, MUR, ZINC);
  // longue toiture en berceau : ardoise au bas des pentes, verrière au faîte
  F.objet(94, -D / 2);
  { const T = [ARDOISE, ARDOISE, ton(VITRE, 1.25), ton(VITRE, 1.25), ARDOISE, ARDOISE], N = T.length, r = D / 2 - 5, y = (k: number) => -D / 2 + r * Math.cos(k / N * Math.PI), z = (k: number) => C + 1 + (O.faite - C - 1) * Math.sin(k / N * Math.PI) ** 0.75;
    for (let k = 0; k < N; k++) { m.quad(F.P(4, y(k), z(k)), F.P(142, y(k), z(k)), F.P(142, y(k + 1), z(k + 1)), F.P(4, y(k + 1), z(k + 1)), BLANC, T[k]);
      m.tri(F.P(142, y(k), z(k)), F.P(142, -D / 2, C), F.P(142, y(k + 1), z(k + 1)), ZINC); m.tri(F.P(4, y(k + 1), z(k + 1)), F.P(4, -D / 2, C), F.P(4, y(k), z(k)), ZINC); }
    // lucarnes au pied du toit
    for (let k = 0; k < 9; k++) { const u = g0 + 5 + k * (g1 - g0 - 10) / 8; F.face(u - 0.9, u + 0.9, -4.6, C + 1, C + 3.6, ton(MUR, 0.95)); F.face(u - 0.5, u + 0.5, -4.5, C + 1.3, C + 3, BAIE); } }
  // sept grandes baies en plein cintre au-dessus d'un rez-de-chaussée sombre et de ses marquises
  for (let k = 0; k < O.baies.length; k++) { const u = X(O.baies[k]); F.objet(u);
    F.face(u - 6.2, u + 6.2, 0.15, 0, 4, ton(BAIE, 1.3)); m.quad(F.P(u - 6, 3, 3.9), F.P(u + 6, 3, 3.9), F.P(u + 6, 0.2, 5), F.P(u - 6, 0.2, 5), BLANC, TOILE); F.face(u - 6, u + 6, 3, 3.5, 3.9, ton(TOILE, 0.7));
    F.cintre(u, 0, 4.9, 5, 8.6, VITRE, ton(MUR, 1.16), 3); F.face(u - 0.8, u + 0.8, 0.5, 13.2, 15.6, ton(MUR, 1.25));
    // attique : cartouche au-dessus de la baie, groupe sculpté au droit de chaque pile
    F.face(u - 3, u + 3, 0.7, C + 1, C + 2.6, ton(MUR, 1.12)); }
  for (const u of [g0 + 0.6, ...O.baies.slice(1).map((x, k) => X((x + O.baies[k]) / 2)).reverse(), g1 - 0.6]) { F.objet(u);
    for (const q of [-1.1, 1.1]) F.face(u + q - 0.55, u + q + 0.55, 0.5, 5, C - 1.4, ton(MUR, 1.12)); F.face(u - 2, u + 2, 0.6, C - 1.6, C - 0.9, ton(MUR, 1.2));
    m.quad(F.P(u - 1.7, 0.7, C + 1), F.P(u + 1.7, 0.7, C + 1), F.P(u + 0.7, 0.4, C + 4.4), F.P(u - 0.7, 0.4, C + 4.4), BLANC, ton(MUR, 0.95), 0.8, 1.1); }
  F.objet(X(644)); F.bandeau(g0, g1, 0, C - 0.4, C + 0.8, 1, ton(MUR, 1.1));
  // les deux pavillons d'horloge
  for (const [x, l] of [[O.horloges[1], 11], [O.horloges[0], 10]] as const) { const u = X(x), v = 2.5, h = O.cadran, R = O.rayon; F.objet(u, -8);
    F.volume(u - l, u + l, -18, v, C + 1, MUR, ZINC); F.volume(u - 7.6, u + 7.6, -14, v, h + 1.6, MUR, ZINC);
    for (const q of [-1, 1]) { F.face(u + q * (l - 1.2) - 1, u + q * (l - 1.2) + 1, v + 0.3, 0, C - 0.4, ton(MUR, 1.12)); F.face(u + q * 5.6 - 1.4, u + q * 5.6 + 1.4, v + 0.2, 6.5, 13.6, q < 0 ? [0.5, 0.42, 0.34] : [0.34, 0.4, 0.5]); }
    F.cintre(u, v, 2, 5, 9.5, BAIE, ton(MUR, 1.16), 1); F.bandeau(u - l, u + l, v, C - 0.4, C + 0.8, 1, ton(MUR, 1.1));
    // fronton cintré autour du cadran, avec son épaisseur
    F.arc(u, v + 0.1, h, 0, 6.6, 0, Math.PI, 8, ton(MUR, 1.02)); F.arc(u, v + 0.7, h, 6, 7.1, 0, Math.PI, 8, ton(MUR, 1.25));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI, b = (k + 1) / 8 * Math.PI, Q = (q: number, y: number) => F.P(u + Math.cos(q) * 7.1, y, h + Math.sin(q) * 7.1); m.quad(Q(a, v + 0.7), Q(a, v - 4), Q(b, v - 4), Q(b, v + 0.7), BLANC, ton(MUR, 1.05)); }
    // cadran : couronne claire, verre sombre, douze heures et deux aiguilles (dix heures dix)
    F.arc(u, v + 0.45, h, R, R + 1.1, 0, 2 * Math.PI, 18, ton(CLAIR, 1.45)); F.arc(u, v + 0.35, h, 0, R + 0.1, 0, 2 * Math.PI, 18, [0.09, 0.12, 0.17]);
    for (let k = 0; k < 12; k++) F.arc(u, v + 0.6, h, R * 0.74, R * 0.94, k * Math.PI / 6 - 0.075, k * Math.PI / 6 + 0.075, 1, ton(CLAIR, 1.4));
    for (const [a, lg, e] of [[Math.PI * 5 / 6, 0.5, 0.3], [Math.PI / 6, 0.72, 0.2]]) { const c = Math.cos(a), s = Math.sin(a), q = R * lg; m.quad(F.P(u + s * e, v + 0.75, h - c * e), F.P(u + c * q + s * e * 0.5, v + 0.75, h + s * q - c * e * 0.5), F.P(u + c * q - s * e * 0.5, v + 0.75, h + s * q + c * e * 0.5), F.P(u - s * e, v + 0.75, h + c * e), BLANC, ton(CLAIR, 1.5)); }
    // toit d'ardoise en pavillon, lanternon et flèche
    F.pavillon(u, -6, 8.6, 8, h + 1.6, 35, [1, 0.96, 0.84, 0.58], ARDOISE); F.pavillon(u, -6, 1.5, 1.5, 35, 38, [1, 0.85], ton(MUR, 0.95)); F.pavillon(u, -6, 1.1, 1.1, 38, 41.5, [1, 0.05], ton(ARDOISE, 0.8)); }
  // l'hôtel de la gare, à l'ouest : cinq rangs de fenêtres, corniche et comble bas
  { const u0 = X(572), u1 = X(O.x0); F.objet((u0 + u1) / 2, -20); F.volume(u0, u1, -D + 8, 1.2, C + 3, MUR, ZINC); F.pavillon((u0 + u1) / 2, (9.2 - D) / 2, (u1 - u0) / 2, (D - 6.8) / 2, C + 3, C + 6.8, [1, 0.93], ARDOISE);
    F.objet((u0 + u1) / 2); F.bandeau(u0, u1, 1.2, C + 2.2, C + 3, 0.8, ton(MUR, 1.1)); F.face(u0, u1, 1.35, 5, 5.5, ton(MUR, 1.12));
    for (let i = 0; i < 9; i++) for (const [a, b] of [[0.6, 4.4], [6.2, 9], [10.2, 12.8], [14, 16.6]]) { const u = u0 + 3.1 + i * (u1 - u0 - 6.2) / 8; F.face(u - 0.75, u + 0.75, 1.4, a, b, BAIE); }
    // le bout ouest, au soleil le soir
    for (let i = 0; i < 6; i++) for (const [a, b] of [[6.2, 9], [10.2, 12.8], [14, 16.6]]) { const v = -4 - i * 8; m.quad(F.P(u1 + 0.15, v, a), F.P(u1 + 0.15, v - 1.5, a), F.P(u1 + 0.15, v - 1.5, b), F.P(u1 + 0.15, v, b), BLANC, BAIE); } }
  m.appoint = ap;
}

/** Ambassade des États-Unis (OSM 67106856) : pied de la façade sud, largeur, travées ; la grille de l'avenue Gabriel, d'un bout à l'autre du
 *  terrain, et les deux piles de son portail. La grille est dessinée par `bords.ts`, dans le maillage de celle des jardins. */
export const AMBASSADE = { x: -170, y: 189, l: 54, travees: 13, corniche: 14.8, haut: 20, grille: [[-197.8, 161.7], [-117, 167]], portail: [-147, -138.6] } as const;
export function ambassade(m: Maille, cartes: number[] | null): void {
  const A = AMBASSADE, L = A.l, C = A.corniche, F = facade(m, A.x, A.y, 1), r = rng(558), MUR: V3 = [0.84, 0.79, 0.68], CLA = ton(MUR, 1.14), TOIT: V3 = [0.44, 0.45, 0.46];
  F.objet(L / 2, -8); F.volume(0, L, -16, 0, A.haut - 1, MUR, TOIT);
  // bout est, sur la rue Boissy-d'Anglas
  for (const v of [-13, -8, -3]) for (const [b, h] of [[1.5, 3.9], [6.5, 9.9], [11.1, 13.4], [16.1, 18]]) for (const [e, q, t] of [[0.95, 0.1, CLA], [0.62, 0.18, BAIE]] as const) { const o = t === CLA ? 0.25 : 0; m.quad(F.P(L + q, v + e, b - o), F.P(L + q, v - e, b - o), F.P(L + q, v - e, h + o), F.P(L + q, v + e, h + o), BLANC, t); }
  // aile basse à l'ouest, et le corps en retrait autour de la cour
  F.volume(-26, -1, -26, 6, 7, ton(MUR, 0.97), TOIT); F.volume(0, 14, -46, -16, 17, ton(MUR, 0.97), TOIT); F.volume(36, L - 6, -46, -16, 17, ton(MUR, 0.97), TOIT);
  for (let i = 0; i < 6; i++) { const u = -23.5 + i * 4; F.face(u - 0.95, u + 0.95, 6.1, 1.2, 4.4, CLA); F.face(u - 0.65, u + 0.65, 6.2, 1.5, 4.1, BAIE); }
  F.bandeau(-26, -1, 6, 6.2, 7, 0.4, CLA);
  for (const u of [5, 17, 37, 49]) F.volume(u - 1.6, u + 1.6, -9, -7.8, A.haut + 1.8, [0.62, 0.58, 0.52], ton(TOIT, 0.8));
  // avant-corps : les cinq travées du milieu, un peu en avant, porte en plein cintre et balcon
  const pas = L / A.travees, a0 = 4 * pas, a1 = 9 * pas, av = 0.9; F.objet(L / 2); F.face(a0, a1, av, 0, A.haut - 1, MUR, 0.82, 1);
  for (const [u, d] of [[a0, 1], [a1, -1]]) m.quad(F.P(u, d > 0 ? 0 : av, 0), F.P(u, d > 0 ? av : 0, 0), F.P(u, d > 0 ? av : 0, A.haut - 1), F.P(u, d > 0 ? 0 : av, A.haut - 1), BLANC, ton(MUR, 0.9));
  for (const [u0, u1, v] of [[0, a0, 0], [a0, a1, av], [a1, L, 0]]) { F.objet((u0 + u1) / 2);
    for (const h of [1.1, 2.2, 3.3, 4.4]) F.face(u0, u1, v + 0.06, h, h + 0.12, ton(MUR, 0.62));
    F.bandeau(u0, u1, v, 5.2, 5.7, 0.25, CLA); F.bandeau(u0, u1, v, C, C + 0.8, 0.7, CLA); F.bandeau(u0, u1, v, A.haut - 1.4, A.haut - 1, 0.35, CLA);
    // balustrade du toit : garde-corps clair percé de vides
    F.face(u0, u1, v, A.haut - 1, A.haut + 0.2, CLA); for (let q = 0, n = Math.round((u1 - u0) / 2.1); q < n; q++) { const u = u0 + (q + 0.5) * (u1 - u0) / n; F.face(u - 0.65, u + 0.65, v + 0.08, A.haut - 0.75, A.haut - 0.1, ton(MUR, 0.45)); } }
  for (let i = 0; i < A.travees; i++) { const u = (i + 0.5) * pas, milieu = i > 3 && i < 9, v = milieu ? av : 0; F.objet(u);
    for (const [k, [b, h, l]] of [[1.5, 3.9, 0.62], [6.5, 9.9, 0.72], [11.1, 13.4, 0.66], [16.1, 18, 0.62]].entries()) {
      if (!k && i === 6) { F.cintre(u, v, 1.3, 0, 2.9, NOIR, CLA, 1); continue; }
      F.face(u - l - 0.28, u + l + 0.28, v + 0.1, b - 0.2, h + 0.35, CLA); 
      // deux vantaux aux grands étages, un seul en bas et à l'attique
      if (k === 0 || k === 3) F.face(u - l, u + l, v + 0.18, b, h, BAIE, 0.8, 1.2); else for (const s of [-1, 1]) F.face(s < 0 ? u - l : u + 0.07, s < 0 ? u - 0.07 : u + l, v + 0.18, b, h, BAIE, 0.8, 1.2);
      // l'étage noble : appui et corniche de fenêtre
      if (k === 1) { F.face(u - l - 0.5, u + l + 0.5, v + 0.4, h + 0.35, h + 0.7, CLA); F.face(u - l, u + l, v + 0.3, b, b + 0.75, [0.1, 0.1, 0.1]); } } }
  F.objet(L / 2); F.bandeau(a0 + pas, a1 - pas, av, 5.5, 6.5, 0.9, CLA);
  // drapeau sur le toit, vu des deux côtés : treize bandes et canton bleu
  { const u = L / 2, v = -3, h = A.haut + 5.4, w = 6.2, H = 3.4; F.volume(u - 0.09, u + 0.09, v - 0.18, v, h + H + 0.4, [0.8, 0.8, 0.8], CLA); F.objet(u + 3, v);
    const pli = (x: number) => 0.35 * Math.sin(x * 0.75);
    for (const s of [1, -1]) for (let k = 0; k < 2; k++) { const x0 = k * w / 2, x1 = x0 + w / 2, bande = (h0: number, h1: number, t: V3, d: number) => { const a = F.P(u + 0.1 + x0, v + pli(x0) + s * d, h + h0), b = F.P(u + 0.1 + x1, v + pli(x1) + s * d, h + h0), c = F.P(u + 0.1 + x1, v + pli(x1) + s * d, h + h1), e = F.P(u + 0.1 + x0, v + pli(x0) + s * d, h + h1); if (s > 0) m.quad(a, b, c, e, BLANC, t); else m.quad(b, a, e, c, BLANC, t); };
      bande(0, H, [0.95, 0.95, 0.95], 0); for (let q = 0; q < 7; q++) if (q < 4 || k) bande(H * q * 2 / 13, H * (q * 2 + 1) / 13, [0.75, 0.06, 0.09], 0.05);
      if (!k) bande(H * 6 / 13, H, [0.05, 0.09, 0.36], 0.05); } }
  // jardin : pelouses de part et d'autre de l'allée, arbres à l'ouest, façade dégagée
  const X = (u: number) => u - A.x; F.objet(X(-157), 14);
  for (const [x0, x1] of [[-196, -148.5], [-137, -118]]) m.quad([x0, 0.05, -167.6], [x1, 0.05, -167.6], [x1, 0.05, -187.5], [x0, 0.05, -187.5], BLANC, [0.17, 0.27, 0.08]);
  m.quad([-148.5, 0.04, -165.8], [-137, 0.04, -165.8], [-137, 0.04, -188], [-148.5, 0.04, -188], BLANC, [0.62, 0.57, 0.46]);
  massif(m, r, -195, 169, -168, 181, 12, cartes);
  // portail : deux piles de pierre surmontées d'un aigle, loge du gardien, piles de la grille
  const [[gx, gy], [hx, hy]] = A.grille, sur = (x: number) => gy + (hy - gy) * (x - gx) / (hx - gx);
  for (const x of A.portail) { const y = sur(x), Q = (dx: number, h: number, dy = 0): V3 => [x + dx, h, -(y + dy)]; boite(m, x, y, 1.9, 1.9, 0, 0, 4, CLA, CLA, 0.85); boite(m, x, y, 2.4, 2.4, 0, 4, 4.4, ton(MUR, 1.2)); boite(m, x, y, 0.8, 0.8, 0, 4.4, 6, ton(MUR, 1.05)); boite(m, x, y - 0.45, 0.4, 0.5, 0, 5.8, 6.3, ton(MUR, 1.15));
    for (const s of [-1, 1]) { const [a, b, c] = [Q(s * 0.3, 4.7), Q(s * 0.3, 6), Q(s * 1.2, 6.2, 0.2)]; m.tri(a, s > 0 ? c : b, s > 0 ? b : c, ton(MUR, 1.1)); m.tri(a, s > 0 ? b : c, s > 0 ? c : b, MUR); } }
  for (const x of [gx, -181, -164, -128, hx]) boite(m, x, sur(x), 0.9, 0.9, 0, 0, 3.7, CLA, CLA, 0.85);
  F.objet(X(-153)); F.volume(X(-157), X(-151), 15, 21, 3.4, MUR, TOIT); F.pavillon(X(-154), 18, 3.3, 3.3, 3.4, 4.8, [1, 0.3], ARDOISE);
}

type G = CanvasRenderingContext2D; type Mix = (hex: number, k: number, a?: number) => string;
/** Édifices de l'horizon peint à leur vraie place : (x, y) du relevé, largeur et hauteur réelles de la carte (m). */
export const VRAIS = { dome: { x: -62, y: -1325, l: 108, h: 107 }, tour: { x: -1415, y: -1560, l: 124, h: 330 } } as const;
/** Dôme des Invalides dans sa case de `w` × `h` (108 × 107 m) : corps de l'église et façade basse de l'hôtel, tambour à deux étages, calotte à
 *  côtes et trophées dorés sur plomb, lanternon et flèche d'or. Le soleil est à droite. Peu voilé : à 1,3 km c'est l'or qui le fait reconnaître. */
export function peindreDome(g: G, w: number, h: number, mix: Mix): void {
  const cx = w / 2, X = (m: number) => cx + m * w / 108, Y = (m: number) => h * (1 - m / 107), K = 0.3, or = 0.06;
  const rect = (a: number, b: number, h0: number, h1: number, c: string) => { g.fillStyle = c; g.fillRect(X(a), Y(h1), X(b) - X(a), Y(h0) - Y(h1)); };
  /** Volume rond ou plat éclairé de droite. */
  const pan = (a: number, b: number, h0: number, h1: number, sombre: number, clair: number, k: number) => { const d = g.createLinearGradient(X(a), 0, X(b), 0); d.addColorStop(0, mix(sombre, k)); d.addColorStop(0.68, mix(clair, k)); d.addColorStop(1, mix(clair, k + 0.05)); g.fillStyle = d; g.fillRect(X(a), Y(h1), X(b) - X(a), Y(h0) - Y(h1)); };
  pan(-54, 54, 0, 15, 0xb9ab90, 0xd8c9a8, K + 0.12); rect(-54, 54, 15, 20, mix(0x5b6673, K + 0.1));
  for (let i = -17; i < 18; i++) rect(i * 3 + 0.8, i * 3 + 2, 8, 12, mix(0x7a7060, K + 0.12));
  pan(-29, 29, 14, 31, 0x9d8f76, 0xe2d2ae, K); rect(-30, 30, 30, 32, mix(0xf0e3c4, K)); for (const u of [-23, -13, 9, 19]) rect(u, u + 4, 18, 27, mix(0x6e6452, K));
  pan(-17.5, 17.5, 32, 44, 0x92856d, 0xeadab6, K); for (let i = 0; i < 7; i++) rect(-15.4 + i * 4.7, -13.2 + i * 4.7, 33, 42.5, mix(0x5d5446, K));
  rect(-18.8, 18.8, 43.5, 45.5, mix(0xf4e8ca, K)); pan(-15, 15, 45.5, 54, 0x92856d, 0xe6d6b2, K); for (let i = 0; i < 6; i++) rect(-12.6 + i * 4.8, -10.6 + i * 4.8, 47, 52.5, mix(0x5d5446, K));
  rect(-16, 16, 53.5, 55, mix(0xf4e8ca, K));
  // calotte : profil surhaussé, plomb à gauche dans l'ombre, or partout ailleurs
  const calotte = (e: number) => { g.beginPath(); g.moveTo(X(-14.6 * e), Y(55)); g.bezierCurveTo(X(-14.8 * e), Y(68), X(-10 * e), Y(77), X(-3 * e), Y(81)); g.lineTo(X(3 * e), Y(81)); g.bezierCurveTo(X(10 * e), Y(77), X(14.8 * e), Y(68), X(14.6 * e), Y(55)); g.closePath(); };
  const d = g.createLinearGradient(X(-14.6), 0, X(14.6), 0); for (const [q, c] of [[0, 0x6f4d12], [0.3, 0xb27c1c], [0.62, 0xf0b93a], [0.76, 0xffe89a], [0.88, 0xe6ac34], [1, 0xb8811f]]) d.addColorStop(q, mix(c, or));
  calotte(1); g.fillStyle = d; g.fill(); g.save(); g.clip();
  // panneaux de plomb entre les côtes, ornés d'un trophée d'or
  for (let i = -2; i <= 2; i++) { const a = Math.sin(i * 0.52) * 14.6, l = Math.cos(i * 0.52) * 2.5; g.fillStyle = mix(0x4d4a42, 0.12, 0.62); g.beginPath(); g.moveTo(X(a - l), Y(57)); g.quadraticCurveTo(X(a * 0.9 - l * 0.8), Y(71), X(a * 0.35), Y(79)); g.quadraticCurveTo(X(a * 0.9 + l * 0.8), Y(71), X(a + l), Y(57)); g.closePath(); g.fill();
    g.fillStyle = mix(i < 0 ? 0xc08a26 : 0xffd55e, or); g.beginPath(); g.ellipse(X(a * 0.95), Y(63), Math.max(1.6, l * w / 108 * 0.62), h * 0.045, 0, 0, 7); g.fill(); }
  g.restore();
  // lanternon ajouré, puis flèche et croix
  rect(-4.6, 4.6, 80.5, 82.5, mix(0xf3c04a, or)); pan(-3.6, 3.6, 82.5, 91, 0x94661a, 0xffd970, or); for (const u of [-2.2, 0.7]) rect(u, u + 1.4, 83.5, 89, mix(0x5a4620, 0.1)); rect(-4.2, 4.2, 91, 92.4, mix(0xffdf83, or));
  g.fillStyle = mix(0xe8b03a, or); g.beginPath(); g.moveTo(X(-2.9), Y(92.4)); g.quadraticCurveTo(X(-0.9), Y(96), X(-0.55), Y(106.6)); g.lineTo(X(0.55), Y(106.6)); g.quadraticCurveTo(X(0.9), Y(96), X(2.9), Y(92.4)); g.fill(); rect(-1.7, 1.7, 103.4, 104.3, mix(0xe8b03a, or));
}

/** Distance (m) à la caméra où l'horizon peint tient ces cartes : avant le plan lointain de la caméra (1 200 m). */
export const RAYON_VRAI = 890;
/** Coins de la carte de l'édifice `q` vue de la caméra (cx, ch, cz) : ramenée à `RAYON_VRAI` m d'elle dans sa vraie direction, à sa vraie
 *  taille apparente ; à sa vraie place quand elle est plus près (T618). `pied` : hauteur de son pied. Ordre des coins de `quad` : bas gauche,
 *  bas droite, haut droite, haut gauche. */
export function carteVraie(q: { x: number; y: number; l: number; h: number }, cx: number, ch: number, cz: number, pied = 0): V3[] {
  const dx = q.x - cx, dz = -q.y - cz, d = Math.hypot(dx, dz), k = Math.min(1, RAYON_VRAI / d), tx = -dz / d * q.l / 2 * k, tz = dx / d * q.l / 2 * k, px = cx + dx * k, pz = cz + dz * k, bas = ch * (1 - k) + pied * k, haut = ch + (q.h - ch) * k + pied * k;
  return [[px - tx, bas, pz - tz], [px + tx, bas, pz + tz], [px + tx, haut, pz + tz], [px - tx, haut, pz - tz]];
}
/** Avant le rendu du panorama : repose les cartes vraies si la caméra a bougé de `PAS_VRAI` m (à 1,3 km : moins d'un dixième de pixel). `g.userData.vrais` :
 *  [édifice, premier sommet] ; (ox, oz) : décalage du panorama, qui suit la caméra hors de la place. `dome` : aucun lieu ne
 *  dessine le vrai dôme (témoin `dome-loin`, T782) ; sinon sa carte est repliée sur un point. */
export const PAS_VRAI = 0.15;
export function poserVrais(g: THREE.BufferGeometry, cam: THREE.Vector3, ox: number, oz: number, dome = true): void {
  const vu = (g.userData.vu ??= new THREE.Vector3(1e9, 0, 0)) as THREE.Vector3;
  if (vu.distanceToSquared(cam) < PAS_VRAI * PAS_VRAI && dome === (g.userData.dome ?? true)) return;
  vu.copy(cam); g.userData.dome = dome;
  const pos = g.attributes.position as THREE.BufferAttribute; pos.clearUpdateRanges();
  for (const [q, s] of g.userData.vrais as [Parameters<typeof carteVraie>[0], number][]) { const c = carteVraie(q, cam.x, cam.y, cam.z); const nul = q === VRAIS.dome && !dome; for (let k = 0; k < 4; k++) { const p = c[nul ? 0 : k]; pos.setXYZ(s + k, p[0] - ox, p[1], p[2] - oz); } pos.addUpdateRange(s * 3, 12); }
  pos.needsUpdate = true;
}

/** T618 : l'Arc de l'horizon peint. Sur la place, sa carte reste celle de toujours (906 m, pied à 7,5 m : rien n'y change). À l'ouest, elle
 *  gagne sur `fondu` m sa vraie place (x, y du relevé, `docs/details-arc.md`) et sa vraie taille : `l` × `h` sont celles de la carte, dont l'Arc
 *  peint occupe 92 % (44,8 × 50 m). `butte` : son pied tant que la chaussée qui monte de la ville lointaine (`rondpoint-loin`, 8 m à 905 m) est
 *  dessinée et que la caméra est avant `crete` ; au sol dès qu'un lieu, plat, la remplace. Le lieu qui dessine l'Arc nomme `arc-loin` dans `remplace`. */
export const ARC_LOIN = { x: -2124.7, y: -3.5, l: 48.6, h: 54.3, butte: 15, fondu: 200, crete: -706 } as const;
/** Avant le rendu du panorama, après `poserVrais` : pose la carte de l'Arc. `pente` : la chaussée qui monte est dessinée ; `montre` : aucun
 *  lieu ne dessine le vrai Arc (sinon la carte est repliée sur un point). Rien n'est écrit tant que rien ne change. */
export function poserArc(g: THREE.BufferGeometry, cam: THREE.Vector3, ox: number, oz: number, pente: boolean, montre: boolean): void {
  const a = g.userData.arc as { s: number; fixe: number[]; vu?: THREE.Vector3; etat?: number }, F = a.fixe, vu = (a.vu ??= new THREE.Vector3(1e9, 0, 0));
  const u = Math.min(1, Math.max(0, (-PLACE.halfW - cam.x) / ARC_LOIN.fondu)), t = u * u * (3 - 2 * u), pied = pente && cam.x > ARC_LOIN.crete ? ARC_LOIN.butte : 0;
  // état : 0 replié, 1 la carte de la place, sinon la vraie (avec ou sans butte)
  const etat = !montre ? 0 : t === 0 ? 1 : pied ? 2 : 3;
  if (etat === a.etat && (etat < 2 || vu.distanceToSquared(cam) < PAS_VRAI * PAS_VRAI)) return;
  a.etat = etat; vu.copy(cam);
  const pos = g.attributes.position as THREE.BufferAttribute;
  if (etat === 0) for (let k = 0; k < 4; k++) pos.setXYZ(a.s + k, F[0], F[1], F[2]);
  else if (etat === 1) for (let k = 0; k < 4; k++) pos.setXYZ(a.s + k, F[3 * k], F[3 * k + 1], F[3 * k + 2]);
  else { const c = carteVraie(ARC_LOIN, cam.x, cam.y, cam.z, pied);
    // la carte de la place est écrite bas droite, bas gauche, haut gauche, haut droite pour qui regarde l'ouest : coin pour coin
    for (let k = 0; k < 4; k++) { const v = c[k ^ 1], fx = F[3 * k] + ox, fy = F[3 * k + 1], fz = F[3 * k + 2] + oz; pos.setXYZ(a.s + k, fx + (v[0] - fx) * t - ox, fy + (v[1] - fy) * t, fz + (v[2] - fz) * t - oz); } }
  pos.addUpdateRange(a.s * 3, 12); pos.needsUpdate = true;
}

/** T1246 : repères de l'horizon peint vus de la butte, à leur place du relevé (positions OSM ramenées dans le repère du jeu, à 20 m près) et à leur
 *  taille : tour sombre de la rive gauche, dôme vert-de-gris, coupole du nord-ouest, flèches jumelles. `butte` : la butte peinte, que l'on ne voit pas de la vraie. */
export const VUS_BUTTE = { butte: null, barre: { x: 1185, y: -2311, l: 49, h: 208 }, opera: { x: 378, y: 984, l: 57, h: 57 }, coupole: { x: -651, y: 988, l: 58, h: 77 }, fleches: { x: 223, y: -762, l: 26, h: 62 } } as const;
/** Avant le rendu du panorama, en dernier. `montre` : aucun lieu ne dessine la vraie butte (témoin `butte-loin`) : les cartes gardent leur place
 *  de toujours, rien n'est écrit. Sinon la butte peinte est repliée sur un point et les autres suivent la caméra comme `poserVrais`. */
export function poserButte(g: THREE.BufferGeometry, cam: THREE.Vector3, ox: number, oz: number, montre: boolean): void {
  const e = (g.userData.butte ??= { vu: new THREE.Vector3(), montre: true }) as { vu: THREE.Vector3; montre: boolean };
  if (montre === e.montre && (montre || e.vu.distanceToSquared(cam) < PAS_VRAI * PAS_VRAI)) return;
  e.montre = montre; e.vu.copy(cam);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (const [nom, s, F] of g.userData.loin as [keyof typeof VUS_BUTTE, number, number[]][]) { const q = VUS_BUTTE[nom], c = montre || !q ? null : carteVraie(q, cam.x, cam.y, cam.z);
    for (let k = 0; k < 4; k++) { if (c) pos.setXYZ(s + k, c[k][0] - ox, c[k][1], c[k][2] - oz); else { const j = montre ? 3 * k : 0; pos.setXYZ(s + k, F[j], F[j + 1], F[j + 2]); } }
    pos.addUpdateRange(s * 3, 12); }
  pos.needsUpdate = true;
}
