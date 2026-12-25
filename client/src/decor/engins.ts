// T297 — véhicules fixes du décor : l'autocar et le fourgon qui ferment l'avenue, les mini-pelles des chantiers (decor/pelle.ts).
// Dessins inventés, sans marque ni plaque. Coques à la façon du camion à crêpes (carrosserie.ts), dans le matériau partagé
// `vcMetal` : la peinture et les glaces prennent le ciel et le soleil, de jour comme de nuit, sans programme ni texture de plus.
// Aucun appel de dessin : `reverberes` fusionne le tout avec les ornements de la place, dans un ordre qui laisse choisir le niveau
// de détail de chaque site par une seule plage dessinée (les deux sites ne sont jamais proches à la fois).
// Emprises et toits : ceux de shared/world.ts (BUS, VAN, CLOSURE_Z), inchangés.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUS, VAN } from '@shared/world';
import { mparts, type MP } from '../ornements';
import { PELLES } from '../temporaire';
import { bx, CHROME, lin, PEINT, Tas, tige, tour, VERRE } from './camion-caisse';
import { coque, couleur, flanc, glace, INOX, pavillon, poser, roue, sali, SOMBRE, trait, VITRE, type Rang } from './carrosserie';
import { pelle } from './pelle';

const e = 1e-6, MASQUE = 0x131517, JOINT = 0x55534d, PLAQUE = 0xeeece4, PHARE = 0xf4f2ea;
const verre: [number, number] = [VITRE, VERRE];
const rangs = (p: number[][], w: number, f: number, rf: (z: number) => number, rr: number): Rang[] => p.map(([z, dw, df, dr]) => ({ z, w: w - dw, f: f - df, r: dr - f, rf: rf(z), rr }));
/** Boîte du côté s : v de s·v0 à s·v1. */
const bs = (u0: number, u1: number, s: number, v0: number, v1: number, z0: number, z1: number) => bx(u0, u1, Math.min(s * v0, s * v1), Math.max(s * v0, s * v1), z0, z1);
/** Feu rond tourné vers l'avant. */
const feu = (u: number, v: number, z: number, r: number, seg: number) => tour([[r, 0, INOX, CHROME], [r * 0.85, 0.02, PHARE, 0.9], [0, 0.035, PHARE, 0.9]], seg).rotateZ(-Math.PI / 2).translate(u, z, -v);

/** Autocar de tourisme : 12 m, avant vers +u, portes à droite (le côté de la place). Blanc à filet sarcelle, vitrage teinté en
 *  bandeau à montants noirs qui tourne sur le nez, soutes, passages de roue, rétroviseurs en oreilles, groupe de climatisation. */
