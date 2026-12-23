// T64d — le cube arc-en-ciel de la nuit du festival : la récompense du passage secret. Un grand cube de cellules de verre sombre
// aux arêtes de lumière, qu'on voit depuis les cabines, qu'on escalade à pied jusqu'au sommet avec les gestes de T56 (aucun
// bouton, aucun geste nouveau) et près duquel on danse. Pièce originale : aucune œuvre, aucun artiste ni aucun festival réels.
// Ici, la partie pure : place, cellules, solides (ajoutés au monde de nuit, retirés au retour), horloge de la techno et lumière
// qui la suit. Une seule horloge pour le son et la lumière : celle du concert (120 battements par minute, mesure de 2 s), si bien
// que les deux musiques tombent sur les mêmes temps.
import * as det from './maths';
import { BAR } from './concert';
import { SOLIDS, STATICS, type SolidShape } from './world';

/** Centre (m), nombre de cellules par côté, côté d'une cellule (m). Aligné sur les axes de la place.
 *  Place : dans la grande boucle des cyclistes (à 5,0 m de leur trajet), à 4,1 m de la file du camion à crêpes, 4,5 m de la pièce
 *  (38 ; −55), 10,4 m des autres pièces du festival, 62,5 m de la porte des cabines, d'où on le voit à gauche de la scène ;
 *  (40 ; −52), envisagé d'abord, recouvrait cette pièce. `cube.test.ts` mesure ces dégagements et échoue s'ils se referment. */
export const CUBE = { x: 40.5, y: -46.5, n: 5, c: 1.6 };
export const CUBE_COTE = CUBE.n * CUBE.c, CUBE_DEMI = CUBE_COTE / 2, CUBE_H = CUBE_COTE;
/** L'escalier : toute la face sud, celle qu'on aborde en venant des cabines (la porte est au sud-est), taillée en gradins. Quatre
 *  marches hautes d'une cellule (1,6 m : le geste à deux mains de T56) et profondes d'une demi-cellule (0,8 m : un corps y tient),
 *  puis le sommet : 4,8 m de plat devant soi en arrivant. Les arêtes de lumière referment le cube par-dessus les gradins.
 *  Large de toute la face : avec une cellule de large (première version) 10° de travers suffisaient à ne jamais monter ; avec
 *  trois cellules entre deux joues, 262 abords sur 300 arrivaient en haut (`cube-abord.test.ts`), les autres glissaient le long
 *  d'une joue et contournaient le cube. La règle de T56 pose le corps à 0,33 m de l'arête franchie et veut 0,42 m libres autour. */
export const ESCALIER = { marches: 4, giron: CUBE.c / 2, large: 5 * CUBE.c };
export const ESC_DEMI = ESCALIER.large / 2, ESC_FOND = ESCALIER.marches * ESCALIER.giron;

export type Boite = SolidShape & { kind: 'box' };
const boite = (u0: number, u1: number, v0: number, v1: number, z: number): Boite =>
  ({ kind: 'box', x: CUBE.x + (u0 + u1) / 2, y: CUBE.y + (v0 + v1) / 2, hw: (u1 - u0) / 2, hh: (v1 - v0) / 2, tag: 'cube', z });
/** Les boîtes du cube, chacune avec sa hauteur (z) : l'escalade y lit les dessus. Deux joues, quatre marches, le sommet du milieu.
 *  `escalier` faux : le même cube sans marches, cas témoin des essais. */
