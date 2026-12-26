// T361 : le lieu tel que le jeu le monte, sans navigateur, pour les règles de `regles.mjs`. Rien ici ne dépend d'un lieu : le paquet
// est lu par le catalogue (`ZONES`), ouvert dans le monde du jeu, peuplé comme `zones/zones.ts` le fait, puis mis à plat sur une grille.
import { foot } from '../../src/tuning';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import * as Lieux from '@shared/lieux';
import { boxU, boxV, fermerZone, GRILLE, halfX, halfY, ouvrirZone, PORTE_MIN, staticGap, STATICS, stepClosures } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { asseoir } from '@shared/comportements/assis';
import { garer, peupler } from '@shared/comportements/vie-zones';
import { siegesDe } from '@shared/siege';
import { OSM_REF } from '@shared/map-data';
import { deBase64, decompresser, lirePaquet, MODELES_PLACE } from '../../src/zones/paquet';
import { buildLointain } from '../../src/lointain';
import { Decor } from '../../src/decor/contexte';
import { materiauxPalais, palais } from '../../src/decor/palais';
import { SH } from '../../src/soleil';

export const PAS = 0.25, DT = 1 / 60;
/** T385 : lieux construits que le jeu n'ouvre pas encore (`horsJeu` de la fiche) : contrôlés comme les autres, absents de `ZONES`. */
export const HORS_JEU = 'HORS_JEU' in Lieux ? Lieux.HORS_JEU : [];
const DOSSIER = path.resolve(import.meta.dirname, '../../public/zones');

/** Catalogue et paquet d'un lieu, lus comme la page les lit. */
export async function charger(nom) {
  const cat = [...ZONES, ...HORS_JEU].find(z => z.nom === nom);
  if (!cat) throw new Error(`lieu inconnu : ${nom} (catalogue : ${[...ZONES, ...HORS_JEU].map(z => z.nom).join(', ')})`);
  const fichier = path.join(DOSSIER, nomPaquet(cat));
  const texte = fs.readFileSync(fichier, 'utf8');
  const brut = await decompresser(deBase64(texte));
  return { cat, paquet: lirePaquet(brut.slice(), cat, texte.length), relire: () => lirePaquet(brut.slice(), cat, texte.length) };
}

// faux canevas : le lointain et les palais de la place se construisent sans navigateur (leurs textures ne sont pas lues ici)
function faussePage() {
  const g = new Proxy({}, { get: (_t, k) => k === 'getImageData' || k === 'createImageData' ? (_x, _y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) })
    : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
  return { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => g, addEventListener() {} }) };
}
let pieces = null, noms = null;
/** Les noms de tout ce que la place pose : ces pièces, et ceux écrits dans sa source (les images des massifs ne se montent qu'avec
 *  les arbres de la page). */
