// T425 : ce que la caméra à pied montre vraiment, sur toutes les poses d'un lieu. La géométrie dessinée (paquets, pièces de la place, sols)
// est lue par des rayons, à travers la vraie règle du décor ouvert (`partDevant`) : un rayon s'arrête sur la première face vue de face que la
// règle n'efface pas. Pas de personnes, de voitures ni d'arbres.
import { liens } from './chaine.mjs';
import * as THREE from 'three';
import { SOLIDS, WORLD } from '@shared/world';
import { AIRES, dansAire, desinscrire, inscrire, ZONES } from '@shared/zones';
import { charger } from './index.mjs';
import { preparer } from './regles.mjs';
import { baseDe, HORS_JEU, place } from './monde.mjs';
import { contoursLointains } from '../../src/decor/sol';
import { etatDevant, partDevant, regarderDevant } from '../../src/decor/devant';
import { viserSujet } from '../../src/decor/efface';
import { dansBoite, glisseMur, suivi, TAGS_MUR, TAGS_PALAIS, tenirCamera } from '../../src/zones/camera-mur';
import { solPlat } from '../../src/zones/paquet';
import { creerRegard, epaule, murPres } from '../../src/jeu/regard';
import { foot } from '../../src/tuning';

const L = 844, H = 390;
/** Hauteur (m) sous laquelle une face vue de dessus est du sol. */
const SOL = 0.3;

/** Arbre de boîtes sur des triangles `T` (9 nombres par triangle, repère de la simulation) ; `suit` : 1 si la règle du décor ouvert s'y applique. */
class Arbre {
  constructor(T, suit) {
    const n = T.length / 9, c = new Float32Array(n * 3), ordre = new Uint32Array(n).map((_, i) => i);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = Math.min(T[i * 9 + k], T[i * 9 + 3 + k], T[i * 9 + 6 + k]) + Math.max(T[i * 9 + k], T[i * 9 + 3 + k], T[i * 9 + 6 + k]);
    const b = [], g = [], lot = [];
    const noeud = (d, f) => {
      const id = g.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9]; g.push(-1); lot.push(0); b.push(0, 0, 0, 0, 0, 0);
      for (let q = d; q < f; q++) { const i = ordre[q]; for (let k = 0; k < 3; k++) { for (let v = 0; v < 9; v += 3) { const x = T[i * 9 + v + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } const y = c[i * 3 + k]; if (y < cl[k]) cl[k] = y; if (y > ch[k]) ch[k] = y; } }
      for (let k = 0; k < 3; k++) { b[id * 6 + k] = lo[k] - 1e-4; b[id * 6 + 3 + k] = hi[k] + 1e-4; }
      const e = [0, 1, 2].map(k => ch[k] - cl[k]), a = e.indexOf(Math.max(...e));
      if (f - d <= 4 || e[a] < 1e-6) { g[id] = d; lot[id] = f - d; return id; }
      let m = d; const s = (cl[a] + ch[a]) / 2; for (let q = d; q < f; q++) if (c[ordre[q] * 3 + a] < s) { const t = ordre[q]; ordre[q] = ordre[m]; ordre[m++] = t; }
      if (m === d || m === f) m = (d + f) >> 1;
      noeud(d, m); g[id] = noeud(m, f); return id;
    };
    if (n) noeud(0, n);
    this.T = new Float32Array(n * 9); this.s = new Uint8Array(n); for (let q = 0; q < n; q++) { this.T.set(T.subarray(ordre[q] * 9, ordre[q] * 9 + 9), q * 9); this.s[q] = suit[ordre[q]]; }
    this.b = new Float32Array(b); this.g = new Int32Array(g); this.lot = new Uint8Array(lot); this.n = n;
  }
}
const pile = new Int32Array(128), touche = { t: 0, z: 0, x: 0, y: 0, nz: 0, s: 0 };
/** Première face vue de face et gardée (`garde(t, s, z)`) sur le rayon, avant `tmax` ; `touche` la décrit. */
function rayon(arbres, ox, oy, oz, dx, dy, dz, tmax, garde) {
  let tm = tmax; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; touche.t = Infinity;
  for (const A of arbres) { if (!A.n) continue; const { b, g, lot, T, s } = A; let p = 0; pile[p++] = 0;
    while (p) { const k = pile[--p], o = k * 6;
      let a = (b[o] - ox) * ix, c = (b[o + 3] - ox) * ix, t0 = a < c ? a : c, t1 = a < c ? c : a;
      a = (b[o + 1] - oy) * iy; c = (b[o + 4] - oy) * iy; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
      a = (b[o + 2] - oz) * iz; c = (b[o + 5] - oz) * iz; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
      if (t1 < Math.max(t0, 0) || t0 > tm) continue;
      if (!lot[k]) { pile[p++] = g[k]; pile[p++] = k + 1; continue; }
      for (let q = g[k]; q < g[k] + lot[k]; q++) { const i = q * 9, ax = T[i], ay = T[i + 1], az = T[i + 2], ex = T[i + 3] - ax, ey = T[i + 4] - ay, ez = T[i + 5] - az, fx = T[i + 6] - ax, fy = T[i + 7] - ay, fz = T[i + 8] - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz;
        // une face vue de dos ne se dessine pas, ni rien à moins de 0,5 m de l'objectif
        if (det < 1e-9) continue;
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = sx * px + sy * py + sz * pz; if (u < 0 || u > det) continue;
        const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = dx * qx + dy * qy + dz * qz; if (v < 0 || u + v > det) continue;
        const t = (fx * qx + fy * qy + fz * qz) / det; if (t < 0.5 || t >= tm || !garde(t, s[q], oz + dz * t)) continue;
        tm = t; touche.t = t; touche.s = s[q]; touche.z = oz + dz * t; touche.x = ox + dx * t; touche.y = oy + dy * t; touche.nz = (ex * fy - ey * fx) / Math.hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx);
      }
    }
  }
  return touche.t < Infinity;
}

