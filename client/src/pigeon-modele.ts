// T1323 : ce qu'on a sous les yeux pendant le jeu du pigeon, modelé ici une fois, à l'entrée du jeu : le pigeon vu de près (corps et ailes
// repliées, tête et cou, queue, pattes), sa branche de platane, les parapluies, la fiente. Sommets colorés sur les matériaux communs du décor
// (`vcSmooth` en instances, `vcFlat`) : aucun programme ni texture de plus. Repère d'un pigeon : avant +x, haut +y, droite +z ; origine
// entre les pattes, sur le dessus de la branche. Les petits pigeons de la place sont ailleurs (pigeons-dessin.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Teinte = (u: number, a: number, c: THREE.Color) => void;
const A1 = new THREE.Color(), A2 = new THREE.Color();
const fondu = (c: THREE.Color, a: number, b: number, k: number): THREE.Color => c.copy(A1.setHex(a)).lerp(A2.setHex(b), Math.max(0, Math.min(1, k)));
const marche = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Surface paramétrée (nu × nv carreaux), lisse ; `tour` : le bord v = 1 rejoint v = 0. */
function nappe(nu: number, nv: number, pt: (u: number, v: number, p: THREE.Vector3) => void, teinte: Teinte, tour = false, envers = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], p = new THREE.Vector3(), c = new THREE.Color(), L = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pt(i / nu, j / nv, p); teinte(i / nu, j / nv, c); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * L + j, b = a + L; if (envers) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // la couture d'un tour : mêmes normales des deux côtés
  if (tour) { const n = g.getAttribute('normal'); for (let i = 0; i <= nu; i++) { const a = i * L, b = a + nv, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
/** Valeur entre les repères d'une table, lissée. */
function table(t: readonly (readonly number[])[], x: number, k: number): number {
  if (x >= t[0][0]) return t[0][k]; for (let i = 1; i < t.length; i++) if (x >= t[i][0]) { const a = t[i - 1], b = t[i], q = (x - a[0]) / (b[0] - a[0]), s = q * q * (3 - 2 * q), m = 0.5 * (q + s); return a[k] + (b[k] - a[k]) * m; }
  return t[t.length - 1][k];
}
const bille = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, teinte: number, n = 10): THREE.BufferGeometry => nappe(n, n, (u, v, p) => { const a = u * Math.PI, b = v * 2 * Math.PI; p.set(x + r * sx * Math.cos(a), y + r * sy * Math.sin(a) * Math.cos(b), z + r * sz * Math.sin(a) * Math.sin(b)); }, (_u, _v, c) => { c.setHex(teinte); }, true);
/** Tube le long de points, rayon par point. */
function tube(pts: readonly (readonly [number, number, number, number])[], n: number, teinte: Teinte, parTroncon = 3): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), N = (pts.length - 1) * parTroncon, f = c.computeFrenetFrames(N, false), q = new THREE.Vector3();
  return nappe(N, n, (u, v, p) => { const i = Math.round(u * N), t = i / N, k = t * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(k)), r = pts[a][3] + (pts[a + 1][3] - pts[a][3]) * (k - a), b = v * 2 * Math.PI;
    c.getPoint(t, q); p.copy(q).addScaledVector(f.normals[i], Math.cos(b) * r).addScaledVector(f.binormals[i], Math.sin(b) * r); }, teinte, true, true);
}

// ------------------------------------------------------------------ pigeon
/** x, axe y, demi-largeur, dessus, dessous. */
const CORPS = [[0.128, 0.176, 0.006, 0.006, 0.006], [0.115, 0.17, 0.031, 0.027, 0.034], [0.085, 0.153, 0.051, 0.043, 0.056], [0.04, 0.136, 0.066, 0.053, 0.068], [-0.01, 0.123, 0.068, 0.052, 0.066], [-0.06, 0.111, 0.058, 0.043, 0.052], [-0.11, 0.1, 0.04, 0.028, 0.034], [-0.15, 0.094, 0.021, 0.014, 0.017], [-0.165, 0.092, 0.004, 0.004, 0.004]] as const;
const GRIS = 0x8e9aab, CROUPE = 0xd3d8de, ARDOISE = 0x566172, BARRE = 0x22262f, REMIGE = 0x343a46;
function corps(): THREE.BufferGeometry {
  return nappe(20, 20, (u, v, p) => { const x = 0.128 - 0.293 * u, a = v * 2 * Math.PI, c = Math.cos(a); p.set(x, table(CORPS, x, 1) + c * table(CORPS, x, c > 0 ? 3 : 4), Math.sin(a) * table(CORPS, x, 2)); },
    (u, v, c) => { const haut = Math.cos(v * 2 * Math.PI), x = 0.128 - 0.293 * u; fondu(c, ARDOISE, GRIS, 0.5 + 0.7 * haut); if (x < -0.05) c.lerp(A2.setHex(CROUPE), marche(-0.05, -0.1, x) * marche(-0.1, 0.5, haut)); if (x > 0.07) c.lerp(A2.setHex(0x4d6a72), marche(0.07, 0.115, x)); }, true);
}
/** Une aile repliée, plaquée sur le flanc ; `c` : 1 à droite, -1 à gauche. Deux barres sombres, des plumes en écailles, des rémiges qui se croisent
 *  sur la queue. `v` va du dos (0) au bas du flanc (1) ; vue de dessus, c'est elle qu'on regarde. */
