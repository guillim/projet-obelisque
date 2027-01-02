// Zones au-delà de la place (T190, docs/domaines/zones.md) : le moteur. Rien d'une zone n'existe avant que la règle
// d'approche ne joue : ni octet, ni objet, ni solide. Ensuite : paquet récupéré (même origine, Cache API), décodé hors du
// fil, maillages montés par tranches de 4 ms, chacun dessiné une fois à taille nulle (tampons et états de rendu prêts),
// puis, en une image, la zone est montrée, les pièces du lointain qu'elle remplace cachées, ses solides inscrits et sa
// porte levée. Depuis T191 un paquet porte aussi ses textures et ses matériaux : chacun est celui d'un matériau de la place, avec
// d'autres textures, donc le même programme. Ce fichier ne connaît pas le jeu : jeu/zones.ts lui donne la scène et, à chaque pas, où est le joueur.
import { dansBoite } from './camera-mur';
import * as THREE from 'three';
import { etatHaut, reglerHaut, type EtatHaut, type Haut } from './hauteur';
import { chauffer } from './chauffe';
import { desinscrire, inscrire, ouvert as murOuvert } from '../decor/devant';
import { fermerZone, GRILLE, ouvrirZone, PORTE_MIN } from '@shared/world';
import { ANNEXE, CACHE_ZONES, CARREFOURS, cleAnnexe, paquetAnnexe, coupePres, paquetMetier, paquetPres, PRES, type PresCat, CHARGES_MAX, LIEE, LOIN_M, nomPaquet, NIVEAU, PARENT, porteEntre, porteEnVue, porteProche, PAIRE, PORTES, porteVers, rangEn, revAires, sansMurs as estSansMurs, VUE_M, ZONES, type ZoneCat, type ZoneSim } from '@shared/zones';
import type { BoxShape, SolidShape } from '@shared/world';
import { garer, passagesPeints, peuplerPas, type Garee, type Peuple } from '@shared/comportements/vie-zones';
import { asseoir, type Assis } from '@shared/comportements/assis';
import { siegesDe, type Siege } from '@shared/siege';
import { animerButte } from './butte-mobiles';
import { heureCommune } from '../jeu/horloge';
import { cacherArbres } from './masque';
import { derriere, horsChamp, monterCopies, type Copies } from './inst';
import { MARGE_VOILE, partPortee, reculDe, voilee } from './recul';
import { cachee, horsAxe, masquee, profondeurDe, traversDe, type Boite } from './ecran';
import { devantPorche, pasVu, plageVue, vusDuPorche, type Tranche } from './porche';
import { approche, avancer, chemin, cycleNeuf, distancePorte, REGLES, retenue, type Cycle, type Entree } from './cycle';
import { hypot } from '@shared/maths';
import { COTES, type PorteBarree } from '@shared/portes';
import { deBase64, decompresser, lirePaquet, solPlat, type MailleZone, type MatZone, type PaquetZone, type TexZone } from './paquet';
import { boutsCaches, decouper, GARDE, garder, joindreAnnexe, type Decoupe } from './annexes';
import { assembler, distancePres, menageNeuf, menager, noterEchec, noterPage, pese, peseMetier, refusMetier, refusPres, reglerPres, type Partage, type Proche } from './pres';
import { auSoleil, BASE_DEDANS, CIEL_BAS, figerDedans, lumiereDedans, oeilDe, type Lumiere } from './pres-lumiere';
import { LUM } from '../personnages/lum';
import { hdBase } from '../hd';
import { rives } from './rives';
import { monterMobilier, reserveNeuve, servir, type Mobilier, type Reserve } from './mobilier';
import { relever } from './travees';
import { pencher } from '../decor/pente';
import { grainesDeVie } from '../decor/vie-fenetres';
import { derrierePlein, MONUMENTS, plageDuTour, parSecteurs, TOUR_MIN, type Monument, type Tour } from './tour';
import { platanePres, SOMMETS_PLATANE } from './mobilier-modeles';
import { cuire } from '../cuit';
import { enRelief, type Relief } from '../cuit-relief';
import { photographier } from '../cuit-matiere';
import { refleter } from '../cuit-reflets';
import { VITRE_LEVEE, VITRE_REFLET, vitreSansPalais } from '../decor/vitrages';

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
  if (d.recto) c.side = THREE.FrontSide;
  return c;
}
/** T824 : l'eau `z-seine` d'un lieu du fleuve est la Seine de la place elle-même (même matériau, donc même programme et mêmes textures), pas la houle
 *  des fontaines que son paquet nomme : quatre sinus répétés tous les 10 m, un tissu vu du parapet. Nul pour tout autre matériau. */
export const eauDuLieu = (scene: THREE.Scene, d: MatZone): THREE.Material | null => (d.nom === 'z-seine' ? materiau(scene, 't38-seine') : null);
const FORMATS: Record<number, THREE.PixelFormat> = { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat };
const TRANCHE_MS = 4;

export interface Hote { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; veille: (on: boolean) => void }
/** Mesures du dernier chargement (ms), pour le rapport iPhone et la sonde. */
export interface MesuresZone { octets: number; cache: boolean; reseau: number; decodage: number; chantier: number; total: number; tranche: number; triangles: number; /** Mémoire graphique des textures (octets). */ textures: number }
/** T600 : une annexe d'un lieu : son paquet, le voisin et la porte (rang dans `PORTES`), où elle en est ; `pres` : le joueur est à sa
 *  portée ; `vue` : la vue lointaine du voisin est dessinée ; `coupee` : le bout fermé du lieu ne l'est plus. */
interface Annexe { cle: string; paq: ReturnType<typeof paquetAnnexe>; voisin: number; porte: number; portee: number; etat: 'attente' | 'recu' | 'echec'; coupe: AbortController | null; pres: boolean; vue: boolean; coupee: boolean; /** T607 : le voisin est montré. */ parti: boolean }
interface Active {
  /** T706 : hors de l'axe de la rue (`axe`), sa vue lointaine n'est pas dessinée. */ desaxe: boolean;
  annexes: Annexe[]; /** T600 : temps de jeu (s) depuis que le paquet du lieu attend ses annexes, -1 sinon. */ attente: number; coupes: { g: THREE.BufferGeometry; d: Decoupe }[]; /** T1470 : ses façades en relief, derrière `?relief`. */ relief: Relief | null;
  /** Octets du paquet reçus par cet essai (T531 : temps annoncé derrière l'écran de chargement). */ recu: number;
  cat: ZoneCat; cycle: Cycle; essai: number; /** T441 : temps de jeu (s) depuis le dernier progrès du chargement, et depuis son début ; la page est passée en arrière-plan pendant cet essai. */ arret: number; duree: number; absente: boolean; /** T755 : le texte du paquet est en main (cache ou réseau) : ce qui reste est au téléphone. */ enMain: boolean; coupe: AbortController | null; paquet: PaquetZone | null; etatPaquet: Entree['paquet']; raison: string;
  /** T735 : ce qui a retiré du paquet ce qu'une course a sur sa route (null : rien, le lieu ordinaire). */ deblai: Deblai | null;
  /** Textures et matériaux du paquet, par leur nom (T736 : une devanture proche peut s'en servir). */ tex: Map<string, THREE.Texture>; mats: Map<string, THREE.Material | null>;
  retenue: number; mailles: THREE.Mesh[]; textures: THREE.Texture[]; materiaux: THREE.Material[]; bitmaps: Map<string, ImageBitmap>; geometries: THREE.BufferGeometry[]; copies: Copies | null; /** T1249 : les cabines et le manège de la butte, à l'heure commune. */ anime: ((tSec: number) => void) | null; /** T1070 */ mobilier: Mobilier | null; /** T283 : pièces de la place voilées au fond de la zone, et si elles le sont. */ voiles: THREE.Object3D[][]; voile: boolean[]; garees: Garee[]; assis: Assis[]; sieges: Siege[]; peuple: Peuple | null; montree: boolean; /** T381, chaîne de zones : solides et aire inscrits. */ inscrite: boolean; chantier: Generator<true | void, void, void> | null; fini: boolean; t0: number; tRecu: number; mes: MesuresZone | null;
}
/** Ce que le jeu ajoute à une zone (la foire des Tuileries, jeu/foire.ts) : ses obstacles, inscrits avec ceux du paquet, ses maillages, montés
 *  par le même chantier puis montrés avec les autres (un maillage de `mobiles` règle lui-même sa vue), et l'annonce de l'ouverture. */
export interface Plus { solides: () => SolidShape[]; aires?: () => BoxShape[]; mailles: () => Generator<void, { mailles: THREE.Mesh[]; mobiles: THREE.Mesh[] }, void>; montrer: (on: boolean) => void }
/** T1254 : la neige arrête les cabines et le manège de la butte là où ils sont ; relâchés, ils reprennent l'heure commune. */
let figee = false; export const figerMobiles = (on: boolean): void => { figee = on; };
const PLUS = new Map<string, Plus>();
export function completerZone(nom: string, p: Plus): void { PLUS.set(nom, p); }
let hote: Hote | null = null, images = 0, envoiEnCours = false, joueurX = 0, joueurY = 0;
/** B549 : images au plus qu'un chantier attend, en tout, qu'un paquet photo ou personnes ait fini d'envoyer (≈ 2 s à 60 images par seconde). */
export const ATTENTE_MAX = 120;
const signeDe = (t: number) => 0.14 + 0.08 * Math.sin(t * 5);
/** Signe de la sortie pendant le chargement : les lisses ou les vantaux bougent un peu. */
const signe = (a: Active, v: number) => { if (a.cat.porte === -1) GRILLE.min = v; else if (a.cat.porte >= 0) PORTE_MIN[a.cat.porte] = v; };
/** Les annexes d'un voisin qui n'est pas au catalogue (lieu pas encore ouvert) ne sont pas demandées : le lieu reste tel quel. */
const annexesDe = (cat: ZoneCat): Annexe[] => (cat.annexes ?? []).flatMap(x => {
  const k = ZONES.indexOf(cat), j = ZONES.findIndex(z => z.nom === x.voisin), i = PORTES.findIndex(p => ((p.a === k && p.b === j) || (p.a === j && p.b === k)) && (p.nom ?? '') === (x.porte ?? ''));
  return j < 0 || i < 0 ? [] : [{ cle: cleAnnexe(x), paq: paquetAnnexe(cat.nom, x), voisin: j, porte: i, portee: x.portee ?? ANNEXE.PORTEE, etat: 'attente' as const, coupe: null, pres: false, vue: false, coupee: false, parti: false }];
});
const zones: Active[] = ZONES.map(cat => ({ deblai: null, desaxe: false, annexes: annexesDe(cat), attente: -1, coupes: [], relief: null, cat, cycle: cycleNeuf(), essai: 0, arret: 0, duree: 0, recu: 0, absente: false, enMain: false, coupe: null, paquet: null, etatPaquet: 'attente', raison: '', retenue: -1, mailles: [], geometries: [], copies: null, anime: null, mobilier: null, voiles: (cat.voile ?? []).map(() => []), voile: (cat.voile ?? []).map(() => false), garees: [], assis: [], sieges: [], peuple: null, montree: false, inscrite: false, textures: [], materiaux: [], bitmaps: new Map(), chantier: null, fini: false, tex: new Map(), mats: new Map(), t0: 0, tRecu: 0, mes: null }));
export function brancherZones(h: Hote): void {
  hote = h;
  document.addEventListener?.('visibilitychange', () => {
    if (document.hidden) for (const a of zones) a.absente = true;
    for (const p of DEVANTURES) noterPage(p, document.hidden);
    for (const m of METIERS) noterPage(m, document.hidden);
  });
}

