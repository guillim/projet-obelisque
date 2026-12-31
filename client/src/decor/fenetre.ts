// T391 : ce qui est derrière la caméra ne part plus au GPU dans les grands maillages réunis. T390 a réuni les pièces immobiles de même
// matière : moins d'appels, mais un maillage qui fait le tour de la place part en entier dès qu'un de ses bouts est en vue (65 000 à
// 145 000 triangles hors de l'image dans les vues les plus lourdes). Ici ses triangles sont rangés dans la liste d'indices par orientation
// (six sens) puis par voisinage (coupée en deux par le plus grand côté, encore et encore), en blocs de BLOC triangles dont on garde la boîte et
// le cône des faces.
// T432 : à chaque image, seules partent les suites de blocs en vue et de face, au plus SUITES (les plus petits trous sont dessinés aussi), toutes en
// un appel (multiDrawElementsInstancedWEBGL, comme les gens de T431). T391 dessinait d'un seul tenant du premier au dernier bloc en vue :
// un bout proche à gauche et un bout lointain à droite emportaient tout ce qui est entre les deux. Même programme, mêmes sommets : l'image est la même.
//  - les sommets ne bougent pas de place dans le tampon : qui réécrit un bloc (ecrireBloc, fusion.ts) continue comme avant, et prévient
//    `elargir`, qui agrandit les boîtes touchées ;
//  - la plage du maillage hors du dessin reste la sienne (engins.ts en choisit une selon le site proche) : elle est posée juste avant le
//    dessin et rendue juste après ; la carte d'ombre fait de même avec la boîte de la lumière ;
//  - l'ordre des triangles change : réservé aux matières opaques ou additives, où il ne se voit pas.
import * as THREE from 'three';

/** Triangles par bloc ; suites de blocs au plus dans un appel ; trou (triangles) en deçà duquel deux suites n'en font qu'une. */
export const BLOC = 40, SUITES = 24, TROU = 32;
/** Coupé le temps du préchauffage (prechauffe.ts) : chaque maillage y est dessiné en entier, quelle que soit la caméra. */
export const FENETRE = { active: true };

