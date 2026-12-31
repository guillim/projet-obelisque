// T1040 : la page de l'aperçu (docs/lieux/devantures.md) : les pièces du jeu qui font le ciel, la lumière et les matériaux, un lieu bâti, et les
// devantures d'un numéro posées à la place des siennes. Assemblée par serveur.mjs ; rien d'ici n'entre dans la page publiée.
import * as THREE from 'three';
import { ZONES } from '@shared/zones';
import { WORLD } from '@shared/world';
import { poserAir } from '../../src/decor/air';
import { ciel } from '../../src/decor/ciel';
import { Decor, type Piece } from '../../src/decor/contexte';
import { mobilierFixe, renversables } from '../../src/decor/mobilier';
import { mobilierMetal } from '../../src/decor/mobilier-pres';
import { fontaines } from '../../src/decor/monuments';
import { nuagesDeJour, poserNuages } from '../../src/decor/nuages';
import { vcFlat, vcFlatP } from '../../src/decor/outils';
import { materiauxPalais, palais } from '../../src/decor/palais';
import { sols } from '../../src/decor/sol';
import { vcMetal } from '../../src/ornements';
import { glslTons, TONS } from '../../src/soleil';
import { cadrePied, cam } from '../../src/tuning';
import { glisseMur, suivi, TAGS_PALAIS, tenirCamera, type Boite as Aire, type Mur } from '../../src/zones/camera-mur';
import { monterCopies } from '../../src/zones/inst';
import { deBase64, decompresser, lirePaquet, solPlat, type MailleZone, type PaquetZone } from '../../src/zones/paquet';
import { materiau, variante } from '../../src/zones/zones';
import { preparer, type Boite } from './regles';

const canvas = document.getElementById('gl') as HTMLCanvasElement;
// mêmes réglages que jeu/monde.ts
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, context: canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: true })! });
renderer.outputColorSpace = THREE.SRGBColorSpace;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', glslTons());
poserAir(); poserNuages();
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = TONS.expo;
renderer.setPixelRatio(window.devicePixelRatio); renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), d = new Decor(scene, renderer), camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1600);
renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
const PIECES: Piece[] = [ciel, materiauxPalais, sols, fontaines, mobilierMetal, renversables, mobilierFixe, palais];
for (const p of PIECES) { const g = p(d); if (g) for (const _ of g) void _; }
for (const m of [vcFlat, vcFlatP, vcMetal]) if (!materiau(scene, m.name)) scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m));
const bases = new Map<string, THREE.Material | null>(), base = (n: string): THREE.Material | null => { if (!bases.has(n)) bases.set(n, materiau(scene, n)); return bases.get(n) ?? null; };
const voute = scene.children.filter(o => ((o as THREE.Mesh).geometry as THREE.SphereGeometry)?.parameters?.radius === 900);