const pousse = (T, S, pos, idx, suit) => { const n = idx ? idx.length : pos.length / 3; for (let k = 0; k < n; k++) { const i = (idx ? idx[k] : k) * 3; T.push(pos[i], -pos[i + 2], pos[i + 1]); if (k % 3 === 2) S.push(suit); } };
/** T714 : les indices d'un maillage, moins ce que le voisin `avec` remplace une fois montré (`coupes` à clef « <voisin>/voisin », rangées à la fin ; `charger` a déjà ôté celles de `otes`). */
const sansCoupe = (m, avec) => { if (!avec || !m.coupes) return m.idx; let fin = m.idx.length; const ote = []; for (const [cle, n] of m.coupes.filter(c => !(c[0] in (m.otes ?? {}))).reverse()) { if (cle.endsWith('/voisin') && cle.split('/')[0].split('-')[0] === avec) ote.push([fin - n * 3, fin]); fin -= n * 3; } return m.idx.filter((_, k) => !ote.some(([i, j]) => k >= i && k < j)); };
const arbreDe = f => { const T = [], S = []; f(T, S); return new Arbre(new Float32Array(T), new Uint8Array(S)); };
const FEUILLES = new Set(['ajoure', 'grille-fer', 'bois-arbre', 'peinture', 'bordure', 'nappe-eau']);
/** T500 : les lieux du jeu qu'un lien joint à celui-ci. */
const porteLiens = nom => liens(ZONES).filter(l => l.a && (l.a.nom === nom || l.b.nom === nom)).map(l => (l.a.nom === nom ? l.b : l.a).nom);
let lieux = null, sols = null; const pieces = new Map();
/** Charge les paquets et range la géométrie : celle de chaque lieu, ses vues lointaines (`loin-`) et ses replis à part. */
export async function chargerLieux() {
  if (lieux) return lieux; lieux = new Map();
  for (const z of [...ZONES, ...HORS_JEU]) { const { cat, paquet } = await charger(z.nom), hauts = new Map(), arbre = (f, avec) => arbreDe((T, S) => { for (const m of paquet.mailles) { const base = baseDe(paquet, m.mat);
      if (m.modele || FEUILLES.has(base) || !f(m.nom)) continue;
      // la règle ne prend que les maillages de plus de 0,5 m ; la feuille de sol n'y est pas
      let h = hauts.get(m); if (h === undefined) { let lo = 1e9, hi = -1e9; const p = m.att.position.a; for (let i = 1; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } hauts.set(m, h = hi - lo); }
      pousse(T, S, m.att.position.a, base === 'sol' && !cat.pietons ? solPlat(m.att.position.a, sansCoupe(m, avec)) : sansCoupe(m, avec), h <= 0.5 || base === 'sol' ? 0 : 1); } });
    const repli = n => !!cat.repli?.includes(n), propres = new Map();
    // T500 : la vue lointaine d'une zone liée (les `loin-` que celle-ci dit remplacer) se cache avec elle seule, pas avec un enfant
    // T710 : de même pour chaque enfant (`opera` en a deux) : ouvrir l'un ne cache pas la vue de l'autre, comme dans le jeu
    const liees = new Map([...porteLiens(z.nom), ...ZONES.filter(v => v.parent === z.nom).map(v => v.nom)].map(q => [q, new Set(ZONES.find(v => v.nom === q).remplace.filter(n => n.startsWith(`zone-${z.nom}-`)).map(n => n.slice(z.nom.length + 6)))]));
    // T684 : la vue d'une annexe vers un lieu pas encore au catalogue reste quand un enfant du lieu s'ouvre : seul ce voisin la cache
    for (const a of cat.annexes ?? []) if (!ZONES.some(v => v.nom === a.voisin)) liees.set(a.voisin, new Set(paquet.mailles.map(m => m.nom).filter(n => n.startsWith(`loin-${a.voisin}-`))));
    const lie = n => [...liees.values()].some(s => s.has(n));
    lieux.set(z.nom, { nom: z.nom, cat, paquet, sim: paquet.sim, propre: avec => { if (!propres.has(avec)) propres.set(avec, arbre(n => !repli(n) && !n.startsWith('loin-') && !n.startsWith('porte'), avec)); return propres.get(avec); }, repli: arbre(repli), loin: arbre(n => n.startsWith('loin-') && !lie(n)), liees: [...liees].map(([q, s]) => [q, arbre(n => n.startsWith('loin-') && s.has(n))]) });
  }
  sols = arbreDe((T, S) => {
    const g = new THREE.ShapeGeometry(contoursLointains()), p = g.attributes.position; for (let k = 0; k < g.index.count; k++) { const i = g.index.getX(k); T.push(p.getX(i), p.getY(i), -0.06); if (k % 3 === 2) S.push(1); }
    const a = WORLD.halfW, b = WORLD.halfH; T.push(-a, -b, 0, a, -b, 0, a, b, 0, -a, -b, 0, a, b, 0, -a, b, 0); S.push(0, 0);
    // le fleuve et sa rive
    T.push(-600, -600, -5, 600, -600, -5, 600, -b, -5, -600, -600, -5, 600, -b, -5, -600, -b, -5); S.push(0, 0); });
  // la place : ses solides hauts, en boîtes (son décor ne se construit pas sans navigateur)
  lieux.set('place', { nom: 'place', cat: null, sim: null, propre: (a => () => a)(arbreDe((T, S) => { for (const s of SOLIDS) { if (s.z < 1 || ['garee', 'lamp', 'edgelamp', 'pavilion'].includes(s.tag)) continue; const w = s.kind === 'circle' ? s.r * 0.85 : s.hw, h = s.kind === 'circle' ? s.r * 0.85 : s.hh, ca = s.ca ?? 1, sa = s.sa ?? 0;
    const P = (u, v, z) => [s.x + u * w * ca - v * h * sa, s.y + u * w * sa + v * h * ca, z], quad = (a, b, c, d) => { T.push(...a, ...b, ...c, ...a, ...c, ...d); S.push(1, 1); };
    for (const [u, v, u2, v2] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) quad(P(u, v, 0), P(u2, v2, 0), P(u2, v2, s.z), P(u, v, s.z)); quad(P(-1, -1, s.z), P(1, -1, s.z), P(1, 1, s.z), P(-1, 1, s.z)); } })) });
  return lieux;
}
/** Ce qui est dessiné quand mon joueur est dans `z` et que `voisin` l'est aussi (ou rien). */
function scene(z, voisin) {
  const l = lieux.get(z), v = voisin && lieux.get(voisin), cachees = [l, v].filter(Boolean).flatMap(q => q.cat?.remplace ?? []), cle = cachees.sort().join();
  if (!pieces.has(cle)) pieces.set(cle, arbreDe((T, S) => { for (const { nom, geo } of place()) if (!cachees.includes(nom)) pousse(T, S, geo.attributes.position.array, geo.index?.array, 1); }));
  const r = [pieces.get(cle), sols, l.propre(voisin ?? ''), lieux.get('place').propre()]; if (v) r.push(v.propre(z));
  for (const q of [l, v]) if (q?.cat) { if (q.cat.parent && ![z, voisin].includes(q.cat.parent)) r.push(q.repli); if (![z, voisin].some(n => n && lieux.get(n).cat?.parent === q.nom)) r.push(q.loin); for (const [n, a] of q.liees) if (![z, voisin].includes(n)) r.push(a); }
  return r;
}
/** Le segment entre-t-il dans l'aire de plus de 0,3 m ? */
const entre = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5); for (let k = 1; k <= n; k++) if (dansAire(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, 0.3)) return true; return false; };
export const camera = new THREE.PerspectiveCamera(62, L / H, 0.5, 900), VIDE = { cat: { x: 0, y: 0, nx: 0, ny: 0 }, aire: [] };
/** Inscrit les aires de `z` et du voisin, et rend ce qu'il faut pour y poser la caméra. */
export function ouvrir(z, voisin = null) {
  for (const l of lieux.values()) if (l.sim) desinscrire(l.nom);
  const l = lieux.get(z), v = voisin && lieux.get(voisin); if (l.sim) inscrire(l.sim); if (v?.sim) inscrire(v.sim);
  return { l, solides: [...SOLIDS, ...(l.sim?.solides ?? [])], z: l.cat ? { cat: l.cat, aire: v?.sim ? [...l.sim.aire, ...v.sim.aire] : l.sim.aire } : VIDE, arbres: scene(z, voisin) };
}
export function viser(o, x, y, h, dt) {
  // comme `ecarterDuMur` (jeu/camera-mur.ts)
  const cx = Math.cos(h), cy = Math.sin(h), out = [0, 0], jardin = !!o.l.cat?.pietons, ep = epaule(regard, x, y, cx, cy, foot.camDist, foot.camCote, murPres, dt), c = camera.position.set(x - cx * foot.camDist + ep * cy, foot.camHeight, -(y - cy * foot.camDist - ep * cx)), k = Math.min(1, dt * 8);
  vise.set(x + cx * 2 + ep * cy, foot.camVise, -(y + cy * 2 - ep * cx));
  if (o.l.cat && !jardin) glisseMur(o.z, c.x, -c.z, cx, cy, out);
  const mx = ecart[0] += (out[0] - ecart[0]) * k, my = ecart[1] += (out[1] - ecart[1]) * k;
  c.x += mx; c.z -= my; vise.x += mx; vise.z -= my;
  tenirCamera(tenue, o.l.cat ? o.solides : [], jardin ? TAGS_MUR : TAGS_PALAIS, [PLACE, ...AIRES], jardin, c, vise, x, y, cx, cy, dt, foot.camVise);
  camera.lookAt(vise); camera.updateMatrixWorld();
  viserSujet(x, 0, -y, 0.3, 0.3);
}
let regard = creerRegard();
const ecart = [0, 0], tenue = suivi(), vise = new THREE.Vector3(), PLACE = { x: 0, y: 0, hw: WORLD.halfW, hh: WORLD.halfH };
/** La caméra du jeu à pied, une fois posée, et l'ouverture finie. */
export function poser(o, x, y, h) { tenue.x = 1e9; regard = creerRegard(); for (let k = 0; k < 6; k++) epaule(regard, x, y, Math.cos(h), Math.sin(h), foot.camDist, foot.camCote, murPres, 1); viser(o, x, y, h, 1); for (let k = 0; k < 3; k++) regarderDevant(camera, 1, L, H); }
const NX = 16, NY = 8, vus = new Float64Array(NX * NY * 2 * 4);
/** T426 : l'image suivante du jeu, `dt` s plus tard, et la part de l'image qui y change d'état (0 à 1) : ce que montraient `NX` × `NY` rayons de l'image d'avant
 *  (la première face, effacée ou non, et la première face dessinée), même point du décor, part effacée d'une image à l'autre. */
