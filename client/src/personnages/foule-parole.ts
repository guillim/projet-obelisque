// Tour de parole dans un groupe debout de la foule d'ambiance (T350, B670) : qui parle, jusqu'à quand, avec quels gestes. Avant, la même
// personne parlait toute la session et tous les orateurs jouaient la même boucle de 5,2 s. Pur, comme foule-attitudes.ts : tout sort du
// rang du groupe, de celui de la personne et de l'horloge ; le corps de foule et le personnage complet lisent le même geste au même
// instant, et rien n'est écrit dans la simulation (crowd.loop garde sa boucle « discussion », qui dit seulement quels groupes parlent).
//
// Un tour finit et commence bras le long du corps : l'un s'arrête, l'autre commence, aucune main ne saute. Entre les deux, un trajet tiré
// par tour sur trois gestes (EXPLIQUE, OUVRE, MONTRE : attitudes.ts) : ordre, nombre de battements, ampleur, vitesse, silences. Le côté
// (main droite ou gauche d'abord) est celui de la jambe d'appui.

/** Durée moyenne d'un tour (s), tirée par groupe ; battement : plus grand décalage d'une fin de tour (part de cette durée) : un tour dure
 *  donc de 0,42 à 1,58 fois la moyenne. */
export const TOUR = [6.4, 8.6], JEU = 0.29;
/** Silence (s) au début d'un tour ; rire : part des tours qui finissent par un rire, sa durée, et le tour d'après qu'il lui faut (s). */
const SILENCE = [0.35, 0.8], RIRE = 0.3, RIRE_T = 1.5, RIRE_MIN = 5;
/** Les bras de qui va parler quittent son attitude (bras croisés…) de AVANT s avant son tour à APRES s après son début ; ils la reprennent
 *  en autant de temps, REPRISE s après la fin. */
const AVANT = 0.6, APRES = 0.3, REPRISE = 0.4;
/** Un auditeur tourne la tête vers le nouvel orateur après DELAI s, à lui. */
const DELAI = [0.2, 0.9];
/** Qui parle change d'auditeur du regard toutes les REGARD s environ ; un auditeur hoche la tête, une fois sur HOCHE, par cases de HOCHE_T s. */
const REGARD = 2.4, HOCHE_T = 3.7, HOCHE = 0.55, HOCHE_D = 0.95, HOCHE_A = 0.12;
export const EXPLIQUE = 0, OUVRE = 1, MONTRE = 2, PASSE_EO = 3;
const MAX = 48;

const tirage = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const sstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const entre = (r: readonly number[], u: number) => r[0] + (r[1] - r[0]) * u;

/** Un voisin à moins de VOISIN m, sur le côté, de qui parle : la main tendue de ce côté entrait dans son buste (T353, t350.test.ts). */
const VOISIN = 0.9, COTE_M = 0.35, DERRIERE = -0.3;
/** Gestes gênés (bits par axe) de qui parle, tourné vers h, avec son appui du côté c : MONTRE part du bras « B », OUVRE des deux, et sont
 *  remplacés par EXPLIQUE, du bras « A » (côté de l'appui). Le bit EXPLIQUE dit que ce bras-là aussi a un voisin : le jeu change alors de
 *  jambe d'appui, ou donne la parole à un autre (concert.ts). voisins : les autres gens debout. */
