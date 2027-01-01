// T1440 : les premiers pas d'un joueur neuf. Ordre, gestes déjà faits, lignes ignorées, interruptions, carte jamais ouverte, « Passer »,
// joueur qui a déjà joué, stockage bloqué. Sans page ni rendu.
/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATTENTE_CARTE_S, creerDebut, IGNOREE_S, LUE_S, OFFRE_S, SECRETS_S, type Ligne, type Vu } from '../src/jeu/debut-plan';
import { CLE_DEBUT, coupe, estNeuf } from '../src/jeu/debut-memoire';
import { JEU, type Langue } from '../src/jeu/textes';

const DT = 1 / 60;
function partie(depart: Partial<Vu> = {}) {
  const d = creerDebut(), vu: Vu = { dt: DT, marche: false, regard: 0, monte: false, carte: false, occupe: false, voitureLibre: () => true, offrePossible: () => false, ...depart };
  let l: Ligne | null = null;
  const passer = (s: number, change: Partial<Vu> = {}) => { Object.assign(vu, change); for (let i = 0; i < Math.round(s / DT); i++) l = d.pas(vu); return l; };
  /** Les lignes montrées, dans l'ordre, et le temps de chacune. */
  const suite = (s: number, change: Partial<Vu> = {}) => {
    Object.assign(vu, change);
    const vues: [Ligne, number][] = [];
    for (let i = 0; i < Math.round(s / DT); i++) { const x = d.pas(vu); if (!x) continue; if (vues[vues.length - 1]?.[0] !== x) vues.push([x, 0]); vues[vues.length - 1][1] += DT; }
    return vues;
  };
  return { d, vu, passer, suite };
}
const marcher = { marche: true, regard: 100 };

describe('premiers pas (T1440)', () => {
  it('chaque geste fait retire sa ligne et amène la suivante', () => {
    const { passer, d } = partie();
    expect(passer(1)).toBe('glisse');
    expect(passer(2, marcher)).toBe('monter');
    expect(passer(DT, { marche: false, monte: true })).toBeNull();
    expect(passer(1, { monte: false })).toBe('carte');
    expect(passer(DT, { carte: true })).toBe('secrets');
    expect(passer(SECRETS_S + 1)).toBeNull();
    passer(1, { carte: false });
    expect(d.fini).toBe(true);
  });
  it('marcher sans regarder, ou regarder sans marcher, ne suffit pas', () => {
    expect(partie().passer(3, { marche: true })).toBe('glisse');
    expect(partie().passer(3, { regard: 500 })).toBe('glisse');
  });
  it('une ligne ignorée s’efface au bout de 10 s, la carte jamais ouverte ne fait rien annoncer, et tout finit', () => {
    const { suite, d } = partie();
    const vues = suite(40);
    expect(vues.map(v => v[0])).toEqual(['glisse', 'monter', 'carte']);
    for (const [, s] of vues) expect(Math.abs(s - IGNOREE_S)).toBeLessThan(0.05);
    expect(d.fini).toBe(false);
    suite(ATTENTE_CARTE_S);
    expect(d.fini).toBe(true);
  });
  it('un geste déjà fait saute son étape', () => {
    expect(partie({ monte: true }).suite(25).map(v => v[0])).toEqual(['glisse', 'carte']);
    expect(partie({ carte: false }).suite(15, { ...marcher, monte: true }).map(v => v[0])).toEqual(['glisse', 'carte']);
  });
  it('la carte ouverte avant son tour : les « ? » tout de suite, puis la suite sans la ligne de la carte', () => {
    const { passer, suite } = partie();
    expect(passer(1, { carte: true })).toBe('secrets');
    passer(LUE_S, {});
    expect(suite(30, { carte: false }).map(v => v[0])).toEqual(['glisse', 'monter']);
    expect(passer(1, { carte: true })).toBeNull();
  });
  it('la carte refermée trop vite : la ligne des « ? » revient à la prochaine ouverture', () => {
    const { passer } = partie();
    passer(0.5, { carte: true });
    passer(1, { carte: false });
    expect(passer(1, { carte: true })).toBe('secrets');
  });
  it('la carte ouverte après les trois lignes : les « ? » sont dits alors', () => {
    const { suite, passer } = partie();
    suite(40);
    expect(passer(1, { carte: true })).toBe('secrets');
  });
  it('Grand Prix ouvert : carte jamais ouverte, l’offre suit la ligne de la carte ; sans réponse, « plus tard » au bout de 10 s', () => {
    const { suite, d } = partie({ offrePossible: () => true });
    const vues = suite(45);
    expect(vues.map(v => v[0])).toEqual(['glisse', 'monter', 'carte', 'offre']);
    expect(Math.abs(vues[3][1] - OFFRE_S)).toBeLessThan(0.05);
    expect(d.fini).toBe(true);
  });
  it('l’offre suit la lecture des « ? » ; la carte rouverte ou un écran pris l’attendent, « Passer » la refuse', () => {
    const { passer, d } = partie({ offrePossible: () => true });
    passer(1, { ...marcher, monte: true });
    expect(passer(LUE_S, { carte: true })).toBe('secrets');
    expect(passer(1, { carte: false })).toBe('offre');
    expect(passer(30, { occupe: true })).toBeNull();
    expect(passer(1, { occupe: false })).toBe('offre');
    expect(passer(1, { carte: true })).toBe('secrets');
    expect(passer(SECRETS_S, {})).toBeNull();
    expect(passer(1, { carte: false })).toBe('offre');
    d.passer();
    expect(passer(1)).toBeNull();
    expect(d.fini).toBe(true);
  });
  it('Grand Prix hors d’atteinte : aucune offre', () => {
    const { suite } = partie({ offrePossible: () => false });
    expect(suite(60).map(v => v[0])).not.toContain('offre');
  });
  it('sans voiture libre à côté, on passe à la carte ; la question n’est posée qu’une fois', () => {
    const libre = vi.fn(() => false);
    expect(partie({ voitureLibre: libre }).suite(25).map(v => v[0])).toEqual(['glisse', 'carte']);
    expect(libre).toHaveBeenCalledTimes(1);
  });
  it('un écran pris ailleurs cache la ligne et arrête son temps', () => {
    const { passer } = partie();
    passer(8);
    expect(passer(60, { occupe: true })).toBeNull();
    expect(passer(1, { occupe: false })).toBe('glisse');
    expect(passer(2)).toBe('monter');
  });
  it('« Passer » arrête tout', () => {
    const { passer, d } = partie();
    passer(1);
    d.passer();
    expect(d.fini).toBe(true);
    expect(passer(1, { carte: true })).toBeNull();
  });
});

