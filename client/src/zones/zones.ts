// Zones au-delà de la place (T190, docs/domaines/zones.md) : le moteur. Rien d'une zone n'existe avant que la règle
// d'approche ne joue : ni octet, ni objet, ni solide. Ensuite : paquet récupéré (même origine, Cache API), décodé hors du
// fil, maillages montés par tranches de 4 ms, chacun dessiné une fois à taille nulle (tampons et états de rendu prêts),
// puis, en une image, la zone est montrée, les pièces du lointain qu'elle remplace cachées, ses solides inscrits et sa
// porte levée. Depuis T191 un paquet porte aussi ses textures et ses matériaux : chacun est celui d'un matériau de la place, avec
// d'autres textures, donc le même programme. Ce fichier ne connaît pas le jeu : jeu/zones.ts lui donne la scène et, à chaque pas, où est le joueur.
import { dansBoite } from './camera-mur';
import * as THREE from 'three';
import { inscrire } from '../decor/devant';
import { fermerZone, GRILLE, ouvrirZone, PORTE_MIN } from '@shared/world';
import { nomPaquet, VUE_M, ZONES, type ZoneCat, type ZoneSim } from '@shared/zones';
import type { BoxShape, SolidShape } from '@shared/world';
import { garer, peuplerPas, type Garee, type Peuple } from '@shared/comportements/vie-zones';
import { asseoir, type Assis } from '@shared/comportements/assis';
import { siegesDe, type Siege } from '@shared/siege';
import { cacherArbres } from './masque';
import { derriere, monterCopies, type Copies } from './inst';
import { partPortee, reculDe, voilee } from './recul';
import { cachee, profondeurDe, traversDe, type Boite } from './ecran';
import { approche, avancer, cycleNeuf, distancePorte, REGLES, retenue, type Cycle, type Entree } from './cycle';
import { deBase64, decompresser, lirePaquet, type MatZone, type PaquetZone } from './paquet';
import { hdBase } from '../hd';

/** Un paquet nomme ses matériaux ; ce sont ceux de la place, retrouvés par leur nom sur un maillage simple déjà dans la scène
 *  (donc déjà compilés pour cette forme : aucun programme de plus). Toujours le matériau d'origine, jamais sa variante du paquet
 *  photo : celle-ci lit des textures que la garde peut retirer en cours de partie. */
