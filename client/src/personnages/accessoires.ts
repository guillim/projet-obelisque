// T158 : ce que les gens portent : sac à dos, sacoche en bandoulière, casquette, chapeau de paille, lunettes de soleil. Formes
// faites par ce fichier (aucun fichier, aucune marque), quatre maillages instanciés qui partagent un matériau et un programme :
// au plus quatre appels de dessin, aucun quand personne n'en porte à portée. Chaque objet suit un os du corps dessiné (la matrice
// de peau de cet os, celle qui déforme le maillage : il suit donc chutes, relevés, prises et balancements) et est posé par modèle
// du paquet d'après son maillage au repos : ellipse de la tête au ras du front, plan du dos et de la poitrine, dessus de l'épaule,
// yeux. Un couvre-chef n'est donné qu'aux têtes qu'il recouvre sans rien traverser (ni chignon ni coiffure large).
// Loin, l'œil ne les lit plus : ils s'effacent en trame (aucune transparence) avant la distance où une personne des foules prend
// son corps complet, donc sans saut ; pendant un câlin ou une prise ils s'effacent aussi (les mains de l'autre se posent sur le dos).
// T299 : sacs et lunettes refaits pour se lire comme des objets à 2 m de la caméra : toile souple à deux tons, rabat, poche cousue,
// fermeture éclair, passepoil, bretelles rembourrées posées sur les épaules ; verres arrondis, monture fine, léger reflet du ciel.
import '../elague';
import * as THREE from 'three';
import { Fiches, Lot, boutABout, fiche, lotir, parClasse, type Plan } from './lots';
import { B } from './squelette';
import { melange } from './motifs';
import type { Proche } from './proches';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { ombrePlateau, SH } from '../soleil';
import { partSoleil } from './materiaux';
import { feuSurCorps } from './feux';
import { FESTIVAL } from './tenues';
import { MAILLE_GLSL, MAILLE_NORMALE, coupeBonnet, formeBonnet, posesBonnet } from './bonnets';
import { BONNET, enBonnet, formeTete, laineDe } from './hiver';

export const SAC = 1, SACOCHE = 2, CASQUETTE = 4, PAILLE = 8, LUNETTES = 16;
/** Distances à la caméra (m) : entier en deçà de la première, effacé au-delà de la seconde. Promeneurs (toujours en corps
 *  complet) : jusqu'où un sac se lit encore à la taille du téléphone (une personne fait 21 px à 22 m). Gens des foules : la seconde
 *  reste sous la distance où ils prennent un corps complet (14 m, PRES_D de concert.ts) : ils arrivent sans rien et l'objet se
 *  dessine en approchant ; ils le perdent avant de reprendre leur corps de foule (16 m). */
export const PORTEE = [19, 22] as const, PORTEE_FOULE = [11, 13.5] as const, PORTEE_LUNETTES = [6.5, 9] as const;
/** T437 : les bonnets : effacés en trame sur la laine peinte, de même volume ; forme fine en deçà de `fin` (m), avec sa marge. */
export const PORTEE_BONNET = [14, 17] as const, BONNET_FIN = { d: 6, marge: 0.4 } as const;
/** T393 : la nuit du festival, ni lunettes de soleil ni chapeau de paille. */
const NUIT = SAC | SACOCHE | CASQUETTE;
/** Vitesse (par seconde) à laquelle les objets s'effacent quand un câlin ou une prise commence, et reviennent ensuite. */
export const PRISE_S = 5;
/** Délai (s) entre la fin d'un câlin ou d'une prise et le début du retour des objets : les bras de l'autre quittent le dos en
 *  ligne droite pendant ce temps (poids de l'étreinte de calin.ts : nul 0,33 s après la fin au plus tôt). Revenu tout de suite, le
 *  sac réapparaissait autour de l'avant-bras encore posé (T164). */
export const DEGAGE_S = 0.4;
// T398 : pas de teinte claire pour les couvre-chefs (une casquette crème se lisait comme un crâne chauve)
const TEINTES = [0x1c2b4a, 0xb3362b, 0x2f2f33, 0xd8a23a, 0x3f5f4a, 0x5b7d9c, 0x8a4b2b].map(h => new THREE.Color(h));
// toiles des sacs : marine, anthracite, olive, bordeaux, havane, sapin, rouge, canard, moutarde, gris bleu (aucune claire : un sac
// crème au soleil se lisait comme un bloc de mousse blanche) ; montures : noire, écaille, dorée, bordeaux, marine, acier
export const TOILES = [0x1f2d4d, 0x303036, 0x4a5232, 0x6b2231, 0x9a7446, 0x2f4a3a, 0xa8322a, 0x1f6f78, 0xc48f2e, 0x5b6b7c].map(h => new THREE.Color(h));
const MONTURES = [0x0d0d0f, 0x3a2414, 0x8a6a2c, 0x5c1f1f, 0x1d2a44, 0xa9a9ae].map(h => new THREE.Color(h));
/** Tenue playa : l'argent de la casquette (les reflets irisés viennent du nuanceur, sorte 3). */
const ARGENT = new THREE.Color(0xb9c2cc);
// profondeur du buste (dos → poitrine) et demi-largeur d'épaules du gabarit sur lequel sacs et bretelles sont dessinés
const BUSTE = 0.26, EPAULE = 0.21, SANGLE_Z = -0.1;

