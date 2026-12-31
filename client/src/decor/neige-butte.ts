// T1251 : la Butte sous la neige. Aucun programme nouveau : la neige est un second jeu de couleurs de sommet, sur des géométries jumelles qui
// partagent positions, normales et indices avec celles de l'été ; le sol garde son matériau, avec trois petites textures à lui. Tout est
// construit par morceaux pendant le fondu et rendu à la sortie : les maillages du lieu reprennent alors les objets mêmes de l'été.
// La piste, les filets, les flocons : decor/neige-butte-piste.ts. Notice : docs/domaines/jeu/neige-butte.md.
import * as THREE from 'three';
import { OMBRE_SOL } from '../soleil';
import { materiau, variante } from '../zones/zones';
import { versToile } from './air';
import { nuagesDeJour } from './nuages';
import { rng } from './outils';
import { construirePiste, flocons, type Flocons } from './neige-butte-piste';

/** Le jour gris clair. L'exposition ne change pas ; le soleil n'est plus qu'une lueur, le ciel fait le reste. `ombre` : ce qu'une ombre garde. */
export const JOUR_GRIS = {
  brume: 0xc6ced7, pres: 30, loin: 560, soleil: 0xf4f5f8, soleilI: 0.34, ciel: 0xeef1f5, sol: 0xcdd1d8, cielI: 2.15, env: 0.7, ombre: [0.8, 0.84, 0.9],
  /** Le ciel, du bas vers le haut (couleurs d'écran) : plus sombre que la neige, sinon ni elle ni les flocons ne se lisent. */ voute: [[198, 206, 215], [186, 195, 206], [160, 171, 186]],
} as const;
/** Neige posée sur un sommet : rien sous `rase` de normale verticale, pleine au-dessus de `pleine`. */
export const COUCHE = { rase: 0.3, pleine: 0.62, blanc: [0.86, 0.88, 0.91], /** Contremarche : haut d'une face verticale (m) sous lequel la neige la couvre en partie. */ marche: 0.22, part: 0.7 } as const;

export const GIVRE = { feuille: [6.4, 4.7, 26], ecorce: 0.88 } as const;

