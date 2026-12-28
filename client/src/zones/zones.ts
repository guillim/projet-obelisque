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
import { CACHE_ZONES, LIEE, LOIN_M, nomPaquet, NIVEAU, PARENT, porteEntre, porteEnVue, PORTES, porteVers, rangEn, sansMurs as estSansMurs, VUE_M, ZONES, type ZoneCat, type ZoneSim } from '@shared/zones';
import type { BoxShape, SolidShape } from '@shared/world';
import { garer, peuplerPas, type Garee, type Peuple } from '@shared/comportements/vie-zones';
import { asseoir, type Assis } from '@shared/comportements/assis';
import { siegesDe, type Siege } from '@shared/siege';
import { cacherArbres } from './masque';
import { derriere, monterCopies, type Copies } from './inst';
import { MARGE_VOILE, partPortee, reculDe, voilee } from './recul';
import { cachee, profondeurDe, traversDe, type Boite } from './ecran';
import { approche, avancer, chemin, cycleNeuf, distancePorte, REGLES, retenue, type Cycle, type Entree } from './cycle';
import { hypot } from '@shared/maths';
import { COTES, type PorteBarree } from '@shared/portes';
import { deBase64, decompresser, lirePaquet, solPlat, type MatZone, type PaquetZone } from './paquet';
import { hdBase } from '../hd';
import { vitreSansPalais } from '../decor/vitrages';

/** Un paquet nomme ses matériaux ; ce sont ceux de la place, retrouvés par leur nom sur un maillage simple déjà dans la scène
 *  (donc déjà compilés pour cette forme : aucun programme de plus). Toujours le matériau d'origine, jamais sa variante du paquet
 *  photo : celle-ci lit des textures que la garde peut retirer en cours de partie. */
