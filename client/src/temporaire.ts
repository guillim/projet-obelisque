// Couches temporaires de l'automne-hiver 2026 (T16 D-6) : emprises de chantier en clôtures Heras sur plots béton, clôture
// du mur des Tuileries, panneau abandonné, tranchée ouverte du tunnel sud entre glissières béton, blocs de pierre, barrières
// Vauban renversables. Positions et collisions : shared/world.ts (CHANTIERS, HERAS_LINES, TRENCH, STONE_BLOCKS, VAUBAN_AT).
// Coût (revue de temps d'image en émulation) : tout le décor fixe temporaire (grillages, plots, panneaux à pictogrammes,
// tranchée, glissières, contenu des chantiers, blocs) partage un matériau sans calcul de lumière par pixel (éclairage cuit
// dans les couleurs de sommets, atlas à alpha testé), géométrie indexée, en deux maillages : moitié nord et moitié sud de la
// place, chacun écarté par la caméra quand il est hors champ. Les barrières Vauban sont un maillage instancié de plus,
// comme les autres familles de mobilier renversable. Au plus 3 draw calls.
// Aucune marque, aucun texte : panneaux à pictogrammes génériques seulement.
import { CLOTURES, VANTAUX } from './decor/portail';
import { ecrireBloc } from './decor/fusion';
import * as THREE from 'three';
import { SH, suivreRenvois } from './soleil';
import { cuireHiverChantier } from './decor/hiver-loin';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { biseau } from './decor/volumes';
import { BUS, CHANTIERS, EDGE, GATE, GATE_LIFT, GATES, groundAt, HERAS_LINES, HERAS_PANEL, SEP_END, SEP_W, SLAB_H, STONE_BLOCKS, STONE_HALF, TRENCH, TRENCH_J, TRENCH_JW, VAN, VAUBAN_HALF, WORLD } from '@shared/world';

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true).translate(x, y, z);
// Tube fin : prisme à trois pans sans bouts (6 triangles au lieu des 12 d'une boîte), vertical ou le long de x.
const tubeY = (len: number, r: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r, r, len, 3, 1, true).translate(x, y, z);
const tubeX = (len: number, r: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r, r, len, 3, 1, true).rotateZ(Math.PI / 2).translate(x, y, z);
const T = (x: number, z: number, y: number, h = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, z, -y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h, 0)), new THREE.Vector3(1, 1, 1));
const col = new THREE.Color();
// Format commun : indexé, position + normale + UV (case blanche de l'atlas pour les objets unis) + couleur (albédo, la
// lumière est multipliée plus tard par bakeLight).
function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}
function whiteUv(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.attributes.uv, [wu, wv] = uvOf('white', 0.5, 0.5); for (let i = 0; i < uv.count; i++) uv.setXY(i, wu, wv); return g;
}
function paint(g: THREE.BufferGeometry, c: number | ((y: number, x: number) => number)): THREE.BufferGeometry {
  indexed(g); const p = g.attributes.position, arr = new Float32Array(p.count * 3), uv = g.attributes.uv, [wu, wv] = uvOf('white', 0.5, 0.5);
  for (let i = 0; i < p.count; i++) { col.setHex(typeof c === 'number' ? c : c(p.getY(i), p.getX(i))); arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; uv.setXY(i, wu, wv); }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
}
const tone = (c: number, k: number) => col.setHex(c).multiplyScalar(k).getHex();

// ---------- Atlas des clôtures (256 × 256) ----------
// Moitié haute : grillage soudé galvanisé, 1,75 × 1 m (fils verticaux tous les ~11 cm, horizontaux tous les ~25 cm), répété deux
// fois en largeur et en miroir en hauteur sur un panneau ; fond transparent. Moitié basse : cases unies (tube galvanisé, plot béton) et deux panneaux à pictogrammes sans texte.
const ATLAS = 256;
// cases [x0, y0, x1, y1] en pixels du canevas
const CELL = { mesh: [0, 0, 256, 128], tube: [0, 128, 32, 256], foot: [32, 128, 96, 256], noWalk: [96, 128, 176, 208], works: [176, 128, 256, 208], tarp: [96, 208, 224, 256], white: [224, 208, 256, 256] } as const;
type Cell = keyof typeof CELL;
/** (T323) Grillage : texels d'un pas vertical et horizontal, teintes des fils, et par niveau de détail (0,7 cm par texel au
 *  niveau 0, le double à chaque niveau) la part du voile uni et l'opacité des fils qui restent. `voile` : opacité du voile (un échantillon
 *  sur quatre) ; `ton` : le voile est plus sombre que les fils, sinon il disparaît sur le sol au soleil, de la même teinte. Un fil fait moins d'un pixel dès 5 m : moyenné par la carte graphique puis coupé à 0,5, il
 *  apparaissait et disparaissait à chaque pas. */