/** Adresse du paquet : `?zonebase=` (tests), sinon le dossier zones/ à côté de la page ; null pour une page ouverte en fichier. */
type Fichier = Pick<ZoneCat, 'nom' | 'version' | 'octetsMax'>;
function adresse(cat: Fichier): string | null {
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
    if (t.length > max) { void flux.cancel(); throw new Refus('paquet au-dessus du budget'); }
  }
}
/** T744 : un échec que redemander ne changera pas : fichier absent du serveur, contenu refusé. */
class Refus extends Error {}
/** Le texte d'un paquet, du cache ou du réseau ; null si l'essai est abandonné entre-temps. */
async function telecharger(cat: Fichier, url: string, coupe: AbortController, avance: (recu: number) => void, cache: RequestCache = 'default'): Promise<{ texte: string; duCache: boolean } | null> {
  const nom = CACHE_ZONES + nomPaquet(cat);
  try {
    for (const k of await caches.keys()) if (k !== nom && k.startsWith(CACHE_ZONES + cat.nom + '-') && /^\d+\.txt$/.test(k.slice(CACHE_ZONES.length + cat.nom.length + 2)) && k[CACHE_ZONES.length + cat.nom.length + 1] === 'v') await caches.delete(k);
    const r = await (await caches.open(nom)).match(url); if (r) return { texte: await r.text(), duCache: true };
  } catch { /* pas de cache ici (cadre isolé) */ }
  if (coupe.signal.aborted) return null;
  // T196 : priorité basse (ignorée là où elle n'existe pas) : le paquet d'une zone ne passe pas devant les paquets photo et personnes
  const r = await fetch(url, { signal: coupe.signal, credentials: 'same-origin', priority: 'low', cache } as RequestInit);
  if (!r.ok) throw new (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 ? Refus : Error)(`paquet absent (${r.status})`);
  if (Number(r.headers.get('content-length') ?? 0) > cat.octetsMax) throw new Refus('paquet au-dessus du budget');
  avance(0); return { texte: await lireCorps(avance, r, cat.octetsMax), duCache: false };
}
/** Rangé après coup : une écriture lente ne retient pas la zone. */
async function ranger(cat: Fichier, url: string, texte: string): Promise<void> {
  try { await (await caches.open(CACHE_ZONES + nomPaquet(cat))).put(url, new Response(texte, { headers: { 'Content-Type': 'text/plain' } })); } catch { /* quota, cadre isolé */ }
}
/** T550 : le paquet demandé d'avance, resté compressé (2 Mo au plus, un seul à la fois) : la porte vers laquelle on roule, quand deux autres
 *  lieux sont encore ouverts (`libre`). Rien n'est décodé ni monté : deux lieux au plus, comme avant. */