export function boitesCube(escalier = true): Boite[] {
  const D = CUBE_DEMI, e = ESC_DEMI, out = e < D ? [boite(-D, -e, -D, D, CUBE_H), boite(e, D, -D, D, CUBE_H)] : [];
  if (escalier) for (let k = 1; k <= ESCALIER.marches; k++) out.push(boite(-e, e, -D + (k - 1) * ESCALIER.giron, -D + k * ESCALIER.giron, k * CUBE.c));
  out.push(boite(-e, e, escalier ? -D + ESC_FOND : -D, D, CUBE_H));
  return out;
}
const BOITES = boitesCube();
// En vol (ballon) le cube est sa boîte entière : plusieurs boîtes accolées se renverraient le corps de l'une à l'autre
const VOL: SolidShape = { kind: 'box', x: CUBE.x, y: CUBE.y, hw: CUBE_DEMI, hh: CUBE_DEMI, tag: 'cube', z: CUBE_H };
/** Pose ou retire les solides du cube (marche, voitures, escalade : STATICS ; vol au ballon : SOLIDS). Sans effet si c'est déjà fait. */
export function poserCube(on: boolean, boites: readonly Boite[] = BOITES): void {
  for (const b of boites) { const i = STATICS.indexOf(b); if (on && i < 0) STATICS.push(b); else if (!on && i >= 0) STATICS.splice(i, 1); }
  const k = SOLIDS.indexOf(VOL); if (on && k < 0) SOLIDS.push(VOL); else if (!on && k >= 0) SOLIDS.splice(k, 1);
}
export const cubePose = () => STATICS.includes(BOITES[0]);
/** Hauteur du cube sous (x, y) en m, 0 dehors ; `m` élargit l'emprise de chaque boîte. */
export function hauteurCube(x: number, y: number, m = 0, boites: readonly Boite[] = BOITES): number {
  let h = 0;
  for (let i = 0; i < boites.length; i++) { const b = boites[i]; if (b.z > h && Math.abs(x - b.x) < b.hw + m && Math.abs(y - b.y) < b.hh + m) h = b.z; }
  return h;
}

// --- Caméra : elle peut entrer dans le cube (ses faces ne sont dessinées que du dehors : de l'intérieur on voit le joueur à travers) ;
// elle n'est rapprochée que si un morceau du cube se tient vraiment entre elle, restée dehors, et lui ---
const EPS = 1e-4, DANS = 0.3;
const iv = { a: 0, b: 0 };
function coupe(b: Boite, hx: number, hy: number, hz: number, dx: number, dy: number, dz: number): boolean {
  let a0 = 0, b0 = 1;
  for (let k = 0; k < 3; k++) {
    const p = k === 0 ? hx : k === 1 ? hy : hz, d = k === 0 ? dx : k === 1 ? dy : dz;
    const lo = k === 0 ? b.x - b.hw : k === 1 ? b.y - b.hh : -50, hi = k === 0 ? b.x + b.hw : k === 1 ? b.y + b.hh : b.z;
    if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
    const t0 = (lo - p) / d, t1 = (hi - p) / d, ta = t0 < t1 ? t0 : t1, tb = t0 < t1 ? t1 : t0;
    if (ta > a0) a0 = ta; if (tb < b0) b0 = tb;
    if (a0 >= b0) return false;
  }
  iv.a = a0; iv.b = b0; return true;
}
/** De la tête (hx, hy, hz) à la caméra voulue (cx, cy, cz), repère du jeu et hauteurs en m : la part 0..1 du segment où poser la
 *  caméra pour que rien du cube ne cache le joueur. 1 : vue libre, ou caméra dans le même morceau plein que ce qui touche le
 *  segment (elle voit à travers). Moins : le morceau le plus proche du joueur finit avant la caméra, qui vient s'y loger, à DANS m
 *  de sa sortie (au milieu s'il est plus mince). */
export function vueCube(hx: number, hy: number, hz: number, cx: number, cy: number, cz: number, boites: readonly Boite[] = BOITES): number {
  const dx = cx - hx, dy = cy - hy, dz = cz - hz, l = det.hypot(det.hypot(dx, dy), dz);
  if (l < 1e-6) return 1;
  let a1 = 2, b1 = 0;
  for (let i = 0; i < boites.length; i++) if (coupe(boites[i], hx, hy, hz, dx, dy, dz) && iv.a < a1) { a1 = iv.a; b1 = iv.b; }
  if (a1 > 1) return 1;
  // les boîtes accolées ne font qu'un morceau : aucune face n'est dessinée entre elles
  for (let n = 0; n < boites.length; n++) {
    let plus = false;
    for (let i = 0; i < boites.length; i++) if (coupe(boites[i], hx, hy, hz, dx, dy, dz) && iv.a <= b1 + EPS && iv.b > b1 + EPS) { b1 = iv.b; plus = true; }
    if (!plus) break;
  }
  if (b1 >= 1 - EPS) return 1;
  return (b1 - a1) * l > 2 * DANS ? b1 - DANS / l : (a1 + b1) / 2;
}
/** Le joueur est-il caché ? La caméra est hors du cube et un morceau coupe le segment qui la relie à la tête. */
export function cacheParCube(hx: number, hy: number, hz: number, cx: number, cy: number, cz: number, boites: readonly Boite[] = BOITES): boolean {
  if (hauteurCube(cx, cy, 0, boites) > cz) return false;
  for (let i = 0; i < boites.length; i++) if (coupe(boites[i], hx, hy, hz, cx - hx, cy - hy, cz - hz) && iv.b - iv.a > EPS) return true;
  return false;
}
/** Un corps de rayon r dont le centre est dans l'emprise au moment où le cube apparaît : `out` reçoit le point le plus proche
 *  hors du cube (par la face la plus proche) ; false s'il n'y était pas. */
