// L'agent au sifflet (T869a) : qui traverse à côté des bandes, qui roule sur le terre-plein, qui passe où il faut ; et sa propre contravention.
import { describe, expect, it } from 'vitest';
import { V_PIED, V_VOITURE, SOL_BANDES, SOL_CHAUSSEE } from '@shared/comportements/caracteres/etat';
import { AGENT, POSTES } from '@shared/comportements/caracteres/postes';
import { APAISE, ATTENTE, CIRCULE, LISIBLE, PRES, PROCES, RECUL, RELIT, SIFFLET } from '@shared/comportements/caracteres/agent';
import { solDe } from '@shared/comportements/caracteres/sol';
import { G } from '@shared/comportements/caracteres/textes';
import { surfaceAt } from '@shared/world';
import { banc } from './banc-caracteres';

/** Sur le terre-plein, à 4 m de lui ; la chaussée à côté des bandes ; les bandes. */
const TERRE = { x: -10, y: 33 }, FAUTE = { x: -28, y: 44 }, BANDES = { x: -28, y: 33 };
const neuf = () => banc(AGENT, -8, 36);
type B = ReturnType<typeof neuf>;
const va = (b: B, p: { x: number; y: number }) => b.va(p.x, p.y, 4);
/** Une faute, puis retour au calme. */
function faute(b: B): void { va(b, FAUTE); b.run(8); va(b, TERRE); b.run(9); }