/** Par bloc : sa boîte, l'axe moyen de ses faces, l'ouverture (sinus ; 2 : aucun cône) et la plus petite avancée d'un sommet le long de l'axe ; `sale` : à remesurer, ses sommets ont été réécrits. */
interface Fenetre { nb: number; boites: Float32Array; axes: Float32Array; debuts: Uint32Array; part: Uint16Array; sale: Uint8Array; sales: boolean; bas: number }
const fenetres = new WeakMap<THREE.BufferGeometry, Fenetre>(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), OEIL = new THREE.Vector3(), P = new Float64Array(24);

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
/** Toutes les faces du bloc tournent-elles le dos à `OEIL` ? Le GPU les jetterait une par une ; 2 mm de marge. */
function deDos(f: Fenetre, b: number): boolean {
  const A = f.axes, B = f.boites, o = b * 5, q = b * 6, s = A[o + 3]; if (s > 1) return false;
  const hx = (B[q + 3] - B[q]) / 2, hy = (B[q + 4] - B[q + 1]) / 2, hz = (B[q + 5] - B[q + 2]) / 2, x = B[q] + hx - OEIL.x, y = B[q + 1] + hy - OEIL.y, z = B[q + 2] + hz - OEIL.z, r = Math.sqrt(hx * hx + hy * hy + hz * hz), l = Math.sqrt(x * x + y * y + z * z);
  // faces (presque) parallèles : c'est l'avancée des sommets qui compte, pas la taille du bloc
  if (s < 0.02) return A[o + 4] > A[o] * OEIL.x + A[o + 1] * OEIL.y + A[o + 2] * OEIL.z + 0.002 + s * (l + r);
  return x * A[o] + y * A[o + 1] + z * A[o + 2] > s * l + r * (1 + s);
}
/** Mesure le bloc `b` ; un triangle réduit à un point (niveau lointain effacé, `VIDE`) ne compte pas. */
function mesurer(f: Fenetre, b: number, p: ArrayLike<number>, idx: ArrayLike<number>): void {
  const B = f.boites, A = f.axes, q = b * 6, o = b * 5, z = f.debuts[b + 1]; let ax = 0, ay = 0, az = 0;
  B.fill(1e9, q, q + 3).fill(-1e9, q + 3, q + 6);
  for (let passe = 0, mi = 1, av = 1e9; passe < 2; passe++) {
    for (let k = f.debuts[b]; k < z; k += 3) {
      const i = idx[k] * 3, j = idx[k + 1] * 3, l = idx[k + 2] * 3, ux = p[j] - p[i], uy = p[j + 1] - p[i + 1], uz = p[j + 2] - p[i + 2], vx = p[l] - p[i], vy = p[l + 1] - p[i + 1], vz = p[l + 2] - p[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.sqrt(nx * nx + ny * ny + nz * nz); if (n === 0) continue;
      if (passe) { mi = Math.min(mi, (nx * ax + ny * ay + nz * az) / n); for (const v of [i, j, l]) av = Math.min(av, p[v] * ax + p[v + 1] * ay + p[v + 2] * az); continue; }
      ax += nx / n; ay += ny / n; az += nz / n;
      for (const v of [i, j, l]) for (let c = 0; c < 3; c++) { const x = p[v + c]; if (x < B[q + c]) B[q + c] = x; if (x > B[q + 3 + c]) B[q + 3 + c] = x; }
    }
    if (!passe) { const n = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= n; ay /= n; az /= n; }
    // nuanceur qui déplace les sommets (`bas`) : leurs faces basculent, pas de cône
    else { A[o] = ax; A[o + 1] = ay; A[o + 2] = az; A[o + 3] = f.bas < Infinity || mi <= 0.05 ? 2 : Math.sqrt(Math.max(0, 1 - mi * mi)) + 1e-4; A[o + 4] = av; }
  }
  B[q + 1] = Math.min(B[q + 1], f.bas);
}

// --- Suites : ce qui part, en indices [début, fin[, dans l'ordre de la liste ---
const RUNS = 512, S0 = new Int32Array(RUNS), S1 = new Int32Array(RUNS), DUR = new Uint8Array(RUNS); let ns = 0, mur = false;
const envoi = { d: new Int32Array(SUITES), n: new Int32Array(SUITES), i: new Int32Array(SUITES).fill(1) };
/** Ajoute [a, z[ aux suites ; tout près de la précédente, il la prolonge, sauf par-dessus une partie qui ne se dessine pas (`mur`, noté dans `DUR`). */
function suite(a: number, z: number): void { const dur = mur; mur = false; if (ns && !dur && a - S1[ns - 1] <= TROU * 3) S1[ns - 1] = z; else if (ns < RUNS) { S0[ns] = a; DUR[ns] = +dur; S1[ns++] = z; } else S1[ns - 1] = z; }
/** Au plus SUITES suites : les plus petits trous sont bouchés. */
function serrer(): void {
  while (ns > SUITES) { let t = 0, m = Infinity; for (let k = 1; k < ns; k++) { const e = S0[k] - S1[k - 1]; if (!DUR[k] && e < m) { m = e; t = k; } } if (!t) return;
    S1[t - 1] = S1[t]; for (let k = t + 1; k < ns; k++) { S0[k - 1] = S0[k]; S1[k - 1] = S1[k]; DUR[k - 1] = DUR[k]; } ns--; }
}
interface MultiDessin { multiDrawElementsInstancedWEBGL(mode: number, nb: Int32Array, o0: number, type: number, debuts: Int32Array, o1: number, inst: Int32Array, o2: number, n: number): void }
/** Les suites que le maillage va dessiner (essais, mesures), lues entre `onBeforeRender` et `onAfterRender`. */
export const suitesDe = (m: THREE.Mesh): [number, number][] => { const g = m.geometry, r = g.drawRange; return enCours === m && ns > 1 ? Array.from({ length: ns }, (_, k) => [S0[k], S1[k] - S0[k]]) : r.count ? [[r.start, r.count]] : []; };
let enCours: THREE.Mesh | null = null;
/** `choisir` remplit les suites ; une seule part comme avant, plusieurs après que three a posé l'état (aucune instance : il ne dessine rien). */
function parSuites(m: THREE.Mesh, choisir: (cam: THREE.Camera, d: number, n: number, dos: boolean) => void): void {
  const g = m.geometry as THREE.InstancedBufferGeometry, im = m as THREE.InstancedMesh; let d0 = 0, n0 = 0, pose = false;
  // un maillage simple passe par le dessin instancié, un exemplaire : c'est ce qui permet de n'en demander aucun
  if (!im.isInstancedMesh) { Object.assign(g, { isInstancedBufferGeometry: true, instanceCount: 1 }); }
  const exemplaires = (n: number) => { if (im.isInstancedMesh) im.count = n; else g.instanceCount = n; };
  const avant = (cam: THREE.Camera, dos: boolean) => {
    if (!FENETRE.active) return;
    d0 = g.drawRange.start; n0 = g.drawRange.count; pose = true; enCours = m; ns = 0; mur = false; choisir(cam, d0, n0, dos); serrer();
    // rien en vue : une plage au-delà de la liste, que Three.js écarte sans appel de dessin
    if (ns < 2) { g.drawRange.start = ns ? S0[0] : g.index!.count + 3; g.drawRange.count = ns ? S1[0] - S0[0] : 0; } else exemplaires(0);
  };
  const apres = (renderer: THREE.WebGLRenderer) => {
    if (!pose) return; pose = false; enCours = null; g.drawRange.start = d0; g.drawRange.count = n0; if (ns < 2) return; exemplaires(1);
    const gl = renderer.getContext() as WebGL2RenderingContext, o = g.index!.array.BYTES_PER_ELEMENT, type = o === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, ext = renderer.extensions.has('WEBGL_multi_draw') ? renderer.extensions.get('WEBGL_multi_draw') as MultiDessin : null;
    let tri = 0; for (let k = 0; k < ns; k++) { envoi.d[k] = S0[k] * o; tri += envoi.n[k] = S1[k] - S0[k]; }
    if (ext) { ext.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, envoi.n, 0, type, envoi.d, 0, envoi.i, 0, ns); renderer.info.update(tri, gl.TRIANGLES, 1); }
    else for (let k = 0; k < ns; k++) { gl.drawElementsInstanced(gl.TRIANGLES, envoi.n[k], type, envoi.d[k], 1); renderer.info.update(envoi.n[k], gl.TRIANGLES, 1); }
  };
  m.onBeforeRender = (_r, _s, cam, _g, mat) => avant(cam, mat.side === THREE.FrontSide); m.onAfterRender = r => apres(r);
  // la carte d'ombre de même, avec la boîte de la lumière (elle dessine l'envers des faces : aucune n'est jetée)
  m.onBeforeShadow = (_r, _o, _c, lumiere) => avant(lumiere, false); m.onAfterShadow = r => apres(r);
}

