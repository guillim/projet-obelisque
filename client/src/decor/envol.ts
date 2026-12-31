// L'Envol (shared/envol.ts) : une danseuse-oiseau de 10 m en tôle sombre, percée de fentes par où sort la lumière, comme une lanterne.
// Un seul pied posé, une jambe lancée en arrière, les bras ouverts en ailes, une traîne de plumes jusqu'à terre, une tête d'oiseau au
// bec levé. Aucun visage, aucun détail anatomique. Dessin original.
// Deux géométries, versées dans les maillages fixes du festival (decor/festival.ts) : la tôle dans `festival-corps` (vcSmooth, facettes
// nettes, sommets non partagés), les fentes dans `festival-lumieres` (matière additive, couleur par sommet : jaune clair au départ de
// chaque fente, orange puis braise vers le bout des plumes). Rien de plus à dessiner, rien de calculé par image.
// Repère de la pièce : u vers l'avant, v vers la gauche, z vers le haut ; écrit en x = u, y = z, z = −v, comme les autres pièces.
import * as THREE from 'three';
import { envolPose, poserEnvol } from '@shared/envol';

// Qui se trouve dans l'emprise quand l'Envol apparaît en est d'abord sorti (jeu/envol.ts), comme pour le cube (decor/cube.ts)
let ecarter: (() => void) | null = null;
export function quandLEnvolArrive(f: () => void): void { ecarter = f; }
/** Pose ou retire les solides de l'Envol avec la nuit. */
export function poserEnvolNuit(n: boolean): void { if (n && !envolPose()) ecarter?.(); poserEnvol(n); }

type V = THREE.Vector3;
const V3 = (u: number, v: number, z: number): V => new THREE.Vector3(u, z, -v);

// Couleurs linéaires : les deux bruns de la tôle, la fente à sa racine, sa pointe près de la racine de la plume, puis vers son bout
const TOLE: [number, number, number][] = [[0.035, 0.019, 0.008], [0.066, 0.029, 0.009]];
const RACINE: [number, number, number] = [1, 0.7, 0.26], CHAUD: [number, number, number] = [1, 0.36, 0.05], BRAISE: [number, number, number] = [0.6, 0.13, 0.015];
/** Fentes posées au-dessus de la tôle (m). */
const DECOLLE = 0.015;

/** Triangles à couleur par sommet, tournés vers `dehors` (sens de la face vue). */
class Tas {
  pos: number[] = []; nor: number[] = []; col: number[] = [];
  constructor(readonly alpha: boolean) {}
  tri(a: V, b: V, c: V, dehors: V, ca: readonly number[], cb: readonly number[] = ca, cc: readonly number[] = ca): void {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.dot(dehors) < 0) { [b, c] = [c, b]; [cb, cc] = [cc, cb]; n.negate(); }
    n.normalize();
    for (const [p, k] of [[a, ca], [b, cb], [c, cc]] as [V, readonly number[]][]) {
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(k[0], k[1], k[2]); if (this.alpha) this.col.push(1);
    }
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, this.alpha ? 4 : 3)); return g;
  }
}
const melange = (a: readonly number[], b: readonly number[], k: number) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k);

// --- Le corps : tubes effilés à facettes (points, rayons), feuilles de lumière en quinconce sur chaque facette ---
interface Tube { pts: [number, number, number][]; r: number[]; cotes: number; feuilles: number; /** les points vont du bout vers le corps */ inverse?: boolean }
const JAMBE: Tube = { pts: [[0.5, 0, 0.05], [0.62, -0.05, 0.35], [0.8, -0.12, 1.75], [0.12, -0.2, 3.35]], r: [0.16, 0.13, 0.22, 0.36], cotes: 6, feuilles: 4, inverse: true };
const LANCEE: Tube = { pts: [[-0.1, 0.2, 3.4], [-1.15, 0.28, 3.0], [-2.35, 0.3, 3.25], [-2.8, 0.3, 3.3]], r: [0.34, 0.21, 0.11, 0.03], cotes: 6, feuilles: 4 };
const TRONC: Tube = { pts: [[-0.05, 0, 3.2], [0.12, 0, 3.75], [0.3, 0, 4.2], [0.6, 0, 4.95], [0.72, 0, 5.4], [0.8, 0, 5.62]], r: [0.36, 0.36, 0.27, 0.46, 0.3, 0.13], cotes: 8, feuilles: 3 };
const TETE: Tube = { pts: [[0.8, 0, 5.55], [0.86, 0, 5.8], [1.0, 0, 6.05], [1.3, 0, 6.3], [1.62, 0, 6.5]], r: [0.12, 0.23, 0.25, 0.1, 0.01], cotes: 6, feuilles: 2 };
const BRAS_PTS: [number, number, number][] = [[0.55, 0.4, 5.2], [0.25, 1.45, 6.15], [-0.15, 2.35, 7.35], [-0.35, 2.75, 8.1]];
const bras = (s: number): Tube => ({ pts: BRAS_PTS.map(([u, v, z]) => [u, s * v, z]), r: [0.24, 0.17, 0.13, 0.05], cotes: 6, feuilles: 4 });

