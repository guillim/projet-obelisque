// T594 : les surfaces en pente où l'on marche et roule (les pyramides du Louvre). Une surface est une donnée ; la hauteur et la
// pente en un point, puis le pas vertical d'un corps ou d'un engin (suivi, envol, retombée), sont communs à tous et déterministes,
// sans rendu. Pour un autre lieu : une entrée de plus dans PENTES, et le solide de son pied porte l'étiquette d'une surface.
import * as det from './maths';
import { G } from './looping';

/** Pyramide à base carrée : centre, angle (cosinus, sinus), demi-côté, hauteur du pied et montée jusqu'à la pointe (m) ;
 *  `porche` : toit plat d'une entrée, [u0, u1, demi-largeur, hauteur] dans le repère de la pyramide. */
export interface Pente { x: number; y: number; ca: number; sa: number; demi: number; bas: number; haut: number; porche?: readonly [number, number, number, number] }
/** Plateau surélevé avec rampe/escalier d'accès (ex. Salle des pas perdus et quais de Saint-Lazare).
 *  Repère local : origine (x, y), angle (ca, sa) (+u vers la droite, +v en profondeur).
 *  Pour |u| ≤ hw et v ∈ [v0, v1] : rampe linéaire de 0 à `haut` entre `v0` et `vHaut` (sur |u| ≤ rampeHw), puis plateau plat à `haut`. */
export interface Plateau { x: number; y: number; ca: number; sa: number; r: number; hw: number; rampeHw: number; v0: number; vHaut: number; v1: number; haut: number }
/** Cotes de tools/lieux/commun/pyramide_louvre.py (pentes.test.ts les confronte au paquet du Louvre). */
const petite = (x: number, y: number): Pente => ({ x, y, ca: 0.766, sa: -0.6428, demi: 3.95, bas: 0.35, haut: 4.9 });
export const PENTES: readonly Pente[] = [
  { x: 1189.2, y: 23.4, ca: 0.9962, sa: 0.0872, demi: 17.7, bas: 0.28, haut: 21.32, porche: [-18.15, -14.8, 3.42, 3.42] },
  petite(1185.23, 68.83), petite(1193.17, -22.03), petite(1234.83, 27.39),
];
/** Plateaux surélevés accessibles par escalier/rampe (cotes assorties aux constructeurs de lieux). */
export const PLATEAUX: readonly Plateau[] = [
  // Gare Saint-Lazare (`lazare` v3) : grand escalier Cour de Rome (v 2,4..10,4) montant de +3,60 m vers la Salle des pas perdus et les quais
  { x: -229.74, y: 1189.756, ca: 0.803441, sa: 0.595384, r: 125, hw: 36, rampeHw: 7.4, v0: 2.4, vHaut: 10.4, v1: 114, haut: 3.6 },
  // Gare de Pont-Cardinet (`cardinet` v1) : escalier/escalator du quai A (v 48..58) montant de +3,60 m vers la passerelle vitrée, le hall 1922 et le parvis rue Cardinet
  { x: -1560.0, y: 2033.6, ca: 0.365528, sa: 0.930801, r: 95, hw: 38, rampeHw: 2.6, v0: 48, vHaut: 58, v1: 84, haut: 3.6 },
  // Foire des Tuileries (T1250) : l'escalier et le quai du grand huit, puis les deux marches de la grande roue (foire.test.ts les confronte à `QUAI`, `ROUE`)
  { x: 405.5, y: 135.6, ca: 1, sa: 0, r: 8, hw: 7.5, rampeHw: 1.7, v0: -1.43, vHaut: 0, v1: 1.6, haut: 1.45 },
  { x: 331, y: 145.6, ca: 1, sa: 0, r: 2, hw: 1.7, rampeHw: 1.7, v0: -0.73, vHaut: -0.2, v1: 0, haut: 0.36 },
];
/** Étiquette du solide qui ferme le pied d'une surface pour qui ne peut pas y aller (promeneurs, circulation). */
export const estPente = (tag: string): boolean => tag === 'zone-pyramide';
/** Marches de bois (T1250) : le joueur à pied y monte ; pour les promeneurs, les voitures et les montures, c'est un obstacle. */
export const estMarchable = (tag: string): boolean => tag === 'foire-marches' || estPente(tag);

