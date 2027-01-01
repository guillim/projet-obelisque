// T1289 : sur la carte, « ? » à la place d'une activité tant qu'on n'y est pas entré ; la mémoire du téléphone ; l'arrivée au pied de l'Arc.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZONES } from '@shared/zones';
import { fermerZone, ouvrirZone } from '@shared/world';
// @ts-expect-error module JavaScript sans types
import { charger } from './lieu/monde.mjs';
import { CLE_RECORD_ARC, voieSous } from '@shared/arc';
import { EPREUVE_GP, type EpreuveRec } from '@shared/records';
import { creerEnvois } from '../src/jeu/envois';
import { coins, corps, decoder, cadrer, FLECHE, INCONNU, lieux, nomsCarte, ouvrir, placer, porteDe, ROND, SIGNES, surLieu, TEINTES, versNord, type Nom, type Pose } from '../src/jeu/carte-plan';
import { ACTIVITES, estActivite } from '../src/jeu/activites';
import { arrivee, butSous, type But } from '../src/jeu/teleport-plan';

const NOMS = { playa: 'Concorde Playa', patin: 'Concorde on Ice', course: 'Grand Prix', parachute: 'Base jump', pigeon: 'Pigeon parisien' } as const;
/** `match` (T1400) n'a pas de « ? » : le Parc des Princes est toujours nommé (carte.test.ts). */
const A_CARTE = ACTIVITES.filter(a => a !== 'match');
const activites = (N: readonly Nom[]) => N.filter(n => estActivite(n.signe));
const large = (n: Nom) => n.t.length * corps(n) * 0.58;
const ECRANS = [[568, 320], [667, 311], [667, 375], [844, 390], [932, 430]];

describe('ce que la carte écrit', () => {
  it('au départ : cinq « ? » sans nom, ni « tenu », et aucun de leurs noms nulle part', () => {
    const N = nomsCarte(lieux(ZONES), () => false), A = activites(N);
    expect(A.map(n => n.signe)).toEqual(A_CARTE);
    for (const n of A) expect([n.t, !!n.tenu]).toEqual(['', false]);
    expect(N.map(n => n.t).join(' ')).not.toMatch(/playa|on ice|grand prix|base jump|pigeon/i);
  });
  it.each(A_CARTE)('%s trouvée : elle seule prend son nom', a => {
    const A = activites(nomsCarte(lieux(ZONES), s => s === a));
    expect(A.filter(n => n.t).map(n => [n.signe, n.t])).toEqual([[a, NOMS[a]]]);
  });
  it('lieu de l\'Étoile fermé : pas de repère de l\'Arc, même trouvé ; les quatre autres restent', () => {
    const L = lieux(ZONES, z => z.nom !== 'etoile');
    for (const t of [true, false]) expect(activites(nomsCarte(L, () => t)).map(n => n.signe)).toEqual(['playa', 'patin', 'course', 'pigeon']);
  });
  it('un signe et une teinte à part pour l\'Arc ; le « ? » a son tracé', () => {
    expect(SIGNES.parachute).toBeTruthy(); expect(SIGNES.parachute).not.toBe(SIGNES.arc); expect(INCONNU).toBeTruthy();
    expect(new Set(A_CARTE.map(a => TEINTES[a])).size).toBe(5);
  });
});

