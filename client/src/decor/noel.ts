// Monde de Noël (Paul, 23 déc.), au bout de la cabine givrée : la place à l'heure bleue, gelée et enneigée. Même montage que la nuit du
// festival (nuit.ts, qui prête `eclairer` et `relever`) : rien au chargement, construction par morceaux pendant la séquence de la porte,
// aucun programme nouveau (neige.ts pour la neige et la glace ; ciel, lueurs et points ont les réglages de ceux du jour et de la nuit).
import { elargir, fenetrer } from './fenetre';
import * as THREE from 'three';
import { groundAt, groundSmooth, ouvrirZone, fermerZone, BALLOON_SPOTS, poserGlace, poserRelief, poserRonds, SLAB_H, STATICS, WORLD } from '@shared/world';
import { boiteAire } from '@shared/zones';
import { AIRE_STADE, hauteur } from '@shared/stade';
import { construireStade } from './stade';
import { CHALET_R, cerclesNoel, PATINOIRE, SAPIN, surGlace, traineau } from '@shared/noel';
import { inscrire, OCCULTE } from './devant';
import { basculerNeige, NEIGE, nu, preparerNeige } from '../neige';
import { colored, rng, vcFlat, vcSmooth } from './outils';
import { CIEL_NOEL, peindreCiel } from './ciel-nuit';
import { eclairer, expoBase, normalesPlates, relever, type Lumieres } from './nuit';
import { glowTex, lanternes } from './reverberes';
import { objetsNoel, SAPIN_VUE, texAiguilles, type Lampe, type Lueur } from './noel-objets';
import { lampesDeGlace } from './sol-nuit';
import { construireBetes, type Betes } from './betes';
import { construireTraineau, type VueTraineau } from './traineau';
import { NOM_PEINTURE } from './peinture';
import { RETIRES } from './contexte';
import { generArbres } from '../zones/masque';
import { arbreGene } from '@shared/stade';
import { surPiste } from '@shared/vitesse';
import { geler } from './monuments';
import { LUMIERE_NOEL } from './hiver-loin';
import { fenetresLoin, FENETRES_NOEL } from './fenetres-nuit';

export const NOEL: Lumieres & { flocons: number } = {
  expo: 0.74, brume: 0x5f6fa6, pres: 45, loin: 520,
  ...LUMIERE_NOEL, env: 0.42, pano: 0x39456f,
  seine: { profond: 0x0a1c30, clair: 0x1d3c58, quai: 0x4a5878, ville: [70, 82, 124] }, ombre: [0.52, 0.58, 0.7], piece: 1,
    // (T254) car et camionnette de la fermeture : le kaki du jour tirait sur le vert sous la lumière bleue
  lointain: { feuillage: [13, 12, 130], sol: [2.5, 4.1, 12] },   // massifs givrés, allées et pelouses sous la neige (T170)
  flocons: 1500,
};
const SOLIDES = cerclesNoel().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'noel' }));
// faîte d'un chalet (noel-objets.ts)
const CHALET_H = 3.2;
const TRAINE = 90;   // étincelles derrière le traîneau, au bout du nuage de lampes
/** Mes cibles du stand : géométrie, sommets des bagues, hauteurs d'origine. */
interface Cible { geo: THREE.BufferGeometry; bagues: number; hauts: Float32Array }
/** Obstacles du stade, inscrits avec son aire quand le portail du jardin s'ouvre sur Noël. */
let solidesStade: { x: number; y: number; r: number }[] = [];
let actif = false, chantier: Generator<void, void> | null = null, horloge = 0;
let vue: { ciel: THREE.Mesh; objets: THREE.Object3D[]; lampes: THREE.Points; teintes: Float32Array; liste: Lampe[]; flocons: THREE.Points; graine: Float32Array; tr: VueTraineau; betes: Betes; cible: Cible } | null = null;
export const enNoel = () => actif;
export const heureNoel = () => actif ? horloge : -1;
/** L'horloge du traîneau : celle du monde, avancée quand quelqu'un l'appelle ou monte à bord (jeu/traineau.ts). */
let avance = 0; export const heureTraineau = (t: number) => t + avance;
export const avancerTraineau = (s: number) => { avance += s; };
export const betesNoel = () => vue?.betes ?? null;

