// T326 : les trottinettes en libre-service rangées près des arceaux se prennent. Ici l'état de chacune, la monte, la conduite et la
// descente, sans rendu et sans savoir qui conduit ; le jeu les branche (client/src/jeu/trottinette.ts). Voir docs/domaines/jeu.md.
import * as det from './maths';
import { ecartV, enHauteur, rayonV, type CarState } from './car';
import { collideStatics, crosses, ecartBassin, horsVoitures, makeWalker, pousserCoin, pousserHors, serre, WALKER_R, type WalkerState } from './walker';
import { DEUX_ROUES, DR_MOTO } from './deux-roues';
import { G_MOTO, G_QUAD, G_ROSALIE, G_SCOOTER, G_VELO, GENRES, PARC, rondsDe } from './montures';
import { boxU, boxV, deplacerRond, poserRonds, propNearest, pushFromProps, SCOOTER_R, SCOOTERS, STATICS, VELOS_PLACE, type Prop, type StaticShape } from './world';
import { borner, dansAire, ZONES } from './zones';
import { assiette, estPente, etale, hauteurPente, pasRelief, razRelief, rebondir, relief, tangageVol, tenueK, type Assiette, type Relief } from './pentes';

// Conduite et cotes de chaque genre d'engin : montures.ts (la trottinette est le genre 0 : 7,2 m/s, 26 km/h).
export const FY_TROTT = GENRES[0].fy, V_TROTT = GENRES[0].v, FREIN_TROTT = GENRES[0].frein;
export const PORTEE_TROTT = 1.6;
/** Monte et descente (s) ; la descente freine d'abord jusqu'à V_PIED. */
export const T_MONTE = 0.4, T_DESCEND = 0.4, V_PIED = 1.2;
/** Monte et descente d'un engin du parc : le corps y va (s). */
export const T_PARC = 0.6;
/** Au-delà de cette vitesse perdue d'un coup contre un obstacle (m/s), le conducteur est jeté à terre. */
export const CHOC_TROTT = GENRES[0].choc;
const FROTTE = 12;
/** Part de l'élan qui avance à plat sur une pente (T594). */
const PENTE_ENGIN = 0.7;
/** Un choc est de face au-delà de ce cosinus entre le cap et la perpendiculaire à l'obstacle. */
const FACE = 0.7;
/** Plus lentement, on longe l'obstacle comme avant : on sort d'une rangée, on contourne l'arbre. Arrêté net, on repart après T_CALE (s). */
const V_NET = 4.5, T_CALE = 0.7;
/** Distance entre le conducteur et la trottinette qu'il pose : leurs deux ronds ne se touchent pas. */
const ecart = (t: Trott) => WALKER_R + GENRES[t.genre].r + 0.06;

export interface Pose2 { x: number; y: number; h: number }
/** Une trottinette : sa place du chargement (x0…) et là où elle est ; `prise` : quelqu'un est dessus, elle n'est plus solide. */
export interface Trott extends Pose2 { x0: number; y0: number; h0: number; prise: boolean; rond: StaticShape; /** Rang dans GENRES. */ genre: number; /** Sa zone est fermée : ni solide, ni dessinée, ni à prendre. */ absente: boolean;
  /** Un deux-roues garé que personne n'a encore pris : c'est ce mobilier renversable qui est solide, pas son rond. */ garee: Prop | null }
export const M_RIEN = 0, M_MONTE = 1, M_ROULE = 2, M_DESCEND = 3;
/** Ce que fait un corps : k, sa trottinette ; u, avancement de la monte ou de la descente ; de, la pose d'où la trottinette part
 *  (monte) ou va (descente) ; v vitesse, roulis (positif à gauche). Un engin du parc ne bouge pas, c'est le corps qui y va et en
 *  revient : `de`, où est l'engin ; `a`, d'où le corps vient (monte) ou va (descente). */