export function materiau(scene: THREE.Scene, nom: string): THREE.Material | null {
  let m: THREE.Material | null = null, copies: THREE.Material | null = null;
  scene.traverse(o => { const x = o as THREE.Mesh; if (m || !x.isMesh || (x as unknown as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(x.material) || x.material.name !== nom) return;
    // T261 : un matériau que la place ne dessine qu'en instances (le bois des arbres) ne sert qu'aux modèles d'un paquet, dessinés de même
    if ((x as unknown as THREE.InstancedMesh).isInstancedMesh) { if (!o.name.startsWith('zone-')) copies ??= hdBase(x.material); } else m = hdBase(x.material); });
  return m ?? copies;
}
/** Le matériau `base` de la place avec les textures du paquet. Une texture remplace soit une propriété du matériau (`map`), soit
 *  l'uniforme du même nom que pose son crochet. Le crochet et la clé de programme restent ceux de `base` : three.js retrouve le
 *  programme déjà lié et ne garde de ce matériau que ses uniformes. */
export function variante(base: THREE.Material, d: MatZone, tex: Map<string, THREE.Texture>): THREE.Material {
  const ud = base.userData; base.userData = {}; const c = base.clone(); base.userData = ud; c.userData = { ...ud }; c.name = d.nom;
  const props = c as unknown as Record<string, unknown>, unis: [string, THREE.Texture][] = [];
  for (const k in d.tex) { const t = tex.get(d.tex[k]); if (!t) throw new Error(`texture inconnue : ${d.tex[k]}`); if (k in c) props[k] = t; else unis.push([k, t]); }
  c.onBeforeCompile = (sh, r) => { base.onBeforeCompile(sh, r); vitreSansPalais(sh); for (const [k, t] of unis) sh.uniforms[k] = { value: t }; for (const k in d.uni) sh.uniforms[k] = { value: d.uni[k] }; };
  c.customProgramCacheKey = () => base.customProgramCacheKey();
  if (ud.seuilZone) c.alphaTest = ud.seuilZone as number;   // T323 : les feuillages gardent une découpe nette (uniforme, même programme)
  if (d.coul) (c as THREE.MeshLambertMaterial).color.setRGB(d.coul[0], d.coul[1], d.coul[2]);
  // T271 : la feuille de sol monte sur les terrasses mais ne cache jamais le joueur : pas de jumeau tramé, donc aucun programme de plus
  // T505 : `plein`, le mur qu'on voit derrière celui que la caméra ouvre
  if (d.base === 'sol' || d.plein) c.userData.devant = false;
  if (d.opac !== undefined && c.transparent) c.opacity = d.opac;
  return c;
}
const FORMATS: Record<number, THREE.PixelFormat> = { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat };
const TRANCHE_MS = 4;

export interface Hote { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.Camera; veille: (on: boolean) => void }
/** Mesures du dernier chargement (ms), pour le rapport iPhone et la sonde. */
export interface MesuresZone { octets: number; cache: boolean; reseau: number; decodage: number; chantier: number; total: number; tranche: number; triangles: number; /** Mémoire graphique des textures (octets). */ textures: number }
interface Active {
  /** Octets du paquet reçus par cet essai (T531 : temps annoncé derrière l'écran de chargement). */ recu: number;
  cat: ZoneCat; cycle: Cycle; essai: number; /** T441 : temps de jeu (s) depuis le dernier progrès du chargement, et depuis son début ; la page est passée en arrière-plan pendant cet essai. */ arret: number; duree: number; absente: boolean; coupe: AbortController | null; paquet: PaquetZone | null; etatPaquet: Entree['paquet']; raison: string;
  retenue: number; mailles: THREE.Mesh[]; textures: THREE.Texture[]; materiaux: THREE.Material[]; bitmaps: Map<string, ImageBitmap>; geometries: THREE.BufferGeometry[]; copies: Copies | null; /** T283 : pièces de la place voilées au fond de la zone, et si elles le sont. */ voiles: THREE.Object3D[][]; voile: boolean[]; garees: Garee[]; assis: Assis[]; sieges: Siege[]; peuple: Peuple | null; montree: boolean; /** T381, chaîne de zones : solides et aire inscrits. */ inscrite: boolean; chantier: Generator<void, void, void> | null; fini: boolean; images: number; t0: number; tRecu: number; mes: MesuresZone | null;
}
/** Ce que le jeu ajoute à une zone (la foire des Tuileries, jeu/foire.ts) : ses obstacles, inscrits avec ceux du paquet, ses maillages, montés
 *  par le même chantier puis montrés avec les autres (un maillage de `mobiles` règle lui-même sa vue), et l'annonce de l'ouverture. */
export interface Plus { solides: () => SolidShape[]; mailles: () => Generator<void, { mailles: THREE.Mesh[]; mobiles: THREE.Mesh[] }, void>; montrer: (on: boolean) => void }
const PLUS = new Map<string, Plus>();
export function completerZone(nom: string, p: Plus): void { PLUS.set(nom, p); }
let hote: Hote | null = null, images = 0, envoiEnCours = false, joueurX = 0, joueurY = 0;
/** B549 : images au plus qu'un chantier attend, en tout, qu'un paquet photo ou personnes ait fini d'envoyer (≈ 2 s à 60 images par seconde). */
export const ATTENTE_MAX = 120;
const signeDe = (t: number) => 0.14 + 0.08 * Math.sin(t * 5);
/** Signe de la sortie pendant le chargement : les lisses ou les vantaux bougent un peu. */
const signe = (a: Active, v: number) => { if (a.cat.porte === -1) GRILLE.min = v; else if (a.cat.porte >= 0) PORTE_MIN[a.cat.porte] = v; };
const zones: Active[] = ZONES.map(cat => ({ cat, cycle: cycleNeuf(), essai: 0, arret: 0, duree: 0, recu: 0, absente: false, coupe: null, paquet: null, etatPaquet: 'attente', raison: '', retenue: -1, mailles: [], geometries: [], copies: null, voiles: (cat.voile ?? []).map(() => []), voile: (cat.voile ?? []).map(() => false), garees: [], assis: [], sieges: [], peuple: null, montree: false, inscrite: false, textures: [], materiaux: [], bitmaps: new Map(), chantier: null, fini: false, images: 0, t0: 0, tRecu: 0, mes: null }));
export function brancherZones(h: Hote): void {
  hote = h;
  document.addEventListener?.('visibilitychange', () => { if (document.hidden) for (const a of zones) a.absente = true; });
}

/** Adresse du paquet : `?zonebase=` (tests), sinon le dossier zones/ à côté de la page ; null pour une page ouverte en fichier. */
function adresse(cat: ZoneCat): string | null {
  const q = new URLSearchParams(location.search).get('zonebase'), base = q ?? (location.protocol === 'file:' ? null : 'zones/');
  return base === null ? null : new URL(base + nomPaquet(cat), document.baseURI).href;
}
/** T441 : le corps d'une réponse, morceau par morceau : chacun dit que le transfert avance. */
async function lireCorps(avance: (recu: number) => void, r: Response, max: number): Promise<string> {
  if (!r.body?.getReader) return r.text();
  const flux = r.body.getReader(), texte = new TextDecoder(); let t = '';
  for (;;) {
    const { done, value } = await flux.read(); if (done) return t + texte.decode();
    t += texte.decode(value, { stream: true }); avance(t.length);
    if (t.length > max) { void flux.cancel(); throw new Error('paquet au-dessus du budget'); }
  }
}
/** Le texte d'un paquet, du cache ou du réseau ; null si l'essai est abandonné entre-temps. */
async function telecharger(cat: ZoneCat, url: string, coupe: AbortController, avance: (recu: number) => void): Promise<{ texte: string; duCache: boolean } | null> {
  const nom = CACHE_ZONES + nomPaquet(cat);
  try {
    for (const k of await caches.keys()) if (k.startsWith(CACHE_ZONES + cat.nom + '-') && k !== nom) await caches.delete(k);
    const r = await (await caches.open(nom)).match(url); if (r) return { texte: await r.text(), duCache: true };
  } catch { /* pas de cache ici (cadre isolé) */ }
  if (coupe.signal.aborted) return null;
  // T196 : priorité basse (ignorée là où elle n'existe pas) : le paquet d'une zone ne passe pas devant les paquets photo et personnes
  const r = await fetch(url, { signal: coupe.signal, credentials: 'same-origin', priority: 'low' } as RequestInit);
  if (!r.ok) throw new Error(`paquet absent (${r.status})`);
  if (Number(r.headers.get('content-length') ?? 0) > cat.octetsMax) throw new Error('paquet au-dessus du budget');
  avance(0); return { texte: await lireCorps(avance, r, cat.octetsMax), duCache: false };
}
/** Rangé après coup : une écriture lente ne retient pas la zone. */
async function ranger(cat: ZoneCat, url: string, texte: string): Promise<void> {
  try { await (await caches.open(CACHE_ZONES + nomPaquet(cat))).put(url, new Response(texte, { headers: { 'Content-Type': 'text/plain' } })); } catch { /* quota, cadre isolé */ }
}
/** T550 : le paquet demandé d'avance, resté compressé (2 Mo au plus, un seul à la fois) : la porte vers laquelle on roule, quand deux autres
 *  lieux sont encore ouverts (`libre`). Rien n'est décodé ni monté : deux lieux au plus, comme avant. */
interface Avance { k: number; coupe: AbortController; bruit: (recu: number) => void; octets: number; sans: number; voulu: number; recu: Promise<{ texte: string; duCache: boolean } | null> }
let avance: Avance | null = null, avanceApres = 0;
function demander(k: number, t: number): void {
  const { cat } = zones[k], url = adresse(cat); if (!url) return;
  const a: Avance = { k, coupe: new AbortController(), bruit: n => { a.sans = 0; a.octets = n; }, octets: 0, sans: 0, voulu: t, recu: Promise.resolve(null) };
  a.recu = telecharger(cat, url, a.coupe, n => a.bruit(n));
  a.recu.then(r => { if (r && !r.duCache) void ranger(cat, url, r.texte); }, () => { if (avance === a) { avance = null; avanceApres = E.t + REGLES.REESSAI; } });
  avance = a;
}
const oublier = () => { avance?.coupe.abort(); avance = null; };
/** `k` : la zone voulue qui ne peut pas encore charger, -1 si aucune. */
function devancer(k: number, t: number, dt: number): void {
  if (avance) {
    avance.sans += dt; if (avance.k === k) avance.voulu = t;
    if (t - avance.voulu > REGLES.FERME_S || (k >= 0 && k !== avance.k && t - avance.voulu > 4)) oublier();
  }
  if (!avance && k >= 0 && t >= avanceApres) demander(k, t);
}
/** T441 : aucune minuterie ici. `pasZones` compte le temps de jeu sans progrès et déclare l'échec ; un essai abandonné se reconnaît à
 *  son numéro, s'arrête à l'étape suivante, rend ce qu'il a décodé et n'écrit plus rien dans la zone. */
async function recuperer(a: Active, essai: number): Promise<void> {
  const { cat } = a, url = adresse(cat); a.t0 = performance.now();
  if (!url) throw new Error('pas de paquet ici');
  const perime = () => a.essai !== essai, progres = (recu?: number) => { if (!perime()) { a.arret = 0; if (recu !== undefined) a.recu = recu; } };
  // T550 : demandé d'avance, il est là ou en route ; muet depuis trop longtemps, on le redemande
  const v = avance && zones[avance.k] === a && avance.sans < REGLES.ARRET / 4 ? avance : null;
  if (v) { avance = null; v.bruit = progres; a.recu = v.octets; } else if (avance && zones[avance.k] === a) oublier();
  const coupe = a.coupe = v?.coupe ?? new AbortController(), r = await (v?.recu ?? telecharger(cat, url, coupe, progres));
  if (perime() || !r) return;
  const { texte, duCache } = r;
  const images = new Map<string, ImageBitmap>();
  try {
    if (texte.length > cat.octetsMax) throw new Error('paquet au-dessus du budget');
    progres(); const t1 = performance.now(), paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length);
    // les images du paquet sont décodées ici, hors du fil principal : le chantier n'a plus qu'à les envoyer
    for (const t of paquet.tex) if (!t.c && !perime()) { progres(); images.set(t.nom, await createImageBitmap(new Blob([t.data as BlobPart], { type: t.type }), { premultiplyAlpha: 'none' })); }   // T271 : une découpe prémultipliée aurait un liseré noir
    if (perime()) { for (const b of images.values()) b.close(); return; }
    a.bitmaps = images; a.paquet = paquet; a.tRecu = performance.now();
    a.mes = { octets: texte.length, cache: duCache, reseau: t1 - a.t0, decodage: a.tRecu - t1, chantier: 0, total: 0, tranche: 0, triangles: paquet.mailles.reduce((n, m) => n + m.tri, 0), textures: paquet.gpu };
    a.etatPaquet = 'recu';
  } catch (err) {
    for (const b of images.values()) b.close();
    if (duCache || v) try { await caches.delete(CACHE_ZONES + nomPaquet(cat)); } catch { /* cadre isolé */ }   // un paquet abîmé ne reste pas : le nouvel essai repart du réseau
    throw err;
  }
  if (!duCache && !v) await ranger(cat, url, texte);
}
/** Un chargement qui ne finira pas : échec, ou simple reprise si la page est passée en arrière-plan pendant l'essai (le téléphone coupe
 *  alors ses transferts). */