type Montee = { p: PaquetZone; g: THREE.Group; mailles: Map<MailleZone, THREE.Mesh>; copies: { maj(x: number, y: number): unknown }[]; manque: string[] };
let lieu: Montee | null = null, ajout: Montee | null = null;
const FORMATS: Record<number, THREE.PixelFormat> = { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat };
const image = (t: { type: string; data: Uint8Array }): Promise<ImageBitmap> => createImageBitmap(new Blob([t.data.slice()], { type: t.type }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const geometrie = (att: MailleZone['att'], idx: MailleZone['idx']): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); for (const k in att) g.setAttribute(k, new THREE.BufferAttribute(att[k].a, att[k].t)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
function vider(m: Montee | null): void { if (!m) return; scene.remove(m.g); m.g.traverse(o => { const q = o as THREE.Mesh; q.geometry?.dispose(); for (const x of [q.material].flat()) if (x && ![...bases.values()].includes(x)) { const t = (x as THREE.MeshLambertMaterial).map; t?.dispose(); x.dispose(); } }); }
/** Monte un paquet (texte, comme dans public/zones), sans le bout fermé des portes ni les doublures lointaines : on regarde de près. */
async function monter(texte: string, nom: string): Promise<Montee> {
  const cat = ZONES.find(z => z.nom === nom); if (!cat) throw new Error(`lieu inconnu du jeu : ${nom}`);
  const brut = await decompresser(deBase64(texte)), v = new DataView(brut.buffer, brut.byteOffset), version = JSON.parse(new TextDecoder().decode(brut.subarray(8, 8 + v.getUint32(4, true)))).version as number;
  const p = lirePaquet(brut, { ...cat, version }), g = new THREE.Group(), r: Montee = { p, g, mailles: new Map(), copies: [], manque: [] }, tex = new Map<string, THREE.Texture>(), mats = new Map<string, THREE.Material | null>();
  for (const t of p.tex) {
    const x = t.c ? new THREE.DataTexture(t.data as Uint8Array<ArrayBuffer>, t.l, t.h, FORMATS[t.c]) : new THREE.Texture(await image(t));
    x.flipY = false; x.unpackAlignment = 1; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter;
    if (t.rep) x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = t.aniso; if (t.srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; tex.set(t.nom, x);
  }
  for (const q of p.mats) { const b = base(q.base); if (b) mats.set(q.nom, variante(b, q, tex)); else r.manque.push(q.base); }
  const parNom = (n: string): THREE.Material | null => { if (!mats.has(n)) mats.set(n, base(n)); return mats.get(n) ?? null; }, modeles = new Map<string, { geo: THREE.BufferGeometry; mat: string; ordre: number; ombre: boolean }>();
  for (const m of p.mailles) {
    if (m.modele) { modeles.set(m.nom, { geo: geometrie(m.att, m.idx), mat: m.mat, ordre: m.ordre, ombre: m.ombre }); continue; }
    if (/^(porte|repli|loin)-?/.test(m.nom)) continue;
    const mat = parNom(m.mat); if (!mat) { r.manque.push(m.mat); continue; }
    // les écrans dressés du sol, que le jeu ôte aussi (`traiteur`, zones.ts) : ils mouchetaient les vitres (T425)
    if (!cat.pietons && p.mats.find(q => q.nom === m.mat)?.base === 'sol') m.idx = solPlat(m.att.position.a, m.idx);
    const o = new THREE.Mesh(geometrie(m.att, m.idx), mat); o.name = `zone-${nom}-${m.nom}`; o.matrixAutoUpdate = false; o.receiveShadow = m.ombre; o.renderOrder = m.ordre; g.add(o); r.mailles.set(m, o);
  }
  // les arbres de la place, montés avec elle, manquent ici : dit, jamais tu
  for (const i of p.inst) try { const c = monterCopies(scene, nom, [i], modeles, parNom, n => p.mats.find(q => q.nom === n)?.base ?? n); r.copies.push(c); for (const m of c.mailles) g.add(m); } catch { r.manque.push(`copies ${i.nom}`); }
  scene.add(g); return r;
}
const vise = new THREE.Vector3(), out: [number, number] = [0, 0];
/** La caméra à pied de jeu/rendu.ts, une fois posée, pour un joueur en (x, y), cap en radians. */
function poser(x: number, y: number, h: number): void {
  const cx = Math.cos(h), cy = Math.sin(h), { recul, haut } = cadrePied(0, 0, 0), p = camera.position, sim = lieu!.p.sim as unknown as { aire: Aire[]; solides: Mur[] }, s = suivi(), cat = ZONES.find(z => z.nom === lieu!.p.nom)!;
  for (let i = 0; i < 90; i++) {
    p.set(x - cx * recul, haut, -(y - cy * recul)); vise.set(x + cx * 2, 1.5, -(y + cy * 2)); if (!sim.aire.length) continue;
    out[0] = out[1] = 0; glisseMur({ aire: sim.aire, cat }, p.x, -p.z, cx, cy, out); p.x += out[0]; p.z -= out[1]; vise.x += out[0]; vise.z -= out[1];
    tenirCamera(s, sim.solides, TAGS_PALAIS, [{ x: 0, y: 0, hw: WORLD.halfW, hh: WORLD.halfH }, ...sim.aire], false, p, vise, x, y, cx, cy, 1 / 60);
  }
  camera.up.set(0, 1, 0); camera.lookAt(vise);
}
// en jeu l'ombre des nuages glisse, et le même sol y passe du clair au sombre (ΔE 10 à 23) : ici le ciel est dégagé, deux aperçus se comparent
nuagesDeJour(false);
(window as unknown as { __apercu: unknown }).__apercu = {
  scene, renderer, camera,
  async lieu(texte: string, nom: string) { vider(ajout); ajout = null; vider(lieu); lieu = null; lieu = await monter(texte, nom); return lieu.manque; },
  /** Ôte les devantures d'avant, puis pose celles de `texte` ; sans texte, rend le lieu tel que bâti. */
  async greffer(texte: string | null, boites: Boite[], ouvrir: Boite[]) {
    vider(ajout); ajout = null;
    for (const [m, o] of lieu!.mailles) { const r = texte ? preparer(m, boites, ouvrir) : null; if (r) { o.geometry.dispose(); o.geometry = geometrie(r.att, r.idx); } else if (o.geometry.index!.array !== m.idx) { o.geometry.dispose(); o.geometry = geometrie(m.att, m.idx); } }
    if (texte) ajout = await monter(texte, lieu!.p.nom); return ajout?.manque ?? [];
  },
  vue(x: number, y: number, h: number) {
    poser(x, y, h); for (const o of voute) { o.position.set(camera.position.x, 0, camera.position.z); o.updateMatrixWorld(); }
    for (const c of lieu!.copies) c.maj(x, y); for (const f of d.maj) f(0, x, y); for (const f of d.lods) f(x, y);
    renderer.render(scene, camera); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return camera.position.toArray();
  },
};
