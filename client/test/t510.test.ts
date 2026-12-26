// T510 : intégration du biathlon et du patinage (jeu/stade.ts, jeu/noel.ts) : corps prêtés, traîneau, véhicules et pièces sur la piste, anneau.
import { describe, expect, it, vi } from 'vitest';
import { stepPeds } from '@shared/peds';
import { stepPied } from '@shared/escalade';
import { cerclesNoel, surGlace } from '@shared/noel';
import { STATICS, ouvrirZone, fermerZone, poserGlace, poserRelief, poserRonds, stepClosures } from '@shared/world';
import { boiteAire } from '@shared/zones';
import { AIRE_STADE, hauteur, sur } from '@shared/stade';
import { surPiste } from '@shared/vitesse';
import type { Factice } from './monde-factice';
const H = vi.hoisted(() => ({ noel: false, t: 0, mode: 'foot', x: 0, y: 0, av: 0 }));
const rien = vi.hoisted(() => () => {});
vi.hoisted(() => { const g = globalThis as any; g.addEventListener = () => {}; g.document = { getElementById: () => null, addEventListener() {}, createElement: () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, append() {}, addEventListener() {}, querySelector: () => null, getContext: () => null }), body: { append() {} }, head: { append() {} } }; });
vi.mock('../src/jeu/monde', async () => { const m: any = (await import('./monde-factice')).mondeFactice(); m.fx = { puff: () => {} }; m.wPrev = { x: 0, y: 0, h: 0 }; return new Proxy(m, { has: () => true, get: (o, k) => k === 'then' ? undefined : o[k as string] }); });
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, driving: 0, ajouterUsageMonter: rien, enEntree: () => false }));
vi.mock('../src/jeu/emoticones', () => ({ mainsSelfie: [], couperSelfie: () => {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false, posing: new Map(), PEDK: (i: number) => i, remoteVisuals: new Map() }));
vi.mock('../src/jeu/foule', () => ({ ecarterFoule: rien, nAbsents: () => 0 }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => H.noel, heureNoel: () => H.noel ? H.t : -1, heureTraineau: (t: number) => t + H.av, avancerTraineau: (s: number) => { H.av += s; }, betesNoel: () => null, cacher: rien, petites: rien }));
vi.mock('../src/equipement', () => ({ construireEquipement: function* () { return { objets: [], debut: rien, fin: rien, poser: rien }; } }));
vi.mock('../src/audio', () => new Proxy({}, { has: () => true, get: (_o, k) => (k === 'then' ? undefined : rien) }));
vi.mock('../src/jeu/foire', () => ({ setAilleurs: rien }));
vi.mock('../src/decor/efface', () => ({ viserSujet: rien }));
vi.mock('../src/audio-noel', () => ({ hohoho: rien }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false }));
vi.mock('../src/audio-foire', () => ({ cris: rien }));
vi.mock('../src/input', () => ({ look: { tapes: 0, dx: 0, dy: 0 }, readStick: () => ({ x: H.x, y: H.y }), touchesTenues: () => false }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));
const M = await import('../src/jeu/monde') as unknown as Factice & { walker: any; meBody: any; wPrev: any };
(M as any).walker ??= M.meBody.st;
const N = await import('../src/jeu/noel'), B = await import('../src/jeu/biathlon'), S = await import('../src/jeu/stade'), E = await import('../src/jeu/etat');
const { construireStade } = await import('../src/decor/stade');
const SOL = cerclesNoel().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'noel' }));
const GENE = STATICS.filter(s => (s.tag === 'edgelamp' || s.tag === 'balpost') && surPiste(s.x, s.y));
let solides: any[] = []; try { const g = construireStade({ facettes: [], lisses: [], lampes: [], lueurs: [] } as any); for (;;) { const r = g.next(); if (r.done) { solides = r.value.solides; break; } } } catch (e) { console.log('construireStade', String(e)); }
function noel(on: boolean) { if (on) { H.noel = true; poserGlace(surGlace); poserRelief(hauteur); ouvrirZone({ nom: 'stade', pietons: true, aire: AIRE_STADE.map(boiteAire), trottoirs: [], solides: solides.map(c => ({ kind: 'circle' as const, ...c, z: 3, tag: 'noel-stade' })) } as any, -1); poserRonds(GENE, false); STATICS.push(...SOL); N.entrerNoel(); for (let i = 0; i < 90; i++) stepClosures([], 1 / 60); }
  else { N.sortirNoel(); H.noel = false; fermerZone('stade', -1); poserRelief(null); poserGlace(null); poserRonds(GENE, true); for (const c of SOL) STATICS.splice(STATICS.indexOf(c), 1); } }
