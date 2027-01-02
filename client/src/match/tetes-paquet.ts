// T1451 : les fichiers des têtes détaillées (client/public/match/tete-*.txt), demandés après l'entrée au stade. Même enveloppe que les autres paquets (taille,
// zlib, base64), mais lus au fil de l'eau : quelques millisecondes de base64 par image, la décompression hors du fil principal.
import type { Ktx2 } from '../hd';
import { lireKtx2 } from '../hd';
import { VERSION } from './tetes-table';
import type { Nombres } from './tetes-corps';

const TYPES = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };
/** Une famille de poils à faire pousser (tetes-pousse.ts) : poils par cm², rayon et longueur (bornes), désordre, décollement, frisure (cm, tours par cm), mèches (poils par
 *  chef, attirance) ; seuls poussent les guides de `min` à `max` cm, coupés à `court`. */
export interface Pousse { par: number; epais: number[]; lg: number[]; jit: number; lift: number; frise: number[]; meche: number[]; min?: number; max?: number; court?: number }
/** Une famille : `pas`, segments ; `large`, élargissement des brins restants ; `n` : nombre, quand ils sont livrés un à un. */
export type Brins = { pas: number; large: number; n?: number } & Partial<Pousse>;
export interface Poils { teinte: number[]; pointe: number[]; brille: number; epais: number; racine: number; gros?: number; ras?: number }
/** Ce que porte un joueur : sa forme, trois cartes que d'autres partagent, ses réglages. */
export interface Joueur { forme: string; teinte: string; relief: string; iris: string; gain: number[]; /** ton moyen de la peau, linéaire */ ton: number[]; peau: { diffus: number; huile: number; force: number }; oeil: { pupille: number; intensite: number }; poils: Record<string, Poils> }
/** En-tête d'un fichier. Tableau : octet, longueur, type, nombres par élément, pas de chacun de ces nombres. Carte : octet, longueur d'un KTX2. */
export interface Doc {
  tableaux: Record<string, [octet: number, n: number, type: keyof typeof TYPES, pas: number, echelle: number | number[]]>; cartes: Record<string, [octet: number, n: number]>;
  visage?: number; /** part du visage dans `indL`, le dessin allégé */ visageL?: number; globes?: number[][]; brins?: Record<string, Brins>; joueurs?: Record<string, Joueur>;
}
/** Plusieurs fichiers vus comme un seul. */
export class Paquet {
  readonly doc: Doc = { tableaux: {}, cartes: {} }; private readonly ou = new Map<string, Uint8Array>();
  constructor(fichiers: readonly { doc: Doc; corps: Uint8Array }[]) {
    for (const { doc, corps } of fichiers) {
      for (const n of [...Object.keys(doc.tableaux), ...Object.keys(doc.cartes)]) this.ou.set(n, corps);
      const d = this.doc, tableaux = { ...d.tableaux, ...doc.tableaux }, cartes = { ...d.cartes, ...doc.cartes }; Object.assign(d, doc, { tableaux, cartes });
    }
  }
  private zone(nom: string, o: number, octets: number): ArrayBuffer { const b = this.ou.get(nom)!; if (o + octets > b.length) throw new Error(`tête : ${nom} tronqué`); return b.slice(o, o + octets).buffer as ArrayBuffer; }
  a(nom: string): boolean { return nom in this.doc.tableaux; }
  /** Tel qu'écrit, dans son type. */
  brut(nom: string): Nombres { const d = this.doc.tableaux[nom]; if (!d) throw new Error(`tête : ${nom} absent`); const T = TYPES[d[2]]; return new T(this.zone(nom, d[0], d[1] * T.BYTES_PER_ELEMENT)); }
  /** Mis à l'échelle. */
  lire(nom: string): Float32Array { const b = this.brut(nom), d = this.doc.tableaux[nom], r = new Float32Array(b.length), e = d[4]; if (typeof e === 'number') for (let i = 0; i < r.length; i++) r[i] = b[i] * e; else for (let i = 0; i < r.length; i++) r[i] = b[i] * e[i % d[3]]; return r; }
  carte(nom: string): Ktx2 { const d = this.doc.cartes[nom]; if (!d) throw new Error(`tête : carte ${nom} absente`); return lireKtx2(this.zone(nom, d[0], d[1])); }
}
/** Le contenu : « TET1 », longueur du JSON, JSON, puis tableaux et cartes, sur quatre octets. */
export function ouvrir(b: Uint8Array): { doc: Doc; corps: Uint8Array } {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'TET1' || 8 + n > b.length) throw new Error('tête : paquet illisible');
  return { doc: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as Doc, corps: b.subarray(8 + n) };
}

