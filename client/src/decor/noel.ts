// Monde de Noël (Paul, 23 déc.), au bout de la cabine givrée : la place à l'heure bleue, gelée et enneigée. Même montage que la nuit du
// festival (nuit.ts, qui prête `eclairer` et `relever`) : rien au chargement, construction par morceaux pendant la séquence de la porte,
// aucun programme nouveau (neige.ts pour la neige et la glace ; ciel, lueurs et points ont les réglages de ceux du jour et de la nuit).
import * as THREE from 'three';
import { groundAt, ouvrirZone, fermerZone, poserRelief, STATICS } from '@shared/world';
import { boiteAire } from '@shared/zones';
import { AIRE_STADE, hauteur } from '@shared/stade';
import { construireStade } from './stade';
import { CHALET_R, cerclesNoel, SAPIN, traineau } from '@shared/noel';
import { OCCULTE } from './devant';
import { basculerNeige, NEIGE, nu, preparerNeige } from '../neige';
import { SH } from '../soleil';
import { colored, rng, vcFlat, vcSmooth } from './outils';
import { eclairer, expoBase, normalesPlates, relever, type Lumieres } from './nuit';
import { glowTex, lanternes } from './reverberes';
import { objetsNoel, SAPIN_VUE, texAiguilles, type Lampe, type Lueur } from './noel-objets';
import { construireTraineau, type VueTraineau } from './traineau';
import { NOM_PEINTURE } from './peinture';
import { geler } from './monuments';

export const NOEL: Lumieres & { flocons: number; aurore: number } = {
  expo: 0.74, brume: 0x5f6fa6, pres: 45, loin: 520,
  lune: { c: 0xd2deff, i: 2.3 }, hemi: { ciel: 0x86a2e4, sol: 0xa4a6cc, i: 2.8 }, env: 0.42, plat: 0.5, pano: 0x39456f,
  seine: { profond: 0x0a1c30, clair: 0x1d3c58, quai: 0x4a5878, ville: [70, 82, 124] }, ombre: [0.52, 0.58, 0.7], piece: 1,
  chantier: [1.0, 1.15, 1.5],   // (T254) car et camionnette de la fermeture : le kaki du jour tirait sur le vert sous la lumière bleue
  lointain: { feuillage: [13, 12, 130], sol: [2.5, 4.1, 12] },   // massifs givrés, allées et pelouses sous la neige (T170)
  flocons: 1500, aurore: 1,
};
const SOLIDES = cerclesNoel().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'noel' }));
// faîte d'un chalet (noel-objets.ts)
const CHALET_H = 3.2;
const TRAINE = 90;   // étincelles derrière le traîneau, au bout du nuage de lampes
/** Mes cibles d'un stand : géométrie, premier sommet, sommets des bagues, hauteurs d'origine. */
interface Cible { geo: THREE.BufferGeometry; n: number; bagues: number; hauts: Float32Array }
let stand = 0;
/** Obstacles du stade, inscrits avec son aire quand le portail du jardin s'ouvre sur Noël. */
let solidesStade: { x: number; y: number; r: number }[] = [];
let actif = false, chantier: Generator<void, void> | null = null, horloge = 0;
let vue: { ciel: THREE.Mesh; objets: THREE.Object3D[]; lampes: THREE.Points; teintes: Float32Array; liste: Lampe[]; flocons: THREE.Points; graine: Float32Array; tr: VueTraineau; cibles: Cible[]; porte: THREE.Mesh } | null = null;
export const enNoel = () => actif;
export const heureNoel = () => actif ? horloge : -1;