export function autocar(fin: boolean): THREE.BufferGeometry {
  const t = new Tas(), P: MP[] = [], add = (g: THREE.BufferGeometry, c: number, m = PEINT) => P.push([g, c, m]);
  const W = 1.27, F = 6, BLANC = 0xeceae4, FILET = 0x1f6f78, PARE = 0x2b2d31, AX = [-3.15, 3.55], J = 0.014, V0 = -5.55, V1 = 5.45, PORTE = 4.5;
  const R = pavillon(rangs([[0.34, 0, 0.12, 0.08], [0.44, 0, 0.04, 0.03], [0.64, 0, 0.01, 0.01], [1.22, 0, 0, 0], [1.3, 0, 0.005, 0], [1.42, 0.004, 0.02, 0.005], [2.62, 0.03, 0.27, 0.07], [2.76, 0.036, 0.33, 0.09]], W, F, () => 0.42, 0.22), 0.28, 0.36, fin);
  const montants = [3, 1.54, 0.08, -1.38, -2.84, -4.3].flatMap(u => [u - 0.04, u + 0.04]), poussiere = sali(0.9);
  coque(t, R, { g: [V0, V1], d: [V0, V1, PORTE - 0.08, PORTE, ...(fin ? montants : [])], n: [], a: [-0.95, 0.95], cf: fin ? 6 : 2, cr: fin ? 3 : 1 }, (f, s, lo, hi, j) => {
    const corps: [number, number] = [j === 3 ? FILET : BLANC, PEINT], dans = lo >= V0 - e && hi <= V1 + e;
    if (j >= 7) return corps;
    if (f === 'S') {
      if (j < 3) return dans ? null : j < 2 ? [PARE, 0.3] : corps;
      if (dans && j === 5) return hi - lo < 0.1 ? [MASQUE, 0.35] : verre;
      // porte vitrée jusqu'en bas
      return dans && s < 0 && lo >= PORTE - e && j < 5 ? verre : corps;
    }
    if (j < 2) return [PARE, 0.3];
    if (f === 'N') return j === 5 ? verre : j >= 4 ? [MASQUE, 0.4] : corps;
    if (f === 'CF') return j === 5 && hi <= Math.PI / 3 + e ? verre : j >= 4 ? [MASQUE, 0.4] : corps;
    if (f === 'A' && hi <= 0.95 + e && lo >= -0.95 - e) return j === 5 ? verre : j === 2 ? [0x1d1f22, 0.25] : corps;
    return corps;
  }, (p, c, m) => { if (m === VERRE) glace(c, (p[2] - 1.3) / 1.32, Math.abs(p[1]) > W - 0.2 && p[0] < 5.3); else poussiere(p, c, m); });
  const col = (z: number) => { const c = lin(BLANC); poussiere([0, 0, z], c, PEINT); return c; };
  flanc(t, -1, W, V0, V1, 0.34, 1.22, AX, 0.5, 0.6, fin ? 12 : 4, col, 0.4);
  t.quad([V0, W, 0.34], [V1, W, 0.34], [V1, W, 1.22], [V0, W, 1.22], col(0.8), PEINT, [0, 1, 0]);
  for (const u of AX) add(roue(u, W - 0.03, -1, 0.5, 0.3, fin ? 14 : 8, 0xb9bcc0), -1);
  add(bx(0.4 - F, F - 0.5, 0.1 - W, W - 0.1, 0.2, 0.4), 0x141517, 0);
  // soutes entre les essieux, porte avant et sa glace basse, grille du moteur
  if (fin) {
    for (const u of [-2.4, -1.1, 0.2, 1.5, 2.8]) trait(t, -1, W, u, u + J, 0.44, 1.14, JOINT);
    trait(t, -1, W, -2.4, 2.8 + J, 1.14, 1.14 + J, JOINT);
    for (const u of [-1.75, -0.45, 0.85, 2.15]) add(bx(u - 0.07, u + 0.07, -W - 0.014, -W, 0.98, 1.01), SOMBRE, 0.3);
    for (const u of [PORTE, V1 - 0.03]) trait(t, -1, W, u, u + J, 0.4, 1.22, JOINT);
  }
  trait(t, -1, W, PORTE + 0.1, V1 - 0.12, 0.5, 1.12, couleur(VITRE, 0.6), VERRE);
  trait(t, -1, W, -5.45, -4.0, 0.62, 1.08, 0x1d1f22, 0.25);
  for (const s of [-1, 1]) {
    // bloc optique à deux feux, clignotant, feu arrière, rétroviseur en oreille
    add(bs(F - 0.02, F + 0.012, s, 0.32, 0.86, 0.74, 1.0), MASQUE, 0.4);
    if (fin) for (const v of [0.47, 0.72]) add(feu(F + 0.012, s * v, 0.87, 0.1, 10), -1);
    else add(bs(F, F + 0.02, s, 0.4, 0.8, 0.8, 0.94), PHARE, 0.9);
    add(bs(-F - 0.012, 0.02 - F, s, 0.9, 1.04, 0.78, 1.26), 0xa51e18, 0.6);
    add(bs(F + 0.04, F + 0.13, s, W - 0.04, W + 0.16, 2.0, 2.46), SOMBRE, 0.3);
    if (!fin) continue;
    add(bs(F - 0.01, F + 0.014, s, 0.34, 0.84, 1.03, 1.07), 0xe08a1c, 0.6);
    add(tige([5.5, s * (W - 0.12), 2.72], [F + 0.085, s * (W + 0.06), 2.5], 0.022, 5), SOMBRE, 0.3);
    add(tige([5.985, s * 0.2, 1.45], [5.89, s * 0.66, 1.95], 0.012, 4), SOMBRE, 0.2);
  }
  // sur le pavillon : groupe de climatisation, trappes
  add(bx(-3.6, -1.2, -0.8, 0.8, 3.1, 3.24), 0xd9d8d2, 0.4);
  if (fin) for (const u of [0.6, 3.2]) add(bx(u, u + 0.8, -0.36, 0.36, 3.12, 3.2), 0xd0cfc9, 0.4);
  // porte-plaques nus, à l'avant et à l'arrière
  if (fin) { add(bx(F - 0.045, F - 0.012, -0.26, 0.26, 0.47, 0.585), PLAQUE, 0.2); add(bx(0.012 - F, 0.04 - F, -0.26, 0.26, 0.47, 0.585), PLAQUE, 0.2); }
  P.push([t.geo(), -1, 0]);
  return mparts(P);
}

/** Fourgon de voirie : 5,4 m, avant vers +u. Capot court plongeant, pare-brise incliné qui tourne sur les montants, toit haut,
 *  bande jaune de signalisation, chevrons à l'arrière, galerie et échelle, rampe orange éteinte. */