interface Avance { k: number; coupe: AbortController; bruit: (recu: number) => void; octets: number; sans: number; /** B882 : arrivé en entier. */ la: boolean; voulu: number; recu: Promise<{ texte: string; duCache: boolean } | null> }
let avance: Avance | null = null, avanceApres = 0;
function demander(k: number, t: number): void {
  const { cat } = zones[k], url = adresse(cat); if (!url) return;
  const a: Avance = { k, coupe: new AbortController(), bruit: n => { a.sans = 0; a.octets = n; }, octets: 0, sans: 0, la: false, voulu: t, recu: Promise.resolve(null) };
  a.recu = telecharger(cat, url, a.coupe, n => a.bruit(n));
  a.recu.then(r => { a.la = r !== null; if (r && !r.duCache) void ranger(cat, url, r.texte); }, () => { if (avance === a) { avance = null; avanceApres = E.t + REGLES.REESSAI; } });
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
/** Les images d'un paquet sont décodées hors du fil principal : le chantier n'a plus qu'à les envoyer. `perime` : on s'arrête. */
async function decoder(paquet: PaquetZone, images: Map<string, ImageBitmap>, perime: () => boolean, progres: () => void): Promise<void> {
  // T271 : une découpe prémultipliée aurait un liseré noir
  for (const t of paquet.tex) if (!t.c && !perime()) { progres(); images.set(t.nom, await createImageBitmap(new Blob([t.data as BlobPart], { type: t.type }), { premultiplyAlpha: 'none' })); }
}
type Recue = { paquet: PaquetZone; images: Map<string, ImageBitmap> } | null;
const fermer = (r: Recue) => { for (const b of r?.images.values() ?? []) b.close(); };
/** T600 : une annexe, essayée deux fois ; null en cas d'échec ou d'abandon (`x.coupe`), et le lieu s'ouvre sans elle. */
const chargerAnnexe = (x: Annexe): Promise<Recue> => chargerPetit(x.paq, x.coupe = new AbortController(), q => (q.gpu > ANNEXE.TEXTURES ? 'textures au-dessus du budget' : ''));
/** Un petit paquet (annexe, T736 : devanture proche), du cache ou du réseau, essayé deux fois ; null en cas d'échec ou d'abandon. `refus` :
 *  pourquoi son contenu ne convient pas, demandé avant de décoder ses images, ou '' ; `dire` : la raison de chaque
 *  échec, et si redemander n'y changerait rien (T744) ; il rend vrai pour ne pas faire le second essai. */
function chargerPetit(paq: Fichier, coupe: AbortController, refus: (q: PaquetZone) => string, dire: (raison: string, fin: boolean) => boolean = () => false): Promise<Recue> {
  const url = adresse(paq), perime = () => coupe.signal.aborted;
  const une = async (): Promise<Recue> => {
    if (!url) throw new Refus('pas de paquet ici');
    const r = await telecharger(paq, url, coupe, () => {}); if (!r) return null;
    const images = new Map<string, ImageBitmap>();
    try {
      if (r.texte.length > paq.octetsMax) throw new Refus('paquet au-dessus du budget');
      // arrivé entier (sa taille annoncée y est), il se lit mal ou ne convient pas : le fichier lui-même est mauvais
      const brut = await decompresser(deBase64(r.texte)); let paquet: PaquetZone;
      try { paquet = lirePaquet(brut, paq, r.texte.length); } catch (err) { throw new Refus((err as Error).message); }
      const non = refus(paquet); if (non) throw new Refus(non);
      await decoder(paquet, images, perime, () => {});
      if (!r.duCache) void ranger(paq, url, r.texte);
      return { paquet, images };
    } catch (err) {
      fermer({ paquet: null!, images });
      if (!r.duCache) throw err;
      try { await caches.delete(CACHE_ZONES + nomPaquet(paq)); } catch { /* cadre isolé */ }
      throw new Error(String((err as Error)?.message ?? err));   // la copie gardée est effacée : le réseau peut en donner une bonne
    }
  };
  const noter = (err: unknown) => perime() || dire(String((err as Error)?.message ?? err), err instanceof Refus);
  const tout = une().catch(err => (noter(err) ? null : une())).catch(err => { noter(err); return null; });
  return Promise.race([tout.then(r => { if (perime()) { fermer(r); return null; } return r; }), new Promise<null>(ok => coupe.signal.addEventListener('abort', () => ok(null)))]);
}
/** T441 : aucune minuterie ici. `pasZones` compte le temps de jeu sans progrès et déclare l'échec ; un essai abandonné se reconnaît à
 *  son numéro, s'arrête à l'étape suivante, rend ce qu'il a décodé et n'écrit plus rien dans la zone. */
async function recuperer(a: Active, essai: number): Promise<void> {
  const { cat } = a, url = adresse(cat); a.t0 = performance.now();
  if (!url) throw new Error('pas de paquet ici');
  const perime = () => a.essai !== essai, progres = (recu?: number) => { if (!perime()) { a.arret = 0; if (recu !== undefined) a.recu = recu; } };
  // T550 : demandé d'avance, il est là ou en route ; muet depuis trop longtemps, on le redemande. B882 : arrivé, il ne se périme pas
  const v = avance && zones[avance.k] === a && (avance.la || avance.sans < REGLES.ARRET / 4) ? avance : null;
  if (v) { avance = null; v.bruit = progres; a.recu = v.octets; } else if (avance && zones[avance.k] === a) oublier();
  // T600 : les annexes partent avec le paquet, et le lieu ne se montre qu'avec elles (ou sans, leur échec connu)
  const annexes = a.annexes.map(chargerAnnexe);
  const coupe = a.coupe = v?.coupe ?? new AbortController(), r = await (v?.recu ?? telecharger(cat, url, coupe, progres, a.cycle.echecs ? 'reload' : 'default'));   // T736b : un nouvel essai ne relit pas la réponse ratée dans le cache du navigateur
  if (perime() || !r) return;
  const { texte, duCache } = r;
  a.enMain = true;
  const images = new Map<string, ImageBitmap>();
  try {
    if (texte.length > cat.octetsMax) throw new Error('paquet au-dessus du budget');
    progres(); const t1 = performance.now(), paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length);
    await decoder(paquet, images, perime, progres);
    progres(); if (!perime()) a.attente = 0;
    const recues = await Promise.all(annexes);
    if (perime()) { for (const b of images.values()) b.close(); recues.forEach(fermer); return; }
    a.attente = -1; progres();
    recues.forEach((q, i) => {
      const x = a.annexes[i]; x.etat = 'echec'; if (!q) return;
      try { const noms = joindreAnnexe(paquet, x.cle, q.paquet); for (const [n, b] of q.images) images.set(noms.get(n)!, b); x.etat = 'recu'; }
      catch { fermer(q); }
    });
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
const pageCachee = () => typeof document !== 'undefined' && !!document.hidden;
/** Un chargement qui ne finira pas : échec, ou simple reprise si la page est passée en arrière-plan pendant l'essai (le téléphone coupe
 *  alors ses transferts). */
function rater(a: Active, raison: string): void { a.etatPaquet = a.absente ? 'coupe' : 'echec'; a.raison = raison; }
/** Une texture de paquet, prête à envoyer. */
function textureDe(t: TexZone, image: ImageBitmap | undefined): THREE.Texture {
  const x = t.c ? new THREE.DataTexture(t.data, t.l, t.h, FORMATS[t.c]) : new THREE.Texture(image);
  x.flipY = false; x.unpackAlignment = 1; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter;
  if (t.rep) x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.anisotropy = t.aniso; if (t.srgb) x.colorSpace = THREE.SRGBColorSpace;
  x.needsUpdate = true; return x;
}
/** La géométrie d'un maillage de paquet, sans ses indices ; puis le maillage, caché, à son nom. */
function geometrieDe(m: MailleZone): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); return g; }
function mailleDe(m: MailleZone, nom: string, g: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const o = new THREE.Mesh(g, mat); o.name = nom; o.matrixAutoUpdate = false; o.visible = false; o.receiveShadow = m.ombre; o.renderOrder = m.ordre; return o;
}
/** T425 : une feuille de sol y perd ses écrans dressés (`solPlat`), hors des lieux à pied. */
const traiteur = (a: Active, m: MailleZone, mats: MatZone[]) => { const plat = !a.cat.pietons && mats.find(d => d.nom === m.mat)?.base === 'sol'; return <T extends Uint16Array | Uint32Array>(i: T): T => (plat ? solPlat(m.att.position.a, i) : i); };
/** T1055 : ce qu'on voit d'un maillage par le porche d'une façade d'en face (`porche.ts`) : le nombre de ses indices entiers, les tranches vues qui les suivent, son rang de tracé. */
interface Vus { tout: number; tranches: Tranche[]; ordre: number }
function partVue(a: Active, g: THREE.BufferGeometry, ordre: number, transparent: boolean): Vus | null {
  const c = ZONES.find(z => z.porche?.lieux.includes(a.cat.nom)); if (!c) return null;
  const i = g.index!.array as Uint16Array, r = vusDuPorche(c, g.attributes.position.array, i, !transparent); if (!r) return null;
  g.setIndex(new THREE.BufferAttribute(r.idx, 1)); g.setDrawRange(0, i.length); return { tout: i.length, tranches: r.tranches, ordre };
}
/** T1285 : les grands maillages d'un lieu à monument, rangés par secteurs autour de lui (tour.ts) ; après le mobilier, qui a reconnu ses pièces dans l'ordre du paquet. */
function* rangerAutour(a: Active, m: Monument): Generator<void, void, void> {
  const nes: THREE.Mesh[] = [];
  for (const o of a.mailles) {
    const g = o.geometry, h = o.userData.haut as Haut | undefined;
    if (o instanceof THREE.InstancedMesh || !g.index || g.index.count < 3 * TOUR_MIN || o.userData.annexe || o.userData.vus || h && !h.fin || (o.material as THREE.Material).transparent) continue;
    // T1299 : ce qu'une annexe remplace part dans un maillage à lui (mêmes sommets), pour que le reste se range comme les autres
    const k = a.coupes.findIndex(c => c.g === g);
    // sauf le repli, montré et caché par son nom : il garde l'ordre du paquet, comme avant
    if (k >= 0 && a.cat.repli?.some(n => o.name === `zone-${a.cat.nom}-${n}`)) continue;
    if (k >= 0) { const b = boutsAPart(o, a.coupes[k].d); g.setIndex(new THREE.BufferAttribute(a.coupes[k].d.tete, 1)); a.coupes[k] = b.coupe; nes.push(b.o); a.geometries.push(b.o.geometry); }
    const t = parSecteurs(g.attributes.position.array, g.index.array as Uint16Array, m, h?.fin?.[0]), i = new THREE.BufferAttribute(t.idx, 1);
    // l'ordre du paquet tant qu'aucune image n'a choisi : jamais tout le tampon, qui porte chaque triangle plusieurs fois
    a.mobilier?.deplacer(g.index, i, t.ou); g.setDrawRange(0, g.index.count); g.setIndex(i); o.userData.secteurs = t.tour; yield;
  }
  a.mailles.push(...nes);
}
/** T1299 : les bouts d'un maillage coupé, seuls dans le leur ; rien à dessiner quand une annexe les couvre tous. */
function boutsAPart(o: THREE.Mesh, d: Decoupe): { o: THREE.Mesh; coupe: Active['coupes'][number] } {
  const g = new THREE.BufferGeometry(), idx = d.idx.slice(d.tete.length); for (const n in o.geometry.attributes) g.setAttribute(n, o.geometry.attributes[n]);
  g.setIndex(new THREE.BufferAttribute(idx.slice(), 1)); const b = g.boundingBox = new THREE.Box3(), P = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(); for (const i of idx) b.expandByPoint(v.fromBufferAttribute(P, i)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
  const q = new THREE.Mesh(g, o.material); q.name = `${o.name}-bout`; q.matrixAutoUpdate = false; q.visible = false; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; if (o.userData.portee) q.userData.portee = o.userData.portee;
  return { o: q, coupe: { g, d: { tete: d.tete.slice(0, 0), bouts: d.bouts, idx } } };
}
/** T1070 : l'atlas de feuilles deux fois plus fin (tools/map/feuilles_fines.py), mêmes cases que celui des paquets, demandé une fois et partagé ;
 *  absent, le lieu garde le sien. */
let feuilles: Promise<THREE.Texture> | null = null;
/** T1111 : les deux maillages du mobilier proche, communs à tous les lieux. */
let reserve: Reserve | null = null;
async function feuillesFines(a: Active, h: Hote): Promise<void> {
  const m = a.mats.get('z-feuilles') as THREE.MeshBasicMaterial | undefined; const t = a.paquet!.tex.find(t => t.nom === 'feuilles'); if (!m || location.protocol === 'file:' || t?.l !== 512 || t.h !== 256) return;
  try {
    const t = await (feuilles ??= (async () => {
      const p = { tex: [{ nom: 'f', c: 0, type: 'image/webp', aniso: 4, srgb: true, data: deBase64(await (await fetch('tex/feuilles-1.txt', { credentials: 'same-origin' })).text()) } as TexZone] } as PaquetZone, im = new Map<string, ImageBitmap>();
      await decoder(p, im, () => false, () => {}); const x = textureDe(p.tex[0], im.get('f'));
      h.renderer.initTexture(x); return x;
    })());
    m.map?.dispose(); m.map = t;
  } catch { /* le lieu garde son atlas */ }
}
/** Le chantier : une étape par texture (envoyée à la carte graphique avec ses mipmaps), une par maillage, puis les programmes, puis une image où tout est dessiné à taille nulle. */
function* chantier(a: Active): Generator<true | void, void, void> {
  const h = hote!, p = a.paquet!, plus = PLUS.get(a.cat.nom);
  a.deblai?.(p);
  if (plus) { p.sim.solides.push(...plus.solides()); if (plus.aires) p.sim.aire.push(...plus.aires()); }   // avant les gens : personne ne traverse un manège ou un train
  const mats = a.mats = new Map(), tex = a.tex = new Map<string, THREE.Texture>();
  // le masque des matières du sol, gardé d'ici au mobilier : la texture envoyée, ses octets sont lâchés
  let attendu = 0, platane = 0; const masque = p.tex.find(t => t.nom === 'sol-m')?.data;
  // T1444 : lumière cuite, derrière `?cuit`
  const cuit = yield* cuire(a.cat.nom, p);
  // T1468 : matière photographiée, derrière `?matiere`
  const photo = yield* photographier(a.cat.nom, p);
  // T1469 : la rue d'en face dans les vitres et les flaques, derrière `?reflets`
  const reflets = yield* refleter(a.cat.nom, p);
  // T1470 : façades en relief de près, derrière `?relief` ; après la lumière cuite, dont elles reprennent les coordonnées
  a.relief = yield* enRelief(a.cat.nom, p);
  for (const t of p.tex) {
    // B549 : une texture ne s'envoie pas dans l'image où un autre paquet envoie les siennes, sauf à attendre trop longtemps
    while (envoiEnCours && attendu < ATTENTE_MAX) { attendu++; yield; }
    const x = textureDe(t, a.bitmaps.get(t.nom)); a.textures.push(x); tex.set(t.nom, x); h.renderer.initTexture(x);
    yield;
  }
  for (const d of p.mats) {
    const seine = eauDuLieu(h.scene, d); if (seine) { mats.set(d.nom, seine); continue; }
    const base = materiau(h.scene, d.base); if (!base) throw new Error(`matériau inconnu : ${d.base}`);
    const c = variante(base, d, tex); a.materiaux.push(c); mats.set(d.nom, c);
  }
  cuit?.(mats, a.textures, h.renderer);
  photo?.(mats, a, h.renderer, materiau(h.scene, 'vcFlatP'));
  reflets?.(mats, a.textures, h.renderer);
  // T1170 : avant les maillages, qui prennent les lisses coupées
  yield* relever(p);
  yield* grainesDeVie(p.mailles, p.mats);
  const parNom = (nom: string) => { if (!mats.has(nom)) mats.set(nom, materiau(h.scene, nom)); return mats.get(nom) ?? null; };
  const modeles = new Map<string, { geo: THREE.BufferGeometry; mat: string; ordre: number; ombre: boolean }>();
  for (const m of p.mailles) {
    if (!m.modele && !mats.has(m.mat)) mats.set(m.mat, materiau(h.scene, m.mat));
    const mat = mats.get(m.mat); if (!mat && !m.modele) throw new Error(`matériau inconnu : ${m.mat}`);
    if (m.modele && m.nom === 'platane' && m.att.position.a.length === 3 * SOMMETS_PLATANE) { const { index, ...att } = platanePres(m.att.position.a); platane = (index.length - m.idx.length) / 3; m.idx = index; for (const k in att) m.att[k] = { a: att[k as keyof typeof att], t: 3 }; }
    pencher(m); const g = geometrieDe(m), traiter = traiteur(a, m, p.mats);
    if (m.mat === 'z-seine' || m.mat === 't38-seine') rives(g, m.mat === 'z-seine');
    // T783 : l'appareil de la pierre des quais se lit dans `aLocal` (T390), que le paquet n'a pas : ses positions, le même tampon
    if ((mat as THREE.Material | null | undefined)?.userData.local) g.setAttribute('aLocal', g.attributes.position);
    // T600 : les bouts qu'une annexe remplace restent dans les indices, retirés du dessin quand elle les couvre
    if (m.coupes) { const d = decouper(m, traiter); g.setIndex(new THREE.BufferAttribute(d.idx.slice(), 1)); a.coupes.push({ g, d }); }
    else g.setIndex(new THREE.BufferAttribute(traiter(m.idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); a.geometries.push(g);
    const vus = m.modele || m.coupes ? null : partVue(a, g, m.ordre, mat!.transparent);
    if (m.modele) { modeles.set(m.nom, { geo: g, mat: m.mat, ordre: m.ordre, ombre: m.ombre }); yield; continue; }
    // B548 : un nom propre à la zone, jamais celui d'une pièce de la place qu'elle remplace
    const o = mailleDe(m, `zone-${a.cat.nom}-${m.nom}`, g, mat!); if (vus) o.userData.vus = vus; if (m.portee) o.userData.portee = m.portee; if (m.haut) mettreHaut(o, m.haut); if (m.annexe) { o.userData.annexe = m.annexe; o.userData.eteint = !m.nom.startsWith('porte-'); } a.mailles.push(o);
    yield;
  }
  if (p.inst.length) {
    // le gabarit d'un matériau dérivé est celui de sa base
    a.copies = monterCopies(h.scene, a.cat.nom, p.inst, modeles, parNom, n => p.mats.find(d => d.nom === n)?.base ?? n);
    const mobile = (n: string) => a.copies!.mailles.find(o => o.name === `zone-${a.cat.nom}-${n}`), cabines = mobile('cabines'), manege = mobile('manege'); if (cabines && manege) a.anime = animerButte(cabines, manege);
    for (const i of p.inst) { const o = i.haut && mobile(i.nom); if (o) { mettreHaut(o, i.haut!); o.castShadow = false; } }
    a.copies.maj(joueurX, joueurY); a.mailles.push(...a.copies.mailles); a.geometries.push(...a.copies.geometries);
    yield;
  }
  if (a.relief) { const r = a.relief; r.vetir(mats, materiau(h.scene, 'vcFlatP')!, a.textures, h.renderer); a.materiaux.push(...r.materiaux); for (const o of r.mailles) { a.mailles.push(o); a.geometries.push(o.geometry); } yield; }
  void feuillesFines(a, h);
  // T1070, T1111 : les pièces simples, cuites ou posées en copies, cèdent la place, de près, à celles de la bibliothèque commune
  const metal = materiau(h.scene, 'vcMetal'), im = h.scene.getObjectByName('t321-affiches') as THREE.Mesh | undefined, de = (mat: RegExp) => a.mailles.filter(o => mat.test((o.material as THREE.Material).name) && !o.userData.vus && !o.userData.annexe).map(o => o.geometry);
  if (metal && im) a.mobilier = yield* monterMobilier(p, de(/^vcFlat$/).map(g => ({ g, fixe: a.coupes.find(c => c.g === g)?.d.tete.length ?? g.index!.count })), de(/^z-(.+-)?sol$/), a.copies, platane, masque);
  if (a.mobilier && !reserve) h.scene.add(...(reserve = reserveNeuve(metal!, hdBase(im!.material as THREE.Material))).mailles);
  const monument = MONUMENTS.get(a.cat.nom); if (monument) yield* rangerAutour(a, monument);
  yield;
  if (plus) { const q = yield* plus.mailles(); for (const o of q.mailles) { o.userData.mobile = q.mobiles.includes(o); a.mailles.push(o); a.geometries.push(o.geometry); } yield; }
  // T280 puis T270 : gens assis et voitures garées (leurs solides rejoignent ceux du paquet avant l'ouverture) puis passants, par tranches
  a.sieges = siegesDe(p.sim, p.vie, p.inst);
  a.assis = asseoir(p.sim, p.vie, p.inst);
  a.garees = garer(p.sim, p.vie, a.cat, passagesPeints(p.mailles)); if (a.cat.gareesVues) for (const g of a.garees) g.vue = true; yield;
  a.peuple = yield* peuplerPas(p.sim, p.vie, a.cat);
  a.peuple.assis = a.assis;
  let lies = false; const groupe = new THREE.Group(); for (const o of a.mailles) groupe.add(o);
  // les programmes sont demandés sans rien dessiner (ceux de la place servent déjà : rien à lier pour le pilote) ; borne de 3 s
  // T263 : le décor de la zone suit la règle du décor tramé ; ses jumeaux sont demandés image après image (decor/devant.ts)
  inscrire(groupe);
  h.renderer.compileAsync(groupe, h.camera, h.scene).then(() => { lies = true; }, () => { lies = true; });
  const t = performance.now(); while (!lies && performance.now() - t < 3000) yield;
  yield* chauffer(a.mailles, hote!.scene, () => images);
}
function liberer(a: Active): void {
  fermerZone(a.cat.nom, a.cat.porte); a.inscrite = false; montrer(a, false);
  for (const o of a.mailles) { o.removeFromParent(); if (o instanceof THREE.InstancedMesh) o.dispose(); }
  for (const g of a.geometries) g.dispose();
  for (const m of a.materiaux) m.dispose();
  for (const t of a.textures) t.dispose();
  for (const b of a.bitmaps.values()) b.close();
  a.sieges = []; a.mailles = []; a.geometries = []; a.copies = a.mobilier = a.anime = null; a.materiaux = []; a.textures = []; a.tex = new Map(); a.mats = new Map(); a.bitmaps = new Map(); a.paquet = null; a.relief = null; a.chantier = null; a.fini = false; a.attente = -1; a.coupes = [];
  for (const x of a.annexes) { x.coupe?.abort(); x.coupe = null; x.etat = 'attente'; x.pres = x.vue = x.coupee = x.parti = false; } a.etatPaquet = 'attente'; a.essai++; a.coupe?.abort(); a.coupe = null;
}
/** T283 : un maillage du paquet qui a une portée rétrécit vers le sol sur son dernier cinquième, puis n'est plus dessiné. */
function aPortee(o: THREE.Mesh, r: number): void {
  const b = o.geometry.boundingBox!, dx = Math.max(b.min.x - joueurX, 0, joueurX - b.max.x), dz = Math.max(b.min.z + joueurY, 0, -joueurY - b.max.z), part = partPortee(Math.hypot(dx, dz), r);
  o.userData.loin = part <= 0; if (part <= 0) return;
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
  if (!zones.some(z => z.montree && (z.cat.ecran || z.cat.parent || z.cat.sansRue || z.cat.sansPlace !== undefined))) return;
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
/** T1241 : mon joueur est dans un lieu sans rue : rien ne le relie à la place, rien d'elle ne s'y dessine. */
const isole = (): boolean => ici >= 0 && ZONES[ici].sansRue === true;
function horizonDici(): string[] {
  if (isole()) return ZONES[ici].horizon ?? RIEN;
  for (let k = ici; k >= 0; k = PARENT[k]) if (ZONES[k].sansPlace !== undefined) return (sansMurs(k) && ZONES[k].horizon) || RIEN;
  return RIEN;
}
const SANS_MURS = ZONES.map(estSansMurs), sansMurs = (k: number) => SANS_MURS[k];
/** L'œil est-il assez loin derrière une porte de la chaîne pour que les murs lui cachent toute la place ? T500 : sans murs, le `repli` de la
 *  zone peint la place et la zone parente ensemble : la place part et revient avec celle-ci, dans la même image, sans seuil à elle. */
function auFond(x: number, y: number): boolean {
  if (isole()) return true;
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
  let p = on && isole(); if (on) for (let k = ici; k >= 0; k = PARENT[k]) p ||= sansMurs(k);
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
    // T582 : une porte de plus d'une paire ajoute son `nom` aux deux
    const n = PORTES[i].nom ? `-${PORTES[i].nom}` : '';
    BARRIERES[i].a = barriere(a, `porte-${ZONES[b].nom}${n}`); BARRIERES[i].b = barriere(b, i < ZONES.length ? 'porte' : `porte-${ZONES[a].nom}${n}`);
  }
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], p = zones[PARENT[k]] as Active | undefined, soi = `zone-${a.cat.nom}-`;
    for (const o of a.mailles) {
      const n = o.name.slice(soi.length);
      const tue = !!o.userData.eteint || (a.desaxe && !!a.cat.repli?.includes(n)) || zones.some(z => z.montree && z.cat.remplace.includes(o.name)) || (!!p?.montree && !!a.cat.repli?.includes(n)) || n === 'porte' || n.startsWith('porte-');
      // T608 : ce que cachait un lieu parti reparaît dans la même image, sans attendre la prochaine
      if (tue) o.visible = false; else if (o.userData.tue && a.montree) o.visible = true;
      o.userData.tue = tue;
    }
  }
}
/** T600 : ce que les annexes d'un lieu montré dessinent d'ici. À portée de sa porte, la vue lointaine du voisin remplace le bout fermé ;
 *  le voisin montré, l'une et l'autre s'en vont (T607 : et avec elles la part du bout fermé gardée comme vue lointaine, `boutsCaches`). La marge : rien ne bat d'un pas à l'autre. */
function reglerAnnexes(a: Active): void {
  let change = false;
  for (const x of a.annexes) {
    const p = PORTES[x.porte], voisin = zones[x.voisin].montree;
    x.pres = hypot(joueurX - p.x, joueurY - p.y) < x.portee + (x.pres ? ANNEXE.MARGE : 0);
    const vue = x.etat === 'recu' && x.pres && !voisin, coupee = vue || voisin;
    if (coupee !== x.coupee || voisin !== x.parti) { x.coupee = coupee; x.parti = voisin; change = true; }
    if (vue === x.vue) continue;
    x.vue = vue;
    for (const o of a.mailles) if (o.userData.annexe === x.cle && !o.name.startsWith(`zone-${a.cat.nom}-porte-`)) { o.userData.eteint = o.userData.tue = !vue; o.visible = vue; }
  }
  if (change) recouper(a);
}
/** Retire du dessin les bouts que les annexes ou les devantures proches (T736) remplacent ; `cle` : les seuls maillages qui portent ce bout-là. */
function recouper(a: Active, cle?: string): void {
  const cachees = boutsCaches(a.annexes, zones.filter(z => z.montree).map(z => z.cat.nom)); for (const p of DEVANTURES) if (p.a === a && p.montree) cachees.add(coupePres(p.cat.cle)); if (a.relief) for (const k of a.relief.caches) cachees.add(k);
  for (const { g, d } of a.coupes) if (cle === undefined || d.bouts.some(b => b[0] === cle)) { const i = g.index!; g.setDrawRange(0, garder(d, i.array as Uint16Array, cachees)); i.clearUpdateRanges(); i.needsUpdate = true; }
  a.mobilier?.refaire();
}
/** T736 : les devantures en haute définition de tous les lieux (docs/lieux/devantures-hd.md) : règle dans pres.ts, chacune chargée et rendue à part. */
interface Devanture extends Proche { metier: Metier | null; a: Active; cat: PresCat; coupe: AbortController | null; raison: string; /** Temps de jeu (s) passé à télécharger. */ duree: number; /** Son propre paquet est arrivé. */ arrivee: boolean; recue: Recue; chantier: Generator<true | void, void, void> | null; mailles: THREE.Mesh[]; textures: THREE.Texture[]; materiaux: THREE.Material[] }
/** T741 : un métier, le dedans commun à ses devantures de tous les lieux : un téléchargement, un atlas en mémoire, une matière. `gens` : celles qui
 *  s'en servent ou l'attendent ; `attendu` : la raison de son échec, '' s'il est là ; `pret` : envoyé à la carte graphique, donc gardé un temps sans personne. */
interface Metier extends Partage { nom: string; gens: Set<Devanture>; coupe: AbortController | null; attendu: Promise<string> | null; recue: Recue; pret: boolean; modeles: Map<string, MailleZone>; tex: Map<string, THREE.Texture>; mats: Map<string, THREE.Material>; /** T743 : de quoi les refaire sans éclairage, et le masque dont leur lumière est tirée. */ plans: Map<string, MatZone>; masque: { l: number; h: number; data: Uint8Array } | null }
const METIERS: Metier[] = [...new Set(ZONES.flatMap(z => (z.pres ?? []).flatMap(p => p.metier ?? [])))].map(nom => ({ nom, octets: 0, gens: new Set(), vu: 0, ordre: '', echecs: 0, attente: 0, absente: false, coupe: null, attendu: null, recue: null, pret: false, modeles: new Map(), tex: new Map(), mats: new Map(), plans: new Map(), masque: null }));
const DEVANTURES: Devanture[] = zones.flatMap(a => (a.cat.pres ?? []).map((cat): Devanture => ({ a, cat, metier: METIERS.find(m => m.nom === cat.metier) ?? null, octets: 0, d: Infinity, etat: 'repos', montree: false, ordre: '', voulue: false, coupe: null, raison: '', duree: 0, arrivee: false, echecs: 0, attente: 0, absente: false, recue: null, chantier: null, mailles: [], textures: [], materiaux: [] })));
const menage = menageNeuf();
/** `presPeine` : la finesse est au minimum ; `presDt` : secondes de jeu depuis la dernière image. */
let presOn = true, presGel = false, presPermis = false, presPeine = false, aPied = false, presDt = 0;
/** Coupe ou remet les devantures en haute définition (photos avant et après, à la même pose) : elles restent en mémoire. Rend si elles sont permises. */
export function presZones(on?: boolean): boolean { if (on !== undefined) presOn = on; return presOn; }
/** T1303 : un monde change la lumière sans fermer les lieux (le Grand Prix) : celle d'une salle, cuite à son arrivée, serait fausse. À l'appel, tout
 *  est rendu, où que ce soit (montré, chargé, en route ou en chantier), et rien n'est redemandé avant `false`. À appeler avant le changement de
 *  lumière, et après son retour. */
export function gelerPres(on: boolean): void { presGel = on; if (on) for (const p of DEVANTURES) if (p.etat !== 'repos' && p.etat !== 'echec') rendrePres(p); }
/** L'échange, en un appel donc en une image : ses maillages d'un côté, les triangles de la devanture simple de l'autre. */
function montrerPres(p: Devanture, on: boolean): void {
  p.montree = on; for (const o of p.mailles) { o.userData.eteint = o.userData.tue = !on; o.visible = on; }
  recouper(p.a, coupePres(p.cat.cle));
}
function rendreMetier(m: Metier): void {
  m.coupe?.abort(); m.coupe = null; m.attendu = null; fermer(m.recue); m.recue = null; m.pret = false; m.octets = 0; m.modeles.clear();
  for (const x of m.mats.values()) { desinscrire(x); x.dispose(); }
  for (const x of m.tex.values()) x.dispose();
  m.mats.clear(); m.plans.clear(); m.tex.clear(); m.masque = null;
}
/** Une devanture s'en va ; après la dernière, le métier reste s'il était prêt (la règle le rendra : RESERVE, MEMOIRE), sinon il part aussi. */
function quitterMetier(p: Devanture): void { const m = p.metier; if (m?.gens.delete(p) && !m.gens.size) { m.vu = E.t; if (!m.pret) rendreMetier(m); } }
/** Le métier d'une devanture, demandé une fois pour toutes celles qui l'attendent. */
function demanderMetier(m: Metier, p: Devanture): Promise<string> {
  m.gens.add(p); if (m.attendu) return m.attendu;
  const coupe = m.coupe = new AbortController(); let raison = '', fin = false; m.absente = false;
  return m.attendu = chargerPetit(paquetMetier(m.nom), coupe, refusMetier, (r, f) => { raison = r; return fin = f; }).then(r => {
    if (coupe.signal.aborted) { fermer(r); return 'abandonné'; }
    // T744 : l'échec est au métier : aucune des devantures qui l'attendent ne le redemande avant son heure
    if (!r) noterEchec(m, fin); else { m.echecs = 0; m.recue = r; m.octets = peseMetier(r.paquet); for (const x of r.paquet.mailles) m.modeles.set(x.nom, x); }
    return r ? '' : `métier ${m.nom} : ${raison}`;
  });
}
/** Rend tout, où qu'elle en soit : transfert, chantier, dessin, mémoire. Le lieu fermé, la règle le demande dans la même image (distance infinie). */
function rendrePres(p: Devanture): void {
  if (p.montree) montrerPres(p, false);
  p.coupe?.abort(); p.coupe = null; fermer(p.recue); p.recue = null; p.chantier = null; p.etat = 'repos'; p.raison = ''; p.octets = 0; quitterMetier(p);
  if (p.mailles.length) p.a.mailles = p.a.mailles.filter(o => !p.mailles.includes(o));
  for (const o of p.mailles) { o.removeFromParent(); o.geometry.dispose(); }
  for (const m of p.materiaux) { desinscrire(m); m.dispose(); }
  for (const t of p.textures) t.dispose();
  p.mailles = []; p.materiaux = []; p.textures = [];
}
/** `fin` : l'échec est le sien, pour de bon ou non (`noterEchec`) ; sans lui, c'est celui de son métier. */
const raterPres = (p: Devanture, raison: string, fin?: boolean) => { if (fin !== undefined) noterEchec(p, fin); rendrePres(p); p.etat = 'echec'; p.raison = raison; };
/** Pourquoi le paquet d'une adresse ne va pas avec le métier que la page connaît, ou ''. */
function refusAdresse(q: PaquetZone, metier?: string): string {
  if (q.metier?.nom !== metier) return 'métier inattendu';
  const v = metier ? paquetMetier(metier).version : 0; return q.metier && q.metier.version !== v ? `faite pour ${metier} v${q.metier.version}, pas v${v}` : '';
}
function chargerPres(p: Devanture): void {
  // sans le bout à retirer, les deux devantures se dessineraient l'une sur l'autre
  if (!p.a.coupes.some(c => c.d.bouts.some(b => b[0] === coupePres(p.cat.cle)))) { raterPres(p, 'le paquet du lieu n\'a pas sa coupe', true); return; }
  const coupe = p.coupe = new AbortController(); let fin = false; p.etat = 'charge'; p.duree = 0; p.arrivee = p.absente = false; p.raison = '';
  // T749 : faite pour une autre version de son métier, une copie gardée est effacée, et le réseau redemandé une fois (`chargerPetit`)
  // T741 : son paquet et celui de son métier ensemble ; tant que l'un des deux manque, la devanture simple reste entière
  const sien = chargerPetit(paquetPres(p.a.cat.nom, p.cat), coupe, q => refusAdresse(q, p.cat.metier) || refusPres(q), (r, f) => { p.raison = r; return fin = f; });
  const commun = p.metier ? demanderMetier(p.metier, p) : '';
  void sien.then(async r => {
    if (coupe.signal.aborted) { fermer(r); return; }
    if (!r) { raterPres(p, p.raison, fin); return; }
    p.arrivee = true; const non = await commun;
    if (coupe.signal.aborted) { fermer(r); return; }
    const refus = non ? '' : refusPres(r.paquet, p.metier?.recue?.paquet);
    if (non || refus) { fermer(r); raterPres(p, non || refus, non ? undefined : true); return; }
    p.recue = r; p.octets = pese(r.paquet, p.metier?.recue?.paquet); p.etat = 'chantier';
  });
}
/** T741 (B1085) : une texture envoyée à la carte ne se relit pas (contexte perdu : la page se recharge) : son image décodée et ses octets sont rendus. */
function lacher(r: NonNullable<Recue>, t: TexZone, x: THREE.Texture): void { r.images.get(t.nom)?.close(); r.images.delete(t.nom); t.data = new Uint8Array(0); x.source.data = null; }
const jour = (): Lumiere => { const de = (v: THREE.Color) => [v.r, v.g, v.b] as const; return { ciel: de(LUM.uSky.value), sol: de(LUM.uGround.value), soleil: de(LUM.uSun.value), vers: LUM.uSunDir.value.toArray(), env: hote!.scene.environmentIntensity }; };
const METAL = { levee: VITRE_LEVEE, reflet: VITRE_REFLET };
/** T743 : la matière sans éclairage du dedans d'un métier, et sa lumière posée sur ses sommets à la place des normales ; `null` : il garde la
 *  matière éclairée (tout autre maillage, une salle où entre le soleil, un masque absent). */
function* dedansPlat(p: Devanture, m: MailleZone): Generator<void, THREE.Material | null, void> {
  const M = p.metier, plan = M?.plans.get(m.mat), base = materiau(hote!.scene, BASE_DEDANS), lumiere = jour();
  if (!M || !plan || !base || !M.masque || !CIEL_BAS.px.length || !m.att.normal || auSoleil(m.att.normal.a, lumiere.vers)) return null;
  const { couleurs, voile } = yield* lumiereDedans(m, M.masque, CIEL_BAS, lumiere, METAL, oeilDe(p.cat));
  m.att.color = { a: couleurs, t: 3 }; delete m.att.normal; delete m.att.aFen;
  const plat = variante(base, { ...plan, base: BASE_DEDANS, tex: { map: plan.tex.map }, uni: { uVoile: voile } }, M.tex); p.materiaux.push(plat); return plat;
}
/** Son chantier : une texture par image, jamais dans celle où un autre paquet envoie les siennes. Rien à compiler : ses matériaux sont des
 *  variantes de ceux de la place, déjà liés ; un nom qu'elle ne porte pas est pris au lieu, puis à la place. T741 : l'atlas du métier d'abord,
 *  s'il n'est pas déjà là (un chantier interrompu se reprend où il en était), et ses pièces posées dans la salle. */
function* chantierPres(p: Devanture): Generator<true | void, void, void> {
  const { a } = p, h = hote!, r = p.recue!, q = r.paquet, tex = new Map(a.tex), mats = new Map(a.mats), M = p.metier, masques = new Map<string, TexZone>(); let attendu = 0;
  for (const [t, de] of [...(M?.recue?.paquet.tex ?? []).map(t => [t, M!.recue!] as const), ...q.tex.map(t => [t, r] as const)]) {
    const partage = de !== r; if (partage && M!.tex.has(t.nom)) continue;
    while (envoiEnCours && attendu < ATTENTE_MAX) { attendu++; yield true; }
    if (partage && t.c === 4) M!.masque = { l: t.l, h: t.h, data: t.data }; else if (!M && t.c === 4) masques.set(t.nom, { ...t });   // `lacher` vide `t.data`
    const x = textureDe(t, de.images.get(t.nom)); if (partage) M!.tex.set(t.nom, x); else { p.textures.push(x); tex.set(t.nom, x); } h.renderer.initTexture(x); lacher(de, t, x); yield true;
  }
  if (M && !M.pret) {
    for (const d of M.recue!.paquet.mats) { const base = materiau(h.scene, d.base); if (!base) throw new Error(`matériau inconnu : ${d.base}`); M.mats.set(d.nom, variante(base, d, M.tex)); M.plans.set(d.nom, d); }
    M.pret = true;
  }
  for (const [nom, c] of M?.mats ?? []) mats.set(nom, c);
  for (const d of q.mats) { const base = materiau(h.scene, d.base); if (!base) throw new Error(`matériau inconnu : ${d.base}`); const c = variante(base, d, tex); p.materiaux.push(c); mats.set(d.nom, c); }
  for (const brute of q.mailles) {
    const m = M?.mats.has(brute.mat) ? yield* assembler(brute, M.modeles, q.pieces!, p.cat) : brute;
    // T767 : une devanture sans métier a sa salle dans le maillage du dehors : sa lumière s'y fige, sans le partager
    const plan = q.mats.find(d => d.nom === m.mat), masque = plan?.base === 't38-vitres' && !plan.uni?.uVoileFige && masques.get(plan.tex.roughnessMap);
    if (masque && CIEL_BAS.px.length && m.att.aFen) { const voile = yield* figerDedans(m, masque, p.cat, CIEL_BAS, jour(), METAL); if (voile) plan.uni = { ...plan.uni, uVoileFige: voile }; }
    const mat = (yield* dedansPlat(p, m)) ?? mats.get(m.mat) ?? materiau(h.scene, m.mat); if (!mat) throw new Error(`matériau inconnu : ${m.mat}`);
    pencher(m); const g = geometrieDe(m); g.setIndex(new THREE.BufferAttribute(traiteur(a, m, [...q.mats, ...a.paquet!.mats])(m.idx), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = mailleDe(m, `zone-${a.cat.nom}-pres-${p.cat.cle}-${m.nom}`, g, mat); o.userData.eteint = o.userData.tue = true; inscrire(o); p.mailles.push(o);
  }
  yield* chauffer(p.mailles, hote!.scene, () => images);
  a.mailles.push(...p.mailles);
}
/** À chaque image : la règle, ses ordres, l'échange, puis une tranche d'un seul chantier. `libre` : aucun lieu n'a pris la tranche de cette image. */
function imagePres(envoi: boolean, tranche: number, libre: boolean): void {
  const dt = presDt; let tenu = false; presDt = 0;
  for (const m of METIERS) { m.attente = Math.max(0, m.attente - dt); if (m.octets) tenu = true; }
  for (const p of DEVANTURES) {
    p.d = p.a.montree && montree(p.a) ? distancePres(p.cat, joueurX, joueurY) : Infinity;
    p.attente = Math.max(0, p.attente - dt); if (p.etat === 'charge') p.duree += dt; if (p.octets) tenu = true;
  }
  if (presPermis || presPeine) menager(menage, dt, presPeine, tenu);
  // T744 : à pied, on court à 6 m/s et plus devant les vitrines : la limite de vitesse n'est que pour ce qui roule ou emporte
  reglerPres(DEVANTURES, aPied ? 0 : hypot(E.vx, E.vy), presPermis && !presGel, !presOn, METIERS, menage.cede);
  for (const m of METIERS) if (m.ordre) rendreMetier(m);
  for (const p of DEVANTURES) {
    if (p.montree !== p.voulue) montrerPres(p, p.voulue);
    if (p.ordre === 'charger') chargerPres(p); else if (p.ordre === 'rendre') rendrePres(p);
    else if (p.etat === 'charge' && p.duree > PRES.ATTENTE) {
      // celui des deux paquets qui n'est pas là a échoué, l'autre non
      if (p.metier && !p.metier.octets) noterEchec(p.metier, false);
      raterPres(p, 'trop long', p.arrivee ? undefined : false);
    }
  }
  if (!libre) return;
  for (const p of DEVANTURES) if (p.etat === 'chantier') {
    const c = p.chantier ??= chantierPres(p), t0 = performance.now();
    try { for (;;) { const r = c.next(); if (r.done) { p.etat = 'prete'; p.echecs = 0; p.recue = null; p.chantier = null; } if (r.done || r.value || envoi || performance.now() - t0 >= tranche) break; } }
    catch (err) { raterPres(p, String((err as Error)?.message ?? err), true); }
    return;
  }
}
/** T600 : la porte `i` reste close : l'annexe d'un de ses deux lieux a échoué, et mon joueur n'est pas de l'autre côté (il ne doit
 *  jamais être enfermé). */
const manque = (k: number, i: number) => k >= 0 && zones[k].paquet !== null && zones[k].annexes.some(x => x.porte === i && x.etat === 'echec');
const close = (i: number) => (manque(PORTES[i].a, i) && ici !== PORTES[i].b) || (manque(PORTES[i].b, i) && ici !== PORTES[i].a);
/** La barrière de chaque porte entre deux zones, de 0 (dressée) à 1 (enfoncée), et ses deux dessins (paquets de `a` et de `b`). */
const BARRIERES: { lien: number; a: THREE.Mesh | null; b: THREE.Mesh | null }[] = PORTES.map(() => ({ lien: 0, a: null, b: null }));
const barriere = (k: number, n: string) => zones[k].mailles.find(o => o.name === `zone-${ZONES[k].nom}-${n}`) ?? null;
/** T1401 : depuis combien de temps (s) la porte la plus patiente attend, voulue mais retenue ; 0 sinon. */
export function porteAttendue(t: number): number { let s = 0; for (const a of zones) if (a.retenue >= 0 && t - a.retenue > s) s = t - a.retenue; return s; }
/** La zone charge, ou est voulue mais retenue (SIGNE_S s au plus) : ses portes font signe. */
const faitSigne = (a: Active, t: number) => a.cycle.etat === 'charge' || a.cycle.etat === 'chantier' || (a.cycle.etat === 'repos' && a.retenue >= 0 && t - a.retenue < REGLES.SIGNE_S);
/** Les barrières entre deux zones : un seul dessin des deux, du côté où est mon joueur, enfoncé de la part `lien`. */
function dresserBarrieres(): void {
  for (let i = 0; i < PORTES.length; i++) {
    const p = PORTES[i]; if (p.a < 0) continue;
    const q = BARRIERES[i], a = zones[p.a], b = zones[p.b], vuB = !!q.b && b.montree && (ici === p.b || !a.montree || !q.a);
    // le signe de chargement, dans un sens comme dans l'autre : elle s'enfonce un peu et tremble
    const v = Math.max(q.lien, faitSigne(ici === p.b ? a : b, E.t) ? 0.5 * signeDe(E.t) : 0);
    if (q.a) enfoncer(q.a, v, a.montree && !vuB && aPorteeDe(a, q.a)); if (q.b) enfoncer(q.b, v, vuB && aPorteeDe(b, q.b));
  }
}
/** T600 : une barrière venue d'une annexe n'est dessinée qu'à sa portée, ou le voisin montré. */
const aPorteeDe = (z: Active, o: THREE.Mesh) => { const x = z.annexes.find(n => n.cle === o.userData.annexe); return !x || x.pres || zones[x.voisin].montree; };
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
  E.vise = false;
  if (!enChaine(k)) { E.lien = E.ici = undefined; E.hors = E.retour = E.large = false; E.pres = undefined; return; }
  E.lien = PORTES[porteDe(k)]; E.ici = k === ici; E.retour = ici >= 0 && (PARENT[ici] === k || venue === k); E.hors = !E.ici && !touche(k); E.large = sansMurs(k) || (ici >= 0 && ouvert(ici)); E.pres = ici >= 0 && PARENT[ici] === k ? ZONES[ici].retourA : undefined;
  // T582 : au carrefour, ses voisines sont voulues d'emblée, où que je sois autour de lui
  if (k !== ici && groupe(k)) { E.hors = false; E.vise = k !== carrefour; }
}
/** La porte, la plus proche de sa paire, qui sépare la zone k de mon joueur ; au carrefour, celle par où k tient à sa zone. */
const porteDe = (k: number) => porteProche(carrefour >= 0 && k !== carrefour && groupe(k) && k !== ici ? porteEntre(carrefour, k) : porteVers(k, ici), joueurX, joueurY);
const loinLien = (k: number) => distancePorte(PORTES[porteDe(k)], joueurX, joueurY);
/** La zone k peut être retirée sans que mon joueur le voie : aucune porte de sa paire n'est en vue. T652 : l'enfant d'une rue trop courte pour deux
 *  fois VUE_M cède plus tôt (`cedeA`), sa vue lointaine la remplace. */
function cacheeDici(k: number): boolean {
  if (loinLien(k) > (PARENT[k] === ici ? ZONES[k].cedeA ?? VUE_M : VUE_M)) return true;
  for (const i of PAIRE[porteDe(k)]) if (porteEnVue(joueurX, joueurY, PORTES[i])) return false;
  return true;
}
// T582, carrefour : `carrefour` est le rang de la zone dont les voisines (`CARREFOURS`) se chargent ensemble, -1 : aucun.
let carrefour = -1;
const groupe = (k: number) => carrefour >= 0 && (k === carrefour || CARREFOURS[carrefour].includes(k));
/** La porte du carrefour `h` vers sa voisine m, la plus proche de mon joueur. */
const porteDuCarrefour = (h: number, m: number) => PORTES[porteProche(porteEntre(h, m), joueurX, joueurY)];
function loinCarrefour(h: number): number {
  let d = Infinity; for (const m of CARREFOURS[h]) d = Math.min(d, distancePorte(porteDuCarrefour(h, m), joueurX, joueurY));
  return d;
}
/** Une porte du carrefour est-elle voulue par la règle d'approche ordinaire (à pied de près, en voiture de loin) ? */
function versCarrefour(h: number): boolean {
  for (const m of CARREFOURS[h]) { E.lien = porteDuCarrefour(h, m); E.ici = false; E.hors = E.large = E.vise = false; E.pres = undefined; if (approche(zones[m].cat, E)) return true; }
  return false;
}
/** Je vais vers une porte hors du carrefour, plus proche que lui, et plus rien de lui n'est en vue : il se défait. */
function lache(h: number, loin: number): boolean {
  for (const m of CARREFOURS[h]) if (m !== ici && !cacheeDici(m)) return false;
  for (let j = 0; j < zones.length; j++) {
    if (j === h || j === ici || CARREFOURS[h].includes(j) || !touche(j)) continue;
    situer(j); if (approche(zones[j].cat, E) && resteA(j) < loin) return true;
  }
  return false;
}
/** Le carrefour de mon joueur : il est dans sa zone ou une voisine, à moins de CARREFOUR m d'une porte (il le reste jusqu'à LOIN_M). Un seul
 *  à la fois, le plus proche (MARGE_CEDE m de marge). */
function choisirCarrefour(): void {
  const avant = carrefour; carrefour = -1;
  let choisi = -1, court = Infinity;
  for (let h = 0; h < zones.length; h++) {
    const l = CARREFOURS[h]; if (!l.length || (ici !== h && !l.includes(ici)) || (ici !== h && !montree(zones[h]))) continue;
    const d = loinCarrefour(h);
    if (!(d < (h === avant ? LOIN_M : REGLES.CARREFOUR) || versCarrefour(h)) || lache(h, d)) continue;
    const c = h === avant ? d - MARGE_CEDE : d; if (c < court) { court = c; choisi = h; }
  }
  carrefour = choisi;
}
/** Deux zones dessinées au plus : la mienne et une voisine, qui ne change que hors de vue. Une troisième, tenue ouverte par quelque
 *  chose de mobile, reste dans la simulation sans rien coûter à l'image ; une voisine à plus de LOIN_M aussi (elle revient à VUE_M). */
function dessiner(): void {
  if (voisine >= 0 && (!montree(zones[voisine]) || !touche(voisine) || loinLien(voisine) > LOIN_M)) voisine = -1;
  if (ici >= 0) for (let k = 0; k < zones.length; k++) if (k !== voisine && touche(k) && montree(zones[k]) && loinLien(k) < VUE_M && (voisine < 0 || (loinLien(k) < loinLien(voisine) - 3 && cacheeDici(voisine)))) voisine = k;
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], on = montree(a) && (k === ici || k === voisine || groupe(k) || (NIVEAU[k] === 1 && voisine < 0 && (ici < 0 || NIVEAU[ici] === 1) && !deTrop(k)));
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
  // B839 : `vise` : `chargerZonesDe` attend derrière un écran (chargement ou saut), personne ne voit la barrière : elle s'ouvre d'un coup
  const pas = vise >= 0 ? 1 : dt / (hypot(E.vx, E.vy) > 10.5 ? LIEN_VITE_S : LIEN_S);
  for (let i = 0; i < PORTES.length; i++) {
    const { a, b } = PORTES[i], q = BARRIERES[i]; if (a < 0) continue;
    const cible = montree(zones[a]) && montree(zones[b]) && (q.lien >= 1 || !close(i)) ? 1 : 0;
    q.lien = ici !== a && ici !== b && !(groupe(a) && groupe(b)) ? cible : cible > q.lien ? Math.min(1, q.lien + pas) : Math.max(cible, q.lien - pas);
  }
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k]; if (a.inscrite || !montree(a)) continue;
    // T582 : au carrefour, aucune aire voisine avant que sa barrière soit enfoncée, même vue d'une autre voisine
    const i = !enChaine(k) || ici < 0 ? -1 : groupe(k) && k !== carrefour && k !== ici ? porteEntre(carrefour, k) : porteEntre(k, ici);
    if (i >= 0 && PAIRE[i].some(j => BARRIERES[j].lien < 1)) continue;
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
  for (const z of zones) if (z.montree) reglerAnnexes(z);
  // T854 : les bouts qu'un lieu rend à un voisin sans annexe entre eux (la vue de la rue La Fayette, place Diaghilev), dans la même image
  for (const z of zones) if (z !== a && z.montree) { recouper(z, a.cat.nom + GARDE); if (a.montree) recouper(a, z.cat.nom + GARDE); }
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
/** T734 : des lieux voulus où que je sois, chargés ensemble et jamais cédés (la course des Champs-Élysées les traverse à 200 km/h :
 *  rien ne doit se charger en route). Liste vide : la règle ordinaire reprend. */
const gardees = new Set<number>();
/** Vrai tant que des zones sont gardées (la course) : elles se chargent même à la finesse minimale. */
export const zonesGardees = (): boolean => gardees.size > 0;
/** T735 : retire du paquet, avant son chantier, ce qui gêne la course ; un lieu monté sans lui (ou avec, une fois la course finie) se referme et se recharge. */
export type Deblai = (p: PaquetZone) => void;
let deblai: Deblai | null = null;
const deblaiDe = (k: number): Deblai | null => (gardees.has(k) ? deblai : null);
export function garderZones(noms: readonly string[], d: Deblai | null = null): void { gardees.clear(); deblai = d; for (const n of noms) gardees.add(ZONES.findIndex(z => z.nom === n)); }
/** T736b : les zones gardées manquantes sont redemandées de près (avant le départ) ou à la cadence ordinaire (en course). */
let insister = true;
export function insisterGardees(on: boolean): void { insister = on; }
/** T735 : combien de zones gardées sont montées, déblayées et praticables. T736b : l'échec de l'une n'efface pas le compte des autres. */
export function gardeesPretes(): number {
  let n = 0;
  for (const k of gardees) { const a = zones[k]; if (a.inscrite && a.deblai === deblai) n++; }
  return n;
}
/** T737b : le lieu `nom` est ouvert, avec le déblai qu'il doit avoir. */
export function lieuPret(nom: string): boolean { const k = ZONES.findIndex(z => z.nom === nom), a = zones[k]; return !!a && a.inscrite && a.deblai === deblaiDe(k); }
/** T736b : la première zone gardée en échec et pourquoi, '' si aucune ne l'est. */
export function gardeeRatee(): string {
  for (const k of gardees) { const a = zones[k]; if (a.cycle.etat === 'echec') return `${a.cat.nom} : ${a.raison}`; }
  return '';
}
/** T753 : un saut demandé par le joueur n'attend ni REESSAI ni REPRISE : les zones visées qui ont échoué sont redemandées. */
export function oublierEchecs(rangs: readonly number[]): void {
  for (const k of rangs) { const a = zones[k], c = a.cycle; if (c.etat !== 'echec' && c.etat !== 'repos') continue; c.etat = 'repos'; c.echecs = 0; a.raison = ''; }
}
/** `mobiles` : les zones ouvertes où quelque chose de mobile (hors mon joueur) se trouve au-delà du bord de la place, une case par
 *  rang dans `ZONES`, 1 si oui (jeu/zones-mobiles.ts ; tableau vide : rien nulle part). */
export function pasZones(t: number, x: number, y: number, vx: number, vy: number, peutCharger: boolean, doitFermer: boolean, mobiles: ArrayLike<number>, niveau = Infinity, roule = false, pied = false, peine = false): void {
  if (!hote) return;
  const dt = Math.min(0.1, Math.max(0, t - E.t));
  joueurX = x; joueurY = y; if (CHAINE) {
    // une zone pas encore ouverte n'est pas « ici » : au bord de la mienne, on dépasse un peu la ligne de sa porte
    const r = rangEn(x, y, ici), avant = ici; if (r < 0 || zones[r].inscrite) ici = r; else if (ici >= 0 && !zones[ici].inscrite) ici = -1;
    if (ici !== avant) venue = porteEntre(ici, avant) >= ZONES.length ? avant : -1;
    if (vise >= 0) ici = vise;
  }
  presPermis = peutCharger && !doitFermer && !peine; presPeine = (!peutCharger || peine) && !doitFermer; presDt += dt; aPied = pied; E.t = t; E.x = x; E.y = y; E.vx = vx; E.vy = vy; E.roule = roule; E.doitFermer = doitFermer;
  if (CHAINE) { if (vise < 0) choisirCarrefour(); else carrefour = -1; }
  repartir(niveau, peutCharger, mobiles);
  // la place et une zone à la fois : tant qu'une zone n'est pas au repos, les autres n'ont pas le droit de charger. T280 : sauf une zone
  // ouverte qui ne peut pas se fermer (quelque chose de mobile dedans : voiture laissée, promeneur, autre joueur) ; elle reste et
  // l'autre ouvre à côté d'elle, pour que mon joueur entre toujours sans que rien ne saute ni ne disparaisse.
  let prise: Active | null = null;
  for (let k = 0; k < zones.length && !prise; k++) { const e = zones[k].cycle.etat; if (e !== 'repos' && e !== 'echec' && !(e === 'ouverte' && mobiles[k] === 1)) prise = zones[k]; }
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
    // T735 : une zone gardée ne dépend ni du serveur (la course est à ce téléphone), ni du nombre de ses échecs
    const garde = gardees.has(k), retour = E.retour === true || garde, monte = cycle.etat === 'chantier' || cycle.etat === 'ouverte' || cycle.etat === 'dedans', sourd = !retour && niveau < cat.proto, permis = retour || (peutCharger && !sourd);
    E.retour = retour; E.insiste = garde && insister;
    // choisi avant le chantier : plusieurs pas passent avant l'image qui le commence
    if (!monte) a.deblai = deblaiDe(k);
    E.refaire = monte && garde && a.deblai !== deblaiDe(k);
    E.doitFermer = (monte && a.deblai !== deblaiDe(k)) || (!retour && (doitFermer || sourd)); E.peutCharger = permis;
    E.vise ||= vise >= 0 && (k === vise || (k === viseAussi && zones[vise].inscrite));
    E.vise ||= garde;
    const auCarrefour = k !== ici && groupe(k);
    // T196 : voulue mais retenue par une garde (jamais par une autre zone en cours) : signe à la porte, SIGNE_S s au plus
    if (retenue(cycle, cat, E)) { if (a.retenue < 0) a.retenue = t; } else a.retenue = -1;
    // T755 : page cachée, rien n'est redemandé ; ça reprend au retour
    E.peutCharger = permis && (cycle.etat !== 'repos' || !pageCachee()) && (garde || (vise < 0 || E.vise) && (enChaine(k) ? !E.hors && libre(k, mobiles) : !prise || prise === a) && (vise >= 0 || (auCarrefour ? k === prochaine : k === voulue) || cycle.etat !== 'repos')); E.paquet = a.etatPaquet; E.chantierFini = a.fini; E.occupee = mobiles[k] === 1;
    // T192 : la zone ouverte cède sa place à celle vers laquelle je me dirige (jamais avec quelque chose de mobile dedans). T280 : à
    // deux zones, celle qui s'est vidée se ferme dès que sa porte est la plus lointaine et à plus de VUE_M (rien ne part en vue).
    E.ceder = E.presse = false;
    // avant le départ (T481), la règle d'approche de `vise` vaudrait pour toutes les portes : on ne la consulte pas
    // T608 : la voisine qui rend sa place au carrefour, même en vue
    if (garde) E.hors = false;
    else if (k === cede) { E.ceder = E.hors = true; E.vise = false; }
    else if (vise >= 0 || auCarrefour) { /* rien ne cède */ }
    else if (cycle.etat === 'ouverte' && enChaine(k)) { presse = false; E.ceder = k !== ici && cacheeDici(k) && (attendu(k) || relayee(k, niveau, peutCharger)); situer(k); E.presse = presse; }
    else if (cycle.etat === 'ouverte' && peutCharger) for (let j = 0; j < zones.length; j++) {
      const b = zones[j]; if (j === k || NIVEAU[j] > 1) continue;
      if (b.cycle.etat === 'repos') { if (b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto && approche(b.cat, E)) E.ceder = true; }
      else if (b.cycle.etat !== 'echec') { const d = distancePorte(cat, x, y); if (d > VUE_M && distancePorte(b.cat, x, y) < d - 3) E.ceder = true; }
    }
    // T441 : un chargement en route s'arrête si une autre porte est voulue et plus proche
    else if (cycle.etat === 'charge' || cycle.etat === 'chantier') { E.ceder = depassee(k, niveau, peutCharger); situer(k); }
    if (a.attente >= 0 && (a.attente += dt) > REGLES.ANNEXE) for (const x of a.annexes) x.coupe?.abort();
    if (cycle.etat === 'charge' && a.etatPaquet === 'attente') {
      a.arret += dt; a.duree += dt;
      if (a.arret > REGLES.ARRET || a.duree > REGLES.LONG) { rater(a, `rien reçu ni décodé depuis ${a.arret.toFixed(0)} s, essai de ${a.duree.toFixed(0)} s`); E.paquet = a.etatPaquet; }
    }
    const o = avancer(cycle, cat, E);
    if (E.ceder && enChaine(k) && (o === 'abandonner' || o === 'liberer')) { cedee = k; cedeeA = t; }
    if (o === 'charger') { prise ??= a; a.etatPaquet = 'attente'; a.raison = ''; a.arret = a.duree = a.recu = 0; a.absente = a.enMain = false; const essai = ++a.essai; recuperer(a, essai).catch(err => { if (a.essai === essai) rater(a, String((err as Error)?.message ?? err)); }); }
    else if (o === 'abandonner') { if (cycle.etat !== 'echec') a.raison = 'abandonné'; liberer(a); }
    else if (o === 'ouvrir') { if (!enChaine(k)) { montrer(a, true); ouvrirZone(a.paquet!.sim, cat.porte); a.inscrite = true; } if (a.mes) a.mes.total = performance.now() - a.t0; }
    else if (o === 'liberer') liberer(a);
    // signe à la porte pendant le chargement : les lisses battent un peu, sans rien de plus à dessiner
    if (faitSigne(a, t)) signe(a, signeDe(t));
    else if (cycle.etat === 'repos' || cycle.etat === 'echec') signe(a, 0);
  }
  if (CHAINE) { dessiner(); joindre(dt); }
  let v = CHAINE && ici >= 0 && NIVEAU[ici] > 1; for (let k = 0; k < zones.length; k++) v ||= zones[k].cycle.etat === 'dedans';
  if (v !== enVeille) { enVeille = v; hote.veille(v); }
}
/** T381 : dans une chaîne, une zone charge à côté de celle de mon joueur seulement : toute autre doit être au repos, ou retenue par
 *  quelque chose de mobile. */
