// Modèle de voiture arcade 2D (type « bicyclette »), déterministe, sans dépendance.
import * as det from './maths';
import { AIRES_V, horsAire, versAire } from './zones';
const VERS = { x: 0, y: 0 };
import { spareHidden } from './proto';
import { fixesPres, boxU, boxV, KNOCK_SPEED, PROP_DRAG, propNearest, staticGap, staticZ, STATICS, turnX, turnY, WORLD, type Prop, type SolidShape, type StaticShape } from './world';
import { G } from './looping';
import { appui, DEMI_AUTO, estPente, etale, gradientPente, lacher, LOIN, pasRelief, POUSSEE, presPente, rebondir, volAuDessus, type Gradient, type Relief } from './pentes';

export interface CarConfig {
  maxSpeed: number;        // m/s
  accel: number;           // m/s²
  brake: number;           // m/s²
  reverseAccel: number;    // m/s²
  maxReverse: number;      // m/s
  drag: number;            // 1/s
  rolling: number;         // m/s²
  wheelbase: number;       // m
  steerMax: number;        // rad à l'arrêt
  steerFalloff: number;    // m/s : vitesse à laquelle le braquage est divisé par 2
  steerResponse: number;   // 1/s
  grip: number;            // 1/s, adhérence latérale
  gripHandbrake: number;   // 1/s, adhérence frein à main
  slideStart: number;      // m/s latéral à partir duquel l'adhérence chute
  slideGrip: number;       // 1/s, adhérence une fois en glisse
  handbrakeDrag: number;   // 1/s
  versant: number;         // m/s latéral, frein à main tenu, au-delà duquel elle se lève puis part en tonneau (drift.ts)
  restitution: number;     // rebond sur obstacle
}

export const DEFAULT_CAR: CarConfig = {
  maxSpeed: 34, accel: 11, brake: 26, reverseAccel: 7, maxReverse: 9,
  drag: 0.05, rolling: 1.6, wheelbase: 2.6,
  steerMax: 0.62, steerFalloff: 11, steerResponse: 9,
  grip: 9, gripHandbrake: 1.3, slideStart: 5.5, slideGrip: 3.2,
  handbrakeDrag: 0.55, versant: 11, restitution: 0.25,
};

// Monoplace : 200 km/h au lieu de 122, reprises et freins presque deux fois plus forts, plus d'adhérence (appui).
export const F1_CAR: CarConfig = {
  ...DEFAULT_CAR, maxSpeed: 56, accel: 20, brake: 40, drag: 0.04, wheelbase: 2.95,
  steerFalloff: 15, steerResponse: 12, grip: 13, slideStart: 8, slideGrip: 4.5, versant: 16,
};

// Moto de course : 223 km/h, les meilleures reprises, mais elle freine moins bien que la monoplace et tourne moins court lancée.
export const MOTO_CAR: CarConfig = {
  ...DEFAULT_CAR, maxSpeed: 62, accel: 23, brake: 30, drag: 0.035, wheelbase: 1.45,
  steerMax: 0.5, steerFalloff: 7.5, steerResponse: 10, grip: 12, slideStart: 9, slideGrip: 5, versant: 14,
};

export interface CarState {
  x: number; y: number; h: number;   // position, cap (rad, 0 = est, sens trigo)
  vx: number; vy: number;            // vitesse monde
  steer: number;                     // angle de braquage courant
  slip: number;                      // vitesse latérale (pour effets)
  vf: number;                        // vitesse longitudinale (pour HUD / son)
  hit: number;                       // intensité du dernier choc (0 si aucun ce pas)
  fin?: boolean;                     // moto : étroite, d'où des cercles de collision plus petits (rayonV, ecartV)
  ax?: number; ay?: number;          // position avant le dernier stepCar : chemin essayé contre le mobilier (carVsProps)
  z?: number;                        // hauteur (looping, pente, envol), tenue par le jeu : enHauteur
  vol?: boolean;                     // en l'air au-dessus d'une pente : seul cas où elle passe par-dessus des obstacles bas (T670)
}