// --- Ciel : heure bleue, horizon rose, premières étoiles, lune à la place du soleil, aurore boréale au nord ---
function* peindre(g: CanvasRenderingContext2D, K: number): Generator<void, void> {
  const w = 1024, h = 256, r = rng(25), haut = (e: number) => h * (1 - e / (Math.PI / 2)); g.scale(K, K);
  const gr = g.createLinearGradient(0, 0, 0, h); for (const [k, c] of [[0, '#050d24'], [0.4, '#0b1c46'], [0.68, '#1f3a7a'], [0.84, '#4a62a8'], [0.93, '#8a86c2'], [0.975, '#c99bb8'], [1, '#e2b0a8']] as const) gr.addColorStop(k, c); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const tous = (x: number, f: (x: number) => void) => { for (const d of [-w, 0, w]) f(x + d); };
  for (let k = 0; k < 900; k++) { if (k % 150 === 0) yield; const e = Math.asin(r()), x = r() * w, m = r() ** 3, a = (0.25 + 0.7 * m) * Math.min(1, Math.max(0, (e - 0.35) / 0.5)); if (a < 0.05) continue; const t = 0.26 + 0.45 * m; g.fillStyle = `rgba(235,242,255,${a})`; tous(x, X => { g.beginPath(); g.ellipse(X, haut(e), t / Math.max(0.15, Math.cos(e)), t, 0, 0, 7); g.fill(); }); }
  // aurore : trois rideaux, chacun une suite de fines colonnes, vives au pied, qui se perdent vers le haut
  const nb = (x: number, s: number) => Math.sin(x * 0.021 + s) + 0.6 * Math.sin(x * 0.047 + s * 2.3) + 0.35 * Math.sin(x * 0.113 + s * 4.1);
  g.globalCompositeOperation = 'lighter';
  for (const [c0, c1, base, ht, s, f, x0, x1] of [['64,255,170', '110,90,255', 172, 92, 0.4, 0.34, 120, 640], ['80,255,200', '200,90,255', 196, 70, 2.1, 0.3, 300, 860], ['60,230,190', '90,120,255', 150, 74, 4.4, 0.2, -80, 330]] as const) for (let x = x0; x < x1; x += 1.5) {
    if (Math.round((x - x0) / 1.5) % 60 === 0) yield;
    const u = (x - x0) / (x1 - x0), bord = Math.min(1, u * 5, (1 - u) * 5), y = base + 15 * nb(x, s), H = ht * (0.75 + 0.25 * Math.sin(x * 0.31 + s) * Math.sin(x * 0.083)), a = f * bord * NOEL.aurore * (0.55 + 0.45 * Math.sin(x * 0.19 + s * 3) * Math.sin(x * 0.037 + 1)) ;
    tous(x, X => { if (X < -2 || X > w + 2) return; const q = g.createLinearGradient(0, y + 9, 0, y - H); q.addColorStop(0, `rgba(${c0},0)`); q.addColorStop(0.1, `rgba(${c0},${a})`); q.addColorStop(0.42, `rgba(${c0},${a * 0.45})`); q.addColorStop(0.75, `rgba(${c1},${a * 0.28})`); q.addColorStop(1, `rgba(${c1},0)`); g.fillStyle = q; g.fillRect(X, y - H, 1.7, H + 9); });
  }
  g.globalCompositeOperation = 'source-over'; yield;
  for (let k = 0; k < 26; k++) { if (k % 9 === 8) yield; const x = r() * w, y = h * (0.9 + r() * 0.085), rx = 50 + r() * 110, a = 0.05 + r() * 0.09; tous(x, X => { g.save(); g.translate(X, y); g.scale(1, 0.045); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, `rgba(255,205,205,${a * 2})`); q.addColorStop(1, 'rgba(255,190,200,0)'); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }); }
  const el = Math.atan(1 / SH.k), lv = haut(el);
  tous(0.064 * w, X => { const q = g.createRadialGradient(X, lv, 0, X, lv, 60); q.addColorStop(0, 'rgba(225,232,255,.5)'); q.addColorStop(0.12, 'rgba(190,205,255,.2)'); q.addColorStop(1, 'rgba(170,190,255,0)'); g.fillStyle = q; g.fillRect(X - 60, lv - 60, 120, 120);
    g.save(); g.translate(X, lv); g.scale(1 / Math.cos(el), 1); g.fillStyle = '#f6f3ea'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(170,172,190,.5)'; for (const [a, b, c] of [[-1.5, -1.2, 1.6], [1.4, -0.3, 1.2], [0.2, 1.8, 1.3]]) { g.beginPath(); g.arc(a, b, c, 0, 7); g.fill(); } g.restore(); });
}

const C = new THREE.Color();
/** Toutes les lueurs en un maillage additif (réglages de la lueur de la porte des cabines). */
function lueursMesh(l: Lueur[]): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], sol = (x: number, y: number) => (x > 107 ? hauteur(x, y) + 0.08 : groundAt(x, y) + 0.06);
  for (const e of l) {
    const o = pos.length / 3;
    if ('q' in e) { C.setHex(e.c); for (const p of e.q) { pos.push(p.x, p.y, p.z); col.push(C.r, C.g, C.b, e.a); } idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); continue; }
    const [x, y, R, c, a] = e.d, SEG = R < 10 ? 6 : 9; C.setHex(c); pos.push(x, sol(x, y), -y); col.push(C.r, C.g, C.b, a);
    for (const [k, q] of [[0.25, 0.62], [0.55, 0.24], [1, 0]]) for (let s = 0; s < SEG; s++) { const t = s / SEG * 6.28319, X = x + Math.cos(t) * R * k, Y = y + Math.sin(t) * R * k; pos.push(X, sol(X, Y), -Y); col.push(C.r, C.g, C.b, a * q); }
    for (let s = 0; s < SEG; s++) { const n = (s + 1) % SEG; idx.push(o, o + 1 + s, o + 1 + n); for (let k = 0; k < 2; k++) { const A = o + 1 + k * SEG + s, B = o + 1 + k * SEG + n; idx.push(A, A + SEG, B + SEG, A, B + SEG, B); } }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); normalesPlates(geo);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
}
/** Arceau de lumière au-dessus de la prochaine porte du parcours. */
function arceau(): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 28; C.setHex(0x4dffd0);
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, c = Math.cos(a), s = Math.sin(a); for (const [r, k] of [[1.82, 0], [2.0, 0.9], [2.1, 0.9], [2.42, 0]]) { pos.push(0, s * r, c * r); col.push(C.r, C.g, C.b, k); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); normalesPlates(geo);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
}
function nuage(n: number, taille: number, opacite = 1): THREE.Points {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: 0xffffff, vertexColors: true, size: taille, sizeAttenuation: true, transparent: true, opacity: opacite, blending: THREE.AdditiveBlending, depthWrite: false })); p.frustumCulled = false; return p;
}
/** Géométries d'une même matière mises bout à bout, un petit nombre par morceau. */
function* fondre(l: THREE.BufferGeometry[]): Generator<void, THREE.BufferGeometry> {
  let n = 0; for (const g of l) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of l) { const s = g.attributes[k].array as Float32Array; a.set(s, o); o += s.length; if (s.length > 30000) yield; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); yield; }
  return out;
}