export function suivre(o, x, y, h, dt) {
  const w = camera.matrixWorld.elements, ty = Math.tan(31 * Math.PI / 180), tx = ty * L / H, ox = w[12], oy = -w[14], oz = w[13], tmax = foot.camDist + 25; let px = 0, py = 0, n = 0;
  const tout = etatDevant().pose;
  if (tout) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (let c = 0; c < 2; c++) {
    const u = (2 * i + 1) / NX - 1, v = (2 * j + 1) / NY - 1, a = u * tx, b = v * ty; px = (u + 1) * L / 2; py = (v + 1) * H / 2; const q = (n++) * 4;
    vus[q + 3] = -1; if (!rayon(o.arbres, ox, oy, oz, w[0] * a + w[4] * b - w[8], -(w[2] * a + w[6] * b - w[10]), w[1] * a + w[5] * b - w[9], tmax, c ? (t, s) => !s || partDevant(px, py, t) < 0.5 : () => true) || !touche.s) continue;
    vus[q] = touche.x; vus[q + 1] = touche.y; vus[q + 2] = touche.z; vus[q + 3] = partDevant(px, py, touche.t);
  }
  viser(o, x, y, h, dt); regarderDevant(camera, dt, L, H); if (!tout) return 0;
  const e = camera.matrixWorld.elements; let somme = 0;
  for (let r = 0; r < NX * NY; r++) { let pire = 0;
    for (let c = 0; c < 2; c++) { const q = (r * 2 + c) * 4; if (vus[q + 3] < 0) continue; const X = vus[q] - e[12], Y = vus[q + 2] - e[13], Z = -vus[q + 1] - e[14], D = -(X * e[8] + Y * e[9] + Z * e[10]); if (D < 0.5) continue;
      const u = (X * e[0] + Y * e[1] + Z * e[2]) / D / tx, v = (X * e[4] + Y * e[5] + Z * e[6]) / D / ty; if (Math.abs(u) > 1 || Math.abs(v) > 1) continue;
      pire = Math.max(pire, Math.abs(partDevant((u + 1) * L / 2, (v + 1) * H / 2, D) - vus[q + 3])); }
    somme += pire; }
  return somme / (NX * NY);
}
/** Mesure de la vue posée : `couvert`, part de l'image prise par ce qui est plus près que le joueur ; `cache`, part du corps cachée ;
 *  `vide`, part des rayons sous l'horizon qui ne trouvent aucun sol ; `ecran`, part de l'image prise par un écran de la feuille de sol. */
