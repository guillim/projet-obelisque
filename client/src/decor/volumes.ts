// T252 — volumes des objets vus de près (abri de bus, piédestaux des chevaux, dépôts et véhicules de chantier, voiture-son) :
// boîte aux arêtes abattues, profil mouluré tiré autour d'un rectangle, face à panneau en creux, teinte par sommet.
// Des faces planes à normale par face : chanfreins et moulures prennent la lumière sans texture, sans nuanceur et sans appel
// de dessin de plus (les pièces rejoignent les maillages fusionnés existants). Sorties indexées, `position` et `normal`.
import * as THREE from 'three';

export type P3 = [number, number, number];
const col = new THREE.Color(), col2 = new THREE.Color();

/** Maillage de polygones plans convexes. Avec `centre`, chaque face est tournée vers l'extérieur du point donné (volume
 *  convexe) ; sans lui, l'ordre des sommets fait foi (sens inverse des aiguilles vu de dehors). */
export function faces(polys: P3[][], centre: P3 | null = null): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [];
  for (const brut of polys) {
    const q = brut.filter((a, i) => { const b = brut[(i + brut.length - 1) % brut.length]; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 1e-7; });
    if (q.length < 3) continue;
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); cx += a[0]; cy += a[1]; cz += a[2]; }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) continue;
    nx /= l; ny /= l; nz /= l;
    if (centre && nx * (cx / q.length - centre[0]) + ny * (cy / q.length - centre[1]) + nz * (cz / q.length - centre[2]) < 0) { q.reverse(); nx = -nx; ny = -ny; nz = -nz; }
    for (let i = 1; i < q.length - 1; i++) for (const v of [q[0], q[i], q[i + 1]]) { p.push(v[0], v[1], v[2]); n.push(nx, ny, nz); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(Array.from({ length: p.length / 3 }, (_, i) => i)); return g;
}

/** Boîte de `w` × `h` × `d` centrée en (x, y, z), ses douze arêtes abattues de `r` (les quatre du bas de `rb`). Sans fond :
 *  ce qui est tourné vers le sol dans le plan du bas n'est pas maillé (42 triangles, 30 avec `rb` = 0, contre 12 pour la boîte). */
export function biseau(w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, rb = r): THREE.BufferGeometry {
  const a = w / 2, b = h / 2, c = d / 2, S = [-1, 1], tour: [number, number][] = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const PX = (sx: number, sy: number, sz: number): P3 => [sx * a, sy * (b - (sy > 0 ? r : rb)), sz * (c - r)];
  const PY = (sx: number, sy: number, sz: number): P3 => [sx * (a - r), sy * b, sz * (c - r)];
  const PZ = (sx: number, sy: number, sz: number): P3 => [sx * (a - r), sy * (b - (sy > 0 ? r : rb)), sz * c];
  const polys: P3[][] = [];
  for (const s of S) polys.push(tour.map(([u, v]) => PX(s, u, v)), tour.map(([u, v]) => PY(u, s, v)), tour.map(([u, v]) => PZ(u, v, s)));
  for (const u of S) for (const v of S) polys.push([PY(-1, u, v), PY(1, u, v), PZ(1, u, v), PZ(-1, u, v)], [PX(u, -1, v), PX(u, 1, v), PZ(u, 1, v), PZ(u, -1, v)], [PX(u, v, -1), PX(u, v, 1), PY(u, v, 1), PY(u, v, -1)]);
  for (const sx of S) for (const sy of S) for (const sz of S) polys.push([PX(sx, sy, sz), PY(sx, sy, sz), PZ(sx, sy, sz)]);
  return faces(polys.filter(q => q.some(v => v[1] > -b + 1e-6)), [0, 0, 0]).translate(x, y, z);
}

/** Profil tiré autour d'un rectangle de `w` × `d` (axe vertical à l'origine) : `profil` = [saillie, hauteur] de bas en haut,
 *  quatre pans par segment ; un segment à hauteur constante donne un larmier ou un dessus. Fermé en haut par `chapeau`. */
export function moulure(w: number, d: number, profil: [number, number][], chapeau = true): THREE.BufferGeometry {
  const a = w / 2, b = d / 2, coin = (k: number, [s, y]: [number, number]): P3 => [[-1, 1, 1, -1][k & 3] * (a + s), y, [1, 1, -1, -1][k & 3] * (b + s)];
  const polys: P3[][] = [];
  for (let i = 0; i + 1 < profil.length; i++) for (let k = 0; k < 4; k++) polys.push([coin(k, profil[i]), coin(k + 1, profil[i]), coin(k + 1, profil[i + 1]), coin(k, profil[i + 1])]);
  if (chapeau) polys.push([0, 1, 2, 3].map(k => coin(k, profil[profil.length - 1])));
  return faces(polys);
}

/** Face de `w` × `h` dans le plan z = 0, tournée vers +z, à panneau en creux : bandeau de largeur `marge`, embrasure à 45°
 *  profonde de `creux`, fond. 18 triangles. */
export function cadre(w: number, h: number, marge: number, creux: number): THREE.BufferGeometry {
  const R = (e: number, z: number): P3[] => [[-w / 2 + e, -h / 2 + e, z], [w / 2 - e, -h / 2 + e, z], [w / 2 - e, h / 2 - e, z], [-w / 2 + e, h / 2 - e, z]];
  const O = R(0, 0), I = R(marge, 0), B = R(marge + creux, -creux), polys: P3[][] = [B];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; polys.push([O[k], O[j], I[j], I[k]], [I[k], I[j], B[j], B[k]]); }
  return faces(polys);
}

/** Mélange de deux teintes (0 → `c0`, 1 → `c1`, borné), en lumière linéaire. */
export function fondu(c0: number, c1: number, t: number): number {
  return col.setHex(c0).lerp(col2.setHex(c1), Math.min(1, Math.max(0, t))).getHex();
}

/** Couleur par sommet : une teinte, ou une fonction de la position et de la normale du sommet (ombre de hauteur, salissure du
 *  pied, reflet du ciel sur un vitrage, dessous dans l'ombre). Sortie non indexée sans `uv`, comme `colored` (outils.ts). */
export function teinter(geo: THREE.BufferGeometry, c: number | ((x: number, y: number, z: number, ny: number) => number)): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
  const p = g.attributes.position, n = g.attributes.normal, arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { col.setHex(typeof c === 'number' ? c : c(p.getX(i), p.getY(i), p.getZ(i), n.getY(i))); arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
}