export const GRILLAGE = { pasX: 16, pasY: 32, vertical: [172, 178, 181], horizontal: [152, 158, 161], voile: 0.27, ton: 0.6, part: [0, 0.3, 1], fil: [1, 0.75, 0] } as const;
/** Niveaux de détail de l'atlas (RGBA, première ligne en bas) : la moitié du grillage est calculée (fils, puis voile), le reste moyenné en lumière linéaire et opaque. */
export function niveauxCloture(px: Uint8ClampedArray, S: number): { data: Uint8Array; width: number; height: number }[] {
  const mips: { data: Uint8Array; width: number; height: number }[] = [], G = GRILLAGE;
  let src = Float32Array.from(px, v => Math.pow(v / 255, 2.2));
  for (let w = S, n = 0; w >= 1; w >>= 1, n++) {
    if (n) { const d = new Float32Array(w * w * 4), W = w * 2; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 3; q++) { const i = (y * 2 * W + x * 2) * 4 + q; d[(y * w + x) * 4 + q] = (src[i] + src[i + 4] + src[i + W * 4] + src[i + W * 4 + 4]) / 4; } src = d; }
    const o = new Uint8Array(w * w * 4), k = Math.min(n, G.part.length - 1), part = G.part[k], fil = G.fil[k], e = 1 << n, fx = Math.floor(G.pasX / 2 / e), fy = Math.floor(G.pasY / 2 / e), px1 = Math.max(1, G.pasX / e), py1 = Math.max(1, G.pasY / e);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((w - 1 - y) * w + x) * 4;   // ligne du haut de la toile en dernier
      if (y < w >> 1 || w === 1) { const v = x % px1 === fx, h = y % py1 === fy, c = h ? G.horizontal : G.vertical;
        for (let q = 0; q < 3; q++) o[j + q] = Math.round(c[q] * (1 - part) + (G.vertical[q] * 2 + G.horizontal[q]) / 3 * G.ton * part);
        o[j + 3] = Math.round(255 * (G.voile * part + (v || h ? fil : 0) * (1 - part))); }
      else { for (let q = 0; q < 3; q++) o[j + q] = Math.round(255 * Math.pow(src[i + q], 1 / 2.2)); o[j + 3] = 255; } }
    mips.push({ data: o, width: w, height: w });
  }
  return mips;
}
export function fenceTexture(): THREE.DataTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS; const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, ATLAS, ATLAS);
  // tube galvanisé, plot de béton taché
  g.fillStyle = '#a9aeb0'; g.fillRect(0, 128, 32, 128);
  g.fillStyle = '#8f8c86'; g.fillRect(32, 128, 64, 128);
  const r = rng(5); for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,56,50,0.25)' : 'rgba(200,196,186,0.2)'; g.fillRect(32 + r() * 62, 128 + r() * 126, 1 + r() * 4, 1 + r() * 4); }
  // panneau 1 : interdit aux piétons (cercle rouge, piéton noir, barre rouge), fond blanc sale
  { const [x0, y0] = CELL.noWalk, cx = x0 + 40, cy = y0 + 40; g.fillStyle = '#ecebe4'; g.fillRect(x0, y0, 80, 80);
    g.fillStyle = '#c2201b'; g.beginPath(); g.arc(cx, cy, 33, 0, 7); g.fill(); g.fillStyle = '#f4f3ee'; g.beginPath(); g.arc(cx, cy, 25, 0, 7); g.fill();
    g.fillStyle = '#16171a'; g.beginPath(); g.arc(cx + 2, cy - 15, 4, 0, 7); g.fill();
    g.strokeStyle = '#16171a'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 1, cy - 9); g.lineTo(cx - 1, cy + 4); g.lineTo(cx - 7, cy + 17); g.moveTo(cx - 1, cy + 4); g.lineTo(cx + 6, cy + 17);
    g.moveTo(cx + 1, cy - 7); g.lineTo(cx - 8, cy + 1); g.moveTo(cx + 1, cy - 7); g.lineTo(cx + 9, cy - 1); g.stroke();
    g.strokeStyle = '#c2201b'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 18, cy - 18); g.lineTo(cx + 18, cy + 18); g.stroke();
    g.fillStyle = 'rgba(90,80,60,0.18)'; g.fillRect(x0, y0 + 66, 80, 14); }
  // panneau 2 : travaux (triangle jaune bordé de rouge, ouvrier à la pelle et tas)
  { const [x0, y0] = CELL.works, cx = x0 + 40; g.fillStyle = '#ecebe4'; g.fillRect(x0, y0, 80, 80);
    const tri = (s: number) => { g.beginPath(); g.moveTo(cx, y0 + 40 - s); g.lineTo(cx + s * 1.1, y0 + 40 + s * 0.85); g.lineTo(cx - s * 1.1, y0 + 40 + s * 0.85); g.closePath(); };
    g.fillStyle = '#c2201b'; tri(34); g.fill(); g.fillStyle = '#f1c21b'; tri(25); g.fill();
    g.fillStyle = '#16171a'; g.beginPath(); g.arc(cx - 3, y0 + 33, 3.5, 0, 7); g.fill();
    g.strokeStyle = '#16171a'; g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 4, y0 + 38); g.lineTo(cx - 8, y0 + 50); g.lineTo(cx - 13, y0 + 61); g.moveTo(cx - 8, y0 + 50); g.lineTo(cx - 2, y0 + 61);
    g.moveTo(cx - 5, y0 + 40); g.lineTo(cx + 7, y0 + 47); g.moveTo(cx + 2, y0 + 44); g.lineTo(cx + 12, y0 + 56); g.stroke();
    g.beginPath(); g.moveTo(cx + 6, y0 + 62); g.quadraticCurveTo(cx + 15, y0 + 50, cx + 22, y0 + 62); g.closePath(); g.fill(); }
  // bâche de chantier vert sombre délavée (bande sur certains panneaux, à hauteur d'homme)
  { const [x0, y0, x1, y1] = CELL.tarp; g.fillStyle = '#3f5a4a'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,30,24,0.25)' : 'rgba(150,170,150,0.16)'; g.fillRect(x0 + r() * 160, y0 + r() * 48, 2 + r() * 14, 1 + r() * 2); }
    for (let x = x0 + 6; x < x1; x += 26) { g.fillStyle = '#c9ccc8'; g.beginPath(); g.arc(x, y0 + 5, 2, 0, 7); g.arc(x, y1 - 5, 2, 0, 7); g.fill(); } }
  { const [x0, y0, x1, y1] = CELL.white; g.fillStyle = '#ffffff'; g.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4); }
  const mips = niveauxCloture(g.getImageData(0, 0, ATLAS, ATLAS).data, ATLAS); cv.width = cv.height = 0;
  const t = new THREE.DataTexture(mips[0].data, ATLAS, ATLAS, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.mipmaps = mips as unknown as THREE.DataTexture['mipmaps']; t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;   // sans filtrage anisotrope (coût par pixel du grillage)
}
const uvOf = (c: Cell, u: number, v: number): [number, number] => { const [x0, y0, x1, y1] = CELL[c]; return [(x0 + (x1 - x0) * u) / ATLAS, 1 - (y0 + (y1 - y0) * (1 - v)) / ATLAS]; };
// Toutes les UV d'une géométrie dans une case : étirées (plan) ou ramenées au centre de la case (teinte unie).
function inCell(g: THREE.BufferGeometry, c: Cell, stretch = false): THREE.BufferGeometry {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const [u, v] = stretch ? uvOf(c, uv.getX(i), uv.getY(i)) : uvOf(c, 0.5, 0.5); uv.setXY(i, u, v); }
  indexed(g); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3)); return g;
}
// Plan vu des deux côtés avec un matériau à une face : copie retournée (normales inversées), collée dos à dos.
function twoSided(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const b = g.clone(), n = b.attributes.normal, idx = b.index!.array as ArrayLike<number>, rev: number[] = [];
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  for (let i = 0; i < idx.length; i += 3) rev.push(idx[i], idx[i + 2], idx[i + 1]);
  b.setIndex(rev); return mergeGeometries([g, b])!;
}