export function nomsPlace() {
  place();
  const src = path.resolve(import.meta.dirname, '../../src');
  const source = [...fs.readdirSync(path.join(src, 'decor')).filter(f => f.endsWith('.ts')).map(f => path.join('decor', f)), 'lointain.ts'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  return new Set([...noms, ...[...source.matchAll(/\.name = '([^']+)'/g)].map(m => m[1])]);
}
/** Les pièces de la place autour des sorties (lointain et palais), dans la scène du jeu : [nom, géométrie en repère du monde]. */
export function place() {
  if (pieces) return pieces;
  const avant = { document: globalThis.document, location: globalThis.location };
  globalThis.document = faussePage(); globalThis.location = { search: '' };
  try {
    const scene = new THREE.Scene();
    buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
    const d = new Decor(new THREE.Scene(), null);
    d.skyTex = new THREE.CanvasTexture(document.createElement('canvas')); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize();
    materiauxPalais(d); palais(d);
    pieces = [];
    noms = new Set();
    for (const s of [scene, d.scene]) { s.updateMatrixWorld(true); s.traverse(o => {
      noms.add(o.name);
      // le panorama peint n'est pas une pièce posée au sol
      if (!o.isMesh || o.isInstancedMesh || o.name === 'lointain-panorama') return;
      pieces.push({ nom: o.name, geo: o.matrixWorld.equals(new THREE.Matrix4()) ? o.geometry : o.geometry.clone().applyMatrix4(o.matrixWorld) });
    }); }
  } finally { Object.assign(globalThis, avant); }
  return pieces;
}

/** Ouvre la zone dans le monde du jeu (mêmes appels que `zones/zones.ts`), y pose sa vie, et rend ce qui arrête un marcheur. */
export function monter(cat, paquet) {
  const sim = paquet.sim;
  const sieges = siegesDe(sim, paquet.vie, paquet.inst), assis = asseoir(sim, paquet.vie, paquet.inst);
  const solidesPaquet = sim.solides.slice();
  const garees = garer(sim, paquet.vie, cat);
  const peuple = peupler(sim, paquet.vie, cat);
  ouvrirZone(sim, cat.porte); for (let i = 0; i < 90; i++) stepClosures([], DT);
  // copies : les lisses et le portail changent leurs boîtes en se refermant
  const statics = STATICS.map(s => ({ ...s }));
  if (cat.porte >= 0) PORTE_MIN[cat.porte] = 0; else GRILLE.min = 0;
  fermerZone(cat.nom, cat.porte); for (let i = 0; i < 150; i++) stepClosures([], DT);
  return { sim, sieges, assis, garees, peuple, statics, solidesPaquet };
}

/** Grille d'un quart de mètre sur la boîte de l'aire, élargie vers la place de quoi partir de chez elle. */
export function grille(cat, sim) {
  const dedans = [cat.x - cat.nx * 3, cat.y - cat.ny * 3];
  const ex = b => (b.ca === undefined ? b.hw : halfX(b)), ey = b => (b.ca === undefined ? b.hh : halfY(b));
  const xs = sim.aire.flatMap(b => [b.x - ex(b), b.x + ex(b)]).concat(dedans[0] - 3, dedans[0] + 3), ys = sim.aire.flatMap(b => [b.y - ey(b), b.y + ey(b)]).concat(dedans[1] - 3, dedans[1] + 3);
  const X0 = Math.floor(Math.min(...xs)) - 2, Y0 = Math.floor(Math.min(...ys)) - 2;
  const L = Math.ceil((Math.max(...xs) + 2 - X0) / PAS), H = Math.ceil((Math.max(...ys) + 2 - Y0) / PAS);
  const G = { L, H, n: L * H, X0, Y0, depart: dedans,
    x: c => X0 + (c % L + 0.5) * PAS, y: c => Y0 + (Math.floor(c / L) + 0.5) * PAS,
    i: x => Math.floor((x - X0) / PAS), j: y => Math.floor((y - Y0) / PAS),
    c: (x, y) => { const i = G.i(x), j = G.j(y); return i < 0 || j < 0 || i >= L || j >= H ? -1 : j * L + i; },
    /** Cases du rectangle qui entoure un disque de rayon r. */
    autour: (x, y, r, f) => { for (let j = Math.max(0, G.j(y - r)); j <= Math.min(H - 1, G.j(y + r)); j++) for (let i = Math.max(0, G.i(x - r)); i <= Math.min(L - 1, G.i(x + r)); i++) f(j * L + i); } };
  return G;
}
/** La zone et celles qu'on traverse pour y venir, de la place vers elle (T381, T383). */
export function lignee(cat) { const l = [cat]; while (l[0].parent) { const p = ZONES.find(z => z.nom === l[0].parent); if (!p || l.includes(p)) break; l.unshift(p); } return l; }
/** Profondeur (m) d'un point au-delà de la porte. */
export const profondeur = (cat, x, y) => (x - cat.x) * cat.nx + (y - cat.y) * cat.ny;

/** Cases qu'un centre de marcheur peut occuper : 1 libre, 2 atteinte depuis la place par la porte. Libre : dans l'aire (chaque boîte
 *  rétrécie d'un rayon) ou du côté de la place à la porte, et à un rayon moins 5 cm de tout ce qui arrête. */
export function marcher(G, cat, sim, statics) {
  const g = new Uint8Array(G.n), R = WALKER_R;
  for (const b of sim.aire) G.autour(b.x, b.y, Math.hypot(b.hw, b.hh), c => { if (Math.abs(boxU(b, G.x(c), G.y(c))) <= b.hw - R && Math.abs(boxV(b, G.x(c), G.y(c))) <= b.hh - R) g[c] = 1; });
  // le seuil, côté place : 6 m devant la porte, sur 3 m de part et d'autre de son axe
  G.autour(G.depart[0], G.depart[1], 8, c => { const p = profondeur(cat, G.x(c), G.y(c)), t = Math.abs((G.x(c) - cat.x) * cat.ny - (G.y(c) - cat.y) * cat.nx); if (p > -6 && p <= 0.5 && t < 3) g[c] = 1; });
  for (const s of statics) {
    const r = (s.kind === 'circle' ? s.r : Math.hypot(s.hw, s.hh)) + R;
    if (s.x + r < G.X0 || s.y + r < G.Y0 || s.x - r > G.X0 + G.L * PAS || s.y - r > G.Y0 + G.H * PAS) continue;
    G.autour(s.x, s.y, r, c => { if (g[c] && staticGap(s, G.x(c), G.y(c)) < R - 0.05) g[c] = 0; });
  }
  const depart = G.c(...G.depart), file = g[depart] ? [depart] : [];
  if (file.length) g[depart] = 2;
  for (let k = 0; k < file.length; k++) { const c = file[k]; for (const v of [c - 1, c + 1, c - G.L, c + G.L]) if (v >= 0 && v < G.n && g[v] === 1) { g[v] = 2; file.push(v); } }
  return g;
}

/** Appelle `f(x, y, hauteur)` (repère de la simulation ou du modèle) tous les `pas` m sur les triangles d'un maillage entre 0,15 et
 *  3,5 m de haut. `R` [x0, y0, x1, y1] : rien au-dehors ; un grand triangle est d'abord coupé en quatre, pour écarter ce qui dépasse. */
export function echantillons(pos, idx, f, pas = 0.15, R = null) {
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    if (Math.max(az, bz, cz) < 0.15 || Math.min(az, bz, cz) > 3.5) return;
    if (R && (Math.max(ax, bx, cx) < R[0] || Math.min(ax, bx, cx) > R[2] || Math.max(ay, by, cy) < R[1] || Math.min(ay, by, cy) > R[3])) return;
    const l = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
    if (l > 8) {
      const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2, u = (bx + cx) / 2, v = (by + cy) / 2, w = (bz + cz) / 2, i = (ax + cx) / 2, j = (ay + cy) / 2, k = (az + cz) / 2;
      tri(ax, ay, az, x, y, z, i, j, k); tri(x, y, z, bx, by, bz, u, v, w); tri(i, j, k, u, v, w, cx, cy, cz); tri(x, y, z, u, v, w, i, j, k); return;
    }
    const m = Math.max(2, Math.ceil(l / pas));
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v; f(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v); }
  };
  for (let k = 0, n = idx ? idx.length : pos.length / 3; k < n; k += 3) {
    const A = (idx ? idx[k] : k) * 3, B = (idx ? idx[k + 1] : k + 1) * 3, C = (idx ? idx[k + 2] : k + 2) * 3;
    tri(pos[A], -pos[A + 2], pos[A + 1], pos[B], -pos[B + 2], pos[B + 1], pos[C], -pos[C + 2], pos[C + 1]);
  }
}

/** Bases de matériaux à plat (sol, peinture, eau) : on marche dessus, elles ne « dessinent » pas un obstacle. */
export const EAU = ['eau-bassin', 'nappe-eau'];
export const baseDe = (paquet, mat) => paquet.mats.find(d => d.nom === mat)?.base ?? mat;
const PLAT = ['sol', 'peinture', ...EAU];
// couches de la grille : bas (15 cm à 2 m), corps (0,9 à 1,1), genou (0,45 à 0,55), oeil (hauteur de la caméra), eau
export const BAS = 1, CORPS = 2, GENOU = 4, OEIL = 8, EAUX = 16;

/** Ce qui est dessiné, case par case : le paquet et ses copies, les pièces de la place qu'il ne remplace pas, ce que le catalogue dit
 *  dessiné par la place (`murs`) et les voitures garées. */
export function dessiner(G, cat, paquet, monde) {
  const d = new Uint8Array(G.n);
  const poser = (x, y, z) => { const c = G.c(x, y); if (c < 0 || z <= 0.15) return;
    d[c] |= (z <= 2 ? BAS : 0) | (z > 0.9 && z < 1.1 ? CORPS : 0) | (z > 0.45 && z < 0.55 ? GENOU : 0) | (Math.abs(z - foot.camHeight) < 0.3 ? OEIL : 0); };
  const rect = [G.X0, G.Y0, G.X0 + G.L * PAS, G.Y0 + G.H * PAS];
  for (const m of paquet.mailles) {
    // T383 : la vue lointaine de la zone parente n'est dessinée que quand celle-ci n'est pas là : on ne s'en approche jamais
    if (m.modele || cat.repli?.includes(m.nom)) continue;
    const base = baseDe(paquet, m.mat);
    if (EAU.includes(base)) { const p = m.att.position.a; for (let k = 0; k < m.idx.length; k += 3) {
      const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap(q => [p[m.idx[k + q] * 3], -p[m.idx[k + q] * 3 + 2]]), s = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(s) < 1e-6) continue;
      G.autour((ax + bx + cx) / 3, (ay + by + cy) / 3, Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - ax, cy - ay)), c => { const x = G.x(c), y = G.y(c), u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / s, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / s; if (u >= 0 && v >= 0 && u + v <= 1) d[c] |= EAUX; });
    } }
    if (!PLAT.includes(base)) echantillons(m.att.position.a, m.idx, poser, 0.15, rect);
  }
  const modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => { const p = []; echantillons(m.att.position.a, m.idx, (x, y, z) => p.push(x, y, z), 0.12); return [m.nom, p]; }));
  // un arbre de la place : son tronc, un disque de 25 cm de rayon à hauteur de corps et de genou
  const tronc = [];
  for (let a = 0; a < 6.28; a += 0.5) for (const h of [0.5, 1, 2.9]) tronc.push(0.25 * Math.cos(a), 0.25 * Math.sin(a), h);
  for (const lot of paquet.inst) {
    const p = modeles.get(lot.modele) ?? (lot.modele === MODELES_PLACE[0] ? tronc : []);
    for (let q = 0; q < lot.poses.length; q += 5) {
      const x = lot.poses[q], y = -lot.poses[q + 2], c = Math.cos(lot.poses[q + 3]), s = Math.sin(lot.poses[q + 3]), e = lot.poses[q + 4];
      if (x < G.X0 - 6 || y < G.Y0 - 6 || x > G.X0 + G.L * PAS + 6 || y > G.Y0 + G.H * PAS + 6) continue;
      for (let k = 0; k < p.length; k += 3) poser(x + (p[k] * c - p[k + 1] * s) * e, y + (p[k] * s + p[k + 1] * c) * e, p[k + 2] * e);
    }
  }
  // la place : ses pièces gardées, là où la grille passe (T383 : la zone d'où l'on vient cache aussi les siennes)
  const cachees = lignee(cat).flatMap(z => z.remplace);
  for (const { nom, geo } of place()) if (!cachees.includes(nom)) echantillons(geo.attributes.position.array, geo.index?.array, poser, 0.2, rect);
  const boite = (s, z) => G.autour(s.x, s.y, Math.hypot(s.hw, s.hh), c => { if (staticGap(s, G.x(c), G.y(c)) <= 0) for (const h of z) poser(G.x(c), G.y(c), h); });
  for (const m of cat.murs ?? []) boite({ kind: 'box', ...m }, [0.5, 1, 2.9]);
  for (const s of monde.sim.solides) if (s.tag === 'garee') G.autour(s.x, s.y, s.r ?? s.hw, c => { if (staticGap(s, G.x(c), G.y(c)) <= 0) for (const h of [0.5, 1]) poser(G.x(c), G.y(c), h); });
  return d;
}
