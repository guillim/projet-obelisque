// Paquet d'une zone (T190, docs/domaines/zones.md) : lecture seule, sans rendu. Écrit par tools/map/zones.py.
// Fichier texte : base64 de [taille décodée u32][flux zlib] ; décodé : « ZON1 », longueur du JSON (u32), JSON, tableaux binaires.
// Contenu en version 2 (T191) : attributs de sommet libres, textures, matériaux dérivés de ceux de la place.
import type { Trouvee } from './travees';
import { inflateRaw } from '../blob';
import { rendre } from './rendus';
import { affinerSol, redresserMaisons } from '../decor/pente';
import { boiteAire, type ZoneCat, type ZoneSim } from '@shared/zones';
import { grilleFautive, type ReliefGrille } from '@shared/relief';
import { CABINE_R, TOUTES_CABINES } from '@shared/passage';
import { STATIC_Z, type SolidShape } from '@shared/world';
import type { Haut } from './hauteur';

/** Un maillage cuit hors ligne, dans le repère du rendu. Ses attributs (nom → tableau et nombre de composantes) sont ceux de la
 *  géométrie de la place qui porte le même matériau : sans cela le programme ne serait plus le sien. `ombre` : reçoit l'ombre
 *  dynamique ; `ordre` : ordre de rendu. */
export interface MailleZone { /** T192 : modèle d'instances, en coordonnées locales, jamais dessiné seul. */ modele: boolean; nom: string; mat: string; att: Record<string, { a: Float32Array; t: number }>; idx: Uint16Array | Uint32Array; tri: number; ombre: boolean; ordre: number; /** T1283 : selon la hauteur de la caméra. */ haut?: Haut; /** T283 : portée (m, du joueur à sa boîte) au-delà de laquelle il n'est plus dessiné. */ portee?: number; /** T600 : les derniers triangles des indices, [clé d'annexe, nombre] : le bout fermé qu'elle remplace (annexes.ts). */ coupes?: [string, number][]; /** T600 : clé de l'annexe d'où vient ce maillage. */ annexe?: string }
/** Une texture du paquet : octets bruts (`c` canaux de 8 bits, ligne 0 en bas) ou image encodée (`c` = 0, `type` MIME, ligne 0 = v 0). */
export interface TexZone { nom: string; l: number; h: number; c: number; data: Uint8Array; rep: boolean; aniso: number; srgb: boolean; type: string }
/** Un matériau de la zone : celui de la place nommé `base`, avec d'autres textures (propriété du matériau ou uniforme posé par son
 *  crochet) et, au besoin, une autre couleur. Même programme que `base` : rien n'est lié. */
export interface MatZone { nom: string; base: string; tex: Record<string, string>; coul?: [number, number, number]; /** T302 (B650) : nombres donnés à des uniformes du crochet de la base (même programme). */ uni?: Record<string, number | number[]>; /** T505 : ne s'ouvre jamais entre la caméra et le joueur. */ plein?: number; /** T271 : opacité d'un matériau déjà transparent (l'eau, sous laquelle est son reflet). */ opac?: number; /** T737 : une seule face, vers la rue : la vitre d'une devanture proche se dessine en un appel au lieu de deux, avec le programme de la première passe (déjà lié). */ recto?: number }
/** Emplacements de vie d'une zone (vides pour le pilote ; T191) : passants d'ambiance [x, y, cap], voitures garées
 *  [x, y, cap, modèle, couleur], mobilier fixe [genre, x, y, cap]. */
export interface VieZone { gens: number[][]; garees: number[][]; mobilier: (string | number)[][]; /** T261 : pelouses et massifs, où les promeneurs ne marchent pas */ pelouses?: number[][][] }
/** T192 — copies instanciées : `modele` nomme un modèle de la place (`MODELES_PLACE`, inst.ts) ou un maillage `modele` du paquet ;
 *  `poses` : cinq nombres par copie (x, y, z dans le repère du rendu, rotation autour de la verticale en radians, échelle). */