/** Au-delà (m), un saut de hauteur en un pas n'est pas une pente mais une paroi : on ne la monte pas. */
const MUR = 0.6;
/** Plus lentement (m/s), un engin suit la surface même quand elle se dérobe. */
const V_ENVOL_MIN = 7;
/** Envol : vitesse verticale et horizontale les plus grandes (m/s). De la pointe de la grande pyramide, environ 60 m de vol. */
const VZ_ENVOL = 8, V_ENVOL = 18;

const lu = { u: 0, v: 0 };
function local(p: Pente, x: number, y: number): boolean {
  const dx = x - p.x, dy = y - p.y;
  if (Math.abs(dx) > 30 || Math.abs(dy) > 30) return false;
  lu.u = dx * p.ca + dy * p.sa; lu.v = dy * p.ca - dx * p.sa;
  return true;
}
function localPlateau(p: Plateau, x: number, y: number): boolean {
  const dx = x - p.x, dy = y - p.y;
  if (Math.abs(dx) > p.r || Math.abs(dy) > p.r) return false;
  lu.u = dx * p.ca + dy * p.sa; lu.v = dy * p.ca - dx * p.sa;
  return Math.abs(lu.u) <= p.hw && lu.v >= p.v0 && lu.v <= p.v1;
}
const surPorche = (p: Pente) => p.porche !== undefined && lu.u >= p.porche[0] && lu.u <= p.porche[1] && Math.abs(lu.v) < p.porche[2];

/** Hauteur d'un plateau surélevé (ou de sa rampe d'accès) sous (x, y), 0 ailleurs. */
export function hauteurPlateau(x: number, y: number): number {
  for (let i = 0; i < PLATEAUX.length; i++) {
    const p = PLATEAUX[i]; if (!localPlateau(p, x, y)) continue;
    if (lu.v >= p.vHaut) return p.haut;
    if (Math.abs(lu.u) <= p.rampeHw) return p.haut * (lu.v - p.v0) / (p.vHaut - p.v0);
  }
  return 0;
}
/** Hauteur de la surface sous (x, y), 0 ailleurs. */
export function hauteurPente(x: number, y: number): number {
  const pl = hauteurPlateau(x, y);
  if (pl > 0) return pl;
  for (let i = 0; i < PENTES.length; i++) {
    const p = PENTES[i]; if (!local(p, x, y)) continue;
    const d = Math.max(Math.abs(lu.u), Math.abs(lu.v)), h = d < p.demi ? p.bas + p.haut * (1 - d / p.demi) : 0;
    const q = surPorche(p) ? Math.max(h, p.porche![3]) : h;
    if (q > 0) return q;
  }
  return 0;
}
/** À moins de `marge` m du carré qui borde une pyramide (son pied, ses bassins) ? */
export const presPente = (x: number, y: number, marge: number): boolean => PENTES.some(p => Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) < p.demi + marge);
export interface Gradient { gx: number; gy: number }
/** Pente de la surface en (x, y) (montée par mètre, dans le monde) ; 0 à plat. */
export function gradientPente(x: number, y: number, out: Gradient): Gradient {
  out.gx = out.gy = 0;
  for (let i = 0; i < PLATEAUX.length; i++) {
    const p = PLATEAUX[i]; if (!localPlateau(p, x, y)) continue;
    if (lu.v >= p.vHaut) return out;
    if (Math.abs(lu.u) <= p.rampeHw) {
      const gv = p.haut / (p.vHaut - p.v0);
      out.gx = -gv * p.sa; out.gy = gv * p.ca;
      return out;
    }
  }
  for (let i = 0; i < PENTES.length; i++) {
    const p = PENTES[i]; if (!local(p, x, y)) continue;
    const au = Math.abs(lu.u), av = Math.abs(lu.v), d = Math.max(au, av);
    if (surPorche(p) && (d >= p.demi || p.bas + p.haut * (1 - d / p.demi) < p.porche![3])) return out;
    if (d >= p.demi) continue;
    const k = -p.haut / p.demi;
    const gu = au >= av ? k * Math.sign(lu.u) : 0, gv = au >= av ? 0 : k * Math.sign(lu.v);
    out.gx = gu * p.ca - gv * p.sa; out.gy = gu * p.sa + gv * p.ca;
    return out;
  }
  return out;
}