export function fourgon(fin: boolean): THREE.BufferGeometry {
  const t = new Tas(), P: MP[] = [], add = (g: THREE.BufferGeometry, c: number, m = PEINT) => P.push([g, c, m]);
  const W = 1, F = 2.68, BLANC = 0xe9e8e3, BANDE = 0xe2b719, ROUGE = 0xb3261e, PARE = 0x2a2c2f, AX = [-1.6, 1.72], J = 0.012, V0 = -2.4, FL = 2.23, G0 = 0.45, G1 = 1.75, B = 0.34;
  const R = pavillon(rangs([[0.28, 0, 0.12, 0.05], [0.38, 0, 0.04, 0.015], [0.62, 0, 0, 0], [0.94, 0, 0.03, 0], [1.1, 0.006, 0.16, 0], [1.22, 0.014, 0.78, 0.004], [2, 0.05, 1.36, 0.03], [2.1, 0.058, 1.45, 0.04]], W, F, z => z > 1.15 ? 0.26 : 0.32, 0.14), 0.2, 0.3, fin);
  const cote = [V0, FL, G0, G1], poussiere = sali(0.85, 0.5);
  coque(t, R, { g: fin ? [...cote, B, B + J] : cote, d: fin ? cote : [V0, FL], n: fin ? [-0.5, 0.5] : [], a: fin ? [-J / 2, J / 2] : [], cf: fin ? 6 : 2, cr: fin ? 3 : 1 }, (f, s, lo, hi, j) => {
    const corps: [number, number] = [BLANC, PEINT];
    if (j >= 7) return corps;
    if (f === 'S') {
      if (j < 3 && lo >= V0 - e && hi <= FL + e) return null;
      if (j < 2) return [PARE, 0.25];
      if (fin && s > 0 && lo >= B - e && hi <= B + J + e) return [JOINT, 0.1];
      if (j === 5 && lo >= G0 - e && hi <= G1 + e) return verre;
      return j === 3 && hi <= FL + e ? [BANDE, PEINT] : corps;
    }
    if (j < 2) return [PARE, 0.25];
    // calandre sombre entre les phares, qui tournent sur les coins ; feux arrière dans les coins
    if (f === 'N') return j === 5 ? verre : j === 2 ? (!fin || (hi <= 0.5 + e && lo >= -0.5 - e) ? [0x17191c, 0.3] : [PHARE, 0.9]) : corps;
    if (f === 'CF') return j === 5 && hi <= Math.PI / 3 + e ? verre : j === 2 && hi <= Math.PI / 4 + e ? [PHARE, 0.9] : corps;
    if (f === 'A') return hi - lo < 0.03 ? [JOINT, 0.1] : corps;
    return j === 3 || j === 4 ? [0xa3201a, 0.6] : corps;
  }, (p, c, m) => { const h = (p[2] - 1.22) / 0.78; if (m === VERRE) glace(c, h, Math.abs(p[1]) > 0.981 - 0.036 * h); else if (m === PEINT) poussiere(p, c, m); });
  const col = (z: number) => { const c = lin(BLANC); poussiere([0, 0, z], c, PEINT); return c; };
  flanc(t, 1, W, V0, FL, 0.28, 0.94, AX, 0.36, 0.44, fin ? 12 : 4, col, 0.34);
  t.quad([V0, -W, 0.28], [FL, -W, 0.28], [FL, -W, 0.94], [V0, -W, 0.94], col(0.7), PEINT, [0, -1, 0]);
  for (const u of AX) add(roue(u, W - 0.02, 1, 0.36, 0.24, fin ? 14 : 8, 0xa9acb0), -1);
  add(bx(0.3 - F, F - 0.45, 0.08 - W, W - 0.08, 0.17, 0.34), 0x141517, 0);
  // baguette de protection entre les roues, joint et poignée de la porte, rétroviseurs
  add(bx(-1.08, 1.2, W, W + 0.012, 0.5, 0.58), PARE, 0.25);
  if (fin) { trait(t, 1, W, B, B + J, 0.4, 0.94, JOINT); add(bx(0.42, 0.56, W - 0.006, W + 0.014, 1.1, 1.135), SOMBRE, 0.3); }
  for (const s of [-1, 1]) { if (fin) add(bs(1.44, 1.5, s, W - 0.03, W + 0.1, 1.25, 1.3), SOMBRE, 0.3); add(bs(1.42, 1.5, s, W + 0.06, W + 0.19, 1.28, 1.56), SOMBRE, 0.3); }
  // chevrons rouges sur fond jaune au bas des portes arrière
  const ar = -F - 0.004, ch = (v: number, z: number): [number, number, number] => [ar - 0.003, v, z];
  t.quad([ar, -0.84, 0.62], [ar, 0.84, 0.62], [ar, 0.84, 1.1], [ar, -0.84, 1.1], BANDE, PEINT, [-1, 0, 0]);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const v = 0.06 + k * 0.25; t.quad(ch(s * v, 1.1), ch(s * (v + 0.12), 1.1), ch(s * (v + 0.28), 0.62), ch(s * (v + 0.16), 0.62), ROUGE, PEINT, [-1, 0, 0]); }
  // galerie et échelle d'aluminium, rampe orange sur son socle
  for (const u of fin ? [-2, -0.9, 0.2] : []) add(bx(u - 0.02, u + 0.02, -0.8, 0.8, 2.42, 2.51), INOX, 0.6);
  for (const v of [0.34, 0.7]) add(bx(-2.3, 0.5, v - 0.02, v + 0.02, 2.51, 2.55), INOX, 0.6);
  for (let k = 0; fin && k < 8; k++) add(bx(-2.2 + k * 0.36, -2.17 + k * 0.36, 0.36, 0.68, 2.515, 2.535), INOX, 0.6);
  add(bx(0.62, 0.8, -0.45, 0.45, 2.4, 2.47), SOMBRE, 0.3); add(bx(0.64, 0.78, -0.42, 0.42, 2.47, 2.55), 0xf09a1c, 0.5);
  if (fin) { add(bx(F - 0.05, F - 0.008, -0.26, 0.26, 0.4, 0.515), PLAQUE, 0.2); add(bx(-F - 0.01, 0.02 - F, -0.26, 0.26, 0.42, 0.535), PLAQUE, 0.2); }
  P.push([t.geo(), -1, 0]);
  return mparts(P);
}