// ---------- Panneaux Heras ----------
// Un panneau de largeur w le long de x local, posé à z = 0 : grillage, cadre tubulaire ; plot de béton à l'extrémité -x.
function herasPanel(w: number, r: () => number, sign: Cell | null, tarp: boolean, foot2: boolean): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], H = 2.0, b = 0.14, wf = w - 0.1;
  // grillage en deux moitiés, haute et basse, en miroir (T323 : deux fois plus de texels par mètre) ; même maille quelle que soit la
  // largeur ; les 4 derniers texels, voisins des cases opaques de l'atlas, restent hors du panneau
  for (const c of [-1, 1]) { const mesh = new THREE.PlaneGeometry(wf - 0.04, (H - 0.06) / 2), uv = mesh.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * wf / HERAS_PANEL, 0.03 + 0.97 * (c < 0 ? uv.getY(i) : 1 - uv.getY(i)));
    out.push(twoSided(inCell(mesh.translate(0, b + H / 2 + c * (H - 0.06) / 4, 0), 'mesh', true))); }
  for (const x of [-wf / 2, wf / 2]) out.push(inCell(tubeY(H + 0.12, 0.026, x, b + H / 2, 0), 'tube'));
  for (const y of [b, b + H]) out.push(inCell(tubeX(wf, 0.024, 0, y, 0), 'tube'));
  // plot béton (sous le joint, côté -x) et collier qui tient les deux panneaux
  const foot = (x: number) => { out.push(inCell(box(0.22, 0.15, 0.68, x, 0.075, 0), 'foot'), inCell(tubeY(0.08, 0.06, x, b + H - 0.25, 0), 'tube')); };
  foot(-w / 2); if (foot2) foot(w / 2);
  if (tarp) { const p = new THREE.PlaneGeometry(wf - 0.1, 0.9 + r() * 0.3); p.translate(0, b + 1.05, 0.03); out.push(twoSided(inCell(p, 'tarp', true))); }
  if (sign) { const p = new THREE.PlaneGeometry(0.5, 0.5); p.translate((r() - 0.5) * 0.8, 1.45, 0.035); out.push(twoSided(inCell(p, sign, true))); }
  return out;
}
// Ligne de panneaux de (x0, y0) à (x1, y1), légèrement de travers (un panneau sur deux décalé, inclinaisons) ; pictogrammes
// (un panneau sur `every`) et bâches du côté +z local, à droite du sens de parcours.
function herasLine(x0: number, y0: number, x1: number, y1: number, seed: number, every: number, tarpRate: number, out: THREE.BufferGeometry[]): void {
  const r = rng(seed), L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / HERAS_PANEL - 0.05)), w = L / n, h = Math.atan2(y1 - y0, x1 - x0);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = groundAt(x, y);
    const sign: Cell | null = every > 0 && k % every === Math.floor(every / 2) ? (r() < 0.5 ? 'noWalk' : 'works') : null;
    const parts = herasPanel(w, r, sign, r() < tarpRate, k === n - 1);
    const lean = (r() - 0.5) * 0.06, jog = (k % 2 ? 1 : -1) * 0.04, m = new THREE.Matrix4().compose(
      new THREE.Vector3(x - Math.sin(h) * jog, z, -(y + Math.cos(h) * jog)), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, h, (r() - 0.5) * 0.015, 'YXZ')), new THREE.Vector3(1, 1, 1));
    for (const g of parts) out.push(g.applyMatrix4(m));
  }
}
// Rectangle [x0, x1, y0, y1] des emprises : panneaux tournés pour que les pictogrammes regardent vers l'extérieur.
function herasRect([x0, x1, y0, y1]: [number, number, number, number], seed: number, out: THREE.BufferGeometry[]): void {
  // +z local = à droite du sens de parcours : on tourne dans le sens inverse des aiguilles d'une montre, l'extérieur à droite
  herasLine(x0, y0, x1, y0, seed, 3, 0.25, out);          // côté sud
  herasLine(x1, y0, x1, y1, seed + 2, 3, 0.25, out);      // est
  herasLine(x1, y1, x0, y1, seed + 1, 3, 0.25, out);      // nord
  herasLine(x0, y1, x0, y0, seed + 3, 3, 0.25, out);      // ouest
}