export interface CarInput { steer: number; throttle: number; brake: number; handbrake: boolean }

/** Hauteur (m) au-delà de laquelle une voiture (dans le looping) passe au-dessus des personnes et des autres voitures. */
export const HAUT_AUTO = 1.2;
export const enHauteur = (k: { z?: number }): boolean => k.z !== undefined && k.z > HAUT_AUTO;
export function makeCar(x: number, y: number, h: number, fin = false): CarState {
  return { x, y, h, vx: 0, vy: 0, steer: 0, slip: 0, vf: 0, hit: 0, fin };
}

export const CAR_R = 1.0;      // rayon des deux cercles de collision
export const CAR_OFF = 1.25;   // décalage avant/arrière des cercles
/** Rayon et décalage des cercles de cette voiture-là (une moto est plus fine et plus courte). */
export const rayonV = (s: { fin?: boolean }) => (s.fin ? 0.42 : CAR_R), ecartV = (s: { fin?: boolean }) => (s.fin ? 0.72 : CAR_OFF);

export function stepCar(s: CarState, inp: CarInput, c: CarConfig, dt: number): void {
  if (spareHidden(s.y)) return;   // voiture de réserve cachée hors du monde : sans cela la limite du monde la ramène en (0, -171), derrière le pont
  const x0 = s.x, y0 = s.y, h0 = s.h;
  let cos = det.cos(s.h), sin = det.sin(s.h);
  let vf = s.vx * cos + s.vy * sin;
  let vl = -s.vx * sin + s.vy * cos;

  // Longitudinal
  if (inp.throttle > 0) {
    const k = Math.max(0, 1 - vf / c.maxSpeed);
    vf += c.accel * inp.throttle * (0.35 + 0.65 * k) * (vf < c.maxSpeed ? 1 : 0) * dt;
  }
  if (inp.brake > 0) {
    if (vf > 0.4) vf = Math.max(0, vf - c.brake * inp.brake * dt);
    else vf -= c.reverseAccel * inp.brake * Math.max(0, 1 + vf / c.maxReverse) * dt;
  }
  vf -= vf * c.drag * dt;
  if (inp.throttle === 0 && inp.brake === 0) {
    const d = Math.min(Math.abs(vf), c.rolling * dt);
    vf -= Math.sign(vf) * d;
  }
  if (inp.handbrake) vf -= vf * c.handbrakeDrag * dt;

  // Direction
  const speed = Math.abs(vf);
  const target = inp.steer * c.steerMax / (1 + speed / c.steerFalloff);
  s.steer += (target - s.steer) * Math.min(1, c.steerResponse * dt);
  const yaw = (vf / c.wheelbase) * det.tan(s.steer);

  // Recompose, tourne, redécompose : la rotation du cap crée la vitesse latérale.
  s.vx = vf * cos - vl * sin;
  s.vy = vf * sin + vl * cos;
  s.h += yaw * dt;
  cos = det.cos(s.h); sin = det.sin(s.h);
  vf = s.vx * cos + s.vy * sin;
  vl = -s.vx * sin + s.vy * cos;

  // Adhérence latérale
  let grip = c.grip;
  if (inp.handbrake) grip = c.gripHandbrake;
  else if (Math.abs(vl) > c.slideStart) grip = c.slideGrip;
  vl -= vl * Math.min(1, grip * dt);

  s.vx = vf * cos - vl * sin;
  s.vy = vf * sin + vl * cos;
  s.slip = vl;
  s.vf = vf;
  s.hit = 0;

  touche = false;
  s.ax = s.x; s.ay = s.y;
  const pas = det.hypot(s.vx, s.vy) * dt;
  avance(s, c, dt);
  if (touche) deloge(s, c, x0, y0, h0, pas);
}