export function horsCube(x: number, y: number, r: number, out: { x: number; y: number }): boolean {
  const u = x - CUBE.x, v = y - CUBE.y, m = CUBE_DEMI + r;
  if (Math.abs(u) >= m || Math.abs(v) >= m) return false;
  if (m - Math.abs(u) <= m - Math.abs(v)) { out.x = CUBE.x + (u < 0 ? -m : m); out.y = y; } else { out.x = x; out.y = CUBE.y + (v < 0 ? -m : m); }
  return true;
}

// --- Horloge de la techno : un cycle de 32 mesures (64 s), sur l'horloge du concert ---
export const TEMPS = BAR / 4, DOUBLE = BAR / 16, CYCLE = 32;
/** Sections du cycle : rythme seul (8 mesures), plein (8), pause sans grosse caisse (4), montée (4), chute (8). */
export const RYTHME = 0, PLEIN_JEU = 1, PAUSE = 2, MONTEE = 3, CHUTE = 4;
const DEBUT = [0, 8, 16, 20, 24, CYCLE];
export const sectionDe = (mesure: number) => { const k = ((mesure % CYCLE) + CYCLE) % CYCLE; return k < 8 ? RYTHME : k < 16 ? PLEIN_JEU : k < 20 ? PAUSE : k < 24 ? MONTEE : CHUTE; };
export interface Instant { mesure: number; sec: number; pos: number; depuis: number; temps: number }
/** Où en est la musique à l'horloge t (s) : mesure dans le cycle, section, avancement 0..1 et secondes dans la section, phase 0..1 du temps. */
export function instant(t: number, out: Instant): Instant {
  const c = t / BAR, cyc = CYCLE * Math.floor(c / CYCLE), dans = c - cyc, m = Math.min(CYCLE - 1, Math.floor(dans)), sec = sectionDe(m);
  out.mesure = m; out.sec = sec; out.depuis = (dans - DEBUT[sec]) * BAR; out.pos = (dans - DEBUT[sec]) / (DEBUT[sec + 1] - DEBUT[sec]);
  const b = t / TEMPS; out.temps = b - Math.floor(b);
  return out;
}
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lisse = (x: number) => { const u = sat(x); return u * u * (3 - 2 * u); };
const NIVEAU = [0.55, 0.78, 0.3, 0.3, 1], FIN = [0.55, 0.78, 0.3, 0.95, 1];
const ins: Instant = { mesure: 0, sec: 0, pos: 0, depuis: 0, temps: 0 };
/** Énergie de la musique, 0..1, sans marche d'escalier : elle règle le filtre de la techno et l'éclat du cube. */
export function energie(t: number): number {
  const k = instant(t, ins), s = k.sec, ici = s === MONTEE ? 0.3 + 0.65 * k.pos * k.pos : NIVEAU[s], avant = FIN[(s + 4) % 5];
  return avant + (ici - avant) * lisse(k.depuis / TEMPS);
}
/** Coup de grosse caisse vu par la lumière : monte en 80 ms, retombe sur le temps ; nul quand elle se tait (pause, montée).
 *  Deux par seconde au plus : jamais d'éclair plus rapide (joueurs photosensibles). */
