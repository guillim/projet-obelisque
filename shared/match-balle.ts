// T1396 : le ballon du match (roulement, rebond, vol, effet, poteaux, filet, tribune), et l'état interne que les autres modules se partagent.
// Aucune allocation par pas : les ballons d'essai de ce fichier sont réutilisés et réécrits en entier à chaque calcul.
import { atan2, cos, exp, hypot, sin } from './maths';
import { BALLE_R, EV_MAX, EV_N, GESTE, N_CORPS, N_J, PAS, PSG, TERRAIN, TRAIT_MAX, campDe, EV } from './match-types';
import type { Balle, Ecran, Match } from './match-types';

/** Position prévue du ballon libre, tous les PREVU_PAS pas : x, y, z à la suite. */
export const PREVU_N = 48, PREVU_PAS = 4;
/** Nature du coup de pied armé. */
export const COUP = { aucun: 0, passe: 1, haute: 2, tir: 3, tete: 4, touche: 5 } as const;

/** Ce que le contrat ne montre pas. Tableaux indexés par joueur ; durées en secondes restantes, sauf mention. */
export interface Etat extends Match {
  niveau: number;
  pas: number;
  readonly alea: Uint32Array;
  /** 1 : le geste en cours a été lancé avant que le ballon n'arrive (le corps ne l'a pas encore touché) */
  readonly devance: Uint8Array;
  /** vitesse vraie, vitesse voulue, cap voulu (NaN : suivre la course, ou regarder le ballon à l'arrêt) */
  readonly vx: Float64Array; readonly vy: Float64Array; readonly dx: Float64Array; readonly dy: Float64Array; readonly cap: Float64Array;
  /** place visée, écart de démarquage, 1 si le joueur s'est posé à sa place */
  readonly tx: Float64Array; readonly ty: Float64Array; readonly ex: Float64Array; readonly ey: Float64Array; readonly pose: Uint8Array;
  readonly appel: Float64Array;
  readonly gene: Float64Array;
  readonly interdit: Float64Array;
  /** 1 : a déjà manqué ce ballon-là, ne retente pas avant le prochain coup */
  readonly rate: Uint8Array;
  /** temps avant d'atteindre le ballon libre */
  readonly eta: Float64Array;
  readonly prevu: Float64Array; prevuDans: number;
  /** par camp : celui qui va au ballon, celui qui couvre */
  readonly chasse: Int32Array; readonly couvre: Int32Array;
  /** place du ballon adoucie, pour que le bloc ne sursaute pas */
  blocX: number; blocY: number;
  possede: number;
  coup: number; coupJ: number; coupX: number; coupY: number; coupZ: number; coupV: number; coupEffet: number; coupVers: number; coupA: number;
  /** receveur attendu (les deux camps), dernier à avoir touché, tireur du ballon en vol, passeur, tir sur la cage déjà compté cadré */
  recoit: number; dernier: number; tireur: number; passeur: number; cadre: number; dansBut: number;
  mains: number;
  garde: number;
  /** secondes depuis le dernier coup de pied */
  vol: number;
  pense: number; conduite: number;
  readonly alerte: Float64Array;
  ordreT: number; ordreN: number; ordreForce: number; readonly ordreP: Float32Array;
  /** T1490 : ce que le joueur voyait en traçant l'ordre gardé (1 : présent), et l'ordre « va lui prendre le ballon », en secondes restantes */
  ordreVu: number; readonly ordreE: Ecran; charge: number;
  prise: number; depuisActif: number;
  prenante: number; pret: number; sortant: number; fete: number;
}