// Un pas rapide (moto : 1 m) sauterait par-dessus un solide fin : quand le décor est à portée, il est découpé en tranches d'au plus
// PAS_M, chacune avec ses contacts (un frôlement de moins de 2 cm peut encore passer). Un choc franc arrête là le pas, au contact.
const PAS_M = 0.25, FRANC = 3;
const proches: number[] = [];
function avance(s: CarState, c: CarConfig, dt: number): void {
  const d = Math.sqrt(s.vx * s.vx + s.vy * s.vy) * dt;
  let n = 1;
  if (d > PAS_M) {
    const m = ecartV(s) + rayonV(s) + d + 0.5;
    proches.length = 0;
    for (let i = 0; i < STATICS.length; i++) {
      const sh = STATICS[i]; if (passe(s, sh)) continue;
      const e = m + (sh.kind === 'circle' ? sh.r : Math.max(sh.hw, sh.hh) * 1.5);
      if (Math.abs(s.x - sh.x) <= e && Math.abs(s.y - sh.y) <= e) proches.push(i);
    }
    if (proches.length) n = Math.ceil(d / PAS_M);
  }
  for (let k = 0; k < n && s.hit <= FRANC; k++) {
    s.x += s.vx * dt / n; s.y += s.vy * dt / n;
    collide(s, c, n > 1 ? proches : null);
  }
}

// Coincée entre deux objets dont les poussées se contredisent (une encoignure plus étroite que la voiture) : quelques passes de plus,
// et si elle reste enfoncée, la voiture revient à sa pose d'avant le pas, à l'arrêt. Elle n'entre donc jamais dans l'encoignure, et
// en repart par où elle est venue.
const COINCE = 0.04;       // m : enfoncement toléré après les poussées
let touche = false;
function deloge(s: CarState, c: CarConfig, x0: number, y0: number, h0: number, pas: number): void {
  let pen = enfonce(s, s.x, s.y, s.h);
  for (let k = 0; k < 3 && pen > COINCE; k++) { collide(s, c); pen = enfonce(s, s.x, s.y, s.h); }
  // des bassins faits de lattes emboîtées la jetaient d'un coup de l'autre côté, 27 m plus loin (B1125)
  const d = det.hypot(s.x - x0, s.y - y0), jetee = d > pas + RENTRE;
  if (pen <= COINCE && !jetee) return;
  const avant = enfonce(s, x0, y0, h0);
  if (avant > COINCE) {
    // déjà enfoncée : près d'une pyramide elle en sort peu à peu, ou d'un saut (prise) ; ailleurs, la poussée la dégage
    if (jetee && presPente(x0, y0, AUTOUR)) { const k = (pas + POUSSEE) / d; s.x = x0 + (s.x - x0) * k; s.y = y0 + (s.y - y0) * k; }
    return;
  }
  s.x = x0; s.y = y0; s.h = h0; s.vx = s.vy = s.vf = 0;
}
/** Plus grand enfoncement (m) des deux cercles de la voiture, posée en (x, y, h), dans le décor fixe ou hors de la place. */
function enfonce(s: CarState, x: number, y: number, h: number): number {
  const R = rayonV(s), O = ecartV(s), cos = det.cos(h), sin = det.sin(h);
  let m = 0;
  for (let k = 0; k < 3; k++) {
    const off = k === 0 ? O : k === 1 ? -O : 0, px = x + cos * off, py = y + sin * off;
    if (k < 2) m = Math.max(m, horsAire(px, py, R, AIRES_V));
    // seuls ceux de la case : à plus de 2,42 m, rien n'enfonce (rayon 1 m, 0,45 m de plus pour une borne)
    const pres = fixesPres(px, py), n = pres ? pres.length : STATICS.length;
    for (let i = 0; i < n; i++) m = Math.max(m, dansSolide(s, R, px, py, k, STATICS[pres ? pres[i] : i]));
  }
  return m;
}
/** Enfoncement (m) du cercle k (0 avant, 1 arrière, 2 milieu) centré en (px, py) dans un objet ; 0 s'il en est loin ou ne le touche pas. */
function dansSolide(s: CarState, R: number, px: number, py: number, k: number, sh: StaticShape): number {
  if (passe(s, sh) || k === 2 && !fin(sh)) return 0;
  const e = R + (sh.kind === 'circle' ? sh.r : Math.max(sh.hw, sh.hh) * 1.5);
  if (Math.abs(px - sh.x) > e || Math.abs(py - sh.y) > e) return 0;
  return R - staticGap(sh, px, py) + (sh.kind === 'circle' && sh.rv !== undefined ? sh.rv - sh.r : 0);
}
/** `enfonce(…) <= COINCE`, arrêté au premier objet qui dit non ; le rang de celui-ci est essayé d'abord la fois suivante : d'un point au voisin, c'est
 *  le plus souvent la même boîte de bassin qui refuse (B1111). */