it('les lieux de l\'essai sont ceux qu\'on dit', () => {
  expect(solDe(FAUTE.x, FAUTE.y)).toBe(SOL_CHAUSSEE); expect(solDe(BANDES.x, BANDES.y)).toBe(SOL_BANDES);
  for (const y of [RECUL.nord, RECUL.sud]) expect(solDe(RECUL.x, y)).toBe(SOL_CHAUSSEE);
  expect(surfaceAt(TERRE.x, TERRE.y)).toBe('island');
});
describe('il règle la circulation', () => {
  it('seul : de grands gestes, et la main qui arrête, sans un mot', () => {
    const b = neuf(); b.run(30);
    expect(b.gestes).toContain(G.CIRCULATION); expect(b.gestes).toContain(G.STOP); expect(b.dit).toEqual([]); expect(b.c.e).toBe(CIRCULE);
  });
  it('à côté des bandes : sifflet, « Et le passage ? », puis « Revenez. On recommence. »', () => {
    const b = neuf(); const n = b.c.klaxons;
    faute(b);
    expect(b.c.klaxons - n).toBeGreaterThan(0); expect(b.gestes).toContain(G.SIFFLE); expect(b.gestes).toContain(G.BANDES);
    expect(b.textes()).toEqual(['Et le passage ?']); expect(b.c.e).toBe(CIRCULE);
    faute(b);
    expect(b.textes()).toEqual(['Et le passage ?', 'Revenez. On recommence.']);
  });
  it('sifflet de loin, geste de près et de face : il vient à portée de lecture avant de montrer les bandes, et ne vous tourne pas le dos', () => {
    const b = neuf(); va(b, FAUTE); b.attend(() => b.c.geste === G.SIFFLE, 3); b.attend(() => b.c.geste === G.BANDES, ATTENTE + 1);
    const d = (): number => Math.hypot(b.p.st.x - b.e.x, b.p.st.y - b.e.y), ecart = (): number => { const a = Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x) - b.p.st.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
    expect(d()).toBeLessThanOrEqual(LISIBLE); let n = 0;
    b.attend(() => b.c.geste !== G.BANDES, 12, () => { if (n++ > 30 && b.c.geste === G.BANDES) expect(ecart()).toBeLessThan(0.45); }); expect(n).toBeGreaterThan(200);
  });
  // T980 : hors de portée de lecture au bout d'ATTENTE (milieu de la chaussée ouest : il bute au bord du terre-plein, à 14 m), il renonce
  it.each([['au milieu de la chaussée', -37.4, 42], ['parti plus loin pendant qu\'il vient', -34, 47]])('%s : sifflet, attente, pas de geste ni de phrase à %f m ; %f', (_n, x, y) => {
    const b = neuf(); va(b, { x: -28, y: 44 }); b.attend(() => b.c.geste === G.SIFFLE, 3); b.e.x = x; b.e.y = y;
    b.attend(() => b.c.e === CIRCULE, ATTENTE + 2, () => expect(b.c.geste).not.toBe(G.BANDES));
    b.run(12); expect(b.gestes).not.toContain(G.BANDES); expect(b.textes()).toEqual([]); expect(b.c.temps).toBe(0);
    // revenu à sa portée et reparti en faute, il la relève
    va(b, TERRE); b.run(9); faute(b); expect(b.textes()).toContain('Et le passage ?');
  });
  it('la troisième fois, hors de portée : ni carnet ni relecture de loin ; la suivante, il verbalise', () => {
    const b = neuf(); faute(b); faute(b); b.run(2); va(b, FAUTE); b.attend(() => b.c.e === PROCES, 3); b.e.x = -37.4; b.e.y = 42;
    b.attend(() => b.c.e === CIRCULE, ATTENTE + 2, () => expect(b.c.geste).not.toBe(G.PROCES));
    va(b, TERRE); b.run(9); va(b, FAUTE); b.attend(() => b.c.e === PROCES, 3); b.attend(() => b.c.geste === G.PROCES, 9);
  });
  it('en voiture loin de lui : la main qui arrête ne part pas à 20 m', () => {
    const b = neuf(); Object.assign(b.e, { x: -6, y: 57, vehicule: V_VOITURE }); b.run(ATTENTE + 4);
    expect(Math.hypot(b.p.st.x - b.e.x, b.p.st.y - b.e.y)).toBeGreaterThan(LISIBLE + 6);
    expect(b.gestes).toContain(G.SIFFLE); expect(b.textes()).toEqual([]); expect(b.c.e).toBe(CIRCULE);
  });
  it('planté au milieu une minute : un seul sifflet ; au ras du bord, aller-retour : pas une rafale', () => {
    const b = neuf(); va(b, FAUTE); b.run(60);
    expect(b.c.temps).toBe(1); expect(b.textes()).toEqual(['Et le passage ?']);
    const n = b.gestes.filter(g => g === G.SIFFLE).length; expect(n).toBe(1);
    // sorti une demi-seconde, rentré : il ne resiffle pas
    b.e.x = FAUTE.x; b.run(12); b.e.x = -23; b.run(0.5); b.e.x = FAUTE.x; b.run(1); expect(b.c.temps).toBe(1);
    for (let i = 0; i < 12; i++) { b.e.x = i % 2 ? -23 : FAUTE.x; b.run(0.4); }
    expect(b.gestes.filter(g => g === G.SIFFLE).length).toBeLessThan(3);
  });
  it('au loin, il ne voit rien', () => {
    const b = neuf(); b.e.x = -28; b.e.y = 75; b.run(5);
    expect(b.c.temps).toBe(0); expect(b.gestes).not.toContain(G.SIFFLE);
  });
  it('en voiture sur le terre-plein : la main, « C\'est un trottoir, ça ? » ; sur la chaussée : rien', () => {
    const route = neuf(); Object.assign(route.e, { x: -28, y: 44, vehicule: V_VOITURE }); route.run(6);
    expect(route.textes()).toEqual([]); expect(route.c.temps).toBe(0);
    const b = neuf(); Object.assign(b.e, { x: -6, y: 33, vehicule: V_VOITURE }); b.jeu = 9; b.run(8);
    expect(b.textes()).toEqual(['C\'est un trottoir, ça ?']); expect(b.gestes).toContain(G.STOP); expect(b.jeu).toBeGreaterThan(-0.05);
  });
  it('sur les bandes : il retient une file imaginaire, « Circulez ! », une fois par traversée', () => {
    const b = neuf(); va(b, BANDES); b.run(6); b.va(-40, 33, 2); b.run(4);
    expect(b.textes()).toEqual(['Circulez !']); expect(b.gestes.filter(g => g === G.FILE).length).toBe(1); expect(b.c.temps).toBe(0);
  });
});
describe('sa propre contravention', () => {
  it('la troisième fois : il la dresse, recule pour la relire, se siffle sur la chaussée, rentre et se calme', () => {
    const b = neuf(); faute(b); faute(b); va(b, FAUTE);
    b.attend(() => b.c.e === PROCES, 3);
    va(b, TERRE);
    b.attend(() => b.c.e === RELIT, 8);
    let sifflets = 0;
    b.attend(() => b.c.geste === G.POUR_MOI, 18, () => { sifflets = b.c.klaxons; });
    expect(solDe(b.p.st.x, b.p.st.y)).toBe(SOL_CHAUSSEE); expect(sifflets).toBeGreaterThan(0);
    // hors de la file des voitures, qui passent en x = -29
    expect(b.p.st.x).toBeGreaterThan(-28);
    b.va(-18, 39, 4); b.run(3); expect(b.textes()).toContain('C\'est pour moi.');
    b.attend(() => b.c.e === APAISE && !b.c.marche, 30);
    expect(Math.hypot(b.p.st.x - POSTES[AGENT].x, b.p.st.y - POSTES[AGENT].y)).toBeLessThan(0.6);
    const n = b.gestes.filter(g => g === G.SIFFLE).length; faute(b); expect(b.gestes.filter(g => g === G.SIFFLE).length).toBe(n);
  });
  it('avec la vraie circulation : aucune auto ne le frôle pendant qu\'il recule pour se relire', () => {
    const b = banc(AGENT, -8, 36, { trafic: true }); faute(b); faute(b); va(b, FAUTE); b.attend(() => b.c.e === PROCES, 3); va(b, TERRE);
    let auto = Infinity; const voir = (): void => { for (const a of b.ai) auto = Math.min(auto, Math.hypot(a.st.x - b.p.st.x, a.st.y - b.p.st.y)); };
    b.attend(() => b.c.e === APAISE, 30, voir);
    console.log(`agent : auto la plus proche à ${auto.toFixed(1)} m`);
    expect(auto).toBeGreaterThan(2);
  });
  it('empêché, il revient toujours : au plus 40 s après la troisième faute', () => {
    const b = neuf(); faute(b); faute(b); va(b, FAUTE); b.attend(() => b.c.e === RELIT, 8); va(b, TERRE);
    // retenu sur place : il n'atteint jamais son point
    const { x, y } = b.p.st;
    b.attend(() => b.c.e === APAISE, 30, () => { b.p.st.x = x; b.p.st.y = y; });
  });
});
describe('mêmes règles que tout le monde', () => {
  it('un coup : à terre, il se relève et reprend ; un câlin : il oublie', () => {
    const b = neuf(); faute(b); expect(b.c.temps).toBe(1);
    b.cogne(); b.run(14); expect(b.gestes).toContain(G.PROCES); expect(b.c.temps).toBe(1); expect(b.c.e).toBe(CIRCULE);
    b.enlace(); b.run(7); expect(b.c.temps).toBe(0); expect(b.gestes).toContain(G.STOP);
  });
  it('coupé en plein sifflet : il reprend de zéro, sans rester planté', () => {
    const b = neuf(); va(b, FAUTE); b.attend(() => b.c.e === SIFFLET, 3); b.cogne(); va(b, TERRE); b.run(20);
    expect(b.c.e).toBe(CIRCULE); expect(V_PIED).toBe(b.e.vehicule);
  });
});