const pied: any = { conduit: false, gele: false, vol: rien, repousse: rien, percute: rien }, d = { x: 0, y: 0 };
function pas() { H.t += 1 / 60; E.setNowMs(H.t * 1000); for (let i = 0; i < M.PED_N; i++) M.pedGo[i] = null; N.patiner(); stepPeds(M.peds, [], 1 / 60, M.pedGo, M.world.props, M.PED_AMB, []);
  const w = M.walker; Object.assign(M.wPrev, { x: w.x, y: w.y, h: w.h }); if (H.mode === 'foot') { const slow = B.enTir() ? 0 : 1, fx = Math.cos(E.footYaw), fy = Math.sin(E.footYaw); const mx = (fx * H.y + fy * H.x) * slow, my = (fy * H.y - fx * H.x) * slow, L = (globalThis as any).libre, g = L ? true : S.guider(d); stepPied(M.meBody, false, g ? d.x : mx, g ? d.y : my, N.marche(), [], M.world.props, pied, 1 / 60); }
  N.retenir(); N.pasGlisse(); B.stepBiathlon(); S.pasStade(); }
const run = (s: number, f?: (k: number) => void | boolean) => { for (let k = 0; k < s * 60; k++) { if (f?.(k)) return k / 60; pas(); } return s; };
const pousse = () => { const r = N.rythme(); if (N.peutPousser() && r.s >= 0.8) N.pousser(); };
const va = (x: number, y: number) => Object.assign(M.walker, { x, y, vx: 0, vy: 0 });
Object.assign((M as unknown as { body: object }).body, { classList: { add: rien, remove: rien, toggle: rien }, dataset: {} });
const T = await import('../src/jeu/traineau'), I = await import('../src/input'), { setAbri } = await import('../src/jeu/etat');
const { CAR_SLOTS, COINS } = await import('@shared/proto'), { ANNEAU, lireRecords } = await import('@shared/stade'), { VENDOR } = await import('@shared/camion'), { HALTE } = await import('@shared/noel');
const surAnneau = (s: number) => sur(ANNEAU, s, { x: 0, y: 0, h: 0 });
const garer = (i: number, x: number, y: number) => Object.assign(M.cars[i].s, { x, y, h: 0, vx: 0, vy: 0 });
const ou = (i: number) => ({ x: M.cars[i].s.x, y: M.cars[i].s.y });

describe('T510 : adversaires et public', () => {
  it('ni la vendeuse ni un ami ne sont empruntés, et chacun retrouve sa place à l’abandon', () => {
    noel(true); try {
      va(0, 25); pas(); M.minds[3].fr = 1; const avant = M.peds.map(p => p.st.x); S.lancer(2); pas();
      expect(M.peds.filter((p, i) => i < M.PED_AMB && p.st.x > 107).length).toBe(21);
      expect(M.peds[VENDOR].st.x).toBeLessThan(107); expect(M.peds[3].st.x).toBeLessThan(107);
      S.abandonnerStade(); for (let i = 0; i < M.PED_AMB; i++) expect(Math.abs(M.peds[i].st.x - avant[i]), `${i}`).toBeLessThan(1);
    } finally { M.minds[3].fr = 0; S.abandonnerStade(); noel(false); }
  });
  it('tous amis : les sept adversaires ont quand même un corps', () => {
    noel(true); try { va(0, 25); pas(); for (let i = 0; i < M.PED_AMB; i++) M.minds[i].fr = 1; S.lancer(2); pas(); expect(M.peds.filter((p, i) => i < M.PED_AMB && p.st.x > 107).length).toBe(7); }
    finally { for (const m of M.minds) m.fr = 0; S.abandonnerStade(); noel(false); }
  });
});

