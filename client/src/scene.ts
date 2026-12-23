// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointain en volumes simples et plans peints (lointain.ts).
// Depuis T59d, chaque pièce du décor est une fonction dans `decor/` ; `buildScene` les appelle dans l'ordre de `PIECES`.
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { buildLointain } from './lointain';
import { OMBRE_CENTRE, OMBRE_RGB, SH } from './soleil';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, type Prop } from '@shared/world';
import { SCULPT } from './ornements';
import { Decor, type Piece } from './decor/contexte';
import { ciel, HAZE } from './decor/ciel';
import { materiauxPalais, palais, drapeaux } from './decor/palais';
import { lanternon } from './decor/lanternon';
import { sols } from './decor/sol';
import { obelisque, fontaines, guerites, balustrades } from './decor/monuments';
import { reverberes, halos } from './decor/reverberes';
import { renversables, mobilierFixe } from './decor/mobilier';
import { sud } from './decor/sud';
import { bords } from './decor/bords';
import { arbres, herbes } from './decor/arbres';
import { tags } from './decor/tags';
import { cabines } from './decor/cabines';
import { looping } from './decor/looping';
import { mosaique } from './decor/mosaique';
import { nuit } from './decor/nuit';
import { ball, canvasTex, colored, cyl, LEGER, roundRect, vcSmooth } from './decor/outils';

export { OMBRE_CENTRE, SH };   // définis dans soleil.ts

/** Pièces du décor, dans l'ordre de construction (celui d'avant T59d : maillages et matériaux sont créés dans cet ordre, dont
 *  dépendent le tri du rendu, le préchauffage T34 et les tâches différées). Un nouvel élément de décor : un fichier dans
 *  `decor/` et une ligne ici. */
const PIECES: Piece[] = [
  ciel, materiauxPalais, sols, obelisque, fontaines, guerites, balustrades, reverberes, renversables, halos, mobilierFixe,
  palais, sud, bords, arbres, herbes, tags, drapeaux,
  lanternon,   // T123 : horloge du comble de l'Hôtel de la Marine, au pied du mât du drapeau
  // Lointain (T40) : la ville au-delà de la place, en plans successifs voilés par la distance (voir lointain.ts)
  d => buildLointain(d.scene, SH, HAZE, OSM_REF.south.bankY, OSM_REF.south.farBankY),
  // Passage secret (T64a) : toilettes de chantier au pied du pavillon de Lyon ; ajoutées en dernier, rien n'est déplacé pour elles
  cabines,
  looping,
  mosaique,   // T64e : mosaïque de pixels, premier indice du passage
  // Nuit du passage (T64b) : ne construit rien au chargement ; retient les lumières et anime les lasers une fois de nuit
  nuit,
];

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void;
  /** T34 : résolue quand les constructions différées (figures sculptées, niveaux proches) sont finies ; hater() les finit tout de suite. */
  ready: Promise<void>; hater(): void }

export function buildScene(renderer: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene();
  const d = new Decor(scene, renderer);
  for (const p of PIECES) p(d);
  const { props, sun } = d;

  // figures sculptées : une par tâche (quelques dizaines de ms chacune), puis les niveaux proches qui les assemblent
  const jobs: (() => unknown)[] = [SCULPT.triton, SCULPT.nereid, SCULPT.statue, ...d.differe];
  let fini!: () => void; const ready = new Promise<void>(r => { fini = r; });
  // une construction qui échoue est notée et n'arrête pas les suivantes : `ready` est toujours résolue (T34)
  const fais = (j: () => unknown) => { try { j(); } catch (e) { console.error(e); } };
  const run = () => { const j = jobs.shift(); if (j) { fais(j); setTimeout(run, 16); } else fini(); };
  setTimeout(run, 0);

  return {
    scene, ready,
    hater() { for (let j = jobs.shift(); j; j = jobs.shift()) fais(j); fini(); },
    // Ombre dynamique coupée sans toucher à la lumière (T34) : changer `castShadow` ferait recompiler tous les programmes éclairés
    // en plein jeu (+35 mesurés). La carte d'ombre n'est plus redessinée et son effet est mis à zéro : aucun programme ne change.
    setShadows(on) { OMBRE_CENTRE.on = on; renderer.shadowMap.autoUpdate = on; renderer.shadowMap.needsUpdate = on; sun.shadow.intensity = on ? 1 : 0; },
    props,
    knockProp: d.knockProp,
    update(t, px, py) {
      for (const f of d.maj) f(t, px, py);
      for (const f of d.lods) f(px, py);
    },
  };
}