/** Niveau de détail : proche en deçà de `pres` m d'un site, lointain au-delà de `loin` ; entre les deux, celui qu'on avait. */
export const NIVEAU_ENGINS = { pres: 38, loin: 42 };
/** Emprises [x, y, demi-largeur, demi-longueur] des deux sites : 1 les mini-pelles, 2 la fermeture de l'avenue. */
export const SITES: [number, number, number, number][][] = [PELLES.map(p => [p.x, p.y, 2, 2]), [[BUS.x, BUS.y, BUS.hw, BUS.hh], [VAN.x, VAN.y, VAN.hw, VAN.hh]]];
/** Distance du point (px, py) au site k (1 ou 2), comptée du bord de ses emprises. */
export const distanceSite = (k: number, px: number, py: number) => Math.min(...SITES[k - 1].map(([x, y, hw, hh]) => Math.hypot(Math.max(Math.abs(px - x) - hw, 0), Math.max(Math.abs(py - y) - hh, 0))));
/** Site montré de près (0 : aucun) d'après celui qu'on montrait et les distances aux sites 1 et 2. */
export function siteProche(etat: number, d1: number, d2: number): number {
  for (const k of [etat, 1, 2]) if (k > 0 && (k === 1 ? d1 : d2) < (k === etat ? NIVEAU_ENGINS.loin : NIVEAU_ENGINS.pres)) return k;
  return 0;
}
/** Sommets de chaque partie du maillage hôte, dans l'ordre de la fusion. */
export interface Parts { pellesPres: number; avenueLoin: number; reste: number; pellesLoin: number; avenuePres: number }
/** Plage dessinée [début, nombre] du maillage hôte quand le site `etat` est montré de près. */
export function plageEngins(etat: number, n: Parts): [number, number] {
  return etat === 1 ? [0, n.pellesPres + n.avenueLoin + n.reste] : etat === 2 ? [n.pellesPres + n.avenueLoin, n.reste + n.pellesLoin + n.avenuePres] : [n.pellesPres, n.avenueLoin + n.reste + n.pellesLoin];
}
/** Fusionne les engins autour de `reste` (les ornements de la place) et rend la géométrie hôte, ses parts et la fonction qui suit le joueur. */
export function engins(reste: THREE.BufferGeometry): { geo: THREE.BufferGeometry; parts: Parts; suivre(px: number, py: number): void } {
  const pel = (fin: boolean) => mergeGeometries(PELLES.map(p => poser(pelle(fin, p.tourne, p.portee, p.zg), p.x, p.y, p.h)))!;
  const ave = (fin: boolean) => mergeGeometries([poser(autocar(fin), BUS.x, BUS.y, Math.PI / 2), poser(fourgon(fin), VAN.x, VAN.y, -Math.PI / 2)])!;
  const g = [pel(true), ave(false), reste, pel(false), ave(true)], [pellesPres, avenueLoin, nr, pellesLoin, avenuePres] = g.map(x => x.getAttribute('position').count);
  const geo = mergeGeometries(g)!, parts: Parts = { pellesPres, avenueLoin, reste: nr, pellesLoin, avenuePres };
  let etat = -1;
  const suivre = (px: number, py: number) => {
    const k = siteProche(Math.max(etat, 0), distanceSite(1, px, py), distanceSite(2, px, py));
    if (k !== etat) { etat = k; geo.setDrawRange(...plageEngins(k, parts)); }
  };
  suivre(0, 0);
  return { geo, parts, suivre };
}