function rater(a: Active, raison: string): void { a.etatPaquet = a.absente ? 'coupe' : 'echec'; a.raison = raison; }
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
    x.needsUpdate = true; a.textures.push(x); tex.set(t.nom, x); h.renderer.initTexture(x);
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
    g.setIndex(new THREE.BufferAttribute(!a.cat.pietons && p.mats.find(d => d.nom === m.mat)?.base === 'sol' ? solPlat(m.att.position.a, m.idx) : m.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); a.geometries.push(g);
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
  fermerZone(a.cat.nom, a.cat.porte); a.inscrite = false; montrer(a, false);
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
// T381 : au fond d'une chaîne, rien de fixe de la place n'est dessiné (`sansPlace`) : tout ce que releverFixes suit, plus la ville
// lointaine et les pièces que des zones remplacent, qui n'y sont pas.
const autres: THREE.Object3D[] = [];
/** T501, T502 : les deux rues de l'est, tirées de la ville lointaine pour que leurs lieux les remplacent, la suivent partout ailleurs. */
const deVille = (nom: string): string => (nom === 'rivoli-loin' || nom === 'quai-loin' ? 'lointain-ville' : nom);
let placeHors = false;
let ecranDe: Active | null = null, ecranOn = true, oeilX = NaN, oeilY = NaN, oeilH = NaN;
/** Sonde et tests : coupe la règle des murs (tout est redessiné), et dit combien de pièces elle retire. */
export function ecranZones(on?: boolean): { on: boolean; fixes: number; hors: number } { if (on !== undefined) ecranOn = on; return { on: ecranOn, fixes: fixes.length, hors: fixes.reduce((n, c) => n + +c.hors, 0) }; }
function releverFixes(): void {
  for (const c of fixes) if (c.hors) couche(c.o, 2, false);
  if (placeHors) retirerPlace(false);
  fixes.length = autres.length = 0; ecranDe = null; oeilX = NaN; peinte = false;
  if (!zones.some(z => z.montree && (z.cat.ecran || z.cat.parent || z.cat.sansPlace !== undefined))) return;
  hote!.scene.traverse(o => {
    const w = o as THREE.InstancedMesh;
    if (CHAINE && w.isMesh && (deVille(o.name) === 'lointain-ville' || ZONES.some(z => z.remplace.includes(o.name))) && !o.name.startsWith('zone-')) autres.push(o);
    if (o.name === 'ciel' || o.userData.mobile) return;   // il suit la caméra, ou le joueur (deux-roues emmenés, T594) : immobile avec elle, il passerait pour une pièce de la place
    if (!w.isMesh || !o.frustumCulled || (o as THREE.SkinnedMesh).isSkinnedMesh || o.name.startsWith('zone-') || deVille(o.name) !== o.name || ZONES.some(z => z.remplace.includes(o.name))) return;
    if (w.isInstancedMesh) { if (w.count < 1 || w.instanceMatrix.usage !== THREE.StaticDrawUsage) return; if (!w.boundingBox) w.computeBoundingBox(); boite.copy(w.boundingBox!); }
    else { if (!w.geometry.boundingBox) w.geometry.computeBoundingBox(); boite.copy(w.geometry.boundingBox!); }
    if (boite.isEmpty()) return;
    const e = o.matrixWorld.elements; boite.applyMatrix4(o.matrixWorld);
    fixes.push({ o, x0: boite.min.x, x1: boite.max.x, y0: -boite.max.z, y1: -boite.min.z, top: boite.max.y, mx: e[12], my: e[13], mz: e[14], b: [0, 0, 0, 0], hors: false });
  });
}
function retirerPlace(on: boolean): void {
  placeHors = on;
  for (let k = 0; k < fixes.length; k++) couche(fixes[k].o, 4, on);
  for (let k = 0; k < autres.length; k++) couche(autres[k], 4, on && !horizon.includes(deVille(autres[k].name)));
}
/** T499 : ce qui reste de la ville lointaine derrière une chaîne sans murs (`horizon`) : dit par la première zone, de la mienne vers la place, qui a un `sansPlace`. */
const RIEN: string[] = [];
/** T499 : la zone k est à ciel ouvert, sa porte et la suivante se voient de loin : la première d'une chaîne sans murs, et ses suites jusqu'à celle qui a son propre `sansPlace`. */
const ouvert = (k: number): boolean => ZONES[k].sansPlace === undefined ? PARENT[k] >= 0 && ouvert(PARENT[k]) : sansMurs(k);
let horizon = RIEN;
function horizonDici(): string[] {
  for (let k = ici; k >= 0; k = PARENT[k]) if (ZONES[k].sansPlace !== undefined) return (sansMurs(k) && ZONES[k].horizon) || RIEN;
  return RIEN;
}
const SANS_MURS = ZONES.map(estSansMurs), sansMurs = (k: number) => SANS_MURS[k];
/** L'œil est-il assez loin derrière une porte de la chaîne pour que les murs lui cachent toute la place ? T500 : sans murs, le `repli` de la
 *  zone peint la place et la zone parente ensemble : la place part et revient avec celle-ci, dans la même image, sans seuil à elle. */
function auFond(x: number, y: number): boolean {
  for (let k = ici; k >= 0; k = PARENT[k]) {
    const s = ZONES[k].sansPlace; if (s === undefined) continue;
    if (k !== ici || (sansMurs(k) ? !zones[PARENT[k]].montree : profondeurDe(ZONES[k], x, y) > s + (placeHors ? -MARGE_VOILE : MARGE_VOILE))) return true;
  }
  return false;
}
/** Les arbres de la place que rien ne montre : ceux qui tombent dans une zone montrée (elle pose les siens), et, une fois la place peinte dans
 *  un `repli`, tous (ils sont de l'image ; derrière des murs, ils ne se voient pas). */
const PARTOUT: BoxShape[] = [{ kind: 'box', x: 0, y: 0, hw: 1e4, hh: 1e4, tag: 'zone-aire' }];
let peinte = false, masque: BoxShape[] = [];
function masquer(): void { cacherArbres(peinte ? PARTOUT : masque); }
/** Une pièce de la place qui se met à bouger pendant ce temps est rendue, et n'est plus suivie. */
function suivrePlace(): void {
  const c = hote!.camera.position, on = auFond(c.x, -c.z), h = on ? horizonDici() : RIEN; if (on !== placeHors || h !== horizon) { horizon = h; retirerPlace(on); }
  let p = false; if (on) for (let k = ici; k >= 0; k = PARENT[k]) p ||= sansMurs(k);
  if (p !== peinte) { peinte = p; masquer(); }
  if (on) for (let k = fixes.length - 1; k >= 0; k--) {
    const f = fixes[k], e = f.o.matrixWorld.elements; if (e[12] === f.mx && e[13] === f.my && e[14] === f.mz) continue;
    couche(f.o, 6, false); fixes[k] = fixes[fixes.length - 1]; fixes.pop();
  }
}
/** Après chaque zone montrée ou cachée : ce que chaque paquet ne doit pas dessiner (remplacé par la zone suivante, vue lointaine d'une
 *  zone parente montrée), et les deux dessins de chaque barrière, dont `imageZones` décide. */
function accorder(): void {
  for (let i = 0; i < PORTES.length; i++) {
    const { a, b } = PORTES[i]; if (a < 0) continue;
    // la zone d'arrivée nomme `porte` sa barrière vers sa parente ; vers une zone liée, chacune dit le nom de l'autre
    BARRIERES[i].a = barriere(a, `porte-${ZONES[b].nom}`); BARRIERES[i].b = barriere(b, i < ZONES.length ? 'porte' : `porte-${ZONES[a].nom}`);
  }
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], p = zones[PARENT[k]] as Active | undefined, soi = `zone-${a.cat.nom}-`;
    for (const o of a.mailles) {
      const n = o.name.slice(soi.length);
      o.userData.tue = zones.some(z => z.montree && z.cat.remplace.includes(o.name)) || (!!p?.montree && !!a.cat.repli?.includes(n)) || n === 'porte' || n.startsWith('porte-');
      if (o.userData.tue) o.visible = false;
    }
  }
}
/** La barrière de chaque porte entre deux zones, de 0 (dressée) à 1 (enfoncée), et ses deux dessins (paquets de `a` et de `b`). */
const BARRIERES: { lien: number; a: THREE.Mesh | null; b: THREE.Mesh | null }[] = PORTES.map(() => ({ lien: 0, a: null, b: null }));
const barriere = (k: number, n: string) => zones[k].mailles.find(o => o.name === `zone-${ZONES[k].nom}-${n}`) ?? null;
/** La zone charge, ou est voulue mais retenue (SIGNE_S s au plus) : ses portes font signe. */
const faitSigne = (a: Active, t: number) => a.cycle.etat === 'charge' || a.cycle.etat === 'chantier' || (a.cycle.etat === 'repos' && a.retenue >= 0 && t - a.retenue < REGLES.SIGNE_S);
/** Les barrières entre deux zones : un seul dessin des deux, du côté où est mon joueur, enfoncé de la part `lien`. */
function dresserBarrieres(): void {
  for (let i = 0; i < PORTES.length; i++) {
    const p = PORTES[i]; if (p.a < 0) continue;
    const q = BARRIERES[i], a = zones[p.a], b = zones[p.b], vuB = !!q.b && b.montree && (ici === p.b || !a.montree || !q.a);
    // le signe de chargement, dans un sens comme dans l'autre : elle s'enfonce un peu et tremble
    const v = Math.max(q.lien, faitSigne(ici === p.b ? a : b, E.t) ? 0.5 * signeDe(E.t) : 0);
    if (q.a) enfoncer(q.a, v, a.montree && !vuB); if (q.b) enfoncer(q.b, v, vuB);
  }
}
function enfoncer(o: THREE.Mesh, v: number, on: boolean): void {
  o.visible = on && v < 1; const b = o.geometry.boundingBox; if (!o.visible || !b) return;
  const y = -v * (b.max.y + 0.1); if (o.matrix.elements[13] !== y) { o.matrix.elements[13] = y; o.matrixWorldNeedsUpdate = true; }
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
// T381, T500 : le graphe des zones. `ici` : rang de la zone où est mon joueur (-1 : la place). `voisine` : celle qui est dessinée avec elle.
// `venue` : la zone d'où il est venu par un lien (-1 : aucune) ; elle lui reste ouverte comme la parente.
const CHAINE = NIVEAU.some(n => n > 1) || PORTES.length > ZONES.length, LIEN_S = 1.2, LIEN_VITE_S = 0.6;
let ici = -1, voisine = -1, venue = -1, enVeille = false;
const active = (a: Active) => a.cycle.etat !== 'repos' && a.cycle.etat !== 'echec';
/** Règles de la chaîne pour la zone k ? Entre la place et les zones qui n'en tiennent qu'à elle, tout reste comme avant. */
const enChaine = (k: number) => CHAINE && (NIVEAU[k] > 1 || (ici >= 0 && (NIVEAU[ici] > 1 || LIEE[ici])));
const touche = (k: number) => k !== ici && porteEntre(k, ici) >= 0;
/** Remplit ce que l'entrée du cycle dit de la chaîne, pour la zone k. */
function situer(k: number): void {
  if (!enChaine(k)) { E.lien = E.ici = undefined; E.hors = E.retour = E.large = false; return; }
  E.lien = PORTES[porteVers(k, ici)]; E.ici = k === ici; E.retour = ici >= 0 && (PARENT[ici] === k || venue === k); E.hors = !E.ici && !touche(k); E.large = sansMurs(k) || (ici >= 0 && ouvert(ici));
}
const loinLien = (k: number) => distancePorte(PORTES[porteVers(k, ici)], joueurX, joueurY);
/** La zone k peut être retirée sans que mon joueur le voie. */
const cacheeDici = (k: number) => loinLien(k) > VUE_M || !porteEnVue(joueurX, joueurY, PORTES[porteVers(k, ici)]);
/** Deux zones dessinées au plus : la mienne et une voisine, qui ne change que hors de vue. Une troisième, tenue ouverte par quelque
 *  chose de mobile, reste dans la simulation sans rien coûter à l'image ; une voisine à plus de LOIN_M aussi (elle revient à VUE_M). */
function dessiner(): void {
  if (voisine >= 0 && (!montree(zones[voisine]) || !touche(voisine) || loinLien(voisine) > LOIN_M)) voisine = -1;
  if (ici >= 0) for (let k = 0; k < zones.length; k++) if (k !== voisine && touche(k) && montree(zones[k]) && loinLien(k) < VUE_M && (voisine < 0 || (loinLien(k) < loinLien(voisine) - 3 && cacheeDici(voisine)))) voisine = k;
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], on = montree(a) && (k === ici || k === voisine || (NIVEAU[k] === 1 && voisine < 0 && (ici < 0 || NIVEAU[ici] === 1) && !deTrop(k)));
    if (on !== a.montree) montrer(a, on);
  }
}
/** T500 : la place a plus de deux sorties. La zone k, hors de vue, n'est pas dessinée si deux autres ouvertes derrière la place sont plus
 *  proches (3 m de marge). Avec deux sorties, jamais. */
