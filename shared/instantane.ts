// Forme compacte de l'instantané (T162), la seule chose que le serveur envoie sans cesse : trame binaire, valeurs en entiers, et seul
// l'écart avec la trame précédente. Le relais de Render retire la compression WebSocket : la taille doit venir du message lui-même.
// La page l'annonce par `c: 1` dans `hello` ; sans lui le serveur envoie le JSON `{t:'s'}`, qui porte les mêmes valeurs.
//
// Trame : [1][entière ?] puis
//   joueurs : n, et pour chacun  id, ligne
//   voitures : total, m changées, et pour chacune  rang, ligne
//   a puis g : longueur, un bit par valeur changée, les écarts
// ligne : longueur, masque des champs changés, les écarts. Entiers à longueur variable (7 bits par octet), écarts signés en zigzag.
// Une trame entière part de zéro ; les autres supposent la précédente reçue (WebSocket : dans l'ordre, sans perte).
//
// Trame 2 (T180, page qui dit `r: 1`) : [2][entière ?], puis seulement les joueurs envoyés à ce tour : n, et pour chacun
// id * 4 + rang de sa période (PERIODES), ligne ; puis les joueurs partis : n, id... ; puis voitures, a et g comme ci-dessus.
// Une ligne part de la dernière reçue pour ce joueur ; un joueur absent de la trame n'a pas bougé de la liste.
//
// Gestes des autres (T211, page qui dit `g: 1`) : ajoutés après une trame 2, seulement quand il y en a : n, et pour chacun
// un octet (type + 8 × nombre de champs écrits), puis les champs de `GESTES` en zigzag ; les zéros de la fin ne sont pas écrits.
// La page les rejoue comme les messages JSON qu'ils remplacent.
import { PERIODES } from './diffusion';

export interface Instantane { p: number[][]; c: number[][]; a: number[]; g: number[] }
/** Ce que rend le lecteur d'une trame 2 : `p` les seuls joueurs envoyés, `periodes` la leur (même ordre), `partis` ceux à retirer,
 *  `gestes` ceux des autres depuis la trame précédente. */
export interface Lu extends Instantane { periodes?: number[]; partis?: number[]; entiere?: boolean; gestes?: Geste[] }
/** L'instantané en entiers, les joueurs par identifiant. */
export interface Entiers { p: Map<number, number[]>; c: number[][]; a: number[]; g: number[] }

// Une unité de chaque champ : joueurs [id,m,x,y,h,car,steer,tl,z,fy,bh,vx,vy,cz,cp], voitures [x,y,h,owner,src], abscisses, teintes
const P = [1, 1, 100, 100, 100, 1, 100, 100, 100, 100, 1, 100, 100, 100, 100], C = [100, 100, 100, 1, 1], A = 10;
// bornes du lecteur : une trame hostile ne fait ni boucler longtemps ni allouer gros
export const TRAME_MAX = 4096;
const LISTE_MAX = 64, VALEUR_MAX = 1e9;

// Les relais de gestes qui voyagent ainsi : le type, puis ses champs, leur unité et le décalage qui met leur valeur courante à
// zéro. Le rang dans la liste (8 au plus) et l'ordre des champs sont sur le fil : en ajouter à la fin seulement. Un champ absent
// du message vaut 0 sur le fil (dx et dy d'un coup ne servent qu'à sa cible, servie en JSON).
const GESTES: [string, [string, number, number?][]][] = [
  ['punch', [['from', 1], ['c', 1], ['k', 1], ['to', 1, 1]]],
  ['kick', [['from', 1], ['c', 1], ['k', 1], ['to', 1, 1]]],
  ['emote', [['from', 1], ['e', 1]]],
  ['npc', [['from', 1], ['i', 1], ['k', 1], ['c', 1], ['r', 1], ['x', 100], ['y', 100], ['h', 100]]],
  ['grimpe', [['from', 1], ['mv', 1], ['d', 1000], ['h', 1000], ['z', 1000], ['x', 100], ['y', 100], ['dx', 1000], ['dy', 1000]]],
];
export type Geste = { t: string } & Record<string, number | string>;
/** Au plus tant de gestes dans une trame (au-delà, le serveur les envoie en JSON) : la trame reste loin de TRAME_MAX. */
export const GESTES_MAX = 64;
/** Le geste `o` écrit pour la fin d'une trame ; null s'il ne voyage qu'en JSON. */
export function geste(o: Record<string, unknown>): number[] | null {
  const type = GESTES.findIndex(g => g[0] === o.t);
  if (type < 0) return null;
  const v = GESTES[type][1].map(([nom, unite, decalage = 0]) => (nom in o ? Math.round(Number(o[nom]) * unite) + decalage : 0));
  while (v.length && !v[v.length - 1]) v.pop();
  const c: Sortie = [type + 8 * v.length];
  for (const x of v) ecart(c, x);
  return c;
}
/** La trame `t` suivie des gestes écrits par `geste`. */
export function avecGestes(t: Uint8Array, gestes: readonly number[][]): Uint8Array {
  const tete = u2(gestes.length);
  const r = new Uint8Array(gestes.reduce((n, g) => n + g.length, t.length + tete.length));
  r.set(t); r.set(tete, t.length);
  let i = t.length + tete.length;
  for (const g of gestes) { r.set(g, i); i += g.length; }
  return r;
}

