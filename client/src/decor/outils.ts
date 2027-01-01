// Outils partagés du décor (T59d) : tirage, toiles peintes, géométries à couleurs de sommets, matériaux communs.
// Les matériaux de module sont créés à l'évaluation de ce fichier, à leur rang d'avant T59d (le tri du rendu suit `material.id`).
import * as THREE from 'three';
import { aoSol } from '../contact';
import { hdMonu } from '../hd';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** T1397 : matières du décor dont le programme est déjà lié au chargement, prêtées à un lieu monté plus tard. `plat` : image × couleur
 *  de sommets, sans éclairage (les lointains) : géométrie SANS normales, leur présence entre dans la clé ; `carte` : image au soleil, reçoit les ombres ; `grille` : image à trous, sans éclairage, géométrie AVEC normales. */
export const PRETES = {} as Record<'plat' | 'carte' | 'grille', THREE.Material & { map: THREE.Texture | null }>;
/** Une copie de la matière prêtée avec une autre image : même texte, même clé, donc aucun programme de plus. Hors de la trame (devant.ts). */
export function preter(nom: keyof typeof PRETES, map: THREE.Texture): THREE.Material & { map: THREE.Texture | null } {
  const base = PRETES[nom], m = base.clone(); m.map = map; m.name = `${base.name}-pretee`; m.userData = { devant: false };
  m.customProgramCacheKey = () => base.customProgramCacheKey().replace('|devant1', '|devant');
  m.onBeforeCompile = (sh, r) => base.onBeforeCompile.call(m, sh, r);
  return m;
}
export function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
export type G = CanvasRenderingContext2D;
export function canvasTex(w: number, h: number, draw: (g: G, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function speckle(g: G, w: number, h: number, n: number, a: number, seed = 1): void {
  // (T11) même tirage qu'avant, mais deux passes d'une seule couleur chacune : changer de fillStyle à chaque point coûtait
  // l'essentiel du temps (lecture de la chaîne de couleur) ; l'ordre clair/sombre ne change rien de visible à 3 % d'opacité
  const r = rng(seed), pts = new Float32Array(n * 4), light = new Uint8Array(n);
  for (let i = 0; i < n; i++) { light[i] = r() > 0.5 ? 1 : 0; pts[i * 4] = r() * w; pts[i * 4 + 1] = r() * h; pts[i * 4 + 2] = 1 + r() * 3; pts[i * 4 + 3] = 1 + r() * 3; }
  for (const l of [1, 0]) { g.fillStyle = l ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.2})`;
    for (let i = 0; i < n; i++) if (light[i] === l) g.fillRect(pts[i * 4], pts[i * 4 + 1], pts[i * 4 + 2], pts[i * 4 + 3]); }
}
export function inPolyXY(poly: readonly [number, number][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < xi + (y - yi) * (xj - xi) / (yj - yi)) c = !c; }
  return c;
}
export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- Géométrie utilitaire ----------

export type Part = [geo: THREE.BufferGeometry, color: number];
export function colored(parts: Part[]): THREE.BufferGeometry {
  const col = new THREE.Color();
  return mergeGeometries(parts.map(([geo, c]) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    col.setHex(c); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }))!;
}
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z);
export const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export function texBox(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 8; i++) uv.setX(i, uv.getX(i) * d / w);
  return g;
}
export const vcFlat = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));   // T45 : pied assombri par le sol
// T190 : le paquet d'une zone nomme son matériau ; le moteur des zones le retrouve dans la scène par ce nom
vcFlat.name = 'vcFlat';
export const vcSmooth = aoSol(new THREE.MeshLambertMaterial({ vertexColors: true }));
// T52 : les mêmes pour la pierre des palais, du quai, du pont et des chevaux, à part du mobilier et des personnages (le calcaire
// photo n'y est posé que sur les sommets couleur pierre) ; même programme que les deux ci-dessus tant que le paquet n'est pas là
export const vcFlatP = hdMonu(aoSol(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
vcFlatP.name = 'vcFlatP';
export const vcSmoothP = hdMonu(aoSol(new THREE.MeshLambertMaterial({ vertexColors: true })));
// Pierre de taille (revue T7) : bassins et plate-forme de l'obélisque. Créés ici, avant le matériau du sol : three.js trie les opaques
// par numéro de matériau d'abord, et un mur dessiné après le sol laisse le coûteux shader du sol tourner sous lui (+15 % mesuré).
export const basinMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const vcStone = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const lam = (color: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...o });
export const T = (x: number, y: number, z: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

/** L'étiquette de nom au-dessus d'un joueur ou d'une voiture. */
export function buildLabel(text: string): THREE.Sprite {
  const tex = canvasTex(256, 64, g => {
    g.font = '600 30px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(244, g.measureText(text).width + 28);
    g.fillStyle = 'rgba(42,34,51,0.72)'; roundRect(g, 128 - w / 2, 10, w, 44, 14); g.fill();
    g.fillStyle = '#fff'; g.fillText(text, 128, 33, 228);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.0, 0.5, 1); return sp;
}