/** Range les triangles de `m` et pose sa fenêtre. `coupes` : sommets où une partie commence (les triangles restent dans la leur) ; `bas` : hauteur
 *  jusqu'où le nuanceur peut descendre un sommet (balustrade qui monte du sol) ; `voit` : cette partie est-elle dessinée ? (au plus SUITES − 1 parties : on n'enjambe jamais une partie absente) */
export function fenetrer(m: THREE.Mesh, coupes: readonly number[] = [], bas = Infinity, voit?: (part: number) => boolean): void {
  const g = m.geometry, p = g.attributes.position.array, ix = g.index?.array, N = ix ? ix.length : p.length / 3, nt = N / 3, mat = m.material as THREE.Material;
  if (mat.transparent && mat.blending !== THREE.AdditiveBlending) throw new Error(`fenetrer : l'ordre des triangles compte dans « ${m.name} »`);
  const c = [0, 1, 2].map(() => new Float32Array(nt)), sens = new Uint8Array(nt), O = mat.side === THREE.FrontSide && bas === Infinity ? [0, 3, 1, 4, 2, 5] : [0, 0, 0, 0, 0, 0], ordre = Uint32Array.from({ length: nt }, (_, t) => t), v = (t: number, q: number) => ix ? ix[t * 3 + q] : t * 3 + q;
  for (let t = 0; t < nt; t++) { const i = v(t, 0) * 3, j = v(t, 1) * 3, l = v(t, 2) * 3; let best = 0;
    for (let q = 0; q < 3; q++) { c[q][t] = (p[i + q] + p[j + q] + p[l + q]) / 3; const a = (q + 1) % 3, b = (q + 2) % 3, n = (p[j + a] - p[i + a]) * (p[l + b] - p[i + b]) - (p[j + b] - p[i + b]) * (p[l + a] - p[i + a]); if (Math.abs(n) > best) { best = Math.abs(n); sens[t] = O[q * 2 + (n < 0 ? 1 : 0)]; } } }
  const debuts: number[] = [], part: number[] = [];
  const ranger = (a: number, z: number, k: number): void => {
    if (z - a <= BLOC) { debuts.push(a * 3); part.push(k); return; }
    let axe = 0, l = -1; for (let q = 0; q < 3; q++) { let lo = Infinity, hi = -Infinity; for (let i = a; i < z; i++) { const x = c[q][ordre[i]]; if (x < lo) lo = x; if (x > hi) hi = x; } if (hi - lo > l) { l = hi - lo; axe = q; } }
    const x = c[axe]; ordre.subarray(a, z).sort((i, j) => x[i] - x[j] || i - j);
    const mi = a + Math.ceil((z - a) / BLOC / 2) * BLOC; ranger(a, mi, k); ranger(mi, z, k);
  };
  const bords = [0, ...coupes.map(k => k / 3), nt];
  for (let k = 1; k < bords.length; k++) { const a = bords[k - 1], z = bords[k]; ordre.subarray(a, z).sort((i, j) => sens[i] - sens[j] || i - j);
    for (let d = a, e = a; d < z; d = e) { while (e < z && sens[ordre[e]] === sens[ordre[d]]) e++; ranger(d, e, k - 1); } }
  const nb = debuts.length, idx = new Uint32Array(N), f: Fenetre = { nb, boites: new Float32Array(nb * 6), axes: new Float32Array(nb * 5), debuts: Uint32Array.from([...debuts, N]), part: Uint16Array.from(part), sale: new Uint8Array(nb), sales: false, bas };
  for (let k = 0; k < nt; k++) for (let q = 0; q < 3; q++) idx[k * 3 + q] = v(ordre[k], q);
  for (let b = 0; b < nb; b++) mesurer(f, b, p, idx);
  g.setIndex(new THREE.BufferAttribute(idx, 1)); if (g.drawRange.count === Infinity) g.setDrawRange(0, N);
  fenetres.set(g, f);
  // un maillage instancié en un seul exemplaire (pour partager un programme) : sa matrice d'instance compte
  const un = (m as THREE.InstancedMesh).isInstancedMesh ? new THREE.Matrix4().fromArray((m as THREE.InstancedMesh).instanceMatrix.array) : null;
  parSuites(m, (cam, d, n, dos) => {
    if (f.sales) { f.sales = false; for (let b = 0; b < nb; b++) if (f.sale[b]) { f.sale[b] = 0; mesurer(f, b, g.attributes.position.array, idx); } }
    W.copy(m.matrixWorld); if (un) W.multiply(un); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(W); plans();
    dos &&= W.determinant() > 0; if (dos) OEIL.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(W.invert());
    const D = f.debuts, z = Math.min(N, d + n); for (let b = 0; b < nb; b++) { if (voit && !voit(f.part[b])) { mur = true; continue; }
      if (D[b] >= d && D[b] < z && enVue(f.boites, b) && !(dos && deDos(f, b))) suite(D[b], Math.min(D[b + 1], z)); } });
}
/** `n` sommets de `g` réécrits à partir de `de` : leurs blocs seront remesurés avant le prochain dessin. */
export function elargir(g: THREE.BufferGeometry, de: number, n: number): void {
  const f = fenetres.get(g); if (!f) return; const S = g.index!.array, z = de + n;
  for (let b = 0; b < f.nb; b++) if (!f.sale[b]) for (let k = f.debuts[b], e = f.debuts[b + 1]; k < e; k++) if (S[k] >= de && S[k] < z) { f.sale[b] = 1; f.sales = true; break; }
}