const C = new THREE.Color();
/** Toutes les lueurs en un maillage additif (réglages de la lueur de la porte des cabines). */
function lueursMesh(l: Lueur[], scene: THREE.Scene): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], sol = (x: number, y: number) => (x > 107 ? hauteur(x, y) + 0.08 : surGlace(x, y) ? SLAB_H + 0.05 : groundAt(x, y) + 0.06);
  for (const e of l) {
    const o = pos.length / 3;
    if ('q' in e) { C.setHex(e.c); for (const p of e.q) { pos.push(p.x, p.y, p.z); col.push(C.r, C.g, C.b, e.a); } idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); continue; }
    const [x, y, R, c, a] = e.d, SEG = R < 10 ? 6 : 9; C.setHex(c); pos.push(x, sol(x, y), -y); col.push(C.r, C.g, C.b, a);
    for (const [k, q] of [[0.25, 0.62], [0.55, 0.24], [1, 0]]) for (let s = 0; s < SEG; s++) { const t = s / SEG * 6.28319, X = x + Math.cos(t) * R * k, Y = y + Math.sin(t) * R * k; pos.push(X, sol(X, Y), -Y); col.push(C.r, C.g, C.b, a * q); }
    for (let s = 0; s < SEG; s++) { const n = (s + 1) % SEG; idx.push(o, o + 1 + s, o + 1 + n); for (let k = 0; k < 2; k++) { const A = o + 1 + k * SEG + s, B = o + 1 + k * SEG + n; idx.push(A, A + SEG, B + SEG, A, B + SEG, B); } }
  }
  // T435 : fenêtres allumées de la ville et de la rue Royale, vitrines, lanternes des arcades : le même appel de dessin
  const fenetres = fenetresLoin(scene, pos, col, idx, FENETRES_NOEL);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); normalesPlates(geo);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.name = 'noel-lueurs'; m.userData.fenetres = fenetres; fenetrer(m); return m;   // seuls les blocs en vue partent (T391)
}
/** La glace déborde du terre-plein sur la chaussée, dix centimètres plus bas : de chaque côté, un croissant à son niveau, de la matière du sol (même image, même glace). */
function croissants(scene: THREE.Scene): THREE.Mesh | null {
  let sol: THREE.Material | null = null; scene.traverse(q => { const m = (q as THREE.Mesh).material as THREE.Material | undefined; if (!sol && m && m.name === 'sol') sol = m; }); if (!sol) return null;
  const { rx, ry } = PATINOIRE, y1 = ry * Math.sqrt(1 - (13.6 / rx) ** 2), N = 40, pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const s of [-1, 1]) for (let i = 0; i <= N; i++) { const y = -y1 + 2 * y1 * i / N, e = Math.max(13.6, rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)) + 0.1), o = pos.length / 3;
    for (const [x, z] of [[13.6, SLAB_H + 0.002], [Math.min(e, 13.95), SLAB_H + 0.024], [Math.min(e, 15.5), SLAB_H + 0.022], [e, SLAB_H + 0.004]]) { pos.push(s * x, z, -y); nor.push(0, 1, 0); uv.push((s * x + WORLD.halfW) / (2 * WORLD.halfW), (y + WORLD.halfH) / (2 * WORLD.halfH)); }
    if (i < N) for (let k = 0; k < 3; k++) { const a = o + k, b = a + 4; if (s > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, sol); m.name = 'noel-glace'; m.receiveShadow = true; return m;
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

/** Deux triangles jamais affichés ni posés dans la scène : la matière à facettes teintées des patins et des skis (`construireEquipement`), dont
 *  le programme est demandé dès le début du noir. T456 : posés dans la scène au chargement, ils faisaient lier trois programmes que ni la
 *  place, ni la nuit, ni Noël ne dessinaient (l'équipement, fait après l'inscription à la trame du décor, a une autre clé). */
function amorce(): THREE.InstancedMesh {
  const g = colored([[new THREE.PlaneGeometry(0.001, 1), 0]]), t = new THREE.InstancedMesh(g, nu(vcFlat), 1);
  t.setColorAt(0, new THREE.Color(0)); return t;
}
function* construction(scene: THREE.Scene, compiler: [THREE.WebGLRenderer, THREE.Camera] | null): Generator<void, void> {
  if (compiler) {   // les deux variantes du décor : l'équipement posé au changement de monde n'en lie plus après le noir
    const t = amorce(), m = t.material as THREE.Material; inscrire(t);
    for (const on of [true, false]) { m.userData.trame = on; compiler[0].compile(t, compiler[1], scene); yield; }
  }
  yield* relever();
  const voute = scene.getObjectByName('ciel') as THREE.Mesh | undefined;
  const { tex } = yield* peindreCiel(CIEL_NOEL); yield;   // T430 : heure bleue, étoiles, aurore (decor/ciel-nuit.ts)
  const ciel = new THREE.Mesh(voute ? voute.geometry : new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })); ciel.name = 'noel-ciel'; yield;
  const { o, arbre } = yield* objetsNoel();
  // marché d'un côté, patinoire et bois de l'autre : hors champ, chacun ne coûte rien
  const marche = (g: THREE.BufferGeometry) => { g.computeBoundingSphere(); const c = g.boundingSphere!.center; return Math.hypot(c.x - SAPIN.x, c.z + SAPIN.y) < 32 && g.boundingSphere!.radius < 30; };
  const fm = new THREE.Mesh(yield* fondre(o.facettes.filter(marche)), vcFlat), f = new THREE.Mesh(yield* fondre(o.facettes.filter(g => !marche(g))), vcFlat), lm = new THREE.Mesh(yield* fondre(o.lisses.filter(marche)), vcSmooth), l = new THREE.Mesh(yield* fondre(o.lisses.filter(g => !marche(g))), vcSmooth);
  fm.name = 'noel-marche'; f.name = 'noel-facettes'; lm.name = 'noel-marche-lisse'; l.name = 'noel-lisses'; f.castShadow = fm.castShadow = true;
  // T296 : le grand sapin a ses deux maillages. L'opaque (neige, dessous des branches, cœur) garde le programme sans neige du
  // matériau lisse (demandé dans le noir, en fin de construction) : sa neige est une forme, pas la variante enneigée. Les cartes d'aiguilles,
  // découpées, sont dessinées après tout l'opaque, qui leur épargne les pixels cachés ; leur couleur par sommet est la lumière.
  yield; const aig = texAiguilles(); yield;
  const sa = new THREE.Mesh(arbre.opaque, nu(vcSmooth)), sc = new THREE.Mesh(arbre.cartes, new THREE.MeshBasicMaterial({ map: aig, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
  sa.name = 'noel-sapin'; sc.name = 'noel-sapin-aiguilles'; sc.material.name = 't296-aiguilles'; sc.renderOrder = 1; sa.castShadow = true;
  const st = yield* construireStade(o), ps = st.caches.geo.attributes.position.array as Float32Array; solidesStade = st.solides; yield;
  const lant = lanternes().filter(q => !gene(q.x, -q.z)), rev = lant.filter(q => q.r > 0), lu = lueursMesh([...o.lueurs, ...rev.map((q): Lueur => ({ d: [q.x, -q.z, q.r * 0.8, 0xffb060, 0.42] }))], scene); yield;
  // T430 : ce qui brille sur la glace (decor/sol-nuit.ts) : les réverbères, le sapin sur sa hauteur, l'auvent de chaque chalet
  lampesDeGlace([...rev.map(q => ({ x: q.x, h: q.y, z: q.z, l: 0.25, k: 1.1 })), ...[2.5, 6, 10].map((h, i) => ({ x: SAPIN.x, h, z: -SAPIN.y, l: 2.2 - i * 0.6, k: 1.5 })), ...cerclesNoel().filter(c => c.r === CHALET_R).map(c => ({ x: c.x, h: 2.3, z: -c.y, l: 1.1, k: 1.3 }))]);
  const liste: Lampe[] = [...o.lampes, ...lant.flatMap(q => [0, 1, 2].map(k => ({ x: q.x, y: q.y + (k - 1) * 0.12, z: q.z, c: 0xffb866, k: -2 })))], N = liste.length + TRAINE, lampes = nuage(N, 0.62), teintes = new Float32Array(N * 3), pos = lampes.geometry.attributes.position.array as Float32Array; lampes.name = 'noel-lampes';
  liste.forEach((q, i) => { pos.set([q.x, q.y, q.z], i * 3); C.setHex(q.c).multiplyScalar(q.k === -2 ? 4.5 : 2.6); teintes.set([C.r, C.g, C.b], i * 3); }); yield;
  const flocons = nuage(NOEL.flocons, 0.085, 0.85); flocons.name = 'noel-flocons'; const r = rng(3), graine = new Float32Array(NOEL.flocons * 4); for (let i = 0; i < graine.length; i++) graine[i] = r(); yield;
  const tr = construireTraineau(); yield;
  const betes = yield* construireBetes(), glace = croissants(scene); yield;
  for (const m of [fm, f, lm, l, sa, ...st.objets]) { yield; fenetrer(m); }   // T432 : ce qui est derrière la caméra ou de dos ne part pas
  const objets = [...st.objets, ciel, fm, f, lm, l, sa, sc, lu, lampes, flocons, ...tr.objets, ...betes.objets, ...(glace ? [glace] : [])]; for (const q of objets) q.visible = false;
  scene.add(...objets); vue = { ciel, objets, lampes, teintes, liste, flocons, graine, tr, betes, cible: { geo: st.caches.geo, bagues: st.caches.bagues, hauts: Float32Array.from({ length: ps.length / 3 }, (_, i) => ps[i * 3 + 1]) } };
  for (let k = 0; k < 5; k++) cacher(k, false); petites(false);
  // les deux maillages du sapin ne sont pas de ceux que `preparerNeige` compile (ils n'ont pas de variante enneigée) : leurs
  // programmes sont demandés ici, dans le noir, après leur inscription à la règle du décor tramé (qui change leur clé)
  if (compiler) { yield; yield* preparerNeige(scene, ...compiler); for (const q of [sa, sc]) { compiler[0].compile(q, compiler[1], scene); yield; } }
}
/** Mes cibles au tir couché (true : un petit point noir dans une bague claire) ou debout (false : tout le disque noir). */
export function petites(on: boolean): void {
  if (!vue) return; const c = vue.cible, a = c.geo.attributes.position as THREE.BufferAttribute;
  for (let i = c.hauts.length - c.bagues; i < c.hauts.length; i++) a.setY(i, on ? c.hauts[i] : -4); a.needsUpdate = true; elargir(c.geo, c.hauts.length - c.bagues, c.bagues);
}
/** Couvre (ou découvre) ma cible k d'une plaque blanche : elle est tombée. */
export function cacher(k: number, on: boolean): void {
  if (!vue) return; const c = vue.cible, a = c.geo.attributes.position as THREE.BufferAttribute, n = (c.hauts.length - c.bagues) / 5;
  for (let i = k * n; i < (k + 1) * n; i++) a.setY(i, on ? c.hauts[i] : -4); a.needsUpdate = true; elargir(c.geo, k * n, n);
}

let pret = false;
/** Avance la construction, puis la compilation des matériaux enneigés (`compiler`), pendant au plus `budget` ms ; vrai quand le monde est prêt. */
export function preparerNoel(scene: THREE.Scene, budget: number, compiler: [THREE.WebGLRenderer, THREE.Camera] | null = null): boolean {
  if (pret) return true; chantier ??= construction(scene, compiler); const t0 = performance.now();
  do { if (chantier.next().done) return pret = true; } while (performance.now() - t0 < budget); return false;
}
/** Les réverbères et le poteau à ballon plantés sur la piste de vitesse : ni dessinés, ni allumés, ni solides pendant Noël. */
const gene = (x: number, y: number): boolean => Math.abs(x) < 24 && Math.abs(y) < 34 && surPiste(x, y), GENE = STATICS.filter(s => (s.tag === 'edgelamp' || s.tag === 'balpost') && gene(s.x, s.y)), PO = new THREE.Matrix4();
export function basculerNoel(scene: THREE.Scene, renderer: THREE.WebGLRenderer, n: boolean): void {
  if (n && !vue) { eclairer(scene, renderer, null); preparerNoel(scene, Infinity); }
  actif = n; eclairer(scene, renderer, n ? NOEL : null); basculerNeige(scene, n); geler(n);
  const peinture = scene.getObjectByName(NOM_PEINTURE); if (peinture) peinture.visible = !n;   // la peinture routière est sous la glace
  if (!vue) return;
  // le portail du jardin s'ouvre sur le stade : son aire, ses obstacles et son relief
  if (n) { poserGlace(surGlace); poserRelief(hauteur); ouvrirZone({ nom: 'stade', pietons: true, aire: AIRE_STADE.map(boiteAire), trottoirs: [], solides: solidesStade.map(c => ({ kind: 'circle' as const, ...c, z: 3, tag: 'noel-stade' })) }, -1); } else { fermerZone('stade', -1); poserRelief(null); poserGlace(null); }
  for (const o of vue.objets) o.visible = n; for (const o of vue.betes.objets) o.visible = false; (vue.ciel.material as THREE.MeshBasicMaterial).color.setScalar(1 / expoBase());
  generArbres(n ? arbreGene : null); poserRonds(GENE, !n); RETIRES.f = n ? gene : null; RETIRES.n++;
  { const po = scene.getObjectByName('poteaux-ballons') as THREE.InstancedMesh | undefined; if (po) { BALLOON_SPOTS.forEach(([x, y], i) => po.setMatrixAt(i, PO.makeTranslation(x, n && gene(x, y) ? -9 : groundSmooth(x, y), -y))); po.instanceMatrix.needsUpdate = true; } }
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
const ICI = { x: 0, y: 0, z: 0, h: 0, pente: 0, roulis: 0, allure: 0, tour: 0 }, champ = new THREE.Frustum(), PV = new THREE.Matrix4(), boule = new THREE.Sphere(new THREE.Vector3(), 11);
export function majNoel(t: number, camera: THREE.Camera): void {
  horloge = t; const tT = heureTraineau(t); if (!actif || !vue) return; const cam = camera.position;
  const loin = cacheStade(cam); for (const o of vue.objets) if (o.name.startsWith('noel-stade-')) o.visible = !loin;
  const { flocons, graine: g, lampes, teintes, liste, tr } = vue, p = flocons.geometry.attributes.position.array as Float32Array, L = 46, H = 17;
  for (let i = 0; i < NOEL.flocons; i++) { const a = g[i * 4], b = g[i * 4 + 1], c = g[i * 4 + 2], d = g[i * 4 + 3], v = 0.75 + 0.6 * d;
    p[i * 3] = cam.x - L / 2 + mod(a * L + t * 0.55 + 0.7 * Math.sin(t * 0.7 + d * 40) - cam.x, L); p[i * 3 + 1] = Math.max(0.1, cam.y - H * 0.55 + mod(b * H - t * v - cam.y, H)); p[i * 3 + 2] = cam.z - L / 2 + mod(c * L + 0.6 * Math.cos(t * 0.6 + a * 40) - cam.z, L); }
  flocons.geometry.attributes.position.needsUpdate = true;
  const s0 = traineau(tT, 5, ICI); boule.center.set(s0.x, s0.z + 1, -s0.y); camera.updateMatrixWorld(); champ.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const vu = champ.intersectsSphere(boule);
  for (let i = 0; i < tr.objets.length; i++) tr.objets[i].visible = vu; tr.maj(tT);
  const q = lampes.geometry.attributes.position.array as Float32Array, k = lampes.geometry.attributes.color.array as Float32Array, n = liste.length; k.set(teintes);
  for (let i = 0; i < n; i++) { const l = liste[i]; if (l.k < 0) continue; const s = 0.55 + 0.45 * Math.sin(t * 2.6 + l.k * 1.7); k[i * 3] *= s; k[i * 3 + 1] *= s; k[i * 3 + 2] *= s; }
  // traînée : chaque étincelle naît derrière le traîneau et s'éteint en retombant ; la première est le nez rouge
  for (let i = 0; i < TRAINE; i++) { const o = (n + i) * 3; if (i < 3) { q[o] = tr.nez.x; q[o + 1] = tr.nez.y; q[o + 2] = tr.nez.z; k[o] = 5; k[o + 1] = 0.25; k[o + 2] = 0.12; continue; }
    const age = (t * 0.55 + i / TRAINE) % 1, s = traine(tT - age / 0.55), e = (1 - age) * (0.6 + 0.4 * Math.sin(t * 17 + i * 5)) * 3; q[o] = s.x + 0.9 * Math.sin(i * 12.9) * (0.4 + age); q[o + 1] = s.y + 0.4 * Math.sin(i * 7.7) - age * age * 2.4; q[o + 2] = s.z + 0.9 * Math.cos(i * 4.1) * (0.4 + age); k[o] = e; k[o + 1] = e * 0.78; k[o + 2] = e * 0.36; }
  lampes.geometry.attributes.position.needsUpdate = lampes.geometry.attributes.color.needsUpdate = true;
}

const tP = new THREE.Vector3(); const traine = (t: number) => { const s = traineau(t, -1.4, ICI); return tP.set(s.x, s.z + 0.5, -s.y); };
/** Pour les tests. */
export const etatNoel = () => ({ construit: !!vue, actif, horloge, solides: STATICS.filter(s => s.tag === 'noel').length, lampes: vue?.liste.length ?? 0, neige: NEIGE.value[0], expo: +expoBase().toFixed(3) });