describe('T510 : traîneau', () => {
  it('à bord, les tapes ne poussent pas et restent pour la vue ; on en descend sans élan', () => {
    noel(true); try {
      va(0, 25); N.chausser(2); run(1); setAbri(true); expect(N.peutPousser()).toBe(false);
      I.look.tapes = 1; N.pasGlisse(); expect(I.look.tapes).toBe(1); I.look.tapes = 0; setAbri(false);
      T.monterTraineau(); M.walker.vx = 6; T.quitterTraineau(); expect(Math.hypot(M.walker.vx, M.walker.vy)).toBe(0);
    } finally { setAbri(false); noel(false); }
  });
});

describe('T510 : patinoire dégagée', () => {
  it('une voiture laissée sur la piste ou à la halte rentre chez elle, et revient au retour', () => {
    garer(0, 19.2, 6); garer(1, HALTE.x, HALTE.y); garer(2, 60, -60);
    noel(true); expect(ou(0)).toEqual({ x: CAR_SLOTS[0][0], y: CAR_SLOTS[0][1] }); expect(ou(1)).toEqual({ x: CAR_SLOTS[1][0], y: CAR_SLOTS[1][1] }); expect(ou(2)).toEqual({ x: 60, y: -60 });
    N.retenir(); expect(ou(0).x).toBe(CAR_SLOTS[0][0]);
    noel(false); expect(ou(0)).toEqual({ x: 19.2, y: 6 }); expect(ou(1)).toEqual({ x: HALTE.x, y: HALTE.y });
  });
  it('lâchée là par un autre joueur, elle est rangée à son tour ; tant qu’il la conduit, on suit le serveur', () => {
    noel(true); try { M.cars[0].remote = true; garer(0, 19.2, 6); N.retenir(); expect(ou(0)).toEqual({ x: 19.2, y: 6 }); M.cars[0].remote = false; N.retenir(); expect(ou(0).x).toBe(CAR_SLOTS[0][0]); } finally { M.cars[0].remote = false; noel(false); }
  });
  it('les pièces de la piste sont cachées à Noël et reviennent', () => {
    const vu: [number, boolean][] = [], c = (M as unknown as { coins: { show(i: number, v: boolean): void } }).coins, avant = c.show; c.show = (i, v) => { vu.push([i, v]); };
    try { expect(N.pieceCachee(10)).toBe(false); noel(true); const sur = COINS.map((_, i) => i).filter(N.pieceCachee); expect(sur).toEqual([10, 11]); expect(vu).toEqual([[10, false], [11, false]]); vu.length = 0; noel(false); expect(vu).toEqual([[10, true], [11, true]]); }
    finally { c.show = avant; }
  });
  it('« à côté d’un véhicule gelé » suit les deux-roues où ils sont', () => {
    noel(true); try { va(0, 80); N.setDeuxRoues([{ x: 0, y: 81 }]); expect(N.presGelee()).toBe(true); N.setDeuxRoues([{ x: 0, y: 81, absente: true }]); expect(N.presGelee()).toBe(false); } finally { N.setDeuxRoues([]); noel(false); }
  });
});

describe('T510 : stade', () => {
  it('des records abîmés sont oubliés', () => {
    for (const t of [null, 'null', '12', '"a"', '{', '[]']) expect(lireRecords(t), String(t)).toEqual({});
    expect(lireRecords('{"a":null,"b":{"t":"x"},"c":{"t":3},"d":{"t":3,"passages":[1,null]},"e":{"t":3,"passages":[1],"place":2}}')).toEqual({ e: { t: 3, passages: [1], place: 2 } });
  });
  it('loin de l’anneau de pénalité, on y est remis', () => {
    noel(true); try {
      va(150, -25); N.chausser(2); S.lancer(0); H.y = 1;
      run(200, () => { pousse(); if (B.enTir() && B.T.cd <= 0) { B.T.az = 0.5; B.tirer(); } return S.etatStade().moi.ph === 'anneau'; });
      expect(S.etatStade().moi.ph).toBe('anneau'); H.y = 0; run(12, () => !S.etatStade().sortie);
      const d = () => { return Math.min(...Array.from({ length: 200 }, (_, k) => { const p = surAnneau(k * ANNEAU.L / 200); return Math.hypot(p.x - M.walker.x, p.y - M.walker.y); })); };
      const p = surAnneau(S.etatStade().moi.a); va(p.x + 14, p.y + 9); expect(d()).toBeGreaterThan(5); run(2.5); expect(d()).toBeLessThan(5);
    } finally { H.y = 0; S.abandonnerStade(); noel(false); }
  });
});