function materiau(scene: THREE.Scene, nom: string): THREE.Material | null {
  let m: THREE.Material | null = null, copies: THREE.Material | null = null;
  scene.traverse(o => { const x = o as THREE.Mesh; if (m || !x.isMesh || (x as unknown as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(x.material) || x.material.name !== nom) return;
    // T261 : un matériau que la place ne dessine qu'en instances (le bois des arbres) ne sert qu'aux modèles d'un paquet, dessinés de même
    if ((x as unknown as THREE.InstancedMesh).isInstancedMesh) { if (!o.name.startsWith('zone-')) copies ??= hdBase(x.material); } else m = hdBase(x.material); });
  return m ?? copies;
}
/** Le matériau `base` de la place avec les textures du paquet. Une texture remplace soit une propriété du matériau (`map`), soit
 *  l'uniforme du même nom que pose son crochet. Le crochet et la clé de programme restent ceux de `base` : three.js retrouve le
 *  programme déjà lié et ne garde de ce matériau que ses uniformes. */
function variante(base: THREE.Material, d: MatZone, tex: Map<string, THREE.Texture>): THREE.Material {
  const ud = base.userData; base.userData = {}; const c = base.clone(); base.userData = ud; c.userData = { ...ud }; c.name = d.nom;
  const props = c as unknown as Record<string, unknown>, unis: [string, THREE.Texture][] = [];
  for (const k in d.tex) { const t = tex.get(d.tex[k]); if (!t) throw new Error(`texture inconnue : ${d.tex[k]}`); if (k in c) props[k] = t; else unis.push([k, t]); }
  c.onBeforeCompile = (sh, r) => { base.onBeforeCompile(sh, r); for (const [k, t] of unis) sh.uniforms[k] = { value: t }; for (const k in d.uni) sh.uniforms[k] = { value: d.uni[k] }; };
  c.customProgramCacheKey = () => base.customProgramCacheKey();
  if (ud.seuilZone) c.alphaTest = ud.seuilZone as number;   // T323 : les feuillages gardent une découpe nette (uniforme, même programme)
  if (d.coul) (c as THREE.MeshLambertMaterial).color.setRGB(d.coul[0], d.coul[1], d.coul[2]);
  // T271 : la feuille de sol monte sur les terrasses mais ne cache jamais le joueur : pas de jumeau tramé, donc aucun programme de plus
  if (d.base === 'sol') c.userData.devant = false;
  if (d.opac !== undefined && c.transparent) c.opacity = d.opac;
  return c;
}
const FORMATS: Record<number, THREE.PixelFormat> = { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat };
const CACHE = 'obelisque-zones-';
const TRANCHE_MS = 4, DELAI_MS = 20000;

export interface Hote { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.Camera; veille: (on: boolean) => void }
/** Mesures du dernier chargement (ms), pour le rapport iPhone et la sonde. */
export interface MesuresZone { octets: number; cache: boolean; reseau: number; decodage: number; chantier: number; total: number; tranche: number; triangles: number; /** Mémoire graphique des textures (octets). */ textures: number }
interface Active {
  cat: ZoneCat; cycle: Cycle; essai: number; coupe: AbortController | null; paquet: PaquetZone | null; etatPaquet: Entree['paquet']; raison: string;
  retenue: number; mailles: THREE.Mesh[]; textures: THREE.Texture[]; materiaux: THREE.Material[]; bitmaps: Map<string, ImageBitmap>; geometries: THREE.BufferGeometry[]; copies: Copies | null; /** T283 : pièces de la place voilées au fond de la zone, et si elles le sont. */ voiles: THREE.Object3D[][]; voile: boolean[]; garees: Garee[]; assis: Assis[]; sieges: Siege[]; peuple: Peuple | null; montree: boolean; chantier: Generator<void, void, void> | null; fini: boolean; images: number; t0: number; tRecu: number; mes: MesuresZone | null;
}
/** Ce que le jeu ajoute à une zone (la foire des Tuileries, jeu/foire.ts) : ses obstacles, inscrits avec ceux du paquet, ses maillages, montés
 *  par le même chantier puis montrés avec les autres (un maillage de `mobiles` règle lui-même sa vue), et l'annonce de l'ouverture. */
export interface Plus { solides: () => SolidShape[]; mailles: () => Generator<void, { mailles: THREE.Mesh[]; mobiles: THREE.Mesh[] }, void>; montrer: (on: boolean) => void }
const PLUS = new Map<string, Plus>();
export function completerZone(nom: string, p: Plus): void { PLUS.set(nom, p); }
let hote: Hote | null = null, images = 0, envoiEnCours = false, joueurX = 0, joueurY = 0;
/** B549 : images au plus qu'un chantier attend, en tout, qu'un paquet photo ou personnes ait fini d'envoyer (≈ 2 s à 60 images par seconde). */
export const ATTENTE_MAX = 120;
/** Signe de la sortie pendant le chargement : les lisses ou les vantaux bougent un peu. */
const signe = (cat: ZoneCat, v: number) => { if (cat.porte < 0) GRILLE.min = v; else PORTE_MIN[cat.porte] = v; };
const zones: Active[] = ZONES.map(cat => ({ cat, cycle: cycleNeuf(), essai: 0, coupe: null, paquet: null, etatPaquet: 'attente', raison: '', retenue: -1, mailles: [], geometries: [], copies: null, voiles: (cat.voile ?? []).map(() => []), voile: (cat.voile ?? []).map(() => false), garees: [], assis: [], sieges: [], peuple: null, montree: false, textures: [], materiaux: [], bitmaps: new Map(), chantier: null, fini: false, images: 0, t0: 0, tRecu: 0, mes: null }));
export function brancherZones(h: Hote): void { hote = h; }

/** Adresse du paquet : `?zonebase=` (tests), sinon le dossier zones/ à côté de la page ; null pour une page ouverte en fichier. */
function adresse(cat: ZoneCat): string | null {
  const q = new URLSearchParams(location.search).get('zonebase'), base = q ?? (location.protocol === 'file:' ? null : 'zones/');
  return base === null ? null : new URL(base + nomPaquet(cat), document.baseURI).href;
}
async function recuperer(a: Active, essai: number): Promise<void> {
  const { cat } = a, url = adresse(cat); a.t0 = performance.now();
  if (!url) throw new Error('pas de paquet ici');
  const coupe = a.coupe = new AbortController(), delai = setTimeout(() => coupe.abort(), DELAI_MS), nom = CACHE + nomPaquet(cat);
  try {
    let texte: string | null = null, duCache = false;
    try {
      for (const k of await caches.keys()) if (k.startsWith(CACHE + cat.nom + '-') && k !== nom) await caches.delete(k);
      const r = await (await caches.open(nom)).match(url); if (r) { texte = await r.text(); duCache = true; }
    } catch { /* pas de cache ici (cadre isolé) */ }
    if (texte === null) {
      // T196 : priorité basse (ignorée là où elle n'existe pas) : le paquet d'une zone ne passe pas devant les paquets photo et personnes
      const r = await fetch(url, { signal: coupe.signal, credentials: 'same-origin', priority: 'low' } as RequestInit);
      if (!r.ok) throw new Error(`paquet absent (${r.status})`);
      if (Number(r.headers.get('content-length') ?? 0) > cat.octetsMax) throw new Error('paquet au-dessus du budget');
      texte = await r.text();
    }
    if (texte.length > cat.octetsMax) throw new Error('paquet au-dessus du budget');
    const t1 = performance.now(), paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length);
    // les images du paquet sont décodées ici, hors du fil principal : le chantier n'a plus qu'à les envoyer
    const images = new Map<string, ImageBitmap>();
    for (const t of paquet.tex) if (!t.c) images.set(t.nom, await createImageBitmap(new Blob([t.data as BlobPart], { type: t.type }), { premultiplyAlpha: 'none' }));   // T271 : une découpe prémultipliée aurait un liseré noir
    if (coupe.signal.aborted || a.essai !== essai) { for (const b of images.values()) b.close(); return; }
    a.bitmaps = images;
    if (!duCache) try { await (await caches.open(nom)).put(url, new Response(texte, { headers: { 'Content-Type': 'text/plain' } })); } catch { /* quota, cadre isolé */ }
    a.paquet = paquet; a.tRecu = performance.now();
    a.mes = { octets: texte.length, cache: duCache, reseau: t1 - a.t0, decodage: a.tRecu - t1, chantier: 0, total: 0, tranche: 0, triangles: paquet.mailles.reduce((n, m) => n + m.tri, 0), textures: paquet.gpu };
    a.etatPaquet = 'recu';
  } finally { clearTimeout(delai); }
}
/** Le chantier : une étape par texture (envoyée à la carte graphique avec ses mipmaps), une par maillage, puis les programmes, puis une image où tout est dessiné à taille nulle. */
function* chantier(a: Active): Generator<void, void, void> {
  const h = hote!, p = a.paquet!, plus = PLUS.get(a.cat.nom);
  if (plus) p.sim.solides.push(...plus.solides());   // avant les gens : personne ne traverse un manège
  const mats = new Map<string, THREE.Material | null>(), tex = new Map<string, THREE.Texture>();
  let attendu = 0;
  for (const t of p.tex) {
    // B549 : une texture ne s'envoie pas dans l'image où un autre paquet envoie les siennes, sauf à attendre trop longtemps
    while (envoiEnCours && attendu < ATTENTE_MAX) { attendu++; yield; }
    const x = t.c ? new THREE.DataTexture(t.data, t.l, t.h, FORMATS[t.c]) : new THREE.Texture(a.bitmaps.get(t.nom));
    x.flipY = false; x.unpackAlignment = 1; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter;
    if (t.rep) x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.anisotropy = t.aniso; if (t.srgb) x.colorSpace = THREE.SRGBColorSpace;
    x.needsUpdate = true; h.renderer.initTexture(x); a.textures.push(x); tex.set(t.nom, x);
    yield;
  }
  for (const d of p.mats) {
    const base = materiau(h.scene, d.base); if (!base) throw new Error(`matériau inconnu : ${d.base}`);
    const c = variante(base, d, tex); a.materiaux.push(c); mats.set(d.nom, c);
  }
  const parNom = (nom: string) => { if (!mats.has(nom)) mats.set(nom, materiau(h.scene, nom)); return mats.get(nom) ?? null; };
  const modeles = new Map<string, { geo: THREE.BufferGeometry; mat: string; ordre: number; ombre: boolean }>();
  for (const m of p.mailles) {
    if (!m.modele && !mats.has(m.mat)) mats.set(m.mat, materiau(h.scene, m.mat));
    const mat = mats.get(m.mat); if (!mat && !m.modele) throw new Error(`matériau inconnu : ${m.mat}`);
    const g = new THREE.BufferGeometry();
    for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); a.geometries.push(g);
    if (m.modele) { modeles.set(m.nom, { geo: g, mat: m.mat, ordre: m.ordre, ombre: m.ombre }); yield; continue; }
    // B548 : un nom propre à la zone, jamais celui d'une pièce de la place qu'elle remplace
    const o = new THREE.Mesh(g, mat!); o.name = `zone-${a.cat.nom}-${m.nom}`; o.matrixAutoUpdate = false; o.visible = false; o.receiveShadow = m.ombre; o.renderOrder = m.ordre; if (m.portee) o.userData.portee = m.portee; a.mailles.push(o);
    yield;
  }
  if (p.inst.length) {
    // le gabarit d'un matériau dérivé est celui de sa base
    a.copies = monterCopies(h.scene, a.cat.nom, p.inst, modeles, parNom, n => p.mats.find(d => d.nom === n)?.base ?? n);
    a.copies.maj(joueurX, joueurY); a.mailles.push(...a.copies.mailles); a.geometries.push(...a.copies.geometries);
    yield;
  }
  if (plus) { const q = yield* plus.mailles(); for (const o of q.mailles) { o.userData.mobile = q.mobiles.includes(o); a.mailles.push(o); a.geometries.push(o.geometry); } yield; }
  // T280 puis T270 : gens assis et voitures garées (leurs solides rejoignent ceux du paquet avant l'ouverture) puis passants, par tranches
  a.sieges = siegesDe(p.sim, p.vie, p.inst);
  a.assis = asseoir(p.sim, p.vie, p.inst);
  a.garees = garer(p.sim, p.vie, a.cat); yield;
  a.peuple = yield* peuplerPas(p.sim, p.vie, a.cat);
  a.peuple.assis = a.assis;
  let lies = false; const groupe = new THREE.Group(); for (const o of a.mailles) groupe.add(o);
  // les programmes sont demandés sans rien dessiner (ceux de la place servent déjà : rien à lier pour le pilote) ; borne de 3 s
  // T263 : le décor de la zone suit la règle du décor tramé ; ses jumeaux sont demandés image après image (decor/devant.ts)
  inscrire(groupe);
  h.renderer.compileAsync(groupe, h.camera, h.scene).then(() => { lies = true; }, () => { lies = true; });
  const t = performance.now(); while (!lies && performance.now() - t < 3000) yield;
  // une image à taille nulle : tampons envoyés, même programme, même cible et mêmes états que le vrai dessin
  for (const o of a.mailles) { o.matrix.makeScale(1e-5, 1e-5, 1e-5); o.matrixWorldNeedsUpdate = true; o.frustumCulled = false; o.visible = true; h.scene.add(o); }
  a.images = images; while (images < a.images + 2) yield;
  for (const o of a.mailles) { o.visible = false; o.matrix.identity(); o.matrixWorldNeedsUpdate = true; o.frustumCulled = !o.userData.mobile; }
}
function liberer(a: Active): void {
  fermerZone(a.cat.nom, a.cat.porte); montrer(a, false);
  for (const o of a.mailles) { o.removeFromParent(); if (o instanceof THREE.InstancedMesh) o.dispose(); }
  for (const g of a.geometries) g.dispose();
  for (const m of a.materiaux) m.dispose();
  for (const t of a.textures) t.dispose();
  for (const b of a.bitmaps.values()) b.close();
  a.sieges = []; a.mailles = []; a.geometries = []; a.copies = null; a.materiaux = []; a.textures = []; a.bitmaps = new Map(); a.paquet = null; a.chantier = null; a.fini = false; a.etatPaquet = 'attente'; a.essai++; a.coupe?.abort(); a.coupe = null;
}
/** T283 : un maillage du paquet qui a une portée rétrécit vers le sol sur son dernier cinquième, puis n'est plus dessiné. */
function aPortee(o: THREE.Mesh, r: number): void {
  const b = o.geometry.boundingBox!, dx = Math.max(b.min.x - joueurX, 0, joueurX - b.max.x), dz = Math.max(b.min.z + joueurY, 0, -joueurY - b.max.z), part = partPortee(Math.hypot(dx, dz), r);
  if (part <= 0) { o.visible = false; return; }
  if (o.matrix.elements[5] !== part) { o.matrix.elements[5] = part; o.matrixWorldNeedsUpdate = true; }
}
/** T283 : met les pièces voilées de la place hors de la couche que la caméra dessine (leur `visible` reste à leur domaine). */
function voiler(a: Active, k: number, on: boolean): void {
  if (a.voile[k] === on) return; a.voile[k] = on;
  for (const o of a.voiles[k]) couche(o, 1, on);
}
/** Une pièce de la place sort de la couche dessinée tant qu'une raison au moins le demande (1 : voile, 2 : murs de la zone). */
function couche(o: THREE.Object3D, raison: number, on: boolean): void {
  const m = on ? (o.userData.zc as number | 0) | raison : (o.userData.zc as number | 0) & ~raison;
  o.userData.zc = m; o.layers.set(m ? 31 : 0);
}
// T288 : ce que les murs de la zone où est la caméra cachent de la place (zones/ecran.ts). Les pièces fixes de la place, relevées
// quand une zone est montrée ; une pièce qui bouge ensuite sort de la liste pour de bon.
interface Fixe { o: THREE.Object3D; x0: number; x1: number; y0: number; y1: number; top: number; mx: number; my: number; mz: number; b: Boite; hors: boolean }
const fixes: Fixe[] = [], boite = new THREE.Box3();
let ecranDe: Active | null = null, ecranOn = true, oeilX = NaN, oeilY = NaN, oeilH = NaN;
/** Sonde et tests : coupe la règle des murs (tout est redessiné), et dit combien de pièces elle retire. */
export function ecranZones(on?: boolean): { on: boolean; fixes: number; hors: number } { if (on !== undefined) ecranOn = on; return { on: ecranOn, fixes: fixes.length, hors: fixes.reduce((n, c) => n + +c.hors, 0) }; }
function releverFixes(): void {
  for (const c of fixes) if (c.hors) couche(c.o, 2, false);
  fixes.length = 0; ecranDe = null; oeilX = NaN;
  if (!zones.some(z => z.montree && z.cat.ecran)) return;
  hote!.scene.traverse(o => {
    const w = o as THREE.InstancedMesh;
    if (!w.isMesh || !o.frustumCulled || (o as THREE.SkinnedMesh).isSkinnedMesh || o.name.startsWith('zone-') || ZONES.some(z => z.remplace.includes(o.name))) return;
    if (w.isInstancedMesh) { if (w.count < 1 || w.instanceMatrix.usage !== THREE.StaticDrawUsage) return; if (!w.boundingBox) w.computeBoundingBox(); boite.copy(w.boundingBox!); }
    else { if (!w.geometry.boundingBox) w.geometry.computeBoundingBox(); boite.copy(w.geometry.boundingBox!); }
    if (boite.isEmpty()) return;
    const e = o.matrixWorld.elements; boite.applyMatrix4(o.matrixWorld);
    fixes.push({ o, x0: boite.min.x, x1: boite.max.x, y0: -boite.max.z, y1: -boite.min.z, top: boite.max.y, mx: e[12], my: e[13], mz: e[14], b: [0, 0, 0, 0], hors: false });
  });
}
function ecran(): void {
  const cam = hote!.camera.position, x = cam.x, y = -cam.z;
  let a: Active | null = null;
  if (ecranOn) for (const z of zones) if (z.montree && z.cat.ecran && z.paquet!.sim.aire.some(b => dansBoite(b, x, y)) && !z.cat.murs?.some(b => dansBoite(b, x, y))) { a = z; break; }
  // rien à refaire tant que l'œil n'a pas bougé d'un quart de mètre (la marge de l'œil le couvre)
  if (a === ecranDe && Math.abs(x - oeilX) < 0.25 && Math.abs(y - oeilY) < 0.25 && Math.abs(cam.y - oeilH) < 0.25) return;
  if (a && a !== ecranDe) for (const c of fixes) {
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (let k = 0; k < 4; k++) { const px = k & 1 ? c.x1 : c.x0, py = k & 2 ? c.y1 : c.y0, s = profondeurDe(a.cat, px, py), t = traversDe(a.cat, px, py); s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    c.b[0] = s0; c.b[1] = s1; c.b[2] = t0; c.b[3] = t1;
  }
  ecranDe = a; oeilX = x; oeilY = y; oeilH = cam.y;
  const s = a ? profondeurDe(a.cat, x, y) : 0, t = a ? traversDe(a.cat, x, y) : 0;
  for (let k = fixes.length - 1; k >= 0; k--) {
    const c = fixes[k], e = c.o.matrixWorld.elements, fixe = e[12] === c.mx && e[13] === c.my && e[14] === c.mz;
    const hors = fixe && a !== null && cachee(a.cat, s, t, cam.y, c.b, c.top);
    if (hors !== c.hors) { c.hors = hors; couche(c.o, 2, hors); }
    if (!fixe) { fixes[k] = fixes[fixes.length - 1]; fixes.pop(); }
  }
}
function montrer(a: Active, on: boolean): void {
  for (const o of a.mailles) o.visible = on;
  // T283 : une pièce remplacée qui dit `garde` (maillage d'instances) n'est pas cachée : ses `garde` premières copies restent
  // (les images d'arbres des terrasses, que le paquet ne redessine pas : rien ne change au-dessus du mur quand le jardin ouvre)
  for (let k = 0; k < a.voiles.length; k++) { voiler(a, k, false); a.voiles[k].length = 0; }
  hote!.scene.traverse(o => {
    // un maillage sans nom est reconnu au nom de son matériau ; jamais une pièce d'une zone
    const nom = o.name || ((o as THREE.Mesh).isMesh && !Array.isArray((o as THREE.Mesh).material) ? ((o as THREE.Mesh).material as THREE.Material).name : '');
    if (on && nom && !o.name.startsWith('zone-')) for (let k = 0; k < a.voiles.length; k++) if (a.cat.voile![k].noms.includes(nom)) a.voiles[k].push(o);
    if (!a.cat.remplace.includes(o.name)) return;
    const w = o as THREE.InstancedMesh, garde = o.userData.garde as number | undefined;
    if (w.isInstancedMesh && garde) { o.userData.plein ??= w.count; w.count = on ? garde : o.userData.plein as number; } else o.visible = !on;
  });
  // les arbres de la place restent cachés dans toutes les zones montrées (T280 : elles peuvent être deux)
  a.montree = on && a.paquet !== null; PLUS.get(a.cat.nom)?.montrer(a.montree);
  releverFixes();
  const vues = zones.filter(z => z.montree);
  cacherArbres(!vues.length ? AUCUNE : vues.length === 1 ? vues[0].paquet!.sim.aire : vues.flatMap(z => z.paquet!.sim.aire));
}

/** À chaque pas de simulation : fait avancer le cycle de chaque zone et exécute son ordre. */
/** Entrée du cycle, remplie à chaque pas (aucune allocation par pas : règle de docs/domaines/performance.md). */
const AUCUNE: BoxShape[] = [];
const E: Entree = { ceder: false, t: 0, x: 0, y: 0, vx: 0, vy: 0, peutCharger: false, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false };
/** `mobiles` : les zones ouvertes où quelque chose de mobile (hors mon joueur) se trouve au-delà du bord de la place, un bit par rang
 *  dans `ZONES` (jeu/zones-mobiles.ts). */
export function pasZones(t: number, x: number, y: number, vx: number, vy: number, peutCharger: boolean, doitFermer: boolean, mobiles: number, niveau = Infinity): void {
  if (!hote) return;
  joueurX = x; joueurY = y;
  E.t = t; E.x = x; E.y = y; E.vx = vx; E.vy = vy; E.doitFermer = doitFermer;
  // la place et une zone à la fois : tant qu'une zone n'est pas au repos, les autres n'ont pas le droit de charger. T280 : sauf une zone
  // ouverte qui ne peut pas se fermer (quelque chose de mobile dedans : voiture laissée, promeneur, autre joueur) ; elle reste et
  // l'autre ouvre à côté d'elle, pour que mon joueur entre toujours sans que rien ne saute ni ne disparaisse.
  let prise: Active | null = null;
  for (let k = 0; k < zones.length && !prise; k++) { const e = zones[k].cycle.etat; if (e !== 'repos' && e !== 'echec' && !(e === 'ouverte' && (mobiles & (1 << k)))) prise = zones[k]; }
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], cat = a.cat, cycle = a.cycle;
    // T192 : un serveur en ligne qui ne connaît pas cette zone la tient fermée, les autres ouvrent comme avant
    const sourd = niveau < cat.proto;
    E.doitFermer = doitFermer || sourd; E.peutCharger = peutCharger && !sourd;
    // T196 : voulue mais retenue par une garde (jamais par une autre zone en cours) : signe à la porte, SIGNE_S s au plus
    if (retenue(cycle, cat, E)) { if (a.retenue < 0) a.retenue = t; } else a.retenue = -1;
    E.peutCharger = peutCharger && !sourd && (!prise || prise === a); E.paquet = a.etatPaquet; E.chantierFini = a.fini; E.occupee = (mobiles & (1 << k)) !== 0;
    // T192 : la zone ouverte cède sa place à celle vers laquelle je me dirige (jamais avec quelque chose de mobile dedans). T280 : à
    // deux zones, celle qui s'est vidée se ferme dès que sa porte est la plus lointaine et à plus de VUE_M (rien ne part en vue).
    E.ceder = false;
    if (cycle.etat === 'ouverte' && peutCharger) for (let j = 0; j < zones.length; j++) {
      const b = zones[j]; if (j === k) continue;
      if (b.cycle.etat === 'repos') { if (b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto && approche(b.cat, E)) E.ceder = true; }
      else if (b.cycle.etat !== 'echec') { const d = distancePorte(cat, x, y); if (d > VUE_M && distancePorte(b.cat, x, y) < d - 3) E.ceder = true; }
    }
    const o = avancer(cycle, cat, E);
    if (o === 'charger') { a.etatPaquet = 'attente'; a.raison = ''; const essai = ++a.essai; recuperer(a, essai).catch(err => { if (a.essai === essai) { a.etatPaquet = 'echec'; a.raison = String((err as Error)?.message ?? err); } }); }
    else if (o === 'abandonner') { if (cycle.etat !== 'echec') a.raison = 'abandonné'; liberer(a); }
    else if (o === 'ouvrir') { montrer(a, true); ouvrirZone(a.paquet!.sim, cat.porte); if (a.mes) a.mes.total = performance.now() - a.t0; }
    else if (o === 'veille') hote.veille(true);
    else if (o === 'reveil') hote.veille(false);
    else if (o === 'liberer') liberer(a);
    // signe à la porte pendant le chargement : les lisses battent un peu, sans rien de plus à dessiner
    if (cycle.etat === 'charge' || cycle.etat === 'chantier' || (cycle.etat === 'repos' && a.retenue >= 0 && t - a.retenue < REGLES.SIGNE_S)) signe(cat, 0.14 + 0.08 * Math.sin(t * 5));
    else if (cycle.etat === 'repos' || cycle.etat === 'echec') signe(cat, 0);
  }
}
/** À chaque image, avant le rendu : une tranche de chantier. `envoi` (T196) : un paquet photo ou personnes vient d'envoyer des
 *  octets de texture dans cette image ; le chantier n'y fait alors qu'une étape (une texture ou un maillage) au lieu d'une
 *  tranche de 4 ms. (Passer son tour tant qu'un paquet envoie a été essayé : la zone n'ouvrait qu'une fois les paquets finis,
 *  7 à 20 s.) Depuis T191 le paquet d'une zone porte des textures, une étape chacune : elles n'attendent pas une image sans
 *  `envoi`, ce qui reste à mesurer puis à trancher (B549, docs/lieux/moteur.md). */
