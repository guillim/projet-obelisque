// B327 et B292 : jeu/coups.ts pour de vrai, le monde et le rendu remplacés.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePeds, type Ped } from '@shared/peds';

const h = vi.hoisted(() => ({ t: 10_000, mode: 'foot', smack: [] as number[], envoyes: [] as unknown[][], peds: [] as unknown[], pedSt: [] as unknown[],
  moi: {} as Record<string, unknown>, walker: {} as Record<string, number>, remotes: [] as Record<string, number>[], cars: [{ s: { x: 0, y: 0 } }] }));
vi.mock('../src/jeu/etat', () => ({ get nowMs() { return h.t; }, abri: false, shake: 0, setShake: () => {} }));
vi.mock('../src/jeu/monde', () => ({ el2: () => ({ classList: { add() {}, remove() {}, toggle() {} } }), get meBody() { return h.moi; }, minds: [], npcTrace: {}, PED_AMB: 0, PED_N: 4,
  get peds() { return h.peds; }, get pedSt() { return h.pedSt; }, shown: () => true, specPos: [], get walker() { return h.walker; }, cars: h.cars }));
vi.mock('../src/jeu/calins', () => ({ dropFriend: () => {}, hugged: new Map(), lulled: () => false, myHits: new Map(), PEDK: (i: number) => -1000 - i, remoteVisuals: new Map(), rescueMe: () => {}, RK: (id: number) => -10 - id }));
vi.mock('@shared/npc', async o => ({ ...await o<object>(), onPunched: () => {}, rally: () => {} }));
vi.mock('@shared/friend', () => ({ friendOf: () => false }));
vi.mock('../src/input', () => ({ releaseAll: () => {} }));
vi.mock('../src/audio', () => ({ thud: () => {}, smack: (v: number) => h.smack.push(v), whoosh: () => {} }));
vi.mock('../src/net', () => ({ net: { online: true, id: 7 }, sendKick: (...a: unknown[]) => h.envoyes.push(['pied', ...a]), sendPunch: (...a: unknown[]) => h.envoyes.push(['poing', ...a]),
  sendState: (s: unknown) => h.envoyes.push(['etat', s]), sendNpc: () => {} }));
vi.mock('../src/jeu/voiture', () => ({ driving: 0, get mode() { return h.mode; }, myState: () => h.walker.h }));
vi.mock('../src/jeu/plaquage', () => ({ canAct: () => true, duoOf: () => null }));
vi.mock('../src/jeu/pnj', () => ({ ouEst: () => null, npcReady: () => false }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: () => {} }));
vi.mock('../src/jeu/temoins', () => ({ coupVu: () => {} }));
vi.mock('../src/jeu/foule', () => ({ promoteFor: () => {}, specSkip: () => false, specSkipEnf: () => false }));
vi.mock('../src/jeu/foule-memoire', () => ({ reagirFoule: () => {} }));
vi.mock('../src/jeu/reseau', () => ({ get remotes() { return h.remotes; } }));

vi.mock('../src/jeu/escalade', () => ({ niveauDistant: () => true }));
vi.stubGlobal('requestAnimationFrame', () => 0);
import { deLoin, impacts, kick, K_ME, punch, receivePunch, stepImpacts } from '../src/jeu/coups';
import { net } from '../src/net';

let peds: Ped[];
// moi en (0, 30), tourné vers l'est ; les promeneurs loin, sauf ceux qu'un essai approche
beforeEach(() => {
  h.t += 10_000; h.mode = 'foot'; h.smack.length = h.envoyes.length = impacts.length = 0; h.remotes.length = 0;
  peds = makePeds(5); const moi = peds.pop()!;
  Object.assign(moi.st, { x: 0, y: 30, h: 0, vx: 0, vy: 0 }); h.moi = moi as never; h.walker = moi.st as never;
  peds.forEach((p, i) => Object.assign(p.st, { x: 40 + 3 * i, y: 30, h: 0, vx: 0, vy: 0 }));
  h.peds = peds; h.pedSt = peds.map(p => p.st);
});
const moi = () => h.moi as unknown as Ped;
/** Le promeneur 0, à `d` m derrière moi, me frappe dans le dos ; `apres` ms plus tard je suis remis. */
function frappeDansLeDos(d = 1, apres = 1000): void {
  Object.assign(peds[0].st, { x: -d, y: 30 }); receivePunch(0, K_ME, 1, 1, 0, 0); expect(h.walker.h).toBe(0);
  h.t += apres; moi().stag = 0; moi().pcd = moi().kcd = 0; moi().lock = 0; moi().lg.dur = 0;
}