let refus = 0;
function tient(s: CarState, x: number, y: number): boolean {
  const R = rayonV(s), O = ecartV(s), cos = det.cos(s.h), sin = det.sin(s.h);
  if (refus < STATICS.length) for (let k = 0; k < 3; k++) {
    const off = k === 0 ? O : k === 1 ? -O : 0;
    if (dansSolide(s, R, x + cos * off, y + sin * off, k, STATICS[refus]) > COINCE) return false;
  }
  for (let k = 0; k < 3; k++) {
    const off = k === 0 ? O : k === 1 ? -O : 0, px = x + cos * off, py = y + sin * off;
    const pres = fixesPres(px, py), n = pres ? pres.length : STATICS.length;
    for (let i = 0; i < n; i++) { const r = pres ? pres[i] : i; if (dansSolide(s, R, px, py, k, STATICS[r]) > COINCE) { refus = r; return false; } }
    if (k < 2 && horsAire(px, py, R, AIRES_V) > COINCE) return false;
  }
  return true;
}

/** Dernier choc de stepCar ou de carVsCircle contre un obstacle : point de contact et normale (de l'obstacle vers la voiture). À lire tout
 *  de suite après, si s.hit > 0 : une seule structure pour toutes les voitures, rien d'alloué. */
export const heurt = { x: 0, y: 0, nx: 1, ny: 0 };
function pushOut(s: CarState, c: CarConfig, nx: number, ny: number, pen: number, px: number, py: number): void {
  touche = true;
  s.x += nx * pen; s.y += ny * pen;
  const vn = s.vx * nx + s.vy * ny;
  if (vn < 0) {
    s.vx -= (1 + c.restitution) * vn * nx;
    s.vy -= (1 + c.restitution) * vn * ny;
    // Frottement tangentiel au contact
    s.vx *= 0.985; s.vy *= 0.985;
    if (-vn > s.hit) { s.hit = -vn; heurt.x = px + nx * (pen - rayonV(s)); heurt.y = py + ny * (pen - rayonV(s)); heurt.nx = nx; heurt.ny = ny; }
  }
}

function collideCircleShape(s: CarState, c: CarConfig, px: number, py: number, sh: StaticShape): void {
  const R = rayonV(s);
  if (sh.kind === 'circle') {
    const dx = px - sh.x, dy = py - sh.y;
    const rr = R + (sh.rv ?? sh.r);
    const d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 1e-9) {
      const d = Math.sqrt(d2);
      pushOut(s, c, dx / d, dy / d, rr - d, px, py);
    }
  } else {
    // dans le repère de la boîte (droite ou tournée), la normale ramenée ensuite au monde
    const u = boxU(sh, px, py), v = boxV(sh, px, py);
    const du = u - Math.max(-sh.hw, Math.min(u, sh.hw)), dv = v - Math.max(-sh.hh, Math.min(v, sh.hh));
    const d2 = du * du + dv * dv;
    if (d2 < R * R) {
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2), nu = du / d, nv = dv / d;
        pushOut(s, c, turnX(sh, nu, nv), turnY(sh, nu, nv), R - d, px, py);
      } else {
        // Centre à l'intérieur : sortir par l'axe le plus court.
        const ex = sh.hw - Math.abs(u), ey = sh.hh - Math.abs(v), su = Math.sign(u) || 1, sv = Math.sign(v) || 1;
        if (ex < ey) pushOut(s, c, turnX(sh, su, 0), turnY(sh, su, 0), ex + R, px, py);
        else pushOut(s, c, turnX(sh, 0, sv), turnY(sh, 0, sv), ey + R, px, py);
      }
    }
  }
}