function deTrop(k: number): boolean {
  const d = distancePorte(ZONES[k], joueurX, joueurY) + (zones[k].montree ? 0 : 3); let n = 0;
  for (let j = 0; j < zones.length; j++) if (j !== k && NIVEAU[j] === 1 && montree(zones[j]) && (j === ici || distancePorte(ZONES[j], joueurX, joueurY) + (zones[j].montree ? 0 : 3) < d)) n++;
  return n >= 2 && (!zones[k].montree || cacheeDici(k));
}
/** Les barrières s'enfoncent quand les deux zones sont prêtes ; celle qui vient de l'être n'entre dans la simulation qu'ensuite (son
 *  aire toucherait déjà celle de mon joueur). Loin de lui, tout se fait dans le pas. */
function joindre(dt: number): void {
  // T550 : deux fois plus vite pour qui arrive lancé (au-dessus de la course à pied)
  const pas = dt / (hypot(E.vx, E.vy) > 10.5 ? LIEN_VITE_S : LIEN_S);
  for (let i = 0; i < PORTES.length; i++) {
    const { a, b } = PORTES[i], q = BARRIERES[i]; if (a < 0) continue;
    const cible = montree(zones[a]) && montree(zones[b]) ? 1 : 0;
    q.lien = ici !== a && ici !== b ? cible : cible > q.lien ? Math.min(1, q.lien + pas) : Math.max(cible, q.lien - pas);
  }
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k]; if (a.inscrite || !montree(a)) continue;
    if (enChaine(k) && touche(k) && ici >= 0 && BARRIERES[porteVers(k, ici)].lien < 1) continue;
    ouvrirZone(a.paquet!.sim, a.cat.porte); a.inscrite = true;
  }
}
function montrer(a: Active, on: boolean): void {
  for (const o of a.mailles) o.visible = on;
  // T283 : une pièce remplacée qui dit `garde` (maillage d'instances) n'est pas cachée : ses `garde` premières copies restent
  // (les images d'arbres des terrasses, que le paquet ne redessine pas : rien ne change au-dessus du mur quand le jardin ouvre)
  for (let k = 0; k < a.voiles.length; k++) { voiler(a, k, false); a.voiles[k].length = 0; }
  // T500, T556 (rue Royale et Madeleine) : une pièce que deux zones montrées remplacent ou voilent toutes deux ne revient pas quand l'une s'en va
  for (const z of zones) if (z !== a) z.voiles.forEach((v, k) => { if (z.voile[k]) for (const o of v) couche(o, 1, true); });
  const cachees = new Set(zones.flatMap(z => ((z === a ? on : z.montree) ? z.cat.remplace : [])));
  hote!.scene.traverse(o => {
    // un maillage sans nom est reconnu au nom de son matériau ; jamais une pièce d'une zone
    const nom = o.name || ((o as THREE.Mesh).isMesh && !Array.isArray((o as THREE.Mesh).material) ? ((o as THREE.Mesh).material as THREE.Material).name : '');
    if (on && nom && !o.name.startsWith('zone-')) for (let k = 0; k < a.voiles.length; k++) if (a.cat.voile![k].noms.includes(nom)) a.voiles[k].push(o);
    if (!a.cat.remplace.includes(o.name) || o.name.startsWith('zone-')) return;
    const w = o as THREE.InstancedMesh, garde = o.userData.garde as number | undefined;
    if (w.isInstancedMesh && garde) { o.userData.plein ??= w.count; w.count = cachees.has(o.name) ? garde : o.userData.plein as number; } else o.visible = !cachees.has(o.name);
  });
  // les arbres de la place restent cachés dans toutes les zones montrées (T280 : elles peuvent être deux)
  a.montree = on && a.paquet !== null; PLUS.get(a.cat.nom)?.montrer(a.montree);
  if (CHAINE) accorder();
  releverFixes();
  const vues = zones.filter(z => z.montree);
  masque = !vues.length ? AUCUNE : vues.length === 1 ? vues[0].paquet!.sim.aire : vues.flatMap(z => z.paquet!.sim.aire); masquer();
}

