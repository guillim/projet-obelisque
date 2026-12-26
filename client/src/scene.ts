// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointain en volumes simples et plans peints (lointain.ts).
// Depuis T59d, chaque pièce du décor est une fonction dans `decor/` ; `buildScene` les appelle dans l'ordre de `PIECES`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OSM_REF } from '@shared/map-data';
import { buildLointain, CARTES_MASSIFS, MASSIFS_CHAMPS, MASSIFS_JARDIN, MASSIFS_TERRASSES, platanesLoin } from './lointain';
import { massifsChamps, massifsJardin } from './decor/arbres-loin';
import { verdureEtMassifs } from './decor/verdure';
import { OMBRE_CENTRE, SH } from './soleil';
import { groundAt, type Prop } from '@shared/world';
import { SCULPT } from './ornements';
import { Decor, type Piece } from './decor/contexte';
import { ciel, HAZE } from './decor/ciel';
import { materiauxPalais, palais, drapeaux } from './decor/palais';
import { sols } from './decor/sol';
import { solVivant } from './decor/sol-vivant';
import { obelisque, fontaines, guerites, balustrades } from './decor/monuments';
import { reverberes, halos } from './decor/reverberes';
import { renversables, mobilierFixe } from './decor/mobilier';
import { mobilierMetal } from './decor/mobilier-pres';
import { deuxRoues } from './decor/deux-roues';
import { sud } from './decor/sud';
import { bords } from './decor/bords';
import { arbres, herbes } from './decor/arbres';
import { tags } from './decor/tags';
import { cabines } from './decor/cabines';
import { looping } from './decor/looping';
import { mosaique } from './decor/mosaique';
import { nuit } from './decor/nuit';
import { fusion } from './decor/fusion';
import { listeDeLoin } from './decor/fenetre';
import { canvasTex, roundRect } from './decor/outils';

export { OMBRE_CENTRE, SH };   // définis dans soleil.ts

/** Pièces du décor, dans l'ordre de construction (celui d'avant T59d : maillages et matériaux sont créés dans cet ordre, dont
 *  dépendent le tri du rendu, le préchauffage T34 et les tâches différées). Un nouvel élément de décor : un fichier dans
 *  `decor/`, une ligne ici, et son temps dans le barème de `jeu/chargement.ts` (T444 ; `chargement-jeu.test.ts` le réclame). */
const PIECES: [string, Piece][] = [
  ['ciel', ciel], ['materiaux-palais', materiauxPalais], ['sols', sols], ['obelisque', obelisque], ['fontaines', fontaines], ['guerites', guerites], ['balustrades', balustrades],
  // T321 : `mobilierMetal` ne crée aucun maillage, il confie sa fonte à `reverberes` (d.metal)
  ['mobilier-metal', mobilierMetal], ['reverberes', reverberes], ['renversables', renversables], ['deux-roues', deuxRoues], ['halos', halos], ['mobilier-fixe', mobilierFixe],
  ['palais', palais], ['sud', sud], ['bords', bords], ['arbres', arbres], ['herbes', herbes], ['tags', tags], ['drapeaux', drapeaux],
  // Lointain (T40) : la ville au-delà de la place, en plans successifs voilés par la distance (voir lointain.ts)
  ['lointain', d => buildLointain(d.scene, SH, HAZE, OSM_REF.south.bankY, OSM_REF.south.farBankY)],
  // T210 : les massifs d'arbres de cette ville lointaine, en images (le matériau est celui des arbres de la place, créé par `arbres`)
  ['massifs', d => { verdureEtMassifs(d.scene, CARTES_MASSIFS, platanesLoin()); massifsJardin(d.scene, MASSIFS_JARDIN, MASSIFS_TERRASSES.n); massifsChamps(d.scene, MASSIFS_CHAMPS); }],
  // Passage secret (T64a) : toilettes de chantier au pied du pavillon de Lyon ; ajoutées en dernier, rien n'est déplacé pour elles
  ['cabines', cabines],
  ['looping', looping],
  ['mosaique', mosaique],   // T64e : mosaïque de pixels, premier indice du passage
  // Nuit du passage (T64b) : ne construit rien au chargement ; retient les lumières et anime les lasers une fois de nuit
  ['nuit', nuit],
  ['sol-vivant', solVivant],  // T399 : feuilles, papiers, eau et avaloirs sur le sol ; congères et pas à Noël
  ['fusion', fusion],     // T390 : réunit les pièces immobiles de même matière ; toujours en dernier
];

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; /** Pose le deux-roues i (rang dans DEUX_ROUES) qu'on a pris. */ deuxRoue(i: number, x: number, y: number, h: number, roulis: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void;
  /** T34 : résolue quand les constructions différées (figures sculptées, niveaux proches) sont finies ; hater() les finit tout de suite. */
  ready: Promise<void>; hater(): void;
  /** T444 : une construction différée ; rend la part faite, 1 quand il n'en reste plus. `enFond` : toutes, au rythme d'une page de test. */
  avancer(): number; enFond(): void }

