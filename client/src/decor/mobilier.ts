// Mobilier : objets renversables (potelets, feux, bornes, Vauban) et leurs taches d'ombre ; mobilier fixe, chantiers, lisses, pelouses.
import * as THREE from 'three';
import { BINS, BUS_POLE_LIST, CAMERAS, CAMERAS_DECOR, groundAt, makeProps, METRO, MORRIS_COLS, RACKS, SHELTERS, WORLD, BORNES_GRILLE } from '@shared/world';
import { OSM_REF } from '@shared/map-data';
import { PROP_H } from './sol-texture';
import { ball, box, colored, cyl, lam, lathe, Part, T, vcFlat, vcSmooth } from './outils';
import { SH } from '../soleil';
import { TACHE, taches } from '../contact';
import { gateArms, tempMeshes, vaubanGeo } from '../temporaire';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailsFixes } from './details';
import { abriBus } from './abri';
import type { Decor } from './contexte';
import { effacable } from './efface';

/** T251 : [rayon, hauteur] (m) du feu tricolore, qui s'efface entre la caméra et le joueur (efface.ts). */
export const EFFACE_FEU: [number, number] = [0.13, 3.8];
/** Mobilier renversable (T16 D-3) et ses taches d'ombre (T45). */
export function renversables(d: Decor): void {
  const { scene, inst } = d;
  const gt = d.sol;
  // --- Mobilier renversable (T16 D-3) : potelets blancs, feux tricolores, bornes noires, bornes hautes ---
  // Un maillage instancié par famille ; chaque objet est posé sur le sol réel (dallage surélevé compris).
  const props = makeProps(), gy = props.map(q => groundAt(q.x, q.y));
  const hash = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // Profils tournés sans couvercle (le dessous ne se voit jamais) : peu de triangles, il y en a plus de 250 sur la place.
  const postGeo = colored([[lathe([[0.125, 0], [0.122, 0.1]], 7), 0x9d978b], [lathe([[0.122, 0.1], [0.085, 0.62], [0.06, 0.665], [0, 0.67]], 7), 0xe4e1d8]]);
  // Borne noire de Paris : pied évasé, fût de fonte, bande blanche réfléchissante, tête en calotte
  const borneGeo = colored([[lathe([[0.125, 0], [0.105, 0.07], [0.085, 0.12], [0.08, 0.71]], 6), 0x1b1c1c],
    [lathe([[0.092, 0.71], [0.092, 0.77]], 6), 0xf1f0ea], [lathe([[0.092, 0.77], [0.085, 0.86], [0, 0.905]], 6), 0x222323]]);
  // Feu tricolore : fût gris « N », tête 3 feux à visières, répétiteur bas, caisson piéton au dos, boîtier bouton
  const sigGeo = colored([[cyl(0.06, 0.075, 3.2, 7, 0, 1.6, 0), 0x55595b], [cyl(0.09, 0.09, 0.12, 7, 0, 0.06, 0), 0x3a3d3f],
    [box(0.24, 0.8, 0.26, 0, 3.4, 0), 0x1c1f22], [box(0.05, 0.16, 0.16, 0.14, 3.66, 0), 0x5a1512], [box(0.05, 0.16, 0.16, 0.14, 3.4, 0), 0x5c4a12], [box(0.05, 0.16, 0.16, 0.14, 3.14, 0), 0x38e07a],
    [box(0.1, 0.03, 0.2, 0.19, 3.75, 0), 0x16181a], [box(0.1, 0.03, 0.2, 0.19, 3.49, 0), 0x16181a], [box(0.1, 0.03, 0.2, 0.19, 3.23, 0), 0x16181a],
    [box(0.12, 0.38, 0.13, 0.08, 1.95, 0.0), 0x1c1f22], [box(0.03, 0.08, 0.08, 0.15, 2.07, 0), 0x6a1a14], [box(0.03, 0.08, 0.08, 0.15, 1.95, 0), 0x6a5814], [box(0.03, 0.08, 0.08, 0.15, 1.83, 0), 0x2fbf68],
    [box(0.14, 0.44, 0.26, -0.11, 2.6, 0), 0x1c1f22], [box(0.02, 0.15, 0.15, -0.185, 2.71, 0), 0x6e1c16], [box(0.02, 0.15, 0.15, -0.185, 2.5, 0), 0x1f6a3c],
    [box(0.1, 0.16, 0.08, -0.09, 1.1, 0), 0x8b8f91], [box(0.02, 0.05, 0.05, -0.145, 1.12, 0), 0xd8d4c4]]);
  const bhGeo = colored([[cyl(0.13, 0.15, 0.92, 9, 0, 0.46, 0), 0xe8e6e0], [cyl(0.135, 0.135, 0.12, 9, 0, 0.78, 0), 0xd86a1e], [cyl(0.15, 0.16, 0.06, 9, 0, 0.03, 0), 0x8e897f], [ball(0.13, 0, 0.92, 0, 1, 0.4, 1), 0xdcdad3]]);
  const propGeo = [postGeo, sigGeo, borneGeo, bhGeo, vaubanGeo()], propMat = [vcSmooth, effacable(vcFlat, EFFACE_FEU[0], EFFACE_FEU[1]), vcSmooth, vcSmooth, vcFlat];
  const slot = props.map(() => 0), meshes: THREE.InstancedMesh[] = [], SANS_TACHE = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let k = 0; k < propGeo.length; k++) {
    const ids = props.map((q, i) => q.kind === k ? i : -1).filter(i => i >= 0);
    ids.forEach((i, j) => { slot[i] = j; });
    meshes[k] = inst(propGeo[k], propMat[k], ids.map(i => { const q = props[i];
      // quelques bornes penchées (choc ancien), légèrement
      if (k === 2 && hash(i) < 0.1) { const a = hash(i + 7) * 6.28, t = 0.04 + hash(i + 3) * 0.06; return new THREE.Matrix4().compose(new THREE.Vector3(q.x, gy[i], -q.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t), new THREE.Vector3(1, 1, 1)); }
      return T(q.x, gy[i], -q.y, q.h); }));
  }
  // T45 : tache d'ombre portée des potelets et des bornes. Trop nombreux pour l'ombre dynamique (T36) et renversables, donc pas
  // cuits dans le sol : une tache par objet debout, dans un seul maillage instancié (un draw call), effacée quand il tombe.
  const nTaches = props.filter(p => PROP_H[p.kind]).length, propTache = props.map(() => -1), ombres = taches(nTaches + 2); ombres.im.name = 'ombres-mobilier'; scene.add(ombres.im);
  // … et, dans le même maillage, le contact au pied des deux palais du nord (leur façade est hors de la texture du sol) : une bande
  // estompée centrée sur le plan de façade, dont la moitié extérieure assombrit le trottoir sur 1,5 m.
  [OSM_REF.north.westPalace, OSM_REF.north.eastPalace].forEach(([x0, x1], j) => { ombres.tuile.array[nTaches + j] = TACHE.BANDE;
    ombres.im.setMatrixAt(nTaches + j, new THREE.Matrix4().makeScale(x1 - x0 + 2, 1, 3).setPosition((x0 + x1) / 2, 0, -OSM_REF.north.facadeY)); });
  // La tache ne couvre que le tronçon au soleil de son axe (lu dans l'ombre cuite, `groundTextures`) ; aucun : instance vide.
  { const cap = Math.atan2(SH.dy, SH.dx), zero = new THREE.Matrix4().makeScale(0, 0, 0); let k = 0;
    props.forEach((p, i) => { if (!PROP_H[p.kind]) return; const tr = gt.portees[i]; propTache[i] = k;
      if (!tr) { ombres.im.setMatrixAt(k++, zero); return; }
      const o = (tr[0] + tr[1]) / 2; ombres.im.setMatrixAt(k++, new THREE.Matrix4().makeRotationY(cap).scale(new THREE.Vector3(tr[1] - tr[0], 1, p.r * 2.6)).setPosition(p.x + SH.dx * o, gy[i], -p.y - SH.dy * o)); });
    ombres.im.userData.tronquees = props.flatMap((p, i) => { const tr = gt.portees[i], t1 = (PROP_H[p.kind] ?? 0) * SH.k;
      return PROP_H[p.kind] && (!tr || tr[0] > -2 * p.r || tr[1] < t1) ? [[i, tr ? tr[0] : 0, tr ? tr[1] : 0]] : []; }); }   // pour test/contact.mjs
  // T36 : feux et barrières Vauban portent une ombre dynamique près du joueur (elle suit l'objet renversé, ce qu'une ombre cuite ne
  // ferait pas) ; pas les potelets ni les bornes, nombreux et fins : toutes leurs instances repasseraient dans la carte d'ombre.
  meshes[1].castShadow = meshes[4].castShadow = true;
  meshes[4].receiveShadow = true;   // barrières Vauban : l'ombre du joueur passe dessus (T16 D-6)
  const falling: number[] = [], fq = new THREE.Quaternion(), fq2 = new THREE.Quaternion(), fAxis = new THREE.Vector3(), fPos = new THREE.Vector3(), fOne = new THREE.Vector3(1, 1, 1), fUp = new THREE.Vector3(0, 1, 0);
  const dm = new THREE.Matrix4();
  d.props = props;
  // Renverse un potelet ou un feu dans la direction du choc (dx, dy)
  // Une barrière (objet long) bascule par-dessus son pied, de travers au choc : direction ramenée sur sa normale.
  d.knockProp = (i, dx, dy, now) => { const q = props[i]; if (q.down) return;
    if (q.l > 0) { const nx = -Math.sin(q.h), ny = Math.cos(q.h), sd = dx * nx + dy * ny >= 0 ? 1 : -1; dx = nx * sd; dy = ny * sd; }
    const n = Math.hypot(dx, dy) || 1; q.down = true; q.dx = dx / n; q.dy = dy / n; q.t0 = now;
    // T325 : les deux-roues (famille sans maillage ici) sont couchés par `decor/deux-roues.ts`, qui lit `down`, `dx`, `dy` et `t0`
    if (meshes[q.kind]) falling.push(i);
    if (propTache[i] >= 0) { ombres.im.setMatrixAt(propTache[i], SANS_TACHE); ombres.im.instanceMatrix.needsUpdate = true; } },
  d.maj.push(t => {
    for (let k = falling.length - 1; k >= 0; k--) {
      const i = falling[k], q = props[i], a = Math.min(1, (t * 1000 - q.t0) / 380), ang = (1 - (1 - a) * (1 - a)) * 1.5;
      fAxis.set(-q.dy, 0, -q.dx).normalize(); fq.setFromAxisAngle(fAxis, ang); fq2.setFromAxisAngle(fUp, q.h); fq.multiply(fq2);
      fPos.set(q.x + q.dx * a * 0.5, gy[i] + 0.06 * a, -(q.y + q.dy * a * 0.5)); dm.compose(fPos, fq, fOne);
      const im = meshes[q.kind]; im.setMatrixAt(slot[i], dm); im.instanceMatrix.needsUpdate = true;
      if (a >= 1) falling.splice(k, 1);
    }
  });
}