/** À chaque pas de simulation : fait avancer le cycle de chaque zone et exécute son ordre. */
/** Entrée du cycle, remplie à chaque pas (aucune allocation par pas : règle de docs/domaines/performance.md). */
const AUCUNE: BoxShape[] = [];
const E: Entree = { ceder: false, t: 0, x: 0, y: 0, vx: 0, vy: 0, peutCharger: false, doitFermer: false, paquet: 'attente', chantierFini: false, occupee: false };
/** T481 : les zones voulues d'emblée, avant le départ (rang `k` : celle où le joueur va être posé ; `p` : sa parente), sinon -1. Elles
 *  seules chargent alors, sans règle d'approche, `k` d'abord et `p` une fois `k` ouverte (dans l'autre ordre `libre` retient `k`),
 *  et rien ne cède sa place : aucune autre porte n'est en concurrence. */
let vise = -1, viseAussi = -1;
export function viserZones(k: number, p: number): void { vise = k; viseAussi = p; }
/** T631 : voyage en métro vers la zone k (shared/metro.ts) : elle seule charge, les autres se ferment (sauf avec quelque chose de mobile
 *  dedans). `rendreMetro` : voyage annulé, en panne, ou joueur revenu à la place : la zone se ferme aussitôt, sans attendre FERME_S. */