/** `large` : largeur des copies d'arbres rapportée à leur échelle (1 : l'arbre de la place ; moins : un arbre d'alignement, plus élancé). */
/** T282 : teintes d'un lot de copies d'arbres (multiplient la couleur d'instance) : `voute` le dessous du houppier, `bois` le tronc et les branches. */
export interface TeinteArbre { voute?: [number, number, number]; bois?: [number, number, number] }
export interface InstZone { nom: string; modele: string; mat?: string; ombre: boolean; haut?: Haut; large?: number; /** T825 : inclinaison la plus forte d'un arbre du lot (m par m de haut) */ penche?: number; teinte?: TeinteArbre; poses: Float32Array; /** T271 : modèles pris au-delà de telles distances (m) du joueur, du plus proche au plus lointain. T283 : un dernier niveau sans nom est la portée des copies. */ niveaux: [string, number][];
  /** T283 : clarté tirée par copie entre ces deux bornes (multiplie la couleur du modèle), avec un peu de chaud ou de froid. */ tons?: [number, number] }
export const POSE = 5;
export const MODELES_PLACE = ['arbre', 'arbre-loin'];
/** T271 : texture rangée canal par canal (elle se comprime d'un quart de mieux), remise dans l'ordre de la carte graphique. */
export function entrelacer(p: Uint8Array, c: number): Uint8Array {
  const n = p.length / c, r = new Uint8Array(p.length);
  for (let k = 0; k < c; k++) for (let i = 0, j = k, o = k * n; i < n; i++, j += c) r[j] = p[o + i];
  return r;
}
/** T741 : une pièce du métier posée dans une devanture : son nom, le long de la façade depuis la gauche, vers la rue, hauteur (m), angle vers la gauche (degrés) ; T995 : -1, ses normales tournent le dos à la rue (trottoir au soleil, B1087 : sa lumière est déjà cuite). */
export type PosePiece = [string, number, number, number, number, number?];
export interface PaquetZone { /** T1170 : barrières, bornes à lisse et lanternes lues dans ses triangles par `relever` (travees.ts), avant tout montage. */ rangs?: Trouvee[]; /** T741 : devanture proche dont le dedans est au métier. */ metier?: { nom: string; version: number }; pieces?: PosePiece[]; inst: InstZone[]; nom: string; version: number; source: string; sim: ZoneSim; vie: VieZone; tex: TexZone[]; mats: MatZone[]; mailles: MailleZone[]; octets: number;
  /** Mémoire graphique des textures, mipmaps compris (octets, calculée). */ gpu: number }

interface Doc {
  metier?: { nom: string; version: number }; pieces?: PosePiece[];
  v: number; nom: string; version: number; source: string; vie: VieZone;
  sim: { aire: number[][]; solides: { x: number; y: number; hw: number; hh: number; tag: string; z: number; ca?: number; sa?: number; rv?: number }[]; trottoirs: [number, number][][]; relief?: ReliefGrille };
  tex: { nom: string; l: number; h: number; c: number; o: [number, number]; rep: number; plans?: number; aniso: number; srgb: number; type: string }[]; mats: MatZone[];
  inst?: { nom: string; modele: string; mat?: string; ombre?: number; haut?: Haut; large?: number; penche?: number; teinte?: TeinteArbre; tons?: [number, number]; niveaux?: [string, number][]; poses: [number, number] }[];
  mailles: { modele?: boolean; plans?: number; haut?: Haut; portee?: number; coupes?: [string, number][]; nom: string; mat: string; att: Record<string, [number, number, number]>; idx: [number, number]; u32: boolean; tri: number; ombre: number; ordre: number }[];
}