function libre(k: number, mobiles: ArrayLike<number>): boolean {
  // T582 : au carrefour, CHARGES_MAX zones au plus ; celle dont je touche presque la porte charge même au-delà (quelque chose de mobile en retient une)
  if (groupe(k)) return chargees(k) < CHARGES_MAX || (cede < 0 && loinLien(k) < BARRIERE);
  for (let j = 0; j < zones.length; j++) if (j !== k && j !== ici && active(zones[j]) && !(zones[j].cycle.etat === 'ouverte' && mobiles[j] === 1)) return false;
  return true;
}
const chargees = (sauf: number) => zones.reduce((n, a, j) => n + +(j !== sauf && active(a)), 0);
// T608, carrefour : `prochaine` est la voisine close (ou sa zone, d'abord) au plus court chemin, la seule qui puisse charger dans ce pas ;
// `cede` est la voisine qui lui rend sa place, -1 : aucune.
let prochaine = -1, cede = -1;
/** Le carrefour n'a que CHARGES_MAX places. Plein, et la règle d'approche jouant pour `prochaine`, la voisine vide dont le chemin est le plus
 *  long la lui laisse, à plus de CEDE m de sa porte : sa barrière se referme et sa vue lointaine la remplace, même en vue. */
function repartir(niveau: number, peutCharger: boolean, mobiles: ArrayLike<number>): void {
  prochaine = cede = -1; if (carrefour < 0) return;
  let court = Infinity;
  for (const k of [carrefour, ...CARREFOURS[carrefour]]) {
    if (k === ici || zones[k].cycle.etat !== 'repos') continue;
    situer(k);
    if (close(porteDe(k)) || !(E.retour || (peutCharger && zones[k].cycle.echecs < REGLES.ECHECS && niveau >= zones[k].cat.proto))) continue;
    const c = k === carrefour ? -1 : resteA(k); if (c < court) { court = c; prochaine = k; }
  }
  if (prochaine < 0 || chargees(prochaine) < CHARGES_MAX || tropTot(prochaine)) return;
  situer(prochaine); E.vise = E.hors = false; if (!approche(zones[prochaine].cat, E)) return;
  let loin = resteA(prochaine) + REGLES.CEDE - REGLES.PRES;
  for (const k of CARREFOURS[carrefour]) if (k !== ici && active(zones[k]) && mobiles[k] !== 1 && loinLien(k) > REGLES.CEDE && resteA(k) > loin) { loin = resteA(k); cede = k; }
}
/** T441 : la zone k charge encore alors que mon joueur va vers une autre porte, fermée et plus proche (MARGE_CEDE m de marge : entre deux
 *  portes, rien ne bat). Rien d'elle n'est dessiné : elle s'arrête sans que rien ne se voie. */