const PEINTES = new Set(['vcFlat', 'vcFlatP', 't111-quai']);
/** Sommets des contremarches : faces verticales moins hautes que `COUCHE.marche`. Un escalier vu d'en bas n'est fait que d'elles. */
function contremarches(g: THREE.BufferGeometry): Uint8Array {
  const p = g.attributes.position.array, n = g.attributes.normal.array, l = g.index?.array, m = l ? l.length : p.length / 3, o = new Uint8Array(p.length / 3);
  for (let i = 0; i < m; i += 3) {
    const a = l ? l[i] : i, b = l ? l[i + 1] : i + 1, c = l ? l[i + 2] : i + 2, x = p[a * 3 + 1], y = p[b * 3 + 1], z = p[c * 3 + 1];
    if (Math.abs(n[a * 3 + 1]) < 0.2 && Math.max(x, y, z) - Math.min(x, y, z) < COUCHE.marche) o[a] = o[b] = o[c] = 1;
  }
  return o;
}
/** Couleurs de l'hiver d'un maillage : blanc sur ce qui regarde le ciel, l'ombre cuite gardée ; le feuillage grisonne. */
export function couleursNeige(g: THREE.BufferGeometry, feuilles: boolean): Float32Array {
  const c = g.attributes.color.array, n = g.attributes.normal.array, p = g.attributes.position.array, o = new Float32Array(c.length), B = COUCHE.blanc, M = feuilles ? null : contremarches(g), u = g.attributes.uv;
  for (let i = 0; i < c.length; i += 3) {
    // la planche est verte, presque sans bleu, sauf l'écorce (au-delà de `GIVRE.ecorce`), déjà grise : le facteur ramène la feuille à un blanc de givre
    if (feuilles) { const k = u!.getX(i / 3) > GIVRE.ecorce ? 0 : 0.65 + 0.35 * Math.max(0, n[i + 1]); for (let j = 0; j < 3; j++) o[i + j] = c[i + j] * (1 + (GIVRE.feuille[j] - 1) * k); continue; }
    // le bord de la neige ondule de quelques centièmes : pas une ligne droite sur chaque corniche
    const r = 0.05 * Math.sin(p[i] * 2.1 + p[i + 2] * 1.7), a = Math.min(1, Math.max(0, (n[i + 1] + r - COUCHE.rase) / (COUCHE.pleine - COUCHE.rase))), k = Math.max(a * a * (3 - 2 * a), M![i / 3] * COUCHE.part);
    const s = 0.8 + 0.2 * Math.min(1, (c[i] * 0.3 + c[i + 1] * 0.59 + c[i + 2] * 0.11) / 0.4);
    for (let j = 0; j < 3; j++) o[i + j] = c[i + j] * (1 - k) + B[j] * s * k;
  }
  return o;
}
/** Jumelle d'une géométrie, avec d'autres couleurs : les autres attributs et les indices sont ceux de l'original, sur la carte graphique aussi. */
export function jumelle(g: THREE.BufferGeometry, couleurs: Float32Array): THREE.BufferGeometry {
  const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, k === 'color' ? new THREE.BufferAttribute(couleurs, 3) : g.attributes[k]);
  q.setIndex(g.index); q.setDrawRange(g.drawRange.start, g.drawRange.count); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere;
  // les joints de la pierre suivent `aLocal` : ramené presque en un point sous la neige, elle n'est plus quadrillée
  const s = g.attributes.aLocal, n = g.attributes.normal;
  if (s && s.itemSize === 3) { const a = new Float32Array(s.array); for (let i = 0; i < a.length; i++) if (n.getY(i / 3 | 0) > COUCHE.pleine) a[i] = 0.3 + a[i] * 1e-3; q.setAttribute('aLocal', new THREE.BufferAttribute(a, 3)); }
  return q;
}
/** Libère une jumelle sans toucher à ce qu'elle partage : `dispose` rendrait aussi les tampons de l'été. */
export function lacher(q: THREE.BufferGeometry, ete: THREE.BufferGeometry): void { for (const k in ete.attributes) if (q.attributes[k] === ete.attributes[k]) q.deleteAttribute(k); q.setIndex(null); q.dispose(); }