describe('les places sur la carte', () => {
  const sansArc = ZONES.map(z => ({ ...z, carte: { ...z.carte, reperes: (z.carte.reperes ?? []).filter(r => r[0] !== 'parachute') } }));
  it.each(ECRANS)('(%i × %i) : les autres repères ne bougent pas, les « ? » ont leur rond sans se toucher', (w, h) => {
    const L = lieux(ZONES), gene = (e: number, n: number) => surLieu(L, e, n), pts = L.flatMap(l => l.boites.flatMap(coins));
    for (const moi of [[0, 0], versNord(-2085, -40)] as const) {
      const v = ouvrir(pts, nomsCarte(L, () => true), [...moi], w, h, large, gene);
      const poser = (N: Nom[]) => placer(N, v, large, new Map(), gene, [[moi[0] * v.k, -moi[1] * v.k, FLECHE]]);
      const ronds = (P: Pose[]) => Object.fromEntries(P.filter(p => p.r && !(p.nom.signe === 'parachute')).map(p => [p.nom.signe! + p.nom.p, p.r!.map(Math.round)]));
      // avant T1289 : sans repère de l'Arc, les trois noms écrits
      const avant = poser(nomsCarte(lieux(sansArc), () => true)), inconnu = poser(nomsCarte(L, () => false));
      expect(ronds(inconnu)).toEqual(ronds(avant)); expect(ronds(poser(nomsCarte(L, () => true)))).toEqual(ronds(avant));
      const villes = (P: Pose[]) => P.filter(p => !p.nom.signe && !p.nom.gris).map(p => [p.nom.t, Math.round(p.x), Math.round(p.y)]);
      expect(villes(inconnu)).toEqual(villes(avant));
      const R = inconnu.filter(p => p.r), Q = R.filter(p => estActivite(p.nom.signe));
      expect(Q.map(p => p.nom.signe).sort()).toEqual([...A_CARTE].sort());
      for (const p of Q) { expect([p.c, p.w]).toEqual([-1, 0]); for (const o of R) if (o !== p) expect(Math.hypot(p.r![0] - o.r![0], p.r![1] - o.r![1]), o.nom.t).toBeGreaterThanOrEqual(2 * ROND); }
    }
    // tout Paris : ni rond ni nom d'activité, le Parc des Princes seul
    expect(placer(nomsCarte(L, () => true), cadrer(decoder('contour')[0], w, h, [12, 12, 12, 12]), large, new Map(), () => false, [], true).filter(p => p.r).map(p => p.nom.signe)).toEqual(['parc']);
  });
});

describe('l\'appui long', () => {
  const sur = (signe: string, t: string) => butSous({ e: 0, n: 0, x: 0, y: 0, k: 1, L: lieux(ZONES), poses: [{ nom: { t, signe, p: [0, 0], demi: 0 }, x: 0, y: 0, w: 0, c: -1, r: [0, 0] }] }, [], 0)!;
  it.each(A_CARTE)('%s : le même but sous « ? », sans dire le nom', a => {
    expect(sur(a, '')).toEqual({ t: '?', ...porteDe(a)!, porte: true, loin: 4 }); expect(sur(a, NOMS[a]).t).toBe(NOMS[a]);
  });
  it('l\'Arc : on arrive au pied, face au mur, ESCALADER offert, là où le repère est dessiné', async () => {
    const Z = ZONES.find(z => z.nom === 'etoile')!, { paquet } = await charger('etoile'), but: But = { t: '?', ...porteDe('parachute')!, porte: true, loin: 4 };
    // le lieu ouvert avec ses vrais solides, comme à l'arrivée d'un saut
    ouvrirZone(paquet.sim, Z.porte);
    const p = arrivee(but, [])!; fermerZone(Z.nom, Z.porte);
    expect(Math.hypot(p.x - but.x, p.y - but.y)).toBeLessThan(0.01); expect(voieSous(p.x, p.y, p.h)).toBe(0);
    const n = activites(nomsCarte(lieux(ZONES), () => true)).find(q => q.signe === 'parachute')!, [e, m] = versNord(p.x, p.y);
    expect(Math.hypot(n.p[0] - e, n.p[1] - m)).toBeLessThan(0.1);
  });
});