const MARGE_CEDE = 10;
/** T506 : une zone qui vient de céder sa place à une autre ne la lui reprend pas avant REPENTIR s, sauf à BARRIERE m de sa porte : dans la cour du Louvre, courir en
 *  rond changeait de porte voulue à chaque demi-tour, et deux paquets se chargeaient et s'abandonnaient tour à tour. */
const REPENTIR = 15, BARRIERE = 40;
let cedee = -1, cedeeA = 0, presse = false;
const tropTot = (j: number) => j === cedee && E.t - cedeeA < REPENTIR && loinLien(j) > BARRIERE;
function depassee(k: number, niveau: number, peutCharger: boolean): boolean {
  if (k === ici) return false;
  const loin = resteA(k);
  for (let j = 0; j < zones.length; j++) if (j !== k && (enChaine(k) || NIVEAU[j] <= 1) && demandee(j, niveau, peutCharger) && resteA(j) < loin - MARGE_CEDE && !tropTot(j)) return true;
  return false;
}
/** Le reste du chemin jusqu'à la porte de la zone k. */
const resteA = (k: number) => chemin(PORTES[enChaine(k) ? porteDe(k) : k], joueurX, joueurY, E.vx, E.vy);
/** La zone k est fermée, a le droit de s'ouvrir d'ici, et je vais vers sa porte (l'entrée `E` est laissée à cette zone). */
function demandee(k: number, niveau: number, peutCharger: boolean): boolean {
  const b = zones[k], chaine = enChaine(k); if (k === ici || b.cycle.etat !== 'repos' || (chaine ? !touche(k) || close(porteDe(k)) : NIVEAU[k] > 1)) return false;
  situer(k);
  return !!(E.retour || (peutCharger && b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto)) && approche(b.cat, E);
}
/** T381 : la zone k, hors de vue, laisse la place : elle ne touche plus celle de mon joueur, ou il va vers une autre voisine. T506 : au repos, l'autre
 *  doit être nettement plus près (MARGE_CEDE).
 *  B882 : `presse`, je suis à moins de BARRIERE m de la porte de l'autre et à plus de CEDE m de celle de k : sa règle d'approche (LARGE, 140 m
 *  dans une chaîne sans murs) ne la retient plus. Dans la cour du Louvre, le Carrousel caché gardait la seconde place jusqu'à 9 m de la barrière
 *  du sud. L'écart entre les deux distances évite que deux portes voisines se chassent. */
