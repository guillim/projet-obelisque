// Concert (T24) : une petite scène dans l'ancien fossé sud-est de la demi-place piétonne, une chanteuse, et 150 spectateurs
// serrés devant la scène. Déterministe, sans rendu (client/src/concert.ts dessine, client/src/audio.ts joue la musique).
// Ce fichier n'importe rien de world.ts : world.ts en reprend l'emprise (STATICS) ; le client passe les collisions à stepCrowd.
//
// La foule n'a pas d'intelligence : chaque spectateur a une place fixe (tirée d'une graine), regarde la scène et joue l'une de
// trois boucles de danse sur l'horloge de la musique, avec son propre décalage de phase. Il ne bouge que poussé : quiconque entre
// dans la foule (joueur, promeneur, voiture) écarte ceux qu'il touche, qui poussent leurs voisins, puis chacun revient
// à sa place quand la voie est libre (la foule s'ouvre, puis se referme). Un spectateur frappé, plaqué ou câliné devient le temps
// de l'action un promeneur ordinaire (client/src/main.ts), puis reprend sa place (out = 1 pendant ce temps).
import { croiser, FRAYE, heurter, type Bouscule } from './bousculade';
import type { Assis } from './comportements/assis';
import * as det from './maths';

export const BPM = 120, BAR = 240 / BPM;                 // s : une mesure de quatre temps (boucles de tools/anim/retarget.py)
// Scène : plateau de 10 × 5 m, 1,2 m de haut, face au nord (+y), au fond de l'ancien fossé sud-est (dallage à 0,10 m). Loin des
// pièces, des apparitions, du tour, des poteaux à ballons, des voies de circulation, du camion à crêpes et des chantiers (D-6).
export const STAGE = { x: 71, y: -76, hw: 5, hh: 2.5, z: 1.2 };
export const STAGE_FRONT = STAGE.y + STAGE.hh;           // bord avant du plateau
// Enceintes posées au sol devant les deux coins du plateau [x, y, demi-largeur, demi-profondeur]
export const SPEAKERS: [number, number, number, number][] = [[STAGE.x - STAGE.hw - 0.6, STAGE_FRONT - 0.5, 0.45, 0.4], [STAGE.x + STAGE.hw + 0.6, STAGE_FRONT - 0.5, 0.45, 0.4]];
// Boîtes de collision [x, y, demi-largeur, demi-hauteur] : plateau, puis enceintes
export const STAGE_BOXES: [number, number, number, number][] = [[STAGE.x, STAGE.y, STAGE.hw, STAGE.hh], ...SPEAKERS];
/** Portique de la scène (m) : deux tours carrées de `tour` de côté, axe à `recul` du fond du plateau, poutre des projecteurs à
 *  `h` au-dessus du plateau ; la toile de fond (T92), `toile` = [largeur, hauteur], est tendue entre les tours. */
export const PORTIQUE = { tour: 0.3, recul: 0.35, h: 6.2, toile: [9, 5.5] as const,
  // six projecteurs sous la poutre : écart des deux extrêmes aux bords du plateau, avancée devant l'axe des tours, hauteur de leur axe sous la poutre
  lyres: 6, lyreMarge: 1.2, lyreAvance: 0.25, lyreBas: 0.55 };
/** Abscisse du projecteur `k` (0 à `PORTIQUE.lyres` − 1). */
export const lyreX = (k: number) => STAGE.x - STAGE.hw + PORTIQUE.lyreMarge + k * (2 * STAGE.hw - 2 * PORTIQUE.lyreMarge) / (PORTIQUE.lyres - 1);
/** Enceinte : deux caissons de `caisson` m de haut, le second posé à `pas` m du sol ; `ENCEINTE_H` : hauteur de la pile (m). */
export const ENCEINTE = { caisson: 1.1, pas: 1.12 }, ENCEINTE_H = ENCEINTE.pas + ENCEINTE.caisson;
export interface OmbreScene { nom: 'toile' | 'tour' | 'poutre' | 'projecteur' | 'enceinte'; couv: number; pts: [number, number][] }
/**
 * Ombres portées au sol par ce qui dépasse du plateau (T118 : B98, B228), pour un soleil qui déplace l'ombre d'un point de
 * (dx, dy) × k par mètre de hauteur (`SH` de client/src/soleil.ts) : polygones dans le repère de la simulation, avec leur
 * couverture (1 : plein ; les treillis d'aluminium laissent passer la moitié du soleil). Le plateau lui-même n'y est pas :
 * la carte d'ombre des personnes est lue au sol, et son emprise mettrait à l'ombre la chanteuse qui se tient dessus, au soleil.
 */
