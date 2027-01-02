// L'Assaut des Invalides en ligne (T1463) : l'état répété `e:'s'` en trame binaire. Le relais de Render retire la compression
// WebSocket : la taille doit venir du message. Le lecteur rend la forme JSON, valeur pour valeur (`lireEtat`, `lireEvenement`).
// La page la demande par `b: 1` dans `entre` ; sans lui, ou d'un serveur d'avant, tout reste en JSON. Déterministe et sans rendu.
//
// Trame : [TRAME_AS][drapeaux : 1 entière, 2 en attente, 4 ébloui] époque [ébloui], puis le corps, le même pour toute la salle :
//   sections, écart du pas, m, soldats changés (un bit chacun), [entière : leurs vitesses], c, fiches, grenades, fumées, armes, événements.
// Une ligne : un bit par valeur changée, puis les écarts avec la trame précédente (entiers de shared/instantane.ts). Position et
// visée sont dites en écart avec ce que donnerait la même vitesse : un soldat qui court droit ne coûte presque rien.
// Une trame entière part de zéro (arrivée, nouvelle partie) ; les autres supposent toutes les précédentes (WebSocket : dans l'ordre).
import { ecart, liseur, u, type Sortie } from '../instantane';
import { ARMES_SOL_MAX } from './armes';
import { CHAMPS, SIEGES } from './enligne';

/** Premier octet : ni un instantané (1, 2) ni une trame de course (3). */
export const TRAME_AS = 0x41;
// bornes du lecteur : une trame hostile ne fait ni boucler longtemps ni allouer gros
export const TRAME_AS_MAX = 16384;
const LISTE_MAX = 256, EVENEMENTS_MAX = 400, EPOQUE_MAX = 1e9;

const ENTIERE = 1, ATTENTE = 2, EBLOUI = 4;
const S_M = 1, S_C = 2, S_F = 4, S_G = 8, S_U = 16, S_A = 32, S_V = 64;
/** Rang, dans la ligne JSON, de chaque valeur d'un soldat : x, y, cap, site, z, drapeaux, objet, santé (les rares en dernier). */
const ORDRE = [0, 1, 3, 4, 2, 5, 6, 7];
/** Les premières valeurs, prédites par leur vitesse. */
const PREDITES = 5;
const N_M = 7, N_C = 10, N_F = 15, N_G = 6, N_U = 6, N_A = 7;

/** Les sections d'un message `e:'s'` (`ecrireEtat`, `ecrireEvenement`). */
export interface Corps { n: number; m: number[]; p: number[][]; c?: number[]; f?: unknown[][]; g?: number[][]; u?: number[][]; a?: unknown[][]; v?: unknown[][] }

interface Base { n: number; m: number[]; c: number[]; p: number[][]; d: number[][]; f: number[][]; g: number[][]; u: number[][]; a: number[][] }
const zeros = (n: number): number[] => Array<number>(n).fill(0);
const zero = (): Base => ({
  n: 0, m: zeros(N_M), c: zeros(N_C), p: Array.from({ length: SIEGES }, () => zeros(ORDRE.length)), d: Array.from({ length: SIEGES }, () => zeros(PREDITES)),
  f: Array.from({ length: SIEGES }, () => zeros(N_F)), g: [], u: [], a: [],
});

// une arme portée (`0` ou `[rang, chargeur, réserve]`) tient en trois valeurs, et retour
const plat = (v: unknown): number[] => v ? [(v as number[])[0] + 1, (v as number[])[1], (v as number[])[2]] : [0, 0, 0];
const arme = (l: number[], i: number): number[] | 0 => l[i] ? [l[i] - 1, l[i + 1], l[i + 2]] : 0;
// fiche : armure, casque, kit, argent, principale, secondaire, trois grenades, tués, morts
const fichePlate = (l: unknown[]): number[] => [...l.slice(1, 5), ...plat(l[5]), ...plat(l[6]), ...l.slice(7)] as number[];
const ficheDite = (i: number, l: number[]): unknown[] => [i, ...l.slice(0, 4), arme(l, 4), arme(l, 7), ...l.slice(10)];
const armeSolPlate = (l: unknown[]): number[] => [l[0] as number, ...plat(l[1]), ...l.slice(2) as number[]];
const armeSolDite = (l: number[]): unknown[] => [l[0], arme(l, 1), ...l.slice(4)];

// Les événements : les places se disent depuis le soldat qu'ils nomment (la cible avant le tireur), sinon depuis le lieu précédent.
const FORMES = CHAMPS.map(([, champs]) => {
  const rang = (nom: string): number => champs.findIndex(c => c[0] === nom);
  return { genres: champs.map(c => c[1]), soldat: [rang('cible'), rang('soldat'), rang('tireur')].find(r => r >= 0) ?? -1, axes: champs.map(c => c[1] === 'm' ? ['x', 'y', 'z'].indexOf(c[0]) : -1) };
});
const SIGNES: ReadonlySet<string> = new Set(['i', 'n', 'm', 'u']);
/** x, y, z du soldat `s` dans la base, ou le lieu précédent. */
const repere = (b: Base, s: number, lieu: number[]): number[] => b.p[s] ? [b.p[s][0], b.p[s][1], b.p[s][4]] : lieu.slice();