/** Pièce d'un maillage réécrit à chaque image : ses `n` indices, le rayon (m) qui la contient toujours autour d'un de ses sommets, ou d'un point
 *  fixe du maillage ; `alpha` : sommet dont l'opacité est nulle quand la pièce est éteinte (fusée au repos, éléphant qui ne crache pas). ; `face` : normale commune
 *  de ses triangles et leur plus petite avancée le long d'elle. */
export interface Mobile { n: number; rayon: number; sommet?: number; centre?: readonly [number, number, number]; alpha?: number; face?: readonly [number, number, number, number] }
/** Range par orientation les triangles d'un morceau immobile (additif) et en fait une pièce par sens : celles qu'on voit de dos ne partent pas. */
export function parFaces(g: THREE.BufferGeometry): Mobile[] {
  g.computeBoundingSphere(); const q = g.boundingSphere!, p = g.attributes.position as THREE.BufferAttribute, ix = g.index!.array, sens = new Map<string, { n: THREE.Vector3; l: number[]; av: number }>(), T = new THREE.Triangle(), n = new THREE.Vector3();
  for (let k = 0; k < ix.length; k += 3) { T.setFromAttributeAndIndices(p, ix[k], ix[k + 1], ix[k + 2]); T.getNormal(n); const cle = n.toArray().map(v => Math.round(v * 1000)).join(); let e = sens.get(cle); if (!e) sens.set(cle, e = { n: n.clone(), l: [], av: Infinity });
    for (const v of [T.a, T.b, T.c]) e.av = Math.min(e.av, v.dot(e.n)); e.l.push(ix[k], ix[k + 1], ix[k + 2]); }
  const l = [...sens.values()].sort((a, b) => a.n.x - b.n.x || a.n.y - b.n.y || a.n.z - b.n.z); g.setIndex(l.flatMap(e => e.l));
  return l.map(e => ({ n: e.l.length, rayon: q.radius, centre: [q.center.x, q.center.y, q.center.z] as const, face: [e.n.x, e.n.y, e.n.z, e.av - 0.01] as const }));
}
/** La même chose pour un maillage réécrit en entier à chaque image : ses pièces (dans l'ordre de la liste d'indices, qu'elles couvrent) hors de l'image ou éteintes ne partent pas. */
export function fenetrerMobiles(m: THREE.Mesh, pieces: readonly Mobile[]): void {
  const g = m.geometry, p = g.attributes.position.array, col = g.attributes.color, total = pieces.reduce((s, q) => s + q.n, 0);
  if (total !== g.index!.count) throw new Error(`fenetrerMobiles : ${total} indices sur ${g.index!.count} dans « ${m.name} »`);
  parSuites(m, (cam, _d, _n, dos) => { M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m.matrixWorld); plans(); OEIL.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(W.copy(m.matrixWorld).invert());
    for (let k = 0, o = 0; k < pieces.length; o += pieces[k++].n) { const q = pieces[k], v = (q.sommet ?? 0) * 3, c = q.centre; if (q.alpha !== undefined && col.array[q.alpha * 4 + 3] === 0) continue;
      if (q.face && dos && q.face[0] * OEIL.x + q.face[1] * OEIL.y + q.face[2] * OEIL.z < q.face[3]) continue;
      if (c ? dansChamp(c[0], c[1], c[2], q.rayon) : dansChamp(p[v], p[v + 1], p[v + 2], q.rayon)) suite(o, o + q.n); } });
}
/** La sphère coupe-t-elle le champ ? Plans non normés : le rayon est compté à leur échelle. */
function dansChamp(X: number, Y: number, Z: number, r: number): boolean {
  for (let q = 0; q < 24; q += 4) { const x = P[q], y = P[q + 1], z = P[q + 2]; if (x * X + y * Y + z * Z + P[q + 3] < -r * Math.sqrt(x * x + y * y + z * z)) return false; }
  return true;
}