/** La hauteur d'un corps ou d'un engin. `z` : ses pieds ou ses roues ; `air` : il vole ; `choc` : vitesse d'arrivée sur la surface à ce
 *  pas (m/s, perpendiculaire), 0 sinon. */
export interface Relief { z: number; vz: number; air: boolean; choc: number; /** montée par mètre parcouru au pas précédent, sur la surface */ pente?: number; /** vitesse à plat d'un rebond hors d'un obstacle (rebondir) */ bx?: number; by?: number; /** rebonds de suite */ nb?: number; /** depuis combien de temps (s) un obstacle la tient sur la pente malgré les gaz (reliefAuto) */ tenu?: number; /** combien (s) l'attendre avant de sauter */ delai?: number; /** recherche d'un saut étalée sur plusieurs pas : la distance (m) où reprendre, les caps fermés */ rang?: number; fermes?: number }
export const relief = (): Relief => ({ z: 0, vz: 0, air: false, choc: 0 });
/** Plus rien ne la tient, ou plus de gaz : le compte et la recherche du saut repartent de zéro. */
export function lacher(r: Relief): void { r.tenu = 0; r.delai = r.rang = undefined; }
export function razRelief(r: Relief): void { r.z = r.vz = r.choc = 0; r.air = false; r.pente = 0; r.nb = 0; lacher(r); r.bx = r.by = undefined; }
const gr: Gradient = { gx: 0, gy: 0 };
export interface Mobile { x: number; y: number; vx: number; vy: number }

// la montée de la surface par mètre du chemin réellement fait (pas la marche du pied, pas la vitesse demandée)
function penteSuivie(s: Mobile, x0: number, y0: number): number {
  const d = det.hypot(s.x - x0, s.y - y0);
  if (d < 1e-6) return 0;
  gradientPente(s.x, s.y, gr);
  return (gr.gx * (s.x - x0) + gr.gy * (s.y - y0)) / d;
}
const borne = (vz: number): number => Math.max(-VZ_ENVOL * 3, Math.min(VZ_ENVOL * 3, vz));
/** Après le pas horizontal parti de (x0, y0). `envol` : assez vite, il quitte la surface qui se dérobe (un engin, pas un piéton).
 *  Faux : une paroi (le flanc du porche) l'arrête, il est remis en (x0, y0). */
export function pasRelief(r: Relief, s: Mobile, x0: number, y0: number, envol: boolean, dt: number): boolean {
  r.choc = 0;
  let h = hauteurPente(s.x, s.y);
  if (h - r.z > MUR + 1.4 * det.hypot(s.x - x0, s.y - y0)) {
    s.x = x0; s.y = y0; s.vx = s.vy = 0; h = hauteurPente(x0, y0);
    if (!r.air) { r.z = h; r.vz = 0; return false; }
    if (h > r.z) r.z = h;
  }
  if (!r.air) {
    // la montée attendue : la pente du pas précédent sur le chemin de celui-ci (un engin ralenti par la face ne décolle pas)
    const chemin = det.hypot(s.x - x0, s.y - y0), attendue = dt > 0 ? borne((r.pente ?? 0) * chemin / dt) : 0;
    const vol = r.z + attendue * dt - G * dt * dt / 2;
    // la surface se dérobe plus vite que la chute libre : il s'envole (engin lancé), ou tombe (le rebord d'un porche)
    const v = det.hypot(s.vx, s.vy);
    if (vol > h + 0.03 && (envol ? v > V_ENVOL_MIN : r.z - h > MUR)) {
      r.air = true; r.vz = Math.min(attendue, VZ_ENVOL);
      if (envol && v > V_ENVOL) { s.vx *= V_ENVOL / v; s.vy *= V_ENVOL / v; }
      r.z = r.z + r.vz * dt;
    } else { r.pente = penteSuivie(s, x0, y0); r.vz = dt > 0 ? borne(r.pente * chemin / dt) : 0; r.z = h; }
    return true;
  }
  r.vz -= G * dt; r.z += r.vz * dt;
  if (r.z <= h) {
    gradientPente(s.x, s.y, gr);
    const approche = gr.gx * s.vx + gr.gy * s.vy - r.vz;
    r.choc = Math.max(0, approche) / Math.sqrt(1 + gr.gx * gr.gx + gr.gy * gr.gy);
    r.pente = penteSuivie(s, x0, y0); r.z = h; r.vz = dt > 0 ? borne(r.pente * det.hypot(s.x - x0, s.y - y0) / dt) : 0; r.air = false;
    // au bout d'un rebond il repart au pas
    if (r.bx !== undefined) { r.bx = r.by = undefined; s.vx *= 0.3; s.vy *= 0.3; }
  }
  return true;
}
/** Ce qu'une poussée du décor ajoute au plus (m) au chemin d'un pas : au-delà (tombé au milieu d'un arbre, d'un massif), elle s'étale sur les pas
 *  suivants, sans saut (B1100). `d` : le chemin fait, `v` : la vitesse du corps ; la part de ce chemin à garder, 1 le plus souvent. */
