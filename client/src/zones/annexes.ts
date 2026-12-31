// T600 (docs/lieux/moteur.md, « Gate annexes ») : ce qu'un lieu dessine à un passage sort dans un petit paquet annexe (barrière, vue
// lointaine du voisin, ses feuilles), bâti avec lui. Ici, sans rendu : joindre une annexe au paquet du lieu, et retirer des maillages
// du lieu le bout fermé qu'elle remplace (`coupes` : des triangles rangés à la fin des indices, sans un appel de plus).
import type { MailleZone, PaquetZone } from './paquet';

/** Verse l'annexe `q` de clé `cle` dans le paquet `p` du lieu. Ses textures et ses matériaux sont les siens d'abord, ceux du lieu
 *  ensuite : un nom pris des deux côtés est préfixé par la clé. Rend le nouveau nom de chacune de ses textures. */
export function joindreAnnexe(p: PaquetZone, cle: string, q: PaquetZone): Map<string, string> {
  if (q.inst.length || q.mailles.some(m => m.modele)) throw new Error(`annexe ${cle} : ni modèle ni copie`);
  const textures = new Map<string, string>(), mats = new Map<string, string>();
  for (const t of q.tex) { const nom = p.tex.some(x => x.nom === t.nom) ? `${cle}/${t.nom}` : t.nom; textures.set(t.nom, nom); p.tex.push({ ...t, nom }); }
  for (const d of q.mats) {
    const nom = p.mats.some(x => x.nom === d.nom) ? `${cle}/${d.nom}` : d.nom; mats.set(d.nom, nom);
    p.mats.push({ ...d, nom, tex: Object.fromEntries(Object.entries(d.tex).map(([k, v]) => [k, textures.get(v) ?? v])) });
  }
  for (const m of q.mailles) p.mailles.push({ ...m, mat: mats.get(m.mat) ?? m.mat, annexe: cle });
  p.gpu += q.gpu;
  return textures;
}

/** Les indices d'un maillage coupé : la tête, toujours dessinée, et le bout de chaque annexe. */
export interface Decoupe<T extends Uint16Array | Uint32Array = Uint16Array | Uint32Array> { tete: T; bouts: [string, T][]; idx: T }
/** Où finit, dans les indices d'un maillage, ce qu'aucune annexe ne retire. */
export const finTete = (m: MailleZone) => m.idx.length - (m.coupes ?? []).reduce((n, c) => n + c[1] * 3, 0);
/** `traiter` : appliqué à chaque morceau à part (les écrans dressés d'une feuille de sol, `solPlat`), pour que les bouts restent les bons. */
export function decouper(m: MailleZone, traiter: <T extends Uint16Array | Uint32Array>(i: T) => T = i => i): Decoupe {
  let o = finTete(m);
  const tete = traiter(m.idx.slice(0, o));
  const bouts = (m.coupes ?? []).map(([cle, n]): [string, typeof tete] => { const b = traiter(m.idx.slice(o, o += n * 3)); return [cle, b]; });
  const idx = m.idx.slice(0, 0).constructor as unknown as new (n: number) => typeof tete, tout = new idx(tete.length + bouts.reduce((n, b) => n + b[1].length, 0));
  tout.set(tete); let k = tete.length; for (const [, b] of bouts) { tout.set(b, k); k += b.length; }
  return { tete, bouts, idx: tout };
}
/** Écrit dans `dest` (de la taille de `d.idx`) la tête puis les bouts gardés ; rend le nombre d'indices à dessiner. */
export function garder(d: Decoupe, dest: Uint16Array | Uint32Array, cachees: ReadonlySet<string>): number {
  dest.set(d.tete); let n = d.tete.length;
  for (const [cle, b] of d.bouts) if (!cachees.has(cle)) { dest.set(b, n); n += b.length; }
  return n;
}
/** T607 : la part d'un bout fermé qui sert elle-même de vue lointaine (rue de côté déjà dessinée par le lieu) porte la clé de
 *  l'annexe suivie de ce suffixe : elle reste dessinée à portée de la porte et ne part qu'avec le voisin montré.
 *  T854 : sans annexe, la clé est le nom du voisin suivi du même suffixe (`limite.rendre`). */
export const GARDE = '/voisin';
/** Les clés des bouts à ne pas dessiner : `coupee`, ce que l'annexe remplace d'ici ; `parti`, le voisin est montré ; `montres`, les noms des lieux montrés. */
export function boutsCaches(annexes: readonly { cle: string; coupee: boolean; parti: boolean }[], montres: readonly string[] = []): Set<string> {
  const r = new Set<string>(montres.map(n => n + GARDE));
  for (const x of annexes) { if (x.coupee) r.add(x.cle); if (x.parti) r.add(x.cle + GARDE); }
  return r;
}