export function mesurer(o, x, y, nx = 24, ny = 12) {
  const e = camera.matrixWorld.elements, ty = Math.tan(31 * Math.PI / 180), tx = ty * L / H, ox = e[12], oy = -e[14], oz = e[13];
  const prof = -((x - ox) * e[8] + (-(y - oy)) * e[10] + (0.9 - oz) * e[9]); let px = 0, py = 0;
  // le rayon avance d'un mètre de profondeur de vue par unité de t
  const garde = (t, s, z) => !s || partDevant(px, py, t) < 0.5;
  const dedans = dansAire(ox, oy, 0); let couvert = 0, vide = 0, bas = 0, ecran = 0, flotte = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u = (2 * i + 1) / nx - 1, v = (2 * j + 1) / ny - 1, a = u * tx, b = v * ty, dx = e[0] * a + e[4] * b - e[8], dy = -(e[2] * a + e[6] * b - e[10]), dz = e[1] * a + e[5] * b - e[9];
    px = (u + 1) * L / 2; py = (v + 1) * H / 2;
    const sous = dz < -0.11, pris = rayon(o.arbres, ox, oy, oz, dx, dy, dz, sous ? 60 : prof + 25, garde);
    if (sous) { bas++; if (!pris) vide++; }
    if (pris && touche.t < prof - 0.4 && !(touche.nz > 0.7 && touche.z < SOL)) couvert++;
    // du décor resté derrière la façade : le rayon le touche avant d'être entré dans la rue
    if (pris && !dedans && touche.z > SOL && !entre(ox, oy, touche.x, touche.y)) flotte++;
    if (pris && !touche.s && touche.z > 1) ecran++;
  }
  let cache = 0; const corps = [[0, 1.65], [-0.18, 1.3], [0.18, 1.3], [0, 0.95], [-0.12, 0.5], [0.12, 0.5]];
  for (const [c, z] of corps) { const qx = x + e[0] * c - ox, qy = y - e[2] * c - oy, qz = z - oz, D = -(qx * e[8] - qy * e[10] + qz * e[9]), dx = qx / D, dy = qy / D, dz = qz / D;
    px = ((dx * e[0] - dy * e[2] + dz * e[1]) / tx + 1) * L / 2; py = ((dx * e[4] - dy * e[6] + dz * e[5]) / ty + 1) * H / 2;
    if (rayon(o.arbres, ox, oy, oz, dx, dy, dz, D - 0.35, garde)) cache++; }
  const hors = !o.l.cat?.pietons && !dedans;
  return { hors, couvert: couvert / (nx * ny), cache: cache / corps.length, vide: bas ? vide / bas : 0, ecran: ecran / (nx * ny), flotte: flotte / (nx * ny) };
}
const atteints = new Map();
/** Où le joueur peut aller en marchant : tous les `serre` m à moins de 3 m d'un bord de l'aire, tous les `large` m ailleurs (0 : aucun). */
export function points(z, serre, large) {
  const l = lieux.get(z), r = [], aire = l.sim ? l.sim.aire : [{ x: 0, y: 0, hw: WORLD.halfW, hh: WORLD.halfH }];
  const dans = (x, y) => aire.some(b => dansBoite(b, x, y)), tour = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [3 * Math.cos(k * Math.PI / 4), 3 * Math.sin(k * Math.PI / 4)]);
  if (l.cat && !atteints.has(z)) atteints.set(z, preparer(l.cat, l.paquet));
  const k = atteints.get(z), va = k ? (x, y) => k.g[k.G.c(x, y)] === 2 : (x, y) => dans(x, y) && !SOLIDS.some(s => s.z > 0.5 && (s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) < s.r + 0.3 : dansBoite({ ...s, hw: s.hw + 0.3, hh: s.hh + 0.3 }, x, y)));
  const q = aire.map(b => Math.hypot(b.hw, b.hh)), x0 = Math.min(...aire.map((b, i) => b.x - q[i])), y0 = Math.min(...aire.map((b, i) => b.y - q[i])), x1 = Math.max(...aire.map((b, i) => b.x + q[i])), y1 = Math.max(...aire.map((b, i) => b.y + q[i]));
  const grille = (p, f) => { for (let y = y0 + p / 2; y < y1; y += p) for (let x = x0 + p / 2; x < x1; x += p) if (va(x, y) && f(tour.every(([a, b]) => dans(x + a, y + b)))) r.push([x, y]); };
  grille(serre, dedans => !dedans); if (large) grille(large, dedans => dedans);
  return r;
}
/** Le voisin dessiné avec `z` autour de (x, y) : la porte la plus proche. */
export function voisinDe(z, x, y) {
  const l = lieux.get(z); if (!l.cat) return null; let v = null, d = 250;
  for (const q of lieux.values()) { if (!q.cat || HORS_JEU.includes(q.cat)) continue; const porte = q.cat.parent === z ? q.cat : l.cat.parent === q.nom ? l.cat : liens(ZONES).find(k => k.a && [[k.a.nom, k.b.nom], [k.b.nom, k.a.nom]].some(([a, b]) => a === z && b === q.nom)) ?? null; if (!porte) continue; const e = Math.hypot(x - porte.x, y - porte.y); if (e < d) { d = e; v = q.nom; } }
  return v;
}
/** T573 : distance (m), depuis (x, y, z), de la première face dessinée vue de face vers (a, b, c), si elle est avant ; sinon null. */
export function faceEntre(o, x, y, z, a, b, c) { const L = Math.hypot(a - x, b - y, c - z); return rayon(o.arbres, x, y, z, (a - x) / L, (b - y) / L, (c - z) / L, L, () => true) ? touche.t : null; }