export function gestesGenes(x: number, y: number, h: number, c: number, voisins: Iterable<readonly [number, number]>): number {
  let m = 0;
  for (const [vx, vy] of voisins) {
    const dx = vx - x, dy = vy - y; if (dx * dx + dy * dy > VOISIN * VOISIN || dx * Math.cos(h) + dy * Math.sin(h) < DERRIERE) continue;
    const gauche = dy * Math.cos(h) - dx * Math.sin(h); if (Math.abs(gauche) < COTE_M) continue;
    // appui à droite (c = 0) : « B » est le bras gauche
    m |= 1 << OUVRE | 1 << (gauche > 0 === (c === 0) ? MONTRE : EXPLIQUE);
  }
  return m;
}
export interface GroupeParole { /** tous ceux qui sont là */ gens: readonly number[]; /** ceux qui prennent la parole (deux au moins) */ orateurs: readonly number[]; /** gestes interdits à chaque orateur (gestesGenes) */ genes?: readonly number[] }
export interface Paroles {
  /** Groupe de la personne i (−1 : elle ne discute pas). */
  groupe: Int16Array;
  /** Elle prend parfois la parole. */
  prend(i: number): boolean;
  /** Qui parle dans le groupe g à l'instant t ; numéro et bornes (s) de son tour. */
  orateur(g: number, t: number): number; numero(g: number, t: number): number; debut(g: number, k: number): number;
  /** C'est son tour. */
  parle(i: number, t: number): boolean;
  /** Geste de qui parle : axe (EXPLIQUE…) et avancement (0 : bras le long du corps, 1 : geste pris, 2 : bout du battement). */
  axe(i: number, t: number): number; place(i: number, t: number): number;
  /** Part (0 à 1) de ses bras laissée à son attitude : 0 pendant son tour. */
  bras(i: number, t: number): number;
  /** Vers qui va son regard : l'orateur (après son délai), ou, quand elle parle, un auditeur ; −1 : personne. */
  vers(i: number, t: number): number;
  /** Tangage (rad, vers le bas négatif) d'un hochement de tête d'auditeur ; part (0 à 1) d'un rire. */
  hoche(i: number, t: number): number; rire(i: number, t: number): number;
}
/** n personnes ; les groupes qui discutent ; present : elle n'est pas sortie de la foule. Les tours vont à ceux qui sont là (T353) : resté
 *  seul, on se tait, le bras rendu au prochain moment où il pend ; l'orateur parti, son tour est fini. Rien ne reprend en cours de tour. */