const cles = (...k: string[]) => ({ length: k.length, key: (i: number) => k[i] ?? null });
function page(stockage: unknown, hash = '', search = '') {
  vi.resetModules();
  vi.stubGlobal('location', { hash, search });
  vi.stubGlobal('localStorage', stockage);
  return import('../src/jeu/debut-memoire');
}
describe('une seule fois (T1440)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('toute partie gardée sur ce téléphone vaut « déjà joué » ; les réglages de chargement non', () => {
    expect(estNeuf(cles())).toBe(true);
    expect(estNeuf(cles('obelisque.finesse', 'obelisque.charge', 'obelisque.leaderboard', 'autre'))).toBe(true);
    for (const k of ['lieu', 'name', 'jour', 'coins', 'tour', 'activites', 'arc.1', 'arc.vu', 'stade.2', 'gp.tour', 'pigeon', 'envois', 'cle', 'debut'])
      expect(estNeuf(cles('obelisque.finesse', 'obelisque.' + k)), k).toBe(false);
  });
  it('« #test » et le banc ne lisent ni n’écrivent', async () => {
    expect(coupe('#test', '')).toBe(true); expect(coupe('', '?bench')).toBe(true); expect(coupe('', '?debug')).toBe(false);
    for (const [h, q] of [['#test', ''], ['', '?bench']]) {
      const s = { length: 0, key: vi.fn(() => null), setItem: vi.fn() };
      const m = await page(s, h, q);
      m.noterDebut();
      expect(m.NEUF).toBe(false); expect(s.setItem).not.toHaveBeenCalled();
    }
  });
  it('téléphone neuf : noté, et plus jamais au chargement suivant', async () => {
    const t = new Map<string, string>(), s = { get length() { return t.size; }, key: (i: number) => [...t.keys()][i] ?? null, setItem: (k: string, v: string) => t.set(k, v) };
    const m = await page(s);
    expect(m.NEUF).toBe(true);
    m.noterDebut();
    expect([...t.keys()]).toEqual([CLE_DEBUT]);
    expect((await page(s)).NEUF).toBe(false);
  });
  it('stockage bloqué : montrés une fois, sans erreur', async () => {
    const bloque = () => { throw new Error('bloqué'); };
    const m = await page({ get length(): number { return bloque(); }, key: bloque, setItem: bloque });
    expect(m.NEUF).toBe(true);
    expect(() => m.noterDebut()).not.toThrow();
  });
  it('les textes ne disent ni lieu, ni monde, ni geste secret, et le nom du bouton reste une variable', () => {
    for (const l of Object.keys(JEU.debutSecrets) as Langue[]) {
      expect(JEU.debutSecrets[l]).toMatch(/[?？؟]/);
      expect(JEU.debutMonter[l]).toContain('{bouton}');
    }
    expect([JEU.debutGlisse.fr, JEU.debutMonter.fr, JEU.debutCarte.fr, JEU.debutSecrets.fr].join(' ')).not.toMatch(/passage|cabine|mosaïque|appui long|maintiens|téléport|Noël|Playa|Grand Prix/i);
  });
});
