// T391 : ce qui est derrière la caméra ne part plus au GPU dans les grands maillages réunis. T390 a réuni les pièces immobiles de même
// matière : moins d'appels, mais un maillage qui fait le tour de la place part en entier dès qu'un de ses bouts est en vue (65 000 à
// 145 000 triangles hors de l'image dans les vues les plus lourdes). Ici ses triangles sont rangés deux fois dans une liste d'indices
// (d'ouest en est, puis du sud au nord), par blocs de BLOC triangles dont on garde la boîte ; à chaque image on dessine la plus courte
// des deux plages qui va du premier au dernier bloc en vue. Un seul appel, le même programme, les mêmes sommets : l'image est la même.
//  - les sommets ne bougent pas de place dans le tampon : qui réécrit un bloc (ecrireBloc, fusion.ts) continue comme avant, et prévient
//    `elargir`, qui agrandit les boîtes touchées ;
//  - la plage du maillage hors du dessin reste la sienne (engins.ts en choisit une selon le site proche) : elle est posée juste avant le
//    dessin et rendue juste après, l'ombre portée se dessine donc en entier ;
//  - l'ordre des triangles change : réservé aux matières opaques ou additives, où il ne se voit pas.
import * as THREE from 'three';

/** Triangles par bloc ; largeur d'une bande de tri (m) : dans une bande, les triangles se suivent le long de l'autre axe. */
export const BLOC = 96, BANDE = 8;
/** Coins de la liste d'indices par paquet, dont `elargir` garde le plus petit et le plus grand sommet : il saute les paquets étrangers au bloc réécrit. */
const PAQUET = 1023;
/** Coupé le temps du préchauffage (prechauffe.ts) : chaque maillage y est dessiné en entier, quelle que soit la caméra. */
export const FENETRE = { active: true };

interface Fenetre { src: ArrayLike<number> | null; n: number; nb: number; boites: Float32Array; debuts: Uint32Array; blocDe: Uint16Array; bas: Uint32Array; haut: Uint32Array }
const fenetres = new WeakMap<THREE.BufferGeometry, Fenetre>(), M = new THREE.Matrix4(), P = new Float64Array(24);