export function parolesFoule(n: number, groupes: readonly GroupeParole[], present: (i: number) => boolean = () => true): Paroles {
  const groupe = new Int16Array(n).fill(-1), prends = new Uint8Array(n);
  const genes = new Uint8Array(n);
  groupes.forEach((g, k) => { for (const i of g.gens) groupe[i] = k; g.orateurs.forEach((i, e) => { prends[i] = 1; genes[i] = g.genes?.[e] ?? 0; }); });
  const duree = groupes.map((_, g) => entre(TOUR, tirage(g, 900))), dec = groupes.map((_, g) => tirage(g, 901) * 50);
  const debut = (g: number, k: number) => duree[g] * (k + 2 * JEU * (tirage(g, 1000 + k) - 0.5)) - dec[g];
  const numero = (g: number, t: number) => { let k = Math.floor((t + dec[g]) / duree[g]); if (t < debut(g, k)) k--; else if (t >= debut(g, k + 1)) k++; return k; };
  // les tours pairs sont tirés seuls ; un tour impair prend quelqu'un d'autre que celui d'avant et celui d'après (à deux : chacun le sien)
  const pair = (g: number, k: number) => { const o = groupes[g].orateurs; return o[o.length < 3 ? 0 : Math.floor(tirage(g, 5000 + k) * o.length)]; };
  const tire = (g: number, k: number) => {
    if ((k & 1) === 0) return pair(g, k);
    const o = groupes[g].orateurs, a = pair(g, k - 1), b = pair(g, k + 1), r = Math.floor(tirage(g, 5000 + k) * o.length);
    for (let e = 0; e < o.length; e++) { const i = o[(r + e) % o.length]; if (i !== a && i !== b) return i; }
    return o[0] === a ? o[1] : o[0];
  };
  const seul = (g: number) => { const l = groupes[g].gens; let m = 0; for (let e = 0; e < l.length; e++) if (present(l[e])) m++; return m < 2; };
  // qui tient le tour k, fixé la première fois qu'on le demande (−1 : personne) ; quatre tours gardés par groupe (d'avant, en cours, d'après)
  const tour = new Int32Array(groupes.length * 4).fill(-2147483648), tenu = new Int16Array(groupes.length * 4);
  const qui = (g: number, k: number): number => {
    const c = g * 4 + (k & 3);
    if (tour[c] !== k) {
      tour[c] = k; let i = seul(g) ? -1 : tire(g, k);
      if (i >= 0 && !present(i)) { const o = groupes[g].orateurs.filter(present); i = o.length ? o[Math.floor(tirage(g, 7000 + k) * o.length)] : -1; }
      tenu[c] = i;
    } else if (tenu[c] >= 0 && !present(tenu[c])) tenu[c] = -1;
    return tenu[c];
  };
  const rit = (g: number, k: number) => tirage(g, 9000 + k) < RIRE && debut(g, k + 2) - debut(g, k + 1) > RIRE_MIN;
  // trajet du tour k du groupe g : intervalles (fin en s depuis le début du tour, axe, de, à), gardé par groupe tant que le tour dure
  const T = new Float32Array(groupes.length * MAX * 4), nT = new Int16Array(groupes.length), kT = new Int32Array(groupes.length).fill(-2147483648);
  const trajet = (g: number, k: number): void => {
    if (kT[g] === k) return; kT[g] = k;
    const i = qui(g, k), D = debut(g, k + 1) - debut(g, k), vif = 0.84 + 0.36 * tirage(i, 902), ample = 0.72 + 0.28 * tirage(i, 903), o = g * MAX * 4;
    let m = 0, r = k * 131 + 20000, u = 0, x = 0, axe = -1, avant = -1; const non = i < 0 ? 0 : genes[i];
    const alea = () => tirage(i, r++), va = (d: number, a: number, x1: number) => { const q = o + m * 4; u += d * vif; T[q] = u; T[q + 1] = axe = a; T[q + 2] = x; T[q + 3] = x = x1; m++; };
    va((entre(SILENCE, alea()) + (rit(g, k - 1) ? RIRE_T - 0.4 : 0)) / vif, EXPLIQUE, 0);
    // chaque morceau n'est ajouté que s'il reste de quoi rendre le geste (0,7) avant la fin du tour
    while (m < MAX - 14 && D - u > (x > 0 ? 1.4 : 2.2) * vif) {
      if (x === 0) { const c = alea(); let a = c < 0.45 ? EXPLIQUE : c < 0.75 ? OUVRE : MONTRE; if (a === avant) a = (a + 1) % 3; if (non >> a & 1) a = EXPLIQUE; avant = a; va(0.42 + 0.2 * alea(), a, 1); }
      const nb = 1 + Math.floor(alea() * 3.4);
      for (let e = 0; e < nb && D - u > 1.55 * vif; e++) { va(0.22 + 0.16 * alea(), axe, 1 + ample * (0.45 + 0.55 * alea())); va(0.24 + 0.16 * alea(), axe, 0.82 + 0.18 * alea()); }
      if (alea() < 0.45 && D - u > 1.5 * vif) va(0.2 + 0.5 * alea(), axe, x);
      // de l'explication aux deux mains ouvertes sans repasser par les bras le long du corps
      if (axe === EXPLIQUE && D - u > 2.6 * vif && alea() < 0.6 && !(non >> OUVRE & 1)) { va(0.14, EXPLIQUE, 1); x = 0; va(0.42, PASSE_EO, 1); axe = avant = OUVRE; }
      else { va(0.5 + 0.18 * alea(), axe, 0); if (alea() < 0.6) va(0.12 + 0.7 * alea() * alea(), axe, 0); }
    }
    if (x > 0) va(0.5, axe, 0);
    nT[g] = m;
  };
  const intervalle = (g: number, t: number): number => { const k = numero(g, t); trajet(g, k); const o = g * MAX * 4, s = t - debut(g, k); let j = 0; while (j < nT[g] && T[o + j * 4] <= s) j++; return j < nT[g] ? o + j * 4 : -1; };
  const orateur = (g: number, t: number) => qui(g, numero(g, t));
  /** Avancement du geste de qui tient la parole à l'instant t. */
  const avance = (g: number, t: number): number => {
    const q = intervalle(g, t); if (q < 0) return 0;
    const s = t - debut(g, numero(g, t)), d0 = q > g * MAX * 4 ? T[q - 4] : 0; return T[q + 2] + (T[q + 3] - T[q + 2]) * sstep(d0, T[q], s);
  };
  const parle = (i: number, t: number): boolean => {
    if (prends[i] !== 1) return false;
    const g = groupe[i]; if (orateur(g, t) !== i) return false;
    // resté seul au milieu de son tour : il finit son geste, puis se tait
    // (le passage aux mains ouvertes commence à 0 les bras levés : il ne compte pas)
    if (seul(g) && avance(g, t) < 0.02 && T[intervalle(g, t) + 1] !== PASSE_EO) { tenu[g * 4 + (numero(g, t) & 3)] = -1; return false; }
    return true;
  };
  return {
    groupe, prend: i => prends[i] === 1, orateur, numero, debut, parle,
    axe(i, t) { if (!parle(i, t)) return 0; const q = intervalle(groupe[i], t); return q < 0 ? 0 : T[q + 1]; },
    place: (i, t) => parle(i, t) ? avance(groupe[i], t) : 0,
    bras(i, t) {
      if (!prends[i]) return 1; const g = groupe[i], k = numero(g, t); let w = 1;
      if (qui(g, k) === i) w = 1 - sstep(-AVANT, APRES, t - debut(g, k));
      if (qui(g, k + 1) === i) w = Math.min(w, 1 - sstep(-AVANT, APRES, t - debut(g, k + 1)));
      if (qui(g, k - 1) === i) w = Math.min(w, sstep(REPRISE, REPRISE + AVANT + APRES, t - debut(g, k)));
      return w;
    },
    vers(i, t) {
      const g = groupe[i]; if (g < 0) return -1;
      if (parle(i, t)) {
        const l = groupes[g].gens, k = numero(g, t); let m = 0;
        for (let e = 0; e < l.length; e++) if (l[e] !== i && present(l[e])) m++;
        let r = Math.floor(tirage(i, 30000 + k * 16 + Math.floor((t - debut(g, k)) / REGARD)) * m);
        for (let e = 0; e < l.length; e++) if (l[e] !== i && present(l[e]) && r-- === 0) return l[e];
        return -1;
      }
      const o = orateur(g, t - entre(DELAI, tirage(i, 40000 + numero(g, t)))), v = o === i ? orateur(g, t) : o;
      return v >= 0 && present(v) ? v : -1;
    },
    hoche(i, t) {
      if (groupe[i] < 0 || parle(i, t) || seul(groupe[i])) return 0; const u = t / HOCHE_T + tirage(i, 904), k = Math.floor(u); if (tirage(i, 50000 + k) > HOCHE) return 0;
      const s = (u - k) * HOCHE_T / HOCHE_D; return s >= 1 ? 0 : -HOCHE_A * (0.6 + 0.4 * tirage(i, 60000 + k)) * Math.sin(2 * Math.PI * s) ** 2 * (1 - 0.5 * s);
    },
    rire(i, t) {
      const g = groupe[i]; if (g < 0 || seul(g)) return 0; const k = numero(g, t + 0.3) - 1; if (!rit(g, k) || tirage(i, 70000 + k) < 0.2) return 0;
      const s = t - debut(g, k + 1) + 0.3 - 0.35 * tirage(i, 80000 + k); return sstep(0, 0.25, s) * (1 - sstep(RIRE_T - 0.75, RIRE_T - 0.05, s));
    },
  };
}