let metro = -1, rendue = -1;
export function voyagerVers(k: number): void { metro = k; if (k >= 0) { rendue = -1; viserZones(k, -1); } else viserZones(-1, -1); }
export function rendreMetro(k: number): void { if (metro === k) voyagerVers(-1); rendue = k; }
/** `mobiles` : les zones ouvertes où quelque chose de mobile (hors mon joueur) se trouve au-delà du bord de la place, un bit par rang
 *  dans `ZONES` (jeu/zones-mobiles.ts). */
export function pasZones(t: number, x: number, y: number, vx: number, vy: number, peutCharger: boolean, doitFermer: boolean, mobiles: number, niveau = Infinity): void {
  if (!hote) return;
  const dt = Math.min(0.1, Math.max(0, t - E.t));
  joueurX = x; joueurY = y; if (CHAINE) {
    // une zone pas encore ouverte n'est pas « ici » : au bord de la mienne, on dépasse un peu la ligne de sa porte
    const r = rangEn(x, y, ici), avant = ici; if (r < 0 || zones[r].inscrite) ici = r; else if (ici >= 0 && !zones[ici].inscrite) ici = -1;
    if (ici !== avant) venue = porteEntre(ici, avant) >= ZONES.length ? avant : -1;
    if (vise >= 0) ici = vise;
  }
  E.t = t; E.x = x; E.y = y; E.vx = vx; E.vy = vy; E.doitFermer = doitFermer;
  // la place et une zone à la fois : tant qu'une zone n'est pas au repos, les autres n'ont pas le droit de charger. T280 : sauf une zone
  // ouverte qui ne peut pas se fermer (quelque chose de mobile dedans : voiture laissée, promeneur, autre joueur) ; elle reste et
  // l'autre ouvre à côté d'elle, pour que mon joueur entre toujours sans que rien ne saute ni ne disparaisse.
  let prise: Active | null = null;
  for (let k = 0; k < zones.length && !prise; k++) { const e = zones[k].cycle.etat; if (e !== 'repos' && e !== 'echec' && !(e === 'ouverte' && (mobiles & (1 << k)))) prise = zones[k]; }
  // T550 : de toutes les portes fermées dont la règle d'approche joue, une seule charge : celle où mon chemin mène
  let voulue = -1, court = Infinity; E.vise = false;
  if (vise < 0) for (let k = 0; k < zones.length; k++) if (demandee(k, niveau, peutCharger)) { const c = resteA(k); if (c < court) { court = c; voulue = k; } }
  // d'avance, seulement ce vers quoi on roule : passer le long d'une porte ne télécharge rien de plus, ni la porte d'après celle qui se prépare (T499)
  const dejaEnRoute = zones.some((a, k) => (a.cycle.etat === 'charge' || a.cycle.etat === 'chantier') && resteA(k) < court);
  devancer(!dejaEnRoute && voulue >= 0 && vise < 0 && (hypot(vx, vy) < 2 * REGLES.VITE || court < hypot(vx, vy) * REGLES.TEMPS_V) ? voulue : -1, t, dt);
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], cat = a.cat, cycle = a.cycle;
    // T192 : un serveur en ligne qui ne connaît pas cette zone la tient fermée, les autres ouvrent comme avant
    // T381 : la zone parente de celle où est mon joueur est son chemin du retour : rien ne la lui refuse
    situer(k);
    const retour = E.retour === true, sourd = !retour && niveau < cat.proto, permis = retour || (peutCharger && !sourd);
    E.doitFermer = !retour && (doitFermer || sourd); E.peutCharger = permis;
    if ((metro >= 0 && k !== metro && (mobiles & (1 << k)) === 0) || k === rendue) E.doitFermer = true;
    E.vise = vise >= 0 && (k === vise || (k === viseAussi && zones[vise].inscrite));
    // T196 : voulue mais retenue par une garde (jamais par une autre zone en cours) : signe à la porte, SIGNE_S s au plus
    if (retenue(cycle, cat, E)) { if (a.retenue < 0) a.retenue = t; } else a.retenue = -1;
    E.peutCharger = permis && (vise < 0 || E.vise) && (enChaine(k) ? !E.hors && libre(k, mobiles) : !prise || prise === a) && (vise >= 0 || k === voulue || cycle.etat !== 'repos'); E.paquet = a.etatPaquet; E.chantierFini = a.fini; E.occupee = (mobiles & (1 << k)) !== 0;
    // T192 : la zone ouverte cède sa place à celle vers laquelle je me dirige (jamais avec quelque chose de mobile dedans). T280 : à
    // deux zones, celle qui s'est vidée se ferme dès que sa porte est la plus lointaine et à plus de VUE_M (rien ne part en vue).
    E.ceder = false;
    // avant le départ (T481), la règle d'approche de `vise` vaudrait pour toutes les portes : on ne la consulte pas
    if (vise >= 0) { /* rien ne cède */ }
    else if (cycle.etat === 'ouverte' && enChaine(k)) { E.ceder = k !== ici && cacheeDici(k) && relayee(k, niveau, peutCharger); situer(k); }
    else if (cycle.etat === 'ouverte' && peutCharger) for (let j = 0; j < zones.length; j++) {
      const b = zones[j]; if (j === k || NIVEAU[j] > 1) continue;
      if (b.cycle.etat === 'repos') { if (b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto && approche(b.cat, E)) E.ceder = true; }
      else if (b.cycle.etat !== 'echec') { const d = distancePorte(cat, x, y); if (d > VUE_M && distancePorte(b.cat, x, y) < d - 3) E.ceder = true; }
    }
    // T441 : un chargement en route s'arrête si une autre porte est voulue et plus proche
    else if (cycle.etat === 'charge' || cycle.etat === 'chantier') { E.ceder = depassee(k, niveau, peutCharger); situer(k); }
    if (cycle.etat === 'charge' && a.etatPaquet === 'attente') {
      a.arret += dt; a.duree += dt;
      if (a.arret > REGLES.ARRET || a.duree > REGLES.LONG) { rater(a, `rien reçu ni décodé depuis ${a.arret.toFixed(0)} s, essai de ${a.duree.toFixed(0)} s`); E.paquet = a.etatPaquet; }
    }
    const o = avancer(cycle, cat, E);
    if (E.ceder && enChaine(k) && (o === 'abandonner' || o === 'liberer')) { cedee = k; cedeeA = t; }
    if (o === 'charger') { prise ??= a; a.etatPaquet = 'attente'; a.raison = ''; a.arret = a.duree = a.recu = 0; a.absente = false; const essai = ++a.essai; recuperer(a, essai).catch(err => { if (a.essai === essai) rater(a, String((err as Error)?.message ?? err)); }); }
    else if (o === 'abandonner') { if (cycle.etat !== 'echec') a.raison = 'abandonné'; liberer(a); }
    else if (o === 'ouvrir') { if (!enChaine(k)) { montrer(a, true); ouvrirZone(a.paquet!.sim, cat.porte); a.inscrite = true; } if (a.mes) a.mes.total = performance.now() - a.t0; }
    else if (o === 'liberer') liberer(a);
    // signe à la porte pendant le chargement : les lisses battent un peu, sans rien de plus à dessiner
    if (k === rendue && cycle.etat === 'repos') rendue = -1;
    if (faitSigne(a, t)) signe(a, signeDe(t));
    else if (cycle.etat === 'repos' || cycle.etat === 'echec') signe(a, 0);
  }
  if (CHAINE) { dessiner(); joindre(dt); }
  let v = CHAINE && ici >= 0 && NIVEAU[ici] > 1; for (let k = 0; k < zones.length; k++) v ||= zones[k].cycle.etat === 'dedans';
  if (v !== enVeille) { enVeille = v; hote.veille(v); }
}
/** T381 : dans une chaîne, une zone charge à côté de celle de mon joueur seulement : toute autre doit être au repos, ou retenue par
 *  quelque chose de mobile. */
