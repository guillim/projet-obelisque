// T48 : relief des façades proches des deux palais nord. Repère d'un palais : origine au pied de la façade sur son axe,
// plan des arcades à z = 0, +z vers la place. Le niveau lointain (boîte des arcades, plan de la loggia à fenêtres peintes) ne change
// pas ; de près (paliers à 45 et 30 m du plan de façade, voir `scene.ts`) :
//  - les 17 arcades du soubassement sont percées : embrasure de 1,6 m (piédroits et intrados en pierre, assombris vers le fond)
//    et fond en couleurs de sommet (le dégradé de la peinture d'origine : sombre en haut, lueur chaude en bas) ;
//  - les 26 fenêtres de l'étage noble et de la mezzanine sont percées dans le mur de la loggia : vitre en retrait de 30 / 20 cm,
//    tableaux en pierre, chambranles ;
//  - balustrade à balustres tournés entre les colonnes de la loggia ; balcon sur consoles et balustrade aux pavillons d'about.
// (Pilastres derrière les colonnes essayés puis retirés : cachés par les colonnes à la caméra du jeu, surdessin payé pour rien.)
// Sans texture nouvelle : la pierre est en couleurs de sommet (calcaire photo T52 par projection en espace monde), les murs percés
// gardent les UV de la face qu'ils remplacent (pierre T52 en espace monde aussi).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Triangles à plat, normale par face, couleur par sommet ; le sens est choisi pour que la face regarde `n`. */
class Maille {
  p: number[] = []; n: number[] = []; c: number[] = []; uv: number[] = [];
  constructor(private uvDe: ((p: V3) => [number, number]) | null = null) {}
  tri(a: V3, b: V3, d: V3, n: V3, col: [V3, V3, V3] | null = null): void {
    const k = cross(sub(b, a), sub(d, a)), s = k[0] * n[0] + k[1] * n[1] + k[2] * n[2];
    const pts = s >= 0 ? [a, b, d] : [a, d, b], cs = col ? (s >= 0 ? col : [col[0], col[2], col[1]]) : null;
    const l = Math.hypot(k[0], k[1], k[2]) || 1, nn = (s >= 0 ? k : [-k[0], -k[1], -k[2]]).map(v => v / l);
    pts.forEach((q, i) => { this.p.push(...q); this.n.push(...nn); if (cs) this.c.push(...cs[i]); if (this.uvDe) this.uv.push(...this.uvDe(q)); });
  }
  quad(a: V3, b: V3, d: V3, e: V3, n: V3, ca?: V3, cb?: V3): void {   // a-b-d-e dans l'ordre du pourtour ; ca sur a et e, cb sur b et d
    const A = ca ?? null, B = cb ?? ca ?? null;
    this.tri(a, b, d, n, A && B ? [A, B, B] : null); this.tri(a, d, e, n, A && B ? [A, B, A] : null);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
const rgb = (hex: number): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const fonce = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

/** Mur z = cte percé, découpé en bandes verticales (triangles bien formés : une triangulation libre de 17 à 26 trous donnait de
 *  longs éclats, coûteux en tuiles sur un GPU d'iPhone). Une colonne par trou : [gauche, droite, [[bas, haut], …], plein cintre
 *  posé sur le haut du dernier]. UV par `uvDe`, normale +z. */
function percee(x0: number, x1: number, y0: number, y1: number, z: number, trous: [number, number, [number, number][], boolean][], uvDe: (p: V3) => [number, number]): THREE.BufferGeometry {
  const m = new Maille(uvDe), n: V3 = [0, 0, 1];
  const q = (xa: number, xb: number, ya: number, yb: number) => { if (xb > xa && yb > ya) m.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], n); };
  let x = x0;
  for (const [xg, xd, ys, cintre] of [...trous].sort((a, c) => a[0] - c[0])) {
    q(x, xg, y0, y1); let y = y0;
    for (const [bas, haut] of ys) { q(xg, xd, y, bas); y = haut; }
    if (!cintre) q(xg, xd, y, y1);
    else { const r = (xd - xg) / 2, xc = xg + r, pt = (s: number) => [xc + r * Math.cos(Math.PI * s / ARC.seg), y + r * Math.sin(Math.PI * s / ARC.seg)];
      for (let s = 0; s < ARC.seg; s++) { const [ax, ay] = pt(s), [bx, by] = pt(s + 1); m.quad([bx, by, z], [ax, ay, z], [ax, y1, z], [bx, y1, z], n); } }
    x = xd;
  }
  q(x, x1, y0, y1);
  return m.geo();
}

