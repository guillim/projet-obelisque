// Effets de l'Assaut (T1434) : chaque événement du jeu devient des particules, des marques et des objets. Tout est pris dans des réserves.
import * as THREE from 'three';
import { creerImpact, mondeAssaut, rayon, support } from '@shared/assaut/collision';
import type { ArmeId, EtatPartie, Evenement, Matiere } from '@shared/assaut/types';
import { CASE } from './atlas';
import { creerDouilles } from './douilles';
import { creerFumees } from './fumee';
import type { Main } from './main';
import { creerMarques } from './marques';
import type { Objets } from './objets';
import { creerParticules, type Naissance } from './particules';
import { MAX, type Soldats } from './soldats';
import { rangBip } from '../sons-synthese';
import { B } from '../../personnages/squelette';

/** Places d'objets après celles des soldats : six grenades et la charge. */
export const PLACES = 7;
const CHARGE = MAX + 6;
/** Poussière et éclats d'une matière : teinte, nombre d'éclats, étincelles, taille du trou. */
const IMPACT: Record<Matiere, { c: readonly [number, number, number]; eclats: number; feu: number; trou: number; poudre: number }> = {
  pierre: { c: [0.3, 0.27, 0.22], eclats: 8, feu: 1, trou: 0.075, poudre: 1 }, bois: { c: [0.24, 0.17, 0.105], eclats: 10, feu: 0, trou: 0.05, poudre: 0.45 }, metal: { c: [0.2, 0.2, 0.2], eclats: 0, feu: 11, trou: 0.04, poudre: 0.3 },
  sable: { c: [0.33, 0.28, 0.2], eclats: 5, feu: 0, trou: 0.09, poudre: 1.35 }, toile: { c: [0.3, 0.28, 0.24], eclats: 2, feu: 0, trou: 0.045, poudre: 0.6 }, bronze: { c: [0.2, 0.25, 0.2], eclats: 0, feu: 11, trou: 0.035, poudre: 0.25 },
};
const PUISSANCE: Record<ArmeId, number> = { couteau: 0, pistolet: 0.7, pistolet_lourd: 1, pm: 0.7, pompe: 1.5, assaut: 1.1, carabine: 0.85, precision: 1.8 };
const DOUILLE: Record<ArmeId, readonly [number, number]> = { couteau: [0, 0], pistolet: [0.022, 0], pistolet_lourd: [0.03, 0], pm: [0.022, 0], pompe: [0.06, 0.24], assaut: [0.042, 0], carabine: [0.045, 0], precision: [0.065, 0.66] };