const plans = () => { const e = M.elements; for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) for (let q = 0; q < 4; q++) P[(k * 2 + s) * 4 + q] = e[q * 4 + 3] + (s ? -1 : 1) * e[q * 4 + k]; };
/** Le bloc `b` coupe-t-il le champ ? `P` : les six plans du champ dans le repère du maillage. */
function enVue(B: Float32Array, b: number): boolean {
  const o = b * 6;
  for (let q = 0; q < 24; q += 4) {
    const x = P[q], y = P[q + 1], z = P[q + 2];
    if (x * B[o + (x > 0 ? 3 : 0)] + y * B[o + (y > 0 ? 4 : 1)] + z * B[o + (z > 0 ? 5 : 2)] + P[q + 3] < 0) return false;
  }
  return true;
}
/** Range les triangles de `m` et pose sa fenêtre. `coupes` : sommets où une partie commence (les triangles restent dans la leur). */
export function fenetrer(m: THREE.Mesh, coupes: readonly number[] = []): void {
  const g = m.geometry, p = g.attributes.position.array, ix = g.index?.array, N = ix ? ix.length : p.length / 3, nt = N / 3, mat = m.material as THREE.Material;
  if (mat.transparent && mat.blending !== THREE.AdditiveBlending) throw new Error(`fenetrer : l'ordre des triangles compte dans « ${m.name} »`);
  const cx = new Float32Array(nt), cz = new Float32Array(nt), part = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) { const a = ix ? ix[t * 3] : t * 3, b = ix ? ix[t * 3 + 1] : t * 3 + 1, c = ix ? ix[t * 3 + 2] : t * 3 + 2;
    cx[t] = (p[a * 3] + p[b * 3] + p[c * 3]) / 3; cz[t] = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3; for (const k of coupes) if (t * 3 >= k) part[t]++; }
  const idx = new Uint32Array(N * 2), debuts: number[] = [], blocDe = new Uint16Array(nt * 2), cle = new Float64Array(nt);
  for (let o = 0; o < 2; o++) {
    const u = o ? cz : cx, v = o ? cx : cz; for (let t = 0; t < nt; t++) cle[t] = part[t] * 1e9 + Math.floor((u[t] + 2000) / BANDE) * 1e5 + v[t] + 2000;
    const ordre = Uint32Array.from({ length: nt }, (_, t) => t).sort((a, b) => cle[a] - cle[b] || a - b);
    let pris = BLOC, avant = -1;
    for (let k = 0; k < nt; k++) { const t = ordre[k]; if (pris === BLOC || part[t] !== avant) { debuts.push((o * nt + k) * 3); pris = 0; avant = part[t]; } pris++;
      blocDe[o * nt + t] = debuts.length - 1; for (let q = 0; q < 3; q++) idx[(o * nt + k) * 3 + q] = ix ? ix[t * 3 + q] : t * 3 + q; }
  }
  const nb = debuts.length, f: Fenetre = { src: ix ?? null, n: N, nb, boites: new Float32Array(nb * 6), debuts: Uint32Array.from([...debuts, N * 2]), blocDe, bas: new Uint32Array(Math.ceil(N / PAQUET)).fill(0xffffffff), haut: new Uint32Array(Math.ceil(N / PAQUET)) };
  if (ix) for (let k = 0; k < N; k++) { const q = Math.floor(k / PAQUET); if (ix[k] < f.bas[q]) f.bas[q] = ix[k]; if (ix[k] > f.haut[q]) f.haut[q] = ix[k]; }
  for (let b = 0; b < nb; b++) f.boites.fill(1e9, b * 6, b * 6 + 3).fill(-1e9, b * 6 + 3, b * 6 + 6);
  for (let t = 0; t < nt; t++) for (let q = 0; q < 3; q++) grandir(f, t, p, ix ? ix[t * 3 + q] : t * 3 + q);
  g.setIndex(new THREE.BufferAttribute(idx, 1)); if (g.drawRange.count === Infinity) g.setDrawRange(0, N);
  fenetres.set(g, f);
  // un maillage instancié en un seul exemplaire (pour partager un programme) : sa matrice d'instance compte
  const un = (m as THREE.InstancedMesh).isInstancedMesh ? new THREE.Matrix4().fromArray((m as THREE.InstancedMesh).instanceMatrix.array) : null;
  let d0 = 0, n0 = 0, posee = false;
  m.onBeforeRender = (_r, _s, cam) => {
    if (!FENETRE.active) return;
    M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m.matrixWorld); if (un) M.multiply(un); plans();
    d0 = g.drawRange.start; n0 = g.drawRange.count; posee = true; plageEnVue(f, d0, n0);
    // rien en vue : une plage au-delà de la liste, que Three.js écarte sans appel de dessin
    g.drawRange.start = PLAGE.n ? PLAGE.d : N * 2 + 3; g.drawRange.count = PLAGE.n;
  };
  m.onAfterRender = () => { if (posee) { g.drawRange.start = d0; g.drawRange.count = n0; posee = false; } };
}
const PLAGE = { d: 0, n: 0 };
/** La plus courte des deux plages, dans la partie [d, d + n) du maillage. */
function plageEnVue(f: Fenetre, d: number, n: number): void {
  const D = f.debuts, B = f.boites; PLAGE.n = Infinity;
  for (let o = 0, k = 0; o < 2; o++) {
    const de = o * f.n + d, fin = Math.min(de + n, (o + 1) * f.n);
    while (k < f.nb && D[k] < de) k++;
    let a = k, z = k; while (z < f.nb && D[z] < fin) z++; const suite = z;
    while (a < z && !enVue(B, a)) a++;
    while (z > a && !enVue(B, z - 1)) z--;
    const l = Math.min(D[z], fin) - D[a]; if (z <= a) { PLAGE.n = 0; return; } if (l < PLAGE.n) { PLAGE.d = D[a]; PLAGE.n = l; }
    k = suite;
  }
}
function grandir(f: Fenetre, t: number, p: ArrayLike<number>, v: number): void {
  for (let o = 0; o < 2; o++) { const b = f.blocDe[o * f.n / 3 + t] * 6;
    for (let c = 0; c < 3; c++) { const x = p[v * 3 + c]; if (x < f.boites[b + c]) f.boites[b + c] = x; if (x > f.boites[b + 3 + c]) f.boites[b + 3 + c] = x; } }
}
/** `n` sommets de `g` réécrits à partir de `de` : leurs blocs les couvrent encore. */
export function elargir(g: THREE.BufferGeometry, de: number, n: number): void {
  const f = fenetres.get(g); if (!f) return; const p = g.attributes.position.array;
  const S = f.src; if (S) { for (let q = 0; q < f.bas.length; q++) if (f.haut[q] >= de && f.bas[q] < de + n) for (let k = q * PAQUET, z = Math.min(k + PAQUET, S.length); k < z; k++) if (S[k] >= de && S[k] < de + n) grandir(f, Math.floor(k / 3), p, S[k]); }
  else for (let v = de; v < de + n; v++) grandir(f, Math.floor(v / 3), p, v);
}