/** `coup` : vitesse perdue d'un coup à ce pas, de face contre un obstacle (m/s) ; `cale` : temps avant de repartir (s). */
/** `rel` : sa hauteur sur une pente ou en vol ; `tenue` : son cabré et son roulis, les mêmes pour l'engin et pour qui le monte (T594). */
export interface Monture { rel: Relief; tenue: Assiette; coup: number; cale: number; e: number; k: number; u: number; v: number; roulis: number; de: Pose2; a: { x: number; y: number }; genre: number }
export const makeMonture = (): Monture => ({ rel: relief(), tenue: { p: 0, r: 0 }, coup: 0, cale: 0, e: M_RIEN, k: -1, u: 0, v: 0, roulis: 0, de: { x: 0, y: 0, h: 0 }, a: { x: 0, y: 0 }, genre: 0 });
export function makeTrotts(): Trott[] {
  return STATICS.filter(s => s.tag === 'scooter').map((rond, i) => {
    const h = TOURS[i] ?? Math.PI / 2;
    return { x: rond.x, y: rond.y, h, x0: rond.x, y0: rond.y, h0: h, prise: false, rond, genre: 0, absente: false, garee: null };
  });
}
type Place = readonly [number, number, number, number];
const garer = (l: readonly Place[]): Trott[] => rondsDe(l).map((rond, i) => { const [genre, x, y, h] = l[i]; return { x, y, h, x0: x, y0: y, h0: h, prise: false, rond, genre, absente: true, garee: null }; });
/** Les engins du parc, absents tant que le jardin est fermé (`veillerZone`). */
export const makeParc = (): Trott[] => garer(PARC);
/** T563 : les autres vélos, ceux des arceaux de la place puis ceux de chaque zone du catalogue, présents avec leur sol. */
export const makeVelos = (): Trott[] => garer([VELOS_PLACE, ...ZONES.map(z => z.velos ?? [])].flat().map(([x, y, h]): Place => [G_VELO, x, y, h]));
/** T563 : les scooters garés dans les zones du catalogue, de même. */
export const makeScooters = (): Trott[] => garer(ZONES.flatMap(z => z.scooters ?? []).map(([x, y, h]): Place => [G_SCOOTER, x, y, h]));
/** Les scooters et motos garés de la place, dans l'ordre de DEUX_ROUES (les derniers de `props`) : pris une première fois, chacun devient un engin comme ceux du parc. */
export function makeDeuxRoues(props: readonly Prop[]): Trott[] {
  const base = props.length - DEUX_ROUES.length, ronds = DEUX_ROUES.map((d): StaticShape => ({ kind: 'circle', x: d.x, y: d.y, r: GENRES[G_MOTO].r, tag: 'monture' }));
  poserRonds(ronds, false);
  return DEUX_ROUES.map((d, i) => ({ x: d.x, y: d.y, h: d.h, x0: d.x, y0: d.y, h0: d.h, prise: false, rond: ronds[i], genre: d.modele === DR_MOTO ? G_MOTO : G_SCOOTER, absente: false, garee: props[base + i] }));
}
/** À plus de cette distance de sa place (m), personne ne voit un engin y reparaître : il n'est dessiné qu'à 90 m de la caméra (trottinettes.ts). */
export const LOIN_RACK = 105;
/** Sa place et son rond suivent le sol ouvert : présent dessus, absent (ni dessiné, ni solide, ni à prendre) ailleurs, `ferme` compris (le
 *  jardin d'hiver n'en a pas). Absent loin de chez lui, il y rentre quand (vx, vy), qui regarde, en est assez loin. */
export function veillerZone(t: Trott, vx = Infinity, vy = 0, ferme = false): void {
  if (t.prise || t.garee) return;
  if (!ferme && dansAire(t.x, t.y, 0)) { if (t.absente) { t.absente = false; poserRonds([t.rond], true); } return; }
  if (!t.absente) { t.absente = true; poserRonds([t.rond], false); }
  if (!ferme && (t.x !== t.x0 || t.y !== t.y0) && det.hypot(t.x0 - vx, t.y0 - vy) > LOIN_RACK) rendre(t, chezElle(t));
}
/** Celui qu'un autre joueur vient de poser en (x, y) sans qu'on l'ait vu le prendre : le libre du même genre dont la place est la plus
 *  proche, parmi les absents d'ici, sinon parmi ceux que (vx, vy) ne voit pas ; -1 : aucun. Il n'est ainsi jamais à deux endroits. */
