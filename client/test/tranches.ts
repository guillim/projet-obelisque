// T1203 : un banc d'essais partagé entre plusieurs fichiers sans toucher au texte de ses essais. Vitest répartit par fichier : un fichier
// de plus d'une minute retient à lui seul une machine de GitHub. Le banc prend ici ses `describe`, `it` et crochets au lieu de ceux de
// vitest ; chaque morceau (`x-1.test.mjs`…) appelle `jouer(k)`, qui lit tous les blocs une fois, numérote les essais dans l'ordre
// d'écriture (celui de `vitest list`) et ne donne à vitest que ceux du morceau, avec leurs blocs et leurs crochets. Un bloc dont aucun
// essai n'est du morceau n'est pas déclaré : vitest le compterait en échec et jouerait ses crochets pour rien.
// Les noms ne changent pas, et chaque essai est joué par un morceau et un seul (`tranches.test.ts`).
import * as vitest from 'vitest';

type Crochet = 'beforeAll' | 'afterAll' | 'beforeEach' | 'afterEach';
/** Ce que le partage demande à vitest ; un essai du partage lui-même en donne une imitation. */
type Outils = Pick<typeof vitest, Crochet | 'it' | 'describe'>;
type Args = unknown[];
type Noeud =
  | { genre: 'essai'; args: Args; rang: number }
  | { genre: 'chaque'; cas: unknown[]; args: Args; rangs: number[] }
  | { genre: 'crochet'; nom: Crochet; args: Args }
  | { genre: 'bloc'; args: Args; enfants: Noeud[] }
  | { genre: 'blocs'; cas: unknown[]; args: Args; enfants: Noeud[][] };