export function ombresScene(dx: number, dy: number, k: number): OmbreScene[] {
  const S = STAGE, ox = dx * k, oy = dy * k, x0 = S.x - S.hw, x1 = S.x + S.hw, ty = S.y - S.hh + PORTIQUE.recul, haut = S.z + PORTIQUE.h, out: OmbreScene[] = [];
  // panneau dressé le long de x, épais de `ep` : son bord bas côté soleil et son bord haut côté opposé
  const leve = (nom: OmbreScene['nom'], xa: number, xb: number, y: number, za: number, zb: number, couv: number, ep: number) =>
    out.push({ nom, couv, pts: [[xa + ox * za, y - ep / 2 + oy * za], [xb + ox * za, y - ep / 2 + oy * za], [xb + ox * zb, y + ep / 2 + oy * zb], [xa + ox * zb, y + ep / 2 + oy * zb]] });
  // mât : bande de demi-largeur `demi` en travers du soleil
  const mat = (nom: OmbreScene['nom'], x: number, y: number, za: number, zb: number, demi: number, couv: number) => { const px = -dy * demi, py = dx * demi;
    out.push({ nom, couv, pts: [[x + ox * za + px, y + oy * za + py], [x + ox * za - px, y + oy * za - py], [x + ox * zb - px, y + oy * zb - py], [x + ox * zb + px, y + oy * zb + py]] }); };
  // volume droit posé au sol : l'emprise, son image au sommet et les quatre flancs balayés
  const boite = (nom: OmbreScene['nom'], x: number, y: number, hw: number, hh: number, h: number) => { const P: [number, number][] = [[x - hw, y - hh], [x + hw, y - hh], [x + hw, y + hh], [x - hw, y + hh]];
    out.push({ nom, couv: 1, pts: P }, { nom, couv: 1, pts: P.map(([u, v]) => [u + ox * h, v + oy * h]) });
    for (let i = 0; i < 4; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 4]; out.push({ nom, couv: 1, pts: [[ax, ay], [bx, by], [bx + ox * h, by + oy * h], [ax + ox * h, ay + oy * h]] }); } };
  const [tl, th] = PORTIQUE.toile;
  leve('toile', S.x - tl / 2, S.x + tl / 2, ty, S.z, S.z + th + 0.06, 1, 0.1);
  for (const cx of [x0 + 0.3, x1 - 0.3]) mat('tour', cx, ty, S.z, haut, PORTIQUE.tour * (Math.abs(dx) + Math.abs(dy)) / 2, 0.5);
  leve('poutre', x0 + 0.15, x1 - 0.15, ty, haut - 0.3, haut, 0.5, PORTIQUE.tour);
  for (let i = 0; i < PORTIQUE.lyres; i++) { const x = lyreX(i); leve('projecteur', x - 0.13, x + 0.13, ty + PORTIQUE.lyreAvance, haut - PORTIQUE.lyreBas - 0.17, haut - PORTIQUE.lyreBas + 0.25, 1, 0.3); }
  for (const [sx, sy, hw, hh] of SPEAKERS) boite('enceinte', sx, sy, hw, hh, ENCEINTE_H);
  return out;
}
// T532 : ce qui est posé sur le plateau à hauteur de corps (concert.ts et concert-coulisses.ts le dessinent) : emprise et hauteur au-dessus
// du plateau. Ni franchi ni monté (l'estrade de la batterie est couverte par les fûts). Les rideaux, les tours, les armoires et la toile
// tiennent dans la bande du fond (world.ts) ; les enceintes suspendues et les projecteurs passent au-dessus des têtes ; les câbles sont à plat.
const posee = (x0: number, x1: number, y0: number, y1: number, h: number) =>
  ({ x: STAGE.x + (x0 + x1) / 2, y: STAGE.y - STAGE.hh + (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, h });
export const SUR_SCENE = {
  // en x : depuis le milieu du plateau ; en y : depuis son fond
  batterie: posee(0.72, 2.7, 0.45, 1.77, 1.6),
  // clavier et ampli sont prolongés vers le fond : la fente qui les sépare des barres est plus étroite qu'un corps
  clavier: posee(-3.6, -2.4, 0.7, 1.85, 1.0),
  ampli: posee(2.6, 3.3, 0.7, 1.605, 0.55),
  barresOuest: posee(-3.95, -3.05, 0.7, 1.05, 2.3),
  barresEst: posee(3.05, 3.95, 0.7, 1.05, 2.3),
  // les retours vont jusqu'au nez de scène : les 13 cm qui les en séparent ne laissent passer personne
  retourOuest: posee(-1.95, -1.25, 4.33, 5, 0.42),
  retourEst: posee(1.25, 1.95, 4.33, 5, 0.42),
};

// Chanteuse : au pied de micro, à 1,3 m du bord avant, face au public
export const SINGER = { x: STAGE.x, y: STAGE_FRONT - 1.3, h: Math.PI / 2 };
export const MIC = { x: SINGER.x, y: SINGER.y + 0.34 };  // pied de micro devant elle

export const SPEC_N = 150, SPEC_R = 0.24;                // m : rayon d'un spectateur dans la foule serrée (centres à ≥ 0,5 m)
export const CROWD_PROFILES = 4;                          // profils de la foule (client : CROWD_LOD.profiles)
export const LOOPS = 3;                                   // 0 balancement, 1 mains qui frappent, 2 bras levés
const RET = 1.4, RET_V = 0.7;                             // retour à sa place : taux (1/s) et vitesse plafond (m/s)

export interface Crowd {
  /** T280 : gens assis (comportements/assis.ts), par rang, et toutes leurs places ; on ne les pousse pas, on les lève. */
  assis?: (Assis | undefined)[]; sieges?: readonly Assis[];
  n: number; hx: Float32Array; hy: Float32Array; h: Float32Array;   // place et cap (vers la chanteuse)
  ox: Float32Array; oy: Float32Array;                              // écart à sa place (poussé)
  act: Uint8Array;                                                 // 1 : écarté de sa place (suivi par la simulation)
  out: Uint8Array;                                                 // 1 : sorti de la foule (devenu promeneur le temps d'une action)
  /** T316 : écart à sa place que chacun cherche à tenir (témoins d'un coup) ; absent : tous reviennent à leur place. */
  ecart?: { x: Float32Array; y: Float32Array };
  pf: Uint8Array; shirt: Uint32Array; loop: Uint8Array; ph: Float32Array;   // profil (0..3), haut, boucle, décalage de phase (mesures)
  box: [number, number, number, number];                           // emprise de la foule du concert [x0, x1, y0, y1]
  /** Foule d'ambiance (T39, shared/ambiance.ts) : premier indice d'ambiance, et grille de présence (mailles de cell m depuis (x0, y0)). */
  n0?: number; grid?: { d: Uint8Array; w: number; h: number; cell: number; x0: number; y0: number };
  /** T270 : emprise [x0, x1, y0, y1] des passants de la zone posée (au-delà de la grille de présence de la place). */
  loin?: [number, number, number, number];
  /** T270 : part sortie du sol (0 à 1) de chacun, pour les passants d'une zone qui paraissent en vue. */
  monte?: Float32Array;
  /** T482 : première des places tenues par les gens des vitrines (comportements/enfants.ts), dessinés par personnages/enfants.ts. */
  vitr?: number;
}
/** coureur (T1318) : le PNJ qui court derrière ce corps ; la foule lui coûte son allure. */
export interface Pusher { x: number; y: number; r: number; coureur?: { bo: Bouscule; cvx: number; cvy: number } | null }

// Hauts d'hiver : laine, parkas, sweats (teintes sourdes et quelques vives)
const SHIRTS = [0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a, 0x2f6f8f, 0xd9d4c8];
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Places : rangées en arc de cercle autour du bord avant de la scène (±70°), de 2 m à environ 7,5 m, 0,6 m entre voisins
// (plus serré devant), légèrement désordonnées. On garde les 150 places les plus proches de la scène.
export function makeCrowd(seed = 2024): Crowd {
  const r = rnd(seed), pts: [number, number][] = [];
  for (let row = 0; row < 14 && pts.length < SPEC_N * 1.6; row++) {
    const R = 2 + row * 0.56, gap = 0.58 + row * 0.012, A = 1.22, m = Math.floor(2 * A * R / gap);
    for (let k = 0; k <= m; k++) {
      const a = -A + (k + 0.5 + (r() - 0.5) * 0.5) * (2 * A / (m + 1)), rr = R + (r() - 0.5) * 0.22;
      const x = STAGE.x + det.sin(a) * rr, y = STAGE_FRONT + det.cos(a) * rr;
      if (pts.every(([u, v]) => det.hypot(u - x, v - y) >= 2 * SPEC_R + 0.03)) pts.push([x, y]);
    }
  }
  pts.sort((p, q) => det.hypot(p[0] - STAGE.x, p[1] - STAGE_FRONT) - det.hypot(q[0] - STAGE.x, q[1] - STAGE_FRONT));
  const n = SPEC_N, c: Crowd = {
    n, hx: new Float32Array(n), hy: new Float32Array(n), h: new Float32Array(n), ox: new Float32Array(n), oy: new Float32Array(n),
    act: new Uint8Array(n), out: new Uint8Array(n), pf: new Uint8Array(n), shirt: new Uint32Array(n), loop: new Uint8Array(n), ph: new Float32Array(n),
    box: [1e9, -1e9, 1e9, -1e9],
  };
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]; c.hx[i] = x; c.hy[i] = y;
    c.h[i] = det.atan2(SINGER.y - y, SINGER.x - x) + (r() - 0.5) * 0.45;
    c.pf[i] = Math.floor(r() * CROWD_PROFILES); c.shirt[i] = SHIRTS[Math.floor(r() * SHIRTS.length)];
    // Boucle : balancement 45 %, mains 35 %, bras levés 20 % (plus devant la scène). Phase : au hasard pour le balancement ;
    // calée sur un temps pour les mains et sur une demi-mesure pour les bras (le public frappe en rythme), à quelques centièmes près.
    const u = r(), front = 1 - Math.min(1, det.hypot(x - STAGE.x, y - STAGE_FRONT) / 8);
    c.loop[i] = u < 0.2 + 0.15 * front ? 2 : u < 0.55 + 0.1 * front ? 1 : 0;
    const j = (r() - 0.5);
    c.ph[i] = c.loop[i] === 0 ? r() : c.loop[i] === 1 ? Math.floor(r() * 4) / 4 + j * 0.04 : Math.floor(r() * 2) / 2 + j * 0.1;
    c.box[0] = Math.min(c.box[0], x); c.box[1] = Math.max(c.box[1], x); c.box[2] = Math.min(c.box[2], y); c.box[3] = Math.max(c.box[3], y);
  }
  return c;
}