// ---------- Tranchée du tunnel sud ----------
// Murs de béton gris salis (coulures sous le couronnement, éclaboussures de boue au pied, panneaux de paroi de teintes
// inégales), plus sombres vers le fond ; chaussée d'asphalte qui part du niveau de la place à l'est (une marche de 0,3 m
// sous la glissière) et descend vers l'ouest jusqu'à la bouche noire du tunnel ; luminaires en caisson ; glissières béton
// (profil « Jersey ») jointives tout autour, salies en pied, éraflées, avec une main courante galvanisée côté promenade.
// Le sol est percé au-dessus (scene.ts : trouSol). Construite une seule fois (dans contents).
export const trenchHole = (): [number, number][][] => TRENCH ? [[[TRENCH.x0, TRENCH.y0], [TRENCH.x1, TRENCH.y0], [TRENCH.x1, TRENCH.y1], [TRENCH.x0, TRENCH.y1]]] : [];
const c2 = new THREE.Color(), c3 = new THREE.Color();
const mix = (a: number, b: number, t: number, k = 1) => c2.setHex(a).lerp(c3.setHex(b), Math.max(0, Math.min(1, t))).multiplyScalar(k).getHex();
// Glissière de longueur len le long de x local, base 2 × TRENCH_JW ; quatre tronçons pour que la crasse varie en long.
function jersey(len: number, k: number, seed: number): THREE.BufferGeometry {
  const w = TRENCH_JW, s = new THREE.Shape([[-w, 0], [w, 0], [w, 0.07], [0.19, 0.3], [0.08, 0.81], [-0.08, 0.81], [-0.19, 0.3], [-w, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: len, steps: 4, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
  // pied gris-brun (boue des roues et de la pluie) qui remonte plus ou moins haut selon l'endroit ; tête un peu grisée
  return paint(g, (y, x) => { const n = 0.5 + 0.5 * Math.sin(x * 1.7 + seed) * Math.sin(x * 0.63 + seed * 2.1), dirt = Math.max(0, 1 - (y - 0.04) / (0.45 + 0.4 * n)) * (0.75 + 0.25 * n) + 0.2 * (1 - n);
    return y < 0.06 ? mix(0x7d776b, 0x4f483d, 0.6 + 0.4 * n, k) : mix(y > 0.78 ? 0xbebbb2 : 0xd2d0c7, 0x6e6452, dirt, k); });
}
function trenchParts(out: THREE.BufferGeometry[]): void {
  if (!TRENCH) return;
  const { x0, x1, y0, y1, depth } = TRENCH, r = rng(17), top = SLAB_H, fE = -0.2;
  const floorAt = (x: number) => -depth + (fE + depth) * (x - x0) / (x1 - x0);    // rampe : du niveau de la place (est) au tunnel (ouest)
  // murs : panneaux de 2 m, teinte par panneau et par arête ; quatre rangées de sommets : couronnement clair, ligne de
  // coulures sombre juste dessous (plus marquée sur un panneau sur trois), béton qui s'assombrit vers le fond, pied boueux.
  const wall = (ax: number, ay: number, bx: number, by: number) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 2)), ux = (bx - ax) / L, uy = (by - ay) / L;
    for (let k = 0; k < n; k++) {
      const xa = ax + ux * L * k / n, ya = ay + uy * L * k / n, xb = ax + ux * L * (k + 1) / n, yb = ay + uy * L * (k + 1) / n;
      const kk = 0.84 + r() * 0.2, P: number[] = [], C: number[] = [], M = 4;
      for (let m = 0; m < M; m++) {
        const x = xa + (xb - xa) * m / (M - 1), y = ya + (yb - ya) * m / (M - 1), streak = r() < 0.4;
        const f = floorAt(x) - 0.05, j = kk * (0.94 + r() * 0.12), d = (top - f) / depth, h1 = Math.max(f, top - 0.3 - r() * 0.2);
        const rows: [number, number][] = [[top, mix(0xbdbab2, 0xbdbab2, 0, j * 0.97)],
          [h1, mix(0xb3b0a8, 0x5f5a50, streak ? 0.55 + r() * 0.2 : 0.2 + r() * 0.15, j)],
          [Math.min(h1, f + 0.7 + r() * 0.5), mix(0xb3b0a8, 0x6b6153, (streak ? 0.45 : 0.3) + r() * 0.15, j * (1 - 0.55 * Math.pow(d, 0.7)))],
          [f, mix(0x6b6153, 0x3f392f, 0.5, j * (1 - 0.45 * Math.pow(d, 0.7)))]];
        for (const [h, c] of rows) { P.push(x, h, -y); col.setHex(c); C.push(col.r, col.g, col.b); }
      }
      // quatre sommets par colonne (haut → bas), M colonnes ; faces tournées vers le centre (sens du contour)
      const I: number[] = []; for (let m = 0; m < M - 1; m++) for (let i = 0; i < 3; i++) { const a = m * 4 + i, b = a + 4; I.push(a, b, b + 1, a, b + 1, a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); out.push(whiteUv(indexed(g)));
      // luminaire en caisson tous les 6 m, sous le couronnement, là où la paroi est assez haute
      const mx = (xa + xb) / 2, my = (ya + yb) / 2, nx = -uy, ny = ux;
      if (k % 3 === 1 && floorAt(mx) < top - 2.6) out.push(paint(box(0.9, 0.14, 0.12).rotateY(Math.atan2(uy, ux)).translate(mx + nx * 0.07, top - 1.0, -(my + ny * 0.07)), 0xe9eef2));
    }
  };
  // contour parcouru pour que la face de chaque mur regarde vers l'intérieur
  wall(x1, y1, x0, y1); wall(x0, y1, x0, y0); wall(x0, y0, x1, y0); wall(x1, y0, x1, y1);
  // chaussée : bandes de 3 m qui suivent la pente, asphalte sombre, lignes blanches de rive et axe en tirets, caniveau à feuilles
  for (let x = x0; x < x1 - 0.01; x += 3) {
    const xb = Math.min(x1, x + 3), fa = floorAt(x), fb = floorAt(xb);
    const g = new THREE.BufferGeometry(), P = [x, fa, -y0, xb, fb, -y0, xb, fb, -y1, x, fa, -y0, xb, fb, -y1, x, fa, -y1];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); out.push(paint(g, tone(0x34363a, 0.9 + r() * 0.15)));
    const ln = (yy: number, w: number, c: number, dash: boolean) => { if (dash && Math.round((x - x0) / 3) % 2) return;
      const q = new THREE.BufferGeometry(), a = fa + 0.01, b = fb + 0.01, Q = [x, a, -(yy - w), xb, b, -(yy - w), xb, b, -(yy + w), x, a, -(yy - w), xb, b, -(yy + w), x, a, -(yy + w)];
      q.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); q.computeVertexNormals(); out.push(paint(q, c)); };
    ln(y0 + 1.0, 0.07, 0xc9c7bf, false); ln(y1 - 1.0, 0.07, 0xc9c7bf, false); ln((y0 + y1) / 2, 0.06, 0xbdbab2, true);
    ln(y0 + 0.35, 0.3, 0x3c3426, false);
  }
  // bouche du tunnel, au fond à l'ouest : rectangle noir dans le mur, linteau de béton
  const fw = floorAt(x0), mid = (y0 + y1) / 2, ow = (y1 - y0) - 1.6;
  out.push(paint(box(0.05, Math.min(4.4, top - fw - 0.6), ow, x0 + 0.04, fw + Math.min(4.4, top - fw - 0.6) / 2, -mid), 0x07080a));
  out.push(paint(box(0.4, 0.5, ow + 0.4, x0 + 0.2, fw + 4.65, -mid), 0x8f8c85));
  // glissières Jersey (4 m) sur les quatre bords, à TRENCH_J - TRENCH_JW du vide (axe) : les longues courent jusqu'aux coins
  // extérieurs, les courtes s'appuient contre elles (coins fermés). Parcours tel que +z local regarde vers l'extérieur
  // (éraflures côté promenade) ; main courante au nord.
  const jRun = (ax: number, ay: number, bx: number, by: number, rail: boolean) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 4)), h = Math.atan2(by - ay, bx - ax);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = groundAt(x, y);
      const j = jersey(L / n - 0.03, 0.9 + r() * 0.12, r() * 6.28); j.applyMatrix4(T(x, z, y, h)); out.push(j);
      if (r() < 0.5) out.push(paint(box(0.5 + r() * 1.4, 0.025, 0.02, (r() - 0.5) * 2, 0.35 + r() * 0.15, 0.175).applyMatrix4(T(x, z, y, h)), 0x6f6a62));   // éraflure grise
      if (rail) { out.push(paint(box(0.05, 0.42, 0.05, -L / n / 2 + 0.2, 1.02, 0).applyMatrix4(T(x, z, y, h)), 0x9aa0a3)); out.push(paint(box(L / n, 0.05, 0.05, 0, 1.22, 0).applyMatrix4(T(x, z, y, h)), 0x9aa0a3)); }
    }
  };
  const J = TRENCH_J, o = TRENCH_J - TRENCH_JW, e = o - TRENCH_JW;
  jRun(x1 + J, y1 + o, x0 - J, y1 + o, true); jRun(x0 - J, y0 - o, x1 + J, y0 - o, false);
  jRun(x1 + o, y0 - e, x1 + o, y1 + e, false); jRun(x0 - o, y1 + e, x0 - o, y0 - e, false);
}
/** Tag rouge sur la glissière côté promenade (photo du 21 nov. 2026) : centre, normale ; case 2 de l'atlas des tags. */
export function trenchTag(): [THREE.Vector3, THREE.Vector3] | null {
  if (!TRENCH) return null;
  const x = TRENCH.x0 + (TRENCH.x1 - TRENCH.x0) * 0.62, y = TRENCH.y1 + TRENCH_J - TRENCH_JW + 0.2;
  return [new THREE.Vector3(x, groundAt(x, y) + 0.42, -y), new THREE.Vector3(0, 0.25, -1).normalize()];
}