/** Ce que porte une personne, d'après sa graine : rien pour quatre sur dix, un objet pour la plupart des autres, deux pour 8 %. */
export function porte(g: number, chapeau: boolean): number {
  const u = melange(g ^ 0x51ed27) % 100;
  const q = u < 12 ? SAC : u < 22 ? SACOCHE : u < 31 ? CASQUETTE : u < 38 ? PAILLE : u < 50 ? LUNETTES : u < 55 ? SAC | LUNETTES : u < 58 ? SACOCHE | CASQUETTE : u < 60 ? PAILLE | LUNETTES : 0;
  return chapeau ? q : q & ~(CASQUETTE | PAILLE);
}

class Forme {
  pos: number[] = []; nor: number[] = []; col: number[] = []; part: number[] = []; idx: number[] = [];
  /** Ajoute une géométrie : teinte de base (multipliée par la teinte de la personne, sauf `fixe`) et, si la géométrie en porte une,
   *  par l'ombre peinte `k` de chaque sommet ; sorte : 0 toujours dessiné, sinon seulement pour les instances de cette sorte
   *  (casquette 1, chapeau de paille 2 ; gourde du sac 1) ; lisse : part de poli (verres, boucles), 0 pour la toile. */
  plus(g: THREE.BufferGeometry, hex: number, fixe = false, sorte = 0, lisse = 0): this {
    const p = g.attributes.position, nm = g.attributes.normal, om = g.attributes.k, o = this.pos.length / 3, c = new THREE.Color(hex);
    for (let i = 0; i < p.count; i++) { const k = om ? om.getX(i) : 1; this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(nm.getX(i), nm.getY(i), nm.getZ(i)); this.col.push(c.r * k, c.g * k, c.b * k, lisse); this.part.push(sorte * 2 + (fixe ? 1 : 0)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(o + i);
    return this;
  }
  fin(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aCol', f(this.col, 4)); g.setAttribute('aPart', f(this.part, 1));
    g.setIndex(this.idx); return g;
  }
}
/** Ruban le long d'une ligne de points, large de `l` dans la direction `w` de chaque point (ou une seule pour tous). */
function ruban(pts: THREE.Vector3[], w: THREE.Vector3 | THREE.Vector3[], l: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  pts.forEach((p, i) => { const d = Array.isArray(w) ? w[i] : w; pos.push(p.x - d.x * l / 2, p.y - d.y * l / 2, p.z - d.z * l / 2, p.x + d.x * l / 2, p.y + d.y * l / 2, p.z + d.z * l / 2); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const D = Math.PI / 180, rond = (t: number) => Math.sqrt(1 - (1 - Math.min(1, Math.max(0, t))) ** 2), sp = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
type F2 = (s: number, t: number) => number;
/** Nappe de (nu + 1) × (nv + 1) points P(s, t), s et t de 0 à 1 ; k(s, t) : ombre peinte du sommet (1 : teinte entière). */
function nappe(P: (s: number, t: number) => THREE.Vector3, nu: number, nv: number, k?: F2): THREE.BufferGeometry {
  const pos: number[] = [], om: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = P(s, t), a = j * (nu + 1) + i; pos.push(p.x, p.y, p.z); om.push(k ? k(s, t) : 1); if (i && j) idx.push(a - nu - 2, a - nu - 1, a - 1, a - nu - 1, a, a - 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(om), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Sangle posée sur le corps le long de `pts` : large de l dans la direction w, bombée de h au milieu et rentrée de h aux bords, pour
 *  qu'elle ne flotte ni ne disparaisse quand le corps s'écarte de quelques millimètres du gabarit. */
function sangle(pts: THREE.Vector3[], w: THREE.Vector3 | THREE.Vector3[], l: number, h: number): THREE.BufferGeometry {
  const n = pts.length - 1, c = V(BUSTE / 2, -0.25, 0), d = (i: number) => Array.isArray(w) ? w[i] : w;
  const N = pts.map((p, i) => { const m = pts[Math.min(i + 1, n)].clone().sub(pts[Math.max(i - 1, 0)]).cross(d(i)).normalize(); return m.dot(p.clone().sub(c)) < 0 ? m.negate() : m; });
  return nappe((s, t) => { const i = Math.round(t * n); return pts[i].clone().addScaledVector(d(i), l * (s - 0.5)).addScaledVector(N[i], h * (1 - 2 * Math.abs(2 * s - 1))); }, 2, n, s => s === 0.5 ? 1 : 0.7);
}
/** Point d'un sac souple, sections en rectangle arrondi empilées. a : angle autour en degrés (0 : la face qu'on voit de dos),
 *  v : 0 au fond, 1 en haut, o : écart à la toile (une pièce cousue dessus). */
type Toile = (a: number, v: number, o?: number) => THREE.Vector3;
const toile = (x: number, y: number, z: number, h: number, dp: number, lg: number, fuite: number, p: number, r0: number, r1: number, r2: number): Toile => (a, v, o = 0) => {
  const e = rond(v / r0), d = dp * (1 - fuite * v) * e * rond((1 - v) / r2) + o;
  return V(x - d + o - d * sp(Math.cos(a * D), p), y + h * v + o * (2 * v - 1), z + (lg * (1 - 0.15 * v) * e * rond((1 - v) / r1) + o) * sp(Math.sin(a * D), p));
};
const nb = (v: number | ((s: number) => number), s: number) => typeof v === 'number' ? v : v(s);
/** Le corps du sac : anneaux aux angles A et aux hauteurs H de la toile. */
const corps = (T: Toile, A: number[], H: number[], k: F2) => nappe((s, t) => T(A[Math.round(s * (A.length - 1))], H[Math.round(t * (H.length - 1))]), A.length - 1, H.length - 1, k);
/** Pièce cousue sur la toile, de l'angle a0 à a1 et de la hauteur v0 à v1 (fixes ou selon s), écartée de o(s, t). */
const piece = (T: Toile, a0: number, a1: number, v0: number | ((s: number) => number), v1: number | ((s: number) => number), nu: number, nv: number, o: F2, k?: F2) =>
  nappe((s, t) => { const b = nb(v0, s); return T(a0 + (a1 - a0) * s, b + (nb(v1, s) - b) * t, o(s, t)); }, nu, nv, k);
const NOIR = 0x1b1b20, pt = (s: number) => (p: number[]) => V(p[0], p[1], p[2] * s);

/** Repère des sacs : x = 0 le plan du dos, x = BUSTE la poitrine, y = 0 le dessus de l'épaule, z les côtés (gauche : z négatif).
 *  Sac à dos : plus large et plus profond en bas (il pend), haut en épaule fuyante, dos plat à 11 mm du dos ; rabat à passepoil,
 *  sangle et boucle, poche de devant cousue et sa fermeture éclair, fond renforcé, poches de côté, poignée, gourde (sorte 1). */
export function formeSac(): THREE.BufferGeometry {
  const T = toile(-0.011, -0.475, 0, 0.42, 0.077, 0.125, 0.3, 0.55, 0.1, 0.3, 0.5), gonfle: F2 = (s, t) => 0.003 + 0.027 * (Math.sin(Math.PI * s) * Math.sin(Math.PI * t)) ** 0.5, bord = (s: number) => 0.67 - 0.09 * Math.sin(Math.PI * s) ** 2;
  const f = new Forme().plus(corps(T, [-135, -101, -67, -34, 0, 34, 67, 101, 135, 225], [0, 0.03, 0.12, 0.3, 0.55, 0.78, 0.93, 1], (_, t) => 0.6 + 0.4 * t), 0xffffff)
    .plus(piece(T, -128, 128, 0.02, 0.16, 6, 1, () => 0.003), 0x2a2a30, true)
    .plus(piece(T, -58, 58, 0.15, 0.5, 4, 3, gonfle, (s, t) => s * t * (1 - s) * (1 - t) ? 0.72 + 0.2 * t : 0.4), 0xffffff)
    .plus(piece(T, -46, 46, 0.396, 0.412, 4, 1, (s, t) => gonfle(0.1 + 0.8 * s, 0.7 + 0.05 * t) + 0.003), 0x0e0e12, true)
    .plus(piece(T, -128, 128, bord, 1, 6, 3, () => 0.006, (_, t) => 0.8 + 0.25 * t), 0xffffff)
    .plus(piece(T, -128, 128, s => bord(s) - 0.011, bord, 6, 1, () => 0.008), NOIR, true)
    .plus(piece(T, -6, 6, 0.5, 0.6, 1, 1, () => 0.011), NOIR, true).plus(piece(T, -9, 9, 0.52, 0.56, 1, 1, () => 0.015), 0x8c8c88, true, 0, 0.5)
    .plus(ruban([V(-0.03, -0.068, -0.028), V(-0.038, -0.03, 0), V(-0.03, -0.068, 0.028)], V(1, 0, 0), 0.018), NOIR, true)
    .plus(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 6, 1, true).translate(-0.075, -0.35, 0.118), 0x7d9aa8, true, 1, 0.5).plus(new THREE.CylinderGeometry(0.014, 0.021, 0.04, 5).translate(-0.075, -0.25, 0.118), 0x26262b, true, 1);
  for (const s of [-1, 1]) {
    f.plus(piece(T, s * 66, s * 128, 0.07, 0.36, 2, 1, (u, t) => 0.003 + 0.012 * Math.sin(Math.PI * u) * (0.5 + t), (_, t) => 0.7 + 0.5 * t), 0x33333a, true);
    // bretelle rembourrée : du haut du sac, par-dessus l'épaule, jusqu'au bas des côtes ; puis la sangle revient au sac sous le bras
    f.plus(sangle([[-0.03, -0.14, 0.07], [0.002, -0.095, 0.088], [0.012, -0.05, 0.1], [0.04, -0.014, 0.105], [0.105, 0, 0.105], [0.14, -0.012, 0.105], [0.178, -0.055, 0.105], [0.205, -0.1, 0.106], [0.225, -0.14, 0.106], [0.228, -0.19, 0.102], [0.226, -0.235, 0.098]].map(pt(s)), V(0, 0, 1), 0.05, 0.008), 0x2b2b31, true);
    f.plus(ruban([[0.228, -0.235, 0.1], [0.195, -0.33, 0.156], [0.06, -0.4, 0.168], [-0.02, -0.435, 0.125]].map(pt(s)), V(0.3, 0.95, 0).normalize(), 0.018), NOIR, true);
  }
  return f.fin();
}
/** Sacoche en bandoulière : besace molle à rabat arrondi, passepoil et boucle, sur le bas du dos à droite ; la sangle part de son
 *  bout gauche, monte le dos jusqu'à l'épaule gauche, redescend la poitrine jusqu'à la hanche droite et rejoint son bout droit.
 *  Même repère, mais la profondeur du buste est celle mesurée le long de la sangle et les côtés sont en mètres (ajuster). */
export function formeSacoche(): THREE.BufferGeometry {
  const T = toile(-0.004, -0.535, 0.065, 0.17, 0.036, 0.108, 0.3, 0.6, 0.12, 0.2, 0.2), bord = (s: number) => 0.44 - 0.14 * Math.sin(Math.PI * s);
  const w = V(0, 0.4, 0.92).normalize();
  const pts = [[-0.012, -0.375, -0.02], [-0.004, -0.25, -0.046], [0, -0.13, -0.071], [0.016, -0.055, -0.087], [0.04, -0.012, -0.096], [0.1, 0.004, -0.1], [0.15, -0.02, -0.086], [0.185, -0.07, -0.058], [0.225, -0.14, -0.019], [0.255, -0.2, 0.015], [0.26, -0.25, 0.043], [0.245, -0.34, 0.094], [0.23, -0.42, 0.139], [0.14, -0.455, 0.185], [0.02, -0.43, 0.178], [-0.03, -0.4, 0.15]].map(pt(1));
  return new Forme().plus(corps(T, [-140, -100, -60, -20, 20, 60, 100, 140, 220], [0, 0.06, 0.3, 0.7, 0.94, 1], (_, t) => 0.5 + 0.2 * t), 0xffffff)
    .plus(piece(T, -78, 78, bord, 1, 5, 2, () => 0.005, (_, t) => 0.82 + 0.2 * t), 0xffffff)
    .plus(piece(T, -78, 78, s => bord(s) - 0.07, bord, 5, 1, () => 0.007), NOIR, true)
    .plus(piece(T, -7, 7, 0.14, 0.34, 1, 1, () => 0.009), NOIR, true).plus(piece(T, -10, 10, 0.2, 0.27, 1, 1, () => 0.013), 0xb09a5a, true, 0, 0.5)
    .plus(sangle(pts, pts.map((_, i) => i < 13 ? w : V(0, 1, 0)), 0.034, 0.006), 0x8a8a8a).fin();
}
/** Couvre-chefs dans le repère de la tête : y = 0 le ras du front, ellipse de la tête de demi-axes 1, hauteur de la calotte 1.
 *  Sorte 1 : casquette (calotte, visière vers +x) ; sorte 2 : chapeau de paille (calotte droite, ruban, bord large). */
export function formeChapeau(): THREE.BufferGeometry {
  // T398, casquette : calotte aux côtés droits (elle descend de 3 cm derrière), bandeau, coutures des six panneaux, bouton, ouverture
  // de réglage derrière. C'était une demi-sphère unie posée haut : de dos, un crâne chauve.
  const bas1 = (a: number) => -0.1 - 0.36 * (0.5 - 0.5 * Math.cos(a)), dome = (a: number, t: number, o = 0) => { const y = Math.max(0, t), r = (1 - y ** 2.5) ** (1 / 2.5) + (t < 0 ? 0.035 : 0.02) + o; return V(r * Math.cos(a), t < 0 ? bas1(a) * -t : y * (1 + o) + 0.01, r * Math.sin(a)); };
  const HAUTS = [-1, 0, 0.45, 0.8, 0.96, 1], f = new Forme().plus(nappe((s, t) => dome(-s * Math.PI * 2, HAUTS[Math.round(t * 5)]), 12, 5, (_, t) => t < 0.1 ? 0.62 : 0.86 + 0.14 * t), 0xffffff, false, 1);
  for (let p = 0; p < 6; p++) f.plus(nappe((s, t) => dome((p + 0.5) * Math.PI / 3 + (s - 0.5) * 0.045 / Math.max(0.3, 1 - HAUTS[1 + Math.round(t * 3)] ** 3), HAUTS[1 + Math.round(t * 3)], 0.012), 1, 3), 0x6d6d6d, false, 1);
  f.plus(new THREE.SphereGeometry(0.1, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.0, 0), 0x9a9a9a, false, 1);
  f.plus(nappe((s, t) => { const a = Math.PI + (s - 0.5) * 0.95, h = 0.34 * Math.sin(Math.PI * s); return dome(a, 0, 0.022).setY(-0.2 + t * (h + 0.02)); }, 5, 1), 0x15110f, true, 1);
  const vis: THREE.Vector3[] = [], w: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) { const a = (i / 6 - 0.5) * 2.1, r = 1.36 + 0.36 * Math.cos(a * 1.5), y = -0.02 - 0.2 * (a / 1.05) ** 2; vis.push(V((1 + r) / 2 * Math.cos(a), y - 0.16 * (r - 1), (1 + r) / 2 * Math.sin(a))); w.push(V(Math.cos(a), -0.32, Math.sin(a)).multiplyScalar(r - 0.99)); }
  f.plus(ruban(vis, w, 1), 0xd4d4d4, false, 1);
  const tronc = new THREE.CylinderGeometry(0.88, 1, 1, 10, 2, true).translate(0, 0.5, 0), ty = tronc.attributes.position;
  // le ruban : l'anneau du milieu descendu au tiers de la calotte, la bande du bas en brun
  for (let i = 0; i < ty.count; i++) if (Math.abs(ty.getY(i) - 0.5) < 0.01) { ty.setY(i, 0.3); const k = 1 - 0.12 * 0.3; ty.setX(i, ty.getX(i) / 0.94 * k); ty.setZ(i, ty.getZ(i) / 0.94 * k); }
  const bas = tronc.clone(), haut = tronc.clone(), tri = (g: THREE.BufferGeometry, garde: (y: number) => boolean) => { const ix = g.index!, out: number[] = []; for (let i = 0; i < ix.count; i += 3) { const y = (ty.getY(ix.getX(i)) + ty.getY(ix.getX(i + 1)) + ty.getY(ix.getX(i + 2))) / 3; if (garde(y)) out.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); } g.setIndex(out); return g; };
  f.plus(tri(haut, y => y > 0.3), 0xd9b877, true, 2).plus(tri(bas, y => y <= 0.3), 0x3a2a20, true, 2);
  f.plus(new THREE.CircleGeometry(0.88, 10).rotateX(-Math.PI / 2).translate(0, 1, 0), 0xcfae6c, true, 2);
  const bord = new THREE.RingGeometry(1, 1.85, 12, 1).rotateX(-Math.PI / 2), by = bord.attributes.position;
  for (let i = 0; i < by.count; i++) if (Math.hypot(by.getX(i), by.getZ(i)) > 1.4) by.setY(i, -0.12);
  bord.computeVertexNormals(); f.plus(bord, 0xd9b877, true, 2);
  return f.fin();
}
/** Lunettes de soleil, en mètres : origine entre les yeux sur le plan des verres, +x devant ; branches vers le haut des oreilles.
 *  Deux verres ovales bombés et cambrés le long du visage, sombres en haut et plus clairs en bas, polis ; monture fine et pont à la
 *  teinte de la personne. */
export function formeLunettes(): THREE.BufferGeometry {
  const f = new Forme(), N = 10;
  for (const s of [-1, 1]) {
    // r : 0 au centre du verre, 1 à son bord, au-delà la monture ; i : tour du verre de 0 à 1
    const P = (r: number, i: number, o: number) => { const a = i * Math.PI * 2, q = Math.sin(a), z = s * (0.034 + r * 0.022 * sp(Math.cos(a), 0.9)), y = r * (q > 0 ? 0.015 : 0.018) * sp(q, 0.9) - 0.001; return V(o - 1.9 * z * z + 0.12 * y, y, z); };
    f.plus(nappe((u, t) => P(t, u, 0.003 * (1 - t)), N, 1, (u, t) => 0.8 - 0.5 * t * Math.sin(u * Math.PI * 2)), 0x2a2e38, true, 0, 1);
    f.plus(nappe((u, t) => P(1 + 0.15 * t, u, 0.001), N, 1), 0xffffff, false, 0, 0.5);
    f.plus(ruban([V(-0.006, 0.006, s * 0.058), V(-0.09, 0.008, s * 0.078)], V(0, 1, 0), 0.005), 0xffffff);
  }
  return f.plus(ruban([V(0.001, 0.008, -0.012), V(0.003, 0.01, 0), V(0.001, 0.008, 0.012)], V(0, 1, 0), 0.005), 0xffffff).fin();
}

/** Tenue playa (playa-velo.ts) : le cordon jaune de la casquette, en petits maillons ; repère des lunettes (origine entre les yeux sur le
 *  plan des verres, +x devant, y en haut, z côtés) : du bord de la casquette sur la tempe, devant l'oreille, le long de la mâchoire,
 *  sous le menton. Un ruban à deux faces dont l'ombre peinte alterne : des maillons, sans un triangle par maillon. */
export const CORDON = 0xf2cf1d;
export function formeCordon(): THREE.BufferGeometry {
  const f = new Forme(), M = 15;
  for (const s of [-1, 1]) {
    const pts = [[-0.066, 0.034, 0.086], [-0.07, -0.005, 0.087], [-0.066, -0.045, 0.081], [-0.052, -0.085, 0.069], [-0.032, -0.115, 0.052], [-0.012, -0.132, 0.028], [0.0, -0.137, 0]].map(p => V(p[0], p[1], p[2] * s));
    const c = new THREE.CatmullRomCurve3(pts), q = c.getSpacedPoints(M);
    f.plus(nappe((u, t) => { const i = Math.round(t * M), d = c.getTangentAt(Math.min(1, i / M)), n = q[i].clone().setY(0).normalize().cross(d).normalize(); return q[i].clone().addScaledVector(n, 0.008 * (u - 0.5)); }, 1, M, (_, t) => Math.round(t * M) % 2 ? 0.72 : 1), CORDON, true);
  }
  return f.fin();
}

export interface Ajustement { sac: THREE.Matrix4; sacoche: THREE.Matrix4; chapeau: THREE.Matrix4 | null; lunettes: THREE.Matrix4; /** tenue playa : la casquette, sur le volume du bonnet (hiver.ts), cheveux tassés dessous */ casquette?: THREE.Matrix4 }
/** Pose des objets sur un modèle du paquet, d'après son maillage au repos (+x devant, y en haut, z côtés). */
export function ajuster(m: Proche): Ajustement {
  const P = m.pos, n = P.length / 3, os = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = 1; j < 4; j++) if (m.bw[i * 4 + j] > m.bw[i * 4 + k]) k = j; os[i] = m.bi[i * 4 + k]; }
  // tête : sommet, bande sous le sommet (une coiffure large ou un chignon y dépasse), ellipse au ras du front
  let top = -9; for (let i = 0; i < n; i++) if (os[i] === B.head) top = Math.max(top, P[i * 3 + 1]);
  const boite = (y0: number, y1: number) => { let a = 9, b = -9, c = 0; for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (os[i] !== B.head || y < y0 || y > y1) continue; a = Math.min(a, P[i * 3]); b = Math.max(b, P[i * 3]); c = Math.max(c, Math.abs(P[i * 3 + 2])); } return { cx: (a + b) / 2, a: (b - a) / 2, b: c }; };
  const haut = boite(top - 0.05, top - 0.02), yB = top - 0.075, ras = boite(yB, yB + 0.03), H = top - yB;
  let chapeau: THREE.Matrix4 | null = null;
  if (haut.a <= 0.095 && haut.b <= 0.085) {
    let s = 1; for (let i = 0; i < n; i++) if (os[i] === B.head && P[i * 3 + 1] >= yB) s = Math.max(s, Math.hypot((P[i * 3] - ras.cx) / ras.a, P[i * 3 + 2] / ras.b, (P[i * 3 + 1] - yB) / H));
    chapeau = new THREE.Matrix4().makeTranslation(ras.cx, yB, 0).scale(V(ras.a * s + 0.009, H * s + 0.009, ras.b * s + 0.009));
  }
  // yeux : les sommets du globe, au même endroit de l'atlas de tous les modèles (le clignement de proches.ts les y trouve)
  let ex = 0, ey = 0, ek = 0, tempe = 0;
  for (let i = 0; i < n; i++) if (os[i] === B.head && Math.hypot((m.uv[i * 2] - 0.1325) / 0.035, (m.uv[i * 2 + 1] - 0.975) / 0.0233) < 1) { ex += P[i * 3]; ey += P[i * 3 + 1]; ek++; }
  ex /= Math.max(ek, 1); ey /= Math.max(ek, 1);
  for (let i = 0; i < n; i++) if (os[i] === B.head && Math.abs(P[i * 3 + 1] - ey) < 0.02 && P[i * 3] > ex - 0.11) tempe = Math.max(tempe, Math.abs(P[i * 3 + 2]));
  const lunettes = new THREE.Matrix4().makeTranslation(ex + 0.026, ey, 0).scale(V(1, 1, Math.min(1.1, Math.max(0.9, (tempe + 0.004) / 0.09))));
  // buste : plan du dos et de la poitrine entre les épaules et la taille ; dessus de l'épaule à 10 cm de l'axe (bandoulière) et
  // sous les bretelles du sac, dont l'écart suit la carrure
  const ep = m.joints[B.upperarm_l], tronc = new Set([B.spine_01, B.spine_02, B.spine_03, B.clavicle_l, B.clavicle_r]), ez = Math.abs(ep.z) / EPAULE;
  let dos = 9, poitrine = -9, dessus = -9, dessusSac = -9;
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], z = Math.abs(P[i * 3 + 2]); if (!tronc.has(os[i])) continue;
    if (z < 0.1 && y > ep.y - 0.34 && y < ep.y - 0.02) { dos = Math.min(dos, P[i * 3]); poitrine = Math.max(poitrine, P[i * 3]); }
    if (Math.abs(z - 0.1) < 0.015) dessus = Math.max(dessus, y);
    if (Math.abs(z - 0.105 * ez) < 0.015) dessusSac = Math.max(dessusSac, y); }
  // bandoulière : le dos et la poitrine là où elle passe, dans la tranche inclinée de l'épaule gauche à la hanche droite (la
  // poitrine la plus avancée est ailleurs : posée sur elle, la sangle flottait devant le sternum)
  // T303 : sur des épaules plus étroites que le gabarit (les trois femmes du paquet) les côtés se resserrent autour du passage de la
  // sangle sur l'épaule gauche (SANGLE_Z), qui ne bouge donc pas : en mètres, la sacoche restait sous le bras droit, dont les os
  // passaient à 0,5 à 1,3 cm de sa boîte à chaque foulée (5,6 à 6,5 cm ainsi ; les hommes, plus larges que le gabarit, ne changent pas)
  const cz = Math.min(1, ez);
  let dosB = 9, poitB = -9;
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1] - dessus + 0.248, z = P[i * 3 + 2] - 0.03; if (tronc.has(os[i]) && Math.abs(y * 0.447 + z * 0.894) < 0.03 && Math.abs(y * 0.894 - z * 0.447) < 0.07) { dosB = Math.min(dosB, P[i * 3]); poitB = Math.max(poitB, P[i * 3]); } }
  return { sac: new THREE.Matrix4().makeTranslation(dos, dessusSac, 0).scale(V((poitrine - dos) / BUSTE, 1, ez)), sacoche: new THREE.Matrix4().makeTranslation(dosB, dessus, SANGLE_Z * (1 - cz)).scale(V((poitB - dosB) / BUSTE, 1, cz)), chapeau, lunettes };
}