export const specX = (c: Crowd, i: number) => c.hx[i] + c.ox[i];
export const specY = (c: Crowd, i: number) => c.hy[i] + c.oy[i];
/** Image de la boucle du spectateur i à l'instant t (s, horloge de la musique) : avancement dans la mesure, 0..1. */
export function loopPhase(c: Crowd, i: number, t: number): number { const u = t / BAR + c.ph[i]; return u - Math.floor(u); }
/** Un corps à (x, y) de rayon r touche-t-il l'emprise de la foule (marge comprise) ? */
export function nearCrowd(c: Crowd, x: number, y: number, r: number): boolean {
  const m = r + SPEC_R + 1.5, z = c.loin; if (z && x > z[0] - m && x < z[1] + m && y > z[2] - m && y < z[3] + m) return true; if (x > c.box[0] - m && x < c.box[1] + m && y > c.box[2] - m && y < c.box[3] + m) return true;
  const g = c.grid; if (!g) return false;
  const i0 = Math.max(0, Math.floor((x - m - g.x0) / g.cell)), i1 = Math.min(g.w - 1, Math.floor((x + m - g.x0) / g.cell));
  const j0 = Math.max(0, Math.floor((y - m - g.y0) / g.cell)), j1 = Math.min(g.h - 1, Math.floor((y + m - g.y0) / g.cell));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (g.d[j * g.w + i]) return true;
  return false;
}