/** Deux triangles jamais affichés, pour que le préchauffage compile dès le chargement les deux variantes de matière propres à Noël (lisse d'un bloc, facettes teintées). */
export function amorcer(scene: THREE.Scene): void {
  const g = colored([[new THREE.PlaneGeometry(0.001, 0.001).translate(0, -50, 0), 0]]), l = new THREE.Mesh(g, vcSmooth), t = new THREE.InstancedMesh(g, nu(vcFlat), 1); t.setColorAt(0, new THREE.Color(0)); t.setMatrixAt(0, new THREE.Matrix4());
  for (const [m, n] of [[l, 'noel-amorce-lisse'], [t, 'noel-amorce-teinte']] as const) { m.name = n; m.visible = false; scene.add(m); }
}
function* construction(scene: THREE.Scene, compiler: [THREE.WebGLRenderer, THREE.Camera] | null): Generator<void, void> {
  yield* relever();
  const voute = scene.getObjectByName('ciel') as THREE.Mesh | undefined, cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512;
  yield* peindre(cv.getContext('2d', { willReadFrequently: true })!, 2); yield;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.repeat.set(1, 2); tex.offset.set(0, -1);
  const ciel = new THREE.Mesh(voute ? voute.geometry : new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })); ciel.name = 'noel-ciel'; yield;
  const { o, caches, arbre } = yield* objetsNoel();
  // marché d'un côté, piste et stand de l'autre : hors champ, chacun ne coûte rien
  const marche = (g: THREE.BufferGeometry) => { g.computeBoundingSphere(); const c = g.boundingSphere!.center; return Math.hypot(c.x - SAPIN.x, c.z + SAPIN.y) < 32 && g.boundingSphere!.radius < 30; };
  const fm = new THREE.Mesh(yield* fondre(o.facettes.filter(marche)), vcFlat), f = new THREE.Mesh(yield* fondre(o.facettes.filter(g => !marche(g))), vcFlat), lm = new THREE.Mesh(yield* fondre(o.lisses.filter(marche)), vcSmooth), l = new THREE.Mesh(yield* fondre([...o.lisses.filter(g => !marche(g)), caches.geo]), vcSmooth);
  fm.name = 'noel-marche'; f.name = 'noel-facettes'; lm.name = 'noel-marche-lisse'; l.name = 'noel-lisses'; f.castShadow = fm.castShadow = true;
  // T296 : le grand sapin a ses deux maillages. L'opaque (neige, dessous des branches, cœur) garde le programme sans neige du
  // matériau lisse, compilé dès le chargement (`amorcer`) : sa neige est une forme, pas la variante enneigée. Les cartes d'aiguilles,
  // découpées, sont dessinées après tout l'opaque, qui leur épargne les pixels cachés ; leur couleur par sommet est la lumière.
  yield; const aig = texAiguilles(); yield;
  const sa = new THREE.Mesh(arbre.opaque, nu(vcSmooth)), sc = new THREE.Mesh(arbre.cartes, new THREE.MeshBasicMaterial({ map: aig, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  sa.name = 'noel-sapin'; sc.name = 'noel-sapin-aiguilles'; sc.material.name = 't296-aiguilles'; sc.renderOrder = 1; sa.castShadow = true;
  const nv = l.geometry.attributes.position.count - caches.n * 5 - caches.bagues, py = l.geometry.attributes.position.array as Float32Array, hauts = new Float32Array(caches.n * 5 + caches.bagues); for (let i = 0; i < hauts.length; i++) hauts[i] = py[(nv + i) * 3 + 1];
  const st = yield* construireStade(o), ps = st.caches.geo.attributes.position.array as Float32Array; solidesStade = st.solides; yield;
  const rev = lanternes().filter(q => q.r > 0), lu = lueursMesh([...o.lueurs, ...rev.map((q): Lueur => ({ d: [q.x, -q.z, q.r * 0.8, 0xffb060, 0.42] }))]); lu.name = 'noel-lueurs'; yield;
  const liste: Lampe[] = [...o.lampes, ...lanternes().flatMap(q => [0, 1, 2].map(k => ({ x: q.x, y: q.y + (k - 1) * 0.12, z: q.z, c: 0xffb866, k: -2 })))], N = liste.length + TRAINE, lampes = nuage(N, 0.62), teintes = new Float32Array(N * 3), pos = lampes.geometry.attributes.position.array as Float32Array; lampes.name = 'noel-lampes';
  liste.forEach((q, i) => { pos.set([q.x, q.y, q.z], i * 3); C.setHex(q.c).multiplyScalar(q.k === -2 ? 4.5 : 2.6); teintes.set([C.r, C.g, C.b], i * 3); }); yield;
  const flocons = nuage(NOEL.flocons, 0.085, 0.85); flocons.name = 'noel-flocons'; const r = rng(3), graine = new Float32Array(NOEL.flocons * 4); for (let i = 0; i < graine.length; i++) graine[i] = r(); yield;
  const tr = construireTraineau(); yield;
  const porte = arceau(); porte.name = 'noel-porte'; porte.scale.set(1, 1.15, 1.16); porte.visible = false;
  const objets = [...st.objets, ciel, fm, f, lm, l, sa, sc, lu, lampes, flocons, ...tr.objets]; for (const q of objets) q.visible = false;
  scene.add(...objets, porte); vue = { ciel, objets, lampes, teintes, liste, flocons, graine, tr, cibles: [{ geo: l.geometry, n: nv, bagues: caches.bagues, hauts }, { geo: st.caches.geo, n: 0, bagues: st.caches.bagues, hauts: Float32Array.from({ length: ps.length / 3 }, (_, i) => ps[i * 3 + 1]) }], porte };
  for (stand = 1; stand >= 0; stand--) { for (let k = 0; k < 5; k++) cacher(k, false); petites(false); } stand = 0;
  // les deux maillages du sapin ne sont pas de ceux que `preparerNeige` compile (ils n'ont pas de variante enneigée) : leurs
  // programmes sont demandés ici, dans le noir, après leur inscription à la règle du décor tramé (qui change leur clé)
  if (compiler) { yield; yield* preparerNeige(scene, ...compiler); for (const q of [sa, sc]) { compiler[0].compile(q, compiler[1], scene); yield; } }
}
/** Mes cibles au tir couché (true : un petit point noir dans une bague claire) ou debout (false : tout le disque noir). */
export function petites(on: boolean): void {
  if (!vue) return; const c = vue.cibles[stand], a = c.geo.attributes.position as THREE.BufferAttribute;
  for (let i = c.hauts.length - c.bagues; i < c.hauts.length; i++) a.setY(c.n + i, on ? c.hauts[i] : -4); a.needsUpdate = true;
}
/** Couvre (ou découvre) ma cible k d'une plaque blanche : elle est tombée. */
export function cacher(k: number, on: boolean): void {
  if (!vue) return; const c = vue.cibles[stand], a = c.geo.attributes.position as THREE.BufferAttribute, n = (c.hauts.length - c.bagues) / 5;
  for (let i = k * n; i < (k + 1) * n; i++) a.setY(c.n + i, on ? c.hauts[i] : -4); a.needsUpdate = true;
}
/** Le stand où l'on tire : 0, celui de la place ; 1, celui du stade. */
export const choisirStand = (k: 0 | 1): void => { stand = k; };
/** Porte du parcours à montrer (null : aucune). */
export function montrerPorte(p: { x: number; y: number } | null, h = 0): void { if (!vue) return; vue.porte.visible = !!p && actif; if (p) { vue.porte.position.set(p.x, groundAt(p.x, p.y), -p.y); vue.porte.rotation.y = h; } }

let pret = false;
/** Avance la construction, puis la compilation des matériaux enneigés (`compiler`), pendant au plus `budget` ms ; vrai quand le monde est prêt. */
export function preparerNoel(scene: THREE.Scene, budget: number, compiler: [THREE.WebGLRenderer, THREE.Camera] | null = null): boolean {
  if (pret) return true; chantier ??= construction(scene, compiler); const t0 = performance.now();
  do { if (chantier.next().done) return pret = true; } while (performance.now() - t0 < budget); return false;
}
export function basculerNoel(scene: THREE.Scene, renderer: THREE.WebGLRenderer, n: boolean): void {
  if (n && !vue) { eclairer(scene, renderer, null); preparerNoel(scene, Infinity); }
  actif = n; eclairer(scene, renderer, n ? NOEL : null); basculerNeige(scene, n); geler(n);
  const peinture = scene.getObjectByName(NOM_PEINTURE); if (peinture) peinture.visible = !n;   // la peinture routière est sous la glace
  if (!vue) return;
  // le portail du jardin s'ouvre sur le stade : son aire, ses obstacles et son relief
  if (n) { poserRelief(hauteur); ouvrirZone({ nom: 'stade', pietons: true, aire: AIRE_STADE.map(boiteAire), trottoirs: [], solides: solidesStade.map(c => ({ kind: 'circle' as const, ...c, z: 3, tag: 'noel-stade' })) }, -1); } else { fermerZone('stade', -1); poserRelief(null); }
  for (const o of vue.objets) o.visible = n; vue.porte.visible = false; (vue.ciel.material as THREE.MeshBasicMaterial).color.setScalar(1 / expoBase());
  for (const c of SOLIDES) { const i = STATICS.indexOf(c); if (n && i < 0) STATICS.push(c); else if (!n && i >= 0) STATICS.splice(i, 1); }
  // T290 : pour la vue, les chalets (les cercles de leur rayon) ont une hauteur et comptent comme le reste du décor
  OCCULTE.length = 0; if (n) for (const c of SOLIDES) if (c.r === CHALET_R) OCCULTE.push({ ...c, z: CHALET_H });
  // T296 : les branches du sapin aussi (seul son tronc est un obstacle) : des cylindres emboîtés, pour la vue seulement
  if (n) for (const [r, z] of SAPIN_VUE) OCCULTE.push({ kind: 'circle', x: SAPIN.x, y: SAPIN.y, r, z, tag: 'noel' });
}
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Le stade ne se dessine pas depuis la place, à hauteur d'homme : les murs du jardin le cachent, et il coûte 70 000 triangles. */
const cacheStade = (c: THREE.Vector3): boolean => c.x < 78 && c.y < 9;
/** À chaque image : neige autour de la caméra, guirlandes, traîneau et sa traînée. */
const ICI = { x: 0, y: 0, z: 0, h: 0, pente: 0, roulis: 0 }, champ = new THREE.Frustum(), PV = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 11);
export function majNoel(t: number, camera: THREE.Camera): void {
  horloge = t; if (!actif || !vue) return; const cam = camera.position;
  const loin = cacheStade(cam); for (const o of vue.objets) if (o.name.startsWith('noel-stade-')) o.visible = !loin;
  const { flocons, graine: g, lampes, teintes, liste, tr } = vue, p = flocons.geometry.attributes.position.array as Float32Array, L = 46, H = 17;
  for (let i = 0; i < NOEL.flocons; i++) { const a = g[i * 4], b = g[i * 4 + 1], c = g[i * 4 + 2], d = g[i * 4 + 3], v = 0.75 + 0.6 * d;
    p[i * 3] = cam.x - L / 2 + mod(a * L + t * 0.55 + 0.7 * Math.sin(t * 0.7 + d * 40) - cam.x, L); p[i * 3 + 1] = Math.max(0.1, cam.y - H * 0.55 + mod(b * H - t * v - cam.y, H)); p[i * 3 + 2] = cam.z - L / 2 + mod(c * L + 0.6 * Math.cos(t * 0.6 + a * 40) - cam.z, L); }
  flocons.geometry.attributes.position.needsUpdate = true;
  const s0 = traineau(t, 5, ICI); boule.center.set(s0.x, s0.z + 1, -s0.y); camera.updateMatrixWorld(); champ.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const vu = champ.intersectsSphere(boule);
  for (let i = 0; i < tr.objets.length; i++) tr.objets[i].visible = vu; tr.maj(t);
  const q = lampes.geometry.attributes.position.array as Float32Array, k = lampes.geometry.attributes.color.array as Float32Array, n = liste.length; k.set(teintes);
  for (let i = 0; i < n; i++) { const l = liste[i]; if (l.k < 0) continue; const s = 0.55 + 0.45 * Math.sin(t * 2.6 + l.k * 1.7); k[i * 3] *= s; k[i * 3 + 1] *= s; k[i * 3 + 2] *= s; }
  // traînée : chaque étincelle naît derrière le traîneau et s'éteint en retombant ; la première est le nez rouge
  for (let i = 0; i < TRAINE; i++) { const o = (n + i) * 3; if (i < 3) { q[o] = tr.nez.x; q[o + 1] = tr.nez.y; q[o + 2] = tr.nez.z; k[o] = 5; k[o + 1] = 0.25; k[o + 2] = 0.12; continue; }
    const age = (t * 0.55 + i / TRAINE) % 1, s = traine(t - age / 0.55), e = (1 - age) * (0.6 + 0.4 * Math.sin(t * 17 + i * 5)) * 3; q[o] = s.x + 0.9 * Math.sin(i * 12.9) * (0.4 + age); q[o + 1] = s.y + 0.4 * Math.sin(i * 7.7) - age * age * 2.4; q[o + 2] = s.z + 0.9 * Math.cos(i * 4.1) * (0.4 + age); k[o] = e; k[o + 1] = e * 0.78; k[o + 2] = e * 0.36; }
  lampes.geometry.attributes.position.needsUpdate = lampes.geometry.attributes.color.needsUpdate = true;
}

const tP = new THREE.Vector3(); const traine = (t: number) => { const s = traineau(t, -1.4, ICI); return tP.set(s.x, s.z + 0.5, -s.y); };
/** Pour les tests. */
export const etatNoel = () => ({ construit: !!vue, actif, horloge, solides: STATICS.filter(s => s.tag === 'noel').length, lampes: vue?.liste.length ?? 0, neige: NEIGE.value[0], expo: +expoBase().toFixed(3) });