// ---------- Contenu des chantiers, blocs de pierre ----------
// T252 : palette à semelles (le jour passe dessous) et plateau ; charges aux arêtes abattues, en lits ou salies vers le bas
const pallet = (x: number, y: number, h: number, load: number, out: THREE.BufferGeometry[], r: () => number) => {
  const z = groundAt(x, y), m = T(x, z, y, h), parts: THREE.BufferGeometry[] = [];
  for (const zz of [-0.35, 0, 0.35]) parts.push(paint(box(1.2, 0.1, 0.1, 0, 0.05, zz), 0x6e5538));
  parts.push(paint(box(1.2, 0.03, 0.8, 0, 0.115, 0), tone(0xa88a62, 0.85 + r() * 0.2)));
  if (load === 1) { // pavés de granit en trois lits, cerclés
    parts.push(paint(biseau(1.1, 0.5, 0.74, 0.03, 0, 0.38, 0, 0), tone(0x8b8a86, 0.9 + r() * 0.15)));
    for (const yl of [0.3, 0.465]) parts.push(paint(box(1.105, 0.012, 0.745, 0, yl, 0), 0x4b4a47));
    for (const sx of [-0.3, 0.3]) parts.push(paint(box(0.035, 0.52, 0.77, sx, 0.39, 0), 0x23272b));
  } else if (load === 2) { // sac de sable blanc (« big bag ») : toile aux arêtes rondes, salie vers le bas, quatre sangles de levage
    parts.push(paint(biseau(0.95, 0.82, 0.78, 0.11, 0, 0.54, 0, 0.05), yy => mix(0xb5b0a2, 0xe0ddd3, (yy - 0.15) / 0.45)), paint(box(0.5, 0.02, 0.42, 0, 0.955, 0), 0xc4c0b3));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(paint(box(0.05, 0.2, 0.05, sx * 0.34, 1.0, sz * 0.26), 0x2f5d9a));
  } else if (load === 3) { // bordures de granit de rechange, croisées
    for (let k = 0; k < 4; k++) parts.push(paint(biseau(1.15, 0.13, 0.26, 0.03, 0, 0.2 + k * 0.135, (k % 2 - 0.5) * 0.3, 0), tone(0xb7b2a6, 0.86 + r() * 0.16)));
  }
  for (const g of parts) out.push(g.applyMatrix4(m));
};
// T252 : tas de granulats bosselé (un cône à neuf pans se lisait comme une pyramide) : calotte à sommets déplacés par un
// tirage fixe, normales lissées pour la lumière cuite, plus sombre et humide au pied, grain de teinte par sommet
const heap = (x: number, y: number, rad: number, ht: number, c: number, out: THREE.BufferGeometry[]) => {
  const g0 = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2); g0.deleteAttribute('uv'); g0.deleteAttribute('normal');
  const g = mergeVertices(g0, 1e-4), p = g.attributes.position, z = groundAt(x, y), alea = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + x * 7.3 + y * 3.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), k = py > 0.99 ? 1 : 0.8 + 0.4 * alea(Math.round(Math.atan2(pz, px) * 20), Math.round(py * 20));
    p.setXYZ(i, x + px * rad * k, z - 0.04 + Math.pow(py, 0.85) * ht * (0.9 + 0.2 * alea(Math.round(px * 50), Math.round(pz * 50))), -y + pz * rad * 0.8 * k); }
  g.computeVertexNormals();
  out.push(paint(g, (yy, xx) => tone(mix(tone(c, 0.68), c, (yy - z) / (ht * 0.7)), 0.93 + 0.14 * alea(Math.round(xx * 40), Math.round(yy * 40)))));
};
const cone = (x: number, y: number, out: THREE.BufferGeometry[]) => {
  const z = groundAt(x, y); out.push(paint(box(0.36, 0.03, 0.36, x, z + 0.015, -y), 0x2a2a2c), paint(cyl(0.035, 0.15, 0.5, 6, x, z + 0.28, -y), 0xe0662a), paint(cyl(0.077, 0.107, 0.12, 6, x, z + 0.3, -y), 0xeeeeea));
};
/** Mini-pelles (T297, dessinées par decor/pelle.ts dans le maillage des ornements) : place, cap des chenilles, angle de la tourelle,
 *  portée et hauteur du godet. Son godet est posé sur le tas de granulats. */
export const PELLES: { x: number; y: number; h: number; tourne: number; portee: number; zg: number }[] = [
  ...CHANTIERS.filter(([x0, x1, y0, y1]) => (x1 - x0) * (y1 - y0) > 220).map(([x0, x1, y0, y1]) => {
    const dx = 0.15 * (x1 - x0 - 1.8), dy = -0.15 * (y1 - y0 - 1.8);
    return { x: x0 + 0.9 + 0.6 * (x1 - x0 - 1.8), y: y0 + 0.9 + 0.45 * (y1 - y0 - 1.8), h: 0.6, tourne: Math.atan2(dy, dx) - 0.6, portee: Math.hypot(dx, dy) - 0.55, zg: 0.6 };
  })];
function contents(out: THREE.BufferGeometry[]): void {
  const r = rng(23);
  trenchParts(out);
  CHANTIERS.forEach(([x0, x1, y0, y1], i) => {
    const w = x1 - x0, hgt = y1 - y0, at = (u: number, v: number): [number, number] => [x0 + 0.9 + u * (w - 1.8), y0 + 0.9 + v * (hgt - 1.8)];
    if (w < 3.6 || hgt < 2.6) { const [x, y] = at(0.5, 0.5); cone(x, y, out); return; }   // petite emprise : un cône
    const [hx, hy] = at(0.75, 0.3); heap(hx, hy, Math.min(1.5, w * 0.2), 0.8, i % 2 ? 0xb9a27a : 0x8f8a80, out);
    let [px, py] = at(0.25, 0.75); pallet(px, py, 0.1 + r(), 1, out, r);
    [px, py] = at(0.3, 0.2); pallet(px, py, r() * 3, 2, out, r);
    if (w * hgt > 120) { [px, py] = at(0.55, 0.8); pallet(px, py, r() * 3, 3, out, r); }
    for (let k = 0; k < 3; k++) { const [cx, cy] = at(0.1 + k * 0.08, 0.05); cone(cx, cy, out); }
  });
  for (const [x, y] of STONE_BLOCKS) { const z = groundAt(x, y), s = STONE_HALF * 2, k = 0.9 + r() * 0.1;   // T252 : arêtes abattues, pied sali
    out.push(paint(biseau(s, s, s, 0.07, x, z + s / 2, -y, 0.03), yy => mix(tone(0xd9d0bd, k * 0.74), tone(0xd9d0bd, k), (yy - z) / 0.4)), paint(box(s + 0.02, 0.03, s + 0.02, x, z + 0.02, -y), tone(0x6f6a60, k))); }
}