function texture(data: Uint8Array<ArrayBuffer>, l: number, h: number, f: THREE.PixelFormat): THREE.DataTexture {
  const t = new THREE.DataTexture(data, l, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Le manteau vu de haut : congères molles, et de loin en loin un creux tassé. Luminance seule : le canal d'ombre cuite, absent, se lit 0. */
function* toile(): Generator<void, THREE.DataTexture> {
  const L = 256, H = 384, d = new Uint8Array(L * H), r = rng(1251), G = 17, g = new Float32Array(G * G); for (let i = 0; i < g.length; i++) g[i] = r();
  const lisse = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), v = (m: number, n: number) => g[((n % G) + G) % G * G + ((m % G) + G) % G]; return (v(i, j) * (1 - s) + v(i + 1, j) * s) * (1 - t) + (v(i, j + 1) * (1 - s) + v(i + 1, j + 1) * s) * t; };
  for (let y = 0; y < H; y++) { for (let x = 0; x < L; x++) d[y * L + x] = 206 + 22 * lisse(x / 13, y / 13) + 14 * lisse(x / 4.1, y / 4.1) + 6 * r(); if (y % 48 === 47) yield; }
  return texture(d, L, H, THREE.RedFormat);
}
/** Le grain de près : un pointillé doux, à la place du gravier et des dalles de la place. */
function grain(): THREE.DataTexture { const r = rng(9), d = new Uint8Array(64 * 64 * 4); for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 124 + 8 * r() + (r() > 0.985 ? 14 : 0); return texture(d, 64, 64, THREE.RGBAFormat); }
const unie = (v: readonly number[], f: THREE.PixelFormat): THREE.DataTexture => texture(new Uint8Array(16 * v.length).map((_, i) => v[i % v.length]), 4, 4, f);
function cielGris(): THREE.DataTexture {
  const h = 64, d = new Uint8Array(4 * h * 4), V = JOUR_GRIS.voute.map(versToile);
  // la sphère va du bas (0) au zénith (1) : tout le dégradé tient dans la moitié haute
  for (let y = 0; y < h; y++) { const t = Math.min(1.999, Math.max(0, (y / (h - 1) - 0.5) * 4)), i = Math.floor(t), a = t - i; for (let x = 0; x < 4; x++) { for (let c = 0; c < 3; c++) d[(y * 4 + x) * 4 + c] = V[i][c] * (1 - a) + V[i + 1][c] * a; d[(y * 4 + x) * 4 + 3] = 255; } }
  const t = texture(d, 4, h, THREE.RGBAFormat); t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

interface Hiver { geos: { o: THREE.Mesh; ete: THREE.BufferGeometry; hiver: THREE.BufferGeometry }[]; mats: { o: THREE.Mesh; ete: THREE.Material; hiver: THREE.Material }[]; objets: THREE.Object3D[]; textures: THREE.Texture[]; materiaux: THREE.Material[]; ciel: THREE.Texture; flocons: Flocons }
interface Lumiere { fond: THREE.Fog; brume: THREE.Color; pres: number; loin: number; soleil: THREE.DirectionalLight; sc: THREE.Color; si: number; hemi: THREE.HemisphereLight; hc: THREE.Color; hs: THREE.Color; hi: number; env: number; ombre: number[]; voute: THREE.MeshBasicMaterial | null; map: THREE.Texture | null; halo: THREE.Object3D | null }
let hiver: Hiver | null = null, ete: Lumiere | null = null;

/** Construit l'hiver du lieu ouvert, sans rien en montrer ; à épuiser avant `poserHiver`. */
export function* preparerHiver(scene: THREE.Scene, renderer: Pick<THREE.WebGLRenderer, 'initTexture'>): Generator<void, void> {
  const h: Hiver = hiver = { geos: [], mats: [], objets: [], textures: [], materiaux: [], ciel: cielGris(), flocons: flocons() };
  h.textures.push(h.ciel); h.objets.push(h.flocons.objet);
  const lieu: THREE.Mesh[] = []; scene.traverse(o => { if (o.name.startsWith('zone-butte-') && (o as THREE.Mesh).isMesh) lieu.push(o as THREE.Mesh); });
  for (const o of lieu) {
    const m = o.material as THREE.Material, f = m.name === 'z-feuilles'; if (!f && !PEINTES.has(m.name) || !o.geometry.attributes.color) continue;
    h.geos.push({ o, ete: o.geometry, hiver: jumelle(o.geometry, couleursNeige(o.geometry, f)) }); yield;
  }
  const base = materiau(scene, 'sol'), sols = lieu.filter(o => (o.material as THREE.Material).name === 'z-sol');
  if (base && sols.length) {
    const tex = new Map([['map', yield* toile()], ['grain', grain()], ['chroma', unie([128, 128], THREE.RGFormat)], ['masque', unie([0, 0, 0, 0], THREE.RGBAFormat)]]); h.textures.push(...tex.values());
    // tout le sol passe par la case « gravier » et prend la lumière telle quelle : ni granit doré, ni reflet, ni masse d'ombre
    const m = variante(base, { nom: 'neige-sol', base: 'sol', tex: { map: 'map', groundC: 'chroma', matMask: 'masque', detailMap: 'grain' }, uni: { solVecu: [1.12, 0], solSoleil: [1, 1, 1], solReflet: [0.3, 0.3, 0.3], solMasse: [0, 0, 0, 0], solFonce: [0, 0, 0, 2], solFonce2: [0, 0, 0] } } as unknown as Parameters<typeof variante>[1], tex);
    h.materiaux.push(m); for (const o of sols) h.mats.push({ o, ete: o.material as THREE.Material, hiver: m });
  }
  yield; for (const t of h.textures) { renderer.initTexture(t); yield; }
  const p = yield* construirePiste(scene); h.objets.push(...p.objets); h.textures.push(...p.textures); h.materiaux.push(...p.materiaux);
  for (const t of p.textures) { renderer.initTexture(t); yield; }
  for (const o of h.objets) { o.visible = false; scene.add(o); }
}
/** Pose l'hiver, d'un coup : à appeler sous le voile. La lumière du moment est relevée pour être rendue telle quelle. */
export function poserHiver(scene: THREE.Scene): void {
  if (!hiver || ete) return;
  for (const g of hiver.geos) g.o.geometry = g.hiver; for (const m of hiver.mats) m.o.material = m.hiver; for (const o of hiver.objets) o.visible = true;
  const soleil = scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight, hemi = scene.children.find(o => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight, fond = scene.fog as THREE.Fog;
  const voute = (scene.getObjectByName('ciel') as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined, halo = scene.getObjectByName('halo-soleil') ?? null, G = JOUR_GRIS;
  ete = { fond, brume: fond.color.clone(), pres: fond.near, loin: fond.far, soleil, sc: soleil.color.clone(), si: soleil.intensity, hemi, hc: hemi.color.clone(), hs: hemi.groundColor.clone(), hi: hemi.intensity, env: scene.environmentIntensity, ombre: OMBRE_SOL.value, voute: voute ?? null, map: voute?.map ?? null, halo: halo?.visible ? halo : null };
  fond.color.set(G.brume); fond.near = G.pres; fond.far = G.loin; soleil.color.set(G.soleil); soleil.intensity = ete.si * G.soleilI; hemi.color.set(G.ciel); hemi.groundColor.set(G.sol); hemi.intensity = ete.hi * G.cielI;
  scene.environmentIntensity = ete.env * G.env; OMBRE_SOL.value = [...G.ombre]; nuagesDeJour(false); if (voute) voute.map = hiver.ciel; if (halo) halo.visible = false;
}
/** Rend l'été : les objets, les valeurs et la mémoire. Une lumière qu'un autre monde a posée entre-temps n'est pas touchée. */
export function rendreEte(scene: THREE.Scene): void {
  const e = ete, h = hiver; ete = hiver = null;
  if (e) {
    if (e.fond.near === JOUR_GRIS.pres && e.fond.far === JOUR_GRIS.loin) {
      e.fond.color.copy(e.brume); e.fond.near = e.pres; e.fond.far = e.loin; e.soleil.color.copy(e.sc); e.soleil.intensity = e.si; e.hemi.color.copy(e.hc); e.hemi.groundColor.copy(e.hs); e.hemi.intensity = e.hi;
      scene.environmentIntensity = e.env; OMBRE_SOL.value = e.ombre; nuagesDeJour(true); if (e.halo) e.halo.visible = true;
    }
    if (e.voute && e.voute.map === h?.ciel) e.voute.map = e.map;
  }
  if (!h) return;
  for (const g of h.geos) { if (g.o.geometry === g.hiver) g.o.geometry = g.ete; lacher(g.hiver, g.ete); }
  for (const m of h.mats) if (m.o.material === m.hiver) m.o.material = m.ete;
  for (const o of h.objets) { o.removeFromParent(); (o as THREE.Mesh).geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); }
  for (const m of h.materiaux) m.dispose(); for (const t of h.textures) t.dispose();
}
/** À chaque image de l'hiver : la neige qui tombe autour de la caméra. */
export function imageHiver(t: number, camera: THREE.Camera): void { if (hiver && ete) hiver.flocons.maj(t, camera.position); }