function aile(c: 1 | -1): THREE.BufferGeometry {
  const pt = (u: number, v: number, p: THREE.Vector3): void => {
    const x = 0.098 - 0.325 * u, fin = marche(0.5, 1, u), xc = Math.max(-0.1, x), haut = 0.2 + 0.1 * fin, bas = 1.95 - 0.8 * fin, a = haut + (bas - haut) * v, bord = Math.sin(Math.PI * Math.min(1, u * 6) / 2);
    const bombe = Math.sin(Math.PI * Math.min(1, v * 1.1)), w = Math.max(0.03, table(CORPS, xc, 2)) * (1.05 + 0.13 * bord * bombe), h = Math.max(0.024, table(CORPS, xc, Math.cos(a) > 0 ? 3 : 4)) * (0.97 + (0.1 + 0.1 * bord) * marche(0, 0.12, v)), ferme = 1 - 0.72 * marche(0.62, 1, u);
    // chaque rang de plumes recouvre le suivant : une petite marche au bord de l'écaille
    const k = u * 17 + 0.5 * (Math.floor(v * 8) % 2), e = 0.0022 * (k - Math.floor(k)) * (1 - marche(0.6, 0.72, u));
    p.set(x - 0.014 * bombe * (1 - u), table(CORPS, xc, 1) + 0.003 + Math.cos(a) * h + 0.01 * fin + e, c * (Math.sin(a) * w * ferme + 0.002));
  };
  return nappe(68, 24, pt, (u, v, k) => {
    // les barres suivent le bord des plumes : en biais, l'une sur la moitié basse, l'autre sur toute l'aile
    const biais = u + 0.05 * v, b1 = marche(0.44, 0.452, biais) * (1 - marche(0.5, 0.512, biais)), b2 = marche(0.6, 0.612, biais) * (1 - marche(0.69, 0.702, biais));
    const col = Math.floor(v * 8), q = u * 17 + 0.5 * (col % 2), rang = Math.floor(q), f = q - rang, t = Math.abs(v * 8 - col - 0.5) * 2, creux = marche(0.72, 1, f + 0.28 * t * t);
    fondu(k, 0xa9b4c4, 0x8f9cb0, u * 1.5); k.multiplyScalar((0.97 + 0.05 * Math.sin(col * 5.1 + rang * 2.3)) * (1 - 0.3 * creux)); k.lerp(A2.setHex(0xc6ced9), 0.35 * marche(0.4, 0.62, f) * (1 - creux));
    k.lerp(A2.setHex(BARRE), Math.max(b1 * marche(0.1, 0.16, v), b2));
    if (u > 0.7) { const r = marche(0.7, 0.75, u), l = Math.abs(Math.sin(v * 6 * Math.PI)); k.lerp(A2.setHex(REMIGE), r); k.multiplyScalar(1 + r * (0.75 * l ** 14 - 0.15)); }
  }, false, c < 0);
}
/** Queue en éventail serré, pivot à l'origine, vers -x : barre sombre et liseré clair au bout. */
function queue(): THREE.BufferGeometry {
  const plume = (dessous: boolean): THREE.BufferGeometry => nappe(12, 24, (u, v, p) => { const s = (v - 0.5) * 2, l = 0.145 - 0.012 * s * s, w = 0.019 + 0.033 * u, r = Math.cos(u * 1.57) * 0.004; p.set(0.02 - u * l, 0.004 + r - 0.01 * s * s * (0.4 + u) + 0.0014 * Math.cos(s * 6 * Math.PI) - (dessous ? 0.005 : 0), s * w); },
    (u, v, c) => { fondu(c, CROUPE, GRIS, marche(0.1, 0.4, u)); c.lerp(A2.setHex(BARRE), marche(0.66, 0.72, u) * (1 - marche(0.93, 0.97, u) * 0.6)); c.multiplyScalar((dessous ? 0.7 : 1) * (0.93 + 0.09 * Math.cos((v - 0.5) * 12 * Math.PI))); }, false, dessous);
  return mergeGeometries([plume(false), plume(true)])!;
}
/** Tête et cou, pivot au bas du cou : l'irisé vert puis violet, le bec, sa cire blanche, l'œil orange. */
function tete(): THREE.BufferGeometry {
  // axe du cou puis de la tête, rayon : u de 0 (dans le corps) à 1 (front)
  const AXE = [[0, -0.03, -0.03, 0.05], [0.14, -0.006, 0, 0.052], [0.3, 0.013, 0.027, 0.043], [0.46, 0.026, 0.053, 0.033], [0.6, 0.034, 0.074, 0.0285], [0.76, 0.042, 0.092, 0.0285], [0.9, 0.05, 0.106, 0.02], [1, 0.055, 0.115, 0.001]].map(r => [-r[0], ...r.slice(1)]);
  const cou = nappe(26, 20, (u, v, p) => { const a = v * 2 * Math.PI, r = table(AXE, -u, 3), incl = 0.75 * (1 - marche(0.4, 0.75, u)) + 0.35; p.set(table(AXE, -u, 1) + Math.cos(a) * r * Math.sin(-incl) * -1 * -1, table(AXE, -u, 2) + Math.cos(a) * r * Math.cos(incl), Math.sin(a) * r * 0.97); },
    (u, v, c) => { const a = v * 2 * Math.PI, flanc = Math.abs(Math.sin(a)), m = u + 0.05 * Math.sin(a * 9 + u * 40); fondu(c, 0x3c4756, 0x8a4a8c, marche(0.02, 0.2, m)); c.lerp(A2.setHex(0x2f9a78), marche(0.2, 0.34, m)); c.lerp(A2.setHex(0x4fb592), 0.5 * flanc * marche(0.2, 0.34, m)); c.lerp(A2.setHex(0x6d7a8e), marche(0.44, 0.58, m)); c.multiplyScalar(0.92 + 0.14 * Math.sin(a * 9 + u * 44) * (1 - marche(0.5, 0.62, u))); }, true, true);
  const t = [cou];
  // bec : mandibules sombres, cire blanche à la base
  t.push(tube([[0.064, 0.097, 0, 0.0085], [0.079, 0.093, 0, 0.0062], [0.092, 0.087, 0, 0.0035], [0.097, 0.081, 0, 0.0008]], 8, (_u, _v, c) => { c.setHex(0x30323a); }));
  for (const s of [-1, 1]) t.push(bille(0.0062, 0.071, 0.1015, s * 0.004, 1.25, 0.8, 0.9, 0xeeeae2, 6), bille(0.0078, 0.05, 0.101, s * 0.0232, 1, 1, 0.5, 0xe8742a, 8), bille(0.0044, 0.0515, 0.1012, s * 0.0268, 1, 1, 0.45, 0x0a0a0c, 6));
  return mergeGeometries(t)!;
}
/** Une patte orange : le tibia emplumé, le tarse, trois doigts serrés devant sur l'écorce et un derrière. */
function patte(): THREE.BufferGeometry {
  const rouge: Teinte = (u, _v, c) => { fondu(c, 0xd9532e, 0xb83e25, u); }, griffe: Teinte = (u, _v, c) => { fondu(c, 0xd9532e, 0x2b2320, marche(0.72, 0.86, u)); };
  const t = [tube([[-0.006, 0.092, 0, 0.017], [-0.002, 0.065, 0, 0.0115], [0.001, 0.05, 0, 0.0055]], 8, (_u, _v, c) => { c.setHex(ARDOISE); }), tube([[0.001, 0.055, 0, 0.0052], [-0.001, 0.03, 0, 0.0046], [0, 0.007, 0, 0.0056]], 7, rouge)];
  for (const a of [-0.42, 0, 0.42]) { const c = Math.cos(a), s = Math.sin(a); t.push(tube([[0, 0.008, 0, 0.0052], [0.02 * c, 0.0075, 0.02 * s, 0.0048], [0.038 * c, 0.001, 0.038 * s, 0.0042], [0.05 * c, -0.013, 0.05 * s, 0.0012]], 6, griffe)); }
  t.push(tube([[0, 0.008, 0, 0.005], [-0.016, 0.006, 0, 0.0044], [-0.031, -0.006, 0, 0.0012]], 6, griffe));
  return mergeGeometries(t)!;
}
export const COU = { x: 0.095, y: 0.158 }, CROUPION = { x: -0.128, y: 0.096 };
export const pigeonGeo = () => ({ corps: mergeGeometries([corps(), aile(1), aile(-1)])!, tete: tete(), queue: queue(), patte: patte() });