/** Objet fin (poteau, bloc, muret, bout de balustrade) : de côté, il entrerait entre les cercles avant et arrière, et le traverserait
 *  une moto ; le milieu de la voiture l'arrête aussi. */
const fin = (sh: StaticShape) => (sh.kind === 'circle' ? sh.r : Math.min(sh.hw, sh.hh)) <= 0.35;

/** Ce que la voiture ne touche pas : les grilles des piétons, le pied d'une pente (elle y monte, T594), et en vol ce qui est plus bas qu'elle. */
const passe = (s: CarState, sh: StaticShape): boolean => sh.horsVoitures === true || estPente(sh.tag) || s.vol === true && volAuDessus(s.z, (sh as Partial<SolidShape>).z ?? staticZ(sh));

/** T594 : en vol, ni moteur ni volant : elle poursuit sur son élan, arrêtée par ce qui monte jusqu'à elle et par les bords du monde. */
export function planer(s: CarState, c: CarConfig, dt: number): void {
  const x0 = s.x, y0 = s.y, v = det.hypot(s.vx, s.vy);
  s.hit = 0; s.steer = 0; s.ax = s.x; s.ay = s.y; s.vol = true;
  avance(s, c, dt);
  // une poussée trop longue du décor (tombée au milieu d'un arbre) s'étale sur les pas suivants
  const k = etale(det.hypot(s.x - x0, s.y - y0), v, dt);
  s.x = x0 + (s.x - x0) * k; s.y = y0 + (s.y - y0) * k;
  s.vf = s.vx * det.cos(s.h) + s.vy * det.sin(s.h); s.slip = 0;
}
/** Part de la pesanteur qui freine sur une pente : assez douce pour monter les 50° d'une pyramide à la vitesse d'un pouce. */
const PENTE_AUTO = 0.7;
const gp: Gradient = { gx: 0, gy: 0 };
/** Après stepCar, les roues au sol : la pente retient à la montée, entraîne à la descente. */
export function freinePente(s: CarState, dt: number): void {
  gradientPente(s.x, s.y, gp);
  const k = G * PENTE_AUTO * dt / (1 + gp.gx * gp.gx + gp.gy * gp.gy);
  s.vx -= gp.gx * k; s.vy -= gp.gy * k;
}
/** T594 : après le pas d'une voiture parti de (x0, y0), sa hauteur sur une pente ou en l'air (`r`, recopiée dans s.z) ; `menee` : la
 *  pente la retient ; `gaz` : on accélère ou l'on freine. Vrai au pas où elle retombe. */