// ---------- Fermetures des quatre ouvertures (T33a) ----------
// Positions et collisions : shared/world.ts (CLOSURE_BOXES, GATE). Tout est fixe et va dans les deux maillages du décor
// temporaire (aucun draw call de plus), sauf les deux lisses des barrières levantes (un maillage instancié, gateArms).
const RED = 0xc5372c, WHITE = 0xe8e6df, IRON = 0x1d2523, GOLD = 0xc8a445;
// Séparateur de voie en plastique lesté, module de longueur len le long de x local, rouge ou blanc, pied sali. Dessus et flancs des deux côtés (face arrière en symétrie), 16 triangles par module.
function separator(len: number, c: number): THREE.BufferGeometry {
  const pr = [[-0.07, 0.78], [0.07, 0.78], [0.09, 0.62], [0.24, 0.1], [0.24, 0]], l = (len - 0.05) / 2, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let k = 0; k < 4; k++) { const [z0, y0] = pr[k], [z1, y1] = pr[k + 1], d = Math.hypot(z1 - z0, y1 - y0), b = pos.length / 3;
    pos.push(-l, y0, z0, l, y0, z0, l, y1, z1, -l, y1, z1); for (let q = 0; q < 4; q++) nor.push(0, (z1 - z0) / d, (y0 - y1) / d); idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    // face arrière : profil symétrique (z → -z), enroulement inversé, de sorte qu'un séparateur vu de dos reste plein
    if (k === 0) continue;   // le dessus ne se voit que d'en haut
    const b2 = pos.length / 3; pos.push(-l, y0, -z0, l, y0, -z0, l, y1, -z1, -l, y1, -z1); for (let q = 0; q < 4; q++) nor.push(0, (z1 - z0) / d, -(y0 - y1) / d); idx.push(b2, b2 + 1, b2 + 2, b2, b2 + 2, b2 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return paint(g, y => y < 0.09 ? mix(c, 0x5a5348, 0.6) : y > 0.7 ? mix(c, 0xffffff, 0.15) : c);
}
// Ligne de séparateurs de (x0, y0) à (x1, y1) ; le flanc visible est à droite du sens de parcours (comme les pictogrammes de herasLine).
function sepLine(x0: number, y0: number, x1: number, y1: number, seed: number, out: THREE.BufferGeometry[]): void {
  const r = rng(seed), L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 1.2)), h = Math.atan2(y1 - y0, x1 - x0);
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    out.push(separator(L / n, k % 2 ? WHITE : RED).applyMatrix4(T(x, groundAt(x, y), y, h + (r() - 0.5) * 0.06))); }
}
// Sens interdit (disque rouge à barre blanche, sans texte) sur poteau lesté ; la face regarde le cap h.
function noEntry(x: number, y: number, h: number, out: THREE.BufferGeometry[], top = 2.15): void {
  const m = T(x, groundAt(x, y), y, h), disc = (c: number, dx: number, ry: number) => paint(new THREE.CircleGeometry(0.36, 12).rotateY(ry).translate(dx, top, 0), c);
  const parts = [paint(box(0.42, 0.09, 0.42, 0, 0.045, 0), 0x2b2c2e), paint(tubeY(top + 0.32, 0.032, 0, (top + 0.32) / 2, 0), 0x8f9497),
    disc(RED, 0.05, Math.PI / 2), disc(0xa9adaf, 0.04, -Math.PI / 2), paint(box(0.014, 0.125, 0.54, 0.058, top, 0), WHITE)];
  for (const g of parts) out.push(g.applyMatrix4(m));
}
// Barrières d'une ouverture : une armoire à chaque pied de lisse et l'îlot central. Repère local : x en travers, +z côté
// place ; h : cap qui tourne ce côté vers la place.
function barriere(x: number, y: number, h: number, pivot: number, out: THREE.BufferGeometry[]): void {
  const c = Math.cos(h), s = Math.sin(h);
  for (const sx of [-1, 1]) {
    const m = T(x + c * sx * pivot, 0, y + s * sx * pivot, h);   // armoire : socle, coffre, capot orange, feu
    for (const g of [paint(box(0.5, 0.06, 0.6, 0, 0.03, 0), 0x77756f), paint(box(0.36, 1.06, 0.46, 0, 0.59, 0), 0xd9d7cf), paint(box(0.4, 0.05, 0.5, 0, 1.14, 0), 0xe0662a), paint(box(0.1, 0.12, 0.1, 0, 1.22, 0), 0xf0a020)]) out.push(g.applyMatrix4(m));
  }
  // îlot : bordure béton, fourches où reposent les lisses, balise rayée et pictogramme travaux tournés vers la place
  const m = T(x, 0, y, h), parts = [paint(box(0.56, 0.2, 1.06, 0, 0.1, 0), 0xbdbab1), paint(tubeY(1.9, 0.03, 0, 1.15, 0.36), 0x8f9497)];
  for (const sx of [-1, 1]) parts.push(paint(tubeY(0.78, 0.028, sx * 0.17, 0.59, 0), 0x8f9497), paint(box(0.07, 0.1, 0.2, sx * 0.17, 0.95, 0), 0x3a3c3f));
  for (let k = 0; k < 5; k++) parts.push(paint(box(0.16, 0.2, 0.05, 0, 0.3 + k * 0.2, 0.5), k % 2 ? WHITE : RED));
  parts.push(twoSided(inCell(new THREE.PlaneGeometry(0.62, 0.62).translate(0, 1.85, 0.4), 'works', true)));
  for (const g of parts) out.push(g.applyMatrix4(m));
}
// Rue Royale : emprise de chantier de chaque côté (séparateurs, clôture, tas, palette), armoires des barrières, îlot central.
function closureNorth(out: THREE.BufferGeometry[]): void {
  const r = rng(71), Y = GATE.y;
  for (const sx of [-1, 1]) {
    const lo = sx > 0 ? GATES[0].pivot + 0.4 : -EDGE.royaleHalf + 0.1, hi = sx > 0 ? EDGE.royaleHalf - 0.1 : -GATES[0].pivot - 0.4, mid = (lo + hi) / 2;
    sepLine(lo, Y - 0.15, hi, Y - 0.15, 5 + sx, out);
    herasLine(lo - 0.1, Y + 0.6, hi + 0.1, Y + 0.6, 60 + sx, 2, 0.5, out);   // parcourue vers l'est : pictogrammes vers la place
    heap(mid + sx * 0.9, Y + 1.2, 0.75, 0.8, sx > 0 ? 0xb9a27a : 0x8f8a80, out); pallet(mid - sx * 1.1, Y + 1.15, 0.1, sx > 0 ? 1 : 2, out, r);
  }
  barriere(0, Y, 0, GATES[0].pivot, out);
}
// Pont : séparateurs, clôture et sens interdit de part et d'autre des deux barrières. B1246 : porte ouverte, chaque côté glisse d'un bloc
// hors du pont (portail.ts) ; rien d'autre derrière, un tas ou une pelle ne s'écarteraient pas.
function closureSouth(out: THREE.BufferGeometry[]): void {
  const B = EDGE.bridgeHalf, Y = -168.85, lo = GATES[1].pivot + 0.3;
  for (const s of [1, -1]) {
    let k = out.length;
    // parcourues vers l'ouest : pictogrammes vers la place
    const [a, b] = s > 0 ? [B - 0.1, lo] : [-lo, -B + 0.1], [c, d] = s > 0 ? [B - 0.2, lo] : [-lo, -B + 0.2];
    sepLine(a, Y, b, Y, s > 0 ? 9 : 10, out); herasLine(c, Y - 0.75, d, Y - 0.75, s > 0 ? 77 : 78, 3, 0.3, out); noEntry(s * 9.5, Y - 0.4, Math.PI / 2, out);
    for (; k < out.length; k++) out[k].userData.cloture = s;
  }
  barriere(0, GATES[1].y, Math.PI, GATES[1].pivot, out);
}
/** Fer de lance d'une pointe de la grille est (échelle `k`), pied à y = 0 : collet évasé, puis lame, un ton par pan. */
export function ferDeLance(k: number): THREE.BufferGeometry[] {
  const TONS = [0xf8d977, 0xb98a2a, 0x9a6f1e, 0xe2b548], bas = 0.07 * k, haut = 0.26 * k, r = 0.04 * k, tour = (j: number): [number, number] => [Math.cos(j * Math.PI / 2) * r * 0.6, Math.sin(j * Math.PI / 2) * r];
  return TONS.map((ton, j) => {
    const [ax, az] = tour(j), [bx, bz] = tour(j + 1), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, ax, bas, az, bx, bas, bz, 0, haut, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(8).fill(0), 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals();
    return paint(g, y => y > bas + 0.01 ? 0xfff3c4 : ton);
  });
}
/** B554 : au dos du mur des Tuileries, la caméra voyait le sol lointain gris et nu, entre la face du mur et le jardin peint. Une bande de
 *  stabilisé, sombre au pied du mur, 4 cm au-dessus de lui et 2 cm sous le sol de la place et du paquet du jardin. */