export const POUSSEE = 0.15;
export const etale = (d: number, v: number, dt: number): number => d > v * dt + POUSSEE ? (v * dt + POUSSEE) / d : 1;
const REBONDS = 3;
/** Le long d'un rebond, un point essayé tous les PAS_VOL m ; il garde CLAIR m au-dessus de la surface, sauf à ses deux bouts. */
const PAS_VOL = 0.3, CLAIR = 0.05, PAS_T = 1 / 60, ENTRE = 0.04;
// le vol parti de `r.z` à la vitesse `vz` passe-t-il ? 1 oui, 0 la surface le rattrape (plus haut, il passerait), -1 un obstacle le ferme
function volLibre(r: Relief, s: Mobile, x: number, y: number, t: number, vz: number, entre: (x: number, y: number, z: number) => number): number {
  const dx = x - s.x, dy = y - s.y, n = Math.ceil(det.hypot(dx, dy) / PAS_VOL);
  let avant = entre(s.x, s.y, r.z);
  for (let i = 1; i < n; i++) {
    const u = i / n, q = u * t, z = r.z + vz * q - G * q * (q + PAS_T) / 2, h = hauteurPente(s.x + dx * u, s.y + dy * u);
    if (z < h + (h > 0 ? CLAIR : 0)) return 0;
    // parti de l'intérieur d'un obstacle haut, il en sort : l'enfoncement ne fait que décroître
    const e = entre(s.x + dx * u, s.y + dy * u, z); if (e > ENTRE && e >= avant) return -1;
    avant = e;
  }
  return 1;
}
/** Au-delà (m), plus de place cherchée. */
export const LOIN = 36;
/** Retombé sur un obstacle (un bassin, un mur) : un rebond le porte jusqu'à la place libre la plus proche, sans jamais sauter d'un endroit à
 *  l'autre. `libre(x, y)` : on peut s'y poser ; `entre(x, y, z)` : de combien (m) on y entre dans un obstacle, en vol à cette hauteur ; `ici` : là où il est suffit. Vrai s'il repart. Le vol est
 *  choisi pour arriver : au-dessus de la surface, loin des obstacles ; sinon il touchait la face au pas suivant, les rebonds se perdaient en trois pas et
 *  le sol jetait la voiture dehors d'un coup (B1100). Chaque rebond de suite monte plus haut (une voiture a pu l'arrêter) ; après REBONDS, il reste au
 *  sol, d'où les règles du sol le dégagent : sinon il rebondirait sans fin, sans pouvoir descendre (B1091). `de`, `a` : la part de la recherche faite à
 *  ce pas (m) ; `allure` : vitesse à plat du vol (m/s), plus vite il passe plus bas (B1128). */