function tube(T: Tube, tole: Tas, fentes: Tas): void {
  const P = T.pts.map(([u, v, z]) => V3(u, v, z)), n = P.length, anneaux: V[][] = [];
  // repère transporté le long du tube : pas de torsion entre deux anneaux
  let N = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const d = new THREE.Vector3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    if (i === 0) N = new THREE.Vector3(0, 1, 0).cross(d).lengthSq() > 1e-4 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize();
    else N.sub(d.clone().multiplyScalar(N.dot(d))).normalize();
    const B = new THREE.Vector3().crossVectors(d, N);
    anneaux.push(Array.from({ length: T.cotes }, (_, k) => { const a = (k + 0.5) / T.cotes * Math.PI * 2; return P[i].clone().addScaledVector(N, T.r[i] * Math.cos(a)).addScaledVector(B, T.r[i] * Math.sin(a)); }));
  }
  for (let i = 0; i + 1 < n; i++) {
    const axe = P[i].clone().add(P[i + 1]).multiplyScalar(0.5);
    for (let k = 0; k < T.cotes; k++) {
      const A = anneaux[i][k], Bq = anneaux[i][(k + 1) % T.cotes], C = anneaux[i + 1][(k + 1) % T.cotes], D = anneaux[i + 1][k];
      const dehors = A.clone().add(Bq).add(C).add(D).multiplyScalar(0.25).sub(axe), c = TOLE[k % 2];
      tole.tri(A, Bq, C, dehors, c); tole.tri(A, C, D, dehors, c);
      // feuilles : dans le sens du membre, en quinconce d'une facette à l'autre, partant du côté du corps ; la tôle reste visible entre elles
      const nf = new THREE.Vector3().subVectors(Bq, A).cross(new THREE.Vector3().subVectors(D, A)).normalize(); if (nf.dot(dehors) < 0) nf.negate();
      const en = (a: number, b: number) => { const p = A.clone().lerp(Bq, b), q = D.clone().lerp(C, b); return p.lerp(q, T.inverse ? 1 - a : a).addScaledVector(nf, DECOLLE); };
      for (let f = 0; f < T.feuilles; f++) {
        const pas = 1 / T.feuilles, a0 = pas * (f + 0.04 + (k % 2) * 0.22), a1 = a0 + 0.7 * pas;
        fentes.tri(en(a0, 0.075), en(a0, 0.925), en(a1, 0.5), dehors, RACINE, RACINE, CHAUD);
      }
    }
  }
}

