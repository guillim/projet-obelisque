// T1253 : une arrestation debout au portillon (vraie chasse, vraie prise, vrais boutons du ski) annule la descente. Aucun navigateur : page et
// jeu factices autour de jeu/police.ts, police-chasse.ts, descente.ts et descente-vue.ts.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as W from '@shared/world';
import { boiteAire } from '@shared/zones';
import { versJeu } from '@shared/bosses';
import type { Options, Resultat } from '../src/jeu/carte-resultat';
import { PIED_BUTTE } from '@shared/comportements/police-butte';

const h = await vi.hoisted(async () => {
  const boutons = new Map<string, any>();
  const element = (): any => {
    const ecoute: Record<string, ((e: unknown) => void)[]> = {}, fils = new Map<string, any>();
    return { id: '', style: { display: '', setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {},
      addEventListener(n: string, f: (e: unknown) => void) { (ecoute[n] ??= []).push(f); }, appuyer() { for (const f of ecoute.pointerdown ?? []) f({ preventDefault() {}, pointerId: 1 }); },
      querySelector(s: string) { if (!fils.has(s)) fils.set(s, element()); return fils.get(s); }, querySelectorAll: () => [] };
  };
  const g = globalThis as any;
  g.document = { createElement: () => element(), head: { append() {} }, body: { append(e: any) { boutons.set(e.id, e); }, classList: { add() {}, remove() {}, toggle() {} } }, addEventListener() {}, hidden: false };
  g.addEventListener = () => {};
  return { boutons, jeu: { verrou: false, abri: false, surEpaule: true, effets: [] as string[], envoyes: 0 }, cartes: [] as { r: Resultat; o: Options; ouverte: boolean }[], monde: {} as any };
});

vi.mock('../src/jeu/monde', async () => {
  const THREE = await import('three'), { makeBody } = await import('@shared/peds'), { makeWalker } = await import('@shared/walker');
  const moi = makeBody(makeWalker(0, 0, 0)), peds = Array.from({ length: 12 }, () => makeBody(makeWalker(0, 0, 0)));
  Object.assign(h.monde, {
    DT: 1 / 60, SLOT_ME: 0, SLOT_PED: 1, meBody: moi, walker: moi.st, peds, pedVus: 12, shown: () => true, allCarStates: [], crepes: { hold: [] },
    minds: peds.map(() => ({ fr: 0, calm: false })), world: { props: [] as unknown[] }, camera: new THREE.PerspectiveCamera(), scene: new THREE.Scene(),
    people: { os: () => false, habiller() {} },
  });
  return h.monde;
});
vi.mock('../src/jeu/etat', () => ({ get abri() { return h.jeu.abri; }, footYaw: 0, setAbri: (v: boolean) => { h.jeu.abri = v; }, setVerrou: (v: boolean) => { h.jeu.verrou = v; } }));
vi.mock('../src/jeu/neige-butte', () => ({ neigeButte: { phase: 'hiver' }, enNeige: () => true, surEpaule: () => h.jeu.surEpaule, mettreSurEpaule: (v: boolean) => { h.jeu.surEpaule = v; }, arreterNeige: () => true, brancherNeige() {} }));
vi.mock('../src/jeu/neige-butte-vue', () => ({ libre: () => true }));
vi.mock('../src/jeu/police-habits', () => ({ HABIT: null, preparerHabits() {}, cacherHabits() {}, dessinerHabits() {}, montrerCarton: () => h.jeu.effets.push('carton'), retirerCarton() {}, noircir: (v: boolean) => { if (v) h.jeu.effets.push('fondu'); } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot' }));
vi.mock('../src/jeu/biathlon', () => ({ placer: (x: number, y: number, a: number) => { Object.assign(h.monde.walker, { x, y, h: a, vx: 0, vy: 0 }); } }));
vi.mock('../src/jeu/coups', () => ({ pedAct: [] }));
vi.mock('../src/jeu/plaquage', () => ({ duoArret() {}, duoRelache() {} }));
vi.mock('../src/jeu/records', () => ({ faceA: (_i: string, _t: number, trace: string | null) => { h.jeu.effets.push(`face ${h.jeu.envoyes}`); return trace ? { v: 5, nom: 'Léa' } : 'inconnu'; }, noter: (_i: string, _t: number, _tr: string | null, muet?: boolean) => { h.jeu.envoyes++; if (!muet) h.jeu.effets.push('pseudo'); }, envois: { relancer() { h.jeu.effets.push('pseudo'); } } }));
vi.mock('../src/jeu/carte-resultat', () => ({ montrerCarte: (r: Resultat, o: Options) => { h.cartes.push({ r, o, ouverte: true }); const c = h.cartes[h.cartes.length - 1]; return { maj() {}, fermer() { c.ouverte = false; } }; } }));
vi.mock('../src/jeu/langue', () => ({ bloc: (s: string) => s, t: (k: string) => k }));
vi.mock('../src/jeu/icones', () => ({ icone: () => '' }));
vi.mock('../src/audio', () => ({ coupDeSifflet() {}, slap() {}, thud() {}, tumble() {}, whoosh() {} }));
vi.mock('../src/audio-ski', () => ({ sonSki() {}, finSonSki() {}, reception() {} }));
vi.mock('../src/input', () => ({ readStick: () => ({ x: 0, y: 0 }), touchesTenues: () => false }));
vi.mock('../src/people', () => ({ LOOP_CLAP: 0 }));

const P = await import('../src/jeu/police'), V = await import('../src/jeu/descente-vue'), D = await import('../src/jeu/descente');
const porte = versJeu(D.PORTILLON.u, D.PORTILLON.v, { x: 0, y: 0 });
beforeAll(() => { W.ouvrirZone({ nom: 'essai-portillon', aire: [boiteAire([porte.x, porte.y, 400, 400])], solides: [], trottoirs: [] }, -2); });

const vu = (id: string) => h.boutons.get(id).style.display === 'flex';
const pas = () => { P.pasPoliceJeu(1 / 60); V.pasDescente(); };
/** Au portillon, skis aux pieds, puis un policier à 6 m qui me voit, et aucune place pour aller au sol. */
function arreter(): void {
  const me = h.monde.walker;
  P.arreterPolice(); D.sortir(); h.jeu.surEpaule = true; h.jeu.effets.length = 0; h.jeu.verrou = h.jeu.abri = false;
  h.monde.peds.forEach((p: any, i: number) => Object.assign(p.st, { x: porte.x - 60 + i, y: porte.y - 60, h: Math.PI, vx: 0, vy: 0 }));
  Object.assign(me, { x: porte.x, y: porte.y, h: 0 }); h.monde.world.props = [];
  expect(P.demarrerPolice(D.skiLance)).toBe(true);
  const c = P.chassePolice()!; c.regle.agents.forEach(a => { a.pause = 1e9; });
  expect(V.usageChausser.prend()).toBe(true);
  for (let i = 0; i < 90; i++) pas();
  expect(D.ski.etape).toBe('pret'); expect(vu('ski-elancer')).toBe(true);
  h.monde.world.props = [{ x: porte.x, y: porte.y, r: 5, l: 0, h: 0, down: false }];
  Object.assign(c.regle.agents[0].corps, { x: me.x - 6, y: me.y, h: 0 });
}
/** Jusqu'à la saisie, sans le pas de la descente qui la suit. */
function saisie(): void {
  const c = P.chassePolice()!;
  for (let i = 0; i < 900 && c.regle.prise.phase === 'aucune'; i++) { P.pasPoliceJeu(1 / 60); if (c.regle.prise.phase === 'aucune') V.pasDescente(); }
  expect(c.regle.prise.phase).toBe('saisie'); expect(c.regle.prise.debout).toBe(true);
  const m = h.monde.meBody; expect([m.down, m.stag, m.duo]).toEqual([0, 0, 0]);
}

describe('T1253 : arrestation debout au portillon', () => {
  it("S'ÉLANCER appuyé entre la saisie et le pas suivant : rien ne part", () => {
    arreter(); saisie();
    h.boutons.get('ski-elancer').appuyer();
    expect(D.ski.etape).not.toBe('depart');
  });
  it('la prise annule la descente, aucun bouton du ski, amende puis retour libre au pied de la butte', () => {
    arreter(); saisie();
    for (let i = 0; i < 1200 && P.chassePolice()!.regle.prise.phase !== 'aucune'; i++) {
      pas();
      expect(D.ski.etape).toBe('non');
      for (const id of ['ski-elancer', 'ski-absorber', 'ski-vue']) expect(vu(id)).toBe(false);
      if (P.chassePolice()!.regle.prise.phase !== 'aucune') { expect(h.jeu.verrou).toBe(true); expect(V.usageChausser.pret()).toBe(false); }
      h.boutons.get('ski-elancer').appuyer();
    }
    expect(P.chassePolice()!.regle.prise.phase).toBe('aucune');
    expect(h.jeu.effets).toEqual(['carton', 'fondu', 'pseudo']); expect(h.jeu.verrou).toBe(false); expect(h.jeu.surEpaule).toBe(true);
    expect([h.monde.walker.x, h.monde.walker.y]).toEqual([PIED_BUTTE.x, PIED_BUTTE.y]);
  });
});

describe('T1360 : la carte commune au bout de la descente', () => {
  it('vient après le ralenti, face au record d’avant ; le temps ne part qu’en la quittant ; REJOUER la ferme', () => {
    P.arreterPolice(); D.sortir(); Object.assign(h.jeu, { surEpaule: true, verrou: false, abri: false, envoyes: 0 }); h.jeu.effets.length = h.cartes.length = 0;
    h.monde.world.props = []; Object.assign(h.monde.walker, { x: porte.x, y: porte.y, h: 0, vx: 0, vy: 0 }); Object.assign(h.monde.meBody, { down: 0, stag: 0, duo: 0 });
    expect(V.usageChausser.prend()).toBe(true); for (let i = 0; i < 90; i++) pas();
    h.boutons.get('ski-elancer').appuyer();
    let n = 0; while (D.ski.etape !== 'ralenti' && n++ < 20_000) pas();
    expect(D.ski.etape).toBe('ralenti'); pas(); expect(h.cartes).toHaveLength(0);
    h.boutons.get('ski-passer').appuyer(); pas(); pas();
    expect(h.cartes).toHaveLength(1); const { r, o } = h.cartes[0], note = D.ski.note;
    expect([r.score, r.perso, r.sens, r.sceau!.texte]).toEqual([note.t, null, 'bas', String(note.total)]);
    expect(h.jeu.effets).toEqual(['face 0']); expect(h.jeu.envoyes).toBe(0);
    expect(o.boutons!.map(b => b.texte)).toEqual(['rejouerSki', 'quitter']); o.boutons![0].fait();
    expect([h.cartes[0].ouverte, h.jeu.envoyes, D.ski.etape]).toEqual([false, 1, 'pret']);
    // T1371 : le pseudo n'est demandé qu'en sortant, pas au portillon de la descente suivante
    for (let i = 0; i < 60; i++) pas(); expect(h.jeu.effets).toEqual(['face 0']); D.sortir(); pas(); pas(); expect(h.jeu.effets).toEqual(['face 0', 'pseudo']);
  }, 30_000);
});