export function reliefAuto(s: CarState, r: Relief, x0: number, y0: number, menee: boolean, dt: number, gaz = false): boolean {
  const volait = r.air;
  pasRelief(r, s, x0, y0, true, dt);
  s.z = r.z; s.vol = r.air;
  const pose = volait && !r.air;
  const entre = (x: number, y: number, z: number): number => { s.vol = true; s.z = z; const e = enfonce(s, x, y, s.h); s.vol = false; s.z = r.z; return e; };
  // retombée dans un solide (un bassin) : elle rebondit jusqu'à la place libre
  if (pose) {
    s.vol = rebondir(r, s, enfonce(s, s.x, s.y, s.h) <= RENTRE, (x, y) => tient(s, x, y), entre);
  }
  if (!r.air && menee && gaz && s.hit > 0 && prise(s)) {
    r.tenu = (r.tenu ?? 0) + dt;
    if (r.delai === undefined && r.tenu > COLLE_S) r.delai = sortSeule(s) ? PATIENCE : COLLE_S;
    if (r.delai !== undefined && r.tenu > r.delai) {
      const de = r.rang ?? 0.5; r.rang = de + PART;
      s.vol = rebondir(r, s, false, (x, y) => repart(s, x, y), entre, de, de + PART - 0.5, ALLURE);
      if (r.air || r.rang > LOIN) lacher(r);
    }
  } else lacher(r);
  if (!r.air && menee && r.z > 0.3) freinePente(s, dt);
  return pose;
}
// B1125 : ni les gaz ni la marche arrière ne sortaient la voiture du verre, où la margelle du pied la tient et la pente l'y presse, ni d'un
// coin entre deux bassins. Tenue COLLE_S secondes, elle saute jusqu'à la place libre la plus proche d'où l'on peut rouler.
const COLLE_V = 3, COINCE_V = 0.6, COLLE_S = 0.6, ESSAI = 0.3;
// B1128 : si une autre commande suffirait, on lui laisse PATIENCE secondes ; la recherche avance de PART m par pas (2,4 ms d'un coup avant), le vol va à ALLURE m/s.
const PATIENCE = 2, PART = 2, ALLURE = 14;
/** Autour d'une pyramide (m) : ses bassins, où la voiture peut se coincer. */
export const AUTOUR = 30;
const surVerre = (s: CarState, x: number, y: number): boolean => appui(x, y, s.h, DEMI_AUTO) > 0;
const devant = (s: CarState, x: number, y: number, d: number): boolean => tient(s, x + det.cos(s.h) * d, y + det.sin(s.h) * d);
/** Tenue sur le verre par ce qu'elle touche, ou au sol près d'une pyramide, sans place devant ni derrière. */
function prise(s: CarState): boolean {
  const v = det.hypot(s.vx, s.vy);
  if (v >= COLLE_V) return false;
  if (surVerre(s, s.x, s.y)) return true;
  return v < COINCE_V && presPente(s.x, s.y, AUTOUR) && !devant(s, s.x, s.y, ESSAI) && !devant(s, s.x, s.y, -ESSAI);
}
/** Hors du verre, la voiture y tient et peut en repartir, en avant ou en arrière ; la moto, qui tourne court, aussi en braquant (saut médian de 20 à 11 m). */
const repart = (s: CarState, x: number, y: number): boolean => tient(s, x, y) && !surVerre(s, x, y)
  && (devant(s, x, y, 1.5) && devant(s, x, y, 3) || devant(s, x, y, -1.5) && devant(s, x, y, -3) || s.fin === true && sortSeule({ ...s, x, y }));
/** Une commande tenue (avant ou arrière, droit, braqué à moitié ou à fond) la mène-t-elle hors du verre, à SORTIE m au moins, par un chemin libre ?
 *  Le tracé seul, ni la pente ni l'élan : d'où un délai (PATIENCE) et pas un refus. */
const SORTIE = 3, ARC = 8, COURBE = 0.235, COURBE_MOTO = 0.325;
function sortSeule(s: CarState): boolean {
  for (let k = 0; k < 10; k++) {
    const a = k < 5 ? 0.5 : -0.5, v = (k % 5 - 2) / 2 * (s.fin ? COURBE_MOTO : COURBE) * a / 2;
    let x = s.x, y = s.y, h = s.h;
    for (let d = 0.5; d <= ARC; d += 0.5) {
      h += v; x += det.cos(h) * a; y += det.sin(h) * a; h += v;
      if (enfonce(s, x, y, h) > RENTRE) break;
      if (d >= SORTIE && appui(x, y, h, DEMI_AUTO) === 0) return true;
    }
  }
  return false;
}
/** Enfoncement (m) qu'une retombée résout par les poussées ordinaires, sans rebond. */
const RENTRE = 0.25;