function ligne(o: Sortie, ref: readonly number[] | undefined, l: readonly number[]): void {
  let m = 0;
  for (let i = 0; i < l.length; i++) if (l[i] !== (ref?.[i] ?? 0)) m |= 1 << i;
  u(o, m);
  for (let i = 0; i < l.length; i++) if (m & 1 << i) ecart(o, l[i] - (ref?.[i] ?? 0));
}
// liste dont chaque ligne porte un numéro : l'écart avec la ligne de même numéro
function liste(o: Sortie, avant: readonly number[][], l: readonly number[][]): void {
  u(o, l.length);
  for (const r of l) { u(o, r[0]); ligne(o, avant.find(q => q[0] === r[0])?.slice(1), r.slice(1)); }
}
function evenements(o: Sortie, b: Base, v: readonly unknown[][]): void {
  u(o, v.length);
  let lieu = [0, 0, 0];
  for (const l of v as number[][]) {
    const forme = FORMES[l[0]], r = repere(b, forme.soldat < 0 ? -1 : l[forme.soldat + 1], lieu), la = r.slice();
    u(o, l[0]);
    forme.genres.forEach((genre, k) => {
      const axe = forme.axes[k];
      if (axe >= 0) { ecart(o, l[k + 1] - r[axe]); la[axe] = l[k + 1]; } else if (SIGNES.has(genre)) ecart(o, l[k + 1]); else u(o, l[k + 1]);
    });
    if (forme.axes.includes(0)) lieu = la;
  }
}

/** Le côté serveur : un par salle, refait à chaque nouvelle partie. */
export function ecrivainAssaut(): {
  /** Le corps qui mène de la trame précédente à ce message ; à appeler pour chaque envoi. */
  suite(c: Corps): Uint8Array;
  /** Tout l'état après le dernier `suite`, pour qui arrive ; `v` : les événements de cet envoi. */
  entier(v?: unknown[][]): Uint8Array;
} {
  const b = zero();
  const corps = (sections: number, dn: number, parts: Sortie, v: unknown[][] | undefined): Uint8Array => {
    const o: Sortie = [];
    u(o, sections | (v ? S_V : 0));
    ecart(o, dn);
    for (const x of parts) o.push(x);
    if (v) evenements(o, b, v);
    return Uint8Array.from(o);
  };
  return {
    suite(c) {
      const o: Sortie = [], dn = c.n - b.n;
      let sections = 0;
      b.n = c.n;
      if (c.m.some((x, i) => x !== b.m[i])) { sections |= S_M; ligne(o, b.m, c.m); b.m = c.m.slice(); }
      let bouges = 0;
      const lignes: Sortie = [];
      for (let s = 0; s < SIEGES; s++) {
        const p = b.p[s], d = b.d[s], l = ORDRE.map(i => c.p[s][i]), prevu = p.map((x, i) => x + (i < PREDITES ? d[i] : 0));
        if (l.some((x, i) => x !== prevu[i])) { bouges |= 1 << s; ligne(lignes, prevu, l); }
        for (let i = 0; i < PREDITES; i++) d[i] = l[i] - p[i];
        b.p[s] = l;
      }
      u(o, bouges);
      for (const x of lignes) o.push(x);
      if (c.c) { sections |= S_C; ligne(o, b.c, c.c); b.c = c.c.slice(); }
      if (c.f) {
        sections |= S_F;
        u(o, c.f.reduce((m, l) => m | 1 << (l[0] as number), 0));
        for (const l of c.f) {
          const s = l[0] as number, f = fichePlate(l);
          ligne(o, b.f[s], f); b.f[s] = f;
        }
      }
      if (c.g) { sections |= S_G; liste(o, b.g, c.g); b.g = c.g; }
      if (c.u) { sections |= S_U; liste(o, b.u, c.u); b.u = c.u; }
      if (c.a) { const a = c.a.map(armeSolPlate); sections |= S_A; liste(o, b.a, a); b.a = a; }
      return corps(sections, dn, o, c.v);
    },
    entier(v) {
      const o: Sortie = [];
      ligne(o, undefined, b.m);
      u(o, (1 << SIEGES) - 1);
      for (const p of b.p) ligne(o, undefined, p);
      for (const d of b.d) ligne(o, undefined, d);
      ligne(o, undefined, b.c);
      u(o, (1 << SIEGES) - 1);
      for (const f of b.f) ligne(o, undefined, f);
      liste(o, [], b.g); liste(o, [], b.u); liste(o, [], b.a);
      return corps(S_M | S_C | S_F | S_G | S_U | S_A, b.n, o, v);
    },
  };
}