export function rebondir(r: Relief, s: Mobile, ici: boolean, libre: (x: number, y: number) => boolean, entre: (x: number, y: number, z: number) => number,
  de = 0.5, a = LOIN, allure = 10): boolean {
  const nb = r.nb ?? 0;
  if (ici || nb >= REBONDS) { r.nb = 0; return false; }
  // les caps qu'un obstacle ferme, un bit chacun
  let fermes = de > 0.5 ? r.fermes ?? 0 : 0;
  for (let d = de; d <= a; d += 0.5) for (let k = 0; k < 24; k++) {
    if (fermes >> k & 1) continue;
    const c = det.cos(k * Math.PI / 12), n = det.sin(k * Math.PI / 12), x = s.x + c * (d + 0.6), y = s.y + n * (d + 0.6);
    if (!libre(s.x + c * d, s.y + n * d) || !libre(x, y)) continue;
    for (let q = 0, t = Math.max(0.45, d / allure) * (1 + nb / 2); q < 4; q++, t *= 1.3) {
      const vz = (hauteurPente(x, y) - r.z) / t + G * t / 2, v = volLibre(r, s, x, y, t, vz, entre);
      if (v < 0) { fermes |= 1 << k; break; }
      if (v === 0) continue;
      r.nb = nb + 1; r.air = true; r.bx = s.vx = (x - s.x) / t; r.by = s.vy = (y - s.y) / t; r.vz = vz;
      return true;
    }
  }
  r.nb = 0; r.fermes = fermes;
  return false;
}
/** Tangage visé en l'air (rad, nez en l'air) : le nez suit la trajectoire d'un envol, `v` à plat. Un rebond hors d'un obstacle part presque à la
 *  verticale, sans élan : le nez n'y penche que de BASCULE, dans le sens où il va (B1125 : la voiture se cabrait à 50° en cinq pas). `h` : son cap. */
const BASCULE = 0.2;
export function tangageVol(r: Relief, v: number, h: number): number {
  if (r.bx === undefined || r.by === undefined) return det.atan2(r.vz, Math.max(4, v));
  return BASCULE * Math.max(-1, Math.min(1, r.vz / VZ_ENVOL)) * (r.bx * det.cos(h) + r.by * det.sin(h)) / Math.max(1, det.hypot(r.bx, r.by));
}
/** Vitesse (1/s) à laquelle la tenue rejoint celle de la surface, ou d'un vol ; plus douce le temps d'un rebond. */
export const tenueK = (r: Relief): number => r.bx === undefined ? 12 : 5;
/** Sous cette hauteur (m), un obstacle (margelle de bassin) se survole de tout envol, même en fin de course : on retombe dessus. */
const BAS = 0.6;
/** En vol, ce qui est bas ne touche pas, ni ce qui reste sous les roues. */
export const volAuDessus = (z: number | undefined, haut: number): boolean => haut <= BAS || survole(z, haut);
/** Un corps qui survole (z au-dessus de `haut`) ne touche pas ce qui est plus bas que lui. */
export const survole = (z: number | undefined, haut: number): boolean => z !== undefined && z > 0.6 && haut < z;

/** Demi-empattement (m) : deux-roues et engins du parc, voitures. */
export const DEMI_ENGIN = 0.6, DEMI_AUTO = 1.2;
const bouts = { av: 0, ar: 0, sol: 0 };
// la surface sous les deux trains ; une marche (le mur du porche) n'est pas une pente, elle arrête et ne soulève pas
function sonder(x: number, y: number, h: number, demi: number): typeof bouts {
  const c = det.cos(h) * demi, s = det.sin(h) * demi, sol = hauteurPente(x, y), max = sol + 1.3 * demi + 0.4;
  const av = hauteurPente(x + c, y + s), ar = hauteurPente(x - c, y - s);
  bouts.sol = sol; bouts.av = av > max ? sol : av; bouts.ar = ar > max ? sol : ar;
  return bouts;
}
/** Hauteur où dessiner un véhicule posé : au pied d'une face, ses deux trains portent, aucune roue n'entre dans le pavé ni le verre. */
export function appui(x: number, y: number, h: number, demi: number): number {
  const b = sonder(x, y, h, demi);
  return Math.max(b.sol, (b.av + b.ar) / 2);
}
/** Tenue d'un véhicule de cap `h` posé en (x, y) : `p` cabré (rad, nez en l'air), `r` roulis (positif : le côté droit descend).
 *  `droit` : un deux-roues reste d'aplomb en travers d'une pente, son pilote le tient. */
export interface Assiette { p: number; r: number }
const ga: Gradient = { gx: 0, gy: 0 };
export function assiette(x: number, y: number, h: number, droit: boolean, out: Assiette, demi = DEMI_ENGIN): Assiette {
  gradientPente(x, y, ga);
  const cos = det.cos(h), sin = det.sin(h);
  const b = sonder(x, y, h, demi);
  out.p = det.atan2(b.av - b.ar, 2 * demi);
  out.r = droit ? 0 : -det.atan2((ga.gx * sin - ga.gy * cos) * det.cos(out.p), 1);
  return out;
}
