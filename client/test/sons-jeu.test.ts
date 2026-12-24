// T116 : ce que jeu/sons.ts montre au guet, le jeu étant simulé : moi, promeneurs et autres joueurs sous la même règle, la
// prise au sol (qui a son propre bruit) exclue, la rumeur comptée sur les personnes dessinées.
import { describe, expect, it, vi } from 'vitest';

const jeu = vi.hoisted(() => {
  const corps = () => ({ tilt: 0, z: 0, tk: 0, fly: { alt: 0 }, st: { x: 2, y: 0 } });
  const peds = [corps(), corps()];
  return {
    peds, moi: corps(), marcheur: { x: 0, y: 0 }, remote: { id: 7, m: 0, x: 4, y: 0, tilt: 0, z: 0, fy: 0 }, prises: new Set<number>(),
    foule: { n: 40, loop: new Uint8Array(40), hx: new Float32Array(40), hy: new Float32Array(40), ox: new Float32Array(40), oy: new Float32Array(40), out: new Uint8Array(40) },
    vus: 0, chutes: [] as number[], rumeurs: [] as number[],
  };
});
vi.mock('../src/jeu/monde', () => ({
  get ambShown() { return jeu.vus; }, specShown: 0, cars: [], crowd: jeu.foule, meBody: jeu.moi, PED_N: 2, peds: jeu.peds, pedSt: jeu.peds.map(p => p.st),
  people: { foulee: () => 0 }, concertView: { pas: () => 0 }, shown: () => true, SLOT_MAX: 8, SLOT_ME: 2, SLOT_PED: 0, walker: jeu.marcheur,
}));
vi.mock('@shared/concert', async o => ({ ...await o<object>(), SPEC_N: 0 }));
vi.mock('../src/jeu/voiture', () => ({ driving: -1, mode: 'foot' }));
vi.mock('../src/jeu/coups', () => ({ K_ME: -2 }));
vi.mock('../src/jeu/calins', () => ({ remoteVisuals: new Map([[7, { slot: 3 }]]) }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [jeu.remote] }));
vi.mock('../src/jeu/plaquage', () => ({ duoOf: (k: number) => jeu.prises.has(k) ? {} : undefined, keyOfRemote: (id: number) => 100 + id }));
vi.mock('../src/audio-corps', () => ({ corpsPret: () => true, pasSon: () => {}, chuteSon: (v: number) => jeu.chutes.push(v), murmure: (v: number) => jeu.rumeurs.push(v) }));

const dernier = (l: number[]) => l[l.length - 1];
describe('jeu/sons', () => {
  it('chute de chacun, prise au sol muette, rumeur selon la foule dessinée', async () => {
    const { sonner } = await import('../src/jeu/sons');
    let now = 1000;
    const image = () => sonner(now += 1000 / 60);
    const tous = (tilt: number) => { jeu.moi.tilt = tilt; jeu.remote.tilt = tilt; for (const p of jeu.peds) p.tilt = tilt; };
    image(); image();
    tous(1.5); image();
    expect(jeu.chutes.length).toBe(4);
    tous(0); image();
    // prise au sol : promeneur 0 (tenu puis relâché, tk) et l'autre joueur (dans un duo)
    jeu.prises.add(107); jeu.peds[0].tk = 1; image(); tous(1.5); image();
    expect(jeu.chutes.length).toBe(6);
    const seuls = dernier(jeu.rumeurs);
    jeu.vus = 40; for (let i = 0; i < 30; i++) image();
    expect(seuls).toBeGreaterThan(0);
    expect(dernier(jeu.rumeurs)).toBeGreaterThan(seuls * 2);
    jeu.foule.hx.fill(100); for (let i = 0; i < 30; i++) image();
    expect(dernier(jeu.rumeurs)).toBeCloseTo(seuls, 5);
  });
});