interface Tri { im: THREE.InstancedMesh; src: Float32Array; vus: Uint8Array; n: number; total: number; change: boolean }
const tris: Tri[] = [], C = new THREE.Vector3(), G = new THREE.Matrix4();
/** Même tri pour un maillage instancié sans autre attribut que ses matrices (potelets, colonnes, fontaines) : les exemplaires hors de l'image
 *  ne partent pas. Qui le pose continue d'appeler `setMatrixAt` et de régler `count` : ses matrices sont gardées à part, et le tampon ne reçoit
 *  que celles en vue, réécrit seulement quand leur liste change. Pas pour ce qui porte une ombre (l'ombre d'un exemplaire hors champ peut entrer). */
export function trierInstances(im: THREE.InstancedMesh): void {
  if (im.castShadow || im.instanceColor || Object.values(im.geometry.attributes).some(a => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)) throw new Error(`trierInstances : « ${im.name} »`);
  const t: Tri = { im, src: new Float32Array(im.instanceMatrix.array), vus: new Uint8Array(im.instanceMatrix.count), n: im.count, total: 0, change: true }; tris.push(t);
  im.setMatrixAt = (i, m) => { m.toArray(t.src, i * 16); t.change = true; return im; };
  im.getMatrixAt = (i, m) => m.fromArray(t.src, i * 16);
  im.onBeforeRender = () => { t.total = im.count; if (FENETRE.active && t.n < t.total) im.count = t.n; };
  im.onAfterRender = () => { im.count = t.total; };
}
/** À appeler quand tout est dans la scène : avant chaque rendu, les exemplaires en vue sont mis en tête du tampon. */
export function suivreInstances(scene: THREE.Scene): void {
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = (r, s, cam, a, b, c) => { prev.call(scene, r, s, cam, a, b, c);
    for (let k = 0; k < tris.length; k++) { const t = tris[k], { im, src, vus } = t; if (!im.visible || !im.parent) continue;
      const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(im.matrixWorld); plans();
      let n = 0;
      for (let i = 0; i < vus.length; i++) { const v = i < im.count && (!FENETRE.active || sphereEnVue(src, i, g.boundingSphere!)) ? 1 : 0; if (v !== vus[i]) { vus[i] = v; t.change = true; } n += v; }
      t.n = n; if (!t.change) continue; t.change = false;
      const A = im.instanceMatrix.array; let o = 0; for (let i = 0; i < vus.length; i++) if (vus[i]) { for (let q = 0; q < 16; q++) A[o + q] = src[i * 16 + q]; o += 16; }
      im.instanceMatrix.needsUpdate = true;
    } };
}
/** La sphère de l'exemplaire `i` coupe-t-elle le champ ? Plans non normés : le rayon est compté à leur échelle. */
function sphereEnVue(src: Float32Array, i: number, s: THREE.Sphere): boolean {
  G.fromArray(src, i * 16); C.copy(s.center).applyMatrix4(G); const r = s.radius * G.getMaxScaleOnAxis() + 0.05;
  for (let q = 0; q < 24; q += 4) { const x = P[q], y = P[q + 1], z = P[q + 2]; if (x * C.x + y * C.y + z * C.z + P[q + 3] < -r * Math.sqrt(x * x + y * y + z * z)) return false; }
  return true;
}