export function solJardin(): THREE.BufferGeometry {
  const [x0, x1, y0, y1] = [106.3, 118, -150, 150];
  return paint(new THREE.PlaneGeometry(x1 - x0, y1 - y0, 3, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -0.02, -(y0 + y1) / 2), (_y, x) => x < x0 + 0.1 ? 0x5f5542 : 0xa3946f);
}
// Grille des Tuileries, fermée : soubassement de pierre et barreaux à fers de lance dorés de part et d'autre, portail central
// à deux vantaux plus haut (cintré), montants dorés. Dans le plan du mur de soutènement (x = bord du monde).
function closureEast(out: THREE.BufferGeometry[]): void {
  const X = 106.3, H = EDGE.gateHalf, G = 3.1, add = (g: THREE.BufferGeometry, c: number) => out.push(paint(g, c));
  // B531 : fers de lance comme ceux de la grille lointaine (`GRILLE`, decor/bords.ts) : lame effilée à quatre pans et collet étroit,
  // facettes claires et sombres peintes (le matériau n'est pas éclairé) ; `k` : 1 barreaux, 1,2 vantaux, 2 poteaux, 3 montants
  const tip = (y: number, z: number, k = 1) => { for (const g of ferDeLance(k)) out.push(g.translate(X, z, -y)); };
  out.push(solJardin());
  for (const s of [-1, 1]) {
    let vantail = out.length;
    const y0 = s * G, y1 = s * H, mid = (y0 + y1) / 2, len = H - G;
    add(box(0.42, 0.5, len, X, 0.25, -mid), 0xcbbd9c); add(box(0.48, 0.06, len, X, 0.53, -mid), 0xb9aa88);
    for (const z of [0.82, 2.78]) add(box(0.05, 0.07, len, X, z, -mid), IRON);
    for (let y = G + 0.3; y < H - 0.1; y += 0.25) { add(tubeY(2.5, 0.016, X, 1.8, -s * y), IRON); tip(s * y, 3.05); }
    for (let k = 1; k <= 3; k++) { const y = s * (G + k * len / 4); add(box(0.13, 3.0, 0.13, X, 2.05, -y), IRON); tip(y, 3.55, 2); }
    // montant du portail et vantail
    add(box(0.32, 4.4, 0.32, X, 2.2, -y0), IRON); add(box(0.4, 0.1, 0.4, X, 4.42, -y0), GOLD); tip(y0, 4.47, 3);
    vantail = out.length;
    for (let y = 0.2; y < G - 0.2; y += 0.19) { const top = 3.25 + 0.75 * Math.cos(y / G * Math.PI / 2); add(tubeY(top - 0.15, 0.018, X, (top + 0.15) / 2, -s * y), IRON); tip(s * y, top, 1.2); }
    for (const z of [0.2, 1.15, 3.05]) add(box(0.06, 0.09, G - 0.16, X, z, -s * G / 2), IRON);
    add(box(0.1, 3.9, 0.1, X, 2.05, -s * 0.07), IRON);
    if (s > 0) add(box(0.12, 0.26, 0.34, X - 0.03, 1.15, 0), GOLD);   // serrure
    for (; vantail < out.length; vantail++) out[vantail].userData.vantail = s;
  }
}
// Avenue : autocar et camionnette en travers (T297 : decor/engins.ts), séparateurs autour, sens interdit dans l'intervalle.
function closureWest(out: THREE.BufferGeometry[]): void {
  barriere(GATES[2].x, GATES[2].y, Math.PI / 2, GATES[2].pivot, out);
  sepLine(SEP_W, BUS.y + BUS.hh + 0.05, SEP_W, SEP_END - 0.05, 32, out);
  sepLine(-WORLD.halfW + 0.05, SEP_END - 0.25, SEP_W - 0.3, SEP_END - 0.25, 34, out);   // bouchon, face à la place
  sepLine(SEP_W, -SEP_END + 0.05, SEP_W, VAN.y - VAN.hh - 0.05, 33, out);
  sepLine(SEP_W - 0.3, -SEP_END + 0.25, -WORLD.halfW + 0.05, -SEP_END + 0.25, 35, out);
  noEntry(SEP_W + 0.6, GATES[2].y, 0, out);
}
let tempMat: THREE.MeshBasicMaterial | null = null;
/** (T323) Le grillage n'est plus coupé à une opacité fixe : son opacité, celle des niveaux de `GRILLAGE`, choisit combien
 *  d'échantillons du pixel il couvre (alpha to coverage, comme les feuilles des arbres), décalée d'un pixel à l'autre sur un carré
 *  de deux pixels pour que quatre échantillons donnent seize paliers. Le seuil de découpe (uniforme) distingue le décor de la
 *  place (0,02) des feuillages qu'un paquet de zone dérive de ce matériau (`SEUIL_ZONE` : découpe nette, inchangée), sans
 *  programme de plus. */
export const SEUIL = 0.02, SEUIL_ZONE = 0.5;
export function couvrirGrillage(sh: { fragmentShader: string }): void {
  const a = '#include <alphatest_fragment>'; if (!sh.fragmentShader.includes(a)) throw new Error('grillage : point d’accroche absent');
  sh.fragmentShader = sh.fragmentShader.replace(a, `if (alphaTest > 0.25) diffuseColor.a = step(alphaTest, diffuseColor.a);
  else diffuseColor.a += 0.16 * fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))) - 0.06;
  if (diffuseColor.a < 0.1) discard;`);
}
const material = () => { if (!tempMat) { tempMat = new THREE.MeshBasicMaterial({ map: fenceTexture(), vertexColors: true, alphaTest: SEUIL, alphaToCoverage: true });
  tempMat.onBeforeCompile = couvrirGrillage; tempMat.customProgramCacheKey = () => 'grillage';
  tempMat.userData.chantier = true; tempMat.userData.seuilZone = SEUIL_ZONE; tempMat.name = 'ajoure'; } return tempMat; };   // `chantier` : teinte du monde, la nuit et à Noël (T254, `decor/nuit.ts`) ; `ajoure` : nom qu'un paquet de zone reprend (T271)