export function emprunter(l: readonly Trott[], genre: number, x: number, y: number, vx: number, vy: number): number {
  let best = -1, bd = Infinity;
  for (let i = 0; i < l.length; i++) {
    const t = l[i];
    if (t.prise || t.genre !== genre || (!t.absente && det.hypot(t.x - vx, t.y - vy) <= LOIN_RACK)) continue;
    const d = det.hypot(t.x0 - x, t.y0 - y) + (t.absente ? 0 : 1e6);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const TOURS = SCOOTERS.map(s => s[2]);

/** Ce qui entoure : voitures, mobilier renversable, et les autres personnes (x, y à la suite, `n` nombres). */
export interface Autour { cars: readonly CarState[]; props: Prop[]; gens: readonly number[]; n: number }

/** Un obstacle fixe autre que `sauf` entre les deux points (lisses et solides des zones compris). */
function coupe(x0: number, y0: number, x1: number, y1: number, sauf: StaticShape): boolean {
  for (let i = 0; i < STATICS.length; i++) if (STATICS[i] !== sauf && !estPente(STATICS[i].tag) && crosses(STATICS[i], x0, y0, x1, y1)) return true;
  return false;
}
const tour = (a: number) => det.atan2(det.sin(a), det.cos(a));
const borne = (v: number, a: number) => Math.max(-a, Math.min(a, v));
/** Part de la pose debout sur la trottinette, 0 à 1. */
export function poidsTrott(m: Monture): number {
  const u = m.e === M_MONTE ? m.u : m.e === M_ROULE ? 1 : m.e === M_DESCEND ? 1 - m.u : 0;
  return u * u * (3 - 2 * u);
}
/** La trottinette libre la plus proche à portée, sans obstacle entre elle et (x, y) ; -1 : aucune. */
export function trottProche(l: readonly Trott[], x: number, y: number): number {
  let best = -1, bd = PORTEE_TROTT;
  for (let i = 0; i < l.length; i++) {
    const t = l[i], d = det.hypot(t.x - x, t.y - y);
    if (t.prise || t.absente || d >= bd + GENRES[t.genre].r - SCOOTER_R || coupe(x, y, t.x, t.y, t.rond)) continue;
    bd = d - GENRES[t.genre].r + SCOOTER_R; best = i;
  }
  return best;
}
export function prendre(t: Trott): void { if (t.garee) { t.garee.down = t.garee.pris = true; t.garee = null; } t.prise = true; poserRonds([t.rond], false); }
export function rendre(t: Trott, p: Pose2): void {
  t.prise = false; t.x = p.x; t.y = p.y; t.h = p.h; deplacerRond(t.rond, p.x, p.y);
  // posé sur un sol qui n'est pas ouvert ici : il y attend, ni solide ni dessiné
  t.absente = !dansAire(p.x, p.y, 0); if (t.absente) poserRonds([t.rond], false);
}
export const chezElle = (t: Trott): Pose2 => ({ x: t.x0, y: t.y0, h: t.h0 });
export function monter(m: Monture, l: readonly Trott[], k: number, x = l[k].x, y = l[k].y): void {
  const t = l[k]; prendre(t);
  m.e = M_MONTE; m.k = k; m.u = 0; m.v = 0; m.cale = 0; m.roulis = 0; m.de.x = t.x; m.de.y = t.y; m.de.h = t.h; m.genre = t.genre; m.a.x = x; m.a.y = y;
}
export function descendre(m: Monture): void { if (!m.rel.air && (m.e === M_MONTE || m.e === M_ROULE)) { m.e = M_DESCEND; m.u = 0; m.de.x = NaN; } }

/** Peut-on poser une trottinette en (x, y) ? Hors de tout solide, voiture et personne, et sur la place ou une zone ouverte. */
export function posable(x: number, y: number, a: Autour, r = SCOOTER_R): boolean {
  if (!dansAire(x, y, r)) return false;
  for (const s of STATICS) {
    if (estPente(s.tag)) continue;
    if (s.kind === 'circle' ? det.hypot(x - s.x, y - s.y) < s.r + r : Math.abs(boxU(s, x, y)) < s.hw + r && Math.abs(boxV(s, x, y)) < s.hh + r) return false;
  }
  const q = { x: 0, y: 0 };
  for (const p of a.props) { if (p.down || Math.abs(p.x - x) > 4 || Math.abs(p.y - y) > 4) continue; propNearest(p, x, y, q); if (det.hypot(x - q.x, y - q.y) < p.r + r) return false; }
  for (const c of a.cars) {
    if (enHauteur(c) || Math.abs(c.x - x) > 6 || Math.abs(c.y - y) > 6) continue;
    for (const o of [-1, 0, 1]) if (det.hypot(x - c.x - det.cos(c.h) * ecartV(c) * o, y - c.y - det.sin(c.h) * ecartV(c) * o) < rayonV(c) + r) return false;
  }
  for (let i = 0; i < a.n; i += 2) if (det.hypot(x - a.gens[i], y - a.gens[i + 1]) < r + 0.45) return false;
  return true;
}
/** Où poser la trottinette `t` quand on en descend en `s` : à gauche, à droite, derrière, devant, puis de plus en plus loin, jamais de
 *  l'autre côté d'un mur ; sinon à sa place du chargement, ou au plus près d'elle. */
export function placeLibre(s: Pose2, t: Trott, a: Autour): Pose2 {
  const essai = (x: number, y: number) => posable(x, y, a, GENRES[t.genre].r) && !coupe(s.x, s.y, x, y, t.rond), E = ecart(t);
  for (const [ang, d] of [[Math.PI / 2, E], [-Math.PI / 2, E], [Math.PI, Math.max(0.9, E)], [0, Math.max(0.95, E)]]) {
    const x = s.x + det.cos(s.h + ang) * d, y = s.y + det.sin(s.h + ang) * d;
    if (essai(x, y)) return { x, y, h: s.h };
  }
  for (const d of [1.2, 1.6, 2.2, 3]) for (let k = 0; k < 16 && d >= E; k++) {
    const x = s.x + det.cos(s.h + k * Math.PI / 8) * d, y = s.y + det.sin(s.h + k * Math.PI / 8) * d;
    if (essai(x, y)) return { x, y, h: s.h };
  }
  for (let d = 0; d <= 6; d += 0.4) for (let k = 0, n = d ? 24 : 1; k < n; k++) {
    const x = t.x0 + det.cos(k * Math.PI / 12) * d, y = t.y0 + det.sin(k * Math.PI / 12) * d;
    if (posable(x, y, a, GENRES[t.genre].r) && det.hypot(x - s.x, y - s.y) >= E) return { x, y, h: t.h0 };
  }
  return chezElle(t);
}
/** Descente brusque (coup, chute, voiture, autre geste) : la trottinette reste là, sur sa béquille. */
export function lacher(m: Monture, l: readonly Trott[], s: Pose2, a: Autour): void {
  if (m.e === M_RIEN) return;
  const t = l[m.k];
  const pose = (m.e === M_DESCEND || (m.genre > 0 && m.e === M_MONTE)) && !Number.isNaN(m.de.x) && (!m.genre || det.hypot(m.de.x - s.x, m.de.y - s.y) >= ecart(t));
  rendre(t, pose ? m.de : placeLibre(s, t, a));
  m.e = M_RIEN; m.k = -1; m.v = 0; m.roulis = 0; m.u = 0;
}
/** Où descendre d'un engin du parc, qui reste où il est : à gauche, à droite, derrière, devant, puis tout autour ; null : nulle part. */
export function aCote(s: Pose2, t: Trott, a: Autour): { x: number; y: number } | null {
  const E = ecart(t);
  for (const d of [E, E + 0.5, E + 1.2]) for (const k of [2, -2, 4, 0, 1, -1, 3, -3]) {
    const x = s.x + det.cos(s.h + k * Math.PI / 4) * d, y = s.y + det.sin(s.h + k * Math.PI / 4) * d;
    if (posable(x, y, a, WALKER_R) && !coupe(s.x, s.y, x, y, t.rond)) return { x, y };
  }
  return null;
}
const venu = { x0: 0, y0: 0 }, coin: WalkerState = makeWalker(0, 0, 0);
// Les coins de la caisse contre les obstacles : le corps recule d'autant qu'ils y entrent. Dans l'eau ils ne comptent pas : leurs
// poussées contraires annuleraient la sortie à pied (B1084).
function caisse(m: Monture, s: WalkerState): void {
  if (!s.vol && (s.eau || ecartBassin(s.x, s.y) <= 0)) return;
  const c = det.cos(s.h), n = det.sin(s.h);
  for (const [av, co] of GENRES[m.genre].caisse) {
    const x = s.x + c * av - n * co, y = s.y + n * av + c * co;
    coin.z = s.z; coin.vol = s.vol; coin.x = x; coin.y = y; coin.vx = coin.vy = 0; pousserCoin(coin); s.x += coin.x - x; s.y += coin.y - y;
  }
}
const COINCE = 0.04, RENTRE = 0.25;
const essai: WalkerState = makeWalker(0, 0, 0);
// l'engin posé en (x, y) n'entre dans rien de plus de `tol` : son corps et les coins de sa caisse
function libre(m: Monture, s: WalkerState, x: number, y: number, tol: number): boolean {
  essai.z = s.z; essai.h = s.h; essai.x = x; essai.y = y; essai.vx = essai.vy = 0; pousserHors(essai);
  // dans l'eau, les poussées peuvent s'annuler (B818) : ce n'est pas une place, le rebond le porte dehors
  if (det.hypot(essai.x - x, essai.y - y) > tol || ecartBassin(x, y) <= 0 && ecartBassin(essai.x, essai.y) < WALKER_R - 0.1) return false;
  essai.x = x; essai.y = y; caisse(m, essai);
  return det.hypot(essai.x - x, essai.y - y) <= tol;
}
const points: number[] = [];
// peut-il se poser en (x, y) ? Jusqu'à 1 700 points par retombée : ceux où son corps ou un coin entre dans quelque chose sont écartés d'abord, les
// poussées de `libre` coûtent bien plus, dans l'eau surtout (B1111)
function posee(m: Monture, s: WalkerState, x: number, y: number): boolean {
  const c = det.cos(s.h), n = det.sin(s.h), l = GENRES[m.genre].caisse;
  points.length = 0; points.push(x, y);
  for (const [av, co] of l) points.push(x + c * av - n * co, y + n * av + c * co);
  return !serre(points, COINCE) && libre(m, s, x, y, COINCE);
}
// en vol à la hauteur z, de combien (m) il entre dans un obstacle en (x, y)
function entre(m: Monture, s: WalkerState, x: number, y: number, z: number): number {
  essai.z = z; essai.vol = true; essai.h = s.h; essai.x = x; essai.y = y; essai.vx = essai.vy = 0; pousserHors(essai); caisse(m, essai);
  essai.vol = false;
  return det.hypot(essai.x - x, essai.y - y);
}
// Vitesse, collisions et cap d'un pas ; rend la vitesse perdue contre un obstacle (m/s).
function avance(m: Monture, s: WalkerState, a: Autour, dt: number): number {
  const x0 = s.x, y0 = s.y, v0 = m.v;
  // au bout d'un envol manqué, le rebond mène, pas le guidon
  s.vx = m.rel.bx ?? det.cos(s.h) * m.v; s.vy = m.rel.by ?? det.sin(s.h) * m.v; s.vol = m.rel.air;
  // sur une pente, le même élan avance moins à plat
  const k = !m.rel.air && hauteurPente(s.x, s.y) > 0 ? PENTE_ENGIN : 1;
  s.x += s.vx * k * dt; s.y += s.vy * k * dt;
  const ix = s.x, iy = s.y;
  caisse(m, s);
  // les poussées des coins qui mèneraient vers l'eau ne comptent pas : serré entre un bassin et une haie, elles figeaient l'engin (B1091)
  if (!s.vol && ecartBassin(s.x, s.y) < WALKER_R - 0.02) { s.x = ix; s.y = iy; }
  collideStatics(s, x0, y0);
  const part = etale(det.hypot(s.x - x0, s.y - y0), det.hypot(ix - x0, iy - y0) / dt, dt), px = x0 + (s.x - x0) * part, py = y0 + (s.y - y0) * part;
  // parti du sec, il ne s'arrête pas dans l'eau en chemin
  if (part < 1 && (s.vol || ecartBassin(x0, y0) <= 0 || ecartBassin(px, py) > 0)) { s.x = px; s.y = py; }
  horsVoitures(s, a.cars); borner(s, WALKER_R); venu.x0 = x0; venu.y0 = y0; pushFromProps(a.props, s, WALKER_R, venu);
  const perdu = det.hypot(s.x - ix, s.y - iy) / dt;
  if (s.z !== undefined) {
    const vx = s.vx, vy = s.vy, volait = m.rel.air, rebond = m.rel.bx !== undefined;
    if (!pasRelief(m.rel, s, x0, y0, true, dt)) { m.coup = m.v; m.v = 0; }
    else if (!rebond) { s.vx = vx; s.vy = vy; }
    if (volait && !m.rel.air) {
      if (rebond) m.v *= 0.3;
      s.vol = false;
      if (rebondir(m.rel, s, libre(m, s, s.x, s.y, RENTRE), (x, y) => posee(m, s, x, y), (x, y, z) => entre(m, s, x, y, z))) s.vol = true;
    }
    s.z = m.rel.z;
  }
  if (perdu <= 1e-6 || m.rel.air) return 0;
  // un engin du parc de face dans un arbre, un mur, un banc (à moins de 45° de la perpendiculaire) : arrêté net, il ne glisse pas autour
  const face = ((ix - s.x) * det.cos(s.h) + (iy - s.y) * det.sin(s.h)) / (perdu * dt);
  if (m.genre && v0 > V_NET && face > FACE) { m.v = 0; s.vx = s.vy = 0; m.coup = v0; m.cale = T_CALE; return Math.min(perdu, v0); }
  // contre un obstacle : il reste ce qui le longe, et la trottinette s'aligne dessus
  const rx = (s.x - x0) / dt, ry = (s.y - y0) / dt, r = det.hypot(rx, ry), av = rx * det.cos(s.h) + ry * det.sin(s.h);
  // la vitesse perdue s'en va vite, pas d'un coup : sinon on ne glisse plus le long d'un mur
  if (r < m.v) m.v = Math.max(r, m.v - FROTTE * dt * (1 - r / m.v));
  if (r > 0.5 && av > 0) s.h = tour(s.h + tour(det.atan2(ry, rx) - s.h) * Math.min(1, 10 * dt));
  s.vx = det.cos(s.h) * m.v; s.vy = det.sin(s.h) * m.v;
  return Math.min(perdu, v0);
}
/** Un pas d'un corps sur sa trottinette : (mx, my) la direction voulue (norme ≤ 1). Rend la vitesse d'un choc qui jette à terre
 *  (la trottinette est alors à lâcher par l'appelant), 0 sinon. */
/** Deux roues : d'aplomb en travers d'une pente ; le quad et la rosalie en épousent le dévers. */
export const aDeuxRoues = (genre: number): boolean => genre !== G_QUAD && genre !== G_ROSALIE;
const cible: Assiette = { p: 0, r: 0 };
// la tenue rejoint la surface (ou la trajectoire) en un dixième de seconde
function tenir(m: Monture, s: WalkerState, dt: number): void {
  if (m.rel.air) { cible.p = tangageVol(m.rel, m.v, s.h); cible.r = 0; } else assiette(s.x, s.y, s.h, aDeuxRoues(m.genre), cible);
  const k = Math.min(1, tenueK(m.rel) * dt);
  m.tenue.p += (cible.p - m.tenue.p) * k; m.tenue.r += (cible.r - m.tenue.r) * k;
}
// Manche tiré en arrière (rad du cap) : demi-tour à V_PIVOT (m/s). T1223 : sans ce plafond, il accélérait et freinait un pas sur trois, par saccades
const DOS = 2.1, V_PIVOT = 0.6;
function avancerTrott(m: Monture, l: readonly Trott[], s: WalkerState, mx: number, my: number, a: Autour, dt: number): number {
  if (m.e === M_RIEN) return 0;
  m.coup = 0;
  // la hauteur vient d'ailleurs (monté là, reposé, déplacé) : elle repart de la sienne
  if (s.z !== undefined && s.z !== m.rel.z) { razRelief(m.rel); m.rel.z = s.z; }
  const g = GENRES[m.genre];
  if (m.e === M_MONTE) {
    // le corps reste où il est : il tire la trottinette à lui et se tourne comme elle
    s.vx = s.vy = 0; s.h = tour(s.h + tour(m.de.h - s.h) * Math.min(1, 12 * dt));
    m.u = Math.min(1, m.u + dt / (m.genre ? T_PARC : T_MONTE)); if (m.genre) vers(s, m, 1 - m.u); if (m.u >= 1) { m.e = M_ROULE; m.u = 0; }
    return 0;
  }
  if (m.e === M_DESCEND) {
    if (Number.isNaN(m.de.x)) {
      m.roulis -= m.roulis * Math.min(1, 8 * dt);
      if (m.v > V_PIED) { m.v = Math.max(0, m.v - g.frein * dt); return choc(avance(m, s, a, dt), g.choc); }
      m.v = 0; s.vx = s.vy = 0;
      const p = m.genre ? aCote(s, l[m.k], a) : null;
      Object.assign(m.de, p ? { x: s.x, y: s.y, h: s.h } : placeLibre(s, l[m.k], a)); Object.assign(m.a, p ?? { x: s.x, y: s.y });
      return 0;
    }
    s.vx = s.vy = 0;
    m.u = Math.min(1, m.u + dt / (m.genre ? T_PARC : T_DESCEND)); if (m.genre && (m.a.x !== s.x || m.a.y !== s.y)) vers(s, m, m.u); if (m.u >= 1) { rendre(l[m.k], m.de); m.e = M_RIEN; m.k = -1; m.u = 0; }
    return 0;
  }
  // en vol, ni guidon ni pédales
  if (m.rel.air) { avance(m, s, a, dt); return 0; }
  const force = Math.min(1, det.hypot(mx, my));
  let vire = 0;
  if (m.cale > 0) { m.cale -= dt; m.v = 0; }
  else if (force > 0.15) {
    const d = tour(det.atan2(my, mx) - s.h);
    // manche tiré en arrière : on freine ; arrêté, on tourne sur place
    if (Math.abs(d) > DOS && m.v > V_PIVOT) m.v = Math.max(0, m.v - g.frein * force * dt);
    else {
      const taux = g.lent + (g.vite - g.lent) * Math.min(1, m.v / g.v);
      vire = borne(d, taux * dt); s.h = tour(s.h + vire);
      const but = Math.abs(d) > DOS ? Math.min(V_PIVOT, g.v * force) : g.v * force * (Math.abs(d) > 1.2 ? 0.5 : 1);
      m.v = but > m.v ? Math.min(but, m.v + g.acc * dt) : Math.max(but, m.v - g.libre * dt);
    }
  } else m.v = Math.max(0, m.v - g.libre * dt);
  m.roulis += (borne(det.atan2(m.v * vire / dt, 9.8) * 0.8, Math.abs(g.penche)) * Math.sign(g.penche) - m.roulis) * Math.min(1, 7 * dt);
  return choc(avance(m, s, a, dt), g.choc);
}
export function pasTrott(m: Monture, l: readonly Trott[], s: WalkerState, mx: number, my: number, a: Autour, dt: number): number {
  const choc = avancerTrott(m, l, s, mx, my, a, dt);
  if (m.e !== M_RIEN) tenir(m, s, dt); else m.tenue.p = m.tenue.r = 0;
  return choc;
}
const choc = (v: number, seuil: number) => (v > seuil ? v : 0);
/** Le corps entre l'engin (k = 0) et sa place à côté (k = 1). */
function vers(s: WalkerState, m: Monture, k: number): void { const q = k * k * (3 - 2 * k); s.x = m.de.x + (m.a.x - m.de.x) * q; s.y = m.de.y + (m.a.y - m.de.y) * q; }
/** Une voiture qui roule dans une trottinette posée la repousse sur le côté (elle n'est pas traversée). Rend vrai si elle a bougé. */
export function ecartee(t: Trott, c: CarState, a: Autour): boolean {
  if (t.prise || t.absente || t.garee || enHauteur(c) || Math.abs(c.x - t.x) > 4 || Math.abs(c.y - t.y) > 4 || c.vx * c.vx + c.vy * c.vy < 0.25) return false;
  const ux = det.cos(c.h), uy = det.sin(c.h), al = (t.x - c.x) * ux + (t.y - c.y) * uy, cote = (t.y - c.y) * ux - (t.x - c.x) * uy;
  const R = rayonV(c) + GENRES[t.genre].r, e = ecartV(c);
  if (det.hypot(al - borne(al, e), cote) >= R + 0.05) return false;
  for (const sg of cote >= 0 ? [1, -1] : [-1, 1]) for (const plus of [0.15, 0.7, 1.4]) {
    const x = c.x + ux * al - uy * sg * (R + plus), y = c.y + uy * al + ux * sg * (R + plus);
    if (posable(x, y, a, GENRES[t.genre].r) && !coupe(t.x, t.y, x, y, t.rond)) { rendre(t, { x, y, h: t.h }); return true; }
  }
  rendre(t, chezElle(t)); return true;
}
