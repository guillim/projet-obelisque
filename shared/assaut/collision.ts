// L'Assaut des Invalides (T1431) : collisions des corps et des rayons contre les boîtes. Rien n'est alloué par pas.
// Le corps est un pavé droit de demi-côté RAYON, pieds en (x, y, z). Le sol est le plan z = 0.
import { BOITES, EMPRISE } from './carte';
import { cos, sin } from '../maths';
import type { Boite, Matiere, Vec3 } from './types';

export const RAYON = 0.35, HAUT_DEBOUT = 1.8, HAUT_ACCROUPI = 1.3;
/** Yeux sous le sommet du corps (m). */
export const SOUS_YEUX = 0.15;
export const MARCHE_MAX = 0.45;
export const V_COURSE = 5.2, V_LENTE = 2.6, V_ACCROUPI = 2.2;
export const GRAVITE = 15, V_SAUT = 4.45;
const EPS = 1e-4, CASE = 2;

export interface Monde {
  boites: readonly Boite[];
  nx: number; ny: number;
  // Indices des boîtes de la case c : liste[debut[c] … debut[c+1] − 1].
  debut: Int32Array; liste: Int32Array;
  vu: Int32Array; tampon: Int32Array; marque: number;
}

const colonne = (x: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((x - EMPRISE.x0) / CASE)));
const rangee = (y: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((y - EMPRISE.y0) / CASE)));

export function creerMonde(boites: readonly Boite[]): Monde {
  const nx = Math.ceil((EMPRISE.x1 - EMPRISE.x0) / CASE), ny = Math.ceil((EMPRISE.y1 - EMPRISE.y0) / CASE);
  const cases: number[][] = Array.from({ length: nx * ny }, () => []);
  boites.forEach((b, i) => {
    for (let r = rangee(b.y0, ny); r <= rangee(b.y1, ny); r++)
      for (let c = colonne(b.x0, nx); c <= colonne(b.x1, nx); c++) cases[r * nx + c].push(i);
  });
  const debut = new Int32Array(nx * ny + 1);
  cases.forEach((l, c) => { debut[c + 1] = debut[c] + l.length; });
  return { boites, nx, ny, debut, liste: Int32Array.from(cases.flat()), vu: new Int32Array(boites.length), tampon: new Int32Array(boites.length), marque: 0 };
}

let defaut: Monde | null = null;
/** Monde de la carte du jeu, construit une fois. */
export const mondeAssaut = (): Monde => defaut ??= creerMonde(BOITES);

// Boîtes dont l'emprise au sol touche le rectangle : écrites dans m.tampon, nombre rendu.
function proches(m: Monde, x0: number, y0: number, x1: number, y1: number): number {
  const marque = ++m.marque;
  let n = 0;
  const c0 = colonne(x0, m.nx), c1 = colonne(x1, m.nx), r1 = rangee(y1, m.ny);
  for (let r = rangee(y0, m.ny); r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const k = r * m.nx + c;
    for (let j = m.debut[k]; j < m.debut[k + 1]; j++) {
      const i = m.liste[j];
      if (m.vu[i] === marque) continue;
      m.vu[i] = marque;
      const b = m.boites[i];
      if (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0) m.tampon[n++] = i;
    }
  }
  return n;
}

/** Le corps posé ici mord-il une boîte ? (toucher n'est pas mordre) */
export function chevauche(m: Monde, x: number, y: number, z: number, h: number, rayon = RAYON): boolean {
  const n = proches(m, x - rayon + EPS, y - rayon + EPS, x + rayon - EPS, y + rayon - EPS);
  for (let k = 0; k < n; k++) {
    const b = m.boites[m.tampon[k]];
    if (b.z0 < z + h - EPS && b.z1 > z + EPS) return true;
  }
  return false;
}

/** Boîte la plus haute sous les pieds (dessus ≤ z), ou −1 pour le sol. */
export function support(m: Monde, x: number, y: number, z: number): number {
  const n = proches(m, x - RAYON + EPS, y - RAYON + EPS, x + RAYON - EPS, y + RAYON - EPS);
  let haut = 0, qui = -1;
  for (let k = 0; k < n; k++) {
    const i = m.tampon[k], t = m.boites[i].z1;
    if (t <= z + EPS && t > haut) { haut = t; qui = i; }
  }
  return qui;
}
const dessus = (m: Monde, i: number) => i < 0 ? 0 : m.boites[i].z1;
export const matiereSol = (m: Monde, x: number, y: number, z: number): Matiere => { const i = support(m, x, y, z); return i < 0 ? 'pierre' : m.boites[i].matiere; };

export interface Corps {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  hauteur: number; accroupi: boolean; auSol: boolean;
}
export const creerCorps = (x: number, y: number, z = 0): Corps => ({ x, y, z, vx: 0, vy: 0, vz: 0, hauteur: HAUT_DEBOUT, accroupi: false, auSol: true });

