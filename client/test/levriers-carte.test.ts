// T1372 : l'arrivée des lévriers avec la carte de résultat commune. Le guichet est le vrai (jeu/levriers-vue.ts), avec la vraie règle et la
// vraie bourse ; la page, la carte et le jeu autour sont factices.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as L from '@shared/levriers';
import { JEU, type Langue } from '../src/jeu/textes';
import { lire, type Options, type Resultat } from '../src/jeu/carte-resultat';
import { CLE_BOURSE, lireBourse, miser, regler } from '../src/jeu/levriers-bourse';

const h = await vi.hoisted(async () => {
  const garde = new Map<string, string>(), pages: any[] = [];
  const element = (): any => {
    const oreilles: Record<string, ((e: unknown) => void)[]> = {}, fils = new Map<string, any>(), cl = new Set<string>();
    const e: any = { id: '', style: {}, dataset: {}, innerHTML: '', textContent: '', disabled: false, classList: { add: (c: string) => cl.add(c), remove: (c: string) => cl.delete(c), toggle: (c: string, v?: boolean) => ((v ?? !cl.has(c)) ? cl.add(c) : cl.delete(c)), contains: (c: string) => cl.has(c) },
      setAttribute() {}, append() {}, remove() {}, addEventListener(n: string, f: (e: unknown) => void) { (oreilles[n] ??= []).push(f); }, get firstElementChild() { return element(); },
      querySelector(s: string) { if (!fils.has(s)) fils.set(s, element()); return fils.get(s); } };
    return e;
  };
  const g = globalThis as any;
  g.document = { createElement: () => element(), head: { append() {} }, body: { append(e: any) { pages.push(e); }, classList: element().classList }, documentElement: { lang: 'fr' } };
  g.localStorage = { getItem: (k: string) => garde.get(k) ?? null, setItem: (k: string, v: string) => { garde.set(k, v); } };
  return { garde, pages, fiches: [] as { r: Resultat; o: Options; maj: number; details: [number, string][]; ouverte: boolean }[], heure: 0, mode: 'foot', monde: {} as any, fermeture: null as null | (() => void) };
});
vi.mock('../src/jeu/monde', async () => {
  const THREE = await import('three');
  return Object.assign(h.monde, { camera: new THREE.PerspectiveCamera(), meBody: { down: 0, stag: 0 }, walker: { x: 0, y: 0, h: 0, vx: 0, vy: 0 } });
});
vi.mock('../src/jeu/levriers', async () => {
  const R = await import('@shared/levriers');
  const piste = { n: -1, cy: 0, t: 0, course: null as ReturnType<typeof R.ecrireCourse> | null, etats: Array.from({ length: R.N_CHIENS }, R.etatNeuf), poses: [], rang: Array.from({ length: R.N_CHIENS }, (_, i) => i) };
  return { piste, cynodromeOuvert: () => true, heureCourses: () => h.heure, duJour: (n: number) => n % 864 + 1, ecouter() {}, siFerme: (f: () => void) => { h.fermeture = f; },
    imageLevriers() { const n = R.numeroCourse(h.heure), cy = R.dansCycle(h.heure); if (piste.n !== n) { piste.n = n; piste.course = R.ecrireCourse(n); } piste.cy = cy; piste.t = R.tempsCourse(cy); for (let i = 0; i < R.N_CHIENS; i++) R.etatChien(piste.course!, i, cy, piste.etats[i]); } };
});
vi.mock('../src/jeu/carte-resultat', async vrai => ({ ...await vrai<object>(), montrerCarte: (r: Resultat, o: Options) => { const f = { r, o, maj: 0, details: [] as [number, string][], ouverte: true }; h.fiches.push(f); return { maj(q: Resultat) { f.r = q; f.maj++; }, detail(i: number, v: string) { f.details.push([i, v]); }, fermer() { f.ouverte = false; } }; } }));
vi.mock('../src/audio', () => ({ ding() {} }));
vi.mock('../src/decor/efface', () => ({ viserSujet() {} }));
vi.mock('../src/decor/levrier', () => ({ CASAQUES: Array.from({ length: 10 }, () => [0, 0]) }));
vi.mock('../src/decor/levriers', () => ({ css: () => '#000', SOL: 0 }));
vi.mock('../src/jeu/etat', () => ({ setAbri() {}, setVerrou() {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return h.mode; }, enEntree: () => false }));