/** Lisses des barrières levantes (rue Royale, pont, avenue) : géométrie d'une lisse, même matériau que le décor
 *  temporaire. update() relit la levée courante (GATE_LIFT, shared/world.ts) et ne touche aux matrices que si elle a changé. */
function lisseGeo(): THREE.BufferGeometry {
  const L = GATES[0].pivot - 0.22, n = 10, parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) parts.push(paint(box(L / n, 0.13, 0.07, (k + 0.5) * L / n, 0, 0), k % 2 ? WHITE : RED));
  parts.push(paint(box(0.7, 0.2, 0.12, -0.28, 0, 0), 0x3a3c3f));   // contrepoids
  for (const s of [1, -1]) parts.push(paint(new THREE.CircleGeometry(0.22, 12).rotateY(s > 0 ? 0 : Math.PI).translate(L * 0.5, -0.03, s * 0.036), RED),
    paint(new THREE.CircleGeometry(0.1, 10).rotateY(s > 0 ? 0 : Math.PI).translate(L * 0.5, -0.03, s * 0.042), WHITE));
  return bakeLight(mergeGeometries(parts)!);
}
/** Reporte la levée de chaque lisse dans le maillage des chantiers, où elles commencent au sommet `de`. */
function leverLisses(hote: THREE.BufferGeometry, de: number, lisse: THREE.BufferGeometry): () => void {
  const L = GATES[0].pivot - 0.22, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), size = new THREE.Vector3(), shown = GATE_LIFT.map(() => -1);
  return () => GATE_LIFT.forEach((l, arm) => { if (l === shown[arm]) return; shown[arm] = l;
    // la lisse part de son armoire vers l'îlot ; plus courte à l'avenue
    const g = GATES[arm >> 1], sg = arm & 1 ? 1 : -1, rx = g.ny * sg, ry = -g.nx * sg;
    e.set(0, Math.atan2(-ry, -rx), l * l * (3 - 2 * l) * 1.4, 'YXZ'); m.compose(p.set(g.x + rx * g.pivot, 0.98, -(g.y + ry * g.pivot)), q.setFromEuler(e), size.set((g.pivot - 0.22) / L, 1, 1));
    ecrireBloc(hote, de + arm * lisse.attributes.position.count, lisse, m); });
}

// ---------- Assemblage ----------
// Éclairage cuit dans les couleurs de sommets : ciel + soleil d'été de T36 (direction de soleil.ts), réglé à l'œil pour
// rendre comme les objets voisins en Lambert. Les plans minces (grillage, bâches, panneaux) ont une copie retournée.
const SUN = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize();
function bakeLight(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.attributes.normal, c = g.attributes.color, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { const k = lumiereJour(v.fromBufferAttribute(n, i));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * 0.99, c.getZ(i) * k * 0.97); }
  return g;
}
const lumiereJour = (n: THREE.Vector3) => 0.34 + 0.05 * n.y + 0.42 * Math.max(0, n.dot(SUN));
/** Tout le décor fixe temporaire et les lisses des barrières levantes, en un maillage (T390 : deux moitiés et les lisses à part avant ;
 *  les trois étaient presque toujours en vue ensemble), un matériau sans lumière par pixel. `gabarit` : une lisse instanciée, invisible,
 *  gardée dans la scène parce qu'un paquet de zone y prend la forme instanciée de ce matériau ; `update()` relit la levée des barrières.
 *  Les clôtures Heras ne reçoivent donc pas l'ombre dynamique du joueur : essayé en Lambert dans un maillage à part
 *  (revue D-6, 18 déc.), +2 à +6 % de temps d'image sur les vues des chantiers, de la place et oblique ; abandonné. */
export function chantiers(): { mesh: THREE.Mesh; gabarit: THREE.InstancedMesh; update(): void } {
  const parts: THREE.BufferGeometry[] = [];
  CHANTIERS.forEach((c, i) => herasRect(c, 40 + i * 11, parts));
  HERAS_LINES.forEach(([x0, y0, x1, y1], i) => herasLine(x1, y1, x0, y0, 90 + i * 7, i === 0 ? 4 : 0, i === 0 ? 0.15 : 0, parts));   // parcourues à l'envers : pictogrammes vers la place
  contents(parts);   // la tranchée est construite dans contents, une seule fois
  closureNorth(parts); closureSouth(parts); closureEast(parts); closureWest(parts); for (const g of GATES.slice(3)) barriere(g.x, g.y, -Math.PI / 2, g.pivot, parts);   // ouvertures fermées (T33a)
  parts.forEach(bakeLight);
  const lisse = lisseGeo(), fixes = parts.length; for (const _ of GATE_LIFT) parts.push(lisse);
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, material()), geo = mesh.geometry; mesh.name = 'chantiers'; mesh.matrixAutoUpdate = false;
  const jour = geo.attributes.color; let noel: THREE.BufferAttribute | null = null;   // T435 : recuit sous la lune à la première visite de Noël
  suivreRenvois(monde => { geo.setAttribute('color', monde === 'noel' ? noel ??= cuireHiverChantier(geo, n => { const k = lumiereJour(n); return [k, k * 0.99, k * 0.97]; }) : jour); });
  let de = 0;
  for (const g of parts.slice(0, fixes)) {
    const n = g.attributes.position.count, s = g.userData.vantail as number | undefined;
    if (s) VANTAUX.push({ geo, de, n, s, pos: new Float32Array(g.attributes.position.array), nor: new Float32Array(g.attributes.normal.array) });
    const c = g.userData.cloture as number | undefined, p = CLOTURES[CLOTURES.length - 1];
    if (c) { if (p?.geo === geo && p.s === c) p.n += n; else CLOTURES.push({ geo, de, n, s: c, pos: null }); }
    de += n;
  }
  const gabarit = new THREE.InstancedMesh(lisse, mesh.material, 1); gabarit.name = 'ouv-lisses'; gabarit.visible = false;
  const update = leverLisses(geo, de, lisse); update();
  return { mesh, gabarit, update };
}

// ---------- Barrière Vauban (mobilier renversable d'index 4) ----------
/** Barrière de 2,2 m le long de x local : cadre tubulaire, barreaux, pieds plats, crochets ; galvanisé terne. */
export function vaubanGeo(): THREE.BufferGeometry {
  const L = VAUBAN_HALF * 2 - 0.2, G = 0x9da2a5, Gd = 0x80868a, parts: THREE.BufferGeometry[] = [];
  parts.push(paint(tubeX(L, 0.022, 0, 1.08, 0), G), paint(tubeX(L, 0.02, 0, 0.2, 0), G));
  for (const x of [-L / 2, L / 2]) parts.push(paint(tubeY(1.08, 0.024, x, 0.56, 0), G), paint(box(0.05, 0.025, 0.62, x, 0.012, 0), Gd), paint(tubeX(0.12, 0.016, x + Math.sign(x) * 0.08, 0.9, 0), Gd));
  for (let k = 1; k < 14; k++) parts.push(paint(tubeY(0.86, 0.011, -L / 2 + L * k / 14, 0.64, 0), G));
  return mergeGeometries(parts)!;
}