// Déplacement le long d'un axe : contre une face, on s'y colle ; une marche assez basse se monte.
function glisser(m: Monde, c: Corps, d: number, axeX: boolean) {
  if (d === 0) return;
  const x = axeX ? c.x + d : c.x, y = axeX ? c.y : c.y + d;
  const n = proches(m, x - RAYON + EPS, y - RAYON + EPS, x + RAYON - EPS, y + RAYON - EPS);
  let face = d > 0 ? Infinity : -Infinity, haut = -Infinity, heurt = false;
  for (let k = 0; k < n; k++) {
    const b = m.boites[m.tampon[k]];
    if (!(b.z0 < c.z + c.hauteur - EPS && b.z1 > c.z + EPS)) continue;
    heurt = true;
    haut = Math.max(haut, b.z1);
    face = d > 0 ? Math.min(face, axeX ? b.x0 : b.y0) : Math.max(face, axeX ? b.x1 : b.y1);
  }
  if (!heurt) { c.x = x; c.y = y; return; }
  if (c.auSol && haut - c.z <= MARCHE_MAX && !chevauche(m, x, y, haut, c.hauteur) && !chevauche(m, c.x, c.y, haut, c.hauteur)) {
    c.x = x; c.y = y; c.z = haut; return;
  }
  const colle = d > 0 ? face - RAYON : face + RAYON;
  const avant = axeX ? c.x : c.y;
  // Jamais en arrière, jamais au-delà de la demande.
  const v = d > 0 ? Math.max(avant, Math.min(avant + d, colle)) : Math.min(avant, Math.max(avant + d, colle));
  if (axeX) { c.x = v; c.vx = 0; } else { c.y = v; c.vy = 0; }
}

/** Avance le corps selon sa vitesse : gravité, glissement, marches, plafond. Rend la vitesse de chute à l'atterrissage (0 sinon). */
export function bouger(m: Monde, c: Corps, dt: number): number {
  const parts = Math.max(1, Math.ceil(Math.max(Math.abs(c.vx), Math.abs(c.vy), Math.abs(c.vz) + GRAVITE * dt) * dt / 0.15));
  const h = dt / parts;
  let choc = 0;
  for (let p = 0; p < parts; p++) {
    glisser(m, c, c.vx * h, true);
    glisser(m, c, c.vy * h, false);
    const auSol = c.auSol && c.vz <= 0;
    c.vz -= GRAVITE * h;
    let z = c.z + c.vz * h;
    if (c.vz > 0) {
      const n = proches(m, c.x - RAYON + EPS, c.y - RAYON + EPS, c.x + RAYON - EPS, c.y + RAYON - EPS);
      for (let k = 0; k < n; k++) {
        const b = m.boites[m.tampon[k]];
        if (b.z0 >= c.z + c.hauteur - EPS && z + c.hauteur > b.z0) { z = b.z0 - c.hauteur; c.vz = 0; }
      }
      c.auSol = false;
    } else {
      const s = dessus(m, support(m, c.x, c.y, c.z));
      // En descendant un escalier, les pieds suivent la marche d'en dessous.
      if (z <= s || (auSol && c.z - s <= MARCHE_MAX)) {
        if (!c.auSol) choc = Math.max(choc, -c.vz);
        z = s; c.vz = 0; c.auSol = true;
      } else c.auSol = false;
    }
    c.z = z;
  }
  return choc;
}

// S'accroupir en l'air remonte les pieds (la tête reste) : c'est ce qui donne 1,1 m au saut accroupi.
function posture(m: Monde, c: Corps, accroupi: boolean) {
  if (accroupi === c.accroupi) return;
  const ecart = HAUT_DEBOUT - HAUT_ACCROUPI;
  if (accroupi) {
    if (!c.auSol && !chevauche(m, c.x, c.y, c.z + ecart, HAUT_ACCROUPI)) c.z += ecart;
    c.hauteur = HAUT_ACCROUPI;
  } else {
    const z = c.auSol ? c.z : Math.max(dessus(m, support(m, c.x, c.y, c.z)), c.z - ecart);
    if (chevauche(m, c.x, c.y, z, HAUT_DEBOUT)) return;
    c.z = z; c.hauteur = HAUT_DEBOUT;
  }
  c.accroupi = accroupi;
}

/** Ce que la commande demande au corps (sous-ensemble de `Commande`). */
export interface Marche { avant: number; cote: number; yaw: number; saut: boolean; accroupi: boolean; marche: boolean }

/** Un pas de soldat : posture, vitesse voulue (× `allure`, selon l'arme), saut, puis `bouger`. Rend le choc à l'atterrissage (m/s). */
export function piloter(m: Monde, c: Corps, q: Marche, dt: number, allure = 1): number {
  posture(m, c, q.accroupi);
  const v = (c.accroupi ? V_ACCROUPI : q.marche ? V_LENTE : V_COURSE) * allure;
  const av = Math.max(-1, Math.min(1, q.avant)), co = Math.max(-1, Math.min(1, q.cote));
  const norme = Math.max(1, Math.sqrt(av * av + co * co)), cy = cos(q.yaw), sy = sin(q.yaw);
  const tx = (av * cy + co * sy) / norme * v, ty = (av * sy - co * cy) / norme * v;
  // Accélération bornée : vive au sol, faible en l'air.
  const a = (c.auSol ? 60 : 8) * dt, dx = tx - c.vx, dy = ty - c.vy, d = Math.sqrt(dx * dx + dy * dy);
  const k = d > a ? a / d : 1;
  c.vx += dx * k; c.vy += dy * k;
  if (q.saut && c.auSol) { c.vz = V_SAUT; c.auSol = false; }
  return bouger(m, c, dt);
}