// ---------- Personnages ----------

export interface WalkerVisual { root: THREE.Group; body: THREE.Group; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D }

// Tache d'ombre : ellipse pleine à bord assez franc (T36 : soleil net), de la teinte des ombres peintes
let _blob: THREE.CanvasTexture | null = null;
function blobTex(): THREE.CanvasTexture {
  return _blob ??= canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 20, 32, 32, 31); gr.addColorStop(0, `rgba(${OMBRE_RGB},1)`); gr.addColorStop(1, `rgba(${OMBRE_RGB},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
}
function blobShadow(w: number, d: number, a = 0.5): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: a }));
  m.rotation.x = -Math.PI / 2; return m;
}

interface WalkerGeo { body: THREE.BufferGeometry; leg: THREE.BufferGeometry; arm: THREE.BufferGeometry }
function walkerGeo(shirt: number, pants = 0x2f3a52, hair = 0x3a2a22): WalkerGeo {
  const skin = 0xe2b08a, shoe = 0x1f1f26;
  const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, LEGER.on ? 1 : 3, LEGER.on ? 5 : 8);
  const limb = (len: number, rad: number, c: number, end: number, foot: boolean) => colored([[cap(rad, len - rad * 2).translate(0, -len / 2, 0), c],
    foot ? [ball(0.1, 0.06, -len - 0.02, 0, 1.5, 0.6, 0.9), end] : [ball(rad * 0.95, 0, -len - 0.02, 0), end]]);
  return {
    body: colored([[cap(0.2, 0.34).scale(0.8, 1, 1.15).translate(0, 1.24, 0), shirt], [ball(0.19, 0, 0.97, 0, 0.85, 0.7, 1.1), pants],
      [ball(0.155, 0.01, 1.72, 0, 0.95, 1.08, 0.92), skin], [ball(0.165, -0.02, 1.76, 0, 0.98, 0.95, 0.97), hair], [cyl(0.06, 0.07, 0.1, 6, 0, 1.56, 0), skin]]),
    leg: limb(0.84, 0.085, pants, shoe, true), arm: limb(0.56, 0.06, shirt, skin, false),
  };
}
const LEG = { y: 0.95, z: 0.1 }, ARM = { y: 1.5, z: 0.27 };

// Personnage aux volumes arrondis (avant = +x), animé par code. 6 draw calls.
export function buildWalker(shirt: number): WalkerVisual {
  const root = new THREE.Group(), body = new THREE.Group(), geo = walkerGeo(shirt);
  const mesh = (g: THREE.BufferGeometry, y = 0, z = 0) => { const m = new THREE.Mesh(g, vcSmooth); m.castShadow = true; m.position.set(0, y, z); body.add(m); return m; };
  mesh(geo.body);
  const legL = mesh(geo.leg, LEG.y, LEG.z), legR = mesh(geo.leg, LEG.y, -LEG.z), armL = mesh(geo.arm, ARM.y, ARM.z), armR = mesh(geo.arm, ARM.y, -ARM.z);
  const blob = blobShadow(1.1, 1.0, 0.45); blob.position.y = 0.03; root.add(blob);
  root.add(body);
  return { root, body, legL, legR, armL, armR };
}

// Foule : tous les promeneurs en 6 draw calls. La couleur d'instance ne teinte que les sommets blancs (le haut).
export interface Crowd { set(i: number, x: number, y: number, h: number, phase: number, amp: number, lift?: number, tilt?: number): void; commit(): void; limit(n: number): void }
export function buildCrowd(scene: THREE.Scene, n: number): Crowd {
  LEGER.on = true; const geo = walkerGeo(0xffffff); LEGER.on = false;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `
	vColor = vec4( 1.0 );
	vColor.rgb = color.rgb;
#ifdef USE_INSTANCING_COLOR
	if ( color.r > 0.97 && color.g > 0.97 && color.b > 0.97 ) vColor.rgb = instanceColor.rgb;
#endif`);
  };
  const mk = (g: THREE.BufferGeometry) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
  const body = mk(geo.body), legL = mk(geo.leg), legR = mk(geo.leg), armL = mk(geo.arm), armR = mk(geo.arm);
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.0).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.45 }), n);
  shadow.frustumCulled = false; scene.add(shadow);
  const shirts = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a], c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.setHex(shirts[i % shirts.length]); for (const m of [body, legL, legR, armL, armR]) m.setColorAt(i, c); }
  const m4 = new THREE.Matrix4(), qh = new THREE.Quaternion(), qs = new THREE.Quaternion(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), zAxis = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const sizes = Float32Array.from({ length: n }, (_, i) => 0.9 + ((i * 53) % 19) / 100), sv = new THREE.Vector3();   // tailles de 0,90 à 1,08
  const root = new THREE.Vector3(), qt = new THREE.Quaternion(), off = new THREE.Vector3();
  // Membre : décalage (oy, oz) exprimé dans le repère du corps (qui peut être basculé), balancement autour de l'axe transversal
  const limb = (m: THREE.InstancedMesh, i: number, oy: number, oz: number, swing: number, k: number) => {
    off.set(0, oy * k, oz * k).applyQuaternion(qh); p.copy(root).add(off); qs.setFromAxisAngle(zAxis, swing); q.copy(qh).multiply(qs); m4.compose(p, q, sv.set(k, k, k)); m.setMatrixAt(i, m4);
  };
  return {
    set(i, x, y, h, phase, amp, lift = 0, tilt = 0) {
      const k = sizes[i], sw = Math.sin(phase) * amp * 0.75, bob = Math.abs(Math.cos(phase)) * 0.05 * amp;
      // qh = cap, puis bascule vers l'arrière autour de l'axe transversal quand le promeneur est renversé
      qh.setFromAxisAngle(up, h); if (tilt > 0) { qt.setFromAxisAngle(zAxis, tilt); qh.multiply(qt); }
      root.set(x, lift + bob * k + (tilt > 0 ? 0.16 * Math.sin(tilt) : 0), -y);
      m4.compose(root, qh, sv.set(k, k, k)); body.setMatrixAt(i, m4);
      qs.setFromAxisAngle(up, h); p.set(x, 0, -y); m4.compose(p, qs, one); shadow.setMatrixAt(i, m4);
      const flail = tilt > 0 ? 0.5 : 0;
      limb(legL, i, LEG.y, LEG.z, sw + flail * 0.3, k); limb(legR, i, LEG.y, -LEG.z, -sw - flail * 0.2, k);
      limb(armL, i, ARM.y, ARM.z, -sw * 0.8 - flail * 2.4, k); limb(armR, i, ARM.y, -ARM.z, sw * 0.8 - flail * 2.0, k);
    },
    commit() { for (const m of [body, legL, legR, armL, armR, shadow]) m.instanceMatrix.needsUpdate = true; },
    limit(k) { for (const m of [body, legL, legR, armL, armR, shadow]) m.count = Math.min(n, k); },
  };
}

// ---------- Pièces, marqueurs ----------

// Pièces d'or : disques qui tournent, 1 draw call.
export interface Coins { show(i: number, on: boolean): void; update(t: number): void }
export function buildCoins(scene: THREE.Scene, pts: readonly [number, number][]): Coins {
  const geo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.62, 0.07, 6, 20)])!;
  // Pièces de jeu : plus jaunes, plus lisses et lumineuses que les dorures, avec un éclat qui scintille (revue D-4, corrigé en D-5)
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd640, metalness: 1, roughness: 0.1, emissive: 0xb07a00, emissiveIntensity: 0.85 }), pts.length);
  im.frustumCulled = false; scene.add(im);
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