/** Pour qui ne passe la boule que de justesse : la boîte de l'exemplaire, orientée par sa matrice (un réverbère de 9,4 m tient dans une boule de
 *  4,8 m de rayon, mais n'a qu'un mètre de large : à 17 m, il partait encore à 7° hors de l'image). */
function boiteEnVue(e: Float32Array, o: number, b: THREE.Box3): boolean {
  const { min: a, max: c } = b, hx = (c.x - a.x) / 2, hy = (c.y - a.y) / 2, hz = (c.z - a.z) / 2, cx = (a.x + c.x) / 2, cy = (a.y + c.y) / 2, cz = (a.z + c.z) / 2;
  for (let q = 0; q < 24; q += 4) { const x = P[q], y = P[q + 1], z = P[q + 2];
    const ux = x * e[o] + y * e[o + 1] + z * e[o + 2], uy = x * e[o + 4] + y * e[o + 5] + z * e[o + 6], uz = x * e[o + 8] + y * e[o + 9] + z * e[o + 10];
    const m = ux * cx + uy * cy + uz * cz + x * e[o + 12] + y * e[o + 13] + z * e[o + 14] + P[q + 3];
    if (m < -(Math.abs(ux) * hx + Math.abs(uy) * hy + Math.abs(uz) * hz + 0.05 * Math.sqrt(x * x + y * y + z * z))) return false; }
  return true;
}