/** liste : les seuls objets fixes à essayer ; null : ceux de la case du rond (B1145), redemandés après chaque poussée. Un objet hors de la case
 *  est à plus de 2,42 m, hors d'atteinte : même trajet, au bit près, qu'en les essayant tous dans l'ordre (`b1145-grille-voiture.test.ts`). */
function collide(s: CarState, c: CarConfig, liste: readonly number[] | null = null): void {
  const R = rayonV(s), O = ecartV(s), cos = det.cos(s.h), sin = det.sin(s.h);
  for (let k = 0; k < 3; k++) {
    const off = k === 0 ? O : k === 1 ? -O : 0;
    let l = liste ?? fixesPres(s.x + cos * off, s.y + sin * off), n = l ? l.length : STATICS.length;
    for (let i = 0; i < n; i++) {
      const r = l ? l[i] : i, sh = STATICS[r]; if (passe(s, sh) || k === 2 && !fin(sh)) continue;
      const x = s.x, y = s.y;
      collideCircleShape(s, c, x + cos * off, y + sin * off, sh);
      if (liste || s.x === x && s.y === y) continue;
      // poussée : la suite se prend dans la case d'arrivée, après le même rang
      l = fixesPres(s.x + cos * off, s.y + sin * off); n = l ? l.length : STATICS.length;
      if (!l) i = r;
      else { i = 0; while (i < n && l[i] <= r) i++; i--; }
    }
    if (k === 2) break;
    // Limites du monde
    const px = s.x + cos * off, py = s.y + sin * off;
    if (AIRES_V.length === 0) {
      const mx = WORLD.halfW - R, my = WORLD.halfH - R;
      if (px > mx) pushOut(s, c, -1, 0, px - mx, px, py);
      if (px < -mx) pushOut(s, c, 1, 0, -mx - px, px, py);
      if (py > my) pushOut(s, c, 0, -1, py - my, px, py);
      if (py < -my) pushOut(s, c, 0, 1, -my - py, px, py);
    } else if (versAire(px, py, R, VERS, AIRES_V)) {
      // T190 : aire de jeu = place et zones ouvertes ; le rond est repoussé vers son point le plus proche
      const dx = VERS.x - px, dy = VERS.y - py, d = det.hypot(dx, dy);
      if (d > 1e-9) pushOut(s, c, dx / d, dy / d, d, px, py);
    }
  }
}

export const CAR_CIRCLE_R = CAR_R, CAR_CIRCLE_OFF = CAR_OFF;
export const IDLE_INPUT: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: true };

// Choc entre deux voitures (masses égales) : séparation + échange d'élan le long de la normale.
export function collideCars(a: CarState, b: CarState, c: CarConfig): void {
  const dxc = b.x - a.x, dyc = b.y - a.y;
  if (dxc * dxc + dyc * dyc > 25) return;
  const Oa = ecartV(a), Ob = ecartV(b), rr = rayonV(a) + rayonV(b);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const oa = i ? -Oa : Oa, ob = j ? -Ob : Ob;
    const dx = b.x + det.cos(b.h) * ob - (a.x + det.cos(a.h) * oa);
    const dy = b.y + det.sin(b.h) * ob - (a.y + det.sin(a.h) * oa);
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 < 1e-9) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, pen = (rr - d) / 2;
    a.x -= nx * pen; a.y -= ny * pen; b.x += nx * pen; b.y += ny * pen;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn < 0) {
      const jn = -(1 + c.restitution) * vn / 2;
      a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
      a.hit = Math.max(a.hit, -vn); b.hit = Math.max(b.hit, -vn);
    }
  }
}