const corps = (args: Args) => {
  const f = args[args.length - 1];
  if (typeof f !== 'function') throw new Error('tranches : le dernier argument d\'un bloc doit être sa fonction');
  return f as (...a: unknown[]) => unknown;
};
function sansRang(cas: unknown, args: Args) {
  if (!Array.isArray(cas)) throw new Error('tranches : `each` ne prend ici qu\'un tableau de cas');
  // le numéro du cas dans le nom changerait avec le partage
  if (/%#|\$#/.test(String(args[0]))) throw new Error('tranches : pas de numéro de cas (%#, $#) dans un nom partagé');
  return cas as unknown[];
}

/**
 * `parts` morceaux. Sans `coupes`, un essai sur `parts` à tour de rôle ; avec, le morceau k va de l'essai `coupes[k - 1]` (0 pour le
 * premier) à `coupes[k]` exclu : `parts - 1` numéros croissants, pris sur les durées mesurées. Un essai ajouté décale les suivants d'un
 * rang, sans rien perdre.
 */
export function tranches(parts: number, coupes?: number[], V: Outils = vitest) {
  if (coupes && (coupes.length !== parts - 1 || coupes.some((c, i) => !Number.isInteger(c) || c <= (coupes[i - 1] ?? 0))))
    throw new Error(`tranches : ${parts} morceaux demandent ${parts - 1} coupes croissantes, reçu ${JSON.stringify(coupes)}`);
  const racine: Noeud[] = [], pile: Noeud[][] = [];
  let joue = false;
  const ici = () => pile[pile.length - 1] ?? racine;
  const refuse = (quoi: string) => { if (joue) throw new Error(`tranches : ${quoi} déclaré après \`jouer\``); };

  const it = (...args: Args) => { refuse('essai'); ici().push({ genre: 'essai', args, rang: -1 }); };
  it.each = (cas: unknown) => (...args: Args) => { refuse('essai'); ici().push({ genre: 'chaque', cas: sansRang(cas, args), args, rangs: [] }); };
  const describe = (...args: Args) => { refuse('bloc'); corps(args); ici().push({ genre: 'bloc', args, enfants: [] }); };
  describe.each = (cas: unknown) => (...args: Args) => { refuse('bloc'); corps(args); ici().push({ genre: 'blocs', cas: sansRang(cas, args), args, enfants: [] }); };
  // hors de tout bloc, un crochet vaut pour le fichier : vitest le reçoit tel quel
  const crochet = (nom: Crochet) => (...args: Args) => {
    if (pile.length) pile[pile.length - 1].push({ genre: 'crochet', nom, args });
    else (V[nom] as (...a: Args) => void)(...args);
  };

  // comme vitest : le corps d'un bloc en entier, puis ceux des blocs qu'il contient, dans l'ordre
  function lire(noeuds: Noeud[]) {
    const dans = (f: () => unknown) => {
      const enfants: Noeud[] = [];
      pile.push(enfants);
      try { if (f() instanceof Promise) throw new Error('tranches : le corps d\'un bloc ne peut pas attendre'); } finally { pile.pop(); }
      lire(enfants);
      return enfants;
    };
    for (const n of noeuds) {
      if (n.genre === 'bloc') n.enfants = dans(() => corps(n.args)());
      else if (n.genre === 'blocs') n.enfants = n.cas.map(c => dans(() => corps(n.args)(...(Array.isArray(c) ? c : [c]))));
    }
  }
  let total = 0;
  function numeroter(noeuds: Noeud[]) {
    for (const n of noeuds) {
      if (n.genre === 'essai') n.rang = total++;
      else if (n.genre === 'chaque') n.rangs = n.cas.map(() => total++);
      else if (n.genre === 'bloc') numeroter(n.enfants);
      else if (n.genre === 'blocs') n.enfants.forEach(numeroter);
    }
  }
  const vide = (noeuds: Noeud[], mien: (rang: number) => boolean): boolean => noeuds.every(n =>
    n.genre === 'essai' ? !mien(n.rang) : n.genre === 'chaque' ? !n.rangs.some(mien) : n.genre === 'crochet' ? true
      : n.genre === 'bloc' ? vide(n.enfants, mien) : n.enfants.every(e => vide(e, mien)));
  function declarer(noeuds: Noeud[], mien: (rang: number) => boolean) {
    const appel = (f: unknown, args: Args) => (f as (...a: Args) => void)(...args);
    for (const n of noeuds) {
      if (n.genre === 'essai') { if (mien(n.rang)) appel(V.it, n.args); }
      else if (n.genre === 'chaque') { const cas = n.cas.filter((_, i) => mien(n.rangs[i])); if (cas.length) appel(V.it.each(cas), n.args); }
      else if (n.genre === 'crochet') appel(V[n.nom], n.args);
      else if (n.genre === 'bloc') { if (!vide(n.enfants, mien)) appel(V.describe, [...n.args.slice(0, -1), () => declarer(n.enfants, mien)]); }
      else {
        const gardes = n.enfants.map((e, i) => i).filter(i => !vide(n.enfants[i], mien));
        let k = 0;
        // vitest appelle le corps une fois par cas gardé, dans l'ordre
        if (gardes.length) appel(V.describe.each(gardes.map(i => n.cas[i])), [...n.args.slice(0, -1), () => declarer(n.enfants[gardes[k++]], mien)]);
      }
    }
  }

  /** Déclare à vitest les essais du morceau `part` (0 à `parts - 1`). Une fois par fichier, après le chargement du banc. */
  function jouer(part: number) {
    if (joue) throw new Error('tranches : `jouer` appelé deux fois');
    if (!Number.isInteger(part) || part < 0 || part >= parts) throw new Error(`tranches : morceau ${part} hors de 0 à ${parts - 1}`);
    lire(racine);
    joue = true;
    numeroter(racine);
    const debut = part ? coupes?.[part - 1] : 0, fin = coupes?.[part] ?? Infinity;
    const mien = coupes ? (rang: number) => rang >= debut! && rang < fin : (rang: number) => rang % parts === part;
    if (vide(racine, mien)) throw new Error(`tranches : aucun essai pour le morceau ${part} (${total} essais, ${parts} morceaux)`);
    declarer(racine, mien);
  }

  return {
    it: it as unknown as typeof vitest.it, test: it as unknown as typeof vitest.test, describe: describe as unknown as typeof vitest.describe,
    beforeAll: crochet('beforeAll') as typeof vitest.beforeAll, afterAll: crochet('afterAll') as typeof vitest.afterAll,
    beforeEach: crochet('beforeEach') as typeof vitest.beforeEach, afterEach: crochet('afterEach') as typeof vitest.afterEach,
    jouer,
  };
}