/** Millisecondes de décodage par image, morceau de texte décodé d'un coup, taille au-dessus de laquelle un fichier est refusé. */
const MS = 3, MORCEAU = 48 * 1024, MAX = 12 * 1024 * 1024;
const souffler = (): Promise<void> => new Promise(r => { const fin = () => { clearTimeout(filet); r(); }, filet = setTimeout(fin, 100); requestAnimationFrame(fin); });
const B64 = new Uint8Array(256).fill(255); for (let i = 0; i < 64; i++) B64['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.charCodeAt(i)] = i;

/** Décode un fichier en flux. */
export async function decoder(texte: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const l = texte.getReader(); let bloc = new Uint8Array(0), o = 0, acc = 0, nb = 0, total = 0, t0 = performance.now(), sortie: Uint8Array | null = null, entete = new Uint8Array(0);
  const clair = new ReadableStream<Uint8Array>({
    async pull(c) {
      for (;;) {
        if (performance.now() - t0 > MS) { await souffler(); t0 = performance.now(); }
        if (o >= bloc.length) { const r = await l.read(); if (r.done) { if (!sortie) throw new Error('tête : fichier trop court'); c.close(); return; } bloc = r.value as Uint8Array<ArrayBuffer>; o = 0; total += bloc.length; if (total > MAX) throw new Error('tête : fichier au-dessus du budget'); }
        const fin = Math.min(bloc.length, o + MORCEAU), d = new Uint8Array(Math.ceil((fin - o) * 3 / 4) + 3); let n = 0;
        for (; o < fin; o++) { const v = B64[bloc[o]]; if (v > 63) continue; acc = acc << 6 | v; nb += 6; if (nb >= 8) { nb -= 8; d[n++] = acc >> nb & 255; acc &= 63; } }
        let p = d.subarray(0, n);
        // les quatre premiers octets : la taille une fois décompressé
        if (!sortie) { const e = new Uint8Array(entete.length + n); e.set(entete); e.set(p, entete.length); entete = e; if (e.length < 4) continue; const t = new DataView(e.buffer).getUint32(0, true); if (t > 64 * 1024 * 1024) throw new Error('tête : taille annoncée invraisemblable'); sortie = new Uint8Array(t); p = e.subarray(4); }
        if (p.length) { c.enqueue(p); return; }
      }
    },
    cancel: e => l.cancel(e),
  });
  const s = (clair as ReadableStream<BufferSource>).pipeThrough(new DecompressionStream('deflate')).getReader(); let k = 0;
  for (;;) { const { done, value } = await s.read(); if (done) break; if (k + value.length > sortie!.length) throw new Error('tête : taille inattendue'); sortie!.set(value, k); k += value.length; }
  if (k !== sortie!.length) throw new Error('tête : taille inattendue'); return sortie!;
}

const CACHE = 'obelisque-tete-';
/** Demande un fichier. `recu` : octets venus du réseau (0 : déjà sur le téléphone). */
export async function charger(nom: string, signal: AbortSignal): Promise<{ doc: Doc; corps: Uint8Array; recu: number }> {
  const q = new URLSearchParams(location.search).get('zonebase'), url = new URL(`../match/tete-${nom}-${VERSION}.txt`, new URL(q ?? 'zones/', document.baseURI)).href; let c: Cache | null = null;
  try { for (const k of await caches.keys()) if (k !== CACHE + VERSION && k.startsWith(CACHE)) await caches.delete(k); c = await caches.open(CACHE + VERSION); } catch { /* pas de cache ici (cadre isolé) */ }
  const r = await c?.match(url); signal.throwIfAborted();
  if (r?.body) try { return { ...ouvrir(await decoder(r.body)), recu: 0 }; } catch { await c!.delete(url); }
  const f = await fetch(url, { signal, credentials: 'same-origin' }); if (!f.ok || !f.body) throw new Error(`tête absente (${f.status})`);
  // rangé à côté, par le navigateur : une écriture refusée ne retient rien
  const double = c ? f.clone() : null, b = await decoder(f.body); if (double) void c!.put(url, double).catch(() => { /* quota */ });
  return { ...ouvrir(b), recu: Number(f.headers.get('content-length')) || b.length };
}
/** Une page ouverte en fichier n'a pas de paquets ; sans décompression du navigateur, pas de tête détaillée. */
export const possible = (): boolean => typeof DecompressionStream === 'function' && (location.protocol !== 'file:' || new URLSearchParams(location.search).has('zonebase'));