export function imageZones(envoi = false): void {
  images++; envoiEnCours = envoi;
  if (hote && fixes.length) ecran();
  for (const a of zones) {
    if (a.copies && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) a.copies.maj(joueurX, joueurY);
    // T271 : ce que la caméra a tout entier dans son dos n'est pas dessiné
    if (hote && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) {
      for (const o of a.mailles) { if (o.userData.mobile) continue; o.visible = !derriere(hote.camera, o instanceof THREE.InstancedMesh ? o.boundingBox : o.geometry.boundingBox); if (o.visible && o.userData.portee) aPortee(o, o.userData.portee as number); }
      // T283 : au fond de la zone, les pièces basses ou plates de la place (`voile`) ne sont plus dessinées
      if (a.cat.voile) { const r = reculDe(joueurX, joueurY); for (let k = 0; k < a.cat.voile.length; k++) voiler(a, k, voilee(r, a.voile[k], a.cat.voile[k].recul)); }
    }
    if (a.cycle.etat !== 'chantier' || a.fini || !a.paquet) continue;
    a.chantier ??= chantier(a);
    const t0 = performance.now();
    try { do { if (a.chantier.next().done) { a.fini = true; if (a.mes) a.mes.chantier = performance.now() - a.tRecu; break; } } while (!envoi && performance.now() - t0 < TRANCHE_MS); }
    catch (err) { a.etatPaquet = 'echec'; a.raison = String((err as Error)?.message ?? err); a.cycle.etat = 'charge'; }
    if (a.mes) a.mes.tranche = Math.max(a.mes.tranche, performance.now() - t0);
  }
}
const montree = (a: Active) => a.paquet !== null && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans');
const loinDe = (a: Active) => distancePorte(a.cat, joueurX, joueurY);
let vivante: Active | null = null;
/** T270 : les passants à montrer (jeu/vie-zones.ts) : ceux de la zone montrée. T280 : à deux zones, les places de réserve vont à
 *  celle dont la porte est la plus proche, et ne la quittent que quand l'ancienne porte est à plus de VUE_M (ses gens sont alors
 *  trop petits pour qu'on les voie partir), avec 3 m de marge : rien ne bascule d'un pas à l'autre sur la ligne médiane. */