const N = 17_000_000, debut = N * L.HORAIRE.cycle;
const a = L.arrivee(N), partants = L.partants(N);
const gagne = (mise: number) => Math.round(mise * partants[a[0]].gagnant);

/** La page neuve avec cette bourse gardée ; `aller` avance à la seconde `cy` de la course `n`. */
async function page(bourse: object | null = null) {
  vi.resetModules(); h.garde.clear(); h.fiches.length = 0; h.pages.length = 0; h.mode = 'foot'; if (bourse) h.garde.set(CLE_BOURSE, JSON.stringify(bourse));
  h.heure = debut + 1;
  const V = await import('../src/jeu/levriers-vue');
  const aller = (cy: number, n = N) => { h.heure = n * L.HORAIRE.cycle + cy; V.imageGuichet(); };
  aller(1); V.etatGuichet().entrer(); aller(2);
  const parier = (genre: L.Genre, chiens: number[]) => { const g = V.etatGuichet(); g.genrer(genre); for (const c of chiens) g.choisir(c); g.valider(); };
  /** Le panneau de l'arrivée, celui d'avant la carte. */
  const panneau = (): string => h.pages[0].querySelector('.lv-z').innerHTML;
  return { V, aller, parier, panneau };
}
const fiche = () => h.fiches[h.fiches.length - 1];
const ouvertes = () => h.fiches.filter(f => f.ouverte).length;

beforeEach(() => { h.garde.clear(); });