function libre(k: number, mobiles: number): boolean {
  for (let j = 0; j < zones.length; j++) if (j !== k && j !== ici && active(zones[j]) && !(zones[j].cycle.etat === 'ouverte' && (mobiles & (1 << j)))) return false;
  return true;
}
/** T441 : la zone k charge encore alors que mon joueur va vers une autre porte, fermée et plus proche (MARGE_CEDE m de marge : entre deux
 *  portes, rien ne bat). Rien d'elle n'est dessiné : elle s'arrête sans que rien ne se voie. */
const MARGE_CEDE = 10;
/** T506 : une zone qui vient de céder sa place à une autre ne la lui reprend pas avant REPENTIR s, sauf à BARRIERE m de sa porte : dans la cour du Louvre, courir en
 *  rond changeait de porte voulue à chaque demi-tour, et deux paquets se chargeaient et s'abandonnaient tour à tour. */
const REPENTIR = 15, BARRIERE = 40;
let cedee = -1, cedeeA = 0;
const tropTot = (j: number) => j === cedee && E.t - cedeeA < REPENTIR && loinLien(j) > BARRIERE;
function depassee(k: number, niveau: number, peutCharger: boolean): boolean {
  if (k === ici) return false;
  const loin = resteA(k);
  for (let j = 0; j < zones.length; j++) if (j !== k && (enChaine(k) || NIVEAU[j] <= 1) && demandee(j, niveau, peutCharger) && resteA(j) < loin - MARGE_CEDE && !tropTot(j)) return true;
  return false;
}
/** Le reste du chemin jusqu'à la porte de la zone k. */
const resteA = (k: number) => chemin(PORTES[enChaine(k) ? porteVers(k, ici) : k], joueurX, joueurY, E.vx, E.vy);
/** La zone k est fermée, a le droit de s'ouvrir d'ici, et je vais vers sa porte (l'entrée `E` est laissée à cette zone). */
function demandee(k: number, niveau: number, peutCharger: boolean): boolean {
  const b = zones[k], chaine = enChaine(k); if (k === ici || b.cycle.etat !== 'repos' || (chaine ? !touche(k) : NIVEAU[k] > 1)) return false;
  situer(k);
  return !!(E.retour || (peutCharger && b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto)) && approche(b.cat, E);
}
/** T381 : la zone k, hors de vue, laisse la place : elle ne touche plus celle de mon joueur, ou il va vers une autre voisine. T506 : au repos, l'autre
 *  doit être nettement plus près (MARGE_CEDE). */
function relayee(k: number, niveau: number, peutCharger: boolean): boolean {
  if (!touche(k)) return true;
  for (let j = 0; j < zones.length; j++) {
    if (j === k || j === ici || !touche(j)) continue;
    const b = zones[j]; situer(j);
    if (b.cycle.etat === 'repos' ? (E.retour || (peutCharger && b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto)) && approche(b.cat, E) && resteA(j) < resteA(k) - MARGE_CEDE && !tropTot(j) : active(b) && loinLien(j) < loinLien(k) - 3) return true;
  }
  return false;
}
const FERMEES: PorteBarree[] = [];
/** T550 : les barrières de chargement fermées autour de mon joueur, de son côté, qu'une voiture passerait (jamais un jardin). Même tableau
 *  à chaque appel. */
export function portesFermees(): readonly PorteBarree[] {
  FERMEES.length = 0;
  for (let i = 0; i < PORTES.length; i++) {
    const { a, b } = PORTES[i], k = a === ici ? b : b === ici ? a : -1; if (k < 0 || zones[k].inscrite || zones[k].cat.pietons) continue;
    const c = COTES[i][a === ici ? 0 : 1]; if (c) FERMEES.push(c);
  }
  return FERMEES;
}
/** À chaque image, avant le rendu : une tranche de chantier. `envoi` (T196) : un paquet photo ou personnes vient d'envoyer des
 *  octets de texture dans cette image ; le chantier n'y fait alors qu'une étape (une texture ou un maillage) au lieu d'une
 *  tranche de 4 ms. (Passer son tour tant qu'un paquet envoie a été essayé : la zone n'ouvrait qu'une fois les paquets finis,
 *  7 à 20 s.) Depuis T191 le paquet d'une zone porte des textures, une étape chacune : elles n'attendent pas une image sans
 *  `envoi`, ce qui reste à mesurer puis à trancher (B549, docs/lieux/moteur.md). `tranche` (ms) : plus longue derrière l'écran de
 *  chargement (T481), où une image n'a rien à tenir. */