// Approche (m/s) de la voiture sur un meuble de rue, -1 sans contact. Barrière (segment) : contact avec son point le plus proche de
// chacun des trois cercles de la voiture.
function contact(s: CarState, c: CarConfig, q: Prop): number {
  if (q.l <= 0) return carVsCircle(s, c, q.x, q.y, q.r, false);
  let imp = -1; const O = ecartV(s);
  for (let k = 0; k < 3; k++) { const o = k === 0 ? O : k === 1 ? -O : 0; propNearest(q, s.x + det.cos(s.h) * o, s.y + det.sin(s.h) * o, pn); imp = Math.max(imp, carVsCircle(s, c, pn.x, pn.y, q.r, false)); }
  return imp;
}

// Mobilier renversable (potelets, bornes, feux) contre une voiture, quelle qu'elle soit : conduite, libre poussée par une autre,
// prise à la circulation. Au-delà de KNOCK_SPEED l'objet se couche (onKnock, avec la vitesse) et freine un peu la voiture ;
// en deçà il l'arrête comme un obstacle solide (rien ne traverse rien). Renvoie le plus fort choc arrêté (m/s), 0 sinon.
const pn = { x: 0, y: 0 };
export function carVsProps(s: CarState, c: CarConfig, props: readonly Prop[], onKnock: (i: number, speed: number) => void): number {
  let stopped = 0; const O = ecartV(s);
  // chemin du dernier stepCar (au-delà de 2 m : voiture replacée depuis, pas un chemin)
  const dx = s.x - (s.ax ?? s.x), dy = s.y - (s.ay ?? s.y), d = Math.sqrt(dx * dx + dy * dy), tranches = d > PAS_M && d < 2 ? Math.ceil(d / PAS_M) : 1;
  for (let i = 0; i < props.length; i++) {
    const q = props[i]; if (q.down || Math.abs(q.x - s.x) > 4 + q.l || Math.abs(q.y - s.y) > 4 + q.l) continue;
    // un objet fin ne se saute pas : essayé d'abord le long du chemin, puis à l'arrivée
    let imp = -1;
    const x = s.x, y = s.y;
    for (let t = 1; t <= tranches && imp < 0; t++) {
      s.x = x - dx * (1 - t / tranches); s.y = y - dy * (1 - t / tranches);
      imp = contact(s, c, q);
    }
    s.x = x; s.y = y;
    if (imp < 0) continue;
    const speed = det.hypot(s.vx, s.vy);
    if (speed > KNOCK_SPEED) { onKnock(i, speed); const k = PROP_DRAG[q.kind]; s.vx *= k; s.vy *= k; }
    else {
      if (q.l > 0) for (let k = 0; k < 3; k++) { const o = k === 0 ? O : k === 1 ? -O : 0; propNearest(q, s.x + det.cos(s.h) * o, s.y + det.sin(s.h) * o, pn); carVsCircle(s, c, pn.x, pn.y, q.r, true); }
      else carVsCircle(s, c, q.x, q.y, q.r, true);
      stopped = Math.max(stopped, imp);
    }
  }
  return stopped;
}

// Contact entre la voiture et un petit obstacle rond : renvoie la vitesse d'approche (m/s), ou -1 s'il n'y a pas contact.
// Avec resolve = true, la voiture est repoussée et sa vitesse vers l'obstacle annulée (obstacle solide).
export function carVsCircle(s: CarState, c: CarConfig, x: number, y: number, r: number, resolve: boolean): number {
  let impact = -1; const O = ecartV(s), R = rayonV(s);
  for (let k = 0; k < 3; k++) {
    const off = k === 0 ? O : k === 1 ? -O : 0;
    const dx = s.x + det.cos(s.h) * off - x, dy = s.y + det.sin(s.h) * off - y, rr = R + r, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr || d2 < 1e-9) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = -(s.vx * nx + s.vy * ny);
    if (vn > impact) impact = Math.max(0, vn);
    if (resolve) pushOut(s, c, nx, ny, rr - d, s.x + det.cos(s.h) * off, s.y + det.sin(s.h) * off);
  }
  return impact;
}
