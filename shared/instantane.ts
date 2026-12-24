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

export interface Instantane { p: number[][]; c: number[][]; a: number[]; g: number[] }
/** L'instantané en entiers, les joueurs par identifiant. */
export interface Entiers { p: Map<number, number[]>; c: number[][]; a: number[]; g: number[] }

// Une unité de chaque champ : joueurs [id,m,x,y,h,car,steer,tl,z,fy,bh,vx,vy,cz,cp], voitures [x,y,h,owner,src], abscisses, teintes
const P = [1, 1, 100, 100, 100, 1, 100, 100, 100, 100, 1, 100, 100, 100, 100], C = [100, 100, 100, 1, 1], A = 10;
// bornes du lecteur : une trame hostile ne fait ni boucler longtemps ni allouer gros
export const TRAME_MAX = 4096;
const LISTE_MAX = 64, VALEUR_MAX = 1e9;

export function entiers(s: Instantane): Entiers {
  return {
    p: new Map(s.p.map(l => [l[0], l.map((v, i) => Math.round(v * P[i]))])),
    c: s.c.map(l => l.map((v, i) => Math.round(v * C[i]))),
    a: s.a.map(v => Math.round(v * A)), g: s.g.slice(),
  };
}

/** La trame qui mène de `avant` à `apres` ; sans `avant`, une trame entière. */
export function ecrit(avant: Entiers | null, apres: Entiers): Uint8Array {
  const o: number[] = [1, avant ? 0 : 1];
  const u = (v: number) => { while (v >= 128) { o.push(v % 128 + 128); v = Math.floor(v / 128); } o.push(v); };
  const ecart = (d: number) => u(d < 0 ? -2 * d - 1 : 2 * d);
  const masque = (ref: number[] | undefined, l: number[]) => { let m = 0; for (let i = 0; i < l.length; i++) if (l[i] !== (ref?.[i] ?? 0)) m |= 1 << i; return m; };
  const ligne = (ref: number[] | undefined, l: number[]) => {
    const m = masque(ref, l);
    u(l.length); u(m);
    for (let i = 0; i < l.length; i++) if (m & 1 << i) ecart(l[i] - (ref?.[i] ?? 0));
  };
  u(apres.p.size);
  for (const [id, l] of apres.p) { u(id); ligne(avant?.p.get(id), l); }
  const changees = apres.c.map((_, i) => i).filter(i => !avant?.c[i] || apres.c[i].length !== avant.c[i].length || masque(avant.c[i], apres.c[i]));
  u(apres.c.length); u(changees.length);
  for (const i of changees) { u(i); ligne(avant?.c[i], apres.c[i]); }
  for (const k of ['a', 'g'] as const) {
    const l = apres[k], ref = avant?.[k];
    u(l.length);
    for (let i = 0; i < l.length; i += 7) { let m = 0; for (let j = i; j < Math.min(l.length, i + 7); j++) if (l[j] !== (ref?.[j] ?? 0)) m |= 1 << (j - i); o.push(m); }
    for (let i = 0; i < l.length; i++) if (l[i] !== (ref?.[i] ?? 0)) ecart(l[i] - (ref?.[i] ?? 0));
  }
  return Uint8Array.from(o);
}

/** Le lecteur d'une liaison : rend l'instantané, ou null si la trame est fausse (la liaison est alors à reprendre). */
export function lecteur(): (trame: Uint8Array) => Instantane | null {
  let avant: Entiers | null = null;
  return t => {
    if (t.length > TRAME_MAX || t[0] !== 1 || t[1] > 1 || (!t[1] && !avant)) return null;
    const ref: Entiers | null = t[1] ? null : avant;
    avant = null;
    let k = 2;
    const faux = (): never => { throw new RangeError('trame'); };
    const u = (max: number) => {
      let v = 0;
      for (let poids = 1; ; poids *= 128) {
        if (k >= t.length || poids > 268435456) faux();
        const b = t[k++];
        v += (b & 127) * poids;
        if (b < 128) break;
      }
      return v <= max ? v : faux();
    };
    const ajoute = (base: number) => {
      const z = u(4 * VALEUR_MAX), v = base + (z % 2 ? -(z + 1) / 2 : z / 2);
      return Math.abs(v) <= VALEUR_MAX ? v : faux();
    };
    const ligne = (r: number[] | undefined, max: number) => {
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
      const p = new Map<number, number[]>();
      for (let n = u(LISTE_MAX); n > 0; n--) { const id = u(VALEUR_MAX); p.set(id, ligne(ref?.p.get(id), P.length)); }
      const total = u(LISTE_MAX), c: number[][] = ref ? ref.c.slice() : [];
      if (ref && total !== c.length) faux();
      for (let n = u(total); n > 0; n--) { const i = u(total - 1); c[i] = ligne(ref?.c[i], C.length); }
      for (let i = 0; i < total; i++) if (!c[i]) faux();
      const a = vecteur(ref?.a), g = vecteur(ref?.g);
      if (k !== t.length) faux();
      avant = { p, c, a, g };
      return { p: [...p.values()].map(l => l.map((v, i) => v / P[i])), c: c.map(l => l.map((v, i) => v / C[i])), a: a.map(v => v / A), g: g.slice() };
    } catch { return null; }
  };
}
