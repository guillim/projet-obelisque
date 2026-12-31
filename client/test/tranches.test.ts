// T1203 : le partage d'un banc entre plusieurs fichiers (`tranches.ts`) ne perd, ne double et ne renomme aucun essai, garde chaque
// crochet avec son bloc et ne déclare aucun bloc vide. Vitest est imité : il note ce qu'on lui déclare, blocs joués comme lui.
import { describe, expect, it } from 'vitest';
import { tranches } from './tranches';

type Vu = { essais: string[]; blocs: string[]; crochets: string[] };
type Tache = string | { nom: string; taches: Tache[]; crochets: string[] };
/** Une imitation de vitest : noms complets des essais dans l'ordre de `vitest list`, blocs déclarés, crochets avec leur bloc. `%s` vaut le premier argument du cas. */
function imitation() {
  const fichier = { nom: '', taches: [] as Tache[], crochets: [] as string[] };
  let courant = fichier, attente: (() => void)[] = [];
  const mis = (n: string, c: unknown) => n.replace('%s', String(Array.isArray(c) ? c[0] : c));
  const vider = (liste: (() => void)[]) => { for (const f of liste) f(); };
  const bloc = (n: string, f: () => void) => {
    const b = { nom: n, taches: [] as Tache[], crochets: [] as string[] };
    courant.taches.push(b);
    // comme vitest : le corps d'un bloc en entier, puis ceux des blocs qu'il contient, avant le bloc suivant
    attente.push(() => {
      const dessus = courant, dehors = attente;
      courant = b; attente = [];
      f(); vider(attente);
      courant = dessus; attente = dehors;
    });
  };
  const it = Object.assign((n: string) => { courant.taches.push(n); }, { each: (cas: unknown[]) => (n: string) => { for (const c of cas) courant.taches.push(mis(n, c)); } });
  const describe = Object.assign(bloc, { each: (cas: unknown[]) => (n: string, f: (...a: unknown[]) => void) => { for (const c of cas) bloc(mis(n, c), () => f(c)); } });
  const crochet = (q: string) => () => { courant.crochets.push(q); };
  const outils = { it, test: it, describe, beforeAll: crochet('beforeAll'), afterAll: crochet('afterAll'), beforeEach: crochet('beforeEach'), afterEach: crochet('afterEach') };
  function finir() {
    vider(attente);
    const vu: Vu = { essais: [], blocs: [], crochets: [] };
    const lire = (b: typeof fichier, chemin: string[]) => {
      for (const c of b.crochets) vu.crochets.push(`${c} @ ${chemin.join(' > ')}`);
      for (const t of b.taches) {
        if (typeof t === 'string') vu.essais.push([...chemin, t].join(' > '));
        else { vu.blocs.push([...chemin, t.nom].join(' > ')); lire(t, [...chemin, t.nom]); }
      }
    };
    lire(fichier, []);
    return vu;
  }
  return { outils: outils as unknown as NonNullable<Parameters<typeof tranches>[2]>, finir };
}

/** Un banc de 15 essais : essais hors bloc, blocs emboîtés, `each` d'essais et de blocs, crochets à chaque étage, un bloc lu plus bas. */
function banc(T: Pick<ReturnType<typeof tranches>, 'it' | 'test' | 'describe' | 'beforeAll' | 'afterAll' | 'beforeEach' | 'afterEach'>, corps = { n: 0 }) {
  const { it, test, describe, beforeAll, afterAll, beforeEach, afterEach } = T, rien = () => {};
  beforeAll(rien);
  it('seul', rien);
  describe('A', () => {
    corps.n++;
    beforeAll(rien);
    it('a1', rien); it('a2', rien);
    describe('dedans', () => { corps.n++; afterEach(rien); it('d1', rien); it('d2', rien); });
    it('a3', rien);
  });
  test.each([1, 2, 3])('cas %s', rien);
  describe.each(['x', 'y'])('B %s', lettre => {
    corps.n++;
    beforeEach(rien); afterAll(rien);
    it(`b1 ${lettre}`, rien); it.each([[7, 0], [8, 0]])('b %s', rien);
  });
}
const complet = () => { const { outils, finir } = imitation(); banc(outils as never); return finir(); };