export interface Effets { meshes: readonly THREE.Mesh[]; pas(dt: number, e: EtatPartie, ev: readonly Evenement[], moi: number, cam: THREE.PerspectiveCamera): void; vider(): void; liberer(): void }
export function creerEffets(soldats: Soldats, objets: Objets, main: Main): Effets {
  const P = creerParticules(), M = creerMarques(), F = creerFumees(), D = creerDouilles(), monde = mondeAssaut(), n: Naissance = P.n, choc = creerImpact(), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, p = new THREE.Vector3(), q = new THREE.Quaternion(), e1 = new THREE.Euler(), un = new THREE.Vector3(1, 1, 1), pente = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const mares = new Uint8Array(MAX), tour = new Float32Array(6); let bip = 0, feuCharge = 0, graine = 1, coups = 0, tireur = -1;
  const al = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; }, ec = () => al() * 2 - 1;
  const placer = (x: number, y: number, z: number) => { n.x = x; n.y = z; n.z = -y; }, lance = (x: number, y: number, z: number) => { n.vx = x; n.vy = z; n.vz = -y; }, teinte = (r: number, v: number, b: number, a: number) => { n.r = r; n.v = v; n.b = b; n.a = a; };

  function impact(x: number, y: number, z: number, nx: number, ny: number, nz: number, mat: Matiere, boite: number): void {
    const I = IMPACT[mat], l = M.eclairer(x, y, z, nx, ny, nz), c = I.c, lr = l.r * 0.5 + 0.3, lv = l.g * 0.5 + 0.28, lb = l.b * 0.5 + 0.28;
    // en haut des façades, les baies sont en retrait de la boîte : une marque y flotterait
    if (!(z > 4.2 && monde.boites[boite]?.genre === 'facade')) M.poser(x, y, z, nx, ny, nz, boite, I.trou * (1.15 + al() * 0.5), CASE.trou + (al() * 4 | 0), al() * 6.28, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.95);
    const g = I.poudre, gr = 0.8 + al() * 0.5;
    // jet sec hors du trou, nuage qui suit, voile qui reste
    for (let k = 0; k < 3; k++) { placer(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02); const f = (5.5 - k * 2) * gr; lance(nx * f + ec() * 3, ny * f + ec() * 3, nz * f + 0.5 + al() * 2.2); n.vie = 0.24 + al() * 0.12 + k * 0.1; n.t0 = 0.08 * g; n.t1 = (0.28 + k * 0.1) * g; n.image = CASE.gerbe + (al() * 4 | 0); teinte(c[0] * lr * 1.25, c[1] * lv * 1.25, c[2] * lb * 1.25, 0.95); n.trait = 0.03; n.frein = 7; n.poids = 2; P.naitre(); }
    for (let k = 0; k < 3; k++) { const f = 1 + k * 1.2; placer(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05); lance(nx * f + ec() * 0.6, ny * f + ec() * 0.6, nz * f + 0.25 + al() * 0.4); n.vie = (0.5 + al() * 0.5 + k * 0.35) * (0.6 + g * 0.5); n.t0 = 0.16 * g; n.t1 = (0.46 + k * 0.2) * g; n.image = CASE.volute + k; teinte(c[0] * lr * 1.15, c[1] * lv * 1.15, c[2] * lb * 1.15, 0.78 - k * 0.16); n.frein = 4; n.poids = -0.12; P.naitre(); }
    for (let k = 0; k < I.eclats; k++) { const bois = mat === 'bois'; placer(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02); lance(nx * (1.5 + al() * 3.5) + ec() * 1.8, ny * (1.5 + al() * 3.5) + ec() * 1.8, nz * 2 + 0.6 + al() * 2.4); n.vie = 0.5 + al() * 0.35; n.t0 = n.t1 = bois ? 0.009 + al() * 0.007 : 0.01 + al() * al() * 0.026; n.image = bois ? CASE.etincelle : CASE.eclat + k % 2; teinte(c[0] * lr * (bois ? 1.7 : 0.9), c[1] * lv * (bois ? 1.6 : 0.9), c[2] * lb * (bois ? 1.4 : 0.9), 1); n.poids = 9.8; n.frein = 0.6; if (bois) n.trait = 0.022; P.naitre(); }
    for (let k = 0; k < I.feu; k++) { placer(x, y, z); lance(nx * (2 + al() * 4) + ec() * 3, ny * (2 + al() * 4) + ec() * 3, nz * 3 + ec() * 2 + 1); n.vie = 0.12 + al() * 0.25; n.t0 = 0.011; n.t1 = 0.003; n.image = CASE.etincelle; teinte(3, 1.7, 0.6, 1); n.lueur = 1; n.trait = 0.02; n.poids = 9.8; n.frein = 2; P.naitre(); }
    if (I.feu > 3) { placer(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03); n.vie = 0.07; n.t0 = 0.12; n.t1 = 0.3; n.image = CASE.etoile; teinte(3, 2.1, 1, 1); n.lueur = 1; P.naitre(); }
  }
  function tir(a: Extract<Evenement, { type: 'tir' }>, e: EtatPartie, moi: number): void {
    const f = PUISSANCE[a.arme]; if (!f) return; const a1 = a.tireur === moi, s = e.soldats[a.tireur]; if (!s) return;
    // les plombs d'une même cartouche ne font qu'une flamme
    const premier = tireur !== a.tireur; tireur = a.tireur; if (a1) p.copy(main.bouche); else soldats.point(Math.min(a.tireur, MAX - 1), 'bouche', p); const x = p.x, y = -p.z, z = p.y;
    o.x = a.x; o.y = a.y; o.z = a.z; d.x = a.dx; d.y = a.dy; d.z = a.dz; const L0 = rayon(monde, o, d, 140, choc, false), L = L0 < 0 ? 140 : L0;
    // traceuse : du canon au point touché
    const tx = a.x + a.dx * L - x, ty = a.y + a.dy * L - y, tz = a.z + a.dz * L - z, t = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; coups++;
    if (t > 4) { const v = 260, k = v / t, av = a1 ? 2.2 : 0.6; placer(x + tx / t * av, y + ty / t * av, z + tz / t * av); lance(tx * k, ty * k, tz * k); n.vie = (t - av) / v * 1.05; n.t0 = n.t1 = a.arme === 'precision' ? 0.016 : 0.009; n.image = CASE.etincelle; teinte(2.6, 1.7, 0.75, a.arme === 'pompe' ? 0.35 : a1 ? 0.5 : 0.85); n.lueur = 1; n.trait = 0.008; P.naitre(); }
    if (!premier) return;
    for (let k = 0; k < 2; k++) { placer(x + a.dx * 0.05, y + a.dy * 0.05, z + a.dz * 0.05); lance(a.dx * (1.6 + k) + ec() * 0.2, a.dy * (1.6 + k) + ec() * 0.2, a.dz + 0.25); n.vie = 0.35 + al() * 0.35; n.t0 = 0.03 * f; n.t1 = (a1 ? 0.13 : 0.24) * f; n.image = CASE.volute + k; teinte(0.62, 0.56, 0.48, a1 ? 0.13 : 0.24); n.frein = 5; n.poids = -0.4; P.naitre(); }
    // filet qui s'échappe du canon après la rafale
    if (coups % 2) { placer(x + a.dx * 0.03, y + a.dy * 0.03, z + a.dz * 0.03); lance(a.dx * 0.25 + ec() * 0.06 + s.vx, a.dy * 0.25 + ec() * 0.06 + s.vy, 0.32 + al() * 0.15); n.vie = 0.8 + al() * 0.4; n.t0 = 0.02; n.t1 = (a1 ? 0.07 : 0.14) * f; n.image = CASE.filet; teinte(0.6, 0.57, 0.52, a1 ? 0.13 : 0.2); n.trait = 0.16; n.frein = 1.6; n.poids = -0.15; n.attente = 0.06; P.naitre(); }
    const c = DOUILLE[a.arme]; if (c[0]) { const K = a1 ? 1 : 1.6; if (a1) p.copy(main.ejection); else soldats.point(a.tireur, 'ejection', p); const dx = Math.sin(s.yaw), dy = -Math.cos(s.yaw), sup = support(monde, p.x, -p.z, p.y), v = 1.5 + al() * 0.8; D.jeter(p, dx * v + s.vx, 1.6 + al() * 0.6, -(dy * v) - s.vy, sup < 0 ? 0 : monde.boites[sup].z1, c[0] * K, soldats.jour[a.tireur], c[1]); }
    if (a1) return;
    placer(x + a.dx * 0.06, y + a.dy * 0.06, z + a.dz * 0.06); n.vie = 0.055; n.t0 = 0.075 * f; n.t1 = 0.12 * f; n.image = CASE.etoile + coups % 4; teinte(3.4, 2.1, 0.95, 1); n.lueur = 1; P.naitre();
    placer(x + a.dx * 0.14 * f, y + a.dy * 0.14 * f, z + a.dz * 0.14 * f); lance(a.dx * 4, a.dy * 4, a.dz * 4); n.vie = 0.045; n.t0 = 0.045 * f; n.t1 = 0.07 * f; n.image = CASE.flamme + coups % 4; teinte(3, 1.5, 0.55, 1); n.lueur = 1; n.trait = 0.022 * f; P.naitre();
    soldats.lueur.set(x, z, -y, 2.6 * f);
  }
  function sang(a: Extract<Evenement, { type: 'touche' }>, e: EtatPartie, moi: number): void {
    const s = e.soldats[a.cible], t = e.soldats[a.tireur]; if (!s) return; let dx = 0, dy = 0, dz = 0; if (t && t !== s) { dx = a.x - t.x; dy = a.y - t.y; dz = a.z - t.z - 1.5; } const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= L; dy /= L; dz /= L; const fort = Math.min(1, 0.4 + a.degats / 70), jour = 0.35 + 0.65 * soldats.jour[Math.min(a.cible, MAX - 1)];
    if (a.cible !== moi) {
      for (let k = 0; k < 3; k++) { placer(a.x, a.y, a.z); lance(dx * (0.6 + k * 1.1) + ec() * 0.5, dy * (0.6 + k * 1.1) + ec() * 0.5, dz + 0.3 + ec() * 0.3); n.vie = 0.28 + al() * 0.2; n.t0 = 0.03; n.t1 = (0.11 + k * 0.05) * fort; n.image = k ? CASE.volute + k : CASE.sang + (al() * 8 | 0); teinte(0.3 * jour, 0.018 * jour, 0.014 * jour, 0.75); n.frein = 5; n.poids = 1.5; P.naitre(); }
      for (let k = 0; k < 7 * fort; k++) { placer(a.x, a.y, a.z); lance(dx * (1 + al() * 3) + ec() * 1.1, dy * (1 + al() * 3) + ec() * 1.1, dz + 0.4 + al() * 1.6); n.vie = 0.45 + al() * 0.25; n.t0 = 0.007; n.t1 = 0.003; n.image = CASE.etincelle; teinte(0.28 * jour, 0.012 * jour, 0.01 * jour, 0.95); n.trait = 0.012; n.poids = 9.8; n.frein = 0.5; P.naitre(); }
    }
    // mur derrière, puis gouttes au sol
    if (L > 0.01 && t && t !== s) { o.x = a.x; o.y = a.y; o.z = a.z; d.x = dx; d.y = dy; d.z = dz; const r = rayon(monde, o, d, 3.2, choc, true); if (r > 0 && choc.nz < 0.5) M.poser(a.x + dx * r, a.y + dy * r, a.z + dz * r, choc.nx, choc.ny, choc.nz, choc.boite, (0.2 + 0.1 * r) * (0.7 + fort * 0.6), CASE.sang + (al() * 8 | 0), ec() * 0.9, 0.2, 0.012, 0.01, 0.9); }
    auSol(a.x + dx * (0.3 + al() * 0.5), a.y + dy * (0.3 + al() * 0.5), s.z, 0.16 + 0.14 * fort, CASE.gouttes + (al() * 4 | 0), 0.9);
  }
  function auSol(x: number, y: number, z: number, taille: number, image: number, a: number, pousse = 0): void { const b = support(monde, x, y, z + 0.1), h = b < 0 ? 0 : monde.boites[b].z1; if (b >= 0) { const q2 = monde.boites[b]; if (x < q2.x0 || x > q2.x1 || y < q2.y0 || y > q2.y1) return; } M.poser(x, y, h, 0, 0, 1, b, taille, image, al() * 6.28, 0.17, 0.009, 0.008, a, pousse); }
  function explosion(x: number, y: number, z: number, gros: boolean): void {
    const g = gros ? 3.1 : 1; z = Math.max(z, 0.15); soldats.lueur.set(x, z + 0.8 * g, -y, gros ? 500 : 140);
    const b = support(monde, x, y, z + 0.1); M.poser(x, y, b < 0 ? 0 : monde.boites[b].z1, 0, 0, 1, b, 1.25 * (gros ? 2.6 : 1), CASE.brulure + (al() * 4 | 0), al() * 6.28, 0.035, 0.03, 0.026, 0.88);
    // éclair, onde, feu bref, gerbes de terre, fumée sombre, couronne de poussière, étincelles, débris
    placer(x, y, z + 0.5 * g); n.vie = gros ? 0.26 : 0.11; n.t0 = 1.6 * g; n.t1 = 3.6 * g; n.image = CASE.halo; teinte(3, 1.5, 0.55, 0.9); n.lueur = 1; P.naitre();
    placer(x, y, z + 0.35 * g); n.vie = gros ? 0.16 : 0.08; n.t0 = 1.1 * g; n.t1 = 1.9 * g; n.image = CASE.etoile + coups % 4; teinte(4, 2.7, 1.3, 1); n.lueur = 1; P.naitre();
    placer(x, y, z + 0.3 * g); n.vie = gros ? 0.5 : 0.24; n.t0 = 0.4; n.t1 = 5 * g; n.image = CASE.anneau; teinte(0.9, 0.78, 0.62, gros ? 0.16 : 0.1); n.lueur = 1; P.naitre();
    for (let k = 0; k < (gros ? 24 : 11); k++) { const a = al() * 6.28, u = al(), v = (2 + al() * 7) * g * 0.75; placer(x + ec() * 0.25 * g, y + ec() * 0.25 * g, z + 0.15 + al() * 0.4 * g); lance(Math.cos(a) * v * (1 - u * 0.7), Math.sin(a) * v * (1 - u * 0.7), (0.5 + u * 6.5) * g * 0.8); n.vie = (0.16 + al() * 0.24) * (gros ? 2.4 : 1); n.t0 = 0.3 * g; n.t1 = (0.6 + al() * 0.5) * g; n.image = CASE.flamme + k % 4; teinte(2.3, 0.42, 0.06, 0.95); n.lueur = 0.35; n.frein = 4.5; n.poids = -2.5; P.naitre(); }
    for (let k = 0; k < (gros ? 26 : 15); k++) { const a = (k + al()) * (gros ? 0.242 : 0.419), u = k % 3 / 2, v = (5 + al() * 5) * (gros ? 2 : 1), h = 0.35 + u * 1.05 + al() * 0.45; placer(x + Math.cos(a) * 0.3 * g, y + Math.sin(a) * 0.3 * g, z); n.attente = 0.02 + al() * 0.05; lance(Math.cos(a) * v, Math.sin(a) * v, v * h); n.vie = (0.35 + al() * 0.4) * (gros ? 1.9 : 1); n.t0 = 0.2 * g; n.t1 = (0.5 + al() * 0.4) * g; n.image = CASE.gerbe + k % 4; teinte(0.15, 0.125, 0.095, 0.95); n.trait = 0.05; n.frein = 4.2; n.poids = 9; P.naitre(); }
    for (let k = 0; k < (gros ? 32 : 16); k++) { const a = al() * 6.28, u = al(), v = (1 + al() * 4) * g * 0.7, w = 0.13 + al() * 0.15; placer(x + ec() * 0.4 * g, y + ec() * 0.4 * g, z + 0.2 + u * 0.8 * g); lance(Math.cos(a) * v, Math.sin(a) * v, (0.4 + u * 3.6) * g * 0.7); n.vie = (1.3 + al() * (k % 3 ? 1.3 : 3.6)) * (gros ? 2.1 : 1); n.t0 = 0.35 * g; n.t1 = (1 + al() * 1.1) * g; n.image = CASE.volute + k % 4; teinte(w * 1.18, w, w * 0.8, 0.6); n.frein = 2.4; n.poids = -0.55; n.attente = 0.04 + al() * 0.12 * g; P.naitre(); }
    for (let k = 0; k < (gros ? 26 : 16); k++) { const a = (k + al()) * (gros ? 0.242 : 0.393), v = (7 + al() * 4) * (gros ? 2 : 1); placer(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, z); lance(Math.cos(a) * v, Math.sin(a) * v, 0.25 + al() * 0.5); n.vie = (1 + al() * 1.2) * (gros ? 1.8 : 1); n.t0 = 0.2 * g; n.t1 = (0.7 + al() * 0.5) * g; n.image = CASE.volute + k % 4; teinte(0.42, 0.37, 0.29, 0.5); n.frein = 3.2; n.poids = -0.1; P.naitre(); }
    for (let k = 0; k < (gros ? 40 : 24); k++) { const a = al() * 6.28, v = (6 + al() * 13) * (gros ? 1.6 : 1); placer(x, y, z + 0.1); lance(Math.cos(a) * v, Math.sin(a) * v, 2 + al() * 10); n.vie = 0.3 + al() * 0.55; n.t0 = 0.013 * (gros ? 1.8 : 1); n.t1 = 0.004; n.image = CASE.etincelle; teinte(4, 2, 0.6, 1); n.lueur = 1; n.trait = 0.024; n.poids = 9.8; n.frein = 1.2; P.naitre(); }
    for (let k = 0; k < (gros ? 30 : 20); k++) { const a = al() * 6.28, v = 2 + al() * 7; placer(x, y, z + 0.1); lance(Math.cos(a) * v, Math.sin(a) * v, 3 + al() * 7); n.vie = 1 + al() * 0.6; n.t0 = n.t1 = (0.018 + al() * al() * 0.06) * (gros ? 2 : 1); n.image = CASE.eclat + k % 2; teinte(0.13, 0.115, 0.095, 1); n.poids = 9.8; n.frein = 0.3; P.naitre(); }
  }
  function eclat(genre: string, x: number, y: number, z: number): void {
    if (genre === 'aveuglante') { placer(x, y, z + 0.6); n.vie = 0.22; n.t0 = 1.6; n.t1 = 4.5; n.image = CASE.halo; teinte(6, 6, 6.4, 1); n.lueur = 1; P.naitre(); soldats.lueur.set(x, z + 0.3, -y, 200); for (let k = 0; k < 18; k++) { const a = al() * 6.28, v = 4 + al() * 8; placer(x, y, z + 0.1); lance(Math.cos(a) * v, Math.sin(a) * v, 1 + al() * 6); n.vie = 0.2 + al() * 0.35; n.t0 = 0.012; n.t1 = 0.003; n.image = CASE.etincelle; teinte(4, 4, 4.2, 1); n.lueur = 1; n.trait = 0.02; n.poids = 9.8; n.frein = 2; P.naitre(); } }
    for (let k = 0; k < 8; k++) { const a = al() * 6.28; placer(x, y, z + 0.1); lance(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.4 + al()); n.vie = 0.8 + al() * 0.8; n.t0 = 0.15; n.t1 = 0.7; n.image = CASE.volute + k % 4; teinte(0.72, 0.7, 0.66, 0.45); n.frein = 2.5; n.poids = -0.2; P.naitre(); }
  }
  function chargeEtGrenades(dt: number, e: EtatPartie, moi: number): void {
    for (let k = 0; k < 6; k++) { const g = e.grenades[k], i = MAX + k; if (!g) { objets.poser(i, null); continue; } const v = Math.sqrt(g.vx * g.vx + g.vy * g.vy + g.vz * g.vz); tour[k] += dt * v * 2.2; objets.poser(i, g.genre); q.setFromEuler(e1.set(tour[k], Math.atan2(g.vy, g.vx), tour[k] * 0.6)); objets.M[i].compose(p.set(g.x, g.z + 0.02, -g.y), q, un); objets.soleil[i] = 0.8; }
    const c = e.charge, porte = c.etat === 'portee' && c.porteur !== null, s = porte ? e.soldats[c.porteur!] : undefined; objets.soleil[CHARGE] = 0.8; if (c.etat === 'absente' || c.etat === 'explosee' || porte && (!s || s.id === moi && s.vivant || c.porteur! >= MAX)) { objets.poser(CHARGE, null); return; }
    objets.poser(CHARGE, 'charge'); const m = objets.M[CHARGE];
    if (s) {
      const P1 = soldats.poses[s.id]; if (c.duree > 0) m.makeRotationY(s.yaw - Math.PI / 2).setPosition(s.x + Math.cos(s.yaw) * 0.56, s.z, -s.y - Math.sin(s.yaw) * 0.56);
      else { const os = P1.os; m.compose(p.set(-0.335, 0.06, 0).applyQuaternion(os.Q[B.spine_03]).add(os.P[B.spine_03]), q.copy(os.Q[B.spine_03]), un).multiply(DOS).premultiply(P1.racine); objets.soleil[CHARGE] = soldats.jour[s.id]; }
      objets.voyant(0.25); return;
    }
    m.makeRotationY(0.5).setPosition(c.x, c.z, -c.y); if (c.etat !== 'posee') { objets.voyant(c.etat === 'tombee' ? 0.6 : 0); return; }
    const b = rangBip(c.restant); if (b !== bip) { bip = b; feuCharge = 1; placer(c.x, c.y, c.z + 0.17); n.vie = 0.16; n.t0 = 0.12; n.t1 = 0.34; n.image = CASE.halo; teinte(3, 0.25, 0.1, 0.8); n.lueur = 1; P.naitre(); } feuCharge *= Math.exp(-dt * 12); objets.voyant(0.1 + feuCharge * 4);
  }
  const DOS = new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(pente);

  return {
    meshes: [M.mesh, D.mesh, F.mesh, P.mesh],
    pas(dt, e, ev, moi, cam) {
      tireur = -1;
      for (let k = 0; k < ev.length; k++) {
        const a = ev[k];
        if (a.type === 'tir') tir(a, e, moi); else if (a.type === 'impact') impact(a.x, a.y, a.z, a.nx, a.ny, a.nz, a.matiere, a.boite); else if (a.type === 'touche') sang(a, e, moi); else if (a.type === 'explosion') explosion(a.x, a.y, a.z, a.source === 'charge'); else if (a.type === 'grenade' && a.phase === 'eclat' && a.genre !== 'explosive') eclat(a.genre, a.x, a.y, a.z);
      }
      // la mare vient sous le buste, une fois le corps à terre
      for (let i = 0; i < MAX; i++) { const w = soldats.poses[i], s = e.soldats[i]; if (!w.morte || !s) mares[i] = 0; else if (!mares[i] && w.depuisMort > 1.1) { mares[i] = 1; p.copy(w.os.P[B.spine_02]).applyMatrix4(w.racine); auSol(p.x, -p.z, s.z, 0.74 + al() * 0.2, CASE.flaque + i % 4, 0.96, 1); } }
      chargeEtGrenades(dt, e, moi); P.pas(dt); M.pas(dt); D.pas(dt); F.pas(dt, e, cam);
    },
    vider() { P.vider(); M.vider(); D.vider(); F.vider(); mares.fill(0); bip = feuCharge = 0; },
    liberer() { P.liberer(); M.liberer(); D.liberer(); F.liberer(); },
  };
}
