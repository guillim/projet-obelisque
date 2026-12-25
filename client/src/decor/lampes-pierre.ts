// Lumière des réverbères sur la pierre voisine, la nuit (T255). Les flaques au sol existaient ; les piédestaux des chevaux, les
// guérites, les dés des balustrades et le pied des palais restaient éteints à un mètre d'une lampe. Aucune lumière réelle, aucune
// ligne de shader : pour chaque lampe, les triangles de pierre qu'elle atteint sont recopiés dans le maillage additif des flaques
// (`decor/nuit.ts`, construit avec la nuit : rien le jour), 2 cm devant leur face, avec pour opacité par sommet l'éclairement
// d'un point de lumière sans ombre (`lueurPierre`). Les triangles sont redécoupés là où cet éclairement varie (arêtes de
// `arete` m au moins et au plus) pour que le dégradé soit doux ; moulures, piles et embrasures prennent la lumière sur leurs propres faces, les vides restent vides.
import * as THREE from 'three';

type Lampe = { x: number; y: number; z: number; r: number };
/** `noms` : maillages de pierre éclairés, dans l'ordre où ils sont servis : [hauteur au-delà de laquelle rien n'est recopié (les
 *  chevaux au-dessus de leur piédestal), part du rayon de la flaque au sol jusqu'où la pierre reçoit (les balustrades, basses et
 *  longées de lampes tous les dix mètres, ne prennent que le voisinage de chacune), plus petite arête d'un triangle recopié] ; `a` : force, `max` : opacité la
 *  plus forte (la flaque du mur des Tuileries vaut 0,42) ; `doux` : distance où l'éclairement est divisé par deux ;
 *  `capot` : hauteur au-dessus de la lanterne où la lumière s'éteint (son toit) ; `seuil` : opacité sous laquelle un triangle est
 *  laissé ; `arete` : plus grande arête d'un triangle recopié, `ecart` : erreur de dégradé qui le fait recouper ;
 *  `triangles` : plafond du nombre de triangles recopiés. `DECALQUES` : triangles recopiés par maillage, à la dernière construction. */
export const LAMPE_PIERRE = {
  noms: { 't48-arcades': [99, 1.15, 1.6], 't255-piles': [5, 1.15, 1.8], 't230-marly': [5.9, 1.15, 1.4], 't230-ailes': [5.9, 1.15, 1.4], 'd5-guerites': [99, 1.15, 1.6],
    'd5-balpierre': [99, 0.4, 1.6] } as Record<string, [number, number, number]>,
  a: 1.35, max: 0.42, doux: 6, capot: 1.4, biais: 0.12, arete: 3.6, ecart: 0.08, recul: 0.02, seuil: 0.07, triangles: 6000,
};
export const DECALQUES: Record<string, number> = {};
/** Opacité de la lueur d'une lampe en un point de normale (nx, ny, nz) : face tournée vers la lanterne, proche d'elle, pas
 *  au-dessus de son toit ; nulle au-delà de `portee` × le rayon de sa flaque (distance au sol). */
export function lueurPierre(px: number, py: number, pz: number, nx: number, ny: number, nz: number, ls: readonly Lampe[], portee = 1.15): number {
  const R = LAMPE_PIERRE; let s = 0;
  for (const l of ls) {
    if (l.r <= 0) continue;
    const dx = l.x - px, dy = l.y - py, dz = l.z - pz, h2 = dx * dx + dz * dz, r2 = (l.r * portee) ** 2;
    if (h2 >= r2 || dy <= -R.capot) continue;
    const d = Math.sqrt(h2 + dy * dy) + 1e-6, c = ((nx * dx + ny * dy + nz * dz) / d + R.biais) / (1 + R.biais);
    if (c <= 0) continue;
    const bord = 1 - h2 / r2, haut = Math.min(1, (dy + R.capot) / R.capot);
    s += R.a * c * bord * haut * (R.doux * R.doux / (R.doux * R.doux + d * d));
  }
  return Math.min(R.max, s);
}

/** Recopie dans les tableaux du maillage des flaques (positions, couleurs RGBA, index) les triangles de pierre éclairés. Rend
 *  leur nombre. Par morceaux : un maillage (ou un lot d'instances) par étape. */