/** Deux listes de triangles à la suite dans la géométrie d'un maillage instancié, la fine (`n0` indices, ou sommets) puis celle de loin : la
 *  seconde dès que tous ses exemplaires sont à plus de `R` mètres de la caméra, à `marge` près. Même appel, même matière. */
export function listeDeLoin(im: THREE.InstancedMesh, n0: number, R: number, marge = 2): void {
  const g = im.geometry, total = (g.index ?? g.attributes.position).count; let loin = false; g.setDrawRange(0, n0);
  im.onBeforeRender = (_r, _s, cam) => { const A = im.instanceMatrix.array, c = cam.matrixWorld.elements; let d = Infinity;
    for (let o = 0; o < im.count * 16; o += 16) d = Math.min(d, (A[o + 12] - c[12]) ** 2 + (A[o + 13] - c[13]) ** 2 + (A[o + 14] - c[14]) ** 2);
    loin = Math.sqrt(d) > R + (loin ? -marge : marge); if (loin) g.setDrawRange(n0, total - n0); else g.setDrawRange(0, n0); };
}

/** Boule qui contient un exemplaire (repère de sa matrice) quand le nuanceur déplace ses sommets ; `amis` : maillages qui partagent ses tampons
 *  d'instances ; `large` : marge (m) gardée autour de l'image, pour ne pas réécrire le tampon à chaque image d'un demi-tour. */
export interface Suivi { boule?: readonly [number, number, number, number]; amis?: readonly THREE.InstancedMesh[]; large?: number }
interface Tri { im: THREE.InstancedMesh; src: Float32Array; tons: Float32Array | null; vus: Uint8Array; boules: Float32Array; s: Suivi; n: number; change: boolean; boite: THREE.Box3 | null; autres: { a: THREE.InstancedBufferAttribute; src: ArrayLike<number> }[] }
const tris: Tri[] = [], SP = new THREE.Vector4();
/** Même tri pour un maillage instancié (potelets, colonnes, guérites, arbres) ; ses autres attributs par exemplaire suivent, tels qu'à l'appel : les
 *  exemplaires hors de l'image ne partent pas. Qui le pose continue d'appeler `setMatrixAt`, `setColorAt` et de régler `count` : ses valeurs sont
 *  gardées à part, et le tampon ne reçoit que celles en vue, réécrit seulement quand leur liste change. Pas pour ce qui porte une ombre
 *  (l'ombre d'un exemplaire hors champ peut entrer). */