export function imageZones(envoi = false, tranche = TRANCHE_MS): void {
  images++; envoiEnCours = envoi;
  if (hote && fixes.length) { ecran(); if (CHAINE) suivrePlace(); }
  for (const a of zones) {
    const vue = a.montree;
    if (vue && a.copies && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) a.copies.maj(joueurX, joueurY);
    // T271 : ce que la caméra a tout entier dans son dos n'est pas dessiné
    if (hote && vue && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) {
      for (const o of a.mailles) { if (o.userData.tue || o.userData.mobile) continue; o.visible = !derriere(hote.camera, o instanceof THREE.InstancedMesh ? o.boundingBox : o.geometry.boundingBox); if (o.visible && o.userData.portee) aPortee(o, o.userData.portee as number); }
      // T283 : au fond de la zone, les pièces basses ou plates de la place (`voile`) ne sont plus dessinées
      if (a.cat.voile) { const r = reculDe(joueurX, joueurY); for (let k = 0; k < a.cat.voile.length; k++) voiler(a, k, voilee(r, a.voile[k], a.cat.voile[k].recul)); }
    }
    if (a.cycle.etat !== 'chantier' || a.fini || !a.paquet) continue;
    a.chantier ??= chantier(a);
    const t0 = performance.now();
    try { do { if (a.chantier.next().done) { a.fini = true; if (a.mes) a.mes.chantier = performance.now() - a.tRecu; break; } } while (!envoi && performance.now() - t0 < tranche); }
    catch (err) { rater(a, String((err as Error)?.message ?? err)); a.cycle.etat = 'charge'; }
    if (a.mes) a.mes.tranche = Math.max(a.mes.tranche, performance.now() - t0);
  }
  if (CHAINE) dresserBarrieres();
}
const montree = (a: Active) => a.paquet !== null && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans');
/** Distance à la porte d'une zone ; dans une chaîne, nulle dans la mienne, et celle de la porte qui m'en sépare pour les autres. */
const loinDe = (a: Active) => (!CHAINE ? distancePorte(a.cat, joueurX, joueurY) : a === zones[ici] ? 0 : loinLien(zones.indexOf(a)));
let vivante: Active | null = null;
const VIES: Peuple[] = [];
/** T270 : les passants à montrer (jeu/vie-zones.ts) : ceux de la zone montrée. T441 : dans une chaîne, ceux des deux rues montrées, pour
 *  que celle où l'on entre soit peuplée dès sa porte. T280 : à deux zones qui ne tiennent qu'à la place, les places de réserve vont à
 *  celle dont la porte est la plus proche, et ne la quittent que quand l'ancienne porte est à plus de VUE_M (ses gens sont alors
 *  trop petits pour qu'on les voie partir), avec 3 m de marge : rien ne bascule d'un pas à l'autre sur la ligne médiane.
 *  Même tableau à chaque appel. */
export function viesOuvertes(): readonly Peuple[] {
  VIES.length = 0;
  for (let i = 0; i < PORTES.length; i++) {
    const p = zones[PORTES[i].a] as Active | undefined, a = zones[PORTES[i].b];
    if (!p || !a.montree || !p.montree || !montree(a) || !montree(p) || !a.peuple || !p.peuple) continue;
    vivante = ici === PORTES[i].b ? a : p; VIES.push(p.peuple, a.peuple); return VIES;
  }
  if (vivante && !(montree(vivante) && vivante.montree)) vivante = null;
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k]; if (a === vivante || !montree(a) || !a.montree) continue;
    if (!vivante || (loinDe(vivante) > VUE_M && loinDe(a) < loinDe(vivante) - 3)) vivante = a;
  }
  if (vivante?.peuple) VIES.push(vivante.peuple);
  return VIES;
}
/** T301 : les places assises de la zone montrée qui contient ou approche (x, y) ; aucune sur la place. */
export function siegesPres(x: number, y: number, r: number, out: Siege[]): Siege[] {
  out.length = 0;
  for (let k = 0; k < zones.length; k++) if (montree(zones[k])) for (const s of zones[k].sieges) if (Math.abs(s.x - x) < r && Math.abs(s.y - y) < r) out.push(s);
  return out;
}
/** Les voitures garées de chaque zone montrée : elles restent dessinées tant que leurs solides sont là. Même tableau à chaque appel. */
const RANGS: Garee[][] = [];
export function rangsGarees(): readonly Garee[][] {
  RANGS.length = 0; for (let k = 0; k < zones.length; k++) if (zones[k].inscrite && montree(zones[k]) && zones[k].garees.length) RANGS.push(zones[k].garees);
  return RANGS;
}
let deux: Garee[] = [], deuxDe: [Garee[], Garee[]] | null = null;
/** Les mêmes en une liste (T381 : deux rues d'une chaîne à la fois, liste refaite quand l'une change). */
export function gareesOuvertes(): Garee[] | undefined {
  const r = rangsGarees(); if (r.length < 2) return r[0];
  if (deuxDe?.[0] !== r[0] || deuxDe[1] !== r[1]) { deuxDe = [r[0], r[1]]; deux = r.flat(); }
  return deux;
}
/** État lisible de chaque zone (rapport iPhone, crochets de test). */
/** T631 : état du cycle de la zone de rang k, sans rien allouer (lu à chaque pas pendant un voyage en métro). */
export const etatZone = (k: number): string => zones[k]?.cycle.etat ?? 'repos';
export const etatZones = () => zones.map(a => ({ nom: a.cat.nom, etat: a.cycle.etat, echecs: a.cycle.echecs, raison: a.raison, mesures: a.mes, mailles: a.mailles.length, vue: a.montree, recu: a.recu, debut: a.t0 }));
let jointes: ZoneSim['aire'] = [], jointesDe: ZoneSim['aire'] | null = null, jointesAvec: ZoneSim['aire'] | null = null;
/** T381 : à une porte ouverte entre deux zones, l'aire de la voisine n'est pas un mur pour la caméra. */
function airesJointes(a: ZoneSim['aire']): ZoneSim['aire'] {
  const v = zones[voisine]; if (!v.inscrite) return a;
  const b = v.paquet!.sim.aire; if (jointesDe !== a || jointesAvec !== b) { jointesDe = a; jointesAvec = b; jointes = [...a, ...b]; }
  return jointes;
}
/** T281 : la zone montrée dont l'aire contient (x, y), au-delà de sa porte ; undefined sur la place. */
export function zoneIci(x: number, y: number): { cat: ZoneCat; aire: ZoneSim['aire'] } | undefined {
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], c = a.cat;
    if (CHAINE && ici >= 0 && k !== ici) continue;
    if (montree(a) && (x - c.x) * c.nx + (y - c.y) * c.ny > 0 && a.paquet!.sim.aire.some(b => dansBoite(b, x, y))) return { cat: c, aire: voisine < 0 ? a.paquet!.sim.aire : airesJointes(a.paquet!.sim.aire) };
  }
  return undefined;
}