describe('arrivée des lévriers', () => {
  it('pari gagné : le gain de la course en grand, face à mon meilleur gain d’avant, sans record absolu', async () => {
    const p = await page({ solde: 200, paris: [], record: 12, courses: 3 });
    p.parier('gagnant', [a[0]]); p.parier('place', [a[9]]);
    p.aller(60); expect(h.fiches).toHaveLength(0);
    p.aller(L.RESULTAT + 0.1);
    const { r, o } = fiche();
    expect([r.mesure, r.sens, r.score, r.perso, r.absolu, r.echec]).toEqual(['points', 'haut', gagne(10), 12, 'perso', undefined]);
    expect(lire(r, 'fr')).toMatchObject({ etat: 'perso', titre: 'Record personnel !', phrase: `${gagne(10) - 12}\u00A0croquettes de mieux`, record: '12' });
    // rien de perdu : les trois premiers et leur cote, mes deux paris, ma bourse, la prochaine course
    const noms = r.classement!.map(x => x.nom), valeurs = r.classement!.map(x => x.valeur);
    expect(r.classement!.slice(0, 3).map(x => x.rang)).toEqual([1, 2, 3]);
    for (let i = 0; i < 3; i++) expect(noms[i]).toContain(L.ECURIE[partants[a[i]].chien].nom);
    expect(r.classement!.slice(3).map(x => x.rang)).toEqual([null, null]);
    expect(valeurs.slice(3)).toEqual([`+ ${gagne(10)}`, '− 10']);
    expect(r.classement!.map(x => !!x.moi)).toEqual([true, false, false, false, false]);
    expect(r.details!.map(d => d.valeur)).toEqual([`${180 + gagne(10)} croquettes`, `Prochaine course dans ${Math.ceil(L.HORAIRE.cycle - L.RESULTAT - 0.1)} s`]);
    // la carte remplace le panneau ; son seul bouton quitte
    expect(p.panneau()).toBe('');
    expect([o.compacte, o.boutons!.map(b => b.texte)]).toEqual([undefined, ['QUITTER']]);
    expect([ouvertes(), lireBourse(h.garde.get(CLE_BOURSE)!).record]).toEqual([1, gagne(10)]);
  });
  it('deux paris gagnants : leur somme se compare à une somme, pas au plus gros d’un seul pari', async () => {
    const p = await page();
    p.parier('gagnant', [a[0]]); p.parier('gagnant', [a[0]]);
    p.aller(L.RESULTAT + 0.1);
    expect([fiche().r.score, fiche().r.perso]).toEqual([2 * gagne(10), null]);
    expect(lire(fiche().r, 'fr').etat).toBe('premier');
    expect(lireBourse(h.garde.get(CLE_BOURSE)!).record).toBe(2 * gagne(10));
  });
  it('pari perdu : dit tel quel, jamais un record, même sans record d’avant', async () => {
    for (const [record, courses, perso] of [[0, 0, null], [0, 4, null], [55, 4, 55]] as const) {
      const p = await page({ solde: 200, paris: [], record, courses });
      p.parier('gagnant', [a[9]]); p.aller(L.RESULTAT + 0.1);
      const r = fiche().r;
      expect([r.score, r.perso, r.echec?.titre]).toEqual([null, perso, 'Raté pour cette fois.']);
      expect(lire(r, 'fr')).toMatchObject({ etat: 'rate', persoBattu: false, score: '–' });
    }
  });
  it('record non battu : il manque tant de croquettes', async () => {
    const p = await page({ solde: 200, paris: [], record: 100_000, courses: 9 });
    p.parier('gagnant', [a[0]]); p.aller(L.RESULTAT + 0.1);
    expect(lire(fiche().r, 'fr')).toMatchObject({ etat: 'loin', persoBattu: false, phrase: `Il te manque ${String(100_000 - gagne(10)).replace(/\B(?=(\d{3})+$)/g, '\u202F')}\u00A0croquettes` });
  });
  it('sans pari : pas de carte, l’arrivée comme avant', async () => {
    const p = await page();
    p.aller(L.RESULTAT + 0.1);
    expect(h.fiches).toHaveLength(0);
    expect(p.panneau()).toContain('Tu n\'avais rien misé.');
    expect(p.panneau()).toContain(L.ECURIE[partants[a[0]].chien].nom);
  });
  it('le délai coule chaque seconde dès l’ouverture, sans récrire la carte, qui se ferme à la course suivante', async () => {
    const p = await page();
    p.parier('gagnant', [a[0]]);
    p.aller(80.5); p.aller(81.5); p.aller(81.6); p.aller(82.5); p.aller(90.5);
    expect([fiche().maj, fiche().r.details![1].valeur]).toEqual([0, 'Prochaine course dans 20 s']);
    expect(fiche().details).toEqual([19, 18, 10].map(s => [1, `Prochaine course dans ${s} s`]));
    p.aller(99.9); expect(ouvertes()).toBe(1);
    p.aller(0.1, N + 1); expect([ouvertes(), h.fiches.length]).toEqual([0, 1]);
  });
  it('premier gain après des courses toutes perdues : « Premier record », sans « ancien record 0 » ni « première partie »', async () => {
    const p = await page({ solde: 200, paris: [], record: 0, courses: 4 });
    p.parier('gagnant', [a[0]]); p.aller(L.RESULTAT + 0.1);
    expect([fiche().r.perso, fiche().r.sansRecord]).toEqual([null, 'Pas encore de gain']);
    expect(lire(fiche().r, 'fr')).toMatchObject({ etat: 'premier', titre: 'Premier record !', record: '–' });
    // la toute première course reste une première partie
    const q = await page();
    q.parier('gagnant', [a[0]]); q.aller(L.RESULTAT + 0.1);
    expect(fiche().r.sansRecord).toBeUndefined();
  });
  it('une croquette au singulier, dans l’écart comme dans la bourse', async () => {
    for (const [record, phrase] of [[gagne(10) - 1, '1\u00A0croquette de mieux'], [gagne(10) + 1, 'Il te manque 1\u00A0croquette'], [gagne(10) + 2, 'Il te manque 2\u00A0croquettes']] as const) {
      const p = await page({ solde: 200, paris: [], record, courses: 3 });
      p.parier('gagnant', [a[0]]); p.aller(L.RESULTAT + 0.1);
      expect(lire(fiche().r, 'fr').phrase).toBe(phrase);
    }
    const p = await page({ solde: 11, paris: [], record: 0, courses: 1 });
    p.parier('gagnant', [a[9]]); p.aller(L.RESULTAT + 0.1);
    expect(fiche().r.details![0].valeur).toBe('1 croquette');
  });
  it('dix langues : le même mot dans l’écart et dans la bourse, au singulier comme au pluriel', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ru', 'ar', 'zh', 'hi'] as Langue[]) {
      const un = JEU.levUnite1[l], plus = JEU.levUnite[l];
      // en russe le nombre se détache (« Корм: 3 ») dans la bourse ; dans une phrase, « ед. корма » va avec tout nombre
      if (l !== 'ru') expect([JEU.levCroquette1[l], JEU.levCroquettes[l]], l).toEqual([`{n} ${un}`, `{n} ${plus}`]);
      if (['ru', 'ar', 'zh', 'hi'].includes(l)) expect(un, l).toBe(plus); else expect(un, l).not.toBe(plus);
      const r = (ecart: number): Resultat => ({ jeu: '', mesure: 'points', sens: 'haut', score: 100, absolu: 'perso', perso: 100 + ecart, unite: plus, unite1: un });
      expect(lire(r(1), l).phrase, l).toContain(`1\u00A0${un}`);
      expect(lire(r(3), l).phrase, l).toContain(`3\u00A0${plus}`);
    }
  });
  it('QUITTER, le bouton de la carte, l’esplanade fermée ou le départ du guichet la ferment ; revenu, je la retrouve avec le même record', async () => {
    const p = await page({ solde: 200, paris: [], record: 12, courses: 3 });
    p.parier('gagnant', [a[0]]); p.aller(L.RESULTAT + 0.1);
    for (const sortir of [() => p.V.quitter(), () => fiche().o.boutons![0].fait(), () => h.fermeture!(), () => { h.mode = 'car'; p.aller(86); h.mode = 'foot'; }]) {
      // un seul QUITTER à la fois : celui de l'écran s'efface tant que la carte porte le sien
      expect([ouvertes(), h.pages[0].classList.contains('lv-carte')]).toEqual([1, true]); sortir();
      expect(h.pages[0].classList.contains('lv-carte')).toBe(false);
      expect([ouvertes(), p.V.etatGuichet().dedans]).toEqual([0, false]);
      p.V.etatGuichet().entrer(); p.aller(87);
      expect([ouvertes(), fiche().r.perso]).toEqual([1, 12]);
    }
  });
});

describe('la bourse : le record est le plus gros gain d’une course', () => {
  it('une bourse d’avant reste lue telle quelle, et chaque course payée garde le record qu’elle avait à battre', () => {
    const b = lireBourse('{"solde":500,"paris":[],"record":40,"courses":2}');
    expect(b).toEqual({ solde: 500, paris: [], record: 40, courses: 2 });
    for (const n of [N, N + 1]) miser(b, { n, genre: 'gagnant', chiens: [L.arrivee(n)[0]], mise: 100 });
    const r = regler(b, (N + 2) * L.HORAIRE.cycle);
    expect(r.map(x => x.avant)).toEqual([40, Math.max(40, r[0].gain)]);
    expect([b.record, b.courses, b.paris]).toEqual([Math.max(40, r[0].gain, r[1].gain), 4, []]);
  });
});