describe('B327 : riposte après un coup dans le dos', () => {
  for (const [nom, coup] of [['poing', punch], ['pied', kick]] as const) it(`${nom} dans les 2 s : je me retourne et le coup porte`, () => {
    frappeDansLeDos(); coup();
    expect(Math.abs(h.walker.h)).toBeCloseTo(Math.PI, 6); expect(impacts).toMatchObject([{ from: K_ME, to: 0 }]);
    h.t = impacts[0].at; stepImpacts(); expect(peds[0].stag).toBeGreaterThan(0);
  });
  it('plus de 2 s après : je frappe droit devant', () => {
    frappeDansLeDos(1, 2100); punch(); expect(h.walker.h).toBe(0); expect(impacts).toEqual([]);
  });
  it('une autre cible devant moi : c\'est elle que je vise', () => {
    frappeDansLeDos(); Object.assign(peds[1].st, { x: 1.2, y: 30 }); punch();
    expect(h.walker.h).toBeCloseTo(0, 6); expect(impacts).toMatchObject([{ to: 1 }]);
  });
  it('hors de portée mais tout près (un coup de pied repousse loin) : je me tourne vers lui, coup dans le vide ; loin : rien', () => {
    frappeDansLeDos(3); punch(); expect(Math.abs(h.walker.h)).toBeCloseTo(Math.PI, 6); expect(impacts).toEqual([]);
    h.walker.h = 0; frappeDansLeDos(5); punch(); expect(h.walker.h).toBe(0);
  });
  it('lui à terre : je ne me retourne pas sur quelqu\'un de protégé', () => {
    frappeDansLeDos(); peds[0].lull = 3; punch(); expect(h.walker.h).toBe(0); expect(impacts).toEqual([]);
  });
  it('frappé par un autre joueur : je me retourne, mon cap part avant mon coup', () => {
    h.remotes.push({ id: 3, x: -1, y: 30, h: 0, m: 0, tilt: 0, fy: 0, z: 0 });
    (net as unknown as { onPunch: (...a: number[]) => void }).onPunch(3, 7, 1, 1, 0, 0);
    h.t += 1000; moi().stag = 0; moi().pcd = 0; punch();
    expect(Math.abs(h.walker.h)).toBeCloseTo(Math.PI, 6);
    expect(h.envoyes.map(e => e[0])).toEqual(['etat', 'poing']); expect(Math.abs(h.envoyes[0][1] as number)).toBeCloseTo(Math.PI, 6); expect(h.envoyes[1][1]).toBe(3);
  });
});

describe('B292 : le son d\'un coup entre d\'autres', () => {
  const place = (d: number) => Object.assign(peds[0].st, { x: d, y: 30 });
  it('plein de près, à moitié à mi-chemin, muet au loin ; au volant, depuis ma voiture', () => {
    place(2); expect(deLoin(0)).toBe(1); place(13.5); expect(deLoin(0)).toBeCloseTo(0.5, 2); place(30); expect(deLoin(0)).toBe(0);
    h.mode = 'car'; h.cars[0].s = { x: 30, y: 30 }; expect(deLoin(0)).toBe(1);
  });
  it('le coup porté entre deux promeneurs passe par cette distance ; le mien non', () => {
    place(30); receivePunch(1, 0, 1, 1, 0, 0); expect(h.smack).toEqual([0]);
    receivePunch(K_ME, 0, 1, 1, 0, 0); expect(h.smack[1]).toBeGreaterThan(0.7);
  });
});