export function deBase64(t: string): Uint8Array {
  const b = atob(t.trim()), o = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
  return o;
}
/** Décompresse le fichier : hors du fil principal quand le navigateur le permet, sinon par le décodeur de la page. */
export async function decompresser(fichier: Uint8Array): Promise<Uint8Array> {
  if (fichier.length < 8) throw new Error('paquet de zone trop court');
  const taille = new DataView(fichier.buffer, fichier.byteOffset, 4).getUint32(0, true);
  if (taille > 64 * 1024 * 1024) throw new Error('paquet de zone : taille annoncée invraisemblable');
  if (typeof DecompressionStream === 'function') {
    const flux = new Blob([fichier.subarray(4) as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    const brut = new Uint8Array(await new Response(flux).arrayBuffer());
    if (brut.length !== taille) throw new Error('paquet de zone : taille inattendue');
    return brut;
  }
  // flux zlib : deux octets d'en-tête, quatre de contrôle à la fin
  return inflateRaw(fichier.subarray(6, fichier.length - 4), taille);
}
/** Lit le contenu décodé. Tout écart au format lève une erreur : la zone reste fermée. */
export function lirePaquet(brut: Uint8Array, cat: Pick<ZoneCat, 'nom' | 'version' | 'pietons' | 'coiffes' | 'murs' | 'solidesVoisins' | 'rendus'>, octets = 0): PaquetZone {
  const vue = new DataView(brut.buffer, brut.byteOffset, brut.byteLength);
  if (brut.length < 8 || String.fromCharCode(brut[0], brut[1], brut[2], brut[3]) !== 'ZON1') throw new Error('paquet de zone : en-tête');
  const lj = vue.getUint32(4, true); if (8 + lj > brut.length) throw new Error('paquet de zone : JSON tronqué');
  const doc = JSON.parse(new TextDecoder().decode(brut.subarray(8, 8 + lj))) as Doc, base = brut.byteOffset + 8 + lj;
  if (doc.v !== 2 || doc.nom !== cat.nom || doc.version !== cat.version) throw new Error('paquet de zone : nom ou version');
  // T271 : un tableau rangé octet de poids par octet de poids (exposants ensemble, zéros ensemble) se comprime bien mieux
  const remettre = (t: ArrayBufferView, c: number) => entrelacer(new Uint8Array(t.buffer, t.byteOffset, t.byteLength), c).buffer as ArrayBuffer;
  const f32 = ([o, n]: [number, number]) => { if (base % 4 || o % 4 || 8 + lj + o + n * 4 > brut.length) throw new Error('paquet de zone : tableau'); return new Float32Array(brut.buffer, base + o, n); };
  const mailles = doc.mailles.map((m): MailleZone => {
    const [o, n] = m.idx, pas = m.u32 ? 4 : 2; if (8 + lj + o + n * pas > brut.length) throw new Error('paquet de zone : indices');
    const brutIdx = m.u32 ? new Uint32Array(brut.buffer, base + o, n) : new Uint16Array(brut.buffer, base + o, n);
    const idx = !m.plans ? brutIdx : m.u32 ? new Uint32Array(remettre(brutIdx, 4)) : new Uint16Array(remettre(brutIdx, 2));
    const att: MailleZone['att'] = {}; for (const k in m.att) { const a = f32([m.att[k][0], m.att[k][1]]); att[k] = { a: m.plans ? new Float32Array(remettre(a, 4 * m.att[k][2])) : a, t: m.att[k][2] }; }
    if (m.coupes && !(m.coupes.every(c => c[1] > 0) && m.coupes.reduce((n, c) => n + c[1] * 3, 0) <= idx.length)) throw new Error('paquet de zone : coupes');
    const lue: MailleZone = { modele: !!m.modele, nom: m.nom, mat: m.mat, att, idx, tri: m.tri, ombre: !!m.ombre, ordre: m.ordre, haut: m.haut, portee: m.portee, ...m.coupes && { coupes: m.coupes } };
    const meuble = m.nom.includes('mobilier');
    if (!m.modele) { affinerSol(lue, meuble ? 12 : 0); redresserMaisons(lue.att.position.a, lue.idx, meuble ? 1.6 : 0); }   // T1396 : la pente de Clichy, avant tout montage
    return rendre(lue, cat.rendus);
  });
  const inst = (doc.inst ?? []).map((d): InstZone => {
    if (d.poses[1] % POSE || !(MODELES_PLACE.includes(d.modele) || [d.modele, ...(d.niveaux ?? []).map(v => v[0])].every((n, k, l) => (n === '' && k > 0 && k === l.length - 1) || mailles.some(m => m.modele && m.nom === n)))) throw new Error(`paquet de zone : instances ${d.nom}`);
    return { nom: d.nom, modele: d.modele, mat: d.mat, ombre: !!d.ombre, haut: d.haut, large: d.large, penche: d.penche, teinte: d.teinte, poses: f32(d.poses), niveaux: d.niveaux ?? [], tons: d.tons };
  });
  let gpu = 0;
  const tex = doc.tex.map((t): TexZone => {
    const [o, n] = t.o; if (8 + lj + o + n > brut.length || (t.c && n !== t.l * t.h * t.c)) throw new Error('paquet de zone : texture');
    gpu += t.l * t.h * (t.c || 4) * 4 / 3;
    return { nom: t.nom, l: t.l, h: t.h, c: t.c, data: t.plans ? entrelacer(new Uint8Array(brut.buffer, base + o, n), t.c) : new Uint8Array(brut.buffer, base + o, n), rep: !!t.rep, aniso: t.aniso, srgb: !!t.srgb, type: t.type };
  });
  const sim: ZoneSim = { nom: doc.nom, aire: doc.sim.aire.map(boiteAire), trottoirs: doc.sim.trottoirs,
    // `rv` : une borne ronde, plus large pour les véhicules que pour un corps à pied (T280, B1247)
    solides: doc.sim.solides.map((s): SolidShape => s.rv ? { kind: 'circle', x: s.x, y: s.y, r: s.hw, rv: s.rv, tag: s.tag, z: s.z } : ({ kind: 'box', x: s.x, y: s.y, hw: s.hw, hh: s.hh, tag: s.tag, z: s.z, ...s.ca !== undefined && { ca: s.ca, sa: s.sa } })) };
  sim.pietons = cat.pietons;
  // T1240 : refusée ici, une grille abîmée est un chargement manqué ; levée à l'ouverture, elle casserait l'image en cours
  if (doc.sim.relief) { const f = grilleFautive(doc.sim.relief); if (f) throw new Error(`paquet de zone : ${f}`); sim.relief = doc.sim.relief; }
  sim.dessus = (cat.coiffes ?? []).flatMap(c => doc.sim.solides.filter(s => s.tag === c.sur).map((s): SolidShape => ({ kind: 'box', x: s.x, y: s.y, hw: c.demi, hh: c.demi, tag: 'zone-dessus', z: c.z, z0: c.z - 0.45 })));
  for (const m of cat.murs ?? []) sim.solides.push({ kind: 'box', ...m, tag: 'zone-mur', z: 20 });
  for (const { plein, ...v } of cat.solidesVoisins ?? []) if (plein) sim.solides.push({ kind: 'box', ...v, tag: 'zone-voisin' });
  // une cabine dessinée par la page (decor/cabines.ts) est dans ce lieu (Grand Prix, pigeon) : solide tant qu'il est ouvert
  for (const c of TOUTES_CABINES) if (c.hote?.lieu === cat.nom) sim.solides.push({ kind: 'circle', x: c.x, y: c.y, r: CABINE_R, tag: 'cabine', z: STATIC_Z.cabine });
  return { ...doc.metier && { metier: doc.metier, pieces: doc.pieces ?? [] }, inst, nom: doc.nom, version: doc.version, source: doc.source, sim, vie: doc.vie, tex, mats: doc.mats, mailles, octets, gpu };
}

/** T425 : les faces d'une feuille de sol sans ses écrans dressés (les « fonds » de T284, 6,5 m derrière les façades). Ils bouchaient le vide
 *  derrière un mur tramé ; un immeuble s'ouvre maintenant d'un bloc (decor/devant.ts), et ils restaient debout, mouchetés. */
export function solPlat<T extends Uint16Array | Uint32Array>(pos: ArrayLike<number>, idx: T): T {
  let n = 0; const r = idx.slice() as T;
  for (let k = 0; k < idx.length; k += 3) { const a = pos[idx[k] * 3 + 1], b = pos[idx[k + 1] * 3 + 1], c = pos[idx[k + 2] * 3 + 1]; if (Math.max(a, b, c) - Math.min(a, b, c) < 1) for (let q = 0; q < 3; q++) r[n++] = idx[k + q]; }
  return r.slice(0, n) as T;
}