/** Mobilier urbain fixe, couches temporaires, lisses de la rue Royale, pelouses. */
export function mobilierFixe(d: Decor): void {
  const { scene, add } = d;
  // --- Mobilier urbain fixe (T16 D-3, positions réelles) : un seul maillage fusionné à couleurs de sommets ---
  // Bouches de métro (génériques, sans plaque ni logo), colonnes Morris (affiches unies), abri et poteaux de bus (panneaux
  // vierges), corbeilles, arceaux vélos, caméras sur mât. Les pelouses suivent.
  const fParts: THREE.BufferGeometry[] = [];
  const place = (parts: Part[], x: number, y: number, h = 0) => { const g = colored(parts); g.applyMatrix4(T(x, groundAt(x, y), -y, h)); fParts.push(g); };
  // T280 : bornes amovibles en travers du portail des Tuileries (fonte noire, platine et anneau clair), fondues dans le même maillage
  for (const y of BORNES_GRILLE.y) place([[lathe([[0.15, 0], [0.15, 0.03], [0.09, 0.05]], 6), 0x2b2d2e], [lathe([[0.09, 0.05], [0.08, 0.72]], 6), 0x1b1c1c],
    [lathe([[0.095, 0.72], [0.095, 0.8]], 6), 0xd9d7d0], [lathe([[0.095, 0.8], [0.085, 0.86], [0, 0.9]], 6), 0x222323]], BORNES_GRILLE.x, y);
  for (const f of METRO) {
    const L = Math.max(f.hw, f.hh), Wd = Math.min(f.hw, f.hh), parts: Part[] = [], N = 10;
    // marches : bandes de plus en plus sombres vers le bas (la trémie se lit comme un trou dans le dallage)
    for (let k = 0; k < N; k++) { const u = k / (N - 1), c = new THREE.Color(0x7a756c).lerp(new THREE.Color(0x121110), Math.pow(u, 0.7));
      parts.push([box(2 * L / N, 0.012, 2 * Wd - 0.3, -L + (k + 0.5) * 2 * L / N, 0.006, 0), c.getHex()]);
      parts.push([box(0.05, 0.014, 2 * Wd - 0.3, -L + k * 2 * L / N + 0.03, 0.008, 0), new THREE.Color(0x9a948a).lerp(new THREE.Color(0x1a1918), u).getHex()]); }
    for (const z of [-1, 1]) {
      parts.push([box(2 * L, 0.3, 0.18, 0, 0.15, z * (Wd - 0.09)), 0xb5aea0]);
      parts.push([box(2 * L, 0.04, 0.05, 0, 1.15, z * (Wd - 0.09)), 0x151617], [box(2 * L, 0.03, 0.04, 0, 0.7, z * (Wd - 0.09)), 0x151617]);
      for (let k = 0; k <= 8; k++) parts.push([box(0.035, 0.85, 0.035, -L + k * 2 * L / 8, 0.72, z * (Wd - 0.09)), 0x151617]);
    }
    parts.push([box(0.18, 0.3, 2 * Wd, L - 0.09, 0.15, 0), 0xb5aea0], [box(0.05, 0.04, 2 * Wd, L - 0.09, 1.15, 0), 0x151617]);
    // mât de signalisation générique : fût vert sombre, panneau vierge
    parts.push([cyl(0.05, 0.06, 2.8, 7, -L + 0.2, 1.4, Wd + 0.15), 0x24342c], [box(0.06, 0.5, 0.5, -L + 0.2, 2.75, Wd + 0.15), 0xe9e6dc]);
    place(parts, f.x, f.y, f.h);
  }
  const posters = [0xb8a27a, 0x6d7f8c, 0xc9c2b0, 0x8c5a4a, 0xd8cfa8, 0x4f6a5a, 0xa8a4a0, 0x7a6a8a, 0xc0b49a, 0x5a6670];
  for (const f of MORRIS_COLS) {
    const parts: Part[] = [[cyl(0.7, 0.72, 0.35, 16, 0, 0.175, 0), 0x22392c], [cyl(0.66, 0.66, 0.08, 16, 0, 0.39, 0), 0x2c4a39]];
    for (let k = 0; k < posters.length; k++) parts.push([new THREE.CylinderGeometry(0.64, 0.64, 2.15, 2, 1, true, k * 2 * Math.PI / posters.length, 2 * Math.PI / posters.length - 0.03).translate(0, 1.5, 0), posters[((k + Math.round(f.x)) % posters.length + posters.length) % posters.length]]);
    parts.push([cyl(0.635, 0.635, 2.15, 16, 0, 1.5, 0), 0x22392c], [cyl(0.74, 0.7, 0.14, 16, 0, 2.64, 0), 0x2c4a39], [lathe([[0.72, 2.7], [0.6, 2.95], [0.36, 3.25], [0.1, 3.45], [0.06, 3.6], [0, 3.62]], 16), 0x22392c], [ball(0.09, 0, 3.66, 0), 0x2c4a39]);
    place(parts, f.x, f.y);
  }
  for (const f of SHELTERS) fParts.push(abriBus().applyMatrix4(T(f.x, groundAt(f.x, f.y), -f.y, f.h)));   // T252 : decor/abri.ts
  for (const f of BUS_POLE_LIST) place([[cyl(0.04, 0.045, 2.7, 7, 0, 1.35, 0), 0x6b6f71], [cyl(0.28, 0.28, 0.03, 14).rotateX(Math.PI / 2).translate(0, 2.45, 0), 0xdadcd7], [cyl(0.2, 0.2, 0.034, 14).rotateX(Math.PI / 2).translate(0, 2.45, 0), 0x41627a],
    [box(0.3, 0.45, 0.05, 0, 1.55, 0.06), 0x3a4a56]], f.x, f.y, 0.4);
  for (const f of BINS) place([[cyl(0.035, 0.035, 1.0, 6, 0, 0.5, -0.2), 0x5c6164], [new THREE.CylinderGeometry(0.21, 0.21, 0.05, 12, 1, true).translate(0, 0.93, 0), 0x6b7073],
    [cyl(0.19, 0.16, 0.55, 10, 0, 0.62, 0), 0x9fae9d]], f.x, f.y);
  for (const f of RACKS) { const parts: Part[] = [];
    for (let k = 0; k < 5; k++) { const x = -1.6 + k * 0.8; parts.push([box(0.045, 0.75, 0.045, x, 0.375, -0.3), 0x4a4f52], [box(0.045, 0.75, 0.045, x, 0.375, 0.3), 0x4a4f52], [box(0.045, 0.045, 0.645, x, 0.77, 0), 0x4a4f52]); }
    place(parts, f.x, f.y); }
  for (const [x, y] of [...CAMERAS.map(f => [f.x, f.y]), ...CAMERAS_DECOR]) place([[cyl(0.05, 0.065, 4.2, 7, 0, 2.1, 0), 0x55595b], [box(0.5, 0.05, 0.05, 0.25, 4.15, 0), 0x55595b],
    [ball(0.11, 0.48, 4.05, 0, 1, 0.8, 1), 0xe6e6e2], [cyl(0.08, 0.08, 0.06, 8, 0.48, 4.16, 0), 0xdadad5]], x, y, 0.8);
  detailsFixes(place);   // T123 : armoire de l'obélisque, mâts des projecteurs, barrières rangées (decor/details.ts)
  if (fParts.length) add(mergeGeometries(fParts)!, vcFlat);
  for (const m of tempMeshes()) scene.add(m);   // couches temporaires (T16 D-6) : moitiés nord et sud, deux draw calls au plus
  const arms = gateArms(); scene.add(arms.mesh);   // lisses des barrières levantes de la rue Royale (T33a) : un draw call
  // T271 : à l'est l'herbe s'arrête avant le grand bassin des Tuileries, dont le reflet est dessous
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = sx > 0 ? 90 : 150; add(new THREE.PlaneGeometry(l, 170).rotateX(-Math.PI / 2), lam(0x6f7d52), sx * (WORLD.halfW + 9 + l / 2), -0.02, sz * 106); }
  d.maj.push(() => arms.update());
}