/** La file telle que le jeu l'écrit (envois.ts) : un temps couru sans pseudo, donc resté sur le téléphone. */
function enAttente(id: EpreuveRec): string {
  const m = new Map<string, string>();
  const envois = creerEnvois({ api: 'http://essai', memoire: { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } }, aller: () => Promise.reject(new Error('hors ligne')), version: 'essai', alea: n => new Uint8Array(n), plusTard() {}, demander() {}, reserve() {}, refuse() {} });
  envois.noter(id, 200, 'trace', true);
  return m.get('obelisque.envois')!;
}
describe('la mémoire du téléphone', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const monter = async (garde: Record<string, string> = {}, { bloque = false, hash = '', search = '' } = {}) => {
    const m = new Map(Object.entries(garde)), refus = () => { throw new Error('bloqué'); };
    vi.resetModules();
    vi.stubGlobal('location', { hash, search });
    vi.stubGlobal('localStorage', bloque ? { getItem: refus, setItem: refus } : { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
    const A = await import('../src/jeu/activites');
    return { A, m, vues: () => ACTIVITES.filter(a => A.aTrouve(a)) };
  };
  it('rien au départ ; trouvée, gardée d\'une page à l\'autre, et dite une seule fois', async () => {
    const un = await monter(); expect(un.vues()).toEqual([]);
    let n = 0; un.A.aLaDecouverte.push(() => n++); un.A.trouver('patin'); un.A.trouver('patin');
    expect([n, un.m.get('obelisque.activites')]).toEqual([1, 'patin']);
    expect((await monter(Object.fromEntries(un.m))).vues()).toEqual(['patin']);
  });
  it.each([['{', []], ['null', []], ['42', []], ['["playa"]', ['playa']], ['playa,ski zzz\u0000course', ['playa', 'course']]])('valeur abîmée %j : lue sans erreur', async (v, attendu) => {
    expect((await monter({ 'obelisque.activites': v, 'obelisque.envois': v, 'obelisque.stade.2': v, [CLE_RECORD_ARC]: v, 'obelisque.arc.vu': 'x' })).vues()).toEqual(attendu);
  });
  it('stockage bloqué : la mémoire de la session', async () => {
    const { A, vues } = await monter({}, { bloque: true }); expect(vues()).toEqual([]); A.trouver('course'); expect(vues()).toEqual(['course']);
  });
  it.each([['#test', ''], ['', '?bench']])('page %s%s : ni lue ni écrite', async (hash, search) => {
    const { A, m, vues } = await monter({ 'obelisque.activites': 'playa', 'obelisque.arc.vu': '3' }, { hash, search });
    expect(vues()).toEqual([]); A.trouver('patin'); expect([vues(), m.get('obelisque.activites')]).toEqual([['patin'], 'playa']);
  });
  it.each<[string, Record<string, string>, string[]]>([
    ['aide du mur lue', { 'obelisque.arc.vu': '1' }, ['parachute']],
    ['record de l\'Arc', { [CLE_RECORD_ARC]: '{"hauteur":9.5,"montee":40}' }, ['parachute']],
    ['montée sans saut réussi', { [CLE_RECORD_ARC]: '{"hauteur":0,"montee":52}' }, ['parachute']],
    ['record d\'hiver', { 'obelisque.stade.2': '{"sprint":{"t":200,"passages":[50]}}' }, ['patin']],
    ['temps du Grand Prix en attente', { 'obelisque.envois': enAttente(EPREUVE_GP) }, ['course']],
    ['temps d\'un ancien tracé du Grand Prix', { 'obelisque.envois': '{"gp-1234-56":{"s":90,"tr":"x","v":"1"}}' }, ['course']],
    ['temps d\'hiver en attente', { 'obelisque.envois': enAttente('groupe') }, ['patin']],
    ['temps de patinage de vitesse en attente', { 'obelisque.envois': enAttente('vitesse') }, ['patin']],
    ['un tour de la place et les étoiles ne disent rien', { 'obelisque.tour': '40', 'obelisque.coins': '60', 'obelisque.envois': '{"tour":{"s":40}}', 'obelisque.bosses.1': '{"t":30}' }, []],
  ])('joueur d\'avant : %s', async (_c, garde, attendu) => {
    const { m, vues } = await monter(garde); expect(vues()).toEqual(attendu);
    // noté à la lecture : la file des envois se vide ensuite
    expect(m.get('obelisque.activites')).toBe(attendu.length ? attendu.join(' ') : undefined);
  });
});
