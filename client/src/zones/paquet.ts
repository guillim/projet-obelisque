// Paquet d'une zone (T180, docs/domaines/zones.md) : lecture seule, sans rendu. Écrit par tools/map/zones.py.
// Fichier texte : base64 de [taille décodée u32][flux zlib] ; décodé : « ZON1 », longueur du JSON (u32), JSON, tableaux binaires.
import { inflateRaw } from '../blob';
import { boiteAire, type ZoneCat, type ZoneSim } from '@shared/zones';
import type { SolidShape } from '@shared/world';

/** Un maillage cuit hors ligne : repère du rendu, couleurs en linéaire à trois composantes, une normale par sommet. */
export interface MailleZone { nom: string; mat: string; pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint16Array | Uint32Array; tri: number }
/** Emplacements de vie d'une zone (vides pour le pilote ; T181) : passants d'ambiance [x, y, cap], voitures garées
 *  [x, y, cap, modèle, couleur], mobilier fixe [genre, x, y, cap]. */
export interface VieZone { gens: number[][]; garees: number[][]; mobilier: (string | number)[][] }
export interface PaquetZone { nom: string; version: number; source: string; sim: ZoneSim; vie: VieZone; mailles: MailleZone[]; octets: number }

interface Doc {
  v: number; nom: string; version: number; source: string; vie: VieZone;
  sim: { aire: number[][]; solides: { x: number; y: number; hw: number; hh: number; tag: string; z: number }[]; trottoirs: [number, number][][] };
  mailles: { nom: string; mat: string; pos: [number, number]; nor: [number, number]; col: [number, number]; idx: [number, number]; u32: boolean; tri: number }[];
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
export function lirePaquet(brut: Uint8Array, cat: ZoneCat, octets = 0): PaquetZone {
  const vue = new DataView(brut.buffer, brut.byteOffset, brut.byteLength);
  if (brut.length < 8 || String.fromCharCode(brut[0], brut[1], brut[2], brut[3]) !== 'ZON1') throw new Error('paquet de zone : en-tête');
  const lj = vue.getUint32(4, true); if (8 + lj > brut.length) throw new Error('paquet de zone : JSON tronqué');
  const doc = JSON.parse(new TextDecoder().decode(brut.subarray(8, 8 + lj))) as Doc, base = brut.byteOffset + 8 + lj;
  if (doc.v !== 1 || doc.nom !== cat.nom || doc.version !== cat.version) throw new Error('paquet de zone : nom ou version');
  const f32 = ([o, n]: [number, number]) => { if (base % 4 || o % 4 || 8 + lj + o + n * 4 > brut.length) throw new Error('paquet de zone : tableau'); return new Float32Array(brut.buffer, base + o, n); };
  const mailles = doc.mailles.map((m): MailleZone => {
    const [o, n] = m.idx, pas = m.u32 ? 4 : 2; if (8 + lj + o + n * pas > brut.length) throw new Error('paquet de zone : indices');
    const idx = m.u32 ? new Uint32Array(brut.buffer, base + o, n) : new Uint16Array(brut.buffer, base + o, n);
    return { nom: m.nom, mat: m.mat, pos: f32(m.pos), nor: f32(m.nor), col: f32(m.col), idx, tri: m.tri };
  });
  const sim: ZoneSim = { nom: doc.nom, aire: doc.sim.aire.map(boiteAire), trottoirs: doc.sim.trottoirs,
    solides: doc.sim.solides.map((s): SolidShape => ({ kind: 'box', x: s.x, y: s.y, hw: s.hw, hh: s.hh, tag: s.tag, z: s.z })) };
  return { nom: doc.nom, version: doc.version, source: doc.source, sim, vie: doc.vie, mailles, octets };
}