export interface Accessoires {
  /** Un modèle du paquet est arrivé : sa pose des objets (rang = son rang parmi les corps dessinés du paquet). */
  modele(rang: number, m: Proche, /** son rang dans le manifeste du paquet : son bonnet (T437) */ manifeste: number): void;
  debut(): void;
  /** La personne de graine g, dessinée sur le modèle `rang` avec les matrices de peau `mats` (12 nombres par os, à partir de off),
   *  à d mètres de la caméra ; k : 1, ou moins pendant un câlin ou une prise ; foule : personne des foules en corps complet. */
  poser(rang: number, g: number, mats: Float32Array, off: number, d: number, k: number, foule: boolean): void;
  fin(): void;
  /** Monde de Noël : tête nue sous le bonnet (ni couvre-chef d'été ni lunettes de soleil) ; les sacs restent. */
  hiver(on: boolean): void;
  /** T437 : le bonnet de la place i, de code de motif `code` (laine, coupe, ou tête nue), pour toute personne dessinée sur un corps du paquet. */
  coiffer(i: number, rang: number, code: number, mats: Float32Array, off: number, d: number, k: number, foule: boolean): void;
  /** Tenue playa (playa-velo.ts) : casquette argentée irisée, lunettes dorées et cordon jaune, au poids w (0 à 1) de la tenue. */
  playa(rang: number, mats: Float32Array, off: number, d: number, w: number): void;
  /** Tests : les maillages (sac, sacoche, couvre-chef, lunettes, bonnets fins puis légers, cordon). */
  mailles: THREE.InstancedMesh[];
}
const fondu = (d: number, p: readonly [number, number]) => Math.min(1, Math.max(0, (p[1] - d) / (p[1] - p[0])));