/** La place d'un bloc (tests, outils), constructions différées en fond. */
export function buildScene(renderer: THREE.WebGLRenderer): World {
  const g = monterScene(renderer); let r = g.next();
  while (!r.done) { if (r.value instanceof Promise) throw new Error('pièce asynchrone : passer par monterScene'); r = g.next(); }
  r.value.enFond(); return r.value;
}
/** T444 : la même, une pièce à la fois ; rend le nom de celle qui commence. `essai` (T472) : éprouve la carte
 *  graphique dès que le ciel et le sol existent. */
export function* monterScene(renderer: THREE.WebGLRenderer, essai?: (scene: THREE.Scene) => Promise<void>): Generator<string | Promise<unknown> | undefined, World, void> {
  const scene = new THREE.Scene();
  const d = new Decor(scene, renderer);
  for (const [nom, p] of PIECES) { yield nom; const g = p(d); if (g) yield* g; if (essai && nom === 'sols') { yield 'essai-carte'; yield essai(scene); } }
  const { props, sun } = d;

  // figures sculptées : une par tâche (quelques dizaines de ms chacune), puis les niveaux proches qui les assemblent
  const jobs: (() => unknown)[] = [SCULPT.triton, SCULPT.nereid, SCULPT.statue, ...d.differe], total = jobs.length;
  let fini!: () => void; const ready = new Promise<void>(r => { fini = r; });
  // une construction qui échoue est notée et n'arrête pas les suivantes : `ready` est toujours résolue (T34)
  const fais = (j: () => unknown) => { try { j(); } catch (e) { console.error(e); } };
  const avancer = () => { const j = jobs.shift(); if (j) fais(j); if (!jobs.length) fini(); return 1 - jobs.length / total; };
  const run = () => { if (avancer() < 1) setTimeout(run, 16); };

  return {
    scene, ready, avancer, enFond() { setTimeout(run, 0); },
    hater() { for (let j = jobs.shift(); j; j = jobs.shift()) fais(j); fini(); },
    // Ombre dynamique coupée sans toucher à la lumière (T34) : changer `castShadow` ferait recompiler tous les programmes éclairés
    // en plein jeu (+35 mesurés). La carte d'ombre n'est plus redessinée et son effet est mis à zéro : aucun programme ne change.
    setShadows(on) { OMBRE_CENTRE.on = on; renderer.shadowMap.autoUpdate = on; renderer.shadowMap.needsUpdate = on; sun.shadow.intensity = on ? 1 : 0; },
    props,
    knockProp: d.knockProp, deuxRoue: d.deuxRoue,
    update(t, px, py) {
      for (const f of d.maj) f(t, px, py);
      for (const f of d.lods) f(px, py);
    },
  };
}

// ---------- Pièces, marqueurs ----------

// Pièces d'or : disques qui tournent, 1 draw call.
/** Profil d'une face de pièce, du centre au bord : [rayon, hauteur au-dessus du plan médian, teinte]. Un listel, un champ en creux
 *  plus sombre, un bouton central bombé : une médaille frappée, sans le dessin d'aucune monnaie réelle (T159). */