export function creerEtat(graine: number, niveau: number): Etat {
  const f32 = () => new Float32Array(N_CORPS), f64 = () => new Float64Array(N_CORPS);
  return {
    x: f32(), y: f32(), h: f32(), v: f32(), px: f32(), py: f32(), ph: f32(), geste: new Uint8Array(N_CORPS), gesteT: f32(), gesteD: f32(), gesteK: f32(),
    balle: { x: 0, y: 0, z: BALLE_R, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: BALLE_R, effet: 0, porteur: -1 },
    actif: 9, vise: -1, phase: 0, phaseT: 0, periode: 1, t: 0, minute: 0, score: [0, 0], remise: { x: 0, y: 0, camp: PSG },
    tirs: [0, 0], cadres: [0, 0], passes: [0, 0], reussies: [0, 0], possession: [0, 0],
    buts: new Int8Array(32), butsMin: new Uint8Array(32), butsCamp: new Uint8Array(32), nButs: 0, ev: new Float32Array(EV_MAX * EV_N), nEv: 0,
    niveau, pas: 0, alea: new Uint32Array([graine]), devance: new Uint8Array(N_CORPS), vx: f64(), vy: f64(), dx: f64(), dy: f64(), cap: f64().fill(NaN), tx: f64(), ty: f64(), ex: f64(), ey: f64(),
    pose: new Uint8Array(N_CORPS), appel: f64(), gene: f64(), interdit: f64(), rate: new Uint8Array(N_J), eta: f64(),
    prevu: new Float64Array(PREVU_N * 3), prevuDans: 0, chasse: new Int32Array([9, 20]), couvre: new Int32Array([-1, -1]),
    blocX: 0, blocY: 0, possede: PSG, coup: 0, coupJ: -1, coupX: 0, coupY: 0, coupZ: 0, coupV: 0, coupEffet: 0, coupVers: -1, coupA: 0,
    recoit: -1, dernier: -1, tireur: -1, passeur: -1, cadre: 0, dansBut: 0, mains: 0, garde: 0, vol: 9, pense: 0, conduite: 0, alerte: f64(),
    ordreT: 0, ordreN: 0, ordreForce: 0, ordreP: new Float32Array(2 * TRAIT_MAX), ordreVu: 0, ordreE: { p: new Float32Array(2 * TRAIT_MAX), h: new Float64Array(9) }, charge: 0, prise: 1, depuisActif: 0,
    prenante: -1, pret: 0, sortant: 0, fete: -1,
  };
}

/** Hasard du match : suite fixe tirée de la graine, 0 compris, 1 exclu. */
export function tirage(m: Etat): number {
  const a = m.alea; a[0] = (a[0] + 0x6D2B79F5) >>> 0;
  let t = a[0]; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Écart en cloche, d'écart-type voisin de 1, borné à ±3. */
export const cloche = (m: Etat) => (tirage(m) + tirage(m) + tirage(m) + tirage(m) - 2) * 1.5;
export const borne = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** Différence d'angles ramenée dans -PI..PI. */
export const ecartCap = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Sens d'attaque d'un camp : +1 pour le PSG, -1 pour Arsenal. */
export const sens = (camp: number) => (camp === PSG ? 1 : -1);

export function evenement(m: Etat, code: number, joueur: number, x: number, y: number): void {
  if (m.nEv >= EV_MAX) return;
  const k = m.nEv++ * EV_N; m.ev[k] = code; m.ev[k + 1] = joueur; m.ev[k + 2] = x; m.ev[k + 3] = y;
}
export function faire(m: Etat, i: number, geste: number, duree: number, k = 0): void {
  m.geste[i] = geste; m.gesteT[i] = 0; m.gesteD[i] = duree; m.gesteK[i] = k; m.devance[i] = 0;
}
/** Le corps est pris par un geste qui l'empêche de courir et de jouer. */
export const occupe = (m: Etat, i: number) => { const g = m.geste[i]; return g === GESTE.tacle || g === GESTE.auSol || g === GESTE.plongeon; };

// --- vol et roulement ---
const G = 9.81, TRAINEE = 0.0125, PORTANCE = 0.01, FREIN_EFFET = 0.35;
// Roulement : freinage SOL0 + SOL2 v², dont la vitesse de départ pour une arrivée donnée s'écrit avec exp (voir vitesseAuSol).
const SOL0 = 1.5, SOL2 = 0.013, VIRE_SOL = 0.006;
function enAir(b: Balle, dt: number): void {
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), f = TRAINEE * v, p = PORTANCE * b.effet, vx = b.vx, vy = b.vy;
  b.vx += (-f * vx - p * vy) * dt; b.vy += (-f * vy + p * vx) * dt; b.vz += (-f * b.vz - G) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.effet -= b.effet * FREIN_EFFET * dt;
}
function auSol(b: Balle, dt: number): void {
  const v = hypot(b.vx, b.vy), n = Math.max(0, v - (SOL0 + SOL2 * v * v) * dt);
  if (v > 0) { const p = VIRE_SOL * b.effet * dt, vx = b.vx, k = n / v; b.vx = (vx - p * b.vy) * k; b.vy = (b.vy + p * vx) * k; }
  b.vz = 0; b.z = BALLE_R; b.x += b.vx * dt; b.y += b.vy * dt; b.effet -= b.effet * 1.2 * dt;
}
/** Un pas de ballon sur la pelouse nue. Rend la vitesse du choc au sol, 0 sans rebond. */
export function avancer(b: Balle, dt: number): number {
  if (b.z <= BALLE_R && b.vz === 0) { auSol(b, dt); return 0; }
  enAir(b, dt);
  if (b.z >= BALLE_R) return 0;
  const choc = -b.vz; b.z = BALLE_R;
  if (choc < 0.9) { b.vz = 0; return 0; }
  b.vz = choc * 0.58; b.vx *= 0.84; b.vy *= 0.84; b.effet *= 0.7;
  return choc;
}
/** Vitesse de départ d'un ballon au sol qui doit encore aller à `va` après `d` mètres. */
export const vitesseAuSol = (d: number, va: number) => Math.sqrt((va * va + SOL0 / SOL2) * exp(2 * SOL2 * d) - SOL0 / SOL2);