function relayee(k: number, niveau: number, peutCharger: boolean): boolean {
  if (!touche(k)) return true;
  for (let j = 0; j < zones.length; j++) {
    if (j === k || j === ici || !touche(j)) continue;
    const b = zones[j]; situer(j);
    const fermee = b.cycle.etat === 'repos';
    if (fermee ? (E.retour || (peutCharger && b.cycle.echecs < REGLES.ECHECS && niveau >= b.cat.proto)) && approche(b.cat, E) && resteA(j) < resteA(k) - MARGE_CEDE && !tropTot(j) : active(b) && loinLien(j) < loinLien(k) - 3) {
      presse = fermee && loinLien(j) < (b.cat.prendA ?? BARRIERE) && loinLien(k) > REGLES.CEDE; return true;
    }
  }
  return false;
}
/** T582 : une voisine du carrefour attend une place : la zone k, hors de lui, la rend. */
const attendu = (k: number) => carrefour >= 0 && !groupe(k) && CARREFOURS[carrefour].some(m => m !== ici && zones[m].cycle.etat === 'repos');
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
/** T706 : hors de l'axe d'une rue droite (`axe`), sa vue lointaine d'au-delà de l'autre bout est derrière les immeubles : 3 m de marge. */
function desaxer(a: Active): void {
  const p = hote!.camera.position, c = zones[ici] !== a && horsAxe(a.cat, p.x, -p.z, a.desaxe); if (c !== a.desaxe) { a.desaxe = c; accorder(); }
}
/** T1055 : la façade à porche devant laquelle est la caméra, et l'œil dans son repère ; aucune tant que la trame ouvre les murs (`ouvert`). `region` : l'œil est dans la région pour laquelle la part vue de chaque maillage a été triée. */
const AU_PORCHE = { de: null as ZoneCat | null, s: 0, t: 0, z: 0, region: false }, COINS = new Array<number>(24);
function situerPorche(x: number, y: number, z: number): void {
  const q = AU_PORCHE; q.de = null; if (!ecranOn || murOuvert()) return;
  for (const a of zones) {
    const c = a.cat, p = c.porche; if (!p || !a.montree) continue;
    const s = profondeurDe(c, x, y), t = traversDe(c, x, y);
    if (devantPorche(p, s, t, z, true)) { q.de = c; q.s = s; q.t = t; q.z = z; q.region = devantPorche(p, s, t, z); }
  }
}
const MONDE = new THREE.Matrix4(), POINT = new THREE.Vector3(), PLAGE: [number, number] = [0, 0];
function cacheParPorche(b: THREE.Box3, m?: THREE.Matrix4): boolean {
  const { de, s, t, z } = AU_PORCHE;
  for (let k = 0; k < 8; k++) { POINT.set(k & 1 ? b.max.x : b.min.x, k & 4 ? b.max.y : b.min.y, k & 2 ? b.max.z : b.min.z); if (m) POINT.applyMatrix4(m); COINS[k * 3] = profondeurDe(de!, POINT.x, -POINT.z); COINS[k * 3 + 1] = traversDe(de!, POINT.x, -POINT.z); COINS[k * 3 + 2] = POINT.y; }
  return pasVu(de!.porche!, s, t, z, COINS);
}
/** Des copies (statues, lampadaires) : cachées si aucune n'est vue ; au-delà de COPIES, leur boîte commune décide seule. */
const COPIES = 64;
function copiesCachees(o: THREE.InstancedMesh): boolean {
  if (o.boundingBox && cacheParPorche(o.boundingBox)) return true;
  const b = o.geometry.boundingBox; if (!b || o.count > COPIES) return false;
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, MONDE); if (!cacheParPorche(b, MONDE)) return false; }
  return true;
}
/** T1283 : hauteur de caméra (m) au-dessus de laquelle ce qui est sous l'image ou au-dessus d'elle est aussi écarté : au sol, rien n'y gagne. */
const PLONGE = 12;
const mettreHaut = (o: THREE.Mesh, haut: Haut) => { o.userData.haut = haut; o.userData.etatHaut = etatHaut(); };
/** T1283 : ce qu'une pièce montre selon la hauteur de la caméra (hauteur.ts) ; faux : elle ne se dessine pas. */
function enHauteur(o: THREE.Mesh, p: THREE.Vector3): boolean {
  const h = o.userData.haut as Haut, e = o.userData.etatHaut as EtatHaut, peu = e.peu, vu = reglerHaut(h, e, o.matrix.elements, p.x, -p.z, p.y);
  if (h.leve || h.suit) o.matrixWorldNeedsUpdate = true;
  if (e.peu !== peu && !o.userData.vus && !o.userData.secteurs) o.geometry.setDrawRange(0, e.peu ? (h.fin ?? h.suite!)[0] : Infinity);
  return vu;
}
/** T1285 : la boîte d'une pièce à l'image, `leve` compris (la mise à l'échelle part du sol, y = 0). Une seule boîte de travail. */
const LEVEE = new THREE.Box3();
function boiteLevee(b: THREE.Box3, s: number): THREE.Box3 { if (s === 1) return b; LEVEE.copy(b); LEVEE.min.y *= s; LEVEE.max.y *= s; return LEVEE; }
let monumentVu: Monument | undefined;
/** Hors de l'image, ou derrière le monument où l'on grimpe. */
const pasALImage = (b: THREE.Box3): boolean => {
  const cam = hote!.camera, haut = cam.position.y > PLONGE;
  return derriere(cam, b) || horsChamp(cam, b) || haut && (horsChamp(cam, b, true) || !!monumentVu && derrierePlein(monumentVu, cam.position, b));
};
/** T271, T706 : ce qu'aucun bord de l'image ne montre (dans le dos de la caméra, ou à côté du champ) n'est pas dessiné. Juste avant le tracé,
 *  caméra posée : une image de retard laisserait un trou au bord en tournant vite. */