export function trierInstances(im: THREE.InstancedMesh, s: Suivi = {}): void {
  if (im.castShadow) throw new Error(`trierInstances : « ${im.name} »`);
  const N = im.instanceMatrix.count, t: Tri = { im, src: new Float32Array(im.instanceMatrix.array), tons: im.instanceColor && new Float32Array(im.instanceColor.array), vus: new Uint8Array(N), boules: new Float32Array(N * 4), s, n: im.count, change: true, boite: null,
    autres: Object.values(im.geometry.attributes).filter((a): a is THREE.InstancedBufferAttribute => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute).map(a => ({ a, src: a.array.slice() })) };
  if (!s.boule && !s.large) { im.geometry.computeBoundingBox(); t.boite = im.geometry.boundingBox; } tris.push(t);
  im.setMatrixAt = (i, m) => { m.toArray(t.src, i * 16); t.change = true; return im; };
  im.getMatrixAt = (i, m) => m.fromArray(t.src, i * 16);
  if (t.tons) { im.setColorAt = (i, c) => { c.toArray(t.tons!, i * 3); t.change = true; return im; }; im.getColorAt = (i, c) => c.fromArray(t.tons!, i * 3); }
  for (const o of [im, ...s.amis ?? []]) { let total = 0; const prev = o.onBeforeRender;
    o.onBeforeRender = (...a) => { prev.apply(o, a); total = o.count; if (FENETRE.active && t.n < total) o.count = t.n; };
    o.onAfterRender = () => { o.count = total; }; }
}
/** Boules des exemplaires, dans le repère du maillage. La dernière ligne des matrices n'est pas lue : les arbres y rangent leur allure. */
function boules(t: Tri): void {
  const g = t.im.geometry, e = t.src, B = t.boules; if (t.s.boule) SP.fromArray(t.s.boule); else { if (!g.boundingSphere) g.computeBoundingSphere(); const q = g.boundingSphere!; SP.set(q.center.x, q.center.y, q.center.z, q.radius); }
  for (let i = 0, o = 0; i < t.im.count; i++, o += 16) { let k = 0;
    for (let c = 0; c < 12; c += 4) k = Math.max(k, e[o + c] * e[o + c] + e[o + c + 1] * e[o + c + 1] + e[o + c + 2] * e[o + c + 2]);
    for (let q = 0; q < 3; q++) B[i * 4 + q] = e[o + q] * SP.x + e[o + 4 + q] * SP.y + e[o + 8 + q] * SP.z + e[o + 12 + q];
    B[i * 4 + 3] = SP.w * Math.sqrt(k) + 0.05; }
}
/** À appeler quand tout est dans la scène : avant chaque rendu, les exemplaires en vue sont mis en tête du tampon. */
export function suivreInstances(scene: THREE.Scene): void {
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = (r, s, cam, a, b, c) => { prev.call(scene, r, s, cam, a, b, c);
    for (let k = 0; k < tris.length; k++) { const t = tris[k], { im, src, vus, tons, boules: B, boite } = t, large = t.s.large ?? 0; if (!im.visible || !im.parent) continue;
      if (t.change) boules(t);
      M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(im.matrixWorld); plans();
      // la liste ne change que s'il manque un exemplaire en vue, ou si un sur seize est sorti pour de bon (au-delà de la marge)
      let refaire = t.change, trop = 0; const total = im.count;
      for (let i = 0; i < total && !refaire; i++) { const o = i * 4;
        if (!vus[i]) refaire = !FENETRE.active || dansChamp(B[o], B[o + 1], B[o + 2], B[o + 3]) && (!boite || boiteEnVue(src, i * 16, boite));
        else if (FENETRE.active && !(dansChamp(B[o], B[o + 1], B[o + 2], B[o + 3] + large) && (!boite || boiteEnVue(src, i * 16, boite)))) refaire = ++trop > (large ? total >> 4 : 0); }
      if (!refaire) continue; t.change = false;
      const A = im.instanceMatrix.array, T = im.instanceColor?.array; let n = 0;
      for (let i = 0; i < vus.length; i++) { const q = i * 4, v = i < total && (!FENETRE.active || dansChamp(B[q], B[q + 1], B[q + 2], B[q + 3] + large) && (!boite || boiteEnVue(src, i * 16, boite))); vus[i] = v ? 1 : 0; if (!v) continue;
        for (let u = 0, o = n * 16, d = i * 16; u < 16; u++) A[o + u] = src[d + u]; if (tons) for (let u = 0; u < 3; u++) T![n * 3 + u] = tons[i * 3 + u];
        for (const { a, src: s } of t.autres) for (let u = 0; u < a.itemSize; u++) a.array[n * a.itemSize + u] = s[i * a.itemSize + u];
        n++; }
      for (const { a } of t.autres) a.needsUpdate = true;
      t.n = n; for (const w of [im.instanceMatrix, im.instanceColor]) if (w) { w.clearUpdateRanges(); w.addUpdateRange(0, n * w.itemSize); w.needsUpdate = true; }
    } };
}