describe('tranches : un banc partagé entre plusieurs fichiers (T1203)', () => {
  const tout = complet();
  it('le banc d\'épreuve a 15 essais, dans l\'ordre de `vitest list` : un bloc à la place où il est écrit', () => {
    expect(tout.essais).toEqual(['seul', 'A > a1', 'A > a2', 'A > dedans > d1', 'A > dedans > d2', 'A > a3', 'cas 1', 'cas 2', 'cas 3',
      'B x > b1 x', 'B x > b 7', 'B x > b 8', 'B y > b1 y', 'B y > b 7', 'B y > b 8']);
    expect(tout.blocs).toEqual(['A', 'A > dedans', 'B x', 'B y']);
    expect(tout.crochets).toEqual(['beforeAll @ ', 'beforeAll @ A', 'afterEach @ A > dedans', 'beforeEach @ B x', 'afterAll @ B x', 'beforeEach @ B y', 'afterAll @ B y']);
  });

  const partages: [number, number[] | undefined][] = [[1, undefined], [2, undefined], [3, undefined], [4, undefined], [7, undefined], [15, undefined],
    [2, [9]], [3, [1, 4]], [3, [5, 11]], [4, [2, 7, 13]], [5, [4, 6, 7, 12]], [2, [14]], [2, [1]]];
  it.each(partages)('%i morceaux, coupes %j : chaque essai dans un morceau et un seul, mêmes noms, même ordre dans chacun', (parts, coupes) => {
    const vus: string[] = [];
    for (let k = 0; k < parts; k++) {
      const { outils, finir } = imitation(), T = tranches(parts, coupes, outils), corps = { n: 0 };
      banc(T, corps);
      T.jouer(k);
      const vu = finir();
      // chaque corps de bloc lu une fois, pas une fois par morceau ni deux : A, dedans, B x, B y
      expect(corps.n).toBe(4);
      expect(vu.essais.length).toBeGreaterThan(0);
      expect(vu.essais).toEqual(tout.essais.filter(e => vu.essais.includes(e)));
      // aucun bloc sans essai du morceau (vitest le compterait en échec), et aucun crochet d'un tel bloc
      for (const b of vu.blocs) expect(vu.essais.some(e => e.startsWith(`${b} > `)), `bloc vide : ${b}`).toBe(true);
      for (const c of vu.crochets) { const b = c.split(' @ ')[1]; expect(b === '' || vu.blocs.includes(b), c).toBe(true); }
      // les crochets des blocs gardés y sont tous, ceux du fichier aussi
      expect(vu.crochets).toEqual(tout.crochets.filter(c => c.endsWith(' @ ') || vu.blocs.includes(c.split(' @ ')[1])));
      if (coupes) { const i = vu.essais.map(e => tout.essais.indexOf(e)); expect(i).toEqual(Array.from({ length: i.length }, (_, j) => (k ? coupes[k - 1] : 0) + j)); }
      else expect(vu.essais.map(e => tout.essais.indexOf(e) % parts)).toEqual(vu.essais.map(() => k));
      vus.push(...vu.essais);
    }
    expect(vus.sort()).toEqual([...tout.essais].sort());
  });

  it('un morceau sans essai, un morceau hors liste, des coupes fausses, `jouer` deux fois, un essai tardif, un numéro de cas : refusés', () => {
    const monter = (parts: number, coupes?: number[]) => { const { outils } = imitation(), T = tranches(parts, coupes, outils); banc(T); return T; };
    expect(() => monter(16).jouer(15)).toThrow(/aucun essai pour le morceau 15/);
    expect(() => monter(2, [15]).jouer(1)).toThrow(/aucun essai pour le morceau 1/);
    expect(() => monter(3).jouer(3)).toThrow(/hors de 0 à 2/);
    expect(() => monter(3).jouer(0.5)).toThrow(/hors de 0 à 2/);
    for (const c of [[4], [4, 4], [6, 4], [0, 4], [1.5, 4]]) expect(() => monter(3, c)).toThrow(/coupes croissantes/);
    const T = monter(2); T.jouer(0);
    expect(() => T.jouer(1)).toThrow(/deux fois/);
    expect(() => T.it('tard', () => {})).toThrow(/après/);
    expect(() => monter(2).it.each([1, 2])('cas %#', () => {})).toThrow(/numéro de cas/);
    const U = monter(2);
    U.describe('qui attend', (async () => {}) as never);
    expect(() => U.jouer(0)).toThrow(/ne peut pas attendre/);
  });
});