export function cadrerZones(): void {
  if (!hote || !zones.some(a => a.montree)) return;
  const cam = hote.camera; cam.updateMatrixWorld();
  let cache: Active | null = null; for (const a of zones) if (masquee(a.cat, cam.position.x, -cam.position.z)) cache = a;
  situerPorche(cam.position.x, -cam.position.z, cam.position.y);
  for (const a of zones) if (a.montree && a.relief) for (const k of a.relief.suivre(cam)) recouper(a, k);
  for (const a of zones) if (a.montree && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) for (let porche = AU_PORCHE.de?.porche?.lieux.includes(a.cat.nom), j = 0; j < a.mailles.length; j++) {
    if (!j) monumentVu = MONUMENTS.get(a.cat.nom);
    const o = a.mailles[j], vus = o.userData.vus as Vus | undefined, part = porche && AU_PORCHE.region ? vus : undefined;
    // la part vue, après la façade qui en couvre presque tout : sous un demi-rang, l'ordre de l'opaque ne change que le nombre de pixels peints deux fois
    if (vus) { PLAGE[0] = 0; PLAGE[1] = vus.tout; if (part) plageVue(AU_PORCHE.de!.porche!, AU_PORCHE.s, AU_PORCHE.t, AU_PORCHE.z, part.tranches, PLAGE); o.geometry.setDrawRange(PLAGE[0], PLAGE[1]); o.renderOrder = vus.ordre + (part && !(o.material as THREE.Material).transparent ? 0.5 : 0); }
    if (o.userData.tue || o.userData.mobile) continue;
    if (o.userData.haut && !enHauteur(o, cam.position)) { o.visible = false; continue; }
    // T709 : derrière les immeubles d'un coin, tout un lieu, ou la vue lointaine qui le remplace
    if (cache && (cache === a || cache.cat.remplace.includes(o.name))) { o.visible = false; continue; }
    const copies = o instanceof THREE.InstancedMesh, b = copies ? o.boundingBox : o.geometry.boundingBox; o.visible = o.userData.loin !== true && !(part ? !PLAGE[1] : porche && b && (copies ? copiesCachees(o) : cacheParPorche(b))) && (!!(o.userData.haut as Haut | undefined)?.suit || !b || b.isEmpty() || (o.castShadow ? !derriere(cam, b) : !pasALImage(boiteLevee(b, o.matrix.elements[5]))));
    const tour = o.visible && o.userData.secteurs as Tour | undefined;
    if (tour) { plageDuTour((o.userData.etatHaut as EtatHaut | undefined)?.peu ? tour.peu! : tour.tout, pasALImage, PLAGE); o.geometry.setDrawRange(PLAGE[0], PLAGE[1]); o.visible = PLAGE[1] > 0; }
  }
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
  // T582 : un carrefour charge plusieurs zones ; un seul chantier avance par image, celui de la porte la plus proche
  let bati: Active | null = null, pres = Infinity;
  for (let k = 0; k < zones.length; k++) { const a = zones[k]; if (a.cycle.etat !== 'chantier' || a.fini || !a.paquet) continue; const d = resteA(k); if (!bati || d < pres) { bati = a; pres = d; } }
  for (const a of zones) {
    const vue = a.montree;
    if (vue && a.annexes.length) reglerAnnexes(a);
    if (vue && a.copies && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) { a.copies.maj(joueurX, joueurY); if (a.anime && !figee) a.anime(heureCommune()); }
    // T271 : ce que la caméra a tout entier dans son dos n'est pas dessiné
    if (hote && vue && (a.cycle.etat === 'ouverte' || a.cycle.etat === 'dedans')) {
      if (a.cat.axe) desaxer(a);
      for (const o of a.mailles) if (!o.userData.tue && !o.userData.mobile && o.userData.portee) aPortee(o, o.userData.portee as number);
      // T283 : au fond de la zone, les pièces basses ou plates de la place (`voile`) ne sont plus dessinées
      if (a.cat.voile) { const r = reculDe(joueurX, joueurY); for (let k = 0; k < a.cat.voile.length; k++) voiler(a, k, voilee(r, a.voile[k], a.cat.voile[k].recul)); }
    }
    if (a !== bati) continue;
    a.chantier ??= chantier(a);
    const t0 = performance.now();
    try { do { if (a.chantier.next().done) { a.fini = true; if (a.mes) a.mes.chantier = performance.now() - a.tRecu; break; } } while (!envoi && performance.now() - t0 < tranche); }
    catch (err) { rater(a, String((err as Error)?.message ?? err)); a.cycle.etat = 'charge'; }
    if (a.mes) a.mes.tranche = Math.max(a.mes.tranche, performance.now() - t0);
  }
  // T1111 : après les copies de tous les lieux, qui disent combien de platanes proches sont dessinés
  if (reserve) servir(reserve, zones.flatMap(a => (a.montree && a.mobilier) || []), joueurX, joueurY);
  if (DEVANTURES.length) imagePres(envoi, tranche, !bati);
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
  // T582 : au carrefour, toutes ses rues montrées sont peuplées : en prendre une ne change personne en vue
  if (carrefour >= 0) {
    for (let k = 0; k < zones.length; k++) { const a = zones[k]; if (groupe(k) && a.montree && montree(a) && a.peuple) VIES.push(a.peuple); }
    if (VIES.length > 1) { vivante = ici >= 0 ? zones[ici] : null; return VIES; }
    VIES.length = 0;
  }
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
let jointesG: Garee[] = [];
const jointesGDe: Garee[][] = [];
/** Les mêmes en une liste (T381, T582 : plusieurs rues à la fois, liste refaite quand l'une change). */
export function gareesOuvertes(): Garee[] | undefined {
  const r = rangsGarees(); if (r.length < 2) return r[0];
  if (jointesGDe.length !== r.length || r.some((l, i) => jointesGDe[i] !== l)) { jointesGDe.length = 0; jointesGDe.push(...r); jointesG = r.flat(); }
  return jointesG;
}
/** État lisible de chaque zone (rapport iPhone, crochets de test). */
/** T1201 : les devantures de chaque zone, rangées une fois : `etatZones` ne relit pas toute la liste pour chaque zone. */
let rangees: Devanture[][] | null = null;
/** L'état d'un seul lieu, sans rien allouer (pour qui le demande en jeu). */
export const etatZone = (k: number) => zones[k]?.cycle.etat;
export const etatZones = () => zones.map((a, i) => ({ nom: a.cat.nom, etat: a.cycle.etat, echecs: a.cycle.echecs, raison: a.raison, mesures: a.mes, mailles: a.mailles.length, vue: a.montree, recu: a.recu, enMain: a.enMain, debut: a.t0, annexes: a.annexes.map(x => ({ cle: x.cle, etat: x.etat, vue: x.vue, coupee: x.coupee })),
  pres: (rangees ??= zones.map(z => DEVANTURES.filter(p => p.a === z)))[i].map(p => ({ cle: p.cat.cle, etat: p.etat, montree: p.montree, d: p.d, raison: p.raison, attente: p.attente, appels: p.mailles.length, textures: p.textures.length, octets: p.octets, metier: p.metier && { nom: p.metier.nom, pret: p.metier.pret, attente: p.metier.attente, gens: p.metier.gens.size, octets: p.metier.octets, plans: p.metier.plans.size, masque: p.metier.masque?.data.length ?? 0 } })) }));
let jointes: ZoneSim['aire'] = [], jointesDe: ZoneSim['aire'] | null = null, jointesCle = '';
/** T381 : à une porte ouverte entre deux zones, l'aire de la voisine (T582 : de chacune du carrefour) n'est pas un mur pour la caméra. */
function airesJointes(a: ZoneSim['aire']): ZoneSim['aire'] {
  if (voisine < 0 && carrefour < 0) return a;
  const cle = `${revAires()} ${voisine} ${carrefour}`;
  if (jointesDe !== a || jointesCle !== cle) {
    jointesDe = a; jointesCle = cle; jointes = [...a];
    zones.forEach((v, k) => { if ((k === voisine || groupe(k)) && v.inscrite && v.paquet!.sim.aire !== a) jointes.push(...v.paquet!.sim.aire); });
  }
  return jointes;
}
/** T281 : la zone montrée dont l'aire contient (x, y), au-delà de sa porte ; undefined sur la place. */
export function zoneIci(x: number, y: number): { cat: ZoneCat; aire: ZoneSim['aire'] } | undefined {
  for (let k = 0; k < zones.length; k++) {
    const a = zones[k], c = a.cat;
    if (CHAINE && ici >= 0 && k !== ici) continue;
    if (montree(a) && (x - c.x) * c.nx + (y - c.y) * c.ny > 0 && a.paquet!.sim.aire.some(b => dansBoite(b, x, y))) return { cat: c, aire: airesJointes(a.paquet!.sim.aire) };
  }
  return undefined;
}