export function vieOuverte(): Peuple | null {
  if (vivante && !montree(vivante)) vivante = null;
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k]; if (a === vivante || !montree(a)) continue;
    if (!vivante || (loinDe(vivante) > VUE_M && loinDe(a) < loinDe(vivante) - 3)) vivante = a;
  }
  return vivante ? vivante.peuple : null;
}
/** T301 : les places assises de la zone montrée qui contient ou approche (x, y) ; aucune sur la place. */
export function siegesPres(x: number, y: number, r: number, out: Siege[]): Siege[] {
  out.length = 0;
  for (let k = 0; k < zones.length; k++) if (montree(zones[k])) for (const s of zones[k].sieges) if (Math.abs(s.x - x) < r && Math.abs(s.y - y) < r) out.push(s);
  return out;
}
/** Les voitures garées des zones montrées (seule une rue en porte) : elles restent dessinées tant que leurs solides sont là. */
export function gareesOuvertes(): Garee[] | undefined {
  for (let k = 0; k < zones.length; k++) if (montree(zones[k]) && zones[k].garees.length) return zones[k].garees;
  return undefined;
}
/** État lisible de chaque zone (rapport iPhone, crochets de test). */
export const etatZones = () => zones.map(a => ({ nom: a.cat.nom, etat: a.cycle.etat, echecs: a.cycle.echecs, raison: a.raison, mesures: a.mes, mailles: a.mailles.length }));
/** T281 : la zone montrée dont l'aire contient (x, y), au-delà de sa porte ; undefined sur la place. */
export function zoneIci(x: number, y: number): { cat: ZoneCat; aire: ZoneSim['aire'] } | undefined {
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], c = a.cat;
    if (montree(a) && (x - c.x) * c.nx + (y - c.y) * c.ny > 0 && a.paquet!.sim.aire.some(b => dansBoite(b, x, y))) return { cat: c, aire: a.paquet!.sim.aire };
  }
  return undefined;
}