// --- Arcades du soubassement (même dessin que la texture `arcadeTexture` : 17 travées sur 96 m, 7 m de haut) ---
const ARC = { n: 17, w: 96, h: 7, r: 1.544, yc: 4.594, prof: 1.6, seg: 8 };
const arcX = (i: number) => -ARC.w / 2 + (i + 0.5) * ARC.w / ARC.n;
function contourArc(x: number): [number, number][] {
  const pts: [number, number][] = [[x - ARC.r, -0.1], [x + ARC.r, -0.1]];
  for (let s = 0; s <= ARC.seg; s++) { const a = Math.PI * s / ARC.seg; pts.push([x + ARC.r * Math.cos(a), ARC.yc + ARC.r * Math.sin(a)]); }
  return pts;
}
/** Face avant percée des arcades (matériau de la texture des arcades, UV de la face avant de `texBox(96, 7, 20)`). */
export function arcadesMur(): THREE.BufferGeometry {
  const uvDe = (p: V3): [number, number] => [(p[0] + ARC.w / 2) / ARC.w, p[1] / ARC.h];
  const trous = Array.from({ length: ARC.n }, (_, i): [number, number, [number, number][], boolean] => [arcX(i) - ARC.r, arcX(i) + ARC.r, [[-0.3, ARC.yc]], true]);
  return percee(-ARC.w / 2, ARC.w / 2, -0.3, ARC.h, 0, trous, uvDe);
}

// --- Loggia de l'étage noble (plan 70 × 12,6 m à z = -6, centré à 13,3 m ; 13 travées de la texture `loggiaTexture`) ---
const LOG = { n: 13, w: 70, h: 12.6, yc: 13.3, z: -6 };
const logX = (i: number) => -LOG.w / 2 + (i + 0.5) * LOG.w / LOG.n;
// [demi-largeur, bas, haut, retrait] : grande baie et mezzanine, calées sur les vitres peintes (LOGGIA_GLASS) ; la mezzanine est percée à la
// largeur de la grande baie (une bande par travée) : son retrait montre de chaque côté le cadre peint de la texture, comme un tableau
const BAIES: [number, number, number, number][] = [[0.925, 8.28, 13.45, 0.3], [0.925, 15.17, 17.88, 0.2]];
const logUv = (p: V3): [number, number] => [(p[0] + LOG.w / 2) / LOG.w, (p[1] - LOG.yc + LOG.h / 2) / LOG.h];
/** Mur de la loggia percé et vitres en retrait (matériau vitré de la loggia, mêmes UV que le plan d'origine). */
export function loggiaMur(): THREE.BufferGeometry {
  const trous: [number, number, [number, number][], boolean][] = [], vitres = new Maille(logUv), hw = BAIES[0][0];
  for (let i = 0; i < LOG.n; i++) {
    const x = logX(i); trous.push([x - hw, x + hw, BAIES.map(([, y0, y1]) => [y0, y1] as [number, number]), false]);
    for (const [, y0, y1, r] of BAIES) { const z = LOG.z - r; vitres.quad([x - hw, y0, z], [x + hw, y0, z], [x + hw, y1, z], [x - hw, y1, z], [0, 0, 1]); }
  }
  return mergeGeometries([percee(-LOG.w / 2, LOG.w / 2, LOG.yc - LOG.h / 2, LOG.yc + LOG.h / 2, LOG.z, trous, logUv), vitres.geo()])!;
}

/** Balustre en vase à panse basse, 0,7 m : 4 pans tournés de 45° et 3 étages, 24 triangles (6 pans et 4 étages coûtaient 2,5 % d'image
 *  de plus en émulation devant les palais pour une différence invisible à la caméra du jeu). */
