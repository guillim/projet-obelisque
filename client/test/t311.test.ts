// T311 : des promeneurs vont se joindre au public du concert, et les initiatives spontanées prennent aussi des spectateurs. Les vrais modules
// jeu/pnj.ts et jeu/foule.ts avec la vraie foule, dans l'ordre de jeu/pas.ts (pensées, promeneurs, foule).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auPublic, K_CONCERT, makeGoals, stepGoals } from '@shared/but';
import { A_HUG, chase, makeMind, voieNette } from '@shared/npc';
import { SPEC_N, STAGE, STAGE_FRONT } from '@shared/concert';
import { knockPed, stepPeds, zoneAt } from '@shared/peds';
import { staticGap, STATICS, surfaceAt } from '@shared/world';
import { poserFestival } from '@shared/festival';
import { poserCube } from '@shared/cube';
import type { Factice } from './monde-factice';

const rien = vi.hoisted(() => () => {});
const H = vi.hoisted(() => ({ noel: false, calins: [] as [number, number][] }));
vi.mock('../src/jeu/monde', async () => {
  const { mondeFactice } = await import('./monde-factice'), { makeCrepes } = await import('@shared/crepes'), M = mondeFactice();
  return { ...M, crepes: makeCrepes(M.PED_AMB), cands: [], movers: [], spontRng: { r: 977, me: 0 }, allCarStates: [], fleetModels: [], people: { ...M.people, silhouette: (k: number) => k } };
});
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: 0, myState: () => 0 }));
vi.mock('../src/jeu/calins', () => ({ dropFriend: rien, leadOf: () => null, onHug: (a: number, b: number) => { H.calins.push([a, b]); }, ridOfKey: () => 0, posing: new Map(), PEDK: (i: number) => i }));
vi.mock('../src/jeu/coups', async () => {
const M = await import('../src/jeu/monde'); return { K_ME: -2, pedAct: new Array(64).fill(-1), impacts: [], bodyOf: (k: number) => k < 0 ? M.meBody : M.peds[k], hugLulled: () => false, hugOfKey: (k: number) => k, remoteShielded: () => false, strike: rien, kickBy: rien, pickKick: () => 0, pickPunch: () => 0, setAct: rien, hitAct: () => 0, bouscule: rien, enLAir: () => false, deLoin: () => 1, sonDe: () => 1 }; });
vi.mock('../src/jeu/plaquage', () => ({ npcDuo: () => false }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien, npcDit: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/emoticones', () => ({ npcDit: rien }));
vi.mock('../src/jeu/explosions', () => ({ horsService: () => false, obstacle: rien }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false }));
vi.mock('../src/decor/noel', () => ({ enNoel: () => H.noel }));
vi.mock('../src/densite', () => ({ fleeBonus: () => 0 }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/audio', () => ({ ding: rien, whoosh: rien, thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendGuard: rien, sendState: rien, sendGrimpe: rien }));

// T311_LONG=1 : 20 minutes sur cinq graines (mesure) ; sinon 5 minutes sur une
const LONG = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T311_LONG, DUREE = LONG ? 1200 : 300, GRAINES = LONG ? 5 : 1;
const M = await import('../src/jeu/monde') as unknown as Factice & { goals: ReturnType<typeof makeGoals>; spontRng: { r: number; me: number }; meBody: Factice['meBody']; crepes: { line: number[] } };
const { stepNpcs } = await import('../src/jeu/pnj');
const { promote, stepConcert } = await import('../src/jeu/foule');
M.goals.public = M.crowd;
const G = M.goals, c = M.crowd, walker = M.meBody.st;

function pas(): void { stepNpcs(); stepPeds(M.peds, [], M.DT, M.pedGo, M.world.props, M.PED_AMB, []); stepConcert(); }
const dort = (s: number) => { for (let k = 0; k < s * 60; k++) pas(); };
/** Fait tourner jusqu'à ce que f soit vrai ; rend le temps écoulé (s), ou -1. */
function jusqua(f: () => boolean, max: number): number { for (let k = 0; k < max * 60; k++) { if (f()) return k / 60; pas(); } return -1; }
const enRoute = () => { for (let i = 0; i < M.PED_AMB; i++) if (G.kind[i] === K_CONCERT && !auPublic(G, i) && G.t[i] > 0) return i; return -1; };
const arrive = () => { for (let i = 0; i < M.PED_AMB; i++) if (auPublic(G, i)) return i; return -1; };
const loinDesSpectateurs = (i: number) => { let d = 9; for (let j = 0; j < SPEC_N; j++) if (!c.out[j]) d = Math.min(d, Math.hypot(c.hx[j] - M.pedSt[i].x, c.hy[j] - M.pedSt[i].y)); return d; };
/** Graine d'une partie : d'autres tirages de buts et d'initiatives. */
const graine = (n: number) => { G.r = 5151 + n * 977; M.spontRng.r = 977 + n * 7919; M.spontRng.me = 0; };
beforeEach(() => { H.calins.length = 0; H.noel = false; walker.x = -60; walker.y = -100; });

describe('un promeneur rejoint le public, puis en repart (T311)', () => {
  it(`${DUREE / 60} minutes sur ${GRAINES} graines : ils arrivent et repartent, trois au plus, sans traverser le public, personne coincé`, () => {
    for (let g = 0; g < GRAINES; g++) {
      graine(g);
      const depuis = new Float64Array(M.PED_AMB), dehors = new Float64Array(M.PED_AMB), etait = new Uint8Array(M.PED_AMB), prise = new Float64Array(M.PROMO_N);
      let departs = 0, arrivees = 0, fins = 0, maxi = 0, dansLePublic = 9, pire = 0, pireDehors = 0, pireSorti = 0, calinsPublic = 0, sortis = 0;
      for (let k = 0; k < DUREE * 60; k++) {
        pas();
        let n = 0;
        for (let i = 0; i < M.PED_AMB; i++) {
          const on = G.kind[i] === K_CONCERT ? auPublic(G, i) ? 2 : 1 : 0, s = M.pedSt[i];
          if (on) { n++; depuis[i] += M.DT; pire = Math.max(pire, depuis[i]); if (etait[i] === 0) departs++; if (on === 2 && etait[i] !== 2) arrivees++; dansLePublic = Math.min(dansLePublic, loinDesSpectateurs(i)); }
          else { if (etait[i] !== 0) fins++; depuis[i] = 0; }
          etait[i] = on;
          dehors[i] = G.kind[i] !== K_CONCERT && zoneAt(s.x, s.y) < 0 && surfaceAt(s.x, s.y) !== 'road' && Math.hypot(s.x - STAGE.x, s.y - STAGE_FRONT) < 25 ? dehors[i] + M.DT : 0;
          pireDehors = Math.max(pireDehors, dehors[i]);
        }
        maxi = Math.max(maxi, n);
        sortis = Math.max(sortis, M.promo.filter(q => q >= 0).length);
        for (let p = 0; p < M.PROMO_N; p++) { prise[p] = M.promo[p] >= 0 ? prise[p] + M.DT : 0; pireSorti = Math.max(pireSorti, prise[p]); }
        for (const [a, b] of H.calins) if (a >= M.PED_AMB || b >= M.PED_AMB) calinsPublic++;
        H.calins.length = 0;
      }
      console.log(`graine ${g} : par minute, départs ${(departs / (DUREE / 60)).toFixed(2)}, arrivées ${(arrivees / (DUREE / 60)).toFixed(2)}, câlins avec le public ${(calinsPublic / (DUREE / 60)).toFixed(2)} ; au plus ${maxi} ; place du plus proche ${dansLePublic.toFixed(2)} m ; but le plus long ${pire.toFixed(0)} s ; resté hors zone ${pireDehors.toFixed(0)} s ; sorti de la foule ${pireSorti.toFixed(0)} s`);
      expect(arrivees).toBeGreaterThan(DUREE / 150); expect(sortis).toBeLessThanOrEqual(5); expect(fins).toBeGreaterThan(departs - 4); expect(maxi).toBeLessThanOrEqual(3);
      expect(dansLePublic).toBeGreaterThan(0.45); expect(pire).toBeLessThan(170); expect(pireDehors).toBeLessThan(90);
      expect(calinsPublic).toBeGreaterThan(DUREE / 120); expect(pireSorti).toBeLessThan(45);
    }
  }, 600_000);
});

const depart = M.pedSt.map(q => ({ x: q.x, y: q.y }));
/** Tout le monde à sa place de départ, debout, sans but, la foule entière. */
function raz(): void {
  for (let i = 0; i < M.PED_AMB; i++) { const p = M.peds[i]; Object.assign(p.st, depart[i], { vx: 0, vy: 0 }); Object.assign(p, { down: 0, stag: 0, lull: 0, tk: 0, tilt: 0, z: 0 }); G.kind[i] = 0; }
  for (let i = 0; i < c.n; i++) { c.ox[i] = c.oy[i] = 0; c.act[i] = c.out[i] = 0; } M.promo.fill(-1);
}
describe('les cas limites (T311)', () => {
  it('pas de place libre : personne n\'y va ; une place libérée, on y va', () => {
    // vingt-quatre spectateurs tenus sur l'arc des places : plus une seule à 0,75 m de libre
    const ox = c.ox.slice(), oy = c.oy.slice(), buts = makeGoals(M.PED_AMB), go = new Array(M.PED_N).fill(null);
    let k = 0;
    for (const r of [8.75, 9.25]) for (let a = -1.26; a <= 1.26; a += 0.075, k++) { c.ox[k] = STAGE.x + Math.sin(a) * r - c.hx[k]; c.oy[k] = STAGE_FRONT + Math.cos(a) * r - c.hy[k]; }
    buts.public = c;
    const essais = () => { let n = 0; for (let t = 0; t < 4000; t++) { buts.cd.fill(0); stepGoals(buts, M.peds, M.PED_AMB, go.fill(null), [], M.DT); for (let i = 0; i < M.PED_AMB; i++) if (buts.kind[i] === K_CONCERT) n++; buts.kind.fill(0); } return n; };
    expect(essais()).toBe(0);
    c.ox.set(ox); c.oy.set(oy);
    expect(essais()).toBeGreaterThan(0);
  });
  it('venu d\'un côté du public, il ne prend aucune place qu\'on ne gagne qu\'en le traversant', () => {
    const buts = makeGoals(M.PED_AMB), go = new Array(M.PED_N).fill(null), i = 6, p = M.peds[i];
    raz(); buts.public = c; Object.assign(p.st, { x: 57, y: -68 });
    let prises = 0, pire = 9;
    for (let t = 0; t < 300; t++) {
      buts.cd.fill(1e9); buts.cd[i] = 0; stepGoals(buts, M.peds, M.PED_AMB, go.fill(null), [], M.DT);
      if (buts.kind[i] !== K_CONCERT) { buts.kind[i] = 0; continue; }
      prises++; const x = buts.x[i], y = buts.y[i];
      for (let u = 0; u <= 1; u += 0.01) for (let j = 0; j < SPEC_N; j++) pire = Math.min(pire, Math.hypot(57 + (x - 57) * u - c.hx[j], -68 + (y + 68) * u - c.hy[j]));
      buts.kind[i] = 0;
    }
    expect(prises).toBeGreaterThan(20); expect(pire).toBeGreaterThan(0.59);
  });
  it('sa place prise en chemin : il en prend une autre, et arrive ailleurs', () => {
    graine(1); expect(jusqua(() => enRoute() >= 0, 300)).toBeGreaterThanOrEqual(0);
    const i = enRoute(), x = G.x[i], y = G.y[i], j = 0;
    const tenir = () => { c.ox[j] = x - c.hx[j]; c.oy[j] = y - c.hy[j]; c.act[j] = 0; };
    let k = 0; for (; k < 120 * 60 && G.kind[i] === K_CONCERT && !auPublic(G, i); k++) { tenir(); pas(); }
    expect(Math.hypot(G.x[i] - x, G.y[i] - y)).toBeGreaterThan(0.7);
    if (auPublic(G, i)) expect(Math.hypot(M.pedSt[i].x - x, M.pedSt[i].y - y)).toBeGreaterThan(0.6);
    c.ox[j] = c.oy[j] = 0;
  });
  for (const [nom, coup] of [['renversé par une voiture', (p: Factice['peds'][number]) => knockPed(p, 7, 2)], ['câliné', (p: Factice['peds'][number]) => { p.lull = 5; }], ['plaqué', (p: Factice['peds'][number]) => { knockPed(p, 0, 0); p.tk = 1; }], ['frappé', (p: Factice['peds'][number]) => { p.stag = 0.8; }]] as const)
    for (const [quand, qui] of [['en chemin', enRoute], ['dans le public', arrive]] as const)
      it(`${nom} ${quand} : il lâche le concert sur-le-champ, puis reprend sa vie (sa zone, la file ou un autre but)`, () => {
        graine(2); expect(jusqua(() => qui() >= 0, 300)).toBeGreaterThanOrEqual(0);
        const i = qui(), p = M.peds[i]; coup(p); pas();
        expect(G.kind[i]).not.toBe(K_CONCERT);
        expect(jusqua(() => p.down === 0 && p.tilt === 0 && (zoneAt(p.st.x, p.st.y) === p.zone || M.crepes.line.includes(i) || G.kind[i] !== 0), 90)).toBeGreaterThanOrEqual(0);
      });
  it('la nuit (cube et pièces posés) : ils rejoignent encore le public, sans entrer dans un solide', () => {
    raz(); graine(3); const n = STATICS.length; poserFestival(true); poserCube(true);
    let arrives = 0, dedans = 0; const la = new Uint8Array(M.PED_AMB);
    for (let k = 0; k < 240 * 60; k++) {
      pas();
      for (let i = 0; i < M.PED_AMB; i++) {
        if (auPublic(G, i) && !la[i]) arrives++; la[i] = auPublic(G, i) ? 1 : 0;
        if (G.kind[i] === K_CONCERT) for (let q = n; q < STATICS.length; q++) if (staticGap(STATICS[q], M.pedSt[i].x, M.pedSt[i].y) < 0) dedans++;
      }
    }
    poserCube(false); poserFestival(false);
    expect(STATICS.length).toBe(n); expect(arrives).toBeGreaterThan(1); expect(dedans).toBe(0);
  }, 120_000);
  it('le spectateur qu\'on vient câliner attend à sa place, puis y revient', () => {
    dort(60);
    const s = 149, p = promote(s), j = 30, q = M.peds[j];
    expect(p).toBeGreaterThanOrEqual(M.PED_AMB);
    Object.assign(q.st, { x: c.hx[s], y: c.hy[s] + 6, vx: 0, vy: 0 }); q.down = q.stag = q.lull = q.tilt = 0;
    Object.assign(M.minds[j], makeMind(j)); chase(M.minds[j], A_HUG, p); G.kind[j] = 0;
    expect(jusqua(() => H.calins.some(([a, b]) => a === j && b === p), 6)).toBeGreaterThan(1.5);
    expect(jusqua(() => !c.out[s], 30)).toBeGreaterThanOrEqual(0);
  });
  it('à Noël et quand la fluidité baisse, aucune initiative avec le public', () => {
    const sortis = () => { let n = 0; for (let k = 0; k < 150 * 60; k++) { M.spontRng.me = 0; pas(); for (const [a, b] of H.calins) if (a >= M.PED_AMB || b >= M.PED_AMB) n++; H.calins.length = 0; } return n; };
    dort(20); H.noel = true; dort(40); H.calins.length = 0; expect(sortis()).toBe(0); H.noel = false; expect(sortis()).toBeGreaterThan(0);
  }, 120_000);
  it('la voie d\'un câlin ne passe pas à travers un autre spectateur', () => {
    // le spectateur du premier rang, vu de derrière la foule
    let devant = 0; for (let i = 1; i < SPEC_N; i++) if (Math.hypot(c.hx[i] - STAGE.x, c.hy[i] - STAGE_FRONT) < Math.hypot(c.hx[devant] - STAGE.x, c.hy[devant] - STAGE_FRONT)) devant = i;
    let dernier = 0; for (let i = 1; i < SPEC_N; i++) if (c.hy[i] > c.hy[dernier]) dernier = i;
    for (let i = 0; i < c.n; i++) { c.ox[i] = c.oy[i] = 0; c.out[i] = 0; }
    expect(voieNette(c, c.hx[devant], STAGE_FRONT + 10, devant)).toBe(false);
    expect(voieNette(c, c.hx[dernier], c.hy[dernier] + 2, dernier)).toBe(true);
  });
});