export function* decalquesLampes(scene: THREE.Object3D, lampes: readonly Lampe[], rgb: readonly number[], pos: number[], col: number[], idx: number[]): Generator<void, number> {
  for (const k of Object.keys(DECALQUES)) delete DECALQUES[k];
  const R = LAMPE_PIERRE, ls = lampes.filter(l => l.r > 0), m4 = new THREE.Matrix4(), mi = new THREE.Matrix4();
  let n = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const sommet = (p: number[], nx: number, ny: number, nz: number, a: number) => { pos.push(p[0] + nx * R.recul, p[1] + ny * R.recul, p[2] + nz * R.recul); col.push(rgb[0], rgb[1], rgb[2], a); };
  let portee = 1.15, petite = 0.9;
  const tri = (a: number[], b: number[], c: number[], nx: number, ny: number, nz: number, pres: Lampe[], prof: number): void => {
    const ab = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, bc = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2 + (b[2] - c[2]) ** 2, ca = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2 + (c[2] - a[2]) ** 2;
    const long = Math.max(ab, bc, ca);
    const I = (p: number[]) => lueurPierre(p[0], p[1], p[2], nx, ny, nz, pres, portee), mi = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    const ia = I(a), ib = I(b), ic = I(c);
    // coupe au milieu de la plus longue arête tant qu'elle est trop longue, ou que l'éclairement au milieu d'une arête s'écarte
    // de ce que le dégradé entre ses deux bouts donnerait
    const fin = long <= petite * petite || prof >= 9, gros = long > R.arete * R.arete;
    if (!fin && (gros || Math.max(Math.abs(I(mi(a, b)) - (ia + ib) / 2), Math.abs(I(mi(b, c)) - (ib + ic) / 2), Math.abs(I(mi(c, a)) - (ic + ia) / 2)) > R.ecart)) {
      const [p, q, o] = long === ab ? [a, b, c] : long === bc ? [b, c, a] : [c, a, b], mil = mi(p, q);
      tri(p, mil, o, nx, ny, nz, pres, prof + 1); tri(mil, q, o, nx, ny, nz, pres, prof + 1); return;
    }
    if (Math.max(ia, ib, ic) < R.seuil || n >= R.triangles) return;
    const k = pos.length / 3; sommet(a, nx, ny, nz, ia); sommet(b, nx, ny, nz, ib); sommet(c, nx, ny, nz, ic); idx.push(k, k + 1, k + 2); n++;
  };
  const maillage = (g: THREE.BufferGeometry, m: THREE.Matrix4, haut: number): void => {
    const p = g.attributes.position, ix = g.index, nt = Math.min(g.drawRange.count, ix ? ix.count : p.count) / 3;   // T391 : la plage, pas la liste (fenetre.ts la range deux fois)
    // lampes qui peuvent atteindre ce maillage (boîte englobante dans le monde)
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox!.clone().applyMatrix4(m), pres = ls.filter(l => { const r = l.r * portee;
      return l.x > bb.min.x - r && l.x < bb.max.x + r && l.z > bb.min.z - r && l.z < bb.max.z + r && bb.min.y < l.y + R.capot; });
    if (!pres.length) return;
    for (let t = 0; t < nt; t++) {
      const i0 = ix ? ix.getX(t * 3) : t * 3, i1 = ix ? ix.getX(t * 3 + 1) : t * 3 + 1, i2 = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
      A.fromBufferAttribute(p, i0).applyMatrix4(m); B.fromBufferAttribute(p, i1).applyMatrix4(m); C.fromBufferAttribute(p, i2).applyMatrix4(m);
      const bas = Math.min(A.y, B.y, C.y); if (bas > haut) continue;
      const x0 = Math.min(A.x, B.x, C.x), x1 = Math.max(A.x, B.x, C.x), z0 = Math.min(A.z, B.z, C.z), z1 = Math.max(A.z, B.z, C.z);
      const proches = pres.filter(l => { const r = l.r * portee; return l.x > x0 - r && l.x < x1 + r && l.z > z0 - r && l.z < z1 + r && bas < l.y + R.capot; });
      if (!proches.length) continue;
      // normale de la face (sens de ses sommets)
      const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, vx = C.x - A.x, vy = C.y - A.y, vz = C.z - A.z;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-9) continue;
      nx /= nl; ny /= nl; nz /= nl;
      tri([A.x, A.y, A.z], [B.x, B.y, B.z], [C.x, C.y, C.z], nx, ny, nz, proches, 0);
    }
  };
  const cibles: THREE.Mesh[] = [];
  scene.traverse(o => { if ((o as THREE.Mesh).isMesh && o.name in R.noms) cibles.push(o as THREE.Mesh); });
  const rang = Object.keys(R.noms); cibles.sort((p, q) => rang.indexOf(p.name) - rang.indexOf(q.name));
  for (const o of cibles) {
    const avant = n, haut = R.noms[o.name][0]; portee = R.noms[o.name][1]; petite = R.noms[o.name][2];
    o.updateWorldMatrix(true, false);
    const im = o as THREE.InstancedMesh;
    if (im.isInstancedMesh) for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, mi); maillage(o.geometry, m4.multiplyMatrices(o.matrixWorld, mi), haut); }
    else maillage(o.geometry, o.matrixWorld, haut);
    DECALQUES[o.name] = (DECALQUES[o.name] ?? 0) + n - avant;
    yield;
  }
  return n;
}