const tmp = { x: 0, y: 0 };
const sel: Pusher[] = [];
// Foule d'ambiance (T39) : des centaines de personnes éparses. Pour ne pas les parcourir toutes à chaque corps qui pousse, elles sont
// rangées à chaque pas dans des cases de BC m ; cand() donne les candidats autour d'un point : les spectateurs du concert si le
// point est près de leur emprise (tous, comme avant), et les personnes d'ambiance des cases voisines.
const BC = 2;
let bHead: Int32Array | null = null, bNext = new Int32Array(0), bw = 0, bh = 0, bx0 = 0, by0 = 0, cl = new Int32Array(256);
function buildBuckets(c: Crowd): void {
  const g = c.grid; if (!g || c.n0 === undefined) { bHead = null; return; }
  bw = Math.ceil(g.w * g.cell / BC); bh = Math.ceil(g.h * g.cell / BC); bx0 = g.x0; by0 = g.y0;
  if (!bHead || bHead.length !== bw * bh) bHead = new Int32Array(bw * bh); bHead.fill(-1);
  if (bNext.length < c.n) bNext = new Int32Array(c.n);
  for (let i = c.n0; i < c.n; i++) {
    if (c.out[i]) continue;
    const k = Math.min(bh - 1, Math.max(0, Math.floor((specY(c, i) - by0) / BC))) * bw + Math.min(bw - 1, Math.max(0, Math.floor((specX(c, i) - bx0) / BC)));
    bNext[i] = bHead[k]; bHead[k] = i;
  }
}
function cand(c: Crowd, x: number, y: number, rad: number): number {
  if (cl.length < c.n) cl = new Int32Array(c.n);
  let m = 0; const n0 = bHead ? c.n0! : c.n, q = rad + 1.5;
  if (!bHead || (x > c.box[0] - q && x < c.box[1] + q && y > c.box[2] - q && y < c.box[3] + q)) for (let i = 0; i < n0; i++) cl[m++] = i;
  if (bHead) {
    // bornes ramenées dans la grille comme dans buildBuckets : au-delà de la place (passants d'une zone, T270), les cases du bord
    const e = rad + 1, dans = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v / BC)));
    const i0 = dans(x - e - bx0, bw), i1 = dans(x + e - bx0, bw), j0 = dans(y - e - by0, bh), j1 = dans(y + e - by0, bh);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = bHead[j * bw + i]; k >= 0; k = bNext[k]) cl[m++] = k;
  }
  return m;
}
// Un pas de la foule. pushers : corps qui écartent les spectateurs (cercles) ; collide : ramène un point hors du décor fixe et du mobilier.
// Rien ne traverse : un spectateur touché est posé au bord du corps qui le pousse ; deux voisins qui se recouvrent s'écartent chacun de moitié.
export function stepCrowd(c: Crowd, pushers: readonly Pusher[], dt: number, collide?: (p: { x: number; y: number }) => void): void {
  sel.length = 0; buildBuckets(c);
  for (const p of pushers) if (nearCrowd(c, p.x, p.y, p.r)) sel.push(p);
  const k = Math.min(1, RET * dt), vmax = RET_V * dt;
  for (let i = 0; i < c.n; i++) {
    if (!c.act[i] || c.out[i]) continue;
    const e = c.ecart;
    let dx = ((e ? e.x[i] : 0) - c.ox[i]) * k, dy = ((e ? e.y[i] : 0) - c.oy[i]) * k; const m = det.hypot(dx, dy);   // revient vers sa place (T316 : ou vers son écart)
    if (m > vmax) { dx *= vmax / m; dy *= vmax / m; }
    c.ox[i] += dx; c.oy[i] += dy;
  }
  if (sel.length) pushOut(c, true);
  // Deux corps qui se recouvrent s'écartent chacun de moitié. Seuls les spectateurs écartés de leur place sont testés, contre
  // tous les autres (un spectateur poussé peut rencontrer quelqu'un qui n'était pas son voisin) ; trois passes : l'onde se propage
  // de proche en proche d'une image à l'autre.
  const min = 2 * SPEC_R;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < c.n; i++) {
      if (!c.act[i] || c.out[i]) continue;
      for (let k = 0, m = cand(c, specX(c, i), specY(c, i), min); k < m; k++) {
        const j = cl[k]; if (j === i || c.out[j] || c.assis?.[j] || (c.act[j] && j < i)) continue;
        const dx = specX(c, j) - specX(c, i), dy = specY(c, j) - specY(c, i);
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d = det.hypot(dx, dy); if (d >= min) continue;
        const nx = d > 1e-4 ? dx / d : det.cos(i + j), ny = d > 1e-4 ? dy / d : det.sin(i + j), o = (min - d) / 2;
        c.ox[i] -= nx * o; c.oy[i] -= ny * o; c.ox[j] += nx * o; c.oy[j] += ny * o; c.act[j] = 1;
      }
    }
    if (sel.length) pushOut(c, false);
  }
  for (let i = 0; i < c.n; i++) {
    if (!c.act[i] || c.out[i]) continue;
    if (collide) { tmp.x = specX(c, i); tmp.y = specY(c, i); collide(tmp); c.ox[i] = tmp.x - c.hx[i]; c.oy[i] = tmp.y - c.hy[i]; }
    if (Math.abs(c.ox[i]) < 0.003 && Math.abs(c.oy[i]) < 0.003) { c.ox[i] = c.oy[i] = 0; c.act[i] = 0; }
  }
}
/** `premier` : première passe du pas, la seule où un coureur compte les gens autour de lui (T1319). */
function pushOut(c: Crowd, premier: boolean): void {
  for (const p of sel) {
    const r = p.r + SPEC_R, q = p.coureur, loin = q && premier ? r + FRAYE.devant : r;
    for (let k = 0, m = cand(c, p.x, p.y, loin); k < m; k++) {
      const i = cl[k]; if (c.out[i] || c.assis?.[i]) continue;
      const dx = specX(c, i) - p.x, dy = specY(c, i) - p.y; if (Math.abs(dx) >= loin || Math.abs(dy) >= loin) continue;
      const d = det.hypot(dx, dy); if (d >= loin) continue;
      if (q) { if (premier) croiser(q.bo, q.cvx, q.cvy, dx, dy, 0, 0, d < r); else heurter(q.bo, q.cvx, q.cvy, dx, dy, 0, 0); }
      if (d >= r) continue;
      // Pris de face : écarté sur le côté le plus proche de sa place (il s'efface plutôt que d'être poussé devant)
      let nx: number, ny: number;
      if (d > 1e-3) { nx = dx / d; ny = dy / d; } else { const hx = c.hx[i] - p.x, hy = c.hy[i] - p.y, e = det.hypot(hx, hy) || 1; nx = hx / e || 1; ny = hy / e; }
      c.ox[i] += nx * (r - d); c.oy[i] += ny * (r - d); c.act[i] = 1;
    }
  }
}
/** Rend un spectateur à la foule à la position (x, y) (il rejoint sa place de lui-même). */
export function rejoin(c: Crowd, i: number, x: number, y: number): void { c.out[i] = 0; c.ox[i] = x - c.hx[i]; c.oy[i] = y - c.hy[i]; c.act[i] = 1; }