// --- Une plume : lame pliée pointue aux deux bouts, huit triangles ; barbes de lumière en épi sur ses deux faces ---
interface Plume { racine: V; d: V; n: V; L: number; W: number; barbes: number }
const BORD = 0.32, ARETE = 0.34, RELIEF = 0.16;
function plume(p: Plume, tole: Tas, fentes: Tas): void {
  const d = p.d.clone().normalize(), n = p.n.clone().sub(d.clone().multiplyScalar(p.n.dot(d))).normalize(), w = new THREE.Vector3().crossVectors(n, d);
  // repère 2D de la lame : x le long, y en travers ; y = 0 la ligne de l'arête, levée en C
  const P2 = (x: number, y: number) => p.racine.clone().addScaledVector(d, x * p.L).addScaledVector(w, y * p.W / 2);
  const R = P2(0, 0), T = P2(1, 0);
  for (const face of [1, -1]) {
    const C = P2(ARETE, 0).addScaledVector(n, face * RELIEF * p.W), dehors = n.clone().multiplyScalar(face);
    for (const cote of [1, -1]) {
      const E = P2(BORD, cote), c = TOLE[cote > 0 ? 0 : 1];
      tole.tri(R, E, C, dehors, c); tole.tri(E, T, C, dehors, c);
      // un point de la demi-face (x le long, y en travers de 0 à 1), sur la tôle, décollé le long de la normale de sa facette
      const sur = (x: number, y: number): V => {
        const yb = x < BORD ? x / BORD : (1 - x) / (1 - BORD);   // demi-largeur de la lame à cette abscisse (en part)
        const s = Math.min(1, y / Math.max(yb, 1e-6));
        // facette (R, E, C) ou (E, T, C) : la ligne R-C-T est levée, le bord E-… reste au plan
        const lev = x < ARETE ? x / ARETE : (1 - x) / (1 - ARETE), q = P2(x, cote * y).addScaledVector(n, face * RELIEF * p.W * lev * (1 - s));
        const [a, b, e] = x < (BORD + ARETE) / 2 ? [R, E, C] : [E, T, C], nf = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(e, a)).normalize();
        if (nf.dot(dehors) < 0) nf.negate();
        return q.addScaledVector(nf, DECOLLE);
      };
      const demi = (x: number) => x < BORD ? x / BORD : (1 - x) / (1 - BORD);
      for (let j = 0; j < p.barbes; j++) {
        const t0 = 0.06 + 0.8 * j / p.barbes, t1 = t0 + 0.115, tp = Math.min(0.97, t0 + 0.16), y = 0.86 * demi(tp);
        // la chaleur part du corps : le pied de la barbe refroidit aussi le long de la plume (jaune clair à la racine, orange au bout)
        const pied = melange(RACINE, CHAUD, 0.75 * t0);
        fentes.tri(sur(t0, 0.02), sur(t1, 0.02), sur(tp, y), dehors, pied, pied, melange(CHAUD, BRAISE, tp));
      }
    }
  }
}

/** Point du bras de côté s (±1) à la part t (0 à l'épaule, 1 au bout), à parts égales entre ses trois tronçons. */
function surBras(s: number, t: number): V {
  const P = BRAS_PTS.map(([u, v, z]) => V3(u, s * v, z)), x = Math.min(2.999, Math.max(0, t * 3)), i = Math.floor(x);
  return P[i].clone().lerp(P[i + 1], x - i);
}
const rad = (deg: number) => deg * Math.PI / 180;

export const ENVOL_PLUMES = { grandes: 10, petites: 6, huppe: 5, traine: 7 };
/** La tôle et les fentes de l'Envol, dans le repère de la pièce (à poser comme les autres pièces). */
export function envol(): { corps: THREE.BufferGeometry; lum: THREE.BufferGeometry } {
  const tole = new Tas(false), fentes = new Tas(true);
  for (const T of [JAMBE, LANCEE, TRONC, TETE, bras(1), bras(-1)]) tube(T, tole, fentes);
  for (const s of [1, -1]) {
    // grandes plumes : celles du haut se recouvrent, les cinq dernières s'écartent (le ciel passe entre elles)
    for (let k = 0; k < ENVOL_PLUMES.grandes; k++) { const a = rad(62 - 11.5 * k);
      plume({ racine: surBras(s, 1 - k / 10.5), d: V3(-0.28, s * Math.cos(a), Math.sin(a)), n: V3(1, s * 0.35, 0.1), L: 2.2 - 0.1 * k, W: 0.56, barbes: 6 }, tole, fentes); }
    for (let k = 0; k < ENVOL_PLUMES.petites; k++) { const a = rad(50 - 14 * k);
      plume({ racine: surBras(s, 0.93 - 0.15 * k).add(V3(0.09, 0, 0)), d: V3(-0.12, s * Math.cos(a), Math.sin(a)), n: V3(1, s * 0.35, 0.1), L: 1.0 - 0.05 * k, W: 0.36, barbes: 4 }, tole, fentes); }
  }
  for (let k = -2; k <= 2; k++) plume({ racine: V3(0.82, 0.07 * k, 6.02), d: V3(-0.75, 0.22 * k, 0.75), n: V3(0.6, 0, 0.8), L: 0.95 - 0.1 * Math.abs(k), W: 0.16, barbes: 4 }, tole, fentes);
  for (let i = 0; i < ENVOL_PLUMES.traine; i++) {
    const q = -1 + 2 * i / (ENVOL_PLUMES.traine - 1), racine = V3(-0.25, 0.16 * q, 3.35), bout = V3(-3.5 + 0.5 * Math.abs(q), 1.35 * q, i % 2 ? 0.22 : 0.12);
    const d = bout.clone().sub(racine);
    plume({ racine, d, n: V3(-0.5, 0.5 * q, 1), L: d.length(), W: 0.62, barbes: 8 }, tole, fentes);
  }
  return { corps: tole.geo(), lum: fentes.geo() };
}