export const PIECE: readonly [number, number, number][] = [[0, 0.082, 1], [0.2, 0.062, 1], [0.235, 0.034, 0.5], [0.475, 0.034, 0.5], [0.51, 0.075, 1], [0.62, 0.075, 1]];
export const PIECE_COTES = 18;
/** T432 : quand la plus proche est au-delà de R mètres de la caméra, les pièces n'ont plus que tant de côtés (0,4 pixel de rayon en moins au plus). */
export const PIECE_LOIN = { R: 40, cotes: 10 } as const;
/** La pièce, axe z : deux faces en relief et la tranche, couleurs de sommets (teinte du métal), facettes nettes. */
export function pieceGeo(N = PIECE_COTES): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], tr = (v: number[][]) => { for (const q of v) { p.push(q[0], q[1], q[2]); c.push(q[3], q[3], q[3]); } };
  for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    for (const f of [1, -1]) for (let i = 0; i + 1 < PIECE.length; i++) { const [r0, z0, t0] = PIECE[i], [r1, z1, t1] = PIECE[i + 1];
      const A = [r0 * c0, r0 * s0, f * z0, t0], B = [r1 * c0, r1 * s0, f * z1, t1], C = [r1 * c1, r1 * s1, f * z1, t1], D = [r0 * c1, r0 * s1, f * z0, t0];
      tr(f > 0 ? [A, B, C] : [A, C, B]); if (r0 > 0) tr(f > 0 ? [A, C, D] : [A, D, C]); }
    const [R, Z] = PIECE[PIECE.length - 1];
    tr([[R * c0, R * s0, -Z, 0.85], [R * c1, R * s1, -Z, 0.85], [R * c1, R * s1, Z, 0.85], [R * c0, R * s0, -Z, 0.85], [R * c1, R * s1, Z, 0.85], [R * c0, R * s0, Z, 0.85]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals(); return g;
}
/** Matière des pièces : or poli qui renvoie le ciel, plus une lueur propre. T159 l'avait baissée de 0,85 à 0,3 (unie, elle
 *  aplatissait tout relief en disque orange), et la pièce était devenue plus sombre que le dallage le jour, brune la nuit (revue
 *  du 24 déc.). T163 : la lueur suit le relief au lieu d'être unie (`PIECE_GLSL` : × la teinte du sommet, donc moitié moins dans
 *  le champ en creux, et × l'orientation de la facette vers la caméra), ce qui permet de la remonter sans rien aplatir. */
export const PIECE_LUEUR = 0.62;
export const PIECE_GLSL = `#include <emissivemap_fragment>
	totalEmissiveRadiance *= vColor.rgb * ( 0.3 + 0.7 * pow( max( dot( normal, normalize( vViewPosition ) ), 0.0 ), 2.0 ) );`;
export interface Coins { show(i: number, on: boolean): void; update(t: number): void }
export function pieceMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffc93a, metalness: 1, roughness: 0.22, emissive: 0xe2a312, emissiveIntensity: PIECE_LUEUR, vertexColors: true });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', PIECE_GLSL); };
  m.customProgramCacheKey = () => 'piece';
  return m;
}
export function buildCoins(scene: THREE.Scene, pts: readonly [number, number][]): Coins {
  const fine = pieceGeo(), im = new THREE.InstancedMesh(mergeGeometries([fine, pieceGeo(PIECE_LOIN.cotes)])!, pieceMaterial(), pts.length);
  listeDeLoin(im, fine.attributes.position.count, PIECE_LOIN.R);   // T432
  im.frustumCulled = false; im.name = 'pieces'; scene.add(im);
  // Éclat : cœur doux et quatre branches effilées qui s'éteignent avant le bord de l'image (revue de D-5 : les branches peintes
  // en rectangles pleins se lisaient comme une barre blanche verticale)
  const glintTex = canvasTex(64, 64, g => { const img = g.createImageData(64, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const x = (i - 31.5) / 32, y = (j - 31.5) / 32, rr = Math.hypot(x, y), fade = Math.max(0, 1 - rr) ** 2;
      const v = Math.min(1, Math.exp(-rr * rr * 60) + 0.55 * (Math.exp(-Math.abs(y) * 40) * Math.exp(-Math.abs(x) * 3.5) + Math.exp(-Math.abs(x) * 40) * Math.exp(-Math.abs(y) * 3.5)) * fade), k = (j * 64 + i) * 4;
      img.data[k] = 255; img.data[k + 1] = 246; img.data[k + 2] = 210; img.data[k + 3] = Math.round(v * 255); }
    g.putImageData(img, 0, 0); });
  const gPos = new Float32Array(pts.length * 3), gCol = new Float32Array(pts.length * 3), gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(gPos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const glints = new THREE.Points(gg, new THREE.PointsMaterial({ map: glintTex, size: 0.7, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glints.name = 'pieces-eclats';
  glints.frustumCulled = false; scene.add(glints);
  const gs = pts.map(([x, y]) => groundAt(x, y));   // au-dessus du sol réel (dallage surélevé)
  const on = pts.map(() => true), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    show(i, v) { on[i] = v; },
    update(t) { pts.forEach(([x, y], i) => { q.setFromAxisAngle(up, t * 2.4 + i); p.set(x, gs[i] + 1.25 + Math.sin(t * 2 + i) * 0.15, -y); const k = on[i] ? 1 : 0.0001; m4.compose(p, q, sc.set(k, k, k)); im.setMatrixAt(i, m4);
      const a = (t * 2.4 + i) % Math.PI, gl = on[i] ? Math.pow(Math.max(0, Math.cos(a * 2)), 12) * 0.9 + 0.1 : 0; gPos.set([x + 0.35, p.y + 0.3, -y], i * 3); gCol.set([gl, gl, gl], i * 3); });
      gg.attributes.position.needsUpdate = true; gg.attributes.color.needsUpdate = true; im.instanceMatrix.needsUpdate = true; },
  };
}

// Marqueur du « chat » : petite couronne flottante au-dessus du joueur.
export function buildTagMarker(): THREE.Sprite {
  const tex = canvasTex(64, 64, g => { g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a4d00'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 50); g.lineTo(8, 20); g.lineTo(21, 34); g.lineTo(32, 12); g.lineTo(43, 34); g.lineTo(56, 20); g.lineTo(56, 50); g.closePath(); g.fill(); g.stroke(); });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); sp.scale.set(0.9, 0.9, 1); sp.visible = false; return sp;
}

// ---------- Étiquettes et cœurs ----------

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

let _heart: THREE.CanvasTexture | null = null;
export function buildHeart(): THREE.Sprite {
  _heart ??= canvasTex(64, 64, g => {
    g.fillStyle = '#ff4f7b'; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(4, 36, 4, 12, 20, 10); g.bezierCurveTo(27, 9, 31, 14, 32, 19); g.bezierCurveTo(33, 14, 37, 9, 44, 10); g.bezierCurveTo(60, 12, 60, 36, 32, 56); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(22, 20, 5, 3.5, -0.6, 0, 7); g.fill();
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: _heart, transparent: true, depthWrite: false, fog: false }));
  sp.visible = false; return sp;
}