function balustre(): THREE.BufferGeometry {
  const prof: [number, number][] = [[0.08, 0], [0.125, 0.22], [0.05, 0.58], [0.085, 0.7]];
  return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * Math.SQRT2, y)), 4, Math.PI / 4).toNonIndexed();
}

/** Pierre du relief proche d'un palais (couleurs de sommet, normales par face) : embrasures des arcades, tableaux et chambranles des
 *  fenêtres de la loggia, balustrade entre les colonnes, balcon des pavillons d'about sur consoles. `cols` : abscisses des
 *  colonnes de la loggia ; `bouts` : bords intérieurs des pavillons d'about ; `about` : axes des pavillons d'about (4 colonnes à 3,6 m).
 *  Trois morceaux : embrasures, fonds et balcons ; fenêtres de la loggia ; balustrades (paliers de bascule : `scene.ts`). */
export function reliefPierre(cols: number[], bouts: number, about: number[]): { arcades: THREE.BufferGeometry; fenetres: THREE.BufferGeometry; balustres: THREE.BufferGeometry } {
  let m = new Maille();
  const P = rgb(0xd7d0c1), PF = fonce(P, 0.42), CH = rgb(0xe2dccd), TAB = fonce(P, 0.78);   // pierre crème (B113)
  // embrasures des arcades : piédroits et intrados, du nu de la façade (couleur pierre) au fond (assombri : l'arcade est une galerie)
  for (let i = 0; i < ARC.n; i++) {
    const c = contourArc(arcX(i)), z0 = 0, z1 = -ARC.prof, x = arcX(i);
    const j = (a: [number, number], b: [number, number]) => {
      const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], n: V3 = [x - mid[0], (a[1] > ARC.yc - 0.01 ? ARC.yc : mid[1]) - mid[1], 0];
      m.quad([a[0], a[1], z0], [a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0], n, P, PF);
    };
    j(c[0], [c[0][0], ARC.yc]); j([c[1][0], ARC.yc], c[1]);   // piédroits (de -0,1 à la naissance)
    for (let k = 2; k + 1 < c.length; k++) j(c[k], c[k + 1]);
  }
  // fonds des arcades en couleurs de sommet (avant : la texture des arcades et sa lecture de pierre T52, plus chères au pixel) : même dégradé
  // que la peinture d'origine, porte sombre en haut, lueur chaude en bas
  for (let i = 0; i < ARC.n; i++) {
    const c = contourArc(arcX(i)), z = -ARC.prof, col = (y: number): V3 => { const t = Math.min(1, Math.max(0, y / (ARC.yc + ARC.r)));
      return rgb(0x5a4c48).map((v, k) => v + (rgb(0x17131c)[k] - v) * t) as V3; }, b0: V3 = [c[0][0], c[0][1], z];
    for (let k = 1; k + 1 < c.length; k++) { const p1: V3 = [c[k][0], c[k][1], z], p2: V3 = [c[k + 1][0], c[k + 1][1], z]; m.tri(b0, p1, p2, [0, 0, 1], [col(b0[1]), col(p1[1]), col(p2[1])]); }
  }
  const arcades = m.geo(); m = new Maille();
  // fenêtres de la loggia : tableaux (4 faces vers l'intérieur de la baie) et chambranle saillant de 8 cm
  const boite = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: V3) => {
    const f: [V3, V3, V3, V3, V3][] = [
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
      [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]]];
    for (const [a, b, d, e, n] of f) m.quad(a, b, d, e, n, col);
  };
  for (let i = 0; i < LOG.n; i++) for (const [hw, y0, y1, r] of BAIES) {
    const x = logX(i), z0 = LOG.z, z1 = LOG.z - r;
    m.quad([x - hw, y0, z0], [x - hw, y0, z1], [x - hw, y1, z1], [x - hw, y1, z0], [1, 0, 0], CH, TAB);
    m.quad([x + hw, y0, z0], [x + hw, y0, z1], [x + hw, y1, z1], [x + hw, y1, z0], [-1, 0, 0], CH, TAB);
    m.quad([x - hw, y1, z0], [x - hw, y1, z1], [x + hw, y1, z1], [x + hw, y1, z0], [0, -1, 0], CH, TAB);
    m.quad([x - hw, y0, z0], [x - hw, y0, z1], [x + hw, y0, z1], [x + hw, y0, z0], [0, 1, 0], CH, TAB);
    const e = 0.2, zc = LOG.z + 0.08;   // chambranle : montants et linteau (l'appui et la corniche de T7 sont déjà là pour la grande baie)
    boite(x - hw - e, x - hw, y0, y1, LOG.z, zc, CH); boite(x + hw, x + hw + e, y0, y1, LOG.z, zc, CH);
    if (r < 0.25) { boite(x - hw - e, x + hw + e, y1, y1 + e, LOG.z, zc, CH); boite(x - hw - e, x + hw + e, y0 - e, y0, LOG.z, zc, CH); }
  }
  const fenetres = m.geo(); m = new Maille();
  // balustrades entre les colonnes : socle, balustres, tablette ; celle de la loggia va jusqu'aux pavillons d'about
  const yS = 7.33, hS = 0.16, hB = 0.7, hT = 0.16, pas = 0.34, b = balustre(), geos: THREE.BufferGeometry[] = [];
  const balustrade = (xc: number[], zb: number) => {
    const xs = xc.flatMap(x => [x - 0.875, x + 0.875]).slice(1, -1);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = xs[k], c = xs[k + 1], n = Math.max(1, Math.floor((c - a - 0.2) / pas));
      boite(a, c, yS, yS + hS, zb - 0.24, zb + 0.24, CH); boite(a, c, yS + hS + hB, yS + hS + hB + hT, zb - 0.27, zb + 0.27, CH);
      for (let q = 0; q < n; q++) geos.push(b.clone().translate(a + (c - a) * (q + 0.5) / n, yS + hS, zb));
    }
  };
  balustrade([-bouts - 0.875, ...cols, bouts + 0.875], -1.0);
  // pavillons d'about : balcon sur consoles qui porte leurs quatre colonnes engagées (avant : bases en l'air devant les arcades)
  for (const ex of about) balustrade([-1.5, -0.5, 0.5, 1.5].map(k => ex + k * 3.6), 1.1);
  const tablettes = m.geo(); m = new Maille();
  for (const ex of about) {   // le balcon et ses consoles vont avec les embrasures (niveau à 45 m) : sans eux, les bases des colonnes flottent
    boite(ex - 6.5, ex + 6.5, 6.98, yS, 0, 1.95, P);
    for (let k = -1.5; k <= 1.5; k++) { const x = ex + k * 3.6; boite(x - 0.3, x + 0.3, 6.1, 6.98, 0, 1.6, CH); boite(x - 0.24, x + 0.24, 5.5, 6.1, 0, 0.7, CH); }
  }
  const bal = mergeGeometries(geos)!, nb = bal.attributes.position.count, cb = new Float32Array(nb * 3);
  for (let i = 0; i < nb; i++) cb.set(CH, i * 3);
  bal.setAttribute('color', new THREE.BufferAttribute(cb, 3)); bal.deleteAttribute('uv'); bal.computeVertexNormals();
  return { arcades: mergeGeometries([arcades, m.geo()])!, fenetres, balustres: mergeGeometries([tablettes, bal])! };
}

/** Corniche moulurée (profil extrudé sur toute la longueur) : filet, quart-de-rond, larmier, doucine. Repère : nu de la frise à z = 0. */
export function corniche(long: number, y0: number): THREE.BufferGeometry {
  const prof: [number, number][] = [[0, 0], [0.1, 0.05], [0.1, 0.14], [0.3, 0.32], [0.55, 0.36], [0.55, 0.62], [0.62, 0.66], [0.78, 0.88], [0.78, 0.98], [0, 0.98]];
  const s = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y + y0)));
  return new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false, curveSegments: 1 }).rotateY(-Math.PI / 2).translate(long / 2, 0, 0);
}

/** Moulure carrée à 4 pans (tour de 45°) pour les guérites : profil [demi-côté, hauteur], normales par face. */
export function mouluresCarrees(prof: [number, number][]): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(prof.map(([h, y]) => new THREE.Vector2(h * Math.SQRT2, y)), 4, Math.PI / 4).toNonIndexed();
  g.computeVertexNormals(); return g;
}