export function entiers(s: Instantane): Entiers {
  return {
    p: new Map(s.p.map(l => [l[0], l.map((v, i) => Math.round(v * P[i]))])),
    c: s.c.map(l => l.map((v, i) => Math.round(v * C[i]))),
    a: s.a.map(v => Math.round(v * A)), g: s.g.slice(),
  };
}

export type Sortie = number[];
/** Les deux écritures de base, reprises par la trame de l'Assaut (assaut/trame.ts). */
export function u(o: Sortie, v: number): void { while (v >= 128) { o.push(v % 128 + 128); v = Math.floor(v / 128); } o.push(v); }
const u2 = (v: number) => { const o: Sortie = []; u(o, v); return o; };
export const ecart = (o: Sortie, d: number) => u(o, d < 0 ? -2 * d - 1 : 2 * d);
function masque(ref: number[] | undefined, l: number[]): number { let m = 0; for (let i = 0; i < l.length; i++) if (l[i] !== (ref?.[i] ?? 0)) m |= 1 << i; return m; }
/** La ligne qui mène de `ref` (rien : de zéro) à `l`. */
export function ligne(ref: number[] | undefined, l: number[], o: Sortie = []): number[] {
  const m = masque(ref, l);
  u(o, l.length); u(o, m);
  for (let i = 0; i < l.length; i++) if (m & 1 << i) ecart(o, l[i] - (ref?.[i] ?? 0));
  return o;
}
/** Voitures, abscisses et teintes : la même fin pour toutes les pages qui ont reçu le tour précédent. */
export function queue(avant: Entiers | null, apres: Entiers, o: Sortie = []): number[] {
  const changees = apres.c.map((_, i) => i).filter(i => !avant?.c[i] || apres.c[i].length !== avant.c[i].length || masque(avant.c[i], apres.c[i]));
  u(o, apres.c.length); u(o, changees.length);
  for (const i of changees) { u(o, i); ligne(avant?.c[i], apres.c[i], o); }
  for (const k of ['a', 'g'] as const) {
    const l = apres[k], ref = avant?.[k];
    u(o, l.length);
    for (let i = 0; i < l.length; i += 7) { let m = 0; for (let j = i; j < Math.min(l.length, i + 7); j++) if (l[j] !== (ref?.[j] ?? 0)) m |= 1 << (j - i); o.push(m); }
    for (let i = 0; i < l.length; i++) if (l[i] !== (ref?.[i] ?? 0)) ecart(o, l[i] - (ref?.[i] ?? 0));
  }
  return o;
}

/** La trame qui mène de `avant` à `apres` ; sans `avant`, une trame entière. */
export function ecrit(avant: Entiers | null, apres: Entiers): Uint8Array {
  const o: number[] = [1, avant ? 0 : 1];
  u(o, apres.p.size);
  for (const [id, l] of apres.p) { u(o, id); ligne(avant?.p.get(id), l, o); }
  return Uint8Array.from(queue(avant, apres, o));
}

/** La trame 2 d'une page : `n` joueurs (`cles` : id * 4 + rang de la période ; `lignes` : déjà écrites par `ligne`), les partis,
 *  la fin commune (`queue`). Les tableaux sont réutilisés d'une page à l'autre : seule la trame est allouée. */
export function ecritChoisis(entiere: boolean, n: number, cles: readonly number[], lignes: readonly Uint8Array[], partis: readonly number[], fin: Uint8Array): Uint8Array {
  const tete: number[] = [2, entiere ? 1 : 0], avantFin: number[] = [];
  u(tete, n);
  u(avantFin, partis.length);
  for (const id of partis) u(avantFin, id);
  let taille = tete.length + avantFin.length + fin.length;
  for (let k = 0; k < n; k++) { let v = cles[k]; do { taille++; v = Math.floor(v / 128); } while (v > 0); taille += lignes[k].length; }
  const t = new Uint8Array(taille);
  t.set(tete);
  let i = tete.length;
  for (let k = 0; k < n; k++) {
    let v = cles[k];
    while (v >= 128) { t[i++] = v % 128 + 128; v = Math.floor(v / 128); }
    t[i++] = v;
    t.set(lignes[k], i); i += lignes[k].length;
  }
  t.set(avantFin, i); t.set(fin, i + avantFin.length);
  return t;
}
export const cle = (id: number, periode: number) => id * 4 + PERIODES.indexOf(periode);