export interface Impact {
  /** Distance le long du rayon (m). */
  distance: number;
  nx: number; ny: number; nz: number;
  /** Indice dans `boites`, −1 pour le sol. */
  boite: number;
}
export const creerImpact = (): Impact => ({ distance: 0, nx: 0, ny: 0, nz: 1, boite: -1 });
const interne = creerImpact();

// Entrée du rayon dans la boîte (méthode des tranches) ; Infinity si manquée. Le départ dans la boîte compte à 0.
let axe = 0;
function entree(b: Boite, ox: number, oy: number, oz: number, ix: number, iy: number, iz: number): number {
  let t0 = 0, t1 = Infinity, a = -1;
  let u = (b.x0 - ox) * ix, v = (b.x1 - ox) * ix;
  if (u > v) { const w = u; u = v; v = w; }
  if (u > t0) { t0 = u; a = 0; }
  if (v < t1) t1 = v;
  u = (b.y0 - oy) * iy; v = (b.y1 - oy) * iy;
  if (u > v) { const w = u; u = v; v = w; }
  if (u > t0) { t0 = u; a = 1; }
  if (v < t1) t1 = v;
  u = (b.z0 - oz) * iz; v = (b.z1 - oz) * iz;
  if (u > v) { const w = u; u = v; v = w; }
  if (u > t0) { t0 = u; a = 2; }
  if (v < t1) t1 = v;
  if (t0 > t1) return Infinity;
  axe = a;
  return t0;
}
const inverse = (d: number) => d === 0 ? 1e30 : 1 / d;

/**
 * Premier obstacle le long de `dir` (unitaire) à moins de `max` m. Rend sa distance, ou −1 ; `out` reçoit normale et boîte.
 * `fines` faux : les boîtes minces sont ignorées (la balle les traverse).
 */
export function rayon(m: Monde, o: Vec3, dir: Vec3, max: number, out: Impact = interne, fines = true): number {
  const ix = inverse(dir.x), iy = inverse(dir.y), iz = inverse(dir.z);
  let mieux = max, qui = -2, face = -1;
  if (dir.z < 0) { const t = -o.z * iz; if (t >= 0 && t < mieux) { mieux = t; qui = -1; face = 2; } }
  // Parcours des cases traversées, dans l'ordre.
  let c = colonne(o.x, m.nx), r = rangee(o.y, m.ny);
  const pc = dir.x > 0 ? 1 : -1, pr = dir.y > 0 ? 1 : -1;
  let tx = dir.x === 0 ? Infinity : (EMPRISE.x0 + (c + (dir.x > 0 ? 1 : 0)) * CASE - o.x) * ix;
  let ty = dir.y === 0 ? Infinity : (EMPRISE.y0 + (r + (dir.y > 0 ? 1 : 0)) * CASE - o.y) * iy;
  const dx = Math.abs(CASE * ix), dy = Math.abs(CASE * iy), marque = ++m.marque;
  for (;;) {
    const k = r * m.nx + c;
    for (let j = m.debut[k]; j < m.debut[k + 1]; j++) {
      const i = m.liste[j];
      if (m.vu[i] === marque) continue;
      m.vu[i] = marque;
      const b = m.boites[i];
      if (!fines && b.fine) continue;
      const t = entree(b, o.x, o.y, o.z, ix, iy, iz);
      if (t < mieux) { mieux = t; qui = i; face = axe; }
    }
    const sortie = tx < ty ? tx : ty;
    if (sortie >= mieux) break;
    if (tx < ty) { c += pc; tx += dx; if (c < 0 || c >= m.nx) break; }
    else { r += pr; ty += dy; if (r < 0 || r >= m.ny) break; }
  }
  if (qui === -2) return -1;
  out.distance = mieux; out.boite = qui;
  out.nx = face === 0 ? -pc : 0; out.ny = face === 1 ? -pr : 0; out.nz = face === 2 ? (dir.z > 0 ? -1 : 1) : 0;
  return mieux;
}

const vers: Vec3 = { x: 0, y: 0, z: 0 };
/** Rien entre les deux points (les boîtes minces cachent aussi). Les fumées sont à la charge de l'appelant. */
export function visible(m: Monde, a: Vec3, b: Vec3): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < EPS) return true;
  vers.x = dx / d; vers.y = dy / d; vers.z = dz / d;
  return rayon(m, a, vers, d - EPS) < 0;
}