// ------------------------------------------------------------------ branche
/** Hauteur du dessus de la branche, par rapport à sa cote, à `s` m du tronc ; et sa grosseur. */
export const dessus = (s: number): number => 0.018 * Math.sin(s * 2.3 + 0.6) + 0.007 * Math.sin(s * 7.1);
const grosseur = (s: number): number => 0.155 - 0.032 * s + 0.05 * Math.exp(-s * 3.2) + 0.008 * Math.sin(s * 5.3) + 0.016 * Math.exp(-((s - 1.62) ** 2) * 60) + 0.014 * Math.exp(-((s - 2.9) ** 2) * 80);
const bruit = (x: number, y: number): number => { const f = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - w) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * w; };
function bruit3(x: number, y: number, z: number): number { const k = Math.floor(z), c = z - k, w = c * c * (3 - 2 * c); return bruit(x + k * 17.3, y + k * 5.9) * (1 - w) + bruit(x + (k + 1) * 17.3, y + (k + 1) * 5.9) * w; }
/** Écorce du platane : des plaques qui tombent et découvrent le bois clair ; par point, continue autour de la branche. Rend la hauteur de la plaque (0 à 1). */
function ecorce(s: number, a: number, c: THREE.Color): number {
  const x = s * 9, y = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25, tx = 1.3 * bruit3(x * 0.9 + 7, y * 1.1, z * 1.1 + 3), ty = 1.3 * bruit3(x * 0.9 + 31, y * 1.1 + 5, z * 1.1);
  const n = 0.68 * bruit3(0.8 * x + 0.6 * y + tx, 0.8 * y - 0.6 * x + ty, z + 0.4 * x) + 0.32 * bruit3(2.1 * x + y + 11 + ty, 2.1 * y + z - x, 2.1 * z + tx), m = 0.7 * bruit3(1.7 * x - y + ty, 1.7 * y + 0.7 * x + 19, 1.7 * z + tx) + 0.3 * bruit3(4 * x + z, 4 * y + 2, 4 * z), g = bruit3(x * 9, y * 9, z * 9), f = bruit3(x * 0.6, y + 40, z);
  const vieille = marche(0.5, 0.53, n), plaque = marche(0.6, 0.625, m) * (1 - vieille);
  fondu(c, 0xd6caa2, 0xb9b48b, marche(0.3, 0.65, f)); c.lerp(A2.setHex(0x8b8669), vieille); c.lerp(A2.setHex(0x77694e), plaque * 0.9); c.lerp(A2.setHex(0x9ba377), 0.6 * marche(0.36, 0.28, n));
  // l'ombre au bord d'une plaque, puis le grain
  const lisere = Math.max(1 - Math.abs(n - 0.508) / 0.016, (1 - Math.abs(m - 0.606) / 0.016) * (1 - vieille)); c.multiplyScalar((1 - 0.4 * Math.max(0, lisere)) * (0.85 + 0.26 * g));
  return Math.max(vieille, 0.7 * plaque) + 0.12 * g;
}
function bois(pts: readonly (readonly [number, number, number, number])[], n: number, long: number): THREE.BufferGeometry { return tube(pts, n, (u, v, c) => { ecorce(pts[0][2] * 5 + u * long, v * 2 * Math.PI, c); }, 7); }
/** Repère de la branche : le long de la branche +x (vers la façade), haut +y, +z devant le pigeon, -z vers la caméra ; origine au tronc, à la cote du dessus. */
export const BOUT = 3.55;
const RAMEAUX: readonly (readonly [number, number, number, number])[][] = [
  [[3.45, -0.05, 0, 0.042], [3.62, 0.1, -0.16, 0.03], [3.72, 0.3, -0.34, 0.02], [3.7, 0.52, -0.52, 0.008]],
  [[3.3, -0.06, 0, 0.035], [3.42, -0.04, 0.22, 0.022], [3.52, 0.02, 0.5, 0.007]],
  [[0.4, -0.36, 0, 0.045], [0.3, -0.22, -0.24, 0.03], [0.14, 0, -0.5, 0.018], [0.04, 0.16, -0.72, 0.007]],
  [[0.22, -0.66, 0, 0.032], [0.14, -0.7, -0.36, 0.02], [-0.05, -0.72, -0.7, 0.007]],
];
/** Le coude : la branche naît à la fourche du platane, 2,3 m plus bas, et se couche avant la course du pigeon. */
const COUDE = { x: 0.75, bas: -2.35, long: 2.35, rangs: 40 };
/** Axe de la branche à l'abscisse `s` le long du bois (négative dans le coude) : x, hauteur, et la direction du dessus (nx, ny). */
const AXE = { x: 0, y: 0, nx: 0, ny: 1 };
function axe(s: number): typeof AXE {
  if (s >= COUDE.x) { AXE.x = s; AXE.y = dessus(s) - grosseur(s); AXE.nx = 0; AXE.ny = 1; return AXE; }
  const t = Math.max(0, 1 + (s - COUDE.x) / COUDE.long), m = 1 - t, y1 = dessus(COUDE.x) - grosseur(COUDE.x), a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
  AXE.x = b * 0.05 + c * 0.3 + d * COUDE.x; AXE.y = a * COUDE.bas + b * -0.75 + (c + d) * y1;
  const tx = m * m * 0.05 + 2 * m * t * 0.25 + t * t * (COUDE.x - 0.3), ty = m * m * (-0.75 - COUDE.bas) + 2 * m * t * (y1 + 0.75), n = Math.hypot(tx, ty);
  AXE.nx = -ty / n; AXE.ny = tx / n; return AXE;
}
export function brancheGeo(): THREE.BufferGeometry {
  // les mailles sont serrées sur le dessus, que la caméra regarde, et lâches dans le coude
  const K = new THREE.Color(), tour = (v: number): number => 2 * Math.PI * v - 0.62 * Math.sin(2 * Math.PI * v), N = 190 + COUDE.rangs, u0 = COUDE.rangs / N;
  const S = (u: number): number => u < u0 ? COUDE.x - COUDE.long * (1 - u / u0) : COUDE.x + (BOUT - COUDE.x) * (u - u0) / (1 - u0);
  const t = [nappe(N, 28, (u, v, p) => { const s = S(u), a = tour(v), g = grosseur(Math.max(0.3, s)), r = Math.max(0.012, g) * (1 + 0.1 * (bruit(s * 9 + 40, Math.cos(a) * 2 + 5) - 0.5)) + 0.006 * ecorce(s + 4, a, K), q = axe(s); p.set(q.x + q.nx * Math.cos(a) * r, q.y + q.ny * Math.cos(a) * r, Math.sin(a) * r); },
    (u, v, c) => { ecorce(S(u) + 4, tour(v), c); }, true, true)];
  for (const r of RAMEAUX) t.push(bois(r, 9, 1.1));
  return mergeGeometries(t)!;
}
/** Feuille de platane : cinq lobes, nervures claires, un peu en gouttière ; dessus et dessous. Dans son plan, pétiole à l'origine, vers +x. */
function feuille(r: number, c0: number): number[][] {
  const bord: [number, number][] = [[0, 0], [0.02, 0.28], [0.3, 0.62], [0.34, 0.36], [0.72, 0.5], [0.66, 0.22], [1, 0], [0.66, -0.22], [0.72, -0.5], [0.34, -0.36], [0.3, -0.62], [0.02, -0.28]], out: number[][] = [], k = new THREE.Color();
  for (const s of [1, -1]) for (let i = 0; i < bord.length; i++) {
    const a = bord[i], b = bord[(i + 1) % bord.length], tri = s > 0 ? [[0.32, 0], b, a] : [[0.32, 0], a, b];
    for (const [x, y] of tri) { const coeur = x === 0.32 && y === 0; k.setHex(c0).multiplyScalar((coeur ? 1.28 : 0.94) * (s > 0 ? 1 : 0.8)); out.push([x * r, (-0.18 * y * y - 0.12 * x * x + (s > 0 ? 0.004 : 0)) * r, y * r, k.r, k.g, k.b]); }
  }
  return out;
}
/** Le feuillage autour de la branche : aux deux bouts et sur les rameaux seulement, rien au-dessus du trottoir visé. Le vent le fait bouger d'un bloc. */
export function feuillageGeo(r: () => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), VERTS = [0x5c7f35, 0x6f9440, 0x4b6c2e, 0x88a04a, 0xa39a45];
  const mettre = (x: number, y: number, z: number, cap: number, taille: number) => {
    m.compose(p.set(x, y, z), q.setFromEuler(e.set((r() - 0.5) * 0.9, cap, (r() - 0.7) * 0.8, 'YXZ')), un);
    for (const f of feuille(taille, VERTS[Math.floor(r() * VERTS.length)])) { v.set(f[0], f[1], f[2]).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(f[3], f[4], f[5]); }
  };
  for (const rm of RAMEAUX) { const c = new THREE.CatmullRomCurve3(rm.map(x => new THREE.Vector3(x[0], x[1], x[2]))); for (let k = 0; k < 11; k++) { c.getPoint(0.35 + 0.65 * k / 10, v); mettre(v.x, v.y + 0.01, v.z, r() * 6.28, 0.12 + 0.07 * r()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

// ------------------------------------------------------------------ fiente et parapluie
/** La goutte qui tombe, pointe en haut ; blanche, un peu grise. */
export const goutteGeo = (): THREE.BufferGeometry => nappe(7, 9, (u, v, p) => { const a = u * Math.PI, b = v * 2 * Math.PI, r = Math.sin(a) * (1 + 0.22 * Math.cos(a)); p.set(r * Math.cos(b), -Math.cos(a) * (Math.cos(a) < 0 ? 1.9 : 1), r * Math.sin(b)); }, (u, _v, c) => { fondu(c, 0xffffff, 0xd9dcd6, u); }, true);
/** La tache : un galet blanc au bord irrégulier, avec son grain gris ; rayon 1, posée à plat. */
export const tacheGeo = (): THREE.BufferGeometry => {
  const bord = (b: number) => 0.8 + 0.16 * Math.sin(3 * b + 1) + 0.13 * Math.sin(5 * b + 0.4) + 0.06 * Math.sin(9 * b), g = nappe(3, 15, (u, v, p) => { const b = v * 2 * Math.PI, r = u * bord(b); p.set(r * Math.cos(b), 0.3 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.04 * Math.sin(b * 4) * u * (1 - u), r * Math.sin(b)); }, (u, v, c) => { fondu(c, 0xffffff, 0xe3e5dd, u); if (u < 0.5 && Math.sin(v * 12.5 + 1) > 0.2) c.lerp(A2.setHex(0x8d9183), 0.5 * (1 - u)); }, true, true);
  return mergeGeometries([g, bille(0.16, 0.95, 0.03, 0.42, 1, 0.5, 1, 0xf4f5f0, 4), bille(0.11, -0.62, 0.03, -0.88, 1, 0.5, 1, 0xf4f5f0, 4), bille(0.09, -0.98, 0.03, 0.3, 1, 0.5, 1, 0xf4f5f0, 4)])!;
};
/** Parapluie ouvert : huit pans, baleines, manche ; pointe de la toile à l'origine, manche de `m` m vers le bas. T1331 : sa teinte est dans ses
 *  sommets ; une couleur par exemplaire sur `vcSmooth` serait un programme de plus (decor/foire.ts, arbres.ts). */
export function parapluieGeo(rayon: number, m: number, teinte = 0xffffff): THREE.BufferGeometry {
  const toile = (dessous: boolean) => nappe(4, 32, (u, v, p) => { const b = v * 2 * Math.PI, creux = Math.abs(Math.cos(b * 4)), r = rayon * u * (1 - 0.09 * creux * u); p.set(r * Math.cos(b), -0.2 * u * u - 0.022 * creux * u - (dessous ? 0.006 : 0), r * Math.sin(b)); }, (u, v, c) => { const pan = Math.floor(v * 8) % 2; c.setScalar((dessous ? 0.55 : 1) * (pan ? 0.86 : 1) * (1 - 0.1 * u)); }, true, !dessous);
  const acier: Teinte = (_u, _v, c) => { c.setHex(0x30333a); };
  const g = mergeGeometries([toile(false), toile(true), tube([[0, 0.05, 0, 0.006], [0, -0.3, 0, 0.008], [0, -m, 0, 0.009]], 6, acier), tube([[0, -m + 0.02, 0, 0.016], [0, -m - 0.08, 0, 0.016]], 6, acier)])!;
  const k = new THREE.Color(teinte), c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * k.r, c.getY(i) * k.g, c.getZ(i) * k.b);
  return g;
}