/** Les lectures de base d'une trame, à partir de l'octet `k` : tout est borné, une faute lance une `RangeError`. */
export function liseur(t: Uint8Array, k: number) {
  const faux = (): never => { throw new RangeError('trame'); };
  const u = (max: number): number => {
    let v = 0;
    for (let poids = 1; ; poids *= 128) {
      if (k >= t.length || poids > 268435456) faux();
      const b = t[k++];
      v += (b & 127) * poids;
      if (b < 128) break;
    }
    return v <= max ? v : faux();
  };
  /** `base` plus l'écart signé lu. */
  const ajoute = (base: number): number => {
    const z = u(4 * VALEUR_MAX), v = base + (z % 2 ? -(z + 1) / 2 : z / 2);
    return Math.abs(v) <= VALEUR_MAX ? v : faux();
  };
  return { u, ajoute, faux, reste: () => t.length - k };
}

/** Le lecteur d'une liaison : rend l'instantané, ou null si la trame est fausse (la liaison est alors à reprendre). */
export function lecteur(): (trame: Uint8Array) => Lu | null {
  let avant: Entiers | null = null;
  return t => {
    if (t.length > TRAME_MAX || (t[0] !== 1 && t[0] !== 2) || t[1] > 1 || (!t[1] && !avant)) return null;
    const ref: Entiers | null = t[1] ? null : avant;
    avant = null;
    const { u, ajoute, faux, reste } = liseur(t, 2);
    const rangee = (r: number[] | undefined, max: number) => {
      const n = u(max), m = u((1 << n) - 1), l: number[] = [];
      for (let i = 0; i < n; i++) l.push(m & 1 << i ? ajoute(r?.[i] ?? 0) : r?.[i] ?? 0);
      return l;
    };
    const vecteur = (r: number[] | undefined) => {
      const n = u(LISTE_MAX), m: number[] = [], l: number[] = [];
      for (let i = 0; i < n; i += 7) m.push(u(127));
      for (let i = 0; i < n; i++) l.push(m[i / 7 | 0] & 1 << i % 7 ? ajoute(r?.[i] ?? 0) : r?.[i] ?? 0);
      return l;
    };
    try {
      let p = new Map<number, number[]>();
      const envoyes: number[] = [], periodes: number[] = [], partis: number[] = [], choisis = t[0] === 2;
      if (choisis) {
        if (ref) p = ref.p;
        for (let n = u(LISTE_MAX); n > 0; n--) {
          const cle = u(4 * VALEUR_MAX), id = Math.floor(cle / 4);
          p.set(id, rangee(p.get(id), P.length)); envoyes.push(id); periodes.push(PERIODES[cle % 4]);
        }
        for (let n = u(LISTE_MAX); n > 0; n--) { const id = u(VALEUR_MAX); p.delete(id); partis.push(id); }
        if (p.size > LISTE_MAX) faux();
      } else for (let n = u(LISTE_MAX); n > 0; n--) { const id = u(VALEUR_MAX); p.set(id, rangee(ref?.p.get(id), P.length)); }
      const total = u(LISTE_MAX), c: number[][] = ref ? ref.c.slice() : [];
      if (ref && total !== c.length) faux();
      for (let n = u(total); n > 0; n--) { const i = u(total - 1); c[i] = rangee(ref?.c[i], C.length); }
      for (let i = 0; i < total; i++) if (!c[i]) faux();
      const a = vecteur(ref?.a), g = vecteur(ref?.g);
      const gestes: Geste[] = [];
      if (choisis && reste()) for (let n = u(GESTES_MAX); n > 0; n--) {
        const tete = u(255), type = GESTES[tete % 8], n2 = tete >> 3;
        if (!type || n2 > type[1].length) faux();
        const o: Geste = { t: type[0] };
        type[1].forEach(([nom, unite, decalage = 0], i) => { o[nom] = ((i < n2 ? ajoute(0) : 0) - decalage) / unite; });
        gestes.push(o);
      }
      if (reste()) faux();
      avant = { p, c, a, g };
      const vu = (l: number[]) => l.map((v, i) => v / P[i]);
      const lu: Lu = { p: choisis ? envoyes.map(id => vu(p.get(id)!)) : [...p.values()].map(vu), c: c.map(l => l.map((v, i) => v / C[i])), a: a.map(v => v / A), g: g.slice() };
      if (choisis) { lu.periodes = periodes; lu.partis = partis; lu.entiere = t[1] === 1; lu.gestes = gestes; }
      return lu;
    } catch { return null; }
  };
}
