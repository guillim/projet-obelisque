// Feu d'artifice de la nuit de fête (Paul, 23 déc. ; calendrier et formes : shared/playa.ts). Chaque étincelle est un trait tourné vers la
// caméra, de sa place à celle d'un instant plus tôt ; tout est écrit dans le maillage des lumières qui bougent (decor/festival.ts) :
// aucun appel de dessin, aucune matière, aucune texture de plus.
import * as THREE from 'three';
import { ageFusee, ANNEAU, COEUR, FUSEES, FUSEES_MAX, MONTEE, PALMIER, PIVOINE, SAULE, VIE, type Fusee } from '@shared/playa';

const ETINC = 120, LUEUR = 10;                       // étincelles, et sommets de l'éclat (disque), par fusée
const PAR_FUSEE = ETINC * 4 + LUEUR;
export const ARTIFICE_N = FUSEES_MAX * PAR_FUSEE;
/** Triangles, à partir du sommet 0. */
export function artificeIdx(): number[] {
  const idx: number[] = [];
  for (let f = 0; f < FUSEES_MAX; f++) {
    const o = f * PAR_FUSEE; for (let k = 0; k < ETINC; k++) { const a = o + k * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const c = o + ETINC * 4; for (let k = 0; k < LUEUR - 1; k++) idx.push(c, c + 1 + k, c + 1 + (k + 1) % (LUEUR - 1));
  }
  return idx;
}

/** Vitesse de départ de l'étincelle `k`, à multiplier par le rayon de la fusée ; repère du rendu. */
const D = new Float32Array(VIE.length * ETINC * 3);
for (let k = 0; k < ETINC; k++) {
  const y = 1 - 2 * (k + 0.5) / ETINC, r = Math.sqrt(1 - y * y), a = k * 2.39996, met = (f: number, x: number, h: number, z: number, m = 1) => D.set([x * m, h * m, z * m], (f * ETINC + k) * 3);
  const alea = (Math.sin(k * 78.233) * 43758.5453) % 1;
  met(PIVOINE, Math.cos(a) * r, y, Math.sin(a) * r, k % 3 ? 1 + 0.06 * alea : 0.5);                       // sphère, et un cœur d'une autre couleur
  met(SAULE, Math.cos(a) * r, y * 0.8 + 0.25, Math.sin(a) * r, 0.75 + 0.2 * alea);                        // retombe en longs fils
  if (k < 80) met(ANNEAU, Math.cos(k / 80 * 6.2832), 0, Math.sin(k / 80 * 6.2832)); else met(ANNEAU, Math.cos(a) * r, y, Math.sin(a) * r, 0.35);   // un anneau penché autour d'un cœur
  const b = k % 12, q = Math.floor(k / 12) / 10, el = b % 2 ? 0.75 : 0.3; met(PALMIER, Math.cos(b * 0.5236) * Math.cos(el), Math.sin(el), Math.sin(b * 0.5236) * Math.cos(el), 0.62 + 0.42 * q);   // douze palmes épaisses
  const u = k / ETINC * 6.2832; met(COEUR, 16 * Math.sin(u) ** 3 / 17, (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 17, 0);   // de face depuis la place
}
/** Frottement (1/s), chute (m/s²), longueur du fil (s) et largeur (m), par forme. */
const FROT = [2.6, 1.7, 2.6, 1.9, 2.6], CHUTE = [5, 9, 4, 8, 2.5], FIL = [0.3, 0.6, 0.2, 0.42, 0.16], LARGE = [1.0, 0.7, 1.0, 1.4, 1.2];
const c1 = new THREE.Color(), c2 = new THREE.Color();
const places: (Fusee | null)[] = new Array(FUSEES_MAX).fill(null);

let pos: Float32Array, col: Float32Array, cam: THREE.Vector3, base = 0;   // la fusée en cours : gardés ici, pas dans des fermetures refaites à chaque image (B234)
/** Trait de l'étincelle k, de (ax…) à (bx…), tourné vers la caméra ; s'éteint vers la queue. */
function trait(k: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: THREE.Color, force: number, alpha: number): void {
  const dx = ax - bx, dy = ay - by, dz = az - bz, vx = cam.x - ax, vy = cam.y - ay, vz = cam.z - az;
  let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = w / 2 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); sx *= l; sy *= l; sz *= l;
  const p = (base + k * 4) * 3, q = (base + k * 4) * 4;
  pos[p] = bx - sx * 0.4; pos[p + 1] = by - sy * 0.4; pos[p + 2] = bz - sz * 0.4; pos[p + 3] = bx + sx * 0.4; pos[p + 4] = by + sy * 0.4; pos[p + 5] = bz + sz * 0.4;
  pos[p + 6] = ax - sx; pos[p + 7] = ay - sy; pos[p + 8] = az - sz; pos[p + 9] = ax + sx; pos[p + 10] = ay + sy; pos[p + 11] = az + sz;
  for (let e = 0; e < 4; e++) { col[q + e * 4] = c.r * force; col[q + e * 4 + 1] = c.g * force; col[q + e * 4 + 2] = c.b * force; col[q + e * 4 + 3] = e < 2 ? alpha * 0.18 : alpha; }
}
/** Hauteur de la comète, `s` secondes après son départ. */
const monte = (z: number, s: number) => z * (1 - (1 - Math.max(0, s) / MONTEE) ** 2);

/** Pose les fusées de l'instant t dans `pos` (3 par sommet) et `col` (4), à partir du sommet `o`. Renvoie l'éclat du ciel, 0 à 1. */
export function poserArtifice(p: Float32Array, c: Float32Array, o: number, t: number, oeil: THREE.Vector3): number {
  pos = p; col = c; cam = oeil;
  let n = 0, eclat = 0;
  for (let k = 0; k < FUSEES.length && n < FUSEES_MAX; k++) if (ageFusee(FUSEES[k], t) >= 0) places[n++] = FUSEES[k];
  for (let i = 0; i < FUSEES_MAX; i++) {
    base = o + i * PAR_FUSEE; const f = i < n ? places[i]! : null;
    if (!f) { col.fill(0, base * 4, (base + PAR_FUSEE) * 4); continue; }
    const a = ageFusee(f, t), cx = f.x, cz = -f.y, F = f.forme;
    if (a < MONTEE) {   // la comète qui monte, et sa traîne d'étincelles
      col.fill(0, base * 4, (base + PAR_FUSEE) * 4); c1.setHex(0xffd9a0);
      for (let k = 0; k < 6; k++) { const s = a - k * 0.045, w = Math.sin(k * 5 + a * 31) * 0.25 * k; trait(k, cx + w, monte(f.z, s), cz, cx + w * 1.4, monte(f.z, s - 0.09), cz, 0.75 - 0.08 * k, c1, 1.5, 0.85 * (1 - k / 6)); }
      continue;
    }
    const T = a - MONTEE, L = VIE[F], u = T / L, kf = FROT[F], tl = Math.max(0, T - FIL[F]);
    const e1 = (1 - Math.exp(-kf * T)), e0 = (1 - Math.exp(-kf * tl)), g = CHUTE[F];
    const y1 = g / kf * (T - e1 / kf), y0 = g / kf * (tl - e0 / kf);   // chute freinée par l'air
    c1.setHex(f.c1); c2.setHex(f.c2); const chaud = Math.max(0, 1 - T / 0.35), fin = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
    // l'anneau est penché ; le cœur fait face à la place
    const an = F === COEUR ? Math.atan2(cx - 12, cz) : f.g * 6.28, pe = F === ANNEAU ? 0.5 + f.g : 0, ca = Math.cos(an), sa = Math.sin(an), cp = Math.cos(pe), sp = Math.sin(pe);
    for (let k = 0; k < ETINC; k++) {
      const j = (F * ETINC + k) * 3, X = D[j], Y0 = D[j + 1], Z0 = D[j + 2], Y = Y0 * cp - Z0 * sp, Z = Y0 * sp + Z0 * cp, dx = (X * ca + Z * sa) * f.r, dy = Y * f.r, dz = (-X * sa + Z * ca) * f.r;
      const scint = u > 0.45 ? 0.55 + 0.45 * Math.sin(T * 38 + k * 2.4) : 1, coeur = F === PIVOINE ? k % 3 === 0 : F === ANNEAU && k >= 80, c = coeur ? c2 : c1;
      trait(k, cx + dx * e1, f.z + dy * e1 - y1, cz + dz * e1, cx + dx * e0, f.z + dy * e0 - y0, cz + dz * e0, LARGE[F] * (1 + chaud), c, 3.4 + 2.5 * chaud, fin * scint);
    }
    // éclat : disque face à la caméra, bref et large, puis une lueur
    const lum = Math.max(0, 1 - T / 0.3) + 0.42 * fin; eclat = Math.max(eclat, Math.max(0, 1 - T / 0.5));
    const vx = cam.x - cx, vy = cam.y - f.z, vz = cam.z - cz, h = Math.sqrt(vx * vx + vz * vz) || 1, d = Math.sqrt(h * h + vy * vy), rx = vz / h, rz = -vx / h, ux = -vx * vy / (h * d), uy = h / d, uz = -vz * vy / (h * d), R = f.r * (0.6 + 0.9 * e1);
    const b = base + ETINC * 4; pos[b * 3] = cx; pos[b * 3 + 1] = f.z; pos[b * 3 + 2] = cz; col[b * 4] = c1.r + 0.4 * chaud; col[b * 4 + 1] = c1.g + 0.4 * chaud; col[b * 4 + 2] = c1.b + 0.4 * chaud; col[b * 4 + 3] = 0.5 * lum;
    for (let k = 0; k < LUEUR - 1; k++) { const w = k / (LUEUR - 1) * 6.2832, x = Math.cos(w) * R, y = Math.sin(w) * R, q = b + 1 + k; pos[q * 3] = cx + rx * x + ux * y; pos[q * 3 + 1] = f.z + uy * y; pos[q * 3 + 2] = cz + rz * x + uz * y; col[q * 4 + 3] = 0; }
  }
  return eclat;
}