describe('il vient à vous, et vous fait face', () => {
  /** Angle entre son corps et vous (rad). */
  const dos = (b: B): number => { const a = Math.atan2(b.e.y - b.p.st.y, b.e.x - b.p.st.x) - b.p.st.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
  const d = (b: B): number => Math.hypot(b.e.x - b.p.st.x, b.e.y - b.p.st.y);
  /** Jamais sur une chaussée hors des bandes. */
  const sec = (b: B): void => { expect(solDe(b.p.st.x, b.p.st.y)).not.toBe(SOL_CHAUSSEE); };
  it('troisième faute, à 17 m : il vient à 4 ou 5 m sans descendre, et verbalise tourné vers vous', () => {
    const b = neuf(); faute(b); faute(b); va(b, FAUTE); b.attend(() => b.c.e === PROCES, 3);
    b.attend(() => b.c.geste === G.PROCES, 9, () => sec(b));
    expect(d(b)).toBeLessThan(PRES + 1.5); expect(d(b)).toBeGreaterThan(PRES - 1.5);
    b.run(1.5, () => sec(b)); expect(dos(b)).toBeLessThan(0.5);
    b.attend(() => b.c.geste === G.POUR_MOI, 17); b.run(1.5);
    expect(dos(b)).toBeLessThan(0.5); expect(d(b)).toBeLessThan(8); expect(solDe(b.p.st.x, b.p.st.y)).toBe(SOL_CHAUSSEE);
  });
  it('vous sur les bandes : il peut s\'y engager, sans couper par la chaussée', () => {
    const b = neuf(); va(b, BANDES); let pres = 99; b.run(12, () => { sec(b); pres = Math.min(pres, d(b)); });
    expect(pres).toBeLessThan(PRES + 1.5);
  });
});