export function coup(t: number): number {
  const k = instant(t, ins);
  if (k.sec === PAUSE || k.sec === MONTEE) return 0;
  const p = k.temps, d = 1 - p;
  return 1.3 * lisse(p / 0.16) * d * d;
}
/** Éclat d'ensemble du cube, 0..1,2 : niveau de la section, battement, et le gonflement de la chute (une fois par cycle, 2 s). */
export function eclat(t: number): number {
  const k = instant(t, ins), sec = k.sec, depuis = k.depuis, e = energie(t);
  const gonfle = sec === CHUTE && depuis < BAR ? lisse(depuis / 0.25) * (1 - depuis / BAR) * (1 - depuis / BAR) : 0;
  return 0.42 + 0.36 * e + 0.2 * coup(t) * (0.5 + 0.5 * e) + 0.22 * gonfle;
}
/** L'invitation : une lumière monte l'escalier, une marche par temps (k = 1..4, de bas en haut) ; chacune monte en un demi-temps (0,25 s) et retombe en un temps et demi.
 *  Chaque marche s'allume une fois par mesure (toutes les 2 s) : une houle qui grimpe, pas un clignotement. Rend 0..1. */
export function marcheAllumee(t: number, k: number): number {
  const b = t / TEMPS - (k - 1), x = (b - 4 * Math.floor(b / 4));
  return x < 0.5 ? lisse(x / 0.5) : x < 2 ? (1 - (x - 0.5) / 1.5) * (1 - (x - 0.5) / 1.5) : 0;
}
const frac = (x: number) => x - Math.floor(x);
/** Arc-en-ciel : teinte h (un tour par unité) × k, écrite en (r, g, b) dans out à partir de o. */
export function teinte(h: number, k: number, out: Float32Array | number[], o = 0): void {
  const x = frac(h) * 6;
  out[o] = k * sat(Math.abs(x - 3) - 1); out[o + 1] = k * sat(2 - Math.abs(x - 2)); out[o + 2] = k * sat(2 - Math.abs(x - 4));
}
/** Ce qui ne dépend que de l'instant, calculé une fois par image puis lu par `lumiereCube` pour chaque point. */
export interface Onde { t: number; eclat: number; e: number; vague: number; niveau: number; glisse: number }
export function onde(t: number, out: Onde): Onde {
  const k = instant(t, ins), sec = k.sec, pos = k.pos;
  out.t = t; out.e = energie(t); out.eclat = eclat(t);
  // une vague de lumière monte le long du cube à chaque mesure
  out.vague = frac(t / BAR) * (CUBE_H + 4) - 2;
  // pendant la montée, le cube se remplit de lumière par le bas ; ailleurs il est plein
  out.niveau = sec === MONTEE ? pos * (CUBE_H + 1.5) : sec === PAUSE ? Math.max(CUBE_H * 0.35, (1 - lisse(k.depuis / BAR)) * (CUBE_H + 1.5)) : CUBE_H + 1.5;
  out.glisse = -0.09 * t;
  return out;
}
/** Couleur d'un point du cube (u vers l'est, v vers le nord, w vers le haut, en m depuis le centre au sol) : la teinte voyage en
 *  diagonale, la vague monte, la montée remplit. Écrit (r, g, b) dans out à partir de o ; `a` : gain du point. */
export function lumiereCube(u: number, v: number, w: number, on: Onde, a: number, out: Float32Array | number[], o = 0): void {
  const h = 0.032 * (u + v) + 0.055 * w + on.glisse + 0.07 * det.sin(0.23 * on.t + 0.35 * w + 0.2 * u);
  const dv = Math.abs(w - on.vague), vague = dv < 1.8 ? 1 - dv / 1.8 : 0;
  const plein = 0.22 + 0.78 * sat((on.niveau - w) / 1.2);
  teinte(h, a * plein * (on.eclat + 0.3 * vague * on.e), out, o);
}

// --- Le son selon la place : fort près du cube et de la voiture-son, étouffé de loin, nul au-delà ---
export const PORTEE_CUBE = 90, PORTEE_SONO = 55;
/** Niveau 0..1 de la techno pour un auditeur à dc m du cube et ds m de la voiture-son. */
export function niveauTechno(dc: number, ds: number): number {
  const a = sat(1 - dc / PORTEE_CUBE), b = sat(1 - ds / PORTEE_SONO);
  return Math.max(a * Math.sqrt(a), 0.8 * b * Math.sqrt(b));
}
/** Les deux musiques jouent sur la même horloge ; la plus proche fait baisser l'autre (kc : niveau 0..1 du concert, kt : de la techno). */
export const sousLAutre = (moi: number, autre: number) => 1 - 0.85 * sat(autre / (moi + autre + 1e-6) * 1.6 - 0.3);