/** La trame d'un téléphone : son en-tête (`moi`), puis le corps de la salle. */
export function trameAssaut(entiere: boolean, epoque: number, attente: boolean, aveugle: number, corps: Uint8Array): Uint8Array {
  const o: Sortie = [TRAME_AS, (entiere ? ENTIERE : 0) | (attente ? ATTENTE : 0) | (aveugle ? EBLOUI : 0)];
  u(o, epoque);
  if (aveugle) u(o, aveugle);
  const t = new Uint8Array(o.length + corps.length);
  t.set(o); t.set(corps, o.length);
  return t;
}

/** Le côté téléphone, un par partie : le message `e:'s'` de la forme JSON, ou null si la trame est fausse (ne plus la lire). */
export function lecteurAssaut(): (t: Uint8Array) => (Corps & { e: 's'; moi: [number, number, number] }) | null {
  let base: Base | null = null;
  return t => {
    const avant = base;
    base = null;
    if (t.length < 2 || t.length > TRAME_AS_MAX || t[0] !== TRAME_AS || t[1] > 7 || (!(t[1] & ENTIERE) && !avant)) return null;
    try {
      const entiere = !!(t[1] & ENTIERE), b = entiere ? zero() : avant!;
      const { u, ajoute, faux, reste } = liseur(t, 2);
      const lire = (ref: readonly number[] | undefined, n: number): number[] => {
        const m = u((1 << n) - 1), l: number[] = [];
        for (let i = 0; i < n; i++) l.push(m & 1 << i ? ajoute(ref?.[i] ?? 0) : ref?.[i] ?? 0);
        return l;
      };
      const lireListe = (ref: readonly number[][], n: number, max = LISTE_MAX): number[][] => {
        const l: number[][] = [];
        for (let k = u(max); k > 0; k--) { const num = u(EPOQUE_MAX); l.push([num, ...lire(ref.find(q => q[0] === num)?.slice(1), n - 1)]); }
        return l;
      };
      const epoque = u(EPOQUE_MAX), aveugle = t[1] & EBLOUI ? u(EPOQUE_MAX) : 0;
      const sections = u(127);
      b.n = ajoute(b.n);
      if (sections & S_M) b.m = lire(b.m, N_M);
      const bouges = u((1 << SIEGES) - 1);
      for (let s = 0; s < SIEGES; s++) {
        const p = b.p[s], d = b.d[s], prevu = p.map((x, i) => x + (i < PREDITES ? d[i] : 0));
        const l = bouges & 1 << s ? lire(prevu, ORDRE.length) : prevu;
        for (let i = 0; i < PREDITES; i++) d[i] = l[i] - p[i];
        b.p[s] = l;
      }
      // une trame entière redit les vitesses : la suivante se lit comme chez les autres
      if (entiere) for (let s = 0; s < SIEGES; s++) b.d[s] = lire(undefined, PREDITES);
      const p = b.p.map(l => { const r = zeros(ORDRE.length); ORDRE.forEach((i, k) => { r[i] = l[k]; }); return r; });
      const lu: Corps & { e: 's'; moi: [number, number, number] } = { e: 's', moi: [epoque, t[1] & ATTENTE ? 1 : 0, aveugle], n: b.n, m: b.m.slice(), p };
      if (sections & S_C) { b.c = lire(b.c, N_C); lu.c = b.c.slice(); }
      if (sections & S_F) {
        const qui = u((1 << SIEGES) - 1);
        lu.f = [];
        for (let s = 0; s < SIEGES; s++) if (qui & 1 << s) { b.f[s] = lire(b.f[s], N_F); lu.f.push(ficheDite(s, b.f[s])); }
      }
      if (sections & S_G) { b.g = lireListe(b.g, N_G); lu.g = b.g.map(l => l.slice()); }
      if (sections & S_U) { b.u = lireListe(b.u, N_U); lu.u = b.u.map(l => l.slice()); }
      if (sections & S_A) { b.a = lireListe(b.a, N_A, ARMES_SOL_MAX); lu.a = b.a.map(armeSolDite); }
      if (sections & S_V) {
        let lieu = [0, 0, 0];
        lu.v = [];
        for (let k = u(EVENEMENTS_MAX); k > 0; k--) {
          const type = u(FORMES.length - 1), forme = FORMES[type], l = [type];
          let r = lieu, la = lieu.slice();
          forme.genres.forEach((genre, i) => {
            // le soldat est nommé avant les places
            if (forme.axes[i] >= 0) l.push(ajoute(r[forme.axes[i]])); else l.push(SIGNES.has(genre) ? ajoute(0) : u(255));
            if (i === forme.soldat) { r = repere(b, l[i + 1], lieu); la = r.slice(); }
          });
          forme.axes.forEach((axe, i) => { if (axe >= 0) la[axe] = l[i + 1]; });
          if (forme.axes.includes(0)) lieu = la;
          lu.v.push(l);
        }
      }
      if (reste()) faux();
      base = b;
      return lu;
    } catch { return null; }
  };
}
