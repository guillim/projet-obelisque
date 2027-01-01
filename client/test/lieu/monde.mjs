// T361 : le lieu tel que le jeu le monte, sans navigateur, pour les règles de `regles.mjs`. Rien ici ne dépend d'un lieu : le paquet
// est lu par le catalogue (`ZONES`), ouvert dans le monde du jeu, peuplé comme `zones/zones.ts` le fait, puis mis à plat sur une grille.
import { foot } from '../../src/tuning';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { ANNEXE, cleAnnexe, nomPaquet, paquetAnnexe, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import * as Lieux from '@shared/lieux';
import { boxU, boxV, fermerZone, GRILLE, halfX, halfY, ouvrirZone, PORTE_MIN, staticGap, STATICS, stepClosures } from '@shared/world';
import { WALKER_R } from '@shared/walker';
import { hauteurPlateau, PLATEAUX } from '@shared/pentes';
import { asseoir } from '@shared/comportements/assis';
import { garer, passagesPeints, peupler } from '@shared/comportements/vie-zones';
import { reliefDeGrille } from '@shared/relief';
import { siegesDe } from '@shared/siege';
import { OSM_REF } from '@shared/map-data';
import { deBase64, decompresser, lirePaquet, MODELES_PLACE } from '../../src/zones/paquet';
import { joindreAnnexe } from '../../src/zones/annexes';
import { buildLointain } from '../../src/lointain';
import { PLIS, riveLoin } from '../../src/decor/rive-loin';
import { vendomeLoin } from '../../src/decor/vendome-loin';
import { sudLoin } from '../../src/decor/sud-loin';
import { Decor } from '../../src/decor/contexte';
import { cabines } from '../../src/decor/cabines';
import { materiauxPalais, palais } from '../../src/decor/palais';
import { SH } from '../../src/soleil';

export const PAS = 0.25, DT = 1 / 60;
/** T385 : lieux construits que le jeu n'ouvre pas encore (`horsJeu` de la fiche) : contrôlés comme les autres, absents de `ZONES`. */
export const HORS_JEU = 'HORS_JEU' in Lieux ? Lieux.HORS_JEU : [];
const DOSSIER = path.resolve(import.meta.dirname, '../../public/zones');

/** Catalogue et paquet d'un lieu, lus comme la page les lit. `avecAnnexes` faux (T684) : le paquet principal entier, comme le jeu le
 *  dessine tant qu'aucun voisin n'est montré (les devantures qu'un voisin redessine y sont encore). */
export async function charger(nom, avecAnnexes = true, autre) {
  // `autre` (T716) : { fichier, version } d'un paquet hors du dossier publié, une ancienne version sortie de Git par exemple ;
  // les essais écrivent `[…].map(charger)`, qui passe ici le tableau : sans `fichier`, il est ignoré
  let cat = [...ZONES, ...HORS_JEU].find(z => z.nom === nom);
  if (cat && autre?.fichier) cat = { ...cat, version: autre.version };
  if (!cat) throw new Error(`lieu inconnu : ${nom} (catalogue : ${[...ZONES, ...HORS_JEU].map(z => z.nom).join(', ')})`);
  const fichier = autre?.fichier ?? path.join(DOSSIER, nomPaquet(cat));
  const texte = fs.readFileSync(fichier, 'utf8');
  const brut = await decompresser(deBase64(texte));
  // `gzip` : ce que le téléphone télécharge, le site servant ces fichiers de texte compressés (niveau 6, celui d'un serveur ordinaire)
  // T600 : avec ses annexes (voisins au catalogue ou hors du jeu), tel qu'il est dessiné à leur portée
  const annexes = await Promise.all(((avecAnnexes && cat.annexes) || []).filter(a => [...ZONES, ...HORS_JEU].some(z => z.nom === a.voisin)).map(a => lireAnnexe(cat, a)));
  // T736 : ses devantures en haute définition, à part : elles ne comptent pas dans les budgets du lieu
  const pres = await Promise.all((cat.pres ?? []).map(async c => {
    const paq = paquetPres(cat.nom, c), f = path.join(DOSSIER, nomPaquet(paq)); if (!fs.existsSync(f)) return { cle: c.cle, absent: nomPaquet(paq) };
    const t = fs.readFileSync(f, 'utf8'); return { cle: c.cle, octets: t.length, octetsMax: paq.octetsMax, paquet: lirePaquet(await decompresser(deBase64(t)), paq, t.length), ...c.metier && { metier: await lireMetier(c.metier) } };
  }));
  const joindre = () => {
    const p = lirePaquet(brut.slice(), cat, texte.length);
    p.annexes = annexes.map(x => ({ ...x.info })); p.pres = pres;
    for (const x of annexes) joindreAnnexe(p, x.info.cle, x.relire());
    // les bouts fermés que les annexes remplacent ne sont pas dessinés à leur portée
    const la = new Set(annexes.map(x => x.info.cle));
    for (const m of p.mailles) if (m.coupes) {
      let o = m.idx.length - 3 * m.coupes.reduce((n, c) => n + c[1], 0); const garde = [...m.idx.slice(0, o)];
      for (const [cle, n] of m.coupes) { if (!la.has(cle)) garde.push(...m.idx.slice(o, o + 3 * n)); o += 3 * n; }
      m.otes = Object.fromEntries(m.coupes.filter(c => la.has(c[0]))); m.idx = new m.idx.constructor(garde);
    }
    return p;
  };
  return { cat, paquet: Object.assign(joindre(), { gzip: zlib.gzipSync(texte, { level: 6 }).length }), relire: joindre };
}
/** T741 : le paquet d'un métier, le dedans commun à ses devantures. */
export async function lireMetier(nom) { const paq = paquetMetier(nom), t = fs.readFileSync(path.join(DOSSIER, nomPaquet(paq)), 'utf8'); return lirePaquet(await decompresser(deBase64(t)), paq, t.length); }
async function lireAnnexe(cat, a) {
  const paq = paquetAnnexe(cat.nom, a), texte = fs.readFileSync(path.join(DOSSIER, nomPaquet(paq)), 'utf8'), brut = await decompresser(deBase64(texte));
  const relire = () => lirePaquet(brut.slice(), paq, texte.length), v = [...ZONES, ...HORS_JEU].find(z => z.nom === a.voisin);
  // la porte : celle du voisin enfant, la mienne s'il est mon parent, sinon le lien
  const porte = (!a.porte && (v.parent === cat.nom ? v : cat.parent === v.nom ? cat : null)) || [...(v.liens ?? []).filter(l => l.avec === cat.nom), ...(cat.liens ?? []).filter(l => l.avec === v.nom)].find(l => l.nom === a.porte);
  return { relire, info: { cle: cleAnnexe(a), voisin: a.voisin, x: porte.x, y: porte.y, portee: a.portee ?? ANNEXE.PORTEE, octets: texte.length, gpu: relire().gpu } };
}

// faux canevas : le lointain et les palais de la place se construisent sans navigateur (leurs textures ne sont pas lues ici)
export function faussePage() {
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
/** Les pièces de la place autour des sorties (lointain, palais) et les cabines, dans la scène du jeu : [nom, géométrie en repère du monde]. */
export function place() {
  if (pieces) return pieces;
  const avant = { document: globalThis.document, location: globalThis.location };
  globalThis.document = faussePage(); globalThis.location = { search: '' };
  try {
    const scene = new THREE.Scene();
    buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY); riveLoin(scene); vendomeLoin(scene); sudLoin(scene);
    const d = new Decor(new THREE.Scene(), null);
    d.skyTex = new THREE.CanvasTexture(document.createElement('canvas')); d.sunDir = new THREE.Vector3(-0.6, 0.5, 0.6).normalize();
    // les cabines aussi : celle du Grand Prix, dessinée par la page, est dans un lieu (T737b)
    materiauxPalais(d); palais(d); cabines(d);
    pieces = [];
    noms = new Set();
    for (const s of [scene, d.scene]) { s.updateMatrixWorld(true); s.traverse(o => {
      noms.add(o.name);
      // le panorama peint n'est pas une pièce posée au sol ; `lieux-loin` redit les pièces remplaçables, déjà là sous leur nom
      if (!o.isMesh || o.isInstancedMesh || o.name === 'lointain-panorama' || o.name === 'lieux-loin') return;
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
  const garees = garer(sim, paquet.vie, cat, passagesPeints(paquet.mailles));
  const peuple = peupler(sim, paquet.vie, cat);
  ouvrirZone(sim, cat.porte); for (let i = 0; i < 270; i++) stepClosures([], DT);
  // copies : les lisses et le portail changent leurs boîtes en se refermant
  const statics = STATICS.map(s => ({ ...s }));
  if (cat.porte >= 0) PORTE_MIN[cat.porte] = 0; else GRILLE.min = 0;
  fermerZone(cat.nom, cat.porte); for (let i = 0; i < 270; i++) stepClosures([], DT);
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
export function echantillons(pos, idx, f, pas = 0.15, R = null, zMax = 3.5) {
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    if (Math.max(az, bz, cz) < 0.15 || Math.min(az, bz, cz) > zMax) return;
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

/** T1244 : hauteur du sol d'un lieu pour les règles : son relief (`paquet.sim.relief`), sinon les terrasses de la place. Le relief est lu du paquet, le lieu étant refermé. */
export function solDe(sim) {
  const r = sim.relief && reliefDeGrille('controle', sim.relief);
  return r ? (x, y) => r.dedans(x, y) ? r.f(x, y) : 0 : hauteurPlateau;
}

/** Ce qui est dessiné, case par case : le paquet et ses copies, les pièces de la place qu'il ne remplace pas, ce que le catalogue dit
 *  dessiné par la place (`murs`) et les voitures garées. */
export function dessiner(G, cat, paquet, monde, seulRepli = false) {
  const d = new Uint8Array(G.n), sol = solDe(paquet.sim), relief = !!paquet.sim.relief, pied = relief ? sol : () => 0;
  const poser = (x, y, z) => { const c = G.c(x, y), zr = z - sol(x, y); if (c < 0 || zr <= 0.15) return;
    d[c] |= (zr <= 2 ? BAS : 0) | (zr > 0.9 && zr < 1.1 ? CORPS : 0) | (zr > 0.45 && zr < 0.55 ? GENOU : 0) | (Math.abs(zr - foot.camHeight) < 0.3 ? OEIL : 0); };
  const rect = [G.X0, G.Y0, G.X0 + G.L * PAS, G.Y0 + G.H * PAS];
  const zMax = 3.5 + PLATEAUX.reduce((m, p) => p.x + p.r >= rect[0] && p.x - p.r <= rect[2] && p.y + p.r >= rect[1] && p.y - p.r <= rect[3] ? Math.max(m, p.haut) : m, relief ? paquet.sim.relief.z.reduce((m, z) => Math.max(m, z), 0) / 100 : 0);
  /** Les cases que couvrent, vues d'en haut, les triangles d'un maillage tournés vers le ciel, avec leur hauteur. */
  const remplir = (m, f) => { const p = m.att.position.a; for (let k = 0; k < m.idx.length; k += 3) {
      const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap(q => [p[m.idx[k + q] * 3], -p[m.idx[k + q] * 3 + 2]]), s = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      const [az, bz, cz] = [0, 1, 2].map(q => p[m.idx[k + q] * 3 + 1]);
      // T581 : une nappe tournée vers le bas est un dallage posé sur le sol (bulle.py), pas de l'eau
      if (s < 1e-6) continue;
      G.autour((ax + bx + cx) / 3, (ay + by + cy) / 3, Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - ax, cy - ay)), c => { const x = G.x(c), y = G.y(c), u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / s, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / s; if (u >= 0 && v >= 0 && u + v <= 1) f(c, az + u * (bz - az) + v * (cz - az)); });
  } };
  // T824 : une rivière passe sous les ponts et les îles ; à plus de `PROFOND` m sous le sol, elle ne compte que là où aucun sol ni tablier dessiné ne porte
  const PROFOND = 3, fond = [];
  for (const m of paquet.mailles) {
    // T383 : la vue lointaine de la zone parente n'est dessinée que quand celle-ci n'est pas là : on ne s'en approche jamais
    // T625 : `seulRepli` ne rend qu'elle (règle des arrêts : au bord de l'aire, c'est la vue de repli qui se dessine quand le parent n'est pas là, et lui-même sinon)
    if (m.modele || !!cat.repli?.includes(m.nom) !== seulRepli) continue;
    const base = baseDe(paquet, m.mat);
    if (EAU.includes(base)) remplir(m, (c, z) => { if (z < -PROFOND) fond.push(c); else d[c] |= EAUX; });
    if (!PLAT.includes(base)) echantillons(m.att.position.a, m.idx, poser, 0.15, rect, zMax);
  }
  if (fond.length) {
    const porte = new Uint8Array(G.n);
    for (const m of paquet.mailles) if (!m.modele && !EAU.includes(baseDe(paquet, m.mat))) remplir(m, (c, z) => { if (z > -0.2 && z < 0.5) porte[c] = 1; });
    for (const c of fond) if (!porte[c]) d[c] |= EAUX;
  }
  if (seulRepli) return d;
  const bruts = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, m]));
  const modeles = new Map([...bruts.values()].map(m => { const p = []; echantillons(m.att.position.a, m.idx, (x, y, z) => p.push(x, y, z), 0.12); return [m.nom, p]; }));
  // un arbre de la place : son tronc, un disque de 25 cm de rayon à hauteur de corps et de genou
  const tronc = [];
  for (let a = 0; a < 6.28; a += 0.5) for (const h of [0.5, 1, 2.9]) tronc.push(0.25 * Math.cos(a), 0.25 * Math.sin(a), h);
  for (const lot of paquet.inst) {
    const p = modeles.get(lot.modele) ?? (lot.modele === MODELES_PLACE[0] ? tronc : []);
    // portée du modèle : une basilique posée par copie (T1244) dépasse de 50 m son point de pose
    let R = 6; for (let k = 0; k < p.length; k += 3) R = Math.max(R, Math.hypot(p[k], p[k + 1]));
    for (let q = 0; q < lot.poses.length; q += 5) {
      const x = lot.poses[q], y = -lot.poses[q + 2], c = Math.cos(lot.poses[q + 3]), s = Math.sin(lot.poses[q + 3]), e = lot.poses[q + 4];
      if (x < G.X0 - R || y < G.Y0 - R || x > G.X0 + G.L * PAS + R || y > G.Y0 + G.H * PAS + R) continue;
      // T826 : un monument (cotes divisées par 5, origine à 84 m du sol) : aux cotes du jeu avant d'être échantillonné. Sans sa hauteur, aucun de ses murs ne comptait comme dessiné
      if (e > 2 && bruts.has(lot.modele)) {
        const { att: { position: { a } }, idx } = bruts.get(lot.modele), P = new Float32Array(a.length);
        for (let k = 0; k < a.length; k += 3) { P[k] = x + (a[k] * c + a[k + 2] * s) * e; P[k + 1] = a[k + 1] * e + lot.poses[q + 1]; P[k + 2] = lot.poses[q + 2] + (a[k + 2] * c - a[k] * s) * e; }
        echantillons(P, idx, poser, 0.15, rect, zMax); continue;
      }
      for (let k = 0; k < p.length; k += 3) poser(x + (p[k] * c - p[k + 1] * s) * e, y + (p[k] * s + p[k + 1] * c) * e, p[k + 2] * e + (relief || lot.haut ? lot.poses[q + 1] : 0));   // T1294 : une copie posée en haut d'un monument (`haut`) n'est pas au sol
    }
  }
  // la place : ses pièces gardées, là où la grille passe (T383 : la zone d'où l'on vient cache aussi les siennes)
  const cachees = lignee(cat).flatMap(z => z.remplace);
  // T692 : ce qu'une pièce cachée fait replier de la ville lointaine (`PLIS`, decor/rive-loin.ts) n'est plus dessiné non plus
  const plies = geo => { const hors = new Set(cachees.flatMap(n => PLIS[n]?.(geo) ?? [])), a = geo.index.array, ix = []; for (let i = 0; i < a.length; i += 3) if (!hors.has(i)) ix.push(a[i], a[i + 1], a[i + 2]); return ix; };
  for (const { nom, geo } of place()) if (!cachees.includes(nom)) echantillons(geo.attributes.position.array, nom === 'lointain-ville' ? plies(geo) : geo.index?.array, poser, 0.2, rect);
  const boite = (s, z) => G.autour(s.x, s.y, Math.hypot(s.hw, s.hh), c => { if (staticGap(s, G.x(c), G.y(c)) <= 0) for (const h of z) poser(G.x(c), G.y(c), h + pied(G.x(c), G.y(c))); });
  for (const m of cat.murs ?? []) boite({ kind: 'box', ...m }, [0.5, 1, 2.9]);
  for (const s of monde.sim.solides) if (s.tag === 'garee') G.autour(s.x, s.y, s.r ?? s.hw, c => { if (staticGap(s, G.x(c), G.y(c)) <= 0) for (const h of [0.5, 1]) poser(G.x(c), G.y(c), h + pied(G.x(c), G.y(c))); });
  return d;
}