/** Teinte irisée de la casquette playa, t de 0 à 1 : turquoise, bleu, rose, violet, et retour. */
const IRIS_GLSL = `vec3 irisee( float t ) { const vec3 C[ 4 ] = vec3[ 4 ]( vec3( 0.32, 0.9, 0.88 ), vec3( 0.38, 0.55, 1.0 ), vec3( 1.0, 0.55, 0.85 ), vec3( 0.66, 0.46, 1.0 ) );
	float u = t * 4.0; int i = int( floor( u ) ) % 4; return mix( C[ i ], C[ ( i + 1 ) % 4 ], smoothstep( 0.0, 1.0, fract( u ) ) ); }
`;
const SORTE = parClasse('aPart'), PLAN: Plan = { niveau: SORTE.niveau, matrice: true, champs: [...SORTE.champs, ['aAcc', 'lotT( 3 )']] };
const NOMS = ['sac', 'sacoche', 'chapeau', 'lunettes', 'bonnet', 'pompon', 'bonnet-loin', 'pompon-loin', 'cordon'];
export function accessoires(cap: number, scene: THREE.Scene): Accessoires {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uOmbre = OMBRE_U; sh.uniforms.uOmbreK = { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) };
    // aAcc : teinte de la personne, puis 2 × sorte + présence (0 à 1) ; aPart : 2 × sorte + 1 si la couleur du sommet est fixe
    // (sorte 0 : dessiné pour toutes les instances) ; aCol : couleur du sommet, puis sa part de poli.
    // L'ombre cuite de la place est lue une fois par sommet, comme sur les personnes (materiaux.ts, ombreRecue).
    sh.vertexShader = 'attribute vec4 aCol; attribute float aPart; attribute vec4 aAcc; uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying vec3 vAccC; varying vec2 vAccF; varying vec3 vTri; varying float vSoleil; varying float vIris;\n' + sh.vertexShader.replace('#include <project_vertex>', `float accS = floor( aAcc.a * 0.5 + 0.01 );
	vTri = position; vAccF = vec2( aAcc.a - 2.0 * accS, aCol.a ); vIris = step( 2.5, accS ); /* sorte 3 : la casquette playa, irisée */ vAccC = mix( aCol.rgb * aAcc.rgb, aCol.rgb, mod( aPart, 2.0 ) );
	{ vec3 wpA = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz; vec2 gs = vec2( wpA.x, -wpA.z ) + uOmbreK.zw * max( wpA.y, 0.0 );
	vSoleil = ${partSoleil('gs')};${ombrePlateau('wpA', 'vSoleil')} }
#include <project_vertex>
	float accP = floor( aPart * 0.5 + 0.01 );
	if ( accP > 0.5 && abs( accP - ( accS > 2.5 ? 1.0 : accS ) ) > 0.5 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );`);
    sh.fragmentShader = 'varying vec3 vAccC; varying vec2 vAccF; varying vec3 vTri; varying float vSoleil; varying float vIris;\n' + IRIS_GLSL + MAILLE_GLSL + sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;'))
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vAccC;
	// présence partielle : trame fixe à l'écran, sans transparence
	if ( vAccF.x < 0.999 && vAccF.x <= fract( dot( floor( gl_FragCoord.xy ), vec2( 0.7548776662, 0.5698402910 ) ) ) ) discard;
	if ( vAccF.y < -0.5 ) diffuseColor.rgb *= maille( vTri, vAccF.y );`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + MAILLE_NORMALE)
      // parties polies (verres, boucles, gourde) : moins rugueuses, et un reflet du ciel réglé sur la lumière ambiante du moment
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( roughnessFactor, 0.22, max( vAccF.y, 0.0 ) ); roughnessFactor = mix( roughnessFactor, 0.34, vIris );')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	if ( vAccF.y > 0.0 ) { float accCiel = smoothstep( -0.2, 0.7, dot( reflect( -geometryViewDir, geometryNormal ), viewMatrix[ 1 ].xyz ) );
		reflectedLight.indirectSpecular += vAccF.y * irradiance * ( 0.15 + 1.1 * accCiel ) * ( 0.3 + 0.7 * pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.0 ) ); }
	// tenue playa : argent holographique, reflets froids qui glissent avec l'angle (jamais la couleur d'une peau, T371), la visière le plus
	if ( vIris > 0.5 ) { float nv = saturate( dot( geometryNormal, geometryViewDir ) ), vis = smoothstep( 1.04, 1.2, length( vTri.xz ) );
		vec3 iris = irisee( fract( 1.7 * ( 1.0 - nv ) + 0.9 * vTri.y + 0.35 * vTri.z ) );
		reflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), iris * 1.3, 0.35 + 0.35 * vis );
		reflectedLight.indirectSpecular += iris * ( irradiance * ( 0.5 + 0.9 * vis ) + 0.04 ) * ( 0.35 + 0.65 * pow( 1.0 - nv, 2.0 ) ); }`);
    feuSurCorps(sh, '( instanceMatrix * vec4( transformed, 1.0 ) ).xyz', 'normalize( mat3( instanceMatrix ) * objectNormal )');
    if (!sh.vertexShader.includes('vAccF = vec2') || /\/\/[^\n]*vAccC = mix/.test(sh.vertexShader) || !sh.fragmentShader.includes('directLight.color * vSoleil;') || !sh.fragmentShader.includes('vAccF.x <= fract') || !sh.fragmentShader.includes('accCiel )') || !sh.fragmentShader.includes('0.22, max( vAccF.y') || !sh.fragmentShader.includes('dFdx( mailleH )') || !sh.fragmentShader.includes('irisee( fract') || !sh.vertexShader.includes('vIris = step')) throw new Error('accessoires : nuanceur');
  };
  mat.customProgramCacheKey = () => 'accessoires'; mat.userData.nue = true;   // porté par quelqu'un qui bouge : la neige n'y tient pas (neige.ts)
  // T431 : tous les objets en un appel (lots.ts) ; les maillages d'avant sont ses fiches
  const f = new Fiches(cap, 4, NOMS.length); lotir(mat, PLAN, f);
  const mailles = [formeSac(), formeSacoche(), formeChapeau(), formeLunettes(), formeBonnet(true, false), formeBonnet(true, true), formeBonnet(false, false), formeBonnet(false, true), formeCordon()].map((g, j) => {
    const acc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); acc.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAcc', acc);
    const im = new THREE.InstancedMesh(g, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
    im.name = `accessoires-${NOMS[j]}`; fiche(im); scene.add(im); return im;
  });
  const q = boutABout(mailles.map(im => im.geometry), 'aPart', NOMS.map((_, j) => j)), lot = new Lot('lot-accessoires', q.g, mat, q.debuts, q.nombres, 0); scene.add(lot);
  const aj: (Ajustement | undefined)[] = [], M = new THREE.Matrix4(), nb = NOMS.map(() => 0), tetes: THREE.Matrix4[][] = [], fins = new Uint8Array(cap), laine = new THREE.Color(); let garde = ~0;
  const un = (j: number, mats: Float32Array, o: number, L: THREE.Matrix4, t: THREE.Color, a: number) => {
    const im = mailles[j], k = nb[j]; if (k >= cap) return; nb[j]++;
    M.set(mats[o], mats[o + 1], mats[o + 2], mats[o + 3], mats[o + 4], mats[o + 5], mats[o + 6], mats[o + 7], mats[o + 8], mats[o + 9], mats[o + 10], mats[o + 11], 0, 0, 0, 1).multiply(L);
    im.setMatrixAt(k, M); (im.geometry.attributes.aAcc as THREE.InstancedBufferAttribute).setXYZW(k, t.r, t.g, t.b, a);
  };
  return {
    mailles,
    modele(rang, m, manifeste) { const a = ajuster(m), t = formeTete(manifeste); tetes[rang] = posesBonnet(manifeste);
      // la casquette playa sur le volume du bonnet, où les cheveux sont tassés ; son bord monte vers le front (pente BONNET.pente) :
      // la casquette suit, à peine moins inclinée, visière au ras du front
      a.casquette = new THREE.Matrix4().makeTranslation(t.cx, t.y + BONNET.pente * t.rx * 0.55, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.atan(BONNET.pente) * 0.8)).scale(V(t.rx + 0.01, t.ry + 0.012, t.rz + 0.01)); aj[rang] = a; },
    debut() { nb.fill(0); },
    hiver(on) { garde = on ? SAC | SACOCHE : ~0; },
    poser(rang, g, mats, off, d, k, foule) {
      const a = aj[rang]; if (!a) return;
      const q = porte(g, !!a.chapeau) & (FESTIVAL.on ? garde & NUIT : garde); if (!q) return;
      const f = fondu(d, foule ? PORTEE_FOULE : PORTEE) * k, fl = fondu(d, PORTEE_LUNETTES) * k;
      if (f > 0) {
        if (q & SAC) un(0, mats, off + B.spine_03 * 12, a.sac, TOILES[(g >>> 8) % 10], (g >>> 16 & 1) * 2 + f);
        if (q & SACOCHE) un(1, mats, off + B.spine_02 * 12, a.sacoche, TOILES[(g >>> 8) % 10], f);
        if (q & (CASQUETTE | PAILLE) && a.chapeau) un(2, mats, off + B.head * 12, a.chapeau, TEINTES[(g >>> 12) % 7], (q & PAILLE ? 4 : 2) + f);
      }
      if (q & LUNETTES && fl > 0) un(3, mats, off + B.head * 12, a.lunettes, MONTURES[(g >>> 20) % 6], fl);
    },
    playa(rang, mats, off, d, w) {
      const a = aj[rang]; if (!a?.casquette) return; const f = fondu(d, PORTEE) * Math.min(1, w); if (f <= 0) return;
      // sorte 3 : les parties de la casquette (sorte 1), irisées ; lunettes et cordon à la portée de la casquette, de toute personne
      un(2, mats, off + B.head * 12, a.casquette, ARGENT, 6 + f); un(3, mats, off + B.head * 12, a.lunettes, MONTURES[2], f); un(8, mats, off + B.head * 12, a.lunettes, ARGENT, f);
    },
    coiffer(i, rang, code, mats, off, d, k, foule) {
      const f = fondu(d, foule ? PORTEE_FOULE : PORTEE_BONNET) * k; if (f <= 0 || !tetes[rang] || !enBonnet(code)) return;
      fins[i] = d < BONNET_FIN.d + (fins[i] ? BONNET_FIN.marge : -BONNET_FIN.marge) ? 1 : 0; const c = coupeBonnet(code);
      un((fins[i] ? 4 : 6) + (c === 1 ? 1 : 0), mats, off + B.head * 12, tetes[rang][c], laine.setHex(laineDe(code)), f);
    },
    fin() {
      for (let j = 0; j < NOMS.length; j++) { const im = mailles[j], I = im.instanceMatrix.array, A = (im.geometry.attributes.aAcc as THREE.InstancedBufferAttribute).array; im.count = nb[j]; lot.compter(j, nb[j]);
        for (let k = 0; k < nb[j]; k++) { const o = f.ou(j, k); f.matrice(o, I, k * 16); for (let c = 0; c < 4; c++) f.data[o + 12 + c] = A[k * 4 + c]; }
        f.envoyer(j, nb[j]); }
    },
  };
}
