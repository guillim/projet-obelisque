// T186 (B319) : personne ne reste dans le camion à crêpes, dans l'ordre du jeu. Les vraies décisions de jeu/pnj.ts (file du camion et buts
// compris, qui donnent une consigne à qui passe près du camion), puis le pas des promeneurs avec l'escalade de jeu/escalade.ts, comme
// jeu/pas.ts. Le banc de chemin.test.ts, qui appelle stepPeds seul, ne voyait pas la panne.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inTruck, TRUCK, VENDOR, VENDOR_AREA } from '@shared/crepes';
import { knockPed, stepPeds } from '@shared/peds';
import type { PedGo } from '@shared/peds';

const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', async () => {
  const { mondeFactice } = await import('./monde-factice'), { makeCrepes } = await import('@shared/crepes'), M = mondeFactice();
  // moi loin du camion ; chacun sa silhouette : la règle des sosies n'écarte personne de la file
  return { ...M, crepes: makeCrepes(M.PED_AMB), cands: [], movers: [], spontRng: { r: 977, me: 0 }, crowdShown: M.PED_AMB, allCarStates: [], fleetModels: [], people: { ...M.people, silhouette: (k: number) => k } };
});
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, myState: () => 0 }));
// posing est une vraie table : les réactions y lisent qui fait un geste
vi.mock('../src/jeu/calins', () => ({ dropFriend: rien, leadOf: () => null, onHug: rien, ridOfKey: () => 0, posing: new Map() }));
vi.mock('../src/jeu/coups', async () => { const M = await import('../src/jeu/monde'); return { K_ME: -2, bodyOf: (k: number) => k < 0 ? M.meBody : M.peds[k], hugLulled: () => false, hugOfKey: (k: number) => k, remoteShielded: () => false, strike: rien, kickBy: rien, setAct: rien, pickKick: () => 0, pickPunch: () => 0, hitAct: () => 0, enLAir: rien, deLoin: () => 1, sonDe: () => 1 }; });
vi.mock('../src/jeu/plaquage', () => ({ npcDuo: () => false }));
vi.mock('../src/jeu/explosions', () => ({ horsService: () => false }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/foule', () => ({ promoGo: rien, promote: () => -1, enGeste: () => false }));
vi.mock('../src/jeu/emoticones', () => ({ npcDit: rien }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => false }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/audio', () => ({ ding: rien, whoosh: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendGuard: rien, sendState: rien, sendGrimpe: rien }));

const M = await import('../src/jeu/monde');
const { stepNpcs } = await import('../src/jeu/pnj');
const { grimpeurs, majEntour } = await import('../src/jeu/escalade');
const source = Object.values(import.meta.glob('../src/jeu/pas.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;

/** Un pas des promeneurs, dans l'ordre de jeu/pas.ts ; `ordre` : consigne imposée au promeneur i. */
function pas(i = -1, ordre: PedGo | null = null): void {
  majEntour(true); stepNpcs(); if (i >= 0) M.pedGo[i] = ordre;
  stepPeds(M.peds, [], M.DT, M.pedGo, M.world.props, M.PED_AMB, [], grimpeurs);
}
// file vidée entre les essais (T932 : un servi revient dès 30 s, le promeneur replacé pouvait y être resté)
beforeEach(() => { for (const p of M.peds) p.wait = 0; M.crepes.line.length = 0; });

describe('le camion à crêpes, dans l\'ordre du jeu', () => {
  it('jeu/pas.ts décide d\'abord (majEntour, stepNpcs), puis fait marcher', () => {
    const rang = (s: string) => { const k = source.search(new RegExp('^\\s*' + s, 'm')); expect(k, s).toBeGreaterThan(0); return k; };
    expect(rang('majEntour\\(')).toBeLessThan(rang('stepNpcs\\(')); expect(rang('stepNpcs\\(')).toBeLessThan(rang('stepPeds\\('));
  });
  // 34 et 18 : seul et meneur (T932 : 13 et 16 jouent des personnages) ; 23 : suiveur (la file ne le conduit pas) ; places de la relecture
  for (const [i, x, y] of [[34, 52.83, -40.78], [34, 52.83, -37.82], [18, 52.83, -40.78], [23, 52.83, -40.78]]) it(`promeneur ${i} posé en ${x}, ${y} : dehors en moins de 30 s, et il n'y revient pas`, () => {
    const p = M.peds[i];
    Object.assign(p.st, { x, y, vx: 0, vy: 0 }); p.wait = 0;
    // il ne refait pas la queue : servi au comptoir à la fin des 120 s, il serait à 2 m du camion sans que la sortie y soit pour rien
    M.crepes.cd[i] = 1e9;
    let dehors = -1, retours = 0;
    for (let n = 0; n < 120 * 60; n++) { pas(); const ici = inTruck(p.st.x, p.st.y); if (!ici && dehors < 0) dehors = n / 60; if (ici && dehors >= 0) retours++; }
    expect(dehors).toBeGreaterThan(0); expect(dehors).toBeLessThan(30); expect(retours).toBe(0);
    // sorti par la porte, puis loin du camion : le vendeur, lui, est resté à son poste
    expect(Math.hypot(p.st.x - TRUCK.x, p.st.y - TRUCK.y)).toBeGreaterThan(3.5);
    expect(inTruck(M.peds[VENDOR].st.x, M.peds[VENDOR].st.y)).toBe(true);
  });
  // devant la porte vers l'est (il repartait à l'ouest, puis à l'est), et une destination contre le comptoir (il montait et descendait au coin)
  for (const [x, y, tx, ty] of [[52.07, -36.43, 70, -40], [52.9, -43.6, 35, -40], [49.97, -36.1, 50.7, -39.1]]) it(`de ${x}, ${y} à ${tx}, ${ty} : il y va sans danser au coin du camion`, () => {
    const p = M.peds[34]; Object.assign(p.st, { x, y, vx: 0, vy: 0 }); Object.assign(p, { tx, ty, wait: 0 }); M.crepes.cd[34] = M.goals.cd[34] = 1e9; M.goals.kind[34] = 0; grimpeurs.via[34].length = 0; grimpeurs.passe[34] = false;
    const d = Math.hypot(tx - x, ty - y); let n = 0, recul = 0; while (n < 120 * 60 && Math.hypot(p.st.x - tx, p.st.y - ty) > 1 && p.tx === tx) { pas(); n++; recul = Math.max(recul, (x - p.st.x) * Math.sign(tx - x)); }
    expect(n / 60).toBeLessThan((d + 10) / p.speed + 1);
    // jamais du mauvais côté (0,6 m sinon) ; le long du comptoir, il contourne la file
    if (d > 10) expect(recul).toBeLessThan(0.2);
  });
  it('en courant tout droit sur la porte, un promeneur s\'arrête au seuil ; le vendeur sorti, lui, rentre à son poste', () => {
    const course = { dx: 0, dy: -1, speed: 3.6, grimpe: true }, porte = (TRUCK.door0 + TRUCK.door1) / 2, p = M.peds[34];
    Object.assign(p.st, { x: porte, y: TRUCK.y1 + 4, vx: 0, vy: 0 });
    let dedans = 0; for (let n = 0; n < 5 * 60; n++) { pas(34, course); if (inTruck(p.st.x, p.st.y)) dedans++; }
    expect(dedans).toBe(0); expect(p.st.y).toBeLessThan(TRUCK.y1 + 0.1);
    Object.assign(p.st, { x: 70, y: -40 });
    const v = M.peds[VENDOR]; Object.assign(v.st, { x: porte + 1, y: TRUCK.y1 + 3, vx: 0, vy: 0 });
    for (let n = 0; n < 30 * 60; n++) pas();
    expect(v.st.x).toBeGreaterThan(VENDOR_AREA[0] - 0.1); expect(v.st.x).toBeLessThan(VENDOR_AREA[1] + 0.1); expect(v.st.y).toBeLessThan(VENDOR_AREA[3] + 0.1);
  });
  it('où que se tienne le vendeur, qui est dedans en ressort, sans le traverser', () => {
    const v = M.peds[VENDOR], p = M.peds[34], [x0, x1, y0, y1] = VENDOR_AREA; let essais = 0, pire = 0, pres = 9;
    for (const vx of [x0, x1]) for (let k = 0; k <= 4; k++) for (const x of [52.03, 52.83]) for (const y of [-40.78, -39.4, -38.6, -37.83]) {
      const vy = y0 + (y1 - y0) * k / 4; if (Math.hypot(vx - x, vy - y) < 0.5) continue;
      Object.assign(v.st, { x: vx, y: vy, vx: 0, vy: 0 }); Object.assign(v, { tx: vx, ty: vy, wait: 3 });
      Object.assign(p.st, { x, y, vx: 0, vy: 0 }); Object.assign(p, { wait: 0, tx: 70, ty: -40, lull: 0 }); M.goals.cd[34] = 1e9; M.goals.kind[34] = 0;
      let n = 0; for (; n < 60 * 60 && inTruck(p.st.x, p.st.y); n++) { pas(); pres = Math.min(pres, Math.hypot(v.st.x - p.st.x, v.st.y - p.st.y)); }
      essais++; pire = Math.max(pire, n / 60);
    }
    expect(essais).toBeGreaterThan(50); expect(pire).toBeLessThan(25); expect(pres).toBeGreaterThan(0.4);
  });
  it('projeté dedans, il en ressort une fois relevé', () => {
    const p = M.peds[34]; Object.assign(p.st, { x: 52.1, y: TRUCK.y1 + 1.2, vx: 0, vy: 0 }); p.wait = 0;
    knockPed(p, 0, -5); let entre = false, n = 0;
    for (; n < 60 * 60; n++) { pas(); if (inTruck(p.st.x, p.st.y)) entre = true; else if (entre && p.down <= 0) break; }
    expect(entre).toBe(true); expect(n / 60).toBeLessThan(30);
  });
});