const essai: Balle = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, effet: 0, porteur: -1 };
/** Lance le ballon pour qu'il passe par (tx, ty, tz) à la vitesse horizontale `vh`, effet compris : quelques tirs d'essai corrigés. */
export function lancer(b: Balle, tx: number, ty: number, tz: number, vh: number, effet: number, sol: boolean): void {
  const ox = b.x, oy = b.y, oz = b.z, d = Math.max(0.5, hypot(tx - ox, ty - oy)), ux = (tx - ox) / d, uy = (ty - oy) / d;
  let cap = atan2(uy, ux), t = d / vh, vz = sol ? 0 : (tz - oz) / t + G * t / 2;
  for (let k = 0; k < 6; k++) {
    const e = essai; e.x = ox; e.y = oy; e.z = sol ? BALLE_R : oz; e.vx = cos(cap) * vh; e.vy = sin(cap) * vh; e.vz = vz; e.effet = effet;
    let n = 0, s = 0;
    while (n < 300 && s < d) { if (sol) auSol(e, PAS); else enAir(e, PAS); n++; s = (e.x - ox) * ux + (e.y - oy) * uy; if (sol && hypot(e.vx, e.vy) < 0.5) break; }
    t = n * PAS;
    const cote = (e.y - oy) * ux - (e.x - ox) * uy;
    if (s < d) vh *= 1.12;
    cap -= atan2(cote, Math.max(1, s));
    if (!sol) vz = borne(vz + (tz - e.z) / t, -6, 24);
  }
  b.vx = cos(cap) * vh; b.vy = sin(cap) * vh; b.vz = vz; b.effet = effet; if (sol) b.z = BALLE_R;
}
/** Refait la prévision du ballon libre. */
export function prevoir(m: Etat): void {
  const e = essai, b = m.balle, q = m.prevu;
  e.x = b.x; e.y = b.y; e.z = b.z; e.vx = b.vx; e.vy = b.vy; e.vz = b.vz; e.effet = b.effet;
  for (let k = 0; k < PREVU_N; k++) {
    q[k * 3] = e.x; q[k * 3 + 1] = e.y; q[k * 3 + 2] = e.z;
    avancer(e, 2 * PAS); avancer(e, 2 * PAS);
  }
  m.prevuDans = 8;
}

// --- cages, tribune ---
const PY = TERRAIN.butDemi + TERRAIN.poteau, PZ = TERRAIN.butH + TERRAIN.poteau, CHOC = BALLE_R + TERRAIN.poteau;
/** Choc contre un tube : (nx, ny, nz) va du tube au ballon, d est la distance. */
function tube(m: Etat, nx: number, ny: number, nz: number, d: number): void {
  const b = m.balle; nx /= d; ny /= d; nz /= d;
  const vn = b.vx * nx + b.vy * ny + b.vz * nz, e = CHOC - d;
  b.x += nx * e; b.y += ny * e; b.z += nz * e;
  if (vn >= 0) return;
  b.vx -= 1.68 * vn * nx; b.vy -= 1.68 * vn * ny; b.vz -= 1.68 * vn * nz; b.effet *= 0.5;
  if (vn < -1) evenement(m, EV.poteau, m.dernier, b.x, b.y);
}
const mou = (v: number) => -0.12 * v;
function cages(m: Etat, x0: number, y0: number, z0: number): void {
  const b = m.balle, s = b.x < 0 ? -1 : 1, L = TERRAIN.demiL, x = s * b.x, p = TERRAIN.butProf;
  if (x < L - 1 || x > L + p + 1) return;
  if (!m.dansBut) {
    if (b.z < PZ) for (let c = -1; c <= 1; c += 2) { const dx = b.x - s * L, dy = b.y - c * PY, d = hypot(dx, dy); if (d < CHOC && d > 1e-6) tube(m, dx, dy, 0, d); }
    if (Math.abs(b.y) < PY) { const dx = b.x - s * L, dz = b.z - PZ, d = hypot(dx, dz); if (d < CHOC && d > 1e-6) tube(m, dx, 0, dz, d); }
    if (s * b.x >= L && s * x0 < L && Math.abs(b.y) < TERRAIN.butDemi && b.z < TERRAIN.butH) m.dansBut = s;
  }
  const r = BALLE_R;
  if (m.dansBut === s) {
    // dedans : les mailles retiennent le ballon
    let choc = 0;
    if (s * b.x > L + p - r) { choc = Math.abs(b.vx); b.x = s * (L + p - r); b.vx = mou(b.vx); b.vy *= 0.5; b.vz *= 0.6; }
    if (Math.abs(b.y) > TERRAIN.butDemi - r + 0.05 && s * b.x > L + 0.2) { choc = Math.max(choc, Math.abs(b.vy)); b.y = (b.y < 0 ? -1 : 1) * (TERRAIN.butDemi - r + 0.05); b.vy = mou(b.vy); b.vx *= 0.6; }
    if (b.z > TERRAIN.butH - r + 0.05 && s * b.x > L + 0.2) { choc = Math.max(choc, Math.abs(b.vz)); b.z = TERRAIN.butH - r + 0.05; b.vz = mou(b.vz); b.vx *= 0.6; }
    if (s * b.x < L + r && s * b.vx < 0) b.vx = mou(b.vx);
    if (choc > 1.5) evenement(m, EV.filet, m.dernier, b.x, b.y);
  } else if (s * b.x > L - r && s * b.x < L + p + r && Math.abs(b.y) < PY + r && b.z < PZ + r && s * x0 > L - r) {
    // dehors : petit filet, dessus ou arrière ; le ballon ressort par où il est venu
    const dy = Math.abs(y0) >= PY + r, dz = z0 >= PZ + r;
    if (dy) { b.y = (y0 < 0 ? -1 : 1) * (PY + r); b.vy *= -0.2; b.vx *= 0.6; } else if (dz) { b.z = PZ + r; b.vz *= -0.2; b.vx *= 0.7; }
    else if (s * x0 >= L + p + r) { b.x = s * (L + p + r); b.vx *= -0.2; }
    else return;
    evenement(m, EV.filet, m.dernier, b.x, b.y);
  }
}
/** Un pas du ballon libre, décor compris. */
export function volLibre(m: Etat): void {
  const b = m.balle, v = hypot(b.vx, b.vz) + Math.abs(b.vy), pres = Math.abs(b.x) > TERRAIN.demiL - 2;
  // près des cages, des pas assez courts pour ne jamais sauter un poteau (17 cm du centre du ballon au centre du tube)
  const n = pres ? Math.min(12, 1 + Math.floor(v * PAS / 0.07)) : 1;
  for (let k = 0; k < n; k++) {
    const x0 = b.x, y0 = b.y, z0 = b.z, choc = avancer(b, PAS / n);
    if (choc > 1.2) evenement(m, EV.rebond, -1, b.x, b.y);
    if (pres) cages(m, x0, y0, z0);
  }
  // la tribune monte derrière la pelouse : le ballon s'y amortit et redescend
  const lx = TERRAIN.demiL + TERRAIN.herbe + 1.2 * b.z, ly = TERRAIN.demil + TERRAIN.herbe + 1.2 * b.z;
  if (Math.abs(b.x) > lx) { b.x = b.x < 0 ? -lx : lx; b.vx *= -0.25; b.vy *= 0.5; }
  if (Math.abs(b.y) > ly) { b.y = b.y < 0 ? -ly : ly; b.vy *= -0.25; b.vx *= 0.5; }
}
/** Le ballon est posé ailleurs : changement de plan, pas un déplacement (l'image ne l'interpole pas). */
export function poserBalle(m: Etat, x: number, y: number): void {
  const b = m.balle; b.x = b.px = x; b.y = b.py = y; b.z = b.pz = BALLE_R; b.vx = b.vy = b.vz = b.effet = 0; b.porteur = -1;
  m.dansBut = 0; m.mains = 0; m.coup = 0; m.recoit = m.vise = m.tireur = m.passeur = -1; m.prevuDans = 0;
}
/** Distance du joueur le plus proche du segment (a, b) dans le camp donné, gardien compris : la ligne de passe est-elle libre ? */
export function ligneLibre(m: Etat, camp: number, ax: number, ay: number, bx: number, by: number): number {
  const ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy + 1e-9; let mieux = 99;
  for (let j = camp * 11; j < camp * 11 + 11; j++) {
    const k = borne(((m.x[j] - ax) * ux + (m.y[j] - ay) * uy) / l2, 0, 1), d = hypot(m.x[j] - ax - k * ux, m.y[j] - ay - k * uy);
    // loin sur la ligne, l'adversaire a le temps de venir : sa marge se réduit
    const marge = d - k * 1.2; if (k > 0.02 && marge < mieux) mieux = marge;
  }
  return mieux;
}
/** Distance de l'adversaire le plus proche de i. */
export function adversaire(m: Etat, i: number): number {
  const c = 11 - 11 * campDe(i); let d = 99;
  for (let j = c; j < c + 11; j++) { const e = hypot(m.x[j] - m.x[i], m.y[j] - m.y[i]); if (e < d) d = e; }
  return d;
}
